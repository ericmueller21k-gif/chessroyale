# Real people's games for the case reader (`claude/case-people`)

Newest first. Counts only: never a name, a game link or which random number belongs to whom. Code: `packages/sim/scripts/anticheat-people/` (`find.ts` finds, `plan.ts` chooses, `score.ts` judges).

## Dec 31, 23:30Z: set up, nothing judged at size yet
- **Source:** Lichess's open database, June 2026 (CC0): old enough that most of its marks have landed, and a month no earlier run read. The month's scan runs in the helper's box, no GitHub machines.
- **Who can be drawn:** players outside the eighth of names every earlier Lichess run drew from (May, July, August), and none on the ideas helper's list of used players. Kept: a sixteenth of all players by a hash, and everyone seen at 2400 or more. 30 or more games of 24+ plies in the month.
- **How they're picked:** the same number from each rating band (under 1000, 1000, 1200, 1500, 1800, 2100, 2400 and up) and each clock (1+1, 2+1, blitz, rapid), in an order drawn with a secret. `weight` says how many of the month's players each stands for, so a rate can be read as the real crowd's or band by band.
- **Honest rows** topped up and marked `extra` (weight 0): new accounts (Lichess's creation date), improvers (a climb past the anchor's growth in 50 games, read from the climb on), prepared (the top 5% by how often they repeat an opening of theirs for 16 plies), 2400 and up.
- **Sizes planned:** learn 800 x 30 games; choose 700 x 30 and 50 on to 90; first exam 1,000 x 30; last exam 2,000 x 30; some exam players on to 60 and 90 games, the first to be cut.
- **The exam's players** are sealed to the exam helper's key and the director's only. No titled player is among them (the May run took from every titled one), so its strongest row is untitled 2400+.
- **Some of them cheated:** marked, closed and missing accounts leave the honest sets, with the lookup date kept. An unmarked player isn't proven honest: a rate of a few per 1,000 on them is partly real cheats, so look at who is flagged before calling a flag a mistake. Marked players sit in learn and choose with `mark: "marked"`.
- **Per move:** the judge's top 8 and the played move scored (250,000 nodes), Maia's 20 likeliest at three levels (the game's, 400 below, 400 above), time and clock. One player in three also gets a second engine's top 3 (full network, 60,000 nodes) with the judge's scores, to plant engine users on; those are the ones read on to 60 and 90 games, so they're more active than the rest.
- **Cost:** 21.3 s a side per process with everything on (30 sides, 4 processes on 4 cores), about 5.3 runner-seconds; about 4.3 expected with the second engine on a third. About 31 of a side's moves looked at, 17 judged, 12 that count.
- **Gone for good:** the Dec 3 run's 261,955 judged sides. Their private key went with that box and the artifacts have expired.

## Traps
- A script whose file name ends like another's (`scan.ts`, `judge.ts`) sets off that one's command line when it imports it: give it its own name.
- A short string cut from a decompressed 35 MB block keeps the whole block in memory: copy it before keeping it.
