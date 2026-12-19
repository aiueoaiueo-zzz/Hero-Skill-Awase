const {chromium}=require('playwright');const path=require('path'),fs=require('fs');const D=path.join(__dirname,'..'),O=__dirname+'/parts';
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1080,height:1350},deviceScaleFactor:1.5});
await p.goto(`file://${D}/quiz.html?q=4&m=q`);await p.waitForFunction(()=>document.body.dataset.ready);await p.waitForTimeout(300);
const K={title:'.title',qn:'.qn',kind:'.kind span',box:'.box',qtext:'.box .q',art:'.artq',cA:'.c:nth-child(1)',cB:'.c:nth-child(2)',cC:'.c:nth-child(3)',cD:'.c:nth-child(4)',hint:'.hint span'};
const meta={};for(const [k,q] of Object.entries(K))meta[k]=await p.evaluate(q=>{const r=document.querySelector(q).getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height}},q);
const PARTS=Object.values(K).join(',');
// 背景：パーツをすべて隠す
await p.evaluate(s=>{document.querySelectorAll(s).forEach(e=>e.style.visibility='hidden');document.querySelector('.box').style.visibility='hidden';},PARTS);
await p.screenshot({path:O+'/bg.png'});
await p.addStyleTag({content:'.card{background:none!important}.calm,.dots,.foot,.tag{display:none!important}html,body{background:transparent!important}'});
for(const [k,q] of Object.entries(K)){
 await p.evaluate(([s,q,k])=>{document.querySelectorAll('.card *').forEach(e=>e.style.visibility='hidden');const t=document.querySelector(q);t.style.visibility='visible';t.querySelectorAll('*').forEach(c=>c.style.visibility=(k==='box'?'hidden':'visible'));
   for(let x=t.parentElement;x&&!x.classList.contains('card');x=x.parentElement)x.style.visibility='visible';
   if(k==='box')t.style.visibility='visible';},[PARTS,q,k]);
 const m=meta[k],pad=k==='art'?0:24;const clip={x:Math.max(0,m.x-pad),y:Math.max(0,m.y-pad)};clip.width=Math.min(1080,m.x+m.w+pad)-clip.x;clip.height=Math.min(1350,m.y+m.h+pad)-clip.y;
 if(k==='art'){clip.x=m.x;clip.y=m.y;clip.width=m.w;clip.height=m.h;}
 await p.screenshot({path:`${O}/${k}.png`,omitBackground:true,clip});meta[k]={x:clip.x,y:clip.y,w:clip.width,h:clip.height};}
fs.writeFileSync(O+'/meta.json',JSON.stringify(meta));console.log(JSON.stringify(meta));await b.close();})();
