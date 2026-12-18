## A round or judged job nobody scored unvouches the match
This is #1453's follow-up, item 2. A round that nobody could score didn't unvouch the match. So a lone device that never answered had every round flat, with its bots picking at random, and the match still paid and ranked as checked.

**What changed** (packages/server/src/lobby.ts, +10 lines):
- `scoreTimeout`: a round nobody scored now unvouches the match, the same as a host scoring a round alone already does.
- `settleTask`: a judged job nobody could score (every judge silent or gone, none left to ask) fails closed. Where audits are due, every device given the job is unaudited (`unaudit`, as an answer used alone already is). Otherwise (a friends' lobby, or no engine server) the match is unvouched.
- Honest cost: only matches where no round was ever scored change. The one remaining case is a mass drop (a deploy) where nobody reconnects within 15 s.

**Review fixes (Dec 18, 9a49cf6):**
- A judge's disconnect no longer settles a job as "nobody". A dropped device keeps its window (`mayReturn`, the window isn't reset) and gets the job back when it returns, and a timed-out judge's late answer is heard while the job is open.
- A board's own players who weren't given the job fail closed too ("nobody could score their board's job"), so a third account can't pay as checked.
- A flat board no longer feeds fair-play evidence.
- A new optional results field `unscored` shows "Some moves in this match couldn't be checked, so it pays as a solo game." in the same place. Older apps keep the old line.
- Server suite: 2805/2805. The judge-marks sim (honest, 1 seed): 0 marked and 0 unvouched at every size. A delta re-review is running.

**Player-visible:** such a match pays as a solo game, unranked, with the existing results line ("Only one device checked this match: it pays as a solo game.", or for the silent judges in a public match "Our server couldn't check your part of this match, so it pays you as a solo game."). No text changed.

**Lane:** full (fair play, rewards, and an optional protocol field). The `full-e2e` label is on, and an independent review is running.

**Tests:** typecheck passes. The server unit suite passes 2798/2798. The new checks fail on the old code. The judge-marks sim (2 seeds, honest and down): honest players get 0 marked and 0 unvouched everywhere. e2e/judges.spec.ts passes on desktop.

**Changed checks (old → new):**
- device-trust.test.ts "no device answers…": now also checks that each match is unvouched. New: "a lone device that never answers can't have its match paid as checked…".
- judges-audit.test.ts: new "nobody answers a job…" (public lobby: both judges unaudited and the match vouched; friends' lobby: unvouched).
- lobby-types.test.ts "a lobby's results say whether it counted…": its 30% lobby went unscored only as a shortcut to play out, so it now stubs `unvouch` for that one lobby and still tests the share of real players.
- lobby-types.test.ts: the stub now sets aside only "nobody scored a round" (before: every unvouch reason).
- judges-audit.test.ts: 7 checks added for the review ("the review of #1508"). Each fails on the old code.
- No guard test in docs/rules/eric.md changed.

**Follow-ups, not built:** with the engine server up, a job nobody could score could be scored by the server instead of failing closed. The results line "Only one device checked this match" now also shows for a match no device scored; rewording it is the hub's call.

Docs: docs/decisions/2026-12-18-flat-rounds-unvouch.md, docs/areas/engine.md, ROADMAP.md.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRsjucXVmvWfxQAC7Dn
