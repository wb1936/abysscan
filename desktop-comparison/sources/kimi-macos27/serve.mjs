// Local static server for the private Kimi macOS 27 mirror: node serve.mjs [port 4300-4399] -> http://127.0.0.1:<port>/ (serves local.html).
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root=path.dirname(fileURLToPath(import.meta.url));
const port=Number(process.argv[2]||4300);
const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.jpg':'image/jpeg','.mp3':'audio/mpeg','.woff2':'font/woff2'};
http.createServer((req,res)=>{
  const url=decodeURIComponent(new URL(req.url,'http://x').pathname);
  const file=path.join(root,url==='/'?'local.html':url);
  if(!file.startsWith(root)||!fs.existsSync(file)||!fs.statSync(file).isFile()||/serve\.mjs$/.test(file)){res.writeHead(404);return res.end('not found')}
  const data=fs.readFileSync(file);
  res.writeHead(200,{'content-type':types[path.extname(file)]||'application/octet-stream','accept-ranges':'bytes','access-control-allow-origin':'*'}); // module script + crossorigin stylesheet need CORS when framed in an opaque-origin sandbox
  res.end(data);
}).listen(port,'127.0.0.1',()=>console.log('http://127.0.0.1:'+port+'/'));
