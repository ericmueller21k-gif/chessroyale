# Review: #1190, HunChess AntiCheat's slow total (`claude/anticheat-slow-total`), with #1191 merged in

The first pass read 96e42d40. The director then merged #1191 (`claude/anticheat-anchor-followup`, 49b2059) and main into the
branch, and this review now covers head **a6402e60**. The slow total's code is unchanged since 96e42d40, so everything below the
#1191 section still applies. #1191 has its own section at the end. At a6402e60: anticheat, `fairplay-duel-detection`,
`fairplay-duel` and `fairplay-admin` pass, 209 of 209.

Full lane (fair play), read-only, effort high. Read: the PR body, CLAUDE.md, `docs/areas/fairplay.md`, the diff against main, the
decision, `reports/anticheat-slow.md`, `reports/fairplay-duel.md`, `reports/anticheat-pool.md`, and the batch runs' and branch pushes'
timestamps on GitHub.

## Verdict: merge (no Musts)

The change does what the body says, and no honest player can be locked by it. The rule was pushed before any number existed, and
the shipped settings are the ones it picks. Nothing raw is in the diff. S1 to S3 are a line or two each and best folded in before
merging; S4 and S5 are the director's.

Run here: anticheat unit tests, 132 of 132 passed; `npm run typecheck` passed; the PR's `check` passed (e2e was still running at
review time).

## 1. Correctness

What holds up:
- **The window, the 30 games and the 90 days.** `duelLevel` (`packages/anticheat/src/duel-fairplay.ts:1079-1081`) takes `recent`
  (30 days, newest 10) as before, then `older` as the next newest games within `slow.days`, up to `slow.games` in all. A player with
  25 games in the last 30 days has games 11 to 25 read as older, which is right. Day bounds are strict (`>`), the same as the window's.
- **One game past ten.** `duelSlowTotal` (`:844`) allows `step × (k − windowGames)`, so k = 11 allows 0.3 and k ≤ 10 allows nothing.
  The allowance counts games past 10, not games past the window's real count. A run of 11 always allows 0.3, whatever the dates.
- **Up to the window's size, nothing changed.** `strongestRun` skips `n < k ≤ windowGames` (`:872`), so a run of 10 or under never
  borrows older games. The rest of the existing suite passes unchanged (only the lock-settings equality was edited, as the body says).
- **The lock can't read it.** `duelLockSettings` sets `slow.games = windowGames` (`decide.ts:36`). The release reads at most
  `release.games` (10) games with `windowDays: Infinity` (`decide.ts:98`), so `older` is always empty there. Neither changed.
- **Since the case's last decision.** `duelVerdict` passes `decided_at` (`fairplay-duel.ts:1172`). A pool release is a decision
  (`fairplay.ts:117`: `out` makes `decided`), so a released player's slow total starts again. Detection's watch or pooling isn't a
  decision, so the total keeps counting through them. That's right.
- **Timing games.** Spreading games out can't escape it at any rate that matters. Under 11 games in 90 days the slow total never
  starts, but neither does much play. It needs 3 solid games in the last 30 days (`minGames` reads `recent` only), and at that rate
  90 days holds about 9 games.

### Shoulds

- **S1. The reason line miscounts the older games read.** `signals.slow.older` is `older.length`, every older game given, not the
  ones the run covered (`duel-fairplay.ts:1170`, used at `:1210`). Probe: 30 games, the engine on 2 moves of every other game among
  the newest 18, a person's moves in the 12 older ones. The case reason reads *"the slow total: over their newest 17 games (20 past
  the newest 10) the moves read 30, less 2.1 allowed…"*. The right count is 7. A person reads this line when deciding. Fix:
  `older: slowRun.games - recent.length`, plus one check in the existing slow-total test with a run shorter than `slow.games`.
- **S2. The case page can read fewer games than detection did, so its level can be lower.** The PR body and the area page say the
  case page reads the same games. It doesn't quite. `duelEvidence` takes the newest 30 rows with moves
  (`fairplay-duel.ts:1404`, `LIMIT ?2` = 30), and some of those can't be read: one still waiting to settle (`checked` null) or one
  with no counted move. `duelInputs` reads up to 60 rows to fill 30 readable games (`:1150`, `max * 2`). Before this PR the page read
  30 rows against detection's 10 games, so it had room to spare. Now it has none. With real games' share of short sides (68%), a
  pooled player's case page can show a lower level than the one that pooled them. Fix: `LIMIT 2 × slow.games`, as detection does.
  The server test (`fairplay-duel-detection.test.ts`, "the case page reads the same games") passes only because every game in it
  is long and settled.
