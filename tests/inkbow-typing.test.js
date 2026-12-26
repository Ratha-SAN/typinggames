/* InkBow typing: every way in (computer keys in Khmer and English, a phone's own keyboard, the on-screen heads) reaches the
   word, and right typing is never counted as a mistake. Run from the repo root: node tests/inkbow-typing.test.js
   Reads the game through window.__inkbowGame, which the page only exposes under browser automation. */
const path = require('path'), { execSync, spawn } = require('child_process');
const { chromium, devices } = require(path.join(execSync('npm root -g').toString().trim(), 'playwright'));
const PORT = 8800 + Math.floor(Math.random() * 100), URL = `http://localhost:${PORT}/inkbow.html`;
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
/* one still word on an otherwise empty field */
const word = (p, ...ts) => p.evaluate(ts => {
  const g = __inkbowGame(); Object.assign(g, { lock: null, combo: 0, kBad: 0, kOk: 0, lives: 5, shots: [], arrows: [], spawnT: 999, paused: false });
  g.words = ts.map((t, i) => ({ t, ch: [...t], n: 0, x: g.W / 2, y: g.H * (.5 - i * .15), vy: 0, w: 80, hit: false, err: 0, shown: 0, ox: 0, vox: 0, oy: 0, voy: 0, rot: 0, vrot: 0, stun: 0, vib: 0, jx: 0, jy: 0 }));
}, ts);
const res = p => p.evaluate(() => { const g = __inkbowGame(); return { ok: g.kOk, bad: g.kBad, lock: g.lock && g.lock.t }; });
async function game(b, opts, lang) {
  const c = await b.newContext(opts);
  await c.addInitScript(l => { if (!localStorage.getItem('lamplight.v1')) localStorage.setItem('lamplight.v1', JSON.stringify({ lang: l, docs: [{ id: 'a', text: '', t: 1 }], cur: 'a' })); }, lang);
  const p = await c.newPage(); p.errs = []; p.on('pageerror', e => p.errs.push(e.message));
  await p.goto(URL); await p.click('#gmenu button[data-m="play"]'); await p.waitForTimeout(700); return p;
}
const clean = (r, n, m) => ok(r.ok === n && r.bad === 0, `${m} (${r.ok}/${n} right, ${r.bad} mistakes)`);
(async () => {
  const srv = spawn('python3', ['-m', 'http.server', String(PORT), '-d', path.join(__dirname, '..', 'public')], { stdio: 'ignore' });
  await new Promise(r => setTimeout(r, 800));
  const b = await chromium.launch();
  try {
    /* ---- a computer, English ---- */
    let p = await game(b, { viewport: { width: 1280, height: 800 } }, 'en');
    await word(p, 'heart'); await p.keyboard.type('heart'); clean(await res(p), 5, 'computer keys type English');
    await word(p, 'heart'); await p.keyboard.type('HEART'); clean(await res(p), 5, 'caps lock is not a mistake');
    await word(p, 'heart'); await p.keyboard.type('hx'); let r = await res(p); ok(r.ok === 1 && r.bad === 1, 'a wrong key is still a mistake');
    await word(p, 'heart', 'moon'); await p.keyboard.type('he'); ok((await res(p)).lock === 'heart', 'typing locks on to a word');
    await p.keyboard.press('Backspace'); ok(!(await res(p)).lock, 'Backspace lets the word go');
    await p.keyboard.type('m'); ok((await res(p)).lock === 'moon', 'and another word can be typed');
    await word(p, 'heart'); await p.keyboard.type('he art'); clean(await res(p), 5, 'a space is not a mistake');
    /* ---- a computer, Khmer (NiDA by key position) ---- */
    const pk = await game(b, { viewport: { width: 1280, height: 800 } }, 'km');
    await word(pk, 'កាត'); for (const k of ['KeyK', 'KeyA', 'KeyT']) await pk.keyboard.press(k); clean(await res(pk), 3, 'computer keys type Khmer');
    await word(pk, 'កាត'); await pk.keyboard.down('KeyK'); for (let i = 0; i < 6; i++) await pk.keyboard.down('KeyK'); await pk.keyboard.up('KeyK');
    clean(await res(pk), 1, 'holding a key down is one press');
    const say = async (w, keys, n, m) => { await word(pk, w); for (const s of keys) await pk.keyboard.insertText(s); clean(await res(pk), n, m); };
    await say('ម្ដាយ', [...'ម្តាយ'], 5, 'coeng ត for coeng ដ (they look the same)');
    await say('មិត្ត', [...'មិត្ដ'], 5, 'coeng ដ for coeng ត');
    await say('ញ៉ាំ', ['ញ', '៉', 'ាំ'], 4, 'a two-letter key (ាំ)');
    await say('កា', ['ក', '\u200b', 'ា'], 2, "a Khmer space bar's invisible space");
    await word(pk, 'តា'); await pk.keyboard.insertText('ដ'); r = await res(pk); ok(r.ok === 0 && r.bad === 1, 'but a full ដ is not a ត');
    /* ---- a phone with its own keyboard ---- */
    const ph = await game(b, { ...devices['Pixel 7'] }, 'en');
    await ph.click('#gameKb'); await ph.waitForTimeout(300);
    ok(await ph.evaluate(() => document.activeElement.id === 'ta' && document.activeElement.inputMode === 'text'), "machine keys off: the phone's own keyboard can open");
    ok(await ph.evaluate(() => document.getElementById('ta').getAttribute('autocapitalize') === 'none'), 'it does not capitalise');
    const cdp = await ph.context().newCDPSession(ph);
    const compose = async (steps, done) => { for (const t of steps) await cdp.send('Input.imeSetComposition', { text: t, selectionStart: t.length, selectionEnd: t.length }); if (done) await cdp.send('Input.insertText', { text: done }); };
    await word(ph, 'heart'); await compose(['h', 'he', 'hea', 'hear', 'heart'], 'heart'); clean(await res(ph), 5, 'letters built up into a word come once each');
    await word(ph, 'moon'); await compose(['m', 'mo', 'moo', 'moon'], 'moon'); clean(await res(ph), 4, 'and the next word too');
    ok(await ph.evaluate(() => document.getElementById('ta').value === ''), 'the typing box is left empty');
    /* ---- the on-screen heads ---- */
    const tap = await game(b, { ...devices['iPhone 13'] }, 'km'); await word(tap, 'កាត'); await tap.evaluate(() => 0);
    for (const ch of 'កាត') { const h = await tap.evaluateHandle(ch => [...document.querySelectorAll('.tbar')].find(b => b.dataset.c && b.querySelector('.slug b') && b.querySelector('.slug b').textContent.replace('◌', '') === ch), ch); const bx = await h.asElement().$('.slug').then(s => s.boundingBox()); await tap.touchscreen.tap(bx.x + bx.width / 2, bx.y + bx.height / 2); await tap.waitForTimeout(80); }
    clean(await res(tap), 3, 'tapping the heads');
    for (const q of [p, pk, ph, tap]) ok(q.errs.length === 0, 'no page errors ' + q.errs.join(' | '));
  } finally { await b.close(); srv.kill(); }
  console.log(fails ? `${fails} FAILED` : 'all passed'); process.exit(fails ? 1 : 0);
})();
