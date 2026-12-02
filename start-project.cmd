@echo off
setlocal
powershell.exe -NoLogo -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\start-project.ps1" %*
set "startup_status=%ERRORLEVEL%"
if not "%startup_status%"=="0" if "%~1"=="" pause
exit /b %startup_status%
