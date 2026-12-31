const {chromium}=require('playwright');(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1536,height:2300}});
await p.goto('file://'+__dirname+'/oto.html');await p.waitForSelector('body[data-ready]');await p.waitForTimeout(300);await p.screenshot({path:'otoshidama.png'});await b.close()})();
