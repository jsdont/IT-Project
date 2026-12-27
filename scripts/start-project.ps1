[CmdletBinding()]
param([switch]$NoBrowser)

$ErrorActionPreference = 'Stop'
$repo = Split-Path -Parent $PSScriptRoot
$backend = Join-Path $repo 'backend'
$frontend = Join-Path $repo 'frontend'
$venvPython = Join-Path $backend '.venv\Scripts\python.exe'
$site = 'http://127.0.0.1:5500'
$api = 'http://127.0.0.1:8000'

function Test-Listening($port) {
    $client = New-Object Net.Sockets.TcpClient
    try { return $client.ConnectAsync('127.0.0.1', $port).Wait(400) -and $client.Connected }
    catch { return $false }
    finally { $client.Dispose() }
}

function Test-ProjectService($port) {
    try {
        if ($port -eq 8000) {
            $health = Invoke-WebRequest "$api/api/v1/health/" -UseBasicParsing -TimeoutSec 3 -Headers @{Origin=$site}
            if (($health.Content | ConvertFrom-Json).status -ne 'ok' -or $health.Headers['Access-Control-Allow-Origin'] -ne $site) { return $false }
            $schema = Invoke-RestMethod "$api/api/schema/?format=json" -TimeoutSec 5
            if ($schema.info.title -ne 'Multilingual Digital Book Platform API') { return $false }
            $catalog = Invoke-RestMethod "$api/api/v1/books/?page=1" -TimeoutSec 3
            return $null -ne $catalog.count -and $null -ne $catalog.results
        }
        foreach ($file in @('index.html', 'js/config.js', 'js/api.js')) {
            $response = Invoke-WebRequest "$site/$file" -UseBasicParsing -TimeoutSec 3
            $served = [Convert]::ToBase64String($response.RawContentStream.ToArray())
            $local = [Convert]::ToBase64String([IO.File]::ReadAllBytes((Join-Path $frontend $file)))
            if ($served -cne $local) {
                Write-Verbose "The served $file differs from $frontend."
                return $false
            }
        }
        return $true
    } catch { Write-Verbose $_.Exception.Message; return $false }
}

function Get-ServiceStatus($port) {
    if (!(Test-Listening $port)) { return 'free' }
    if (Test-ProjectService $port) { return 'ready' }
    $listener = Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue | Select-Object -First 1
    $owner = if ($listener) { " (PID $($listener.OwningProcess))" } else { '' }
    throw "Port $port$owner is in use. The service did not match this project. Check the program using that port before trying again."
}

function Test-Python($exe) {
    if (!$exe -or !(Test-Path -LiteralPath $exe -PathType Leaf)) { return $false }
    try {
        & $exe -I -c 'import sys; sys.exit(0 if (3,10) <= sys.version_info[:2] <= (3,13) else 1)' 2>$null
        return $LASTEXITCODE -eq 0
    } catch { return $false }
}

function Find-Python {
    $candidates = @()
    foreach ($name in @('python', 'python3')) {
        $cmd = Get-Command $name -CommandType Application -ErrorAction SilentlyContinue | Select-Object -First 1
        if ($cmd -and $cmd.Source -notlike '*\Microsoft\WindowsApps\*') { $candidates += $cmd.Source }
    }
    foreach ($version in @('3.12','3.13','3.11','3.10')) {
        foreach ($hive in @('HKCU:\Software','HKLM:\Software','HKLM:\Software\WOW6432Node')) {
            $key = Get-Item "$hive\Python\PythonCore\$version\InstallPath" -ErrorAction SilentlyContinue
            if ($key) {
                $candidates += $key.GetValue('ExecutablePath')
                if ($key.GetValue('')) { $candidates += Join-Path $key.GetValue('') 'python.exe' }
            }
        }
        $candidates += Join-Path $env:LOCALAPPDATA ("Programs\Python\Python" + $version.Replace('.','') + "\python.exe")
    }
    foreach ($candidate in $candidates | Select-Object -Unique) {
        if (Test-Python $candidate) { return $candidate }
    }
    $launcher = Get-Command py -CommandType Application -ErrorAction SilentlyContinue | Select-Object -First 1
    if ($launcher) {
        foreach ($version in @('3.12','3.13','3.11','3.10')) {
            try { $candidate = & $launcher.Source "-$version" -c 'import sys; print(sys.executable)' 2>$null } catch { continue }
            if ($LASTEXITCODE -eq 0 -and (Test-Python $candidate)) { return $candidate }
        }
    }
    throw 'Install Python 3.10 to 3.13 for Windows, then run start-project.cmd again.'
}

