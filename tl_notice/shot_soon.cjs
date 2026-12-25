const {chromium}=require('playwright');(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1536,height:2048}});
await p.goto('file://'+__dirname+'/mm_soon.html?v=soon');await p.waitForSelector('body[data-ready]');await p.waitForTimeout(300);await p.screenshot({path:'tl_soon.png'});
console.log(await p.evaluate(()=>{const r=document.getElementById('date').getBoundingClientRect();return [r.left,r.right,r.width]}));await b.close()})();
