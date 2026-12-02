const {chromium}=require('playwright');const http=require('http'),fs=require('fs'),path=require('path');const P=__dirname,S=1.5;
const srv=http.createServer((q,r)=>{const f=path.join(P,decodeURIComponent(q.url.split('?')[0]));fs.readFile(f,(e,d)=>{if(e){r.writeHead(404);return r.end();}r.writeHead(200,{'content-type':f.endsWith('.css')?'text/css':f.endsWith('.html')?'text/html':'application/octet-stream'});r.end(d);});}).listen(8845);
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1200,height:1600},deviceScaleFactor:S});
await p.goto('http://localhost:8845/last5.html');await p.waitForSelector('body[data-ready]',{state:'attached'});await p.waitForTimeout(400);
const meta={};
// 背景（光の線込み）
await p.addStyleTag({content:'#hide{}'});
const only=async(sel)=>p.evaluate(sel=>{document.querySelectorAll('.card *').forEach(e=>e.style.visibility='hidden');document.querySelectorAll(sel).forEach(t=>{t.style.visibility='visible';t.querySelectorAll('*').forEach(e=>e.style.visibility='visible');});},sel);
await only('.rays,.glow');await p.screenshot({path:P+'/lp5/bg.png'});
await p.addStyleTag({content:'.card{background:none!important}html,body{background:transparent!important}'});
const parts={t1:'.t1',t2:'.t2',t3:'.t3',t4:'.t4',foot:'.foot'};
for(const [k,sel] of Object.entries(parts)){
 await only(sel);if(k==='oct'){await p.evaluate(()=>{document.querySelectorAll('.oct').forEach((e,i)=>{if(i>0)e.style.visibility='hidden';else e.style.transform='none'})});}
 const r=await p.evaluate(sel=>{const e=document.querySelector(sel);const r=e.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height}},sel);
 const pad=(sel=='.t1'?130:40),x=Math.max(0,r.x-pad),y=Math.max(0,r.y-pad),w=Math.min(1200-x,r.w+pad*2),h=Math.min(1600-y,r.h+pad*2);
 await p.screenshot({path:`${P}/lp5/${k}.png`,omitBackground:true,clip:{x,y,width:w,height:h}});meta[k]={x,y};}
meta.octs=await p.evaluate(()=>[...document.querySelectorAll('.oct')].map(e=>({x:parseFloat(e.style.left),y:parseFloat(e.style.top),fs:parseFloat(e.style.fontSize),rot:parseFloat((e.style.transform.match(/-?[\d.]+/)||[0])[0])})));
fs.writeFileSync(P+'/lp5/meta.json',JSON.stringify(meta));

await b.close();srv.close();})();

