const {chromium}=require('playwright');const http=require('http'),fs=require('fs'),path=require('path');const P=__dirname;
const srv=http.createServer((q,r)=>{const f=path.join(P,decodeURIComponent(q.url.split('?')[0]));fs.readFile(f,(e,d)=>{if(e){r.writeHead(404);return r.end();}r.writeHead(200,{'content-type':f.endsWith('.css')?'text/css':f.endsWith('.html')?'text/html; charset=utf-8':'application/octet-stream'});r.end(d);});}).listen(8847);
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1200,height:700},deviceScaleFactor:1.5});
await p.goto('http://localhost:8847/sub.html');await p.waitForSelector('body[data-ready]',{state:'attached'});await p.waitForTimeout(300);
const r=await p.evaluate(()=>{const e=document.getElementById('b').getBoundingClientRect();return {x:e.x,y:e.y,w:e.width,h:e.height,aw:+document.body.dataset.w,f:+document.body.dataset.f}});console.log(JSON.stringify(r));
await p.screenshot({path:P+'/lp6/sub.png',omitBackground:true,clip:{x:r.x-10,y:r.y-10,width:r.w+30,height:r.h+30}});await b.close();srv.close();})();
