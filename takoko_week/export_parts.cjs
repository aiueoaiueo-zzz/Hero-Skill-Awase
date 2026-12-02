const {chromium}=require('playwright');const http=require('http'),fs=require('fs'),path=require('path');const P=__dirname,S=1.5;
const srv=http.createServer((q,r)=>{const f=path.join(P,decodeURIComponent(q.url.split('?')[0]));fs.readFile(f,(e,d)=>{if(e){r.writeHead(404);return r.end();}r.writeHead(200,{'content-type':f.endsWith('.css')?'text/css':f.endsWith('.html')?'text/html':'application/octet-stream'});r.end(d);});}).listen(8845);
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1200,height:1600},deviceScaleFactor:S});
await p.goto('http://localhost:8845/last4.html');await p.waitForSelector('body[data-ready]',{state:'attached'});await p.waitForTimeout(400);
const meta={};
// 背景（光の線込み）
await p.addStyleTag({content:'#hide{}'});
const only=async(sel)=>p.evaluate(sel=>{document.querySelectorAll('.card *').forEach(e=>e.style.visibility='hidden');document.querySelectorAll(sel).forEach(t=>{t.style.visibility='visible';t.querySelectorAll('*').forEach(e=>e.style.visibility='visible');});},sel);
await only('.rays,.glow');await p.screenshot({path:P+'/lp/bg.png'});
await p.addStyleTag({content:'.card{background:none!important}html,body{background:transparent!important}'});
const parts={tag:'.tag',t1:'.t1',t2:'.t2',t3:'.t3',t4:'.t4',last:'.last',cta:'.cta',foot:'.foot',oct:'.oct'};
for(const [k,sel] of Object.entries(parts)){
 await only(sel);if(k==='oct'){await p.evaluate(()=>{document.querySelectorAll('.oct').forEach((e,i)=>{if(i>0)e.style.visibility='hidden';else e.style.transform='none'})});}
 const r=await p.evaluate(sel=>{const e=document.querySelector(sel);const r=e.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height}},sel);
 const pad=40,x=Math.max(0,r.x-pad),y=Math.max(0,r.y-pad),w=Math.min(1200-x,r.w+pad*2),h=Math.min(1600-y,r.h+pad*2);
 await p.screenshot({path:`${P}/lp/${k}.png`,omitBackground:true,clip:{x,y,width:w,height:h}});meta[k]={x,y};}
meta.octs=await p.evaluate(()=>[...document.querySelectorAll('.oct')].map(e=>({x:parseFloat(e.style.left),y:parseFloat(e.style.top),fs:parseFloat(e.style.fontSize),rot:parseFloat((e.style.transform.match(/-?[\d.]+/)||[0])[0])})));
fs.writeFileSync(P+'/lp/meta.json',JSON.stringify(meta));
// タココ（白ふち・影つき、等倍）
const q=await b.newPage({viewport:{width:1400,height:1900},deviceScaleFactor:1});
await q.setContent(`<html><body style="margin:0;background:transparent"><img id=i src="http://localhost:8845/takoko_cutout.png" style="position:absolute;left:40px;top:40px;width:1174px;filter:drop-shadow(5px 0 0 #fff) drop-shadow(-5px 0 0 #fff) drop-shadow(0 5px 0 #fff) drop-shadow(0 -5px 0 #fff) drop-shadow(13px 13px 0 rgba(0,0,0,.3))"></body></html>`);
await q.waitForFunction(()=>document.getElementById('i').complete);await q.waitForTimeout(300);
await q.screenshot({path:P+'/lp/art.png',omitBackground:true});
await b.close();srv.close();})();
