# Mode ranks PR 4: Squads recorded (Nov 30, 2026)

The design's PR 4 ([docs/ideas/mode-ranks.md](../ideas/mode-ranks.md)), in PR 3's shapes; Eric's rules unchanged. How it works:
[docs/areas/ranked.md](../areas/ranked.md).

**Calls (the director can reverse any):**
1. **Gated:** `MODE_RANKS_LIVE.squads` off for players until the director's look; test servers record it.
2. **A place is written once it can be compared.** Squads' places come match by match, so a reward with a rank waits in the queue
   until every other squad with people is placed or still in beyond it (at most the rest of its round); the rest go on.
3. **A lobby over early** (everyone left): squads still in count at the worst place they could finish.
4. **A squad on its own party's devices' word** (`unvouched`): not compared with, its people unmoved (as 50 v 50's).
5. **Leaving** once the bracket is drawn (Squads' loss rule): fee and mark (mode "squads"); before it, nothing; three misses aren't a
   leave. Everyone gone: each a leave.
6. **Bots:** a person's seat a bot plays (left or missed) at their level, as fill bots at their people's mean.
7. **A result's time** is its placement's or leave's (`SquadsReward.at`), not its write's.
8. **A counted row is `ranked`** (the profile's "Ranked"): another squad with a person to compare with.
9. **#1111's N1:** `recordResult` refuses an unkeyed rank part, and the rank write sends a bad code to one plain write. **N2:** a seat
   read as the match starts keeps none; one record per account.
