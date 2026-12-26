/* Letter Song: both on-screen keyboards, physical keys, the phone keyboard path, typing ahead, bounced keys, mistakes,
   the painting that grows with the song, and leaving a song as it ends. Run from the repo root: node tests/letter-song.test.js
   Reads the game through window.__kids. The parts run side by side, each in its own page. */
const path = require('path'), { execSync, spawn } = require('child_process');
const { chromium, devices } = require(path.join(execSync('npm root -g').toString().trim(), 'playwright'));
const PORT = 8900 + Math.floor(Math.random() * 90), URL = `http://localhost:${PORT}/letter-song.html`;
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
const DESK = { viewport: { width: 1280, height: 800 } }, PHONE = devices['iPhone 13'];
const KEY = { 'ក': ['KeyK', 0], 'ខ': ['KeyX', 0], 'គ': ['KeyK', 1] }; // song 1
const st = p => p.evaluate(() => __kids.state());
const has = (p, sel, c) => p.evaluate(([s, c]) => document.querySelector(s).classList.contains(c), [sel, c]);
const next = s => s.notes.find(n => !n.hit && !n.miss && !n.early);
let browser;
async function open(name, opt, store) {
  const c = await browser.newContext(opt), p = await c.newPage(); p.errs = [];
  p.on('pageerror', e => p.errs.push(e.message)); p.on('console', m => m.type() === 'error' && p.errs.push(m.text()));
  if (store) await p.addInitScript(o => { for (const k in o) localStorage[k] = o[k]; }, store);
  await p.goto(URL); p.end = async () => {
    ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), name + ': no sideways scroll');
    ok(!p.errs.length, name + ': no errors ' + p.errs.join(' | ')); await c.close(); };
  return p;
}
const song = async (p, i = 0) => { await p.click(`.song >> nth=${i}`); await p.waitForFunction(() => __kids.state() && !__kids.state().over); };
const frozen = p => p.waitForFunction(() => __kids.state().frozen, null, { timeout: 15000 });
/* types the whole song; ahead = do not wait for the note to reach its circle */
async function play(p, type, ahead) {
  const t0 = Date.now();
  while (Date.now() - t0 < 90000) { const s = await st(p); if (s.over) break; const n = next(s);
    if (n && (ahead ? n.time - s.t < 2 : s.frozen)) { await type(n.ch); await p.waitForTimeout(ahead ? 90 : 20); } else await p.waitForTimeout(20); }
  await p.waitForTimeout(100); return { s: await st(p), sec: (Date.now() - t0) / 1000, stars: await p.locator('#doneStars b').count() };
}
const clickKeys = p => async ch => { const [c, l] = KEY[ch]; if (l) await p.dispatchEvent('[data-c=ShiftLeft]', 'mousedown'); await p.dispatchEvent(`[data-c=${c}]`, 'mousedown'); };

