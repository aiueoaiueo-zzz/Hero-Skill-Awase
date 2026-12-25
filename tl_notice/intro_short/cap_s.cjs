const {chromium}=require('playwright');const fs=require('fs');(async()=>{const b=await chromium.launch();
const ctx=await b.newContext({viewport:{width:393,height:852},deviceScaleFactor:3,isMobile:true,hasTouch:true});const p=await ctx.newPage();
const B='https://hs-awase-staging.cmps.workers.dev';const hide=async()=>{await p.addStyleTag({content:'.stagingbar{display:none!important}'});await p.waitForTimeout(300)};
const R=async s=>p.evaluate(s=>{const e=typeof s==='string'?document.querySelector(s):s;const r=e.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height}},s);
const M={};
await p.goto(B+'/');await p.waitForTimeout(3000);await hide();await p.screenshot({path:'s/home.png'});M.hamb=await R('.hamb');
await p.click('.hamb');await p.waitForTimeout(900);await p.screenshot({path:'s/menu.png'});
M.tlrow=await p.evaluate(()=>{const a=document.querySelector('.drawer a[href="/timeline"]');const r=a.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height}});
await p.goto(B+'/timeline');await p.waitForSelector('.tlcard');await p.waitForTimeout(3500);await hide();
await p.screenshot({path:'s/tl.png'});
M.tabNew=await p.evaluate(()=>{const t=[...document.querySelectorAll('.tltabs button')];const r=t[1].getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height}});
M.tabRec=await p.evaluate(()=>{const t=[...document.querySelectorAll('.tltabs button')];const r=t[0].getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height}});
M.topH=await p.evaluate(()=>{const t=document.querySelector('.tltabs');return t.getBoundingClientRect().bottom});
// 続きを読み込ませてから、ページ全体を撮る（下に固定のボタンは隠す）
for(let i=0;i<6;i++){await p.mouse.wheel(0,1500);await p.waitForTimeout(1200);}
await p.evaluate(()=>window.scrollTo(0,0));await p.waitForTimeout(800);
await p.addStyleTag({content:'.fab{display:none!important}'});
// 動画は最初のコマが出るように少し進めておく
await p.evaluate(async()=>{for(const v of document.querySelectorAll('video')){v.muted=true;try{v.currentTime=1.5}catch(e){}}});await p.waitForTimeout(2500);
M.full=await p.evaluate(()=>document.documentElement.scrollHeight);
await p.screenshot({path:'s/tl_full.png',fullPage:true});
M.cards=await p.evaluate(()=>[...document.querySelectorAll('.tlcard')].slice(0,6).map(e=>{const r=e.getBoundingClientRect();return {y:r.y+scrollY,h:r.height}}));
// 新着タブ
await p.goto(B+'/timeline');await p.waitForSelector('.tlcard');await p.waitForTimeout(2000);await hide();
const tabs=await p.$$('.tltabs button');await tabs[1].click();await p.waitForTimeout(3500);await p.screenshot({path:'s/tl_new.png'});
M.pair=await p.evaluate(()=>{const a=document.querySelector('.tlcard .tlpair');const r=a.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height}});
const href=await p.evaluate(()=>{const a=document.querySelector('.tlcard .tlpair a, .tlcard a.tlpair, .tlcard .tlpair');return a.closest('a')?a.closest('a').href:(a.querySelector('a')||{}).href});M.href=href;
await (await p.$('.tlcard .tlpair')).click();await p.waitForTimeout(3500);await hide();await p.screenshot({path:'s/detail.png'});M.detailUrl=p.url();
fs.writeFileSync('s/meta.json',JSON.stringify(M,null,1));console.log(JSON.stringify(M));await b.close()})();