- **S3. Two new checks can't fail.**
  - In "only the newest `slow.games` of the last `slow.days`…" (`duel-fairplay.test.ts`, last block), the part "two fresh games
    don't borrow eight older ones" uses 2 recent games. That is under `minGames` (3), so both reads are "none" whatever
    `strongestRun` does. Probe: change `k <= d.windowGames` to `k < d.windowGames` at `duel-fairplay.ts:872`. That assertion still
    passes (only the older lock-days test in `decide.test.ts` catches it). Use 3 to 5 fresh games.
  - The server's 90 days aren't tested. Probe: set `duelInputs`' `days` default back to `FAIRPLAY.duel.windowDays`
    (`fairplay-duel.ts:1144`). The new server test still passes, because its 30 games are 10 minutes apart. Add one case where the
    games that add up are 31 to 89 days old.
  - What is covered (each fails without its change, probed or by reading): the total's formula; the review only past the window; the
    90-day filter in `duelLevel` (probe: removing it fails the test); the 30-game cap; the lock leaving it out (`decide.test.ts`);
    the server reading past 10 games.
- **S4. Unreviewed work rides in this diff.** b10ab2e9 (`scale.ts`, 1,046 lines; `seal.ts`; `2026-12-02-anticheat-real-scale.md`;
  `judgeSide`'s second pricing) comes from `claude/anticheat-real-scale`, which has no PR and is 8 commits ahead of b10ab2e9. Merging
  #1190 first lands those files on main with no review of their own. I checked `seal.ts`: a fresh AES-256-GCM key per file, a random
  IV per line, the key wrapped with RSA-OAEP-SHA256, and runner logs that print counts only. It is sound. I didn't review `scale.ts`.
  The director picks the order: open the scale branch's PR and merge it first, or record that `scale.ts` is accepted here unreviewed.
- **S5. The step rests on one improver.** Step 0.15 reviews 1 honest improver in 40, and 0.3 doesn't. The shipped setting is one
  notch above a setting that costs an honest player. The 8.8 the body gives is that improver's total at k = 30. The bar reads their
  highest total over k = 11 to 30, which isn't reported (see N2). The sims' honest people pay about 20 per 1,000 more (67 → 87). This
  is pre-launch, and a review pools silently with an automatic release, so it isn't a Must. Re-read the step on the scale run's 20
  times larger improver sample before launch, and put that in the area page's open items.

### Nits

- **N1.** The allowance is per game, whatever was read in it: a short game with no counted move still allows 0.3. A cheater padding
  with short games dilutes the slow total. That's no worse than today, since the window's run is still read. Allowing `step` per
  solid game would hold up better (a measure for later, not this PR).
- **N2.** The report could give each honest set's highest *total* over k at the shipped step (the number the bar reads), not only
  the evidence at k = 11/20/30/40. Its candidate tables also leave out 5 of the 12 moves-only candidates (20/0, 20/0.5, 40/0, 40/0.15,
  40/0.5). The text says they're in the script's output; within 30 games, 40/x reads the same as 30/x.
- **N3.** The rule written first says prepared play is "reviewed 602 per 1,000 at four moves today" (from `reports/anticheat-real.md`).
  The slow report's "today" is 706, on a different sample over 40 games. One line saying why would stop a reader stumbling on it.
- **N4.** `signals.slow` and its reason line show whenever the strongest run is past 10 games, even when the window alone crossed
  the bar. In S1's probe the newest 10 would have reviewed anyway. The line reads as if the slow total were needed.
- **N5.** `dp` (the deep read) now starts when only an *older* game has the deep check's numbers (`:1082`). The reason line then
  says "read on the deep check's numbers" when none of the window's games were deep-read. That's cosmetic.
- **N6.** Cost: `duelLevel` on 30 games of 40 moves, each deep-read, takes 19.8 ms here, against 5.8 ms with the slow total off
  (scratch bench, 20 calls). It runs twice per game checked, with 60 rows read per relevel (20 before). That's fine under Workers'
  CPU limits. Ops should know.
- **N7.** Neither sim exercises the 90-day bound: the 1 v 1 sim's games are an hour apart, and the pool sim runs 21 days.

## 2. Rule first, then followed

- **Before the numbers: yes.** GitHub's branch activity shows 94906003 (the rule) pushed at 2026-12-02 20:36:34Z. The judging batch
  46959973709 started at 20:08 and **finished 2026-12-03 02:30:49Z**, so no judged number existed when the rule was written. The
  month's scan (46942359593, 18:37) produces games, not results. The candidate read (55554aa, 21:50) is code. The settings went in at
  97a1e8d (03:07), after the judging.
- **Followed: yes.** Rule 1: the candidates that pass are 20/0.15, 20/0.3, 30/0.3, 40/0.3 and step 0.5 at any length (30/0 and 30/0.15
  review the improver: 25 per 1,000). Rule 2: the highest catch among those is 62%, 30/0.3 and 40/0.3 tied, and the fewer games win.
  Rule 3: results add catch only where they review the improver, or add none at no cost (30/0.5 at half weight: 62%, against the 62%
  without results). Marked players gain 1 of 82, so results stay out. Rule 4: +19 points (43 → 62), at least 10. Rule 5: both sims
  paired. Two changes after the rule are stated and reasoned. The lock was left out after the pool sim (306 against 118 prepared
  players locked), and the rule-of-three range was corrected to Wilson's (0 to 12).
- **The body's numbers match the reports:** every real-games figure (`reports/anticheat-slow.md`), the 1 v 1 sim's (67.0 → 87.3,
  590 → 775, 354 → 491, 42/32/16/6.5% → 65/48/26/11%, 93/54 → 99/76, 76 → 94%, stress 6.7 → 7.7, Maia 0.3) and the pool sim's
  (27.4 → 31.8, 0 of 15,888 locked, 118 → 129 prepared, 0/21% → 5.6/57%). The run ids exist, succeeded and are on the stated
  branches. 47025261042 (the lock on the longer run) shows "cancelled"; the report cites only its locked count, so the director may
  want to know whether that count came from a finished shard set.

## 3. Real games never committed unsealed

- **The diff:** clean. Only `.ts` and `.md` files change. The reports hold aggregates only, with no names, game ids or move text. The
  judge's runner logs print counts.
- **Outside the diff:** the throwaway `claude/anticheat-slow-batch` (on a public repo) holds
  `packages/sim/data/anticheat-real-batch/slow-plan.json.gz`: 887 KB of `{i, k: "<start time>|<clock>|<white rating>|<black
  rating>", side, level, top}`. That is within the rule set in `2026-12-02-anticheat-real-games-fixes.md` (S5: a game's time, clock,
  both ratings, side and level). But a second-exact start time with both ratings picks out one public Lichess game, and runs of
  `i` tie a career together. Delete the branch now that the judging is done, as the body says.

## 4. Tests

Each new behavior's test fails without its change, except the two in S3. One count changed (`decide.test.ts`, "the lock's bars":
`duelLockSettings(1)` equalled today's settings; it now equals them with the slow total left out), as the body lists. No guard test
from `docs/rules/eric.md` is touched.

## #1191: #1157's follow-up (pool before any ranked game), reviewed at a6402e60

### Verdict: merge (no Musts)

The S1 fix is right, and it can only lower the level a review reads at. Its test fails without the fix. The doc and report changes
(S2, N1 to N3) say what is true, with one overstatement (see S7).

- **The fix** (`packages/server/src/fairplay-duel.ts`, `settleGame`): a pooled side with no `snap` gets
  `R = [level − 2 × minRd, minRd]`. Its top is then exactly the pool's level. `duelReviewTop` finds the game isn't anchored, so `T`
  is gone and both reads use `pool.level`. `snap` is null only when the player had no `ranked_1v1` row when pooled (or the row's JSON
  doesn't parse; `fairplay-pool.ts:66`). So this reaches exactly the players S1 named, plus a corrupt row, where a fixed record is
  also the safe choice. Before the fix, a review read at the higher of the pool's level and the top of the live rating. Now it reads
  at the pool's level. No honest player gets a new read from this.
- **Its test fails without the fix (checked).** I deleted the `else if (pool) s.R = …` line. "pooled by the crowd before any ranked
  1 v 1 game, then winning in the pool" then fails with `expected undefined to deeply equal [ 2080, 60 ]`. With the line back it
  passes.
- **The case page:** `pooled: true` follows `input.record`, which every pool game now has, so the "record when pooled" wording shows
  for all of them. See N8.

### Shoulds

- **S6. A pooled player with no 1 v 1 record is read against the top of their placement range for their whole stay.**
  `pool.level` is set once, on the first pool game, from `duelAnchor` at that game's rating (`fairplay-duel.ts`, `settleGame`:
  `setPoolLevel` when `pool.level == null`). For an account's first ranked 1 v 1 game the deviation is the placement's 350, so the
  level is 1500 + 2 × 350 = **2200**. The new test shows it: `R` = [2080, 60], so the level is 2200 for an account at 1500. Every
  1 v 1 pool game of a crowd-pooled newcomer is then read against a 2200 player, and so is the lock at 2 times the bars, whatever
  their real strength. A 1300-strength part-time engine user pooled by the crowd is very hard to lock in 1 v 1. That limit comes from
  #1157 (the level is frozen when pooled), not from this PR. But S1's fix calls the stand-in "the settled record whose top is the
  pool's level", and that "settled" record is really a placement top. Crowd matches still lock and release them by the crowd's rule,
  so this is a gap in the 1 v 1 lock only. Suggested follow-up: while the side's deviation is wider than settled, don't fix
  `pool.level`; or, for a no-record player, take it from the live rating at a settled deviation, as `above` already does
  (`duelAnchor` reads `above` with `minRd`). Also add the kind to the pool sim, which has no crowd-pooled newcomers in 1 v 1.
- **S7. One line claims too much.** The decision's new section says "With it, 'the sim's lock numbers are the server's rule' holds
  for every pooled player." The pool sim has no player pooled before any ranked 1 v 1 game (S6), so the sim says nothing about them.
  Narrow it to "every player pooled with a 1 v 1 record".

### Nits

- **N8.** "the top of their record when pooled" also shows for a no-record player, whose "record" is the stand-in. "the pool's
  level" would read true for both.
- **N9.** The 60-day pool-sim run (S2's ask) isn't done yet. The PR body says so, and the decision names it as the director's.
  Track it in the notes' queue so it isn't lost.
