const {chromium}=require('playwright');(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:2000,height:900}});
await p.goto('file://'+__dirname+'/sheet.html');await p.waitForSelector('body[data-ready]');await p.screenshot({path:'mock_sheet.png',fullPage:true});await b.close()})();
