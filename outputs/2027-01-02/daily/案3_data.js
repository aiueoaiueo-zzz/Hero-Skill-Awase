const D={a:'ポプテピ',b:'上条',atk:'⚔ ヒーロースキル',cue:'目印：動き',tx:'カットインで上条が<br>飛び上がり始めたところ',nt:'備考：この動画のものは少し遅いです。飛び上がり始めるタイミングでHSを切れば100%カットも間に合わないタイミングになります。 この動画は触手のせいで見づらいので、下に上条視点を載せます。',
 st:[['7.5','秒','ポプテピのダメージ発生'],['9.5','秒','上条の無敵時間']],date:'2027.01.02'};
function boxes(sh){return {
 vs:`<div class="vs"><div class="row"><div class="h"><small>自分</small><img src="a.jpg"><b>${D.a}</b></div><div class="ar">▶</div><div class="h"><small>相手</small><img src="b.jpg"><b>${D.b}</b></div></div><div class="cap">${D.b}のHS明けに合わせる</div></div>`,
 tm:`<div class="tm"><div class="chips"><span class="chip c1">${D.atk}</span><span class="chip c2">${D.cue}</span></div><div class="lb">合わせるタイミング</div><div class="tx">${sh&&D.txS?D.txS:D.tx}</div>${D.nt?`<div class="nt">${D.nt}</div>`:''}</div>`,
 st:`<div class="st${D.st.length>1&&!sh?' two':''}${D.st.length==1?' one':''}">${D.st.map(([n,u,l])=>`<div><b>${n}<small>${u}</small></b><span>${l}</span></div>`).join(sh?'':'<div class="sl">/</div>')}</div>`};}
function fitTx(min){document.querySelectorAll('.tm .tx').forEach(t=>{t.style.whiteSpace='nowrap';let f=parseFloat(getComputedStyle(t).fontSize);while(t.scrollWidth>t.clientWidth&&f>min){f-=1;t.style.fontSize=f+'px';}});}
