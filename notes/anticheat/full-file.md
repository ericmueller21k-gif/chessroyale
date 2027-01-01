# The full file (J1)

**Handoff (Jan 1, 06:00Z).** Two pieces of work: the join (#2015) and the follow-up.
1. **The join** is `claude/anticheat-full-file` at `7d6b959e0`, PR #2015: the full file, the quick moves, 50 v 50's room record and 1 v 1's new rules, with main 636c8a001. Reviewed: ship. The whole unit suite passes on add33f1ee (13,771; only a note changed after it). Where the pieces met: `notes/patches/full-file/JOIN.md`. Push nothing there until it has merged, unless the director asks.
2. **The follow-up** is six commits on #2015's head, saved in `notes/patches/full-file/follow-up/` (`git am`; the README there has the tree). PR body: `notes/pr-body-full-file-readers.md`. Reviewed: ship (`reports/review-full-file-follow-up.md` on `review/anticheat-join`, 056f5b6e8). The sixth commit came after that review (an unread crowd match from before the pooling counts too); the reviewer is reading that line. After #2015 merges, the same branch starts again from main with these on it.
3. What it does to live rules, from the join's review (`reports/review-anticheat-join.md` on `review/anticheat-join`): pool matches nobody had read when 1 v 1 releases a player count once read, and read ones never twice; 1 v 1's "back to none" line is no evidence against a room-only watch; the pool's look leaves the room record out.
4. What it does to the file: three checks on trial (`hardMoves`, `everyMove`, `duelQuick`); the 1 v 1 checks start at each game's 5th judged move; readings of the same games average their odds; the sentence about short crowd matches is right.
5. Not measured: whether the sum finds more than the best single reading. On public games J2 couldn't show that it does, and the page says so.
6. Four checks are then on trial: plain answers, hard moves, newest games together, quick moves. Taking `trial: true` away switches one on. Before that, hard moves and newest games together need a sentence about prepared openings: with 8 moves a game known past theory, 8 and 9 of 30 honest people still read 20 to 1.
7. The crowd's room record is in the sum and on the page, as its own review passed it.
8. **J4's rule for a later sum, to log and not act on** (corrected 05:04Z): a review stands only while `everyMove` is above 0. On 292 people it loses no simulated engine user, but it doesn't free every honest person: the one flagged (random number 747212) reads 6.1 on every move. Leaving out each game past Maia's range, and not only each person, does free them (0.75 and 0.70 of the bar). That was found on the same person, so it needs new people. Page: `claude/anticheat-honest-edge`, `packages/sim/scripts/anticheat-edge/honest-edge.md`.
9. **To do later, as its own small change (the director, 06:08Z):** a crowd match read at the ban bar while a player is pooled by 1 v 1 isn't forgiven by 1 v 1's release. It leaves them on watch with that match counted, and doesn't put them straight back in the pool. Today the release drops it, since the pool's lock reads only matches from the pool. Where: `poolAct` (`fairplay-duel.ts`), `poolLeft`, `weighed` and `levelInputs` (`fairplay.ts`). The care needed: matches the pool already read below that bar still mustn't count twice.
10. Left alone, by reading only (the join's reviewer): a room watch on a reported player keeps that report from counting as clean, which slightly loosens the reporter's limits.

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
