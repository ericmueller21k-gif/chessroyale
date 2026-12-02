**Rank Protection: rank points back after a cheater's ban, and new accounts move your rank less** (brief `notes/briefs/points-back.md` with its Dec 2 updates; the review's fixes: `notes/briefs/rank-protection-fixes.md`). FULL lane. **Until #1139 merges, this PR also shows the AntiCheat's commits; Rank Protection's own changes start after `ae8f0694`.**

**What players see**
- The next home visit after a person bans an opponent: "A recent opponent was found playing unfairly. You've been given back 18 rank points." once, with OK (the chat notice's sheet; per mode when more than one). Never who or which match.
- Eric's Rank Protection line in the Handbook's Chess first (as one point with three under it, since no point may pass 60 words) and in the Ranks pop-up.
- An established player's loss to an account with fewer than 10 rated games costs half its rank points. New accounts meet each other first.
- The privacy policy: a ranked 1 v 1 game's moves and think times go after 30 days; the rest of its record (who, when, the result, the points, the hidden ratings it started from) stays with the account, so points can be given back later.

**How it works**
- A **person's** ban (`setCase` by `admin:`) lists, in its own write, each ranked match an opponent lost to the banned player, at any age (`rank_protection`, one row per player, match and banned player): 1 v 1's stored game points (the ladder's real change, never below Wood 5 0), and `placementLoss` (50) for a placement game lost to them; 50 v 50's results behind them with `rp` < 0, outside their party, for the pair's share `ceil(-rp / opponents)`. The 15-minute run lists again what the last day's bans owe (a game or result written after the ban), then pays: 25 to a D1 batch with one read back, 50 a run, at the end of the schedule; the review page's ban pays at once. Keyed and nonce-guarded. `PAUSE_POINTS_BACK` holds the paying. Lifted: paid stays paid, unpaid is forgotten. A row waits while its player is still in placements.
- A 1 v 1 game past 30 days is slimmed instead of deleted: moves, times, page switches and fair play's checks go; who, when, the result, the points and `pre` stay. Fair play reads a slimmed game as gone (settled, waiting for nothing; the case page lists only games with moves).
- Skipped: banned opponents, and silent-pool games (a release restores them). A pooled player's saved rank gains the points, and a release now restores from the pool row inside its own batch, so a give-back paid meanwhile stays. An account deleted mid-case lists its opponents as it goes.
- The case page shows the total given back and what waits. The download has each give-back's time, mode and points.
- Pairing (core `pairUp`, `RANKED_1V1.newAccounts`): new with new within the range +300; new with established only when neither has their own kind in range after 20 s. Pooled and resident tickets count no games, so the pool's own rules pair them.

**Honest numbers** (`reports/rank-protection.md`, 240 h a run on GitHub's runners through `batch.yml`; new accounts 8% of entries, each new account's first 10 games one session, returning players established only; off → on)
| Queue | Established vs new accounts | Established 90th-pct wait | New accounts' median / 90th-pct wait | Honest newcomers' first 10 vs smurfs | vs fresh cheaters | Points back, share of all RP moved |
| --- | --- | --- | --- | --- | --- | --- |
| Busy, 1/s | 8.1% → 1.1% | 6 → 7 s | 0 / 3 → 0 / 20 s | 4.9% → 16.2% | 0.2% → 4.8% | 0.7% → 1.0% |
| Middling, 1/5 s | 8.2% → 4.7% | 20 → 20 s | 0 / 14 → 6 / 23 s | 3.0% → 9.5% | 0.4% → 2.5% | 0.6% → 0.7% |
| Quiet, 1/20 s | 8.2% → 6.6% | 46 → 47 s | 2 / 40 → 10 / 37 s | 2.3% → 5.3% | 0.5% → 1.6% | 0.7% → 0.5% |
No searches gave up more often. New-meets-new moves smurfs and fresh cheaters onto honest newcomers (busy: a sixth of their first games against a smurf, one in 21 against a cheater); what cheaters take is given back (placements included: 85,100 of the busy run's 140,549 points back), what smurfs take isn't. The earlier 31% → 0.8% came from a sim that drew fresh accounts as returning players (new accounts were about a third of the queue).

**Calls** (decision notes `docs/decisions/2026-12-02-rank-protection.md` and `2026-12-02-rank-protection-fixes.md`): every ranked match counts at any age (slim 1 v 1 rows). The hidden rating stays, because Glicko settles it. A placement game lost to a banned player gives back a flat 50 (measured: one such loss places a newcomer 53 RP lower on average, median 46); re-placing would replay every placement game. 50 v 50 pays the pair's share to players the banned player placed ahead of, never their own party (a tie in place is left out: the score part that decides it isn't stored). A leave's fee comes back with its loss. The half loss is for established losers only. New-account rules are 1 v 1 only (the other modes aren't live).

**Tests**: `rank-protection.test.ts` (22: exact points once, a won game nothing, a second ban or retry nothing more, unban keeps them, never a flag, pool or evasion, the kill switch, pool games, any age, the Wood floor, placements, the re-listing, two runs at once, the batches and a failed batch, a release meanwhile, 50 v 50's pair share, party and two banned players, the result's opponents and party, the notice once, the case page, the download and deleting, the listing's indexes); core `ranked.test.ts` and `mode-ranks.test.ts` (new accounts, the floor); `duel-queue.test.ts` (a pooled new account meets a resident); `ranked-store.test.ts` (the slimming); app `points-back.test.ts`; e2e `fairplay.spec.ts` "Rank Protection" (phone and computer, passed locally). Typecheck green; core, server and app unit suites green.

**Checks changed (old → new)** (none guards an `eric.md` rule):
- `handbook.test.ts`: Chess first ≤ 280 → ≤ 350 words, plus two Rank Protection claims; its name "about 250 words" → "at most 350 words".
- `ranked-store.test.ts`: duelEntrant's answer gains `games`. "games go after gamesKeepDays…" → "games are slimmed after gamesKeepDays…": the kept full games are the same three; all five rows stay with their players, result, points and `pre`; the slimmed row's moves, times, checks and waits are cleared; the slimming reads `ranked_1v1_games_full`.
- `ranked.test.ts`: "the floor: never below Wood 5 0" expected a loss at 5 RP to store less than −5 → it stores −5 (and 0 at 0). The new-accounts test's `lossToNew` takes the loser too; a new account's own loss is full.
- `mode-ranks-store.test.ts`: the old database drops the new `results_lobby_rp` index before its `rp` column, and the test checks the run puts it back.
- `account-data.test.ts` pins `rank_protection`'s columns (now `cheater` before `points`) and `results`' new `rp_opponents`, `rp_party`. `purchases.test.ts`: the migration's kept results gain those two, NULL.
- `rank-protection.test.ts` "50 v 50": the whole loss back (12) → the pair's share, ceil(12 / 5) = 3.

**Follow-ups**: Squads' listing comes with its rank (PR 4). The pool snapshot covers 1 v 1 only, so 50 v 50's rank needs one before it goes live. Eric's line "if you do lose to a new account, it costs you fewer points" now holds for established players only (a new account's loss to another costs in full); the Handbook keeps his words.

---
_Generated by [Claude Code](https://claude.ai/code)_
