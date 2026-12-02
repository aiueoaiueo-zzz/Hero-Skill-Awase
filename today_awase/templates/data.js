const D={a:'タココ',b:'ザクレイ',atk:'⚔ ヒーロースキル',cue:'目印：ボイス',tx:'レイ、「<em class="key">オ</em>」レを望め',txS:'レイ、<br>「<em class="key">オ</em>」レを望め',nt:'備考：遠距離合わせ（タコ足8本目）／反射神経が菩薩とかじゃないと合わせ無理だと思います',
 st:[['2.95','秒〜','タココのダメージ発生'],['5.3','秒','ザクレイの無敵時間']],date:'2026.12.02'};
function boxes(sh){return {
 vs:`<div class="vs"><div class="row"><div class="h"><small>自分</small><img src="a.jpg"><b>${D.a}</b></div><div class="ar">▶</div><div class="h"><small>相手</small><img src="b.jpg"><b>${D.b}</b></div></div><div class="cap">${D.b}のHS明けに合わせる</div></div>`,
 tm:`<div class="tm"><div class="chips"><span class="chip c1">${D.atk}</span><span class="chip c2">${D.cue}</span></div><div class="lb">合わせるタイミング</div><div class="tx">${sh&&D.txS?D.txS:D.tx}</div>${D.nt?`<div class="nt">${D.nt}</div>`:''}</div>`,
 st:`<div class="st${D.st.length>1&&!sh?' two':''}">${D.st.map(([n,u,l])=>`<div><b>${n}<small>${u}</small></b><span>${l}</span></div>`).join(sh?'':'<div class="sl">/</div>')}</div>`};}
function fitTx(min){document.querySelectorAll('.tm .tx').forEach(t=>{t.style.whiteSpace='nowrap';let f=parseFloat(getComputedStyle(t).fontSize);while(t.scrollWidth>t.clientWidth&&f>min){f-=1;t.style.fontSize=f+'px';}});}
