Squads: the last move is seen before the match ends on screen

Eric: "Is it possible these engine and frame changes also exist in other game modes like squad?" Whole games of Squads were played to look.

**What a player notices**
- The move that decides the final is seen before the results: on screen for 4.5 s, before 37 to 49 ms.
- A drawn final's last move is seen before Armageddon: 4.5 s, before not one frame. The 6 s to pick a color stay whole, so Armageddon starts 4.5 s later.
- The knocked-out card waits for your last match's last move: 1 s in Relay, before 29 ms.
- Reloading on the results shows them again in 0.6 s, as they ended. Before, it went home with "That match has ended."
- If one of a device's engines goes silent, the others go on working out the bots' moves: 19 of 19 jobs answered in 75 s, before 2 of 20.

**Where the wait is**
- In the app. The server closes the match, sets the next one and writes rewards as before; only Armageddon's time to pick counts from the end of the show.
- Leaving works during it. Someone who reloads isn't held after a decided match; in a drawn final they land at the same point as everyone else.
- An older app on the new server gets Armageddon at once, with the longer time to pick. The new app on an older server holds nothing there.

**Looked at and fine** (one run each)
- Redraws and frames: at most 1 of about 3,800 frames over 20 ms on a phone in a minute of play, none over 50 ms.
- Five minutes of Relay: memory, elements and listeners flat, phone and computer.
- « and »: nothing moves or overlaps in 8 sizes, 6 languages and 3 formats (144 checks).
- Two people in a party, one offline for 20 s: the right board again 0.3 s after coming back.

**Checks changed (old → new)**
- `squads-lobby.test.ts`, the drawn final: Armageddon's board after 6 s → after the last half's show and 6 s.
- New: 3 in `squads-view.test.ts`, `squads-bot-work.test.ts`, 3 in `squads-play.spec.ts`, 1 added to a test in `sizes.spec.ts`.

**Tests:** all app, server and core unit tests and the typecheck on f5f67eee0; every Squads spec and `sizes.spec.ts` on both projects (76 passed, 11 skipped by their tags) on the commit before main's three unrelated specs were merged in.

Stills, before and after at 390 and 1366: branch `stills/squads-last-move`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRsyvEbR5pVupifbvWt
