const {chromium}=require('playwright');const http=require('http'),fs=require('fs'),path=require('path');const P=__dirname;
const srv=http.createServer((q,r)=>{const f=path.join(P,decodeURIComponent(q.url.split('?')[0]));fs.readFile(f,(e,d)=>{if(e){r.writeHead(404);return r.end();}r.writeHead(200,{'content-type':f.endsWith('.css')?'text/css':f.endsWith('.html')?'text/html; charset=utf-8':'application/octet-stream'});r.end(d);});}).listen(+process.env.PORT||8850);
(async()=>{const O=P+'/f';fs.mkdirSync(O,{recursive:true});const b=await chromium.launch();const p=await b.newPage({viewport:{width:1080,height:1920}});
await p.goto(`http://localhost:${+process.env.PORT||8850}/v2.html`);await p.waitForSelector('body[data-ready]',{state:'attached'});await p.waitForTimeout(500);
const [s,e,only]=process.argv.slice(2);const ts=only?only.split(',').map(Number):null;
if(ts){for(const t of ts){await p.evaluate(async t=>{render(t);await Promise.all([...document.images].map(i=>i.decode().catch(()=>{})));},t);await p.screenshot({path:`${P}/prev_${t}.jpg`,type:'jpeg',quality:70});}}
else for(let i=Math.round(+s*30);i<Math.round(+e*30);i++){await p.evaluate(async t=>{render(t);await Promise.all([...document.images].map(i=>i.decode().catch(()=>{})));},i/30);await p.screenshot({path:`${O}/${String(i).padStart(5,'0')}.jpg`,type:'jpeg',quality:92});}
await b.close();srv.close();})();
