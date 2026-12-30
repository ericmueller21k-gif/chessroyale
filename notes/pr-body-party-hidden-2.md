**A party's marks and Kicks clear of the pawns and on the screen**

From the Hidden Boss's party test. The Battle Tower's party floor and Boss Battle's party share the layout.

**What changes for players**
- **Kick:** on a small phone and a tablet, a party of four's Kick buttons were off the bottom of the screen, so nobody could be kicked. Kick now takes the "…"'s place over the teammate, at every size.
- **"…" and check marks** are above the hats. They lay on them.
- **A party of four's pawns:** your pawn, the God King and the three teammates are drawn 15% smaller together, so they fit beside the players box and stay clear of each other.
- **A boss battle's result** with two or more real people says nothing of ranking. It said "fewer than 2 real players".
- **After the Hidden Boss's fight** the one button is "Back to town". "Play again" went to the same place.

**New text:** none.

**Changed checks (old → new):** none. Two new e2e tests, one in `boss-party.spec.ts`, which is a guard file: nothing already in it changed. `tower-party.spec.ts`: the Babur test's setup moved into a function, its checks as they were.

**Tests:** both new tests go through all 8 key sizes; they fail on the app as it was and pass now. `boss-party` and `tower-party` pass on phone and computer; two tutorial tests failed when tests sharing one admin account ran side by side, and pass one at a time. The whole `packages/app/test` folder passes; typecheck clean.

**For the review:** the boss keeps its size, so your pawn is 15% smaller beside it on a party of four's screen.

**Merging:** conflicts with #1908 on one line of `Results.tsx`. Keep `!bossTogether(match)` and `!match.hiddenRoom`.

**Not done**
- The God King's words cover a small phone's two Kicks in Boss Battle while he talks, as before.
- "You were removed from the party." in the Hidden Boss's room, and places going by average loss.

**Lane:** targeted. **Stills, before and after:** `stills/party-hidden-2`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRsHeJT7DRQZH5QiDcB
