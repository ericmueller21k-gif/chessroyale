# PLAY goes back into your own 1 v 1 from any device

**What changes for players**
- **Your phone dies in a 1 v 1:** PLAY on another device or tab opens the game you're in. It only said "You're already in a 1 v 1 game. Finish it before you start another one.", with no way in, while your clock ran. Auto Chess already did this.
- **A Leave pressed with no connection**, taken back because you came in again, is said after all if you back out before you were let in. The others don't wait for you.
- **A Resign pressed with no connection stands** even if you come back into that game first. #1808 took it back, and with PLAY now leading there, that would have undone a Resign you had confirmed.

Dec 3's rule stands: an account is never in two ranked games at once. Decision: `docs/decisions/2026-12-24-back-into-your-1v1.md`.

**Words:** none added. Removed: "You're already in a 1 v 1 game. Finish it before you start another one." (`server.alreadyPlaying`), as nothing sends it now.

**Lane: full.** It changes ranked PLAY's answer (`index.ts` `backInto`, `matchmaker.ts` `duelNext`). The game becomes the new search's (`joinPlaying`, as Auto Chess's), so an older search's Cancel still on its way can't end it.

**Changed checks (old → new)**
- `parting-word.test.ts`, "is dropped by coming back…": every case → the Leaves only; the 1 v 1's Resign has a check of its own that says the opposite.
- `server-lines.test.ts`: the removed line is off its list.
- `engine-pool.test.ts`: its stand-in queue can say a game is still open.
- New: two in `parting-word.test.ts`, one each in `duel-queue.test.ts` and `engine-pool.test.ts`, one step in `back-into-match.spec.ts` (a second device, in a real browser). None in `docs/rules/eric.md` touched.

**Tests**
- The four new unit checks failed on the old code first. The 32 unit test files that use this code: all 602 passed. Typecheck passes in app, server and e2e.
- Browser tests on a phone, all passed: the 1 v 1 opened at its front page (with the new step), a reload mid-game, Cancel then PLAY. CI runs the rest.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRtgF8BGFqqJdbofuHh
