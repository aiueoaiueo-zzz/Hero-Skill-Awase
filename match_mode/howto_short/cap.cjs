const {chromium}=require('playwright');const fs=require('fs');const PROD='https://hs-awase.cmps.workers.dev';const OUT=process.argv[2];
(async()=>{const b=await chromium.launch();
const ctx=await b.newContext({viewport:{width:393,height:852},deviceScaleFactor:3,isMobile:true,hasTouch:true,userAgent:'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1'});
const {execFile}=require('child_process');const cache=new Map();
const run=(a)=>new Promise((res,rej)=>execFile('curl',a,{encoding:'buffer',maxBuffer:3e8},(e,o)=>e?rej(e):res(o)));
const get=(path)=>{if(!cache.has(path))cache.set(path,(async()=>{const h=(await run(['-s','-I',PROD+path])).toString();const ct=(h.match(/content-type:\s*([^\r\n]+)/i)||[])[1]||'application/octet-stream';return {ct,body:await run(['-s',PROD+path])};})());return cache.get(path);};
await ctx.route(/\/(api|media)\//,async r=>{const u=new URL(r.request().url());if(r.request().method()!=='GET')return r.continue();try{const v=await get(u.pathname+u.search);await r.fulfill({status:200,contentType:v.ct,body:v.body});}catch(e){r.continue()}});
await ctx.addInitScript(()=>{document.addEventListener('DOMContentLoaded',()=>{const st=document.createElement('style');st.textContent='.featmark{display:none!important}';document.head.appendChild(st);});});
const p=await ctx.newPage();const W=(ms)=>p.waitForTimeout(ms);const M={};
const bb=async(k,loc)=>{const r=await loc.boundingBox();M[k]={x:r.x,y:r.y,w:r.width,h:r.height};};
const shot=(k)=>p.screenshot({path:`${OUT}/${k}.png`});
// 1. トップ：タココで検索
await p.goto('http://localhost:8799/');await W(4000);
const inp=p.locator('input.search').first();const ib=await inp.boundingBox();await p.evaluate(y=>window.scrollTo(0,y),Math.round(ib.y-96));await W(400);
await p.evaluate(()=>{const st=document.querySelector('input.search').getBoundingClientRect().top;const h=document.querySelector('header');for(const e of document.querySelectorAll('body *')){if(h&&(h.contains(e)||e.contains(h)))continue;const r=e.getBoundingClientRect();if(r.height>0&&r.bottom<st-2)e.style.visibility='hidden';}});
await inp.fill('タココ');await p.evaluate(()=>document.activeElement.blur());await W(800);await shot('h');
await bb('tk',p.locator('.card',{has:p.locator('.nm',{hasText:/^タココ$/})}).first());
// 2. 相手を選ぶ画面
await p.goto('http://localhost:8799/h/hero-104');await p.locator('.matchbar').waitFor({timeout:60000});await W(3000);await shot('s0');await bb('bar',p.locator('.matchbar'));
await p.locator('.matchbar').tap({position:{x:40,y:28}});await W(500);await shot('s1');
const card=(n)=>p.locator('.card',{has:p.locator('.nm',{hasText:new RegExp('^'+n+'$')})}).first();
let i=2;for(const c of ['モノクマ','レン','エミリア']){await card(c).scrollIntoViewIfNeeded();await W(200);await bb('c'+i,card(c));await M; await card(c).tap();await W(500);M['sy'+i]=await p.evaluate(()=>scrollY);await shot('s'+(i++));}
await bb('open',p.locator('.mopen'));
await p.locator('.mopen').tap();await p.locator('.mtab').first().waitFor();await W(4000);await shot('m1');
for(let k=0;k<3;k++)await bb('tab'+k,p.locator('.mtab').nth(k));
await bb('card1',p.locator('.entry.tfold').first());
await p.locator('.mtab').nth(1).tap();await W(3000);await shot('m2');
await p.locator('.mtab').nth(2).tap();await W(3000);await shot('m3');
await p.locator('.mtab').nth(0).tap();await W(2500);
await p.locator('.entry.tfold .tim').first().tap();await W(2500);await p.evaluate(()=>document.querySelectorAll('video').forEach(v=>v.pause()));await shot('mo');
fs.writeFileSync(OUT+'/meta.json',JSON.stringify(M));console.log(JSON.stringify(M));await b.close();})();
