/* InkBow lessons: a steady stream of letters (never an empty sky, no pause between rounds), quicker in portrait than in
   landscape, letters already falling change speed when the phone turns, the round roll-over keeps its bonus and puts no
   banner over the letters. Run from the repo root: node tests/inkbow-lesson-flow.test.js
   Reads the game through window.__inkbowGame, which the page only exposes under browser automation (navigator.webdriver). */
const path = require('path'), { execSync, spawn } = require('child_process');
const { chromium, devices } = require(path.join(execSync('npm root -g').toString().trim(), 'playwright'));
const PORT = 8700 + Math.floor(Math.random() * 100), URL = `http://localhost:${PORT}/inkbow.html`;
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
const G = (p, f) => p.evaluate(f);
async function lesson(ctx) {
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(URL); await p.click('#gmenu button[data-m="learn"]'); await p.waitForTimeout(300);
  await p.click('[data-l]'); await p.waitForTimeout(600); return { p, errs };
}
(async () => {
  const srv = spawn('python3', ['-m', 'http.server', String(PORT), '-d', path.join(__dirname, '..', 'public')], { stdio: 'ignore' });
  await new Promise(r => setTimeout(r, 800));
  const b = await chromium.launch();
  try {
    const port = await b.newContext({ ...devices['iPhone 13'] });
    let { p, errs } = await lesson(port);
    ok(await G(p, () => !!window.__inkbowGame && window.__inkbowGame().mode === 'lesson'), 'a lesson game is running');
    /* 1. never an empty sky: sample for a lit key for 10 s, answering about a third of the prompts */
    let empty = 0, maxEmpty = 0; const t0 = Date.now();
    while (Date.now() - t0 < 10000) {
      if (await p.$('.tbar .slug.hint')) empty = 0; else { empty += 200; maxEmpty = Math.max(maxEmpty, empty); }
      if (Math.random() < .35) { const h = await p.$('.tbar .slug.hint'); if (h) await h.click().catch(() => {}); }
      await p.waitForTimeout(200);
    }
    ok(maxEmpty <= 800, `never more than 0.8 s with nothing to type (longest ${maxEmpty} ms)`);
    /* 2. portrait is quicker than landscape: fall speed per screen height, and the gap between letters */
    const pr = await G(p, () => { const g = window.__inkbowGame(); return { sp: g.sp / g.H, iv: g.interval, ori: g.ori }; });
    /* 3. turning the phone: letters already falling change speed by the same factor */
    await p.waitForFunction(() => window.__inkbowGame().words.some(w => !w.boss && !w.hit), null, { timeout: 5000 }).catch(() => {}); /* a letter must be in the air */
    const before = await G(p, () => { const g = window.__inkbowGame(); g.paused = true; return g.words.filter(w => !w.boss && !w.hit).map(w => w.vy); });
    await p.setViewportSize({ width: 844, height: 390 }); await p.waitForTimeout(500);
    const ls = await G(p, () => { const g = window.__inkbowGame(); return { sp: g.sp / g.H, iv: g.interval, ori: g.ori, vy: g.words.filter(w => !w.boss && !w.hit).map(w => w.vy) }; });
    ok(pr.ori > ls.ori && Math.abs(pr.sp / ls.sp - 1.25 / .8) < .01, `portrait falls ${(pr.sp / ls.sp).toFixed(2)}× faster than landscape (per screen height)`);
    ok(pr.iv < ls.iv, `letters come more often in portrait (${pr.iv.toFixed(2)} s) than landscape (${ls.iv.toFixed(2)} s)`);
    const k = ls.ori / pr.ori, n = Math.min(before.length, ls.vy.length);
    ok(n > 0 && before.slice(0, n).every((v, i) => Math.abs(ls.vy[i] - v * k) < 1e-6), `falling letters re-speed on rotation (×${k.toFixed(2)}, ${n} letters)`);
    await p.setViewportSize({ width: 390, height: 664 }); await p.waitForTimeout(400);
    const back = await G(p, () => window.__inkbowGame().ori);
    ok(back === pr.ori, 'and back again when the phone is turned upright');
    /* 4. round roll-over: straight on, with the bonus, and no banner over the letters */
    const r = await G(p, () => { const g = window.__inkbowGame(); g.paused = false; const s0 = g.score, lw0 = g.lw; g.spawned = g.count; return { s0, lw0 }; });
    await p.waitForTimeout(300);
    const r2 = await G(p, () => { const g = window.__inkbowGame(); return { s: g.score, lw: g.lw, banner: g.banner, phase: g.phase }; });
    ok(r2.lw === r.lw0 + 1 && r2.phase === 'waves', `the next round starts at once (round ${r.lw0} → ${r2.lw})`);
    ok(r2.s >= r.s0 + 20, `the round bonus is still paid (+${r2.s - r.s0})`);
    ok(!(r2.banner > 0), 'no banner over the falling letters on the roll-over');
    ok(errs.length === 0, 'no page errors ' + errs.join(' | '));
    await port.close();
    /* 5. play mode is untouched: no orientation factor, normal wave banner */
    const pc = await b.newContext({ ...devices['iPhone 13'] }); const pp = await pc.newPage();
    await pp.goto(URL); await pp.click('#gmenu button[data-m="play"]'); await pp.waitForTimeout(600);
    ok(await G(pp, () => window.__inkbowGame().ori === 1), 'play mode keeps the standard speed');
    await pc.close();
  } finally { await b.close(); srv.kill(); }
  console.log(fails ? `${fails} FAILED` : 'all passed'); process.exit(fails ? 1 : 0);
})();
