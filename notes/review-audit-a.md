# Review: PR #1292, audit job A (rules and money)

Independent reviewer, read-only, effort xhigh, Dec 6. Head `76354c92` (from main `902ae870`). Brief: `notes/briefs/review-audit-a.md`.

**Verdict: MERGE** once the full e2e run on `76354c92` is green (`check` passed; the 15 shards were still running when I finished).
No blocker and no major. Three minor findings, all player-facing text: cheap enough to put in this PR, or in a follow-up.

## How I checked
- Read the whole diff (19 files) and the code around it: `core/streak.ts`; `server/rewards.ts` (payStreak, streakOwed,
  streakWaiting, gameRewards); `ledger.ts` opStatements; `core/weekly-cup.ts` (swissStandings, between, prizesFor, pairing);
  `server/events.ts` (prizesNow, finishEvent) and `event_payouts`' key; `server/purchases.ts` (spendGuard, applySpend);
  `chess/squads/match.ts` (bankTimeline, chipWindows, moveCutoffs, liveCutoff, drainBank, take); `chess/runner.ts` (roundSettings, allowedMsFor).
- Ran the touched tests: 11 files, 301 tests, all pass (core streak, weekly-cup, payments; server streak, rewards, purchases,
  events, ledger with the static guard; chess squads-mercenary, squads-replay; app handbook). With main's source files put back, the new
  and changed tests fail (7 failures), so each one proves its fix.
- Two throwaway property checks (not committed):
  - **Streak:** about 3,000 random histories (10 to 90 days, 5% to 55% missed), 104,000 day checks. `streakDays` equals an independent
    day-by-day forward rule. `dayStreak(d).days` equals `streakDays` on every paid day. No number is above main's, on paid days or on
    an unplayed "now". The largest drop is 5. `bestStreak` is the max of `streakDays`.
  - **Weekly Cup:** 2,804 random events (3 to 8 players, 1 to 4 rounds, no rematches), each run again 4 times with the entrants and
    games shuffled. The places and `tied` came out the same every time, and places never go down the table. The coins paid
    were never above the pool plus the player count; 129 events paid above the pool, by the rounding up.

## Item by item

### 10, the day streak: correct
- `walk` is the rule read forward: a miss is forgiven when the day before was played and no miss was forgiven in the 7 days before it;
  otherwise the streak ends and the next day played is day 1. `dayStreak`, `streakDays`, `bestStreak`, `streakOwed`, payStreak's own
  day and the reward card's days all come from this one walk, so the number shown, the number paid and the number on the card agree.
- **Each day pays once.** Every prize is the op `streak:<XP day>:<ledger id>`, written with `ON CONFLICT (op_id, leg) DO NOTHING`
  (ledger.ts opStatements) and guarded on that day's daily op. `none` is the paid days plus the late ones. So a recount can't pay a day
  twice or pay a day that's already paid, and an owed day pays once, however many games or rooms race.
- **No number goes up.** Say main stops at a miss x because a newer miss f, less than 7 days later, was forgiven. Then this walk
  either ends the streak at x, or forgives x and ends it at f. Either way it counts no more days than main. A day's number drops by the
  days played between two misses less than 7 days apart: 5 at most, as the PR says.
- **Day boundaries.** The XP day has been 08:00 UTC since the daily reward began (Nov 9). It has no daylight-saving shift, so the
  stored day starts are exact multiples of a day apart, which the walk's `d += DAY` needs. A `now` of exactly 08:00 is the new day.
  An unplayed today reads through yesterday, as before. The `?streak=` mock patterns read the same.
- The ship day: Minor 2.

