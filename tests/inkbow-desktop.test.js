/* InkBow: desktop PC/Mac keyboard switch, physical typing, phone choice. Run: node tests/inkbow-desktop.test.js
   Needs the global playwright (npm root -g) and serves public/ itself on a free port. */
const path=require('path'),{execSync,spawn}=require('child_process');
const {chromium,devices}=require(path.join(execSync('npm root -g').toString().trim(),'playwright'));
const exe=require('fs').existsSync('/opt/pw-browsers/chromium')?'/opt/pw-browsers/chromium':undefined;
const PORT=8790+Math.floor(Math.random()*100),URL=`http://localhost:${PORT}/inkbow.html`;
let fails=0;const ok=(c,m)=>{console.log((c?'ok   ':'FAIL ')+m);if(!c)fails++};
const altLabel=p=>p.$eval('.tbar[data-fn="alt2"] .slug b',b=>b.textContent).catch(()=>null);
const devBtn=p=>p.$eval('.tb[data-t="dev"]',b=>b.textContent.trim());
async function play(p){await p.waitForSelector('#gmenu button[data-m="play"]');await p.click('#gmenu button[data-m="play"]');await p.waitForTimeout(900)}
const playing=p=>p.evaluate(()=>document.querySelector('.device').classList.contains('game')&&document.getElementById('gmenu').hidden);
(async()=>{
  const srv=spawn('python3',['-m','http.server',String(PORT),'-d',path.join(__dirname,'..','public')],{stdio:'ignore'});
  await new Promise(r=>setTimeout(r,800));
  const b=await chromium.launch(exe?{executablePath:exe}:{});
  try{
    /* ---- desktop ---- */
    const ctx=await b.newContext({viewport:{width:1440,height:900}});const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
    await p.goto(URL);await p.evaluate(()=>localStorage.setItem('twDevice','mac'));await p.reload();
    await play(p);
    ok(/Mac/.test(await devBtn(p)),'toolbar shows Mac');
    ok(await p.$$eval('.tbar[data-fn]',b=>['tab','caps','shift2','cmd'].every(k=>b.some(x=>x.dataset.fn===k))),'full Mac keyboard: tab, caps, both shifts, command');ok(await altLabel(p)==='⌥','Mac option key reads ⌥');
    await p.click('.tb[data-t="dev"]');await p.waitForTimeout(300);
    ok(/PC/.test(await devBtn(p)),'click flips to PC');ok(await altLabel(p)==='AltGr','PC right Alt reads AltGr');
    ok(await p.$$eval('.tbar[data-fn]',b=>['ctrl','win','ctrl2'].every(k=>b.some(x=>x.dataset.fn===k))),'full PC keyboard: Ctrl, Win, right Ctrl');
    ok(/PC keyboard/.test(await p.textContent('#toast')),'toast names the keyboard');
    ok(await playing(p),'game keeps running across the switch');
    await p.reload();await play(p);
    ok(/PC/.test(await devBtn(p)),'PC is remembered after reload');
    /* the settings chips switch too */
    await p.click('.tb[data-t="gset"]');await p.click('#panel [data-a="dev"][data-v="mac"]');await p.waitForTimeout(200);
    ok(/Mac/.test(await devBtn(p))&&await altLabel(p)==='⌥','game settings chip picks Mac');
    await p.keyboard.press('Escape');ok(await playing(p),'still playing after the panel');
    /* physical typing on both maps: follow the lit head, holding shift / option when the hint asks for them */
    for(const d of ['mac','windows']){
      if(d==='windows'){await p.click('.tb[data-t="dev"]');await p.waitForTimeout(200)}
      const s0=await p.evaluate(()=>{dispatchEvent(new Event('pagehide'));return JSON.parse(localStorage.getItem('lamplight.v1')).gsave.score});
      let hot=false;
      for(let i=0;i<40;i++){
        const lit=await p.$$eval('.tbar',bs=>bs.filter(b=>b.querySelector('.slug.hint')).map(b=>b.dataset.c));
        const mod=lit.some(c=>/^fn:shift/.test(c))?'Shift':lit.some(c=>/^fn:alt/.test(c))?'Alt':null;
        if(mod){await p.keyboard.down(mod);await p.waitForTimeout(30)}
        const code=(await p.$$eval('.tbar',bs=>bs.filter(b=>b.querySelector('.slug.hint')).map(b=>b.dataset.c))).find(c=>!c.startsWith('fn:'));
        if(code){await p.keyboard.press(code);hot=hot||await p.$('.tbar.hot').then(Boolean)}
        if(mod)await p.keyboard.up(mod);
        await p.waitForTimeout(60);
      }
      const s1=await p.evaluate(()=>{dispatchEvent(new Event('pagehide'));return JSON.parse(localStorage.getItem('lamplight.v1')).gsave.score});
      ok(s1>s0,`physical typing scores on the ${d} map (${s0} → ${s1})`);ok(hot,`the struck head lights up on ${d}`);
    }
    ok(!errs.length,'no desktop page errors '+errs.join(' | '));
    await ctx.close();
    /* ---- iPhone 13 ---- */
    const pc=await b.newContext({...devices['iPhone 13']});const q=await pc.newPage();const e2=[];q.on('pageerror',e=>e2.push(e.message));
    await q.goto(URL);await q.tap('#gmenu button[data-m="play"]');await q.waitForTimeout(900);
    ok(/iPhone/.test(await devBtn(q)),'iPhone 13 toolbar shows iPhone');
    await q.tap('.tb[data-t="dev"]');await q.waitForTimeout(200);ok(/Android/.test(await devBtn(q)),'tap flips to Android');
    await q.tap('.tb[data-t="gset"]');const chips=await q.$$eval('#panel [data-a="dev"]',c=>c.map(x=>x.textContent));
    ok(chips.some(c=>/iPhone/.test(c))&&chips.some(c=>/Android/.test(c)),'phone settings list iPhone and Android');
    const tb=await q.$eval('.tools',t=>[t.scrollWidth,t.clientWidth]);ok(tb[0]<=tb[1]+1,'phone toolbar fits without scrolling '+tb);
    ok(await playing(q),'phone game running');ok(!e2.length,'no phone page errors '+e2.join(' | '));
    await pc.close();
  }finally{await b.close();srv.kill()}
  console.log(fails?`${fails} failed`:'all passed');process.exit(fails?1:0);
})();
