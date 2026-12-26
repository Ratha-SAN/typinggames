/* Bokator Strike regression tests: each case is a bug that was found and fixed; the test reproduces it in a real browser.
   Run from the repo root: node tests/bokator-regressions.test.js   (Playwright installed globally, as for the InkBow tests)
   The game is copied to a temp folder and a test hook is added (window.__ev runs code inside the game's scope). */
const http=require('http'),fs=require('fs'),path=require('path'),os=require('os');
const {chromium,devices}=require(path.join(require('child_process').execSync('npm root -g').toString().trim(),'playwright'));
const SRC=path.resolve(process.argv[2]||'public/bokator'),ROOT=fs.mkdtempSync(path.join(os.tmpdir(),'bk-'));fs.cpSync(SRC,ROOT,{recursive:true});
let html=fs.readFileSync(path.join(ROOT,'index.html'),'utf8');if(!html.includes('\nfunction feed(str){'))throw new Error('hook point missing');
html=html.replace('\nfunction feed(str){','\nwindow.__ev=s=>eval(s);\nfunction feed(str){').replace('if(F.atk.hj){F.atk.hj=0;','if(F.atk.hj){window.__hj=(window.__hj||0)+1;F.atk.hj=0;');fs.writeFileSync(path.join(ROOT,'index.html'),html);
const T={'.html':'text/html; charset=utf-8','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.png':'image/png','.webp':'image/webp'};
const srv=http.createServer((q,s)=>{let p=path.join(ROOT,decodeURIComponent(q.url.split('?')[0]));if(p.endsWith('/'))p+='index.html';if(!fs.existsSync(p)){s.writeHead(404);return s.end();}
 s.writeHead(200,{'Content-Type':T[path.extname(p)]||'application/octet-stream'});fs.createReadStream(p).pipe(s);}).listen(0);
