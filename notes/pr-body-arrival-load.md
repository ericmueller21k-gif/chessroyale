# 1,000 players arriving at once: /api/me reads each table once, and an overload waits in line

**Lane: full** (accounts and sign-in): `full-e2e` label, and an independent review.

**What players see.** Only when the database is overloaded: the loading screen says "Servers are busy. You're in line…" and their account loads by itself. Before, some got an error or an account that looked empty. PLAY puts them in line the same way, and a sign-in waits there already signed in.

**What changed**
- `/api/me` answers from shared reads (`packages/server/src/reads.ts`): one trip for reads asked together, each table once. The answers match main's word for word (`arrival.test.ts`, a snapshot made on main).
- An overloaded D1 is "busy" (503) for reads and the app's load, and a place in line for PLAY. No part of a profile falls back on an overload but the flag's country, which the next load saves. Other actions still fail, with "Servers are busy. Try again in a moment."; buys and crate opens are sent once more with the same request id, as before.
- The app asks again after random, growing waits (2 to 10 s, half to one and a half times) for two minutes, then shows today's Try again. Each ask is worked out anew, so a game begun in another tab meanwhile is never settled as left.
- From the review: "Let bots fill" keeps your seat in an overload; an emailed code isn't spent for nothing once the session is made; a guest is never made twice; the Battle Tower's reads get their one retry back.

| D1 statements / trips | Before | Now |
| --- | ---: | ---: |
| `/api/me`, new account | 41 / 40 | 24 / 7 |
| `/api/me`, returning | 37 / 37 | 16 / 3 |
| Whole arrival, new / returning | 74 / 62 | 55 / 41 |

**Measured locally** (500 players at staging's rate, `reports/load/local-500-arrival.md`): `/api/me` in the Worker 1,210 → 216 ms p50 for guests, 1,833 → 562 ms signed in; D1 reads down 42% and 20%. A local D1 never overloads, so how many of 1,000 now get in is still unproven: only a staging run shows it (commands and cost, about 12 cents, in the report). Not run.

**Left, and why:** each open app's `/api/events` read a minute (a kept copy would bring closed notices back); the session, read on every call (now the biggest read, about 12 a signed-in player in the local run; brief in `notes/briefs/session-read-once.md`); D1 read replication (large); away removals (never reproduced locally); friends' 8 and trades' 5 statements; an open trade window's ask every 3 seconds; an overload in the moment between a code's check and its session, which still costs the code.

**Changed checks.** No assertion changed or removed, and no guard of `docs/rules/eric.md` touched. Test fakes: `memory-db.ts`, `accounts.test.ts` and `live.test.ts` had a `batch` that returned no rows → returns each statement's rows, as D1 does. New: `arrival.test.ts`, 7 busy tests in `account-load.test.ts`, 1 each in `friends.test.ts`, `tower.test.ts` and `e2e/busy.spec.ts`.

**Tests, with main merged:** server suite 2,960 passed. App suite 4,328 passed and 2 timed out with four suites running at once (music, boss drawings; both pass alone). Typecheck clean. Each review fix undone in turn fails its test. The e2e busy and loading bar passed (6) before the review's fixes; CI runs them again.

**Every key size:** `stills/arrival-load` (light and dark). The line is whole and centered in all eight.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRtSMDN5yVzVMAWULK4
