# Delta review: the Weekly Cup's review fixes (#1187)

A read-only delta review of the fixes for the independent review (`review.md` on `review/weekly-cup`). It covers the commits after
`d1cb9ec5` up to the head `2fa7ba7` (branch `claude/weekly-tournament`): `21957cc`, `2e0531c`, `45dfdce`, `7c39eed`, `412e466`, `2fa7ba7`.
The probes are in `probes/` on this branch. Copy each into the package's `test/` folder on the PR's branch (core's into
`packages/core/test/`, the server's into `packages/server/test/`) and run it with `npx vitest run <file>` from the repo root.

**Verdict: merge.** Every Must and Should is fixed or, for S6, honestly deferred, and no fix adds a money bug. What's left is 6 Nits.
None of them pays anyone twice or pays the wrong amount. N1 is the only one worth doing in this PR (one line).

**Run at the head:** typecheck clean. Core `weekly-cup`, server `events`, `events-do`, `fairplay-duel-detection`, `account-data`, and
app `handbook`: 149 of 149 pass. I didn't run the e2e.

**Do the tests fail without the fix?** Yes for the three I reverted by hand, one at a time (each file restored afterwards):
- S3: dropping `AND NOT ${CLASH("?9")}` from the INSERT fails "two accounts on one device signing up at once".
- M3: restoring `if (mine) return { ok: true }` and checkIn's refusal while running fails "registered but missed check-in…"
  (`expected { ok: false } to deeply equal { ok: true }`).
- S2: dropping the reports line fails "a prize goes to a person when the deep check couldn't read some games…"
  (`expected { status: 'paid' } … 'person'`).

For M1, M2 and M4, the first review's probes show the old code's failures, and the new tests check exactly those cases (M1's in
production's order).

---

## Each Must and Should

| | Fixed? | Notes |
| --- | --- | --- |
| M1 | Yes | Probe Q1 (below): every payment is its own op, two Pays at once pay once, every wallet equals its row's `paid_coins`, and `ledgerMismatches` is empty for all 12 players across two disqualifications. Q2: a moved-up 1st who already owns a chest gets coins only, and the event reaches `done`. |
| M2 | Yes | `paidPlaces(checkedIn, table)` in finish and strike, no 0-coin prize, and a per-row catch. |
| M3 | Yes | `lateCheckIn` is guarded inside the UPDATE (`status = 'running' AND round < lateJoinThrough`). The page shows Join now to a registered player who isn't checked in. |
| M4 | Yes | No rematch in any probe event (below). It costs 2 to 3 ms at 511 and 512 players, and under 200 ms at 8 to 16 even with dropouts. |
| M5 | Yes | `held` and `ineligible` are gone, and `personWhy` still holds those prizes. |
| S1 | Yes | `{ unread }` sends the prize to a person. |
| S2 | Yes | Report codes match: `reports.match` is the 5-character game code, which is what `event_games.code` holds. See N3. |
| S3 | Yes | The `NOT EXISTS` is in the INSERT's SELECT, so the ON CONFLICT re-sign-up path is guarded too. |
| S4 | Yes | The Handbook has `#weekly-cup-rules`, and the page links to it. |
| S5 | Yes | Join now always shows (greyed with its line), and Unregister asks first. |
| S6 | Deferred, stated | Stated in `events.md`, `fairplay.md` and the build note. The paid list with Disqualify is built. |

### The money paths, checked

- **Op ids never repeat.** The first payment is `event:<e>:<acct>`. A difference is `…:to<coins>`, and `coins` only grows past
  `paid_coins` (`MAX(excluded.coins, paid_coins)`), so each target is new. A chest-only payment is `…:chest`, which can happen at most
  once per account. Q1's ledger, after two disqualifications:
  `event:E:acct 2500 | :to5000 2500 | event:E:acct 12000 | :to24000 12000 + chest | … | event:E:acct 5000 | :to12000 7000 | :to6000 1000`.
- **Never paid twice.** Both the op's `when` and the `paid` UPDATE require `status IN ('held','person') AND coins = p.coins AND
  paid_coins = p.paid_coins`. A strike that lands between the read and the op changes `coins`, so the op doesn't apply and the next run
  pays the new amount. In Q1, two Pays at once gave `[true, false]`.
- **The chest is once per account.** A strike keeps `chest` with `MAX` on a paid row, re-holds a row only while the account has no chest,
  and the op's `NOT EXISTS (event_chests)` guard is unchanged. Tied 1sts each get one, as designed.
- **The hold.** A moved-up row goes back to `held`, or stays `person` if it was there. A new 1st always waits for a person (`personWhy`
  place 1): Q1 and Q2 show `person`.
- **A strike also moves players down.** The struck player's games become forfeit wins, so the standings reshuffle; they don't only move
  up. In Q1, P9 went from 4th to 5th and P3 from 3rd to 3rd tied. A paid row keeps its coins. An unpaid row follows its new place
  (Q3: two reported 3rds became 5th, and their 6,000 became 2,500). This is the decision note's "moved down keeps what they were paid".
  The Handbook's "the places move up" is a simplification but fine.

### Pairing, probed (`core-zz-delta-swiss-probe.test.ts`)

The probe pairs rounds the way the server does: rounds come from `roundsFor` on the starting field, and `roundsLeft` is passed. 200
events per size. "Ended" means the event stopped early with no pairing left. "Colorbreak" means three of one color in a row, or a color
gap over 2.

| Dropouts per player per round | Late joiners | Rematches | Ended early | Colorbreak |
| --- | --- | --- | --- | --- |
| 2% | 0 | **0 at every size** (8 to 64, 511, 512) | 8: 54, 9: 26, 10: 12, 11: 2, 12 and up: 0 | 8: 5, 9: 2, 10: 2, 12: 1, others 0 |
| 3% | 3 | 0 | 8: 13, 9: 10, 10: 6, 13 to 24: 0 | at most 3 per size |
| 12% (stress) | 4 | 0 | only with 2 to 6 players left | at most 11 per size |

- With nobody leaving, no event ever ends early and no color rule breaks, matching the PR's claim.
- At 2% dropout, the 8-player early ends happened with these many players left: 6 (67), 5 (18), 8 (5), 4 (2), 7 (2). That matches the
  decision note's "about a quarter of 8-player events".
- Above 16 players, where there's no look-ahead, the old rematch fallback is gone. Even so, no event of 17 to 64 ended early unless 6
  or fewer were left.
- Adversarial timing: odd fields of 9 to 16 where the color rules can't be kept, with 1, 2 and 4 rounds left, took 1 to 6 ms a round.

---

## Nits

### N1. A strike voids a row that was already partly paid

`packages/server/src/events.ts:637`: `payouts.filter((p) => p.status !== "paid" && !keep.has(p.user_id))` → `status = 'void'`.

A row can be `held` with `paid_coins > 0`: a player was paid, then moved up by a disqualification, and is waiting for the difference. If
a second disqualification reshuffles them out of the paid places before the difference is paid, the row turns `void`, even though
`paid_coins` coins went out. Their money is right (they keep what was paid). But their prize reads "void" in the data download, and
it drops off the admin's paid list, so it can no longer be disqualified from the page.

Probe Q4 (staged): `{"place":7,"coins":2500,"paid_coins":1250,"status":"void"}`, with the player 13th in the standings.

Fix (one line): `SET status = CASE WHEN paid_coins > 0 THEN 'paid' ELSE 'void' END, coins = CASE WHEN paid_coins > 0 THEN paid_coins
ELSE coins END`. It only happens after two disqualifications in one event.

### N2. A pause can end a small event for good

`event-do.ts:141` (`!plan.pairs.length` finishes the event), with `pairable` leaving out paused players.

The look-ahead plans for everyone. But a player who misses a first move is paused for a round, and if no pairing is left without them,
the event finishes on the spot, even if they tap I'm back a minute later. In the probe, permanent dropouts end 27% of 8-player events
early at 2% a round. Pauses are more common than withdrawals, though some of them would still pair. It's the decision note's call, but
it isn't written there that a pause can trigger it.

Fix: when no pairing is left and someone is paused (not withdrawn), wait a round before ending, or say in the note that a pause counts.

### N3. Anyone can send every prize to a person

`events.ts:484-491`. Any stored report on a winner's event game holds the prize. Guests' reports are stored, and anyone watching an event
game has its code. One account reporting the top 8 each week sends all 8 to a person and puts the official rules' "within 72 hours
once checked" on a person's clock. No money moves wrongly.

Fix: count only reports from signed-in accounts (or the winner's own opponents), as review counts do.

### N4. A transient error sends a prize to a person instead of retrying

`events.ts:532-537`. The per-row catch was added for M2's bad rows. It also catches a one-off D1 or deep-check error, which used to
fail the cron and retry in 15 minutes. Those rows now wait for a person with "The payout failed: …". It's safe, but it adds work.

Fix: count retries in the row and send it to a person after a few, or leave it as is.

### N5. A late check-in during a round's pairing sits out that round with no line

`event-do.ts:141-170`. `pairNext` reads the entries, opens a game object for each board (network calls), and only then claims the round.
A Join now in that gap (`round` is still 2, so `round < 3` passes) checks the player in, but round 3 was planned without them. They
score 0 for round 3, and the page shows them a wait line for round 4.

This was already true of a fresh late sign-up. M3 makes it reachable for registered players too. It costs a round, not money.

Fix: let `startRound`'s claim also check `NOT EXISTS (a checked-in entry newer than the read)`, or have the page say "You'll play from
round N+1".

### N6. The admin's paid list offers Disqualify for players already struck

`events-api.ts:247`. A struck player's own paid row stays `paid` (S6), so it stays in the list with Disqualify. Pressing it again
re-runs the strike, which changes nothing.

Fix: add `AND NOT EXISTS (SELECT 1 FROM event_entries … struck = 1)` to the list's query, or show "Struck" on those rows.

---

## Also checked

- **Commits.** No `Co-Authored-By` trailer in the six fix commits.
- **Schema.** `paid_coins` is in the PR's own new `CREATE TABLE`. No table was deployed before it, since main hasn't had the table.
- **N8 fix.** Your own entry is read fresh on the page, and the kept copy is filtered by `user_id`.
- **N2 (first review) fix.** The `again` flag sets an alarm 100 ms out after the running step.
- **Changed checks.** The PR body's list matches the diff, and none of them guards a rule in `docs/rules/eric.md`.
