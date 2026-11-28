# Khmer Typing Games

Typing games for the standard NiDA Khmer keyboard, split out of
[modern-khmer-keyboard-tutor](https://github.com/Ratha-SAN/modern-khmer-keyboard-tutor).

- **InkBow (ធ្នូទឹកខ្មៅ)** — `public/inkbow.html`. A stick-figure archer drawn in blue ballpoint shoots the
  raining words as you type them, on a typewriter keyboard that copies Mac, Windows, iPhone and Android layouts.
  Learn (lesson games), Play, Young kids and Kids modes, levels with a boss, voices for young kids.
- **Letter Song (ចម្រៀងអក្សរ)** — `public/letter-song.html`. An ink-and-rice-paper rhythm game for children about
  4–6: letters fall down lanes and the child types each one on the phone's own Khmer keyboard (or taps the
  circles). "Wait for me" holds each note at the line; ten songs teach the 33 consonants.
- `public/index.html` is the games hub.

Plain static files, no build step. Serve `public/` with any static server to try it locally.

## Hosting (Firebase)

`firebase.json` deploys `public/` to the Hosting site **`typinggames`** in the same Firebase project as the
tutor (`modernkhmertyping`), so sign-in and progress sync are shared (`auth.js` reads the web config from
`/__/firebase/init.json`). `.github/workflows/firebase-hosting.yml` deploys on every push to `main`.

One-time setup:

1. Firebase console → Hosting → **Add another site** → site ID `typinggames` (if that ID is taken, pick another
   and change `"site"` in `firebase.json`).
2. GitHub → this repo → Settings → Secrets and variables → Actions → add **`FIREBASE_SERVICE_ACCOUNT`** with the
   same service-account JSON key the tutor repo uses. The account needs the *Firebase Hosting Admin* and
   *Service Usage Consumer* roles.
3. Firebase console → Authentication → Settings → **Authorized domains** → add `typinggames.web.app` so Google
   sign-in works on the new site.

## Notes

- `inkbow.html` began as a copy of the tutor's `typewriter.html` with the writing page turned off; the writing
  code it still carries can be trimmed later.
- Saved games, bests and settings live in the browser (`lamplight.v1` for InkBow, `kids_*` for Letter Song) and
  sync through the account where `auth.js` supports it. A new domain starts with fresh local data.
- Fonts: Noto Serif Khmer and Kantumruy Pro (SIL Open Font License, see `public/fonts/`).
