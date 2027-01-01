# The full file (J1)

**Handoff (Jan 1, 01:45Z).** Branch `claude/anticheat-full-file` at `ed5519f0e`, on top of `claude/fair-reviews`; the typecheck and every unit suite are green there. PR body: `notes/pr-body-anticheat-full-file.md`.
1. Built, tested and pushed: the Readers, the file, its table, the schedule, the case page's card and button.
2. Logged only. A test compares every other table before and after a file is built.
3. Not measured: whether the sum finds more than the best single reading. That's J2's table; nothing should rest on the sum before it.
4. It waits for an independent review, and for `claude/fair-reviews` to merge. That branch will change once more: merge it in again.
5. Plain answers (the decoy lane) is in, on trial: stored in the file, out of the sum and off the page. Taking `trial: true` away switches it on, after the lane's bench.
6. Next: the ideas helper's two Readers (`hardMoves`, `everyMove`). Written and tested, sent to the director as a patch on `ed5519f0e` (01:55Z, sha256 deef8895…), to go on this branch once the PR has merged. They're off the list: where their fitted numbers may be kept is being asked of Eric. Then two lines in `READERS`, both on trial. For the page, once shown: a player who prepares long openings can look like this. The patch also corrects a comment in `index.ts` that still says "who reached watch".
7. Then the crowd's room record (the crowd lane writes the Reader), and J2's sum in place of `addUp`.
8. Helper B's quick moves (`claude/anticheat-beyond-moves`, 001444453), once in main: `{ read: ({ duel }) => duelQuick(duel), of: { mode: "1 v 1" }, trial: true }`.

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
- **Readings of the same games are averaged, not added.** An average of readings that are each right about honest players is right too, whatever the overlap. The price: a strong reading beside a weak one is pulled down.
- **Games past 2500 are left out**, and the file says how many: these checks read any strong player there as an engine.
- The automated reviewer doesn't get the file, since it decides cases.

## Weak spots
1. Prepared players: today's Readers count a game's first judged moves. J2's first look: with 2 prepared moves a game, readings that count the first 4 put 46 to 117 of 334 honest people over a 1-in-100 bar; from the 5th on, 3. The page warns of it, and nothing should rest on the sum.
2. The 2nd/3rd choice reading sits beside the every-move one in an average, so a pure 1st-choice user's sum is lower than the every-move reading alone.
3. An improver's games give no reading until they're priced at the top of their rating. The file says how many.
4. The crowd's reading rests on match evidence measured against the player's own strength in that match, which is lenient to part-time users.
5. Two friends with two devices can still make a file. It changes nothing for the player.
