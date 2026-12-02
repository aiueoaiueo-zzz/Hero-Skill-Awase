const {chromium}=require('playwright');const http=require('http'),fs=require('fs'),path=require('path');const P=__dirname;
const srv=http.createServer((q,r)=>{const f=path.join(P,decodeURIComponent(q.url.split('?')[0]));fs.readFile(f,(e,d)=>{if(e){r.writeHead(404);return r.end();}r.writeHead(200,{'content-type':f.endsWith('.css')?'text/css':f.endsWith('.js')?'text/javascript':f.endsWith('.html')?'text/html':'application/octet-stream'});r.end(d);});}).listen(8840);
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1080,height:1350}});
for(const [h,out] of [['','frame.png'],['#top','top.png']]){await p.goto('http://localhost:8840/card.html'+h);await p.reload();await p.waitForSelector('body[data-ready]',{state:'attached'});await p.waitForTimeout(300);await p.screenshot({path:P+'/'+out,omitBackground:true});}
await b.close();srv.close();})();
