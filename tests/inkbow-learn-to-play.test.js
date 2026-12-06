/* InkBow: grown-up "learn to play" (kids' letter course, grown-up look, no letter voice), kept after a trip to Play; young kids unchanged.
   Run from the repo root: node tests/inkbow-learn-to-play.test.js */
const {chromium,devices}=require(require('path').join(require('child_process').execSync('npm root -g').toString().trim(),'playwright'));const {spawn}=require('child_process');
(async()=>{const srv=spawn('python3',['-m','http.server','8296','-d','public'],{stdio:'ignore'});await new Promise(r=>setTimeout(r,700));
const b=await chromium.launch();let fails=0;const ok=(c,m)=>{console.log((c?'ok   ':'FAIL ')+m);if(!c)fails++};
for(const [name,opts] of [['phone',{...devices['iPhone 13']}],['desktop',{viewport:{width:1440,height:900}}]]){
const c=await b.newContext(opts);const p=await c.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
const voice=[];p.on('request',r=>{if(/voice\/letters\//.test(r.url()))voice.push(r.url())});
await p.goto('http://localhost:8296/inkbow.html');await p.waitForSelector('#gmenu button[data-m="lplay"]');
const look=()=>p.evaluate(()=>({keys:document.querySelector('.device').dataset.keys,kidList:document.getElementById('learn')?.classList.contains('kid')}));
await p.click('#gmenu button[data-m="lplay"]');await p.waitForTimeout(400);
const ids=await p.$$eval('[data-l]',e=>e.map(x=>x.dataset.l));ok(ids.length&&ids.every(i=>i.startsWith('kl-')),name+': learn to play lists the kids\' letter lessons ('+ids.length+')');
let L=await look();ok(L.keys==='pen'&&!L.kidList,name+': grown-up look (pen keys, no kid list) '+JSON.stringify(L));
await p.click('[data-l="'+ids[0]+'"]');await p.waitForTimeout(1500);
const st=await p.evaluate(()=>{dispatchEvent(new Event('pagehide'));const s=JSON.parse(localStorage.getItem('lamplight.v1'));return {les:s.gsave&&s.gsave.les,gtheme:s.gtheme,keys:s.keys,lcourse:s.lcourse}});
ok(String(st.les).startsWith('kl-')&&st.gtheme!=='kid'&&st.keys==='pen',name+': the letter lesson runs in the grown-up theme '+JSON.stringify(st));
for(let i=0;i<12;i++){const h=await p.$('.tbar .slug.hint');if(h){await h.click().catch(()=>{})}await p.waitForTimeout(250)}
ok(voice.length===0,name+': no letter voice ('+voice.length+' voice requests)');
await p.click('.tb[data-t="gplay"]');await p.waitForTimeout(600);
ok(await p.evaluate(()=>document.querySelector('.device').classList.contains('game')),name+': switched to play');
await p.click('.tb[data-t="glearn"]');await p.waitForTimeout(400);
const ids2=await p.$$eval('[data-l]',e=>e.map(x=>x.dataset.l));L=await look();
ok(ids2.length&&ids2.every(i=>i.startsWith('kl-'))&&L.keys==='pen'&&!L.kidList,name+': back to lessons from play: same letter course, same grown-up look');
await p.click('[data-lc="words"]');await p.waitForTimeout(300);
const ids3=await p.$$eval('[data-l]',e=>e.map(x=>x.dataset.l));ok(ids3.length&&!ids3.some(i=>i.startsWith('kl-')),name+': the switch goes back to the grown-up lessons');
await p.click('[data-lc="letters"]');await p.waitForTimeout(300);
ok((await p.$$eval('[data-l]',e=>e.map(x=>x.dataset.l))).every(i=>i.startsWith('kl-')),name+': and to learn to play again');
// young kids still get the voice
await p.click('#learnClose').catch(()=>{});await p.waitForTimeout(300);
await p.evaluate(()=>{localStorage.removeItem('lamplight.v1')});await p.reload();await p.waitForSelector('#gmenu button[data-m="young"]');
await p.click('#gmenu button[data-m="young"]');await p.waitForTimeout(400);const kidIds=await p.$$eval('[data-l]',e=>e.map(x=>x.dataset.l));
L=await look();ok(L.keys==='kid'&&L.kidList,name+': young kids keep their kid look');
await p.click('[data-l="'+kidIds[0]+'"]');await p.waitForTimeout(1500);ok(voice.length>0,name+': young kids still hear the letters ('+voice.length+')');
ok(errs.length===0,name+': no page errors '+errs.join('|'));await c.close()}
await b.close();srv.kill();console.log(fails?'FAILED '+fails:'all passed');process.exit(fails?1:0)})();
