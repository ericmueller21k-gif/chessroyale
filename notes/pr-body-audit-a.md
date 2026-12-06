## Audit job A: the day streak, Weekly Cup ties, spends on many purchases, Squads cutoffs

**Lane: full** (coins, keys and prizes; the Weekly Cup's places). **Label: `full-e2e`.** Branch `claude/audit-a-rules-money`, from main at
`902ae870`. The pass-3 audit's section A (`notes/audit-pass3-triage.md` on `claude/director-notes`): items 10, 11, 8 and 17 fixed, one
commit each with a test that fails before it; item 6 isn't real on main and is left as it is. Decision note:
`docs/decisions/2026-12-06-audit-a.md`.

- **10, the day streak reads forgiveness oldest first** (`core/streak.ts`). Read newest first, a second miss inside a week cut the
  streak short instead of ending it: play 2 days, skip 1, and each played day's number went 3, 4, 3, 4…, a crate key every 3 days. Now
  a miss is forgiven when the day before was played and the streak forgave none in the 7 days before it; otherwise the streak ends and
  the next day played starts a new one at 1. `bestStreak` and the server's `streakOwed` use the same single pass (`streakDays`), so a
  long history is one walk, not one per gap.
- **11, Weekly Cup ties** (`core/weekly-cup.ts` `swissStandings`). Head-to-head sat inside the sort's comparator, so three players level
  on every tiebreak who beat each other in a circle came out in the input's order, deciding 1st place, its coins and the secret chest.
  Now players level on every tiebreak form a group; the games among them decide only when every two of them met (each one's points in
  those games); otherwise they share the place. Two level players who met are placed as before. A shared 1st already had a rule
  (`prizesFor`, unchanged): the coins of the places it covers, split evenly and rounded up, and the chest to each player in it.
- **8, a coin spend on more than 20 purchases** (`core/payments.ts` `spendPlan`, server `purchases.ts` `spendGuard`). `spendPlan` threw
  past `PAYMENTS.maxDraws` (20) because the guard bound 3 values a draw (D1 allows 100 a statement): a 500, and paid coins that couldn't
  be used. The guard now binds the draws as one JSON list of [ref, remaining as read] (`json_each`), 7 values however many, so the cap
  and `PAYMENTS.maxDraws` are gone. The ledger, the guard's checks (coins and earned as read, each purchase drawn on still holding what
  was read) and the static guard are unchanged. Unreachable today as far as I can tell (the priciest item is 400 coins, and spends
  drain the oldest purchase first).
- **6, `applyRound`'s think time: not changed.** The runner hands it `roundSettings()`, whose move clock is already this move's
  (`moveClockSeconds` set, `moveClockSteps` empty; the same at the audited `ec334540`), and no preset has move clock steps, so no think
  time clamps to move 1's clock. The proposed fix needs a move number `applyRound` doesn't have. A separate question for the director:
  a Crowd player's Extra time is capped at the move clock there, so its seconds never come off the bank or count in the think-time
  tiebreak.
- **17, Squads cutoffs** (`chess/squads/match.ts` `moveCutoffs`). When a teammate's board drained the bank before this board's own
  free time ended (move replay gives a move coming back to its board more), this board was cut at the drain: a move made inside its
  free time was a miss, and a Time chip tapped on it held nothing. Now a move is cut no sooner than its free time ends, and a chip
  holding the bank still at that moment runs it to the chip's end.
- Docs: the decision note; the accounts, events, payments and squads pages.

**What players see:**
- **The day streak, the day it ships.** No one's number goes up. Some go down: a player whose current streak has two missed days less
  than a week apart now counts from the second miss instead of the first, which takes off the days played between them (5 at most; in
  simulated 60-day histories, about a third of players who miss one day in twenty see a lower number, and two in five of those who
  miss one in ten, by 3 at the median). The
  profile's longest streak can drop the same way. A day since Dec 3 that the new count puts on day 3 or 7 of a week, whose prize wasn't
  paid, is owed and comes with the next game that earns coins. Pre-launch, so this is our test accounts only. **Director's call:** keep
  anyone's current number? I'd say no: it would need a stored number, which the streak was built to avoid, and the drops are small.
- **Weekly Cup:** players level on every tiebreak who didn't all play each other, or scored the same against each other, share the
  place (and a shared 1st splits 1st and 2nd's coins, each getting the chest). The Handbook's official rules now read "…then the most
  games won, and then, if they have all played each other, the points they scored in those games."
- **Squads:** a move made inside its own free time counts even when a teammate's move emptied the bank first, and a Time chip tapped
  then gives its seconds.
- A purchase count past 20 no longer breaks a spend (not reachable today).

**Checks changed (old → new):**
- `core/test/streak.test.ts` "forgives one missed day in any 7": `dayStreak(days(0, 2, 4, 5)).days` 2 → 1 (the second miss ends the
  streak; today starts a new one). New: 4 weeks of "play 2, skip 1" (numbers 1, 2, 3, 4, 1, …; 5 keys where newest first paid 9).
- `core/test/payments.test.ts` "drawing on more than PAYMENTS.maxDraws (20) purchases is refused" → "draws on as many purchases as the
  price needs" (30 purchases).
- `server/test/purchases.test.ts` "a spend drawing on PAYMENTS.maxDraws purchases binds at most D1's 100 values" → the same with 500
  draws. New: a real spend on 25 purchases, and a plan with a stale draw refused by the JSON guard.
- `app/test/handbook.test.ts`, the Weekly Cup rules' tiebreak line: "…the most games won, then the game between them" → "…the most games
  won, and then, if they have all played each other, the points they scored in those games."
- New: `core/test/weekly-cup.test.ts` (a circle in every input order, four level who didn't all meet, two who met, a shared 1st's
  prizes); `chess/test/squads-mercenary.test.ts` (a longer free time and a chip after the bank ran out).
- No guard test in `docs/rules/eric.md` touched; `chess/test/squads-replay.test.ts` (Eric's move replay guard) passes unchanged.

**Run here:** typecheck; core and server unit tests (184 files, 3,073 tests); chess Squads tests (7 files, 200 tests); app handbook and
coin screen tests; `e2e/squads-mercenary.spec.ts` (phone, 4 passed: the Time chip's match among them). No e2e spec I
found spends bought coins (the shop's items are free while `SHOP_FREE` is on), so the guard's JSON path is proved by the unit tests on node:sqlite; D1 already
runs `json_each` in production (accounts.ts, events.ts). Head 76354c92.
