# 1 v 1 detection on real games: the definition of done, set before the numbers (Dec 2, 2026)

Brief: `notes/briefs/duel-detection-real-games.md` on the director's notes (Eric, Dec 2: "Build whatever you think. It all sounds good and
has value. The timing one and the 2nd/3rd engine cheater seem big."). This note is written and pushed before any real player's numbers
were read, so the bar below can't be fitted to them. Results go in `reports/anticheat-real.md`; this note gets a short "what came of it"
at the end.

**The data.** Lichess's open database for May 2026 (database.lichess.org, CC0; after Maia-3's training data, and six months old so most of
Lichess's marks have landed), every rated game on a clock HunChess has (2+1 up to rapid). We keep the games of a fixed eighth of all
players, picked by a hash of the name, and of every titled player. Labels come from Lichess's public account data (`tosViolation`,
closed, last seen), asked for 300 at a time within the API's stated limits, about 40,000 players in all. "Marked and gone" means marked
and not seen after Aug 1, 2026: most likely caught for that month's play. "Clean" means never marked and not closed. Every player is put in
the fit half or the held-out half by a hash of the name; any new bar is set on the fit half and its rates are read on the held-out half.
The cache is never committed, and the report holds counts and rates only, never a name.

**The same pipeline as the game.** Each sampled player's games in their main speed (the first 30 of the month) go through the judge's own
job (the top 8 at 250,000 nodes, the WebAssembly build the app runs), Maia-3's pricing at the level the check reads them against (a settled
deviation), and today's `duelLevel`, replayed one game at a time.

**Definition of done (proposed in the brief, kept):**
1. **False reviews:** at most 5 per 1,000 clean players reviewed over 30 games, by today's level plus anything new. Since a few hundred
   players can't pin down 5 per 1,000 exactly, the measured rate's 95% range and the clean players' highest evidence against each bar
   are both reported; a bar is changed when the measured tail says more than 5 per 1,000 would cross it.
2. **Catch:** at least 90% of the marked-and-gone players with 10 or more games in the month reviewed within 10 games. A review is what
   counts as caught (a person looks); a watch is reported beside it.
3. **Each new check** (timing, rank shape, the level a player's mistakes read at, hard finds) ships only if, on the held-out half, it adds
   catches at a bar that 0.5% or fewer of clean players cross. Timing is watch-level evidence only and never puts anyone in review alone,
   since a bad connection or a slow phone changes someone's timing.

**What may make the catch target wrong, said now:** Lichess marks accounts for more than engine use (boosting and sandbagging too), and a
marked account may have cheated in another month. If a large share of the marked-and-gone players' games read like an honest person's on
every measure, the report says so and gives the catch among those whose games do show engine use, rather than lowering the false-review
bar to reach 90%.

## What came of it (Dec 2, the same day)

Numbers: `reports/anticheat-real.md`. 236 clean players at random over 30 games, plus 51 fast improvers and 108 new accounts picked on
purpose, 236 marked-and-gone and 154 marked players, through the game's own judge, Maia's pricing and `duelLevel`.

1. **False reviews: met.** No clean player reviewed or watched, at the old bars or the new (0 of 361); a tail fitted past clean players'
   90th percentile gives 0.3 to 0.4 per 1,000 over 30 games at the new bars.
2. **Catch: not met, and not readable on Lichess's marks.** Marked accounts include smurfs and sandbaggers, and their games give the check
   about 8 counted moves each, half their moves coming after the game is decided. At the new bars 8% of the marked-and-gone are reviewed
   within 10 games (21% of those whose results were far above their rating). The catch that tells is engine users planted on real
   positions: on every move 93% within 10 games, 87% within 5. The 90% was not reached by lowering the false-review bar below what the
   data supports, as this note said it wouldn't be.
3. **New checks:** an engine's 2nd or 3rd choice ships (a watch at 6, a review at 20). Hard finds and timing ship as facts for the
   reviewer, never flags: as flags they added no catch at a bar clean players don't cross. The level a player's mistakes read at stays out.

**The calls made:**
- **Bars lowered on real data** (one game 8 and two 11, the run 14, a watch 10): real honest players read far lower than the sim's
  held-out people, who are Stockfish at a reduced skill (Fable's point 10, the brief's "set the bars on real people instead of a weakened
  engine"). Past Maia's range they stay, because lowering them there broke the #1126 review's guard for a strong player's surplus and
  gained little.
- **The sim disagrees** and is reported beside the real numbers, not used to set them: its held-out people weaken themselves by picking
  among their own top moves, which is exactly the 2nd/3rd-choice pattern and reads more engine-like than any real player did. A review
  at 10 for that check put 700 per 1,000 of them in review; 20 keeps the real margin eightfold. The director and Eric see both.
- **Lowered past the brief's wording:** this note's rule was to raise a bar when the tail says too many would cross; the brief also asked
  to "re-set the bars" on real data, and the data supported lowering them, so they were lowered with the same tail test.
- **Compute on GitHub Actions** (the director, Dec 2): the last 6,872 sides judged on 40 runners from a shard file with no names, ids,
  times or labels (an index, the side, the level, the moves), merged back by index here.
