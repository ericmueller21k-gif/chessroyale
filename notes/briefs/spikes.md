# 1 v 1: the cheater who uses an engine for a run of moves, or on a few moves a game

Read the top of `notes/briefs/rules-common.md` first, then `notes/anticheat/README.md` ("What Eric wants", the weak spots, "Tried and dead"), `docs/areas/anticheat-v1.md`, `notes/anticheat/duel.md`, `sum.md`, `case-reader-a.md` (spikes) and `checked.md`. Version 1 is live and stamped; this is the biggest gap left in 1 v 1.

**Eric's order:** spikes first (a run of moves far above their level, in game after game), then engine use on about 3 moves in 10. Two or three spread-out moves a game are low priority. Honest players come first: nothing ships that flags more of them.

**Where it stands (real people's games with engine choices put in, both readings, the Jan 1 read):** pooled within 10 / 20 ordinary games: 3 moves in 10: 5 / 13%; 2 clean games then 1: 39 / 56%; 3 clean then 1: 31 / 51%; engine after their first 8 moves: 51 / 66%; in their first 8 alone: 38 / 61%. Spikes of 2 to 8 moves haven't been measured against version 1.

## Step 1: what version 1 does, and how much there is to find (about 2 hours; report, then wait for my word)
1. Measure version 1 (the live rule, both readings) on spikes of 2 to 8 moves in 4 games of 5 and in half the games, by the player's own moves, and on 3 moves in 10: noticed and pooled within 5, 10, 20 and 40 games. Stockfish 19 (full) and Stockfish 16 (phone).
2. The ceiling: for each kind, how much evidence a game holds at best (the true story against the person's), and how many games that means for one honest person in 1,000 over 100 games. If the ceiling says 40 games, say so plainly: no rule can beat it.
3. One simple idea a kind, at most three in all, at the same honest rate as today: for spikes, the best run of a game read by the two-game rule's own odds, summed over games; for 3 in 10, the sum over 20 to 40 games against a light-use story. No new signal before the sum of what we already have has been tried.

## The rules of evidence
- Tune on people already used (the 300 and the 246 both count as used for 1 v 1 now). Fresh people only for one final read, with its pass mark committed first: `WAY-OUT-PASS.md` on claude/way-out is the pattern to copy. Improvers and prepared players must be in the fresh batch.
- Compare at an equal honest rate, with the range. Real numbers and simulated ones are never mixed in one row. A run in the first 8 moves looks like preparation: say what the idea does to honest people who prepare.
- People's games and results stay sealed in the repo; nothing readable is committed or printed.

**Data:** make your own key pair, keep the private half on your machine, and send the public half to the 1 v 1 helper (session_01JuCWRroZbnvRLFgebHi6PR): it gives you the used people's files for your key and answers questions about its scripts (`packages/sim/scripts/anticheat-real/`). GitHub's runners do the engine work (batch.yml, at most 16 at a time).

Keep your page `notes/anticheat/spikes.md` on your own branch claude/anticheat-spikes, newest first. Report to the director (session_01JuCWRvS8s1R844zXALBNfq) in one message: a table, the ceiling, and your recommendation.
