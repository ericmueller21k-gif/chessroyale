# First-hour fixes: your place after a cut, Rapid in the first games, Open it now, and ties shown as ties

**What changes for players**
- Cut from a 50 v 50 against Bots, "Skip to your result" now says "Out at move 26" over "23rd of 100". It said "A draw" with no place. Leaving from the cut screen or the menu gives the same. Resigning reads as before.
- In a player's first 3 games with no other people, the bots vote Rapid too, along with Strong and Normal.
- The reward card's button is "Open it now" when you hold a key for its crate, and goes straight to that crate. Without a key it is still "Go to inventory".
- The Crates tab lists the crates you can open first. A locked Welcome Crate comes after them and still opens at level 5.
- While a 50 v 50 is played, equal points share the best place ("T1") in the table and in your own place. The order, the cuts, the final places and the pay don't change.

**Causes**
- Leaving after a cut was told as a resignation with no move, so the end screen fell back to the game's result.
- Online, leaving once you're out goes home with no result screen. Nothing to change there.

**To know**
- A shared place is gold, silver or bronze only while 3 players or fewer share it. Early on, when most of a team is on T1, the column is plain (still 5).
- No column got wider. A shared place of two digits is 11 px (was 12), and so is "T3" beside a streak's fire. Two digits beside a fire have no room for the T and show "34".
- Beside chat (the 24 px column), "T8" with a fire reaches 0.8 px under its badge. Today's "48" reaches 1.6 px there.
- The tutorial's scoreboard shows ties too, so the narrator's place uses the shared number (one line in `tutorial/crowd/demo.ts`). "Right now you're number 3 of 50" and "You're safe at number 3" both read right beside "T3".
- The Squads tips are left out: they wait for Eric's OK on their guard test.

**Changed checks (old → new)**
- `votes.test.ts`: the clock vote in the first games, no steady option → Rapid.
- `crowd-midgame.test.ts` (server): Rapid added to the first games' votes; anyone else still gets no steady clock vote.
- `xp-rewards.spec.ts`, the daily reward: "Go to inventory" enabled, then OK → "Open it now" opens the Winter Crate's page, and Back is the end screen.
- `tower-party.spec.ts`, a party of two: the level-up card (a crate and its key) "Go to inventory", the Crates tab → "Open it now", that crate's own page. One Back still returns to the end screen.
- `desktop-board.spec.ts`, "a computer's 50 v 50 (Eric, Nov 26)": the pinned place is `\d+` → `T?\d+`. Eric's column-rule guard in the same file is untouched.
- Added: leaving after a cut and resigning (`solo-cut-out.test.ts`), ties and their colors (`results-rows.test.ts`), the cut to the result with real taps (`crowd.spec.ts`). The leaving, ties and Rapid checks were seen failing on the old code; the browser one wasn't run there.

**Tests:** typecheck in every package and e2e; the unit tests the impact map and the tutorial name; locally the phone and computer specs for the 50 v 50's cut, scoring and resigning, the rewards, the Crates tab, the welcome chest and crate, and the 50 v 50 tutorial. The full suite hasn't run: CI has it to do.

**Stills:** branch `stills/first-hour`, folder `stills/`, every key size. **Lane:** targeted (`protocol.ts` changes one comment only).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRtYDS1EHfJDTBBDL9T
