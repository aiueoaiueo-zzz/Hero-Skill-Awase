const {chromium}=require('playwright');const http=require('http'),fs=require('fs'),path=require('path');const P=__dirname;
const srv=http.createServer((q,r)=>{const f=path.join(P,decodeURIComponent(q.url.split('?')[0]));fs.readFile(f,(e,d)=>{if(e){r.writeHead(404);return r.end();}r.writeHead(200,{'content-type':f.endsWith('.css')?'text/css':f.endsWith('.html')?'text/html; charset=utf-8':'application/octet-stream'});r.end(d);});}).listen(8848);
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1200,height:700},deviceScaleFactor:1.5});
await p.goto('http://localhost:8848/name.html');await p.waitForSelector('body[data-ready]',{state:'attached'});await p.waitForTimeout(300);
for(const [id,out] of [['t','t2n'],['s','subn']]){
 await p.evaluate(id=>{for(const e of document.querySelectorAll('.n'))e.style.visibility=e.id===id?'visible':'hidden';},id);
 const r=await p.evaluate(id=>{const e=document.querySelector('#'+id+' .ref').getBoundingClientRect();return {x:e.x,y:e.y,w:e.width,h:e.height}},id);
 await p.screenshot({path:`${P}/lp9/${out}.png`,omitBackground:true,clip:{x:r.x-20,y:r.y-20,width:r.w+60,height:r.h+60}});
 fs.writeFileSync(`${P}/lp9/${out}.json`,JSON.stringify(r));}
await b.close();srv.close();})();
