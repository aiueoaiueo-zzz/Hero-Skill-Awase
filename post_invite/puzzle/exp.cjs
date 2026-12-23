const {chromium}=require('playwright');const path=require('path'),fs=require('fs');const D=path.join(__dirname,'..'),O=__dirname+'/parts';
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1080,height:1350},deviceScaleFactor:1.5});
await p.goto(`file://${D}/inv_lay.html`);await p.waitForFunction(()=>document.body.dataset.ready);await p.waitForTimeout(300);
const K={title:'.title',tag:'.tag',sub:'.sub',how:'.how',s1:'.flow div:nth-of-type(1)',s2:'.flow div:nth-of-type(2)',s3:'.flow div:nth-of-type(3)',merh:'.mer .h',m1:'.m:nth-of-type(2)',m2:'.m:nth-of-type(3)',m3:'.m:nth-of-type(4)'};
const meta={};for(const [k,q] of Object.entries(K))meta[k]=await p.evaluate(q=>{const r=document.querySelector(q).getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height}},q);
await p.evaluate(s=>document.querySelectorAll(s).forEach(e=>e.style.visibility='hidden'),Object.values(K).join(',')+',.tk,.flow');
await p.screenshot({path:O+'/bg.png'});
await p.addStyleTag({content:'.card{background:none!important}.calm,.rays,.dots,.wall,.foot{display:none!important}html,body{background:transparent!important}'});
for(const [k,q] of Object.entries(K)){
 await p.evaluate(([q])=>{document.querySelectorAll('.card *').forEach(e=>e.style.visibility='hidden');const t=document.querySelector(q);t.style.visibility='visible';t.querySelectorAll('*').forEach(c=>c.style.visibility='visible');},[q]);
 const m=meta[k],pad=24;const clip={x:Math.max(0,m.x-pad),y:Math.max(0,m.y-pad)};clip.width=Math.min(1080,m.x+m.w+pad)-clip.x;clip.height=Math.min(1350,m.y+m.h+pad)-clip.y;
 await p.screenshot({path:`${O}/${k}.png`,omitBackground:true,clip});meta[k]={x:clip.x,y:clip.y,w:clip.width,h:clip.height};}
await p.goto(`file://${D}/inv_lay.html`);await p.waitForFunction(()=>document.body.dataset.ready);
await p.addStyleTag({content:'.card{background:none!important}html,body{background:transparent!important}'});
await p.evaluate(()=>{document.querySelectorAll('.card > *').forEach(e=>{if(!e.classList.contains('foot'))e.style.display='none'})});
await p.screenshot({path:O+'/top.png',omitBackground:true});
meta.art={x:-124.4,y:216.5,w:1276.8,h:1862*1276.8/960};
fs.writeFileSync(O+'/meta.json',JSON.stringify(meta));console.log(JSON.stringify(meta));await b.close();})();
