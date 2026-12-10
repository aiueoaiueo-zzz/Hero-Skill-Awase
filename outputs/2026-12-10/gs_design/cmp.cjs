const { chromium } = require('playwright');
(async()=>{const b=await chromium.launch();const p=await b.newPage({deviceScaleFactor:2});
const D=__dirname;
const items=[['トップ（攻撃する側を選ぶ）',0],['相手を選ぶ',1],['組み合わせの詳細',2],['試合モード',3]];
for(const [t,i] of items){
 await p.goto(`file://${D}/cmp.html?t=${encodeURIComponent(t)}&a=cur_${i}_top.png&b=gs_${i}_top.png`);
 await p.evaluate(()=>document.fonts.ready);await p.waitForTimeout(500);
 await (await p.$('.wrap')).screenshot({path:`compare_${i}.png`});}
await b.close();})();
