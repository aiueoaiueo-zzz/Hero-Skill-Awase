const {chromium}=require('playwright');(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1536,height:2300}});
for(const n of ['A','B','C','D']){await p.goto('file://'+__dirname+'/'+n+'.html');await p.waitForSelector('body[data-ready]');await p.waitForTimeout(300);await p.screenshot({path:n+'.png'});}await b.close()})();
