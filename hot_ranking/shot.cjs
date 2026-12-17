const {chromium}=require('playwright');(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1200,height:1600},deviceScaleFactor:+(process.argv[2]||1)});
await p.goto('file://'+__dirname+'/hot.html');await p.evaluate(()=>document.fonts.ready);await p.waitForTimeout(500);await p.screenshot({path:process.argv[3]||'out.png'});await b.close();})();
