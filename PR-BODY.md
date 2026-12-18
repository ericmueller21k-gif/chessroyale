## A round or judged job nobody scored unvouches the match
This is #1453's follow-up, item 2. A round that nobody could score didn't unvouch the match. So a lone device that never answered had every round scored flat, with its bots picking at random, and the match still paid and ranked as checked.

**What changed** (packages/server/src/lobby.ts, 69 lines added and 7 removed; 34 of the added lines are code and the rest are comments):
- `scoreTimeout`: a round nobody scored now unvouches the match, the same as a host scoring a round alone already does.
- `settleTask`: a judged job nobody could score (every judge silent or gone, none left to ask) fails closed. Where audits are due, every device given the job is unaudited (`unaudit`, as an answer used alone already is). Otherwise (a friends' lobby, or no engine server set up) the match is unvouched.
- Honest cost: only matches where no round was ever scored change. The one remaining case is a mass drop (a deploy) where nobody reconnects within 15 s.

**Review fixes (Dec 18, 9a49cf6):**
- A judge's disconnect no longer settles a job as "nobody". A dropped device keeps its window (`mayReturn`; the window isn't reset) and can get the job back when it returns, and a timed-out judge's late answer is heard while the job is open. Round 2 limits both to a job short of judges (below).
- A board's own players who weren't given the job fail closed too ("nobody could score their board's job"), so a third account can't pay as checked.
- A flat board no longer feeds fair-play evidence.
- A new optional results field `unscored` shows "Some moves in this match couldn't be checked, so it pays as a solo game." in the same place. Older apps keep the old line.

**Review fixes (round 2, e5051c05):**
- S1: a judge that dropped and came back was put on the job again even after a replacement had taken its place, and each later drop drew one more device. A device could cycle like this until its partner was drawn beside it, and then the two answering first trimmed the honest judge. In a mass close, every device that came back recomputed the job. Now a device back from a dropped connection (`resendJudgeWork`) or past its window (`judged`) is put on the job again only while the job is short of judges. When nobody else is left on the job, `settleTask` gives it to a device that's already back, in the window it had (`sent` stands), before waiting for the rest. A device that came back while the job was full is never left out.
- N2: one of the board's people with no pick in the job (null in `humanPicks`) is no longer marked, since nothing of theirs was scored.
- N1: the decision note and engine.md now say where the new line shows. Any round nobody scored unvouches the match, and so does a job nobody scored in a friends' lobby or one with no engine server set up. In a public match, a job nobody scored unvouches nothing, and the players it marks see the unaudited line.
- N3: the cheap tests are in (below). The app has no render test for the results lines, so the key-size sheets show the new line instead.
- S2: this body, and the key-size sheets below.

**Player-visible:** one new line on the results screen, `UNSCORED_LINE`: "Some moves in this match couldn't be checked, so it pays as a solo game." It shows where an unvouched match's line already shows, in place of "Only one device checked this match: it pays as a solo game.", when no device scored a round or a job of the match (`unscored`). In a public match, the silent judges and the board's people see the existing line "Our server couldn't check your part of this match, so it pays you as a solo game." An older app shows the old unvouched line.

**Key sizes:** a new scene, `crowd-unscored` (a 50 v 50 end page with `unscored`), in packages/app/src/scenes.ts and scene-views.tsx. The line sits below the first screenful on every size, in the same place as the unranked line of `crowd-unranked`, so the sheets are scrolled to it (scripts/key-sizes.mjs's `sizesSheet`, each still scrolled to `.results-unranked`). The line holds in all eight sizes, on two lines. On the computer sizes its box is narrower than the column; that's P2 below, from before this PR.

![The unscored line at every key size, light](https://raw.githubusercontent.com/ericmueller21k-gif/chessroyale/claude/fairplay-flat-unvouch-stills/crowd-unscored-line-light.png)

Dark: [scrolled to the line](https://github.com/ericmueller21k-gif/chessroyale/blob/claude/fairplay-flat-unvouch-stills/crowd-unscored-line-dark.png). The plain `--scene crowd-unscored` sheets (the top of the page): [light](https://github.com/ericmueller21k-gif/chessroyale/blob/claude/fairplay-flat-unvouch-stills/crowd-unscored-light.png), [dark](https://github.com/ericmueller21k-gif/chessroyale/blob/claude/fairplay-flat-unvouch-stills/crowd-unscored-dark.png).

**Lane:** full (fair play, rewards, and an optional protocol field). The `full-e2e` label is on.

**Tests:**
- Round 1 (9a49cf6): typecheck passes. The server unit suite passed 2805/2805. The new checks fail on the old code. The judge-marks sim (honest, 1 seed): 0 marked and 0 unvouched at every size. e2e/judges.spec.ts passes on desktop.
- Round 2 (e5051c05): typecheck passes. judges-audit, judges, device-trust, lobby, lobby-types and lobby-do-judges pass 170/170. The app's scenes and results-rows tests pass. Of the five round-2 checks (the mass close's new expectation and four new tests), four fail on round 1's lobby.ts; the third device's check passes on both and stays as a guard. No sim: round 2 changes who is on a job, not any numbers.

**Changed checks (old → new):**
- device-trust.test.ts "no device answers…": now also checks that each match is unvouched. New: "a lone device that never answers can't have its match paid as checked…".
- judges-audit.test.ts: new "nobody answers a job…" (public lobby: both judges unaudited and the match vouched; friends' lobby: unvouched).
- lobby-types.test.ts "a lobby's results say whether it counted…": its 30% lobby went unscored only as a shortcut to play out, so it now stubs `unvouch` for that one lobby and still tests the share of real players.
- lobby-types.test.ts: the stub now sets aside only "nobody scored a round" (before: every unvouch reason).
- judges-audit.test.ts: 7 checks added in round 1 ("the review of #1508"). Each fails on the old code.
- judges-audit.test.ts "1: a mass close (five devices)…" (round 2): old, every device that came back was on the job again (its judges were everyone tried). New, only the first two back that were given it are on it, and the others' answers aren't heard.
- judges-audit.test.ts, new in round 2: "S1: a judge that drops, comes back and drops again draws nobody new…", "S1: a judge back while a replacement had its place gets the job again once nobody else is on it…", "N3: the third device of a dispute answering on the job's own id isn't heard…" (also after the job settled), and "N2: one of the board's people with no pick in the job … isn't marked".
- packages/app/test/scenes.test.ts is unchanged; it now covers the new scene.
- No guard test in docs/rules/eric.md changed.

**Follow-ups, not built:**
- With the engine server up, a job nobody could score could be scored by the server instead of failing closed.
- P1: an answer used alone (`useAlone`) still fails the job closed at once when the partner drops for a moment. It could wait out the partner's window, as a job nobody scored now does.
- P2: `.results-unranked` is 34em wide, while the end screen's other boxes are `--es-col` wide (docs/rules/eric.md:108). It's from before this PR, and the sheets show it on the computer sizes.

Docs: docs/decisions/2026-12-18-flat-rounds-unvouch.md, docs/areas/engine.md, docs/areas/fairplay.md, ROADMAP.md.

https://claude.ai/code/session_01JuCWRsjucXVmvWfxQAC7Dn

---
_Generated by [Claude Code](https://claude.ai/code)_
