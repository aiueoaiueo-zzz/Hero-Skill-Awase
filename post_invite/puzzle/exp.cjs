const {chromium}=require('playwright');const path=require('path'),fs=require('fs');const D=path.join(__dirname,'..'),O=__dirname+'/parts';
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1080,height:1350},deviceScaleFactor:1.5});
await p.goto(`file://${D}/inv.html`);await p.waitForFunction(()=>document.body.dataset.ready);await p.waitForTimeout(300);
const K={title:'.title',tag:'.tag',sub:'.sub',how:'.how',flow:'.flow',merh:'.mer .h',m1:'.m:nth-of-type(2)',m2:'.m:nth-of-type(3)',m3:'.m:nth-of-type(4)'};
const meta={};for(const [k,q] of Object.entries(K))meta[k]=await p.evaluate(q=>{const r=document.querySelector(q).getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height}},q);
meta.art=await p.evaluate(()=>{const r=document.querySelector('.tk img').getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height}});
const PARTS=Object.values(K).join(',')+',.tk';
await p.evaluate(s=>document.querySelectorAll(s).forEach(e=>e.style.visibility='hidden'),PARTS);
await p.screenshot({path:O+'/bg.png'});
await p.addStyleTag({content:'.card{background:none!important}.calm,.rays,.dots,.wall,.foot{display:none!important}html,body{background:transparent!important}'});
for(const [k,q] of Object.entries(K)){
 await p.evaluate(([q])=>{document.querySelectorAll('.card *').forEach(e=>e.style.visibility='hidden');const t=document.querySelector(q);t.style.visibility='visible';t.querySelectorAll('*').forEach(c=>c.style.visibility='visible');},[q]);
 const m=meta[k],pad=24;const clip={x:Math.max(0,m.x-pad),y:Math.max(0,m.y-pad)};clip.width=Math.min(1080,m.x+m.w+pad)-clip.x;clip.height=Math.min(1350,m.y+m.h+pad)-clip.y;
 await p.screenshot({path:`${O}/${k}.png`,omitBackground:true,clip});meta[k]={x:clip.x,y:clip.y,w:clip.width,h:clip.height};}
// 芥川：画面の外にはみ出す分も含めて、ふち取りごと書き出す
const a=meta.art,pad=30;await p.setViewportSize({width:Math.ceil(a.w+pad*2),height:Math.ceil(a.h+pad*2)});
await p.evaluate(([pad])=>{document.querySelectorAll('.card *').forEach(e=>e.style.visibility='hidden');const t=document.querySelector('.tk');t.style.cssText+=`;left:${pad}px;top:${pad}px;visibility:visible`;t.querySelector('img').style.visibility='visible';document.documentElement.style.cssText='width:auto;height:auto;overflow:visible';document.body.style.cssText='width:auto;height:auto;overflow:visible';const c=document.querySelector('.card');c.style.width=c.style.height='4000px';},[pad]);
await p.screenshot({path:O+'/art.png',omitBackground:true,clip:{x:0,y:0,width:Math.ceil(a.w+pad*2),height:Math.ceil(a.h+pad*2)}});
meta.art={x:a.x-pad,y:a.y-pad,w:Math.ceil(a.w+pad*2),h:Math.ceil(a.h+pad*2)};
fs.writeFileSync(O+'/meta.json',JSON.stringify(meta));console.log(JSON.stringify(meta));await b.close();})();
