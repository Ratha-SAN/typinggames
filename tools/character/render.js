const http=require('http'),fs=require('fs'),path=require('path');
const {chromium}=require(process.argv[2]+'/playwright');
const ROOT=path.resolve(__dirname,'..'), OUT=process.argv[3];
const srv=http.createServer((q,s)=>{const p=path.join(ROOT,decodeURIComponent(q.url.split('?')[0]));
 if(!p.startsWith(ROOT)||!fs.existsSync(p)){s.writeHead(404);return s.end();}
 s.writeHead(200,{'Content-Type':p.endsWith('.js')?'text/javascript':p.endsWith('.html')?'text/html':'application/octet-stream'});fs.createReadStream(p).pipe(s);}).listen(8765);
(async()=>{const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const pg=await b.newPage(); pg.on('console',m=>console.log('page:',m.text())); pg.on('pageerror',e=>console.log('err',e.message));
 await pg.goto('http://localhost:8765/tools/render.html'); await pg.waitForFunction('window.ready');
 const save=(n,d)=>fs.writeFileSync(path.join(OUT,n),Buffer.from(d.split(',')[1],'base64'));
 const info={};
 info.base=await pg.evaluate(u=>load(u),'/tripo/dl/base.glb');
 for(const [n,a] of [['front',90],['side',0],['back',270],['three_quarter',55]]) save(`base_${n}.png`,await pg.evaluate(([a])=>shot(a,0),[a]));
 await pg.evaluate(u=>load(u),'/tripo/dl/rigged.glb'); save('rigged_front.png',await pg.evaluate(()=>shot(90,0)));
 for(const a of ['idle','run','slash','jump','hurt','victory_celebration','front_kick_01','hit_to_body_01']){
   const r=await pg.evaluate(u=>load(u),`/tripo/dl/anim_${a}.glb`); info[a]=r;
   const ts=[0.1,0.3,0.5,0.7,0.9].map(f=>f*r.dur);
   for(let i=0;i<ts.length;i++) save(`anim_${a}_${i+1}.png`,await pg.evaluate(([t])=>shot(115,t,true),[ts[i]]));
 }
 console.log(JSON.stringify(info)); await b.close(); srv.close();})();
