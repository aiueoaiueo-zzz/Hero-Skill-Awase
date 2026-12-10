// 使い方: node mock.cjs <css or -> <prefix> <path>... ; 本番データ＋ローカルの最新ビルド＋上書きCSS
const { chromium } = require('playwright');
const fs=require('fs'),path=require('path');
const DIST='/home/user/Hero-Skill-Awase/dist/client';
const BASE='https://hs-awase.cmps.workers.dev';
const [css,prefix,...pages]=process.argv.slice(2);
const types={'.js':'text/javascript','.css':'text/css','.png':'image/png','.svg':'image/svg+xml','.webmanifest':'application/manifest+json'};
(async()=>{const b=await chromium.launch();
const ctx=await b.newContext({viewport:{width:390,height:844},deviceScaleFactor:2});
await ctx.addInitScript(()=>{try{localStorage.setItem('hsUsed',JSON.stringify([]))}catch{}});
await ctx.route(BASE+'/**',async r=>{const u=new URL(r.request().url());
 if(u.pathname.startsWith('/api/')){const res=await r.fetch();let body=await res.text();
   if(u.pathname.includes('pair')||u.pathname.includes('timing')){try{const j=JSON.parse(body);const walk=o=>{if(Array.isArray(o))o.forEach(walk);else if(o&&typeof o==='object'){if('timingText' in o&&'cueType' in o&&o.uses===undefined)o.uses=12;Object.values(o).forEach(walk)}};walk(j);body=JSON.stringify(j)}catch{}}
   return r.fulfill({response:res,body});}
 const f=path.join(DIST,u.pathname);
 if(u.pathname!=='/'&&fs.existsSync(f)&&fs.statSync(f).isFile())return r.fulfill({body:fs.readFileSync(f),contentType:types[path.extname(f)]||'application/octet-stream'});
 if(r.request().resourceType()==='document')return r.fulfill({body:fs.readFileSync(DIST+'/index.html'),contentType:'text/html'});
 return r.continue();});
const p=await ctx.newPage();
for(const [i,pg] of pages.entries()){
 const [u,act]=pg.split('#');
 await p.goto(BASE+u,{waitUntil:'networkidle',timeout:60000});
 if(css!=='-')await p.addStyleTag({content:fs.readFileSync(css,'utf8')});
 await p.evaluate(()=>document.fonts.ready);await p.waitForTimeout(1500);
 if(act==='open'){const e=await p.$('.entry.tfold');if(e){await e.click();await p.waitForTimeout(600);}}
 await p.evaluate(()=>{document.querySelectorAll('video').forEach(v=>{v.currentTime=1.2})});await p.waitForTimeout(800);
 await p.screenshot({path:`${prefix}_${i}.png`,fullPage:true});
 await p.screenshot({path:`${prefix}_${i}_top.png`});
 console.log(prefix,i,p.url());
}
await b.close();})();
