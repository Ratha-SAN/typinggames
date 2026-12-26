# Khmer Typing Games

Typing games for the standard NiDA Khmer keyboard, split out of
[modern-khmer-keyboard-tutor](https://github.com/Ratha-SAN/modern-khmer-keyboard-tutor).

- **InkBow (ធ្នូទឹកខ្មៅ)** — `public/inkbow.html`. A stick-figure archer drawn in blue ballpoint shoots the
  raining words as you type them, on a typewriter keyboard that copies Mac, Windows, iPhone and Android layouts.
  Learn (lesson games), Play, Young kids and Kids modes, levels with a boss, voices for young kids.
- **Letter Song (ចម្រៀងអក្សរ)** — `public/letter-song.html`. An ink-and-rice-paper rhythm game for children about
  4–6: letters fall down lanes and the child types each one on the phone's own Khmer keyboard (or taps the
  circles). "Wait for me" holds each note at the line; ten songs teach the 33 consonants.
- **Bokator Strike** — `public/bokator/`. A Bokator fighter strikes the Khmer words you type: levels with five bosses
  from Khmer myth, typing-tutor lessons (letters raised on water, fire and rock columns), training modes (60-second trial,
  lookalike pairs, subscripts and vowels, sentences), and an on-screen keyboard that copies Mac, PC, iPhone or Android.
  `tests/bokator-regressions.test.js` covers the bugs fixed so far and runs in CI on every pull request that touches it.
- `public/index.html` is the games hub.

Plain static files, no build step. Serve `public/` with any static server to try it locally.

## Hosting (Cloudflare Pages)

The site is **https://typinggames.bykhmer.com/**, served by Cloudflare Pages straight from this repo (no build step).

One-time setup in the Cloudflare dashboard:

1. **Workers & Pages → Create → Pages → Connect to Git** → choose `Ratha-SAN/typinggames`.
2. Build settings: framework preset **None**, build command **empty**, build output directory **`public`**,
   production branch **`main`**. Every push to `main` then deploys by itself.
3. The project → **Custom domains → Set up a custom domain** → `typinggames.bykhmer.com` (the `bykhmer.com` zone
   is already on Cloudflare, so the DNS record is added for you).
4. Firebase console → Authentication → Settings → **Authorized domains** → add `typinggames.bykhmer.com`, so
   sign-in works. `public/firebase-config.js` gives `auth.js` the web config on this domain.

`public/_headers` sets the cache rules on Cloudflare. A Firebase Hosting setup (`firebase.json`, site
`typinggames`) is kept as an optional fallback; its workflow runs only when started by hand.

## Notes

- `inkbow.html` began as a copy of the tutor's `typewriter.html` with the writing page turned off; the writing
  code it still carries can be trimmed later.
- Saved games, bests and settings live in the browser (`lamplight.v1` for InkBow, `kids_*` for Letter Song) and
  sync through the account where `auth.js` supports it. A new domain starts with fresh local data.
- Fonts: Noto Serif Khmer and Kantumruy Pro (SIL Open Font License, see `public/fonts/`).
