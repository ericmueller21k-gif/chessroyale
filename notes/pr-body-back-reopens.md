# A window you closed stays closed: home opens what it was asked to once

Eric, Dec 30, on Auto chess's Back: "it keeps bringing up a pop-up of the friend code … I had already X'd out of it."

**What changed for players**
- Play with friends, Daily Quests and the /bosses picker, once closed, no longer open again on the way back to home from Auto chess.
- No new texts, nothing moves.

**The cause**
- The app kept what home had been asked to open (`homeIntent`) and home read it each time it was drawn. Home now says when it has opened
  it (`onIntentUsed`) and the app forgets it: one place, whatever the way back.

**Checks**
- New, in `e2e/home-layout.spec.ts`: "a window you closed stays closed", for each of the three windows, phone and computer: closed by its X,
  a tap outside and Back (Escape for /bosses, a first page), then Auto chess, the shop, the town, a battle, and home. 6 of 6 pass; the three
  computer ones were run on main and fail there at the first Auto chess Back.
- Changed or removed checks: none.

**Lane:** targeted (App.tsx, screens/Home.tsx). Decision: `docs/decisions/2026-12-30-home-window-opens-once.md`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRudcfDQ6tyKdZHXx6m
