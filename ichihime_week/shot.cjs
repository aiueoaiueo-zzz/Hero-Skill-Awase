const {chromium}=require('playwright');(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1200,height:1600},deviceScaleFactor:+(process.argv[2]||1)});
await p.goto('file://'+__dirname+'/week.html');await p.waitForFunction(()=>document.body.dataset.ready);await p.waitForTimeout(300);await p.screenshot({path:process.argv[3]||'prev.png'});await b.close();})();
