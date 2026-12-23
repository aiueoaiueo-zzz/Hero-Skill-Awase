const {chromium}=require('playwright');(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1080,height:1350},deviceScaleFactor:+(process.argv[2]||1)});
await p.goto('file://'+__dirname+'/inv_lay2.html');await p.waitForFunction(()=>document.body.dataset.ready);await p.waitForTimeout(300);await p.screenshot({path:process.argv[3]||'prev.png'});await b.close();})();
