# The decoy move (claude/anticheat-decoy)

**Handoff**
1. Done: `plainAnswers` in `packages/anticheat/src/plain-answers.ts` with 4 tests, a decision note and four lines on the fair play page.
2. J1 has the commit, the files to take and its line for READERS. No PR of its own.
3. I asked J1 to keep it out of the sum too, not only off the page, until the bench has timed real copying: `addUp` would otherwise add it in full.
4. J6 knows what to record. For each person and run: 10 or more plain recaptures, better 20, and 30 or more ordinary moves. That is about 4 games a run.
5. Several people matter more than many games from one. Eric's one or two games give a first idea and can't set the number alone.
6. When the bench has files: put the measured middle, quickest tenth and spread in place of `HAND`, `S` and the two fixed 4 s in `handSteps` (`packages/sim/scripts/anticheat-decoy/fit.ts`), then fit again.
7. Then update `PLAIN.ratios` and `together`, and run `FRESH=1` and `KINDS=1` again. Only people outside `fitted-on.json` count as unseen.
8. The public games are only on my machine. If it's gone: `find.ts names`, `find.ts games` (about 45 minutes), `answers.ts`, `fit.ts`. A new download has no unseen people set aside, so split it first.
9. Waiting for others: J4's honest kinds (premove-heavy first), J2's overlap with the other readings, and the line's delay (ten lines in the page, full lane).
10. Still true: nothing real shows yet that it finds cheats, and somebody who takes back on his own gets past it.

## How fast people answer (the first 182 random people, up to 80 games each)
| | Ordinary move | Plain blunder (queen, rook, mate in one) | Plain recapture |
|---|---|---|---|
| Middle | 2.2 s | 1.7 s | 1.4 s |
| Slowest 10% from | | 5.8 s | 4.2 s |
| Slower than their own usual | | 37% | 18% |
- About a third of plain blunders aren't taken. Where a free-looking piece is a trap, 69% of answers are slower than usual (70 moments).
- A game gives 1.0 recapture of a knight or more, 0.2 only moves and 0.12 blunders taken, with time left to think. Ten blunders take about 80 games.

## The Reader
Each answer less the quickest tenth of the player's own ordinary moves. Fitted on 315 random people, read here on 103 others. **The engine user is simulated, and the time by hand is assumed.** Bar: evidence 3 (20 to 1).
| Games | Honest over it, per 1,000 | Every move by hand, 4 s | 3 s | Half the moves | A quarter | Marked (57) |
|---|---|---|---|---|---|---|
| 10 | 0 | 8% | 7% | 0% | 0% | 0% |
| 20 | 0 | 55% | 48% | 5% | 1% | 0% |
| 30 | 1.6 | 79% | 68% | 15% | 1% | 0% |
| 50 | 3.6 | 92% | 79% | 32% | 5% | 0% |
- 103 people can't prove a rate: none was over the bar more often than not, which fits anything up to about 3 in 100. Of all 418 (315 of them the fit's own), 2 per 1,000 are over it at 30 games, and the highest person's average is 3.4, so somebody does sit at the bar.
- **No real proof that it finds cheats.** Marked accounts don't stand out on it at all. In plain seconds 5% did, against 1% of honest people.
- Honest kinds, 30 games, 42 each: slow all round, slow hands or line, steady, lowest and highest rated: none near the bar. Premove-heavy people come closest (middle -0.9 against -1.4). **Run first in J4:** premove-heavy, then people who move fast but take back slowly, then very slow.

## Plain seconds: stronger, not usable yet
Same honest rate (10 to 13 per 1,000), 285 people: 75 / 92 / 99 / 100% by hand after 5 / 10 / 20 / 30 games. But with every move 0.2 / 0.5 / 1 s later, 21 / 49 / 207 honest people per 1,000 are over the bar after 10 games.

**Storing the line's delay (for a fresh helper; full lane)**
1. Our move time is the server's clock between two moves (`packages/chess/src/duel/rules.ts`, `thought`), with the line in it.
2. The app sends `own?: number` with a move (beside `away?`): ms from the opponent's move showing on its board to the player's own.
3. The server checks it: a whole number, 0 to `thought`; anything else is dropped and the move still counts.
4. Delay = `thought` less `own`, at most 500 ms counted. The device can lie, so a claim buys half a second at most.
5. Stored as a list beside `times` in `ranked_1v1_games`, null for older games and for apps that don't send it.
6. Clocks, results and ranks never read it.
7. A premove sends nothing.
8. Somebody whose delay is usually over 500 ms gets the Reader above only, never the plain seconds.
9. The privacy page: "how long each move took to reach us" is kept with the game, and deleted with its moves.
10. Tests: range, missing, a lie, a reconnect, an old app; then `read.ts lag` again with real delays.

## The versions
| | Verdict | Who it misses |
|---|---|---|
| (a) A fake move, then the real one | Last: a fake is complicated, rare, and people look twice at it. His second reading (taking a move back on the other board) is unmeasured | Anybody who answers it without asking; people who never meet the switch |
| (b) A bot really blunders once a game | Helps a little (plain seconds, 113 people: 76% instead of 61% after 3 games), and throws the game away | The same |
| **(c) What every game gives** | **Built, log only** | Anybody who takes back without asking: from a quarter of the moves asked, nearly nothing shows |
| (d) The same obvious position before the clocks | No evidence by itself, since nobody needs an engine there. Could give a person's own quickest time. Not measured | Everybody |
| (e) A bot that trades a lot | Best idea for the examiner: about 1.5 times the recaptures (helper B, simulated) and no blunder | The same as (c) |

**What it's for:** an every-move user who also plays like an engine is found by today's checks in 1 to 4 games. This is for the actor: staged mistakes hide strength, and waiting can't make a move passed along by hand faster. He escapes by taking back on his own.

**Cost:** about 1.2 ms of processor time a game, no engine, nothing new stored.

## Traps
- Adding answers up as independent is badly wrong: a slow person is slow every time. Without the correction (`together`) honest people's evidence ran into the thousands.
- If a long wait speaks strongly for somebody, waiting is a way out. It's held to a little, which costs honest slow people a little.
- On whole-second clocks the plain seconds still work, but fit them again there.
- Strong players take back faster (bullet: rank correlation -0.60 with rating).

**Decided (director, Jan 1, 01:09Z):** the Reader goes in beside the others, logged only, and shows a person nothing until the bench has timed real copying by hand. No PR of its own: J1 takes the one file and its test.
