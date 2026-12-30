**A party's marks and Kicks clear of the pawns and on the screen**

From the Hidden Boss's party test. The Battle Tower's party floor and Boss Battle's party share the layout.

**What changes for players**
- **Kick:** on a small phone and a tablet, a party of four's Kick buttons were off the bottom of the screen, so nobody could be kicked. Kick now takes the "…"'s place over the teammate (a small phone's Boss Battle party: the row under your pawn).
- **"…" and check marks** are above the hats. They lay on them.
- **A party of four on a computer:** the team's rows are taller and the Moves list is shorter to make room. The God King's words are in a narrower box over his head.
- **Every figure keeps its size:** your pawn, the God King, the teammates and the boss are as they were at all 8 sizes. The table is in `docs/areas/bosses.md`.
- **A boss battle's result** with two or more real people says nothing of ranking. It said "fewer than 2 real players".
- **After the Hidden Boss's fight** the one button is "Back to town". "Play again" went to the same place.

**New text:** none.

**Changed checks (old → new):** none. Two new e2e tests, one in `boss-party.spec.ts`, which is a guard file: nothing already in it changed. `tower-party.spec.ts`: the Babur test's setup moved into a function, its checks as they were.

**Tests:** both new tests go through all 8 key sizes and fail on the app as it was. The party of four's also holds your pawn's and the boss's heights to half a pixel, and the God King's words clear of the team and the chat. On the merge with main (#1915 in): the whole `packages/app/test` folder (5,356 tests), the typecheck, `boss-party` on phone and computer, and `tower-party`'s new and moved tests pass. On the merge before it: every unit test folder, and the Hidden Boss's four-player test. Before both: all of `tower-party` on phone and computer, and `hidden-boss-room` on computer.

**Not done**
- The God King's longest line (98 letters) reaches over the chat's bottom on a laptop and a desktop. On main it covers the teammates.
- A line he is saying while a tablet is turned keeps its old place until it ends, over the chat. Main does the same (`speech-place.ts`).
- "You were removed from the party." in the Hidden Boss's room, and places going by average loss.

**Lane:** targeted. **Stills at the 8 sizes:** `stills/party-hidden-2`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRsHeJT7DRQZH5QiDcB
