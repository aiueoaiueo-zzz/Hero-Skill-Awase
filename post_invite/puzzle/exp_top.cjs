const {chromium}=require('playwright');const path=require('path');const D=path.join(__dirname,'..'),O=__dirname+'/parts';
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1080,height:1350},deviceScaleFactor:1.5});
await p.goto(`file://${D}/inv.html`);await p.waitForFunction(()=>document.body.dataset.ready);await p.waitForTimeout(300);
await p.addStyleTag({content:'.card{background:none!important}html,body{background:transparent!important}'});
await p.evaluate(()=>{document.querySelectorAll('.card > *').forEach(e=>{if(!e.classList.contains('foot'))e.style.display='none'})});
await p.screenshot({path:O+'/top.png',omitBackground:true});await b.close();})();
