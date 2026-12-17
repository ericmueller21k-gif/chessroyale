# 1 v 1 on real games: the review's fixes (Dec 2, 2026)

The #1155 review (`review.md` on `review/anticheat-real-games`) found two musts, six shoulds and two nits. Brief:
`notes/briefs/anticheat-real-games-fixes.md` on the director's notes. Each fix has a test that fails without it.

- **M1, the lock doubles the 2nd/3rd check's review too** (`duelLockSettings`): without it a player that check pooled at 20 was locked
  as soon as their pool games read 20 again. The watch bars stay.
- **M2, an anchored game counts toward the 2nd/3rd check's watch only**, as the main check's games do (`signals.second.evidence` reads
  every game and makes the watch; `reviewEvidence` leaves the anchored ones out and makes the review). The first run read no real game
  anchored (it extracted 30 games a player, so the rating 50 games before was always missing), so real improvers were re-read anchored:
  the report's "Anchored improvers": 103 clean improvers (3,090 games, 785 anchored) none reviewed or at watch; their highest one game
  4.9, run 9.0, 2nd/3rd 4.7 (its watch 6), two in a row 4.6 (the bar 11).
- **S1, the review page** shows `signals.second`, `rareFinds` and `timing`; `DUEL_ABOUT` names the 2nd/3rd check. The call: the list
  puts reviews first, then sorts by the level's **strongest reason** (`signals.strongest`: each check's evidence over its own bar at the
  level reached, the one furthest past it), then the main evidence. Evidence on different checks isn't on one scale, so the share of its
  bar is what compares. Stored rows from before have none and sort by the main evidence, as before.
- **S2, "never flags" is `null`** for hard finds and timing (as `disputeWatch`): timing's score has no ceiling, so 999 could be reached.
- **S3, within Maia's range the 2nd/3rd check reads the deep check's numbers** where it read a game, as the main check does since #1127's
  S2, so the deep check, "Weigh now" and the deep-read release can lower it. The call: hard finds read the same moves (they're a fact,
  and one read for both keeps the case page consistent). Timing stays on the devices' think times.
- **S4, the evidence gaps** are written in the report ("What the numbers don't show"), two of them narrowed with the re-read's fresh data
  (the two-in-a-row path's tail, and engine preparation planted on real people). The second found something for the director and Eric:
  the judge's best on a real player's first counted moves after theory, every game, is reviewed 942 per 1,000 at eight moves (874 at the
  old bars) and 602 at four (243): memorized engine lines read as engine use. No bar was changed for it (real players' own lines past
  public theory recur for 0.05 to 0.21 moves a game); leaving out moves that repeat a player's own earlier games is the named option.
- **S5, privacy (the director's call): this PR is squash-merged.** Commits `0474b0af` and `5cf8e399` added the batch's shard file
  (`sides.jsonl.gz`: up to 3,750 sides' moves, levels and sides, no names) and `fa6087a2` deleted it; a merge commit would keep the blob in
  public `main` for good, and each line's moves find a public Lichess game and its players. A squash merge puts only the final tree on
  `main`. Batches now run from a **throwaway branch**, never a PR's (`judge.ts shard`'s advice, the report's how-to and `.gitignore` say
  so). The anchored re-read ran from `claude/anticheat-anchored-batch` (its tip reset to this PR's head after the runs, the plan off it; the
  branch is the director's to delete, as this session can't delete branches), and nothing it uploaded is readable: each runner
  sealed its output with a fresh AES key under an RSA key made for the run, whose private half never left the helper's box. Its plan
  file (a game's time, clock, both ratings, the side and the level; no names, ids or moves) was on the throwaway branch only.
- **S6, tests:** a review at `second.review` and a watch just under it, none under `minGames`, the lock bar, anchored games, the deep
  read, the null bars, and on the server each move's clock (with the increment) and the game's speed, and the list's order.
- **Nits:** timing reads only the games at the newest game's speed (each player their own control), so the slow bar and clean players'
  numbers match every move read. **Later:** a cheater who mixes the engine's 1st and its 2nd/3rd choices splits the evidence across two
  mixtures that never combine (the report's top 3 at random: reviewed 44% within 10, against 93% and 69% for each alone); a three-way
  mixture would read both. Named here and in the area page's open items, not built.
