const {chromium}=require('playwright');(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1080,height:1350}});
await p.goto('file://'+__dirname+'/tl_open.html');await p.waitForSelector('body[data-ready]');await p.waitForTimeout(300);
await p.screenshot({path:'tl_open.png'});await b.close()})();
