import http from "node:http";
import {readFile, stat} from "node:fs/promises";
import {extname, resolve, sep} from "node:path";
import {fileURLToPath} from "node:url";
import {spawn} from "node:child_process";

const root = fileURLToPath(new URL("../frontend", import.meta.url));
const port = Number(process.env.FRONTEND_PORT || 5500);
const url = "http://127.0.0.1:" + port + "/?demo=" + (process.argv.includes("--live") ? "0" : "1");
const types = {".html":"text/html; charset=utf-8",".css":"text/css; charset=utf-8",
  ".js":"text/javascript; charset=utf-8",".json":"application/json; charset=utf-8",
  ".svg":"image/svg+xml",".webp":"image/webp",".png":"image/png",".txt":"text/plain; charset=utf-8"};
function openBrowser() {
  if (process.platform!=="win32" || !process.argv.includes("--open")) return;
  const browser=spawn("rundll32.exe",["url.dll,FileProtocolHandler",url],{detached:true,stdio:"ignore",windowsHide:true});
  browser.on("error",()=>console.log("Open "+url+" in your browser."));
  browser.unref();
}
const server = http.createServer(async (request,response) => {
  try {
    if (!["GET","HEAD"].includes(request.method)) {response.writeHead(405,{Allow:"GET, HEAD"}).end();return;}
    const pathname=decodeURIComponent(new URL(request.url,"http://localhost").pathname);
    let file=resolve(root,"."+pathname);
    if (file!==root && !file.startsWith(root+sep)) {response.writeHead(403).end();return;}
    if ((await stat(file)).isDirectory()) file=resolve(file,"index.html");
    const bytes=await readFile(file);
    response.writeHead(200,{"Content-Type":types[extname(file)] || "application/octet-stream","Cache-Control":"no-cache","X-Content-Type-Options":"nosniff","X-App":"multilingual-books"});
    response.end(request.method==="HEAD" ? undefined : bytes);
  } catch { response.writeHead(404,{"Content-Type":"text/plain"}).end("File not found."); }
});
server.on("error",async error=>{
  if (error.code==="EADDRINUSE") {
    try {
      const running=await fetch(url,{method:"HEAD",signal:AbortSignal.timeout(1500)});
      if (running.headers.get("X-App")==="multilingual-books") {
        console.log("The frontend is already running at "+url);
        openBrowser();
        return;
      }
    } catch { /* Report the occupied port below. */ }
  }
  console.error(error.code==="EADDRINUSE" ? "Port "+port+" is already in use. Set FRONTEND_PORT to another port." : error.message);
  process.exitCode=1;
});
server.listen(port,"127.0.0.1",()=>{
  console.log("Multilingual Books · "+url+"\nPress Ctrl+C to stop the frontend.");
  openBrowser();
});
