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
