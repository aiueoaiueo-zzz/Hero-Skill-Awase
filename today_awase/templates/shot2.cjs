const {chromium}=require('playwright');const http=require('http'),fs=require('fs'),path=require('path');const P=__dirname;
const srv=http.createServer((q,r)=>{const f=path.join(P,decodeURIComponent(q.url.split('?')[0]));fs.readFile(f,(e,d)=>{if(e){r.writeHead(404);return r.end();}r.writeHead(200,{'content-type':f.endsWith('.css')?'text/css':f.endsWith('.js')?'text/javascript':f.endsWith('.html')?'text/html':'application/octet-stream'});r.end(d);});}).listen(8841);
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1080,height:1920}});
await p.goto('http://localhost:8841/boxes.html');await p.waitForSelector('body[data-ready]',{state:'attached'});await p.waitForTimeout(300);
for(const k of ['vs','tm','st']){const r=await p.evaluate(k=>{const e=document.querySelector('#'+k+'>div').getBoundingClientRect();return {x:e.x,y:e.y,w:e.width,h:e.height}},k);
await p.screenshot({path:P+'/s_'+k+'.png',omitBackground:true,clip:{x:r.x,y:r.y,width:Math.ceil(r.w)+8,height:Math.ceil(r.h)+8}});}
await b.close();srv.close();})();
