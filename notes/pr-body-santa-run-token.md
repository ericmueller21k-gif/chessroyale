Title: Santa's Claus Crate needs a run through the maze that got to him

Any signed-in account could skip the Holiday Dungeon's maze, fight Santa and win the Claus Crate. Now the crate, and Santa in Boss Battle
with it, needs his refereed win and a saved run that beat every minion on his way.

**How it works** (docs/areas/santa-match.md, "The crate needs a run that got to him")
- The server reads the account's saved run as the match is asked for and keeps what it says with the lobby.
- A run gives one match for each life it had left. The server counts them, whatever the device saves later. A match with no result, or one
  nobody joined, uses nothing.
- Nobody is refused the fight. An honest run whose saves are late looks the same as a skipped maze, so a clean win with no run waits, with
  no fair-play case, and the crate comes by itself when a save proves the run.
- Settings' "Santa unlocked" switch, an admin's test match and Santa in Boss Battle are unchanged.

**What a cheater can still fake:** the minions are fought on the device, so one hand-made save naming the six passes, and another starts the
lives again. It costs an account and knowing the request. He still has to beat Santa in the refereed match, under fair play, within the
day's 20 matches, for a crate given once.

**Players see** one new line on the end card, in the room it already keeps: "You beat Santa. You'll get the Claus Crate as soon as your run
through the maze is saved." Admins see "Waiting for a run" on the fair-play case page.

**Stored data:** two nullable columns, `dungeon_runs.santa_lives` and `claus_crate_holds.run_at`, and a new hold status, "waiting".

**Changed checks**
- account-data.test.ts, pinned columns: `claus_crate_holds` gains `run_at`; `dungeon_runs` gains `santa_lives`.
- dungeon-save.test.ts: its test database adds the new column (setup only, no check changed).
- No check removed, and none that guards a rule in eric.md touched.

**New tests:** santa-match.test.ts, "his crate needs a run that got to him" (the saves, the POST, the result writer and the GET together);
the way's list held to the maze, and the new line, in dungeon-santa-fight.test.ts.

**Lane:** full (`full-e2e`, independent review): it guards a prize and adds stored data.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRtjNtqBcmVseJPcCVR
