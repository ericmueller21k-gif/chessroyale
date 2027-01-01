# The full file (J1)

**Handoff (Jan 1, 02:35Z).** Branch `claude/anticheat-full-file` at `f181a54d0`. PR body: `notes/pr-body-anticheat-full-file.md`.
1. **First, once #2007 is in main:** merge main into the branch, run every suite, push, and tell the director, who opens the PR. One clash, rehearsed against #2007 at 4280f055b: in `fairplay-duel-detection.test.ts`, take main's import of `fairplay-duel.ts` (it adds `DEEP_SCAN` and `endStaleWaits`) and keep our line `import { fileNow } from "../src/fairplay-file.ts";` under it. 180 tests of the files touched pass on that merge, and the patches below still apply.
2. Built, tested and pushed: the Readers, the file, its table, the schedule, the case page's card and button. Logged only: a test compares every other table before and after a file is built. Every unit suite and the typecheck are green on `f181a54d0`; e2e hasn't run.
3. The review found six things; all are fixed there, and the reviewer says to ship it.
4. **The follow-up**, for after that merge: three patches on `f181a54d0`, in order, each with `git apply --index --unidiff-zero`: `notes/patches/full-file-readers.patch` (sha256 99f22401…), `full-file-from-move-15.patch` (fa6fae2d…; tree 7bb1323c…), and `full-file-newest-25.patch` (298acec0…; tree 86b7659f…). Every unit suite and the typecheck are green on that last tree. PR body: `notes/pr-body-full-file-readers.md`.
5. What it does: adds the ideas helper's two Readers (`hardMoves`, `everyMove`) on trial, with their fitted numbers in `FAIRPLAY.file.fits`, reading the newest 25 games from move 15 on (`fromMove`); starts the other 1 v 1 checks at each game's 5th judged move (`skipMoves`); and averages the odds of readings of the same games, not their logs.
6. Not measured: whether the sum finds more than the best single reading. On public games J2 couldn't show that it does, and the follow-up's page says so.
7. Three checks are then on trial: plain answers, hard moves, newest games together. Taking `trial: true` away switches one on. Before that, the last two need a sentence about prepared openings: with 8 moves a game known past theory, 8 and 9 of 30 honest people still read 20 to 1.
8. Helper B's quick moves (`claude/anticheat-beyond-moves`, 001444453), once in main: `{ read: ({ duel }) => duelQuick(duel), of: { mode: "1 v 1" }, trial: true }`. Then the crowd's room record; the crowd lane writes the Reader.
9. J4's rule for a later sum, to log and not act on: a review by J2's readings or hard moves stands only while `everyMove`, over all the player's games, is above 0. It cleared 5 of 5 honest people past half the bar and lost none of 34 simulated engine users. Small numbers. `everyMove` reads only the newest 25 games for now, so the rule needs its own measure first.
10. Nothing else is running or unpushed.

## For a lane with a new Reader
Write `(games: PlayerGames) => Reading | null` in `packages/anticheat/src/` (pure: no database, no clock) and add one line to `READERS` in `full-file.ts`:
`{ read: yours, of: { mode: "1 v 1" } }`. Add `part: "newest"` or `"older"` only if it reads just those games, and `trial: true` until it's proven: stored in the file, out of the sum and off the page.
- `PlayerGames.duel`: the newest 100 checked 1 v 1 games, newest first, with each move's Maia chances, loss, seconds and clock, and the deep check's moves where it read the game. A cleared game keeps only its moves' weights (`kept`).
- `PlayerGames.crowd`: the newest 100 matches of 50 v 50, Squads and raids: the summary, and the picks while they're kept.
- Need something that isn't there? Message this lane (session_01JuCWRs3axvKCT5PbJUkcMH).

## Who gets one
| Way in | Rule |
|---|---|
| Two reports | cheating reports by 2 different people in 30 days, each within fair-reviews' limits; two accounts on one device count as one; at most one file asked for in 7 days |
| A case | reaching review or the pool, in any mode, again each time they're back there |
| 1 v 1's watch | their 1 v 1 games at watch, again after 14 days there. 2.7 of 1,000 real clean players get that far over 30 games (`reports/anticheat-real.md`) |
| An admin | the case page's button, built at once |

**Never for a crowd watch** (the director, Jan 1): one match at 3 opens it, and 31 of 173 real honest people got one.
Never a resident. Built by the 15-minute schedule, 3 a run. Built again every 12 hours for 14 days while a check is still coming. Deleted after 30 days with no open case, and with the account.

**How many a day, for 1,000 players:** about 7 or 8, an estimate for people who each play 5 crowd matches and 5 games of 1 v 1 a day, before reports, which nobody has measured. The schedule builds 288 a day, rebuilds included.

## Today's Readers
| Name | Reads | How |
|---|---|---|
| 1 v 1, every move | the newest 10 games | each move against a person of that level, as a review reads it |
| 1 v 1, 2nd or 3rd choice | the same 10 | against someone taking an engine's 2nd or 3rd choice |
| 1 v 1, older games | all before those | as the first, less the slow total's 0.3 a game |
| Crowd, match scores | matches with 4 counted moves or more | each match's own evidence, for an engine in a share of matches |

**Evidence differs from the live level's.** The live check takes the engine share that fits best, so it never goes below 0. A Reading averages over shares of 10% to 100%, so it can speak for a player.
If the move prices are right, an honest player reads 20 to 1 or more at most once in 20, however many games. Checked on 300 made-up players drawn from the model's own chances, at 5 and at 30 games. That tests the arithmetic only: **no real or simulated person has been read yet.**

## Calls made, and why
- **It asks for no deep reads.** They move the live levels, and the cost lane found that reading every 1 v 1 game inside Maia's range puts more honest people in review. It adds the reads that a report's place, a watch or the page's existing button asked for.
- **Readings of the same games are averaged, not added.** An average of readings that are each right about honest players is right too, whatever the overlap. The price: a strong reading beside a weak one is pulled down (weak spot 2).
- **Games past 2500 are left out**, and the file says how many: these checks read any strong player there as an engine.
- The automated reviewer doesn't get the file, since it decides cases.

## Weak spots
1. Prepared players: until the follow-up is in, the Readers count a game's first judged moves. J2's first look: with 2 prepared moves a game, readings that count the first 4 put 46 to 117 of 334 honest people over a 1-in-100 bar; from the 5th on, 3. Longer preparation can still read high after it. The page says so.
2. Until the follow-up, a strong reading beside a weak one is pulled down by half. After it, by at most the log of how many there are.
3. An improver's games give no reading until they're priced at the top of their rating. The file says how many.
4. The crowd's reading rests on match evidence measured against the player's own strength in that match, which is lenient to part-time users.
5. Two friends with two devices can still make a file. It changes nothing for the player.
