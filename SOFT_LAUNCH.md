# RUNOVA — Soft launch pack

## Short description
RUNOVA is a cricket scoring and player-passport app for local, gully and club cricket. Score ball-by-ball offline, share a live score link, and keep every record grounded in what actually happened.

## Feature list
- Ball-by-ball scoring: runs, wides, no-balls, byes, leg-byes, wickets, corrections and undo — all event-sourced and audited.
- Offline-first: complete matches without internet; sync automatically on reconnect; merge edits from multiple devices by event id.
- Guest scoring: start and finish a match with no account; claim matches after signing in.
- Live public score link: spectators watch without logging in; page auto-refreshes.
- Voice scoring: English, Hinglish and Devanagari commands with confirmation tones.
- Gully modes: street/tennis, rubber ball, box/indoor, common player, Last Man Standing, custom overs and powerplay.
- Team roles: Owner, Admin, Scorer, Captain, Manager, Player — scoring and edits restricted by role.
- Match templates: save a full setup and start the next match in one tap.
- Player passports: career stats, form graph (last 5/10), badges, awards, verification.
- Tournaments: points table, NRR, fixtures and a public tournament page.
- AI match summaries and reports (server-side Gemini proxy, grounded in recorded data).

## Privacy / data note
- Account data lives per account in PostgreSQL (or SQLite locally). Only the signed-in account can read its dataset.
- Public links expose only the match or tournament explicitly shared; no personal contact details are included.
- Guest data stays on the device until claimed; nothing is uploaded without an account.
- Firebase web config is public by design. The Gemini key stays server-side only.
- No ads. Core scoring, live link, scorecard, basic stats and gully modes are free.

## Assets
- App icon: `public/icon.svg`
- Original illustrations: `public/story-*.svg`, `public/sticker-*.svg`

## Real-device test checklist
1. Score a full match with the internet switched off, then reconnect and confirm sync.
2. Score part of a match on two devices and confirm events merge without duplicates.
3. Try voice commands in a noisy ground: "four", "wide", "no ball two runs", "viket bowled".
4. Start as guest, finish, sign in and claim all matches.
5. Open the public link on another phone and confirm it updates without refresh.
6. Run a 40–50 over match and check the scorer stays responsive.
7. Verify innings-2 opening lineup (striker, non-striker, bowler) on a real phone.
8. Test on a low-end Android device with reduced motion enabled.

## Build / deploy
See `DEPLOYMENT.md`. Tests: `npm test` (28 passing). Build: `npm run build`.