### 11, Weekly Cup ties: correct
- `level || byId` is a total order: it compares exact sums of halves and quarters, then ids. Players level on everything form groups of
  equals. Head-to-head counts only when every pair in the group has a game over the board (`between` skips forfeits and 0-0); then
  the group is ordered by those points, and players still level share the place. The order of the input never matters (the fuzz above).
  With a rematch, `between` would take the first game it finds and the order could matter, but pairing never makes a rematch ("Never a
  rematch: … the event ends"), so that can't happen.
- **A shared place's coins.** `prizesFor` is unchanged: the coins of the paid places the group covers, `Math.ceil(pot / tied)` each. So
  yes, the total can go above the pool, by at most tied − 1 coins a shared place. With the default table, 3 players sharing 3rd get
  4,334 each, 13,002 for 13,000. That's intended: the `prizesFor` comment and events.md say "rounded up", it was there before this PR,
  and it never pays a player short. The rules text: Minor 3.
- **The chest, once each.** `event_payouts` has PRIMARY KEY (event_id, user_id), written with INSERT OR IGNORE, so each tied player gets
  one row with one chest flag. The chest table is also keyed one per account, ever.
- The Handbook's new tiebreak sentence matches the code.
- Worth knowing: three or more players level on everything, not all of whom met, used to be ordered by whichever games the sort
  happened to compare. Now they share, and a shared 1st gives each of them a chest. The PR body says so.

### 8, spends: correct
- `NOT EXISTS (draw d WHERE NOT EXISTS (purchase matching d))` is "every draw's purchase still holds what was read", the same as main's
  AND of one EXISTS per draw. The `?`s line up with the params (the JSON, then the user): 2 + 3 + 2 = 7 values. A spend with no draws
  takes the unchanged path with no JSON.
- The check is still in leg 0's `INSERT … SELECT … WHERE`, so it's re-checked in the same statement, and a batch is atomic. Of two
  quick spends, the second finds `remaining` changed, is refused and is planned again once. The purchases' CHECK (remaining ≥ 0) still
  sits under it, and `leg.coins` still refuses a negative amount.
- Only `applySpend` uses `spendGuard`. Refunds, give-backs and erase don't use it. `ledger.test.ts` (the static guard) and the
  reconciliation pass. Nothing in code still reads `PAYMENTS.maxDraws`. D1 already runs `json_each` and `json_extract` in production
  (accounts.ts, events.ts).

### 17, Squads cutoffs: correct
- The cut is now `min(deadline, cut)`, where `cut` is a holding chip's end or `max(out, own free time)`, and no cut when the bank lasts.
  Only a board whose free time outlasts the bank changes. `bankTimeline`, `out`, `drained` and sudden death are untouched. The one
  knock-on: a move that now counts also earns its increment, which goes with counting.
- `liveCutoff` (the server's "late" check on a chip tap, the bots' timing, the `cutoffMs` sent out) calls the same function. So the
  chip tap in the test is accepted live, and the half waits for that move.
- Eric's replay guard (`squads-replay.test.ts`, every check) passes unchanged.

### 6: confirmed not real
- runner.ts:1460 passes `roundSettings()`, which fixes this round's clock in `moveClockSeconds` and sets `moveClockSteps: []`, so
  `allowedMs` never reads its `move`. No preset or vote sets steps (each place sets `[]`).
- One latent case, no change now: `applyRound` reads board 0's clock for every board (`roundSettings()` with no board), while
  `allowedMsFor` reads each player's board. They could differ only if move-clock steps came back in a mode with several boards
  (Classic's rework).
- The Crowd Extra time question is separate. I agree it isn't this PR.

## Findings

**Blocker:** none. **Major:** none.

**Minor 1: the streak's rule text doesn't say what a second miss does.** `packages/app/src/handbook/content.ts:480`,
`packages/app/src/components/StreakTrack.tsx:151` (the pop-up's "how it works") and `packages/app/internal/faq-content.ts:1352`
(→ `docs/internal/handbook.md:666`). All three say one miss a week is forgiven and two in a row start the streak again. This PR settles
the other case: a second miss within 7 days of a forgiven one ends the streak, and the next day played is day 1. "A week" can also be
read as the strip's week (days 1 to 7), which isn't the rule; the rule is any 7 days.
- Failing case: play days 1 to 5, miss day 6 (strip week 1), play days 7 and 8 (days 6 and 7: the boss crate), then miss day 9 (strip
  week 2). By the text, one miss in each week keeps the streak. In the code it ends, and day 10 is day 1.
- Fix, in all three places: "You can miss one day in any 7 and keep your streak. Missing a second day within 7 days, or two days in a
  row, starts it again." Then run `npm run handbook:internal`. No test pins these lines.

**Minor 2: the ship-day recount pays each day once, but a streak week can pay twice.** A day since Dec 3 that was day 3 by the old
count (its key paid) and the next day, which is day 3 by the new count, are different days, so both pay: two keys in one week. It's
bounded to the days since `STREAK.prizesFrom` (Dec 3, about 4 days, so at most one extra key an account) and to test accounts (main
deploys to Eric alone). Also, a reward card read again for an old game shows the new count's day number. No code fix needed. Add a
line to the PR body's "the day it ships", so the director's call covers it.

**Minor 3: the official rules don't say a shared place's coins round up.** `content.ts:330` says players level on everything "split
the coins of the places they cover". The code pays `ceil(pot / tied)`, so a shared place can pay up to tied − 1 coins more than the
table. That's harmless to players, but the official rules should say how a prize is worked out, and this PR makes shared places more
common. Fix: "…share the place and split the coins of the places they cover evenly, rounded up to a whole coin." The handbook test
pins only the tiebreak sentence, so it doesn't change.

## Notes (not this PR)
- **Economy.** Playing 3 days and skipping 2 earns a crate key every 5 days with no forgiveness at all: days 1, 2 and 3, then two
  misses start the streak again. A daily player earns a key every 7 days, plus the day-7 boss crate. This PR takes "play 2, skip 1"
  from a key every 3 days to one every 6. The rest comes from the prize design (a key on day 3 of a streak that restarts at 1), not
  from forgiveness. If it matters, it's an economy call: for example, the day-3 key at most once in any 7 days.
- I didn't run e2e locally. CI is running the whole suite for this PR (`full-e2e`, and `purchases.ts` is a shared foundation).
