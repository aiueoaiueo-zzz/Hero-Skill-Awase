const {chromium}=require('playwright');(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1536,height:2048}});
await p.goto('file://'+__dirname+'/ev.html');await p.waitForSelector('body[data-ready]');await p.waitForTimeout(300);await p.screenshot({path:'event_result.png'});await b.close()})();
