# Rank Protection: the review's fixes (Dec 2, 2026)

The review of #1143 (branch `review/rank-protection`, `review.md`) found nine things to fix; the director made the calls in the brief
(`notes/briefs/rank-protection-fixes.md`). What changed, and the calls made here:

1. **Every point back, at any age.** A ranked 1 v 1 game is no longer deleted at 30 days: its moves, think times, page switches and fair
   play's checks are cleared, and a slim row stays with who played, when, how it ended, the rank points it moved and `pre` (ranked.ts
   `purgeDuelGames`, partial index `ranked_1v1_games_full`). **Call:** `pre` stays in the slim row. It's small, a placement loss is found
   from it (5 below), and fair play's two readers of it (`decisionTop`, `riseOf`) read the player's real first or tenth game back instead
   of the first one still kept. A slimmed game is settled and waits for nothing, and the case page lists only games with moves, so fair
   play reads it as gone. The privacy policy now says the moves go at 30 days and the rest of the record stays with the account.
2. **50 v 50's share.** A result is the average of one pair per opponent, so a banned player cost each player behind them one pair:
   `ceil(-rp / opponents)`. Each result now keeps `rp_opponents` (core `ModeChange.opponents`) and `rp_party`; the banned player's own
   party is never paid. Rows are keyed by the banned player too (a unique index on user, mode, match, cheater), so two banned players in one
   match each pay their own share, and lifting one ban keeps the other's. **Call:** "went against them" is the banned player placing
   ahead. Place is 70% of a pair, so a pair with them ahead is at most 0.3; a tie in place is 0.35 to 0.65 and is left out, since the
   score part that decides it isn't stored.
3. **The Wood floor.** Core `rankedGame` and `modeMatch` take `Math.max(points, 0 - ladder)`, so a loss at 3 RP stores and shows -3.
4. **The pool's pairing.** Pooled and resident tickets count no games (queue.ts), so `poolMayMeet` pairs them again.
5. **Newcomers.** The half loss applies only when the loser is established. A placement game lost to a banned player gives back
   `RANK_PROTECTION.placementLoss`, paid once the player is placed (a row waits while its player has no rank in that mode). **Call:** a flat
   50, since re-placing without that game would mean replaying every placement game. Measured with core's `rankedGame`: one placement lost
   to a fresh cheater instead of scoring as expected places a newcomer 53 RP lower on average (median 46, middle 80% 16 to 100). (The
   delta review replaced the flat 50 the same day with an amount from the game's odds: 2026-12-02-rank-protection-delta.md.) The sim
   now plays a new account's first 10 games as one session, keeps new accounts at about 8% of entries, draws returning players from
   established ones only, and reports honest newcomers' games against smurfs and cheaters (`reports/rank-protection.md`, 240 h a run on
   GitHub). Busy queue, off → on: established players' games against new accounts 8.1% → 1.1%, their 90th-percentile wait 6 → 7 s, new
   accounts' 90th-percentile wait 3 → 20 s; honest newcomers' first 10 games against smurfs 4.9% → 16.2% and against fresh cheaters
   0.2% → 4.8%. That is the cost new-meets-new puts on newcomers: what cheaters take comes back, what smurfs take doesn't. (The first
   report's 31% → 0.8% drew fresh accounts as returning players, so new accounts were about a third of its queue.)
6. **Two runs at once:** a test where a run's due list goes stale while another pays; it fails if either guard is removed.
7. **Late writes:** the 15-minute run lists again (INSERT OR IGNORE) what every ban a person decided in the last 24 hours owes.
8. **Run size:** 25 give-backs to a D1 batch with one read back, 50 a run, at the end of the schedule; a failed batch is paid a row at a
   time. Up to about 260 statements a run with the re-listing (up to 50 bans, 2 statements each), well under D1's 1,000 an invocation.
9. **A release meanwhile:** `closePool` restores the pool's saved rank from the pool row inside its own batch, before the DELETE.

10 (who it was is inferable from exact refunds) is inherent: no change. The Handbook keeps Eric's full Rank Protection line; its
word-count test is renamed to match its 350 cap.