const parts = {
  async desktopClicks() {
    const p = await open('desktop', DESK); ok((await p.textContent('#modeKb')).trim() === '⌨️ ក្ដារចុច', 'desktop: mode chip wording');
    await song(p); ok(await p.isVisible('#vkb'), 'desktop: keyboard shown');
    ok(await p.evaluate(() => document.getElementById('play').getBoundingClientRect().width <= 860), 'desktop: centred column');
    await p.click('#platMac'); ok(await p.textContent('[data-c=AltLeft]') === 'option', 'desktop: Mac labels');
    await p.reload(); ok(await p.textContent('[data-c=MetaLeft]') === 'command', 'desktop: Mac remembered');
    await song(p); await p.click('#platWin'); ok(await p.textContent('[data-c=ControlLeft]') === 'Ctrl', 'desktop: Windows labels');
    let cues = true; const click = clickKeys(p);
    const r = await play(p, async ch => { const [c, l] = KEY[ch]; await p.waitForTimeout(30);
      if (!await has(p, `[data-c=${c}]`, 'tgt') || await has(p, '[data-c=ShiftLeft]', 'tgt') !== !!l) cues = false; await click(ch); });
    ok(cues, 'desktop: the ringed key (and Shift) follows the note'); ok(r.stars === 3 && !r.s.paused, 'desktop: clicking keys gives 3 stars, never pauses');
    ok(r.s.streak === 0 && r.s.art === 8, 'desktop: the painting is finished (' + r.s.art + '/8)'); await p.end();
  },
  async physicalKeysAhead() {
    const p = await open('typing ahead', DESK); await song(p);
    const r = await play(p, ch => p.keyboard.press((KEY[ch][1] ? 'Shift+' : '') + KEY[ch][0]), true);
    ok(r.s.over && r.stars === 3 && r.s.firstTry === r.s.notes.length, 'typing ahead: every early key counts, 3 stars');
    ok(r.sec < 15, `typing ahead: the song keeps up with a quick typist (${r.sec.toFixed(1)} s)`);
    await p.click('#againBtn'); await p.waitForTimeout(200); await p.evaluate(() => document.getElementById('kin').blur()); await p.waitForTimeout(300);
    ok((await p.textContent('#tapType')).includes('ដើម្បីវាយបន្ត'), 'desktop: pause veil wording'); await p.end();
  },
  async phoneGameKeyboard() {
    const p = await open('iPhone', PHONE); ok(await p.getAttribute('#modeVk', 'aria-pressed') === 'true', 'iPhone: game keyboard by default');
    await song(p); ok(await p.isVisible('#vkb') && !await p.$('[data-c=Tab]'), 'iPhone: phone-shaped keyboard');
    ok(await p.evaluate(() => document.activeElement.id !== 'kin'), 'iPhone: system keyboard stays closed');
    const r = await play(p, async ch => { const [c, l] = KEY[ch]; if (l) await p.tap('[data-c=ShiftLeft]'); await p.tap(`[data-c=${c}]`); });
    ok(r.stars === 3, 'iPhone: tapping keys gives 3 stars'); await p.end();
  },
  async phoneSystemKeyboard() {
    const p = await open('phone keyboard', PHONE, { kidsMode: 'kb' }); await song(p); ok(!await p.isVisible('#vkb'), 'phone keyboard mode: ours is hidden');
    const cdp = await p.context().newCDPSession(p); let word = '', n = 0; // even songs of plain inserts, then a composing word that only grows
    const r = await play(p, async ch => { if (n++ < 14) await cdp.send('Input.insertText', { text: ch });
      else { word += ch; await cdp.send('Input.imeSetComposition', { text: word, selectionStart: word.length, selectionEnd: word.length }); await p.waitForTimeout(170); } });
    ok(r.stars === 3 && r.s.firstTry === r.s.notes.length, 'phone keyboard mode: inserted and composed letters each count once'); await p.end();
  },
  async rules() {
    const p = await open('rules', PHONE); await song(p); const press = ch => p.evaluate(c => __kids.press(c), ch);
    await frozen(p); await press('ខ'); let s = await st(p); ok(s.notes[0].wrong === 1 && s.streak === 0, 'a wrong letter is marked');
    await press('ក'); await frozen(p); await press('ក'); await press('ក'); s = await st(p);
    ok(s.notes.slice(2).every(n => !n.wrong), 'a bounced second tap of the same key is not a mistake');
    /* leave exactly as a song ends and start another: the first song's ending must not finish the second */
    await p.evaluate(() => new Promise(done => { const f = () => { const s = __kids.state(); const n = s.notes.find(x => !x.hit && !x.early); if (!n) { document.getElementById('backBtn').click(); __kids.start(1); return done(); }
      __kids.press(n.ch); requestAnimationFrame(f); }; f(); }));
    await p.waitForTimeout(1500); s = await st(p); ok(s.i === 1 && !s.over, 'a song left as it ends does not end the next one'); await p.end();
  },
  async tempo() {
    const p = await open('own tempo', PHONE, { kidsWait: 'off' }); await song(p);
    const at = lead => p.evaluate(lead => new Promise(r => { const f = () => { const s = __kids.state(), i = s.notes.findIndex(x => !x.hit && !x.miss && !x.early);
      if (s.notes[i].time - s.t < lead) { __kids.press(s.notes[i].ch); return r(__kids.state().notes[i]); } requestAnimationFrame(f); }; f(); }), lead);
    let n = await at(1.2); ok(!n.hit && !n.early && !n.wrong, 'no waiting: far too early is ignored, not punished');
    n = await at(.2); ok(n.hit, 'no waiting: on the circle counts'); await p.end();
  },
  async calm() {
    const p = await open('reduced motion', { ...PHONE, reducedMotion: 'reduce' }); await song(p); await frozen(p);
    await p.tap('[data-c=KeyK]'); await p.waitForTimeout(200); ok((await st(p)).notes[0].hit, 'reduced motion: still plays'); await p.end();
  }
};
(async () => {
  const srv = spawn('python3', ['-m', 'http.server', String(PORT), '-d', path.join(__dirname, '..', 'public')], { stdio: 'ignore' });
  await new Promise(r => setTimeout(r, 800)); browser = await chromium.launch();
  try { await Promise.all(Object.entries(parts).map(([k, f]) => f().catch(e => ok(false, k + ': ' + e.message.split('\n')[0])))); }
  finally { await browser.close(); srv.kill(); }
  console.log(fails ? `${fails} failed` : 'all passed'); process.exit(fails ? 1 : 0);
})();
