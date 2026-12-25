const {chromium}=require('playwright');(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1536,height:2048}});
for(const [v,f] of [['soon','tl_soon.png'],['open','tl_open2.png']]){await p.goto('file://'+__dirname+'/mm.html?v='+v);await p.waitForSelector('body[data-ready]');await p.waitForTimeout(300);await p.screenshot({path:f});}
await b.close()})();
