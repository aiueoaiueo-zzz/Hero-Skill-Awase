const {chromium}=require('playwright');const http=require('http'),fs=require('fs'),path=require('path');const P=path.join(__dirname,'..'),O=__dirname+'/parts';
const srv=http.createServer((q,r)=>{const f=path.join(P,decodeURIComponent(q.url.split('?')[0]));fs.readFile(f,(e,d)=>{if(e){r.writeHead(404);return r.end();}r.writeHead(200,{'content-type':f.endsWith('.css')?'text/css':f.endsWith('.html')?'text/html; charset=utf-8':'application/octet-stream'});r.end(d);});}).listen(8862);
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1200,height:1600},deviceScaleFactor:1.5});
await p.goto('http://localhost:8862/week.html');await p.waitForSelector('body[data-ready]',{state:'attached'});await p.waitForTimeout(400);
const meta={};const K={ghost:'.ghost',art:'.art',name:'.nm'};
for(const [k,q] of Object.entries(K))meta[k]=await p.evaluate(q=>{const r=document.querySelector(q).getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height}},q);
const zof=`(e=>{let z=0;for(let x=e;x&&x.classList&&!x.classList.contains('card');x=x.parentElement){const v=parseInt(getComputedStyle(x).zIndex);if(!isNaN(v))z=v;}return z})`;
const show=async(fn)=>p.evaluate(fn=>{const f=eval(fn);document.querySelectorAll('.card *').forEach(e=>e.style.visibility='');for(const e of document.querySelectorAll('.card>*'))if(!f(e))e.style.visibility='hidden',e.querySelectorAll('*').forEach(c=>c.style.visibility='hidden');},fn);
// 下の層：ghost/art/name 以外で z<=2
await show(`e=>!e.matches('.ghost,.art,.nm')&&(${zof})(e)<=2`);await p.screenshot({path:O+'/bg.png'});
await p.addStyleTag({content:'.card{background:none!important}html,body{background:transparent!important}'});
await show(`e=>!e.matches('.ghost,.art,.nm,.dots,.dots2,.calm')&&(${zof})(e)>=4`);await p.screenshot({path:O+'/top.png',omitBackground:true});
for(const k of Object.keys(K)){await show(`e=>e.matches('${K[k]}')`);const m=meta[k],pad=30;await p.screenshot({path:`${O}/${k}.png`,omitBackground:true,clip:{x:m.x-pad,y:m.y-pad,width:m.w+pad*2,height:m.h+pad*2}});meta[k]={x:m.x-pad,y:m.y-pad,w:m.w+pad*2,h:m.h+pad*2};}
fs.writeFileSync(O+'/meta.json',JSON.stringify(meta));console.log(JSON.stringify(meta));await b.close();srv.close();})();
