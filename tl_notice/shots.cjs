const {chromium}=require('playwright');(async()=>{const b=await chromium.launch();
const ctx=await b.newContext({viewport:{width:390,height:844},deviceScaleFactor:3,isMobile:true,hasTouch:true});const p=await ctx.newPage();
await p.goto('https://hs-awase-staging.cmps.workers.dev/timeline');await p.waitForSelector('.tlcard',{timeout:30000});await p.waitForTimeout(3000);
await p.addStyleTag({content:'.stagingbar{display:none!important}'});await p.waitForTimeout(500);
await p.screenshot({path:'tl1.png'});
await p.mouse.wheel(0,700);await p.waitForTimeout(2500);await p.screenshot({path:'tl2.png'});
await p.goto('https://hs-awase-staging.cmps.workers.dev/');await p.waitForTimeout(2500);await p.addStyleTag({content:'.stagingbar{display:none!important}'});
await p.click('.hamb');await p.waitForTimeout(900);await p.screenshot({path:'menu.png'});
await b.close()})();