const results=[];const check=(name,ok,info)=>{results.push(ok);console.log((ok?'PASS ':'FAIL ')+name+(info!==undefined?'  '+JSON.stringify(info):''));};
(async()=>{const port=srv.address().port,b=await chromium.launch();const errors=[];
 const fresh=async()=>{const pg=await b.newPage({viewport:{width:1100,height:1000}});pg.on('pageerror',e=>errors.push(e.message));
   await pg.goto('http://localhost:'+port+'/');await pg.waitForFunction(()=>window.__ev&&window.__ev('typeof WORDS!=="undefined"&&WORDS.length>0&&!!layout'));await pg.waitForTimeout(800);return pg;};
 const ev=(pg,s)=>pg.evaluate(s=>window.__ev(s),s);const jump=async(pg,v)=>{await pg.selectOption('#jump',v);await pg.waitForTimeout(100);};
 const auto=async(pg,on)=>pg.evaluate(on=>{const c=document.getElementById('autoT');if(c.checked!==on)c.click();},on);

 /* 1: a lesson must not keep spawning letters after switching to a training mode */
 {const pg=await fresh();await jump(pg,'s1');await pg.waitForTimeout(400);await jump(pg,'mtrial');await pg.waitForTimeout(2500);
  const r=JSON.parse(await ev(pg,'JSON.stringify({pil:PIL.length,learn:words.filter(w=>w.learn).length,lesson:G.lesson})'));check('lesson cleared when a mode starts',r.pil===0&&r.learn===0&&r.lesson===0,r);await pg.close();}

 /* 2+3: auto-demo keys never count toward the trial, the streak or the pace */
 {const pg=await fresh();await auto(pg,true);await jump(pg,'mtrial');await pg.waitForTimeout(12000);
  const r=JSON.parse(await ev(pg,'JSON.stringify({tChars:G.tChars,clean:CLEAN,pace:PACE,score:+document.getElementById("score").textContent})'));
  check('auto demo adds nothing to the trial',r.tChars===0,r);check('auto demo adds nothing to streak or pace',r.clean===0&&r.pace<=1,r);await pg.close();}

 /* 4: the high jump kick's shockwave never destroys an untyped lesson letter (a second letter is placed right next to the one he kicks) */
 {const pg=await fresh();await ev(pg,"window.__untyped=0;const _s=slice;slice=function(w,shot){if(w.learn&&w.pos<w.u.length)window.__untyped++;return _s(w,shot);};1");
  await jump(pg,'s1');await pg.waitForTimeout(1500);
  const setup=JSON.parse(await ev(pg,"(()=>{setBeat(4);PWR=1;const L=words.filter(w=>w.learn).sort((a,b)=>a.x-b.x),a=L[0],b=L[1],pa=PIL.find(p=>p.w===a),pb=PIL.find(p=>p.w===b);pb.x=b.x=a.x+120;pb.h=pa.h;window.__b=b;typeUnit(a.u[0]);return JSON.stringify({a:a.txt,b:b.txt});})()"));
  await pg.waitForTimeout(3000);
  const r=JSON.parse(await ev(pg,'JSON.stringify({untyped:window.__untyped,kicks:window.__hj||0,neighbourAlive:words.includes(window.__b)})'));
  check('shockwave spares untyped lesson letters',r.kicks>0&&r.untyped===0&&r.neighbourAlive,{...setup,...r});await pg.close();}

 /* 5: a trial returns to the campaign level it started from */
 {const pg=await fresh();await jump(pg,'l3');await pg.waitForTimeout(500);await jump(pg,'mtrial');await ev(pg,'G.tT=.05;1');await pg.waitForTimeout(800);
  const r=JSON.parse(await ev(pg,'JSON.stringify({level,mode:G.mode,phase:G.phase})'));check('trial end restores the campaign level',r.level===3&&r.mode===null,r);await pg.close();}

 /* 6: the wait before a word's first key is not counted as typing time */
 {const pg=await fresh();await jump(pg,'mpairs');await pg.waitForFunction(()=>window.__ev('!!active()'),null,{timeout:8000}).catch(()=>{});
  const r=JSON.parse(await ev(pg,"(()=>{const w=active(),u=w.u[0];const c0=(KS[u]||{c:0}).c;lastKeyT=clock-2;typeUnit(u);return JSON.stringify({u,before:c0,after:KS[u].c,pos:w.pos});})()"));
  check('first key of a word is not timed',r.after===r.before&&r.pos===1,r);await pg.close();}

 /* 7: a sentence word that is lost (not typed) is not marked done; the sentence starts over */
 {const pg=await fresh();await jump(pg,'msent');await pg.waitForFunction(()=>window.__ev('words.some(w=>w.sent)'),null,{timeout:8000}).catch(()=>{});
  await ev(pg,"for(const w of words)if(w.sent){w.y=GROUND+100;w.vy=50;}1");await pg.waitForTimeout(400);
  const r=JSON.parse(await ev(pg,'JSON.stringify({ok:G.sentOk??null,i:G.sentI,banner:banner.txt})'));check('lost sentence word restarts the sentence',r.ok===0&&r.i<=1&&r.banner==='ម្ដងទៀត',r);await pg.close();}

 /* 8: phones get their own keyboard: iPhone and Gboard (Android) Khmer layouts, and the hint lights the key that types the next letter */
 for(const [dname,dev,row4] of [['iPhone 13','ios','ឦ'],['Pixel 7','android','ុំ']]){
  const ctx=await b.newContext({...devices[dname]});const pg=await ctx.newPage();pg.on('pageerror',e=>errors.push(e.message));
  await pg.goto('http://localhost:'+port+'/');await pg.waitForFunction(()=>window.__ev&&window.__ev('!!pad&&WORDS.length>0'));
  const k=JSON.parse(await ev(pg,"JSON.stringify({dev:DEV,rows:pad.rows.map(r=>r.length),first:pad.map.p0_0[0],row4:pad.rows[3].map(c=>(pad.map[c]||[''])[0]),fn:pad.rows[4].join()})"));
  check(dname+': '+dev+' keyboard, 12 keys across, InkBow shape',k.dev===dev&&k.rows.join()==='12,12,12,10,6'&&k.fn==='ShiftLeft,NUM,GLOBE,SPACE,BACK,ENTER'&&k.first==='១'&&k.row4.includes(row4),k);

  /* InkBow's keys: the 123 page and back, and a flick up types the corner letter */
  const F=JSON.parse(await ev(pg,"(()=>{keyEls.NUM.click();const num=pad.map.p0_0[0];keyEls.NUM.click();const back=pad.map.p0_0[0];const r=pad.rows.flat().find(c=>pad.map[c]&&pad.map[c][0]==='ឥ');return JSON.stringify({num,back,flickKey:r,corner:cornerOf(r)});})()"));
  check(dname+': 123 page, and the corner letter on ឥ',(F.num==='1'||F.num==='១')&&F.back==='១'&&F.corner==='ឦ',F);
  await pg.click('#gear');await pg.click('#msheet [data-go="mpairs"]');await pg.waitForTimeout(100);   /* on a phone the settings sit behind the gear button */await pg.waitForFunction(()=>window.__ev('!!active()'),null,{timeout:8000}).catch(()=>{});
  const r=JSON.parse(await ev(pg,"(()=>{const w=active();if(!w)return JSON.stringify({none:1});let typed=0;for(let i=0;i<w.u.length*2+2&&w.pos<w.u.length;i++){   /* a subscript takes two taps: coeng, then the consonant */padFor='';renderPad();const nk=nextKey(w);if(!nk)break;if(nk.shift){keyEls.ShiftLeft.click();}keyEls[nk.code].click();typed++;}return JSON.stringify({word:w.txt,typed,done:w.pos>=w.u.length});})()"));
  check(dname+': tapping the hinted keys types the word',r.done===true,r);
  const fits=await pg.evaluate(()=>document.documentElement.scrollWidth<=innerWidth&&document.querySelector('#kbd').getBoundingClientRect().bottom<=innerHeight+1);
  check(dname+': game and keyboard fit the screen',fits);await ctx.close();}

 /* 9: phone layout: the game fills the screen from the top to the toolbar, the toolbar sits on the keyboard, in portrait
    and landscape; the phone's own keyboard mode hides the game keyboard and types through the hidden text box */
 for(const dname of ['iPhone 13','iPhone 13 landscape']){
  const ctx=await b.newContext({...devices[dname]});const pg=await ctx.newPage();pg.on('pageerror',e=>errors.push(e.message));
  await pg.goto('http://localhost:'+port+'/');await pg.waitForFunction(()=>window.__ev&&window.__ev('!!pad&&WORDS.length>0'));await pg.waitForTimeout(600);
  const L=await pg.evaluate(()=>{const r=q=>document.querySelector(q).getBoundingClientRect(),cv=document.getElementById('cv'),st=r('.stage'),hd=r('header'),kb=r('#kbd');
    return {portrait:innerHeight>innerWidth,top:Math.round(st.top),stageBottom:Math.round(st.bottom),headTop:Math.round(hd.top),headBottom:Math.round(hd.bottom),kbdTop:Math.round(kb.top),kbdBottom:Math.round(kb.bottom),vh:innerHeight,
      cvAspect:+(cv.height/cv.width).toFixed(3),stageAspect:+(st.height/st.width).toFixed(3)};});
  check(dname+': game from the top to the toolbar, toolbar on the keyboard',L.top<=1&&Math.abs(L.stageBottom-L.headTop)<=2&&L.headBottom<=L.kbdTop+6&&L.kbdBottom<=L.vh+1,L);
  check(dname+': the view takes the screen shape (no stretching)',Math.abs(L.cvAspect-L.stageAspect)<.02,L);
  await pg.click('#kbmode');await pg.waitForTimeout(400);
  const N=JSON.parse(await ev(pg,"JSON.stringify({focus:document.activeElement===nat,kbdHidden:getComputedStyle(document.querySelector('#kbd').parentElement).display==='none'})"));
  await pg.click('#gear');await pg.click('#msheet [data-go="mpairs"]');await pg.waitForTimeout(100);await pg.waitForFunction(()=>window.__ev('!!active()'),null,{timeout:8000}).catch(()=>{});
  const T=JSON.parse(await ev(pg,"(()=>{const w=active();if(!w)return JSON.stringify({none:1});for(const u of w.u){nat.value+=u;nat.dispatchEvent(new InputEvent('input',{data:u,inputType:'insertText'}));}return JSON.stringify({word:w.txt,done:w.pos>=w.u.length,box:nat.value});})()"));
  check(dname+': phone keyboard mode types through the text box',N.focus&&N.kbdHidden&&T.done===true&&T.box==='',{...N,...T});
  await ctx.close();}

 /* 10: the phone settings sheet: places as chips, keyboard and look as segments, switches tied to the page's own settings;
     and the iPhone-style balloon over a held key */
 {const ctx=await b.newContext({...devices['iPhone 13']});const pg=await ctx.newPage();pg.on('pageerror',e=>errors.push(e.message));
  await pg.goto('http://localhost:'+port+'/');await pg.waitForFunction(()=>window.__ev&&window.__ev('!!pad&&WORDS.length>0'));
  await pg.click('#gear');await pg.waitForTimeout(300);
  const open=await pg.evaluate(()=>{const r=document.getElementById('msheet').getBoundingClientRect();return r.height>100&&r.bottom<=innerHeight+1;});
  const snd0=await pg.evaluate(()=>document.getElementById('sfx').checked);await pg.click('#msheet [role=switch][data-for="sfx"]');
  const snd1=await pg.evaluate(()=>document.getElementById('sfx').checked);
  await pg.click('#msheet .seg[data-for="dev"] [data-v="android"]');const dev=JSON.parse(await ev(pg,'JSON.stringify(DEV)'));
  await pg.click('#msheet [data-go="s1"]');await pg.waitForTimeout(300);
  const after=JSON.parse(await ev(pg,"JSON.stringify({lesson:G.lesson,sheetOpen:document.body.classList.contains('sheet')})"));
  check('phone settings sheet works',open&&snd0!==snd1&&dev==='android'&&after.lesson===1&&!after.sheetOpen,{open,snd0,snd1,dev,...after});
  const pop=await pg.evaluate(()=>{const k=document.querySelector('#kbd .key:not(.fn)');k.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,clientY:0}));
    const p=document.querySelector('.kpop'),on=p.classList.contains('on'),txt=p.textContent,above=p.getBoundingClientRect().top<k.getBoundingClientRect().top;
    k.dispatchEvent(new PointerEvent('pointerup',{bubbles:true,clientY:0}));return {on,txt,above,off:!p.classList.contains('on')};});
  check('key balloon shows the letter while held',pop.on&&pop.txt.length>0&&pop.above&&pop.off,pop);await ctx.close();}

 /* 11: pause: a tap on the game pauses (the world stops, typing does nothing), the menu offers resume, replay and the
     lesson list; opening the settings pauses and closing them resumes */
 {const ctx=await b.newContext({...devices['iPhone 13']});const pg=await ctx.newPage();pg.on('pageerror',e=>errors.push(e.message));
  await pg.goto('http://localhost:'+port+'/');await pg.waitForFunction(()=>window.__ev&&window.__ev('!!pad&&WORDS.length>0'));await pg.waitForTimeout(500);
  await pg.tap('#cv');await pg.waitForTimeout(200);
  const c0=JSON.parse(await ev(pg,'JSON.stringify({p:PAUSED,clock})'));await pg.waitForTimeout(600);const c1=JSON.parse(await ev(pg,'JSON.stringify({clock,menu:!document.getElementById("pausem").hidden})'));
  check('tap pauses the game and shows the menu',c0.p&&c1.menu&&c1.clock===c0.clock,{...c0,c1});
  await pg.waitForTimeout(400);await pg.click('#pausem [data-a="lessons"]');const n=await pg.locator('#pausem .plist li').count();
  await pg.click('#pausem .plist [data-go="s2"]');await pg.waitForTimeout(300);
  const L=JSON.parse(await ev(pg,'JSON.stringify({p:PAUSED,lesson:G.lesson,menu:!document.getElementById("pausem").hidden})'));
  check('lesson list starts a lesson and resumes',n===17&&!L.p&&L.lesson===2&&!L.menu,{n,...L});
  await pg.tap('#cv');await pg.waitForTimeout(500);await pg.click('#pausem [data-a="replay"]');await pg.waitForTimeout(300);
  const R=JSON.parse(await ev(pg,'JSON.stringify({p:PAUSED,lesson:G.lesson,round:G.round})'));check('replay restarts the same lesson',!R.p&&R.lesson===2&&R.round===0,R);
  await pg.click('#gear');await pg.waitForTimeout(200);const S1=JSON.parse(await ev(pg,'JSON.stringify(PAUSED)'));await pg.click('#msheet .mclose');await pg.waitForTimeout(200);
  const S2=JSON.parse(await ev(pg,'JSON.stringify(PAUSED)'));check('settings pause, closing them resumes',S1===true&&S2===false,{S1,S2});await ctx.close();}

 /* 12: turning the phone: the phone keys stay, fit the new screen, and a tap types */
 {const ctx=await b.newContext({...devices['iPhone 13']});const pg=await ctx.newPage();pg.on('pageerror',e=>errors.push(e.message));
  await pg.goto('http://localhost:'+port+'/');await pg.waitForFunction(()=>window.__ev&&window.__ev('!!pad&&WORDS.length>0'));
  const res=[];for(const [w,h] of [[844,390],[390,664],[844,390]]){await pg.setViewportSize({width:w,height:h});await pg.waitForTimeout(700);
    res.push(await pg.evaluate(()=>{const k=document.getElementById('kbd'),r=k.getBoundingClientRect(),c=document.getElementById('cv'),st=document.querySelector('.stage').getBoundingClientRect();
      return {phone:k.classList.contains('phone'),fits:r.bottom<=innerHeight+1&&r.width<=innerWidth+1,aspect:Math.abs(c.height/c.width-st.height/st.width)<.02,balloon:document.querySelector('.kpop').classList.contains('on')};}));}
  const typed=JSON.parse(await ev(pg,"(()=>{const w=active();if(!w)return JSON.stringify({none:1});const p0=w.pos;padFor='';renderPad();const nk=nextKey(w);if(nk.shift)keyEls.ShiftLeft.click();keyEls[nk.code].click();return JSON.stringify({moved:w.pos>p0||!words.includes(w)});})()"));
  check('turning the phone keeps the phone keys and they still type',res.every(r=>r.phone&&r.fits&&r.aspect&&!r.balloon)&&typed.moved,{res,typed});await ctx.close();}

 /* 13: the phone toolbar: lessons open the list (paused), pause toggles, sound toggles both sound and music, all fit in one row */
 {const ctx=await b.newContext({...devices['iPhone 13']});const pg=await ctx.newPage();pg.on('pageerror',e=>errors.push(e.message));
  await pg.goto('http://localhost:'+port+'/');await pg.waitForFunction(()=>window.__ev&&window.__ev('!!pad&&WORDS.length>0'));
  const row=await pg.evaluate(()=>{const h=document.querySelector('header').getBoundingClientRect();return h.height<50&&[...document.querySelectorAll('header .gear')].every(b=>{const r=b.getBoundingClientRect();return r.top>=h.top&&r.bottom<=h.bottom&&r.right<=innerWidth;});});
  await pg.click('#lessonbtn');await pg.waitForTimeout(200);const L=JSON.parse(await ev(pg,'JSON.stringify({p:PAUSED,list:!document.querySelector("#pausem .plist").hidden})'));
  await pg.click('#pausem [data-a="back"]');await pg.click('#pausem [data-a="resume"]');await pg.click('#pausebtn');const P1=JSON.parse(await ev(pg,'JSON.stringify(PAUSED)'));await pg.click('#pausebtn');const P2=JSON.parse(await ev(pg,'JSON.stringify(PAUSED)'));
  await pg.click('#sndbtn');const S=await pg.evaluate(()=>[document.getElementById('sfx').checked,document.getElementById('mus').checked]);
  check('phone toolbar: one row, lessons, pause, sound',row&&L.p&&L.list&&P1&&!P2&&!S[0]&&!S[1],{row,L,P1,P2,S});await ctx.close();}

 /* 14: an upright phone throws words lower (85% of the height) and pulls them down faster */
 {const ctx=await b.newContext({...devices['iPhone 13']});const pg=await ctx.newPage();pg.on('pageerror',e=>errors.push(e.message));
  await pg.goto('http://localhost:'+port+'/');await pg.waitForFunction(()=>window.__ev&&window.__ev('!!pad&&WORDS.length>0'));await pg.waitForTimeout(600);
  const r=JSON.parse(await ev(pg,"(()=>{let top=1e9;for(let i=0;i<40;i++){words.length=0;spawnWord({txt:'ក'});const w=words[0];const apexY=w.y-w.vy*w.vy/(2*GRAV);top=Math.min(top,apexY);}words.length=0;return JSON.stringify({grav:GRAV,k:THROWK,top:Math.round(top),ground:GROUND,H,W});})()"));
  check('upright phone: lower throws, faster fall',r.H>r.W&&r.grav>480&&r.k===.85&&r.top>=40+0.15*(r.ground-200-40)-1,r);await ctx.close();}

 /* 15: a phone always gets a phone keyboard: even with a saved Mac/PC choice, and even when its browser says it is a Mac
     (iPad desktop mode, some apps' web views) */
 for(const [name,opts,pre] of [['iPhone with a saved Mac choice',{...devices['iPhone 13']},"localStorage.setItem('bk_dev','mac')"],
    ['touch screen that says it is a Mac',{viewport:{width:390,height:780},hasTouch:true,isMobile:true,userAgent:'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15'},'']]){
  const ctx=await b.newContext(opts);if(pre)await ctx.addInitScript(pre);const pg=await ctx.newPage();pg.on('pageerror',e=>errors.push(e.message));
  await pg.goto('http://localhost:'+port+'/');await pg.waitForFunction(()=>window.__ev&&window.__ev('!!pad&&WORDS.length>0'));
  const r=JSON.parse(await ev(pg,"JSON.stringify({dev:DEV,phone:document.getElementById('kbd').classList.contains('phone')})"));
  check(name+': phone keys',r.phone&&(r.dev==='ios'||r.dev==='android'),r);await ctx.close();}

 /* 16: Krut shoots its words up: a boss word leaves its beak rising, then falls */
 {const pg=await fresh();await jump(pg,'b3');
  await pg.waitForFunction(()=>window.__ev('words.some(w=>w.boss)'),null,{timeout:20000}).catch(()=>{});
  const r=JSON.parse(await ev(pg,"(()=>{const w=words.find(w=>w.boss);return JSON.stringify(w?{vy:Math.round(w.vy),y:Math.round(w.y),boss:boss&&boss.type}:{none:1});})()"));
  check('Krut shoots its words up',r.boss==='krut'&&r.vy<0,r);await pg.close();}

 /* 17: a hit letter flies the way the blow goes: an air strike's flight, or the striking limb's swing (an uppercut sends it up) */
 {const pg=await fresh();
  const r=JSON.parse(await ev(pg,`(()=>{const mk=()=>({txt:'ក',x:F.x+80,y:GROUND-200,u:['ក']});const out={};F.face=1;
    balls.length=0;launchBall(mk(),{ux:-1,uy:0});out.air=Math.sign(balls[0].vx);
    const set=k=>{F.atk={a:MV[k],w:null,job:{}};F.mode='atk';};
    set('uppercut');balls.length=0;launchBall(mk());out.up=Math.round(balls[0].vy);
    set('lowkick');balls.length=0;launchBall(mk());out.low=Math.round(balls[0].vy);
    F.face=-1;set('jab');balls.length=0;launchBall(mk());out.jabLeft=Math.sign(balls[0].vx);F.face=1;F.atk=null;balls.length=0;return JSON.stringify(out);})()`));
  check('a hit letter flies with the blow',r.air===-1&&r.up<r.low&&r.jabLeft===-1,r);await pg.close();}

 /* 18: Shift lessons: each row's shifted letters, and a mix pairing each letter with its shifted partner; the hint lights Shift */
 {const pg=await fresh();
  const K=JSON.parse(await ev(pg,"JSON.stringify([9,10,11,12,13].map(n=>lessonKeys(n)))"));
  await jump(pg,'s13');await pg.waitForTimeout(900);
  const H=JSON.parse(await ev(pg,"(()=>{const w=active();padFor='';renderPad();const nk=nextKey(w);return JSON.stringify({txt:w.txt,shift:nk&&nk.shift,lit:!!document.querySelector('[data-hint]')});})()"));
  check('shift lessons have the shifted letters',K[0].join('')==='ឈឺែឬទ'&&K[2].includes('ឃ')&&K[3].includes('ៗ')&&K[4][0]==='ឆ'&&K[4][1]==='ឈ'&&H.lit,{K:K.map(k=>k.join(' ')),H});await pg.close();}

 /* 19: destroying a typed word comes first: a word finished with no time left is cut down at once, and no typed word ever lands */
 {const pg=await fresh();await jump(pg,'mpairs');await pg.waitForFunction(()=>window.__ev('!!active()'),null,{timeout:8000}).catch(()=>{});
  const r=JSON.parse(await ev(pg,`(()=>{const w=active();w.y=GROUND+20;w.vy=200;locked=w;const a2=active();for(const u of w.u)typeUnit(u);return JSON.stringify({gone:!words.includes(w),txt:w.txt,same:a2===w,pos:w.pos,len:w.u.length,land:+landIn(w).toFixed(2)});})()`));
  check('a word typed at the last moment is destroyed, not lost',r.gone,r);await pg.close();}

 /* 20: the page declares UTF-8 itself: served with no charset in the header (as python's http.server does), Khmer still reads right */
 {const bare=http.createServer((q,s)=>{let p=path.join(ROOT,decodeURIComponent(q.url.split('?')[0]));if(p.endsWith('/'))p+='index.html';if(!fs.existsSync(p)){s.writeHead(404);return s.end();}
   s.writeHead(200,{'Content-Type':p.endsWith('.html')?'text/html':T[path.extname(p)]||'application/octet-stream'});fs.createReadStream(p).pipe(s);}).listen(0);
  const pg=await b.newPage();const errs=[];pg.on('pageerror',e=>errs.push(e.message));await pg.goto('http://localhost:'+bare.address().port+'/');await pg.waitForTimeout(1500);
  const r=await pg.evaluate(()=>({cs:document.characterSet,title:document.title,ok:!!window.__ev}));check('Khmer reads right with no charset header',r.cs==='UTF-8'&&r.title.startsWith('ល្បុក្កតោ')&&r.ok&&!errs.length,{...r,errs:errs.slice(0,2)});await pg.close();bare.close();}

 /* 21: a 1280x800 laptop sees the whole stage and the whole keyboard without scrolling */
 {const pg=await b.newPage({viewport:{width:1280,height:800}});await pg.goto('http://localhost:'+port+'/');await pg.waitForTimeout(1200);
  const r=await pg.evaluate(()=>({kb:Math.round(document.getElementById('kbd').getBoundingClientRect().bottom),st:Math.round(document.querySelector('.stage').getBoundingClientRect().bottom),vh:innerHeight}));
  check('stage and keyboard fit a 1280x800 screen',r.kb<=r.vh&&r.st<r.kb,r);await pg.close();}

 /* 22: on an iPhone the score and combo stay inside the screen, even with big numbers */
 {const ctx=await b.newContext({...devices['iPhone 13']});const pg=await ctx.newPage();await pg.goto('http://localhost:'+port+'/');await pg.waitForTimeout(1200);
  const r=await pg.evaluate(()=>{document.getElementById('score').textContent='9999';document.getElementById('combo').textContent='999';const c=document.getElementById('combo').getBoundingClientRect();return {right:Math.round(c.right),vw:innerWidth,sw:document.documentElement.scrollWidth};});
  check('phone HUD stays inside the screen',r.right<=r.vw&&r.sw<=r.vw,r);await ctx.close();}

 /* 23: rivals carry words: each letter knocks him back, the last knocks him down; a wrong key lets him strike back */
 {const pg=await fresh();
  const a=JSON.parse(await ev(pg,"(()=>{G.phase='wave';words.length=0;spawnFoe({x:F.x+230,kind:0,txt:'ទុក'});const f=FOES[FOES.length-1];f.mode='guard';f.atkT=99;locked=f.w;const x0=f.x;const bad=f.w.u[0]==='ក'?'ខ':'ក';typeUnit(bad);return JSON.stringify({x0,counter:f.mode,carry:f.w.foe===f,anchored:!!f.w.anchor});})()"));
  await pg.waitForTimeout(1200);
  await ev(pg,"(()=>{const f=FOES.find(f=>f.w);f.mode='guard';f.hurtT=0;f.atkT=99;window.__f=f;window.__x=f.x;locked=f.w;typeUnit(f.w.u[0]);return 1;})()");
  await pg.waitForFunction(()=>window.__ev('window.__f.hurtT>0||Math.abs(window.__f.x-window.__x)>20'),null,{timeout:5000}).catch(()=>{});
  const k=JSON.parse(await ev(pg,"JSON.stringify({moved:Math.round(Math.abs(window.__f.x-window.__x)),hurt:window.__f.hurtT>0})"));
  await ev(pg,"(()=>{const f=window.__f;f.atkT=99;locked=f.w;for(const u of f.w.u.slice(f.w.pos))typeUnit(u);return 1;})()");
  await pg.waitForFunction(()=>window.__ev("window.__f.mode==='ko'"),null,{timeout:8000}).catch(()=>{});
  const d=JSON.parse(await ev(pg,"JSON.stringify({mode:window.__f.mode,word:words.some(w=>w.foe===window.__f)})"));
  check('rivals: carried word, knock-back, knock-down, counter',a.carry&&a.anchored&&a.counter==='strike'&&(k.hurt||k.moved>20)&&d.mode==='ko'&&!d.word,{a,k,d});await pg.close();}

 /* 24: a clean streak unlocks signature finishers (spinning elbow at 15) and the camera punches in on it */
 {const pg=await fresh();
  const r=JSON.parse(await ev(pg,"(()=>{const o={};for(const n of [0,3,6,10,15]){CLEAN=n;o[n]=sigMove();}CLEAN=0;return JSON.stringify(o);})()"));
  await ev(pg,"punch(F.x,GROUND-200,.1,.3);1");await pg.waitForTimeout(120);const z=+(await ev(pg,'zk'));
  check('signature moves follow the clean streak, with a camera punch-in',r[0]===null&&r[3]==='elbow'&&r[6]==='knee'&&r[10]==='flyknee'&&r[15]==='spinelbow'&&z>1.05,{r,z});await pg.close();}

 /* 25: krama rank: white, green, blue, red, brown, black, gold; promoted one step by accuracy and speed, and saved */
 {const pg=await fresh();
  const r=JSON.parse(await ev(pg,"(()=>{RANK=0;RK.length=0;const t=performance.now()/1000;for(let i=0;i<60;i++)RK.push({ok:i%20!==0,t:t-60+i*.5});rankCheck();const a=RANK;RK.length=0;for(let i=0;i<60;i++)RK.push({ok:i%2===0,t:t-60+i*.5});rankCheck();return JSON.stringify({order:RANKS.map(r=>r.en).join(),fast:a,sloppy:RANK,saved:store.get('bk_rank')});})()"));
  check('krama rank order and promotion',r.order==='white,green,blue,red,brown,black,gold'&&r.fast===1&&r.sloppy===1&&r.saved===1,r);await pg.close();}

 /* 26: after a fight: speed, accuracy, the three weakest keys, and a drill on them that returns to the campaign */
 {const pg=await fresh();await jump(pg,'l2');await pg.waitForTimeout(300);
  await ev(pg,"FS={k:40,g:36,span:30,lt:0,miss:{'ក':3,'ង':2,'ឹ':1}};showFight();1");
  const c=await pg.evaluate(()=>({shown:!document.getElementById('fightm').hidden,text:document.querySelector('#fightm .fstats').textContent}));
  await pg.waitForTimeout(500);await pg.click('#fightm [data-a=weak]');
  const m=JSON.parse(await ev(pg,"JSON.stringify({mode:G.mode,U:G.weakU,P:PAUSED})"));
  await ev(pg,"G.weakN=12;words.length=0;1");await pg.waitForTimeout(400);
  const e=JSON.parse(await ev(pg,"JSON.stringify({mode:G.mode,level})"));
  check('fight stats and the weak-key drill',c.shown&&c.text.includes('៩០%')&&m.mode==='weak'&&m.U.join()==='ក,ង,ឹ'&&!m.P&&e.mode===null&&e.level===2,{c,m,e});await pg.close();}

 check('no page errors',errors.length===0,errors.slice(0,3));
 await b.close();srv.close();fs.rmSync(ROOT,{recursive:true,force:true});const failed=results.filter(x=>!x).length;console.log(failed?failed+' FAILED':'ALL PASS');process.exit(failed?1:0);})();
