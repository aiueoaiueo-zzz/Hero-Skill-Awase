const {chromium}=require('playwright');const http=require('http'),fs=require('fs'),path=require('path');const P=__dirname;
const srv=http.createServer((q,r)=>{const f=path.join(P,decodeURIComponent(q.url.split('?')[0]));fs.readFile(f,(e,d)=>{if(e){r.writeHead(404);return r.end();}r.writeHead(200,{'content-type':f.endsWith('.css')?'text/css':f.endsWith('.html')?'text/html':'application/octet-stream'});r.end(d);});}).listen(8842);
(async()=>{const O=P+'/frames_end';fs.mkdirSync(O,{recursive:true});const b=await chromium.launch();const p=await b.newPage({viewport:{width:1080,height:1920}});
await p.goto('http://localhost:8842/endcard.html');await p.waitForSelector('body[data-ready]',{state:'attached'});await p.waitForTimeout(500);
for(let i=0;i<75;i++){await p.evaluate(t=>render(t),i/30);await p.screenshot({path:`${O}/${String(i).padStart(4,'0')}.jpg`,type:'jpeg',quality:93});}
await b.close();srv.close();})();
