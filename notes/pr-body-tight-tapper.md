# A window closes before the page under it, and Back in a game no longer loses its address

Found by a robot that taps, drags, types, goes back, turns and resizes at random on every screen (`e2e/tapper.spec.ts`, new).

**What changes for players**
- **Back with a window open:** the feedback sheet, the sign-up prompt and "Turn on chat?" stayed up while the page under them changed. Back now closes the window and the page stays. With two windows open, one Back closes one.
- **Escape on a computer:** it did nothing in the feedback sheet, a player report, "Edit name & icon", the away note, two chat notices, "Leave the queue?", the match leaderboard and the score breakdown. It closes the one on top now ("Leave the queue?": Stay). It never throws away typed feedback, or a name or drawing you haven't saved.
- **Back in a lobby, a match, a 1 v 1 or its search, Squads, a tower floor, Auto chess or the Colosseum:** nothing on screen moves, as before, but the address became the page before's, so a reload opened that page and you were out of the game. The game's address stays now, also when a match is found with a window open.
- **Leaving Chess Town while it loads** raised a page error behind the scenes ("reading 'isReady'"): the wait for the shaders went on after the town was gone. It ends with the town now (`world/engine.ts`). Nothing looks different.

No words, looks or rules changed.

**The review of 9acce0327:** its four points are fixed, each with a check. The checks fail on the code before; the name and drawing part comes after the feedback part, where the old build already stopped.

**Lane: targeted.** The impact map says CI will run every spec: `Hud.tsx`'s leaderboard and `App.tsx` are shared.

**Changed checks (old → new)**
- None changed or removed, and no guard test in `docs/rules/eric.md` touched.
- New: three tests in `front-door.spec.ts`, one in `ranked-1v1-browse.spec.ts` (an opponent found with the feedback sheet open), `open-windows.test.ts` (4 unit tests) and two in `world-engine.test.ts`. `e2e/areas.json` leaves the robot out of CI: a random run can't be a gate.

**Tests**
- Typecheck (app, e2e), and the app's unit tests before main was merged in: 4,902 passed, 4 skipped.
- Specs that use Back, Escape or these windows, before the shader fix: 20 files on a phone (218 passed, 26 skipped, 1 failed) and 15 on a computer (129 passed, 2 skipped, 1 failed). The phone's, `champion-shop.spec.ts:183`, is an opening that didn't end within 5 s on a busy machine; it passed when run alone. The computer's was my own leaderboard test, about a phone's sheet: phone-only now.
- With the shader fix, five town files, `front-door` and `ranked-1v1-browse`: 112 passed, 19 skipped. With main merged in: the new checks and four unit files pass; the whole suite is CI's.
- The robot, seeds kept: 147 runs, about 21,400 steps, on 117 screens. No crash page, blank page, sideways scroll, two songs at once, or window nothing closes.

Key sizes: no sheet, because nothing is drawn differently.

**Merging:** main (e91dc743d) is in. #1813: `e2e/areas.json`, keep both. Sign-up (#1762): one import line in `PlayerProfile.tsx`, keep theirs.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRtvPSGcBdHRBR8M5LU
