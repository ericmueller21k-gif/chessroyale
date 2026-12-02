## HunChess AntiCheat: one block for every PvP mode, with the silent pool

Eric, Dec 2: "consolidate all the anti cheating into a singular block"; "putting them in a silent cheater only pool until more games are
played to confirm or auto release"; "7-10 is fine". Brief: `notes/briefs/anticheat-unify.md`. **Full lane** (fair play, matchmaking,
stored data): two new D1 tables.

**Honest players first** (the pool sim rerun on the shipped rules, GitHub's runners, 3 × 6,000 players for 21 days, theory skipped as on
main): **17.7 honest players pooled per 1,000** (18.2 leaving out engine-checked preparation, 5.7 of prepared players), **none locked**,
released after a **median 10 pool games (3 days)** with their 1 v 1 rating put back, 2 sent to a person on a second pooling. Pooled
engine users still cheating there: 92% locked (median 4 pool games); 68% of all engine users locked or sent to a person. The proposed run
on the shipped code matches the first report exactly on the same seeds. `reports/anticheat-pool.md`, "Rerun on the shipped rules".

**What changed**
- `packages/anticheat`: the scorers moved from core (fair play's signals, 1 v 1's level, the boss results guard), the standard move record,
  the 1 v 1, crowd and Squads adapters (`noteFair` builds picks with `crowdPicks`, Squads' `fairMoveOf` with `squadsPick`; #1129 merged
  in), and the decision (`decide.ts`).
- 1 v 1's review level pools quietly. The pool's row (`anticheat_pool`) keeps when they went in, a second pooling, the lock and their 1 v 1
  record then. Pool games are deep-checked first and read at the level they had. The lock comes at 2 times the review bars: a person
  reviews them for a ban, and their own moves are never scored again (1 v 1 treats them as a resident; the crowd's deep re-check skips
  them). The release takes 10 pool games of 12+ counted moves, clean together, and puts back their rating, deviation, rank points, peak
  and streak. A second pooling within 90 days goes to a person.
- Ranked 1 v 1 keeps one queue: pooled tickets meet only the pooled, or a resident after 15 s. The terms now say matchmaking may pair
  players we suspect of cheating. The pool tab and the digest name locked players.
- Rank Protection's hook: `anticheat_events` holds `undone` (each pool game a release undid), `confirmed` (each ban) and `lifted`.
- Calls: each mode keeps its own bars; only 1 v 1 pool games lock or release; the 50 v 50 score stays (the decision note).

**Tests:** anticheat `adapters.test.ts` (1 v 1, crowd, Squads), `decide.test.ts`; server "the silent pool" (7 tests), the pool's pairing in `duel-queue.test.ts`;
e2e `fairplay.spec.ts` "silent pool in ranked 1 v 1" (local: pass), and the cheating account and engine pool tests (local: pass).

**Checks changed (old → new):**
- `fairplay-duel-detection.test.ts`: detection's case "review" → "pool" (8 checks; "rank held" → `eligibleForRanked` true, the reason read
  from the log's pool line); the two N3 note tests run under `enforcement: "review"`.
- `engine-pool.test.ts`: 1 v 1 to `ranked1v1-default.engine` → one queue with `pool` on the ticket, read again on each ask.
- `account-data.test.ts`: the new tables pinned; a ban's `confirmed` event outlives the account. `fairplay-bosses.test.ts`: `poolRelease`
  also answers `locked`. e2e: the cheating account "Status: review" → "Status: pool".

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRsde5r2FPeqca5Wx2S
