const {chromium}=require('playwright');(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1200,height:1600},deviceScaleFactor:1.5});
await p.goto('file://'+__dirname+'/compose.html');await p.waitForSelector('body[data-ready]',{state:'attached'});await p.waitForTimeout(300);
await p.screenshot({path:process.argv[2]});await b.close();})();
