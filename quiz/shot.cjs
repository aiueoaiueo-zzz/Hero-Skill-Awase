const {chromium}=require('playwright');(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1080,height:1350},deviceScaleFactor:+process.argv[2]});
for(const q of (process.argv[4]||'1,2,3').split(',').map(Number))for(const m of ['q','a']){await p.goto(`file://${__dirname}/quiz.html?q=${q}&m=${m}`);await p.waitForFunction(()=>document.body.dataset.ready);await p.waitForTimeout(200);
const o=await p.evaluate(()=>{const f=document.querySelector('.foot').getBoundingClientRect().top;return [...document.querySelectorAll('.ans,.hint span')].map(e=>Math.round(e.getBoundingClientRect().bottom)).concat([Math.round(f)])});console.log(q,m,o);
await p.screenshot({path:`${process.argv[3]}/quiz${q}_${m}.png`});}await b.close();})();
