const {chromium}=require('playwright');const http=require('http'),fs=require('fs'),path=require('path');const P=__dirname;
const srv=http.createServer((q,r)=>{const f=path.join(P,decodeURIComponent(q.url.split('?')[0]));fs.readFile(f,(e,d)=>{if(e){r.writeHead(404);return r.end();}r.writeHead(200,{'content-type':f.endsWith('.css')?'text/css':f.endsWith('.html')?'text/html; charset=utf-8':'application/octet-stream'});r.end(d);});}).listen(8860);
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1200,height:1600},deviceScaleFactor:2});
await p.goto('http://localhost:8860/week.html');await p.waitForSelector('body[data-ready]',{state:'attached'});await p.waitForTimeout(400);
await p.screenshot({path:process.argv[2]});await b.close();srv.close();})();