function Invoke-Checked($exe, [string[]]$arguments) {
    & $exe @arguments | Out-Host
    if ($LASTEXITCODE -ne 0) { throw "Command failed ($LASTEXITCODE): $exe $arguments" }
}

function Start-LocalService($exe, $arguments, $folder, $port) {
    $process = Start-Process -FilePath $exe -WorkingDirectory $folder -ArgumentList $arguments -WindowStyle Hidden -PassThru
    try {
        for ($attempt = 0; $attempt -lt 40; $attempt++) {
            if ($process.HasExited) { throw "Service on port $port exited with code $($process.ExitCode)." }
            if ((Test-Listening $port) -and (Test-ProjectService $port)) { return $process }
            Start-Sleep -Milliseconds 300
        }
        throw "Service on port $port did not become ready. Check the local server settings."
    } catch {
        Stop-StartedService $process
        throw
    }
}

function Stop-StartedService($process) {
    if ($process -and !$process.HasExited) {
        & taskkill.exe /PID $process.Id /T /F | Out-Null
    }
}

# Serialize double-clicks while creating the venv, migrating and binding both ports.
$lock = New-Object Threading.Mutex($false, 'Local\MultilingualBooks-5500-8000')
$held = $false
$started = @()
$status = 0
try {
    try { $held = $lock.WaitOne([TimeSpan]::FromMinutes(5)) }
    catch [Threading.AbandonedMutexException] { $held = $true }
    if (!$held) { throw 'Another project launch is still setting up the application.' }
    $apiStatus = Get-ServiceStatus 8000
    $siteStatus = Get-ServiceStatus 5500
    if ($apiStatus -eq 'free') {
        if (!(Test-Path -LiteralPath $venvPython)) {
            $python = Find-Python
            Write-Host 'Creating the project Python environment...'
            Invoke-Checked $python @('-m','venv',(Join-Path $backend '.venv'))
        }
        if (!(Test-Python $venvPython)) { throw "The project environment at $venvPython requires Python 3.10 to 3.13." }
        $env:DJANGO_SETTINGS_MODULE = 'config.settings'
        Push-Location -LiteralPath $backend
        try {
            $newDatabase = !(Test-Path -LiteralPath 'db.sqlite3')
            Invoke-Checked $venvPython @('-m','pip','--disable-pip-version-check','install','-r','requirements.txt')
            Invoke-Checked $venvPython @('manage.py','migrate','--noinput')
            if ($newDatabase) { Invoke-Checked $venvPython @('manage.py','seed_demo') }
            Invoke-Checked $venvPython @('manage.py','seed_classics')
        } finally { Pop-Location }
        $started += Start-LocalService $venvPython @('manage.py','runserver','127.0.0.1:8000','--noreload') $backend 8000
    }
    if ($siteStatus -eq 'free') {
        $python = if (Test-Python $venvPython) { $venvPython } else { Find-Python }
        $started += Start-LocalService $python @('serve.py','5500') $frontend 5500
    }
    $url = "$site/?demo=0"
    Write-Host "Django and frontend are ready: $url"
    if (!$NoBrowser) {
        try { Start-Process $url }
        catch { Write-Warning "Could not open the default browser. Open $url to continue." }
    }
} catch {
    foreach ($process in $started) { Stop-StartedService $process }
    [Console]::Error.WriteLine($_.Exception.Message)
    $status = 1
} finally {
    if ($held) { $lock.ReleaseMutex() }
    $lock.Dispose()
}
exit $status
