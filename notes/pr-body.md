## #1157's follow-up (the delta review on `review/anticheat-anchored-delta`: no must)

Full lane (fair play; stored side JSON, no schema change). Players see nothing new. From main after #1157.

| Finding | What it became |
| --- | --- |
| **S1** a player pooled before their first ranked 1 v 1 game is still anchored against the live rating | They have no record to keep, so the settled record whose top is the pool's level stands in (`R` = the level less 2 settled deviations, a settled deviation). Their pool games are never anchored by the live rating and both reads take the pool's level. The reviewer's probe is the test; it fails without the fix (`T` 2,220 at the second game). |
| **S2** the steep kind's pool numbers are a 21-day floor, "none locked" rests on 19 players | The decision and `reports/anticheat-pool.md` call 36.2 per 1,000 a 21-day floor, give the 1 v 1 sim's 590 within 100 games as the kind's rate, rest "none locked" on the population's 0 of 15,888 at 2 and 1.5 times, and drop the side-by-side with 33.8 and 25.2. **The 60-day pool-sim run is not done:** the director asked me to hold batches while a PR's CI had the runners. It is one dispatch (`POOL_DAYS=60`) once they're clear. |
| **S3** the 350+ cut of real improvers | Done on fresh real players read as #1157 reads them (batch runs 46942359593 and 46959973709, sealed, from a throwaway branch): **0 of 60 who climbed 350 or more within 50 games reviewed** (median climb 568; 1,800 games, 679 anchored and priced at the top too; 95% range 0 to 60 per 1,000; highest run 5.4 against 14), and 0 of 40 who climbed 150 to 350 (highest run 8.6). `reports/anticheat-real.md`, "Steep improvers at the top of their rating". The same commit is on `claude/anticheat-slow-total`, whose script (`slow.ts`) made the read. |
| **N1**, **N2** | The decision's two lines that contradicted the fix round (the pool's anchor "left as an open item"; "1.5 times was not rerun") say what is true now. |
| **N3** | The case page says "the top of their record when pooled" for a pool game's review level, and "not priced there yet" until the top's prices come (it read "engine share p 0% there over 0 moves priced"). |

### Checks changed (old → new)

None changed or removed. One added: server `fairplay-duel-detection.test.ts`, "pooled by the crowd before any ranked 1 v 1 game,
then winning in the pool: never anchored by the live rating".

### Tests run

`npm run typecheck`; server `fairplay-duel-detection`, `fairplay-duel`, `fairplay-admin`.
