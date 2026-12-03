# Review of PR #1202: the Weekly Cup audit's fixes (look, then pay)

Branch `claude/events-audit-fixes` at `3415612d` (7 commits on `0a076cac`), Dec 3, 2026. Full lane, independent review, read-only on the
PR. I read the audit (`review/fable-events:review.md`), the director's brief, the PR body, the decision note, `docs/areas/events.md`,
`fairplay.md`, `ops.md` and the whole diff. Then I ran the PR's own tests (server events, events-do, alerts, duel-room; core weekly-cup;
app events and Handbook: 148 passing) and wrote the probes in `probes/`.

**Verdict: FIX FIRST.** The main design holds up. The cron pays nothing, `payPrize` is called only from `signOff`, two sign-offs at once
pay each place once (one ledger op per account and event), the floor works, the top-up code is gone, pairing is bounded, round starts
are kept in D1 and in each game object, the migration only adds a column, and `GET /api/events` writes nothing. But a disqualified
player can still be paid when a disqualification and a sign-off, or two disqualifications, land at the same time (M1). And the sign-off
pays whatever is waiting when the button is pressed, which can include a player who wasn't on the card (S1). Both fixes are small and
sit in `payPrize`, `rework` and the sign-off form.

Probes: `probes/events-audit-probes.test.ts` (copy it to `packages/server/test/` and run `npx vitest run
packages/server/test/events-audit-probes.test.ts` from the repo root). On `3415612d`, M1a, M1b, S1, S2 and N1 fail, and the reference
test passes. `probes/pair-worst.ts` (`npx tsx probes/pair-worst.ts` from the root) times pairing's worst case.

## M: must fix before merging

**M1. A disqualified player can be paid.** `payPrize`'s guard (`events.ts:641-648`) checks only the payout row and the event's status,
not whether the entry is struck. `rework` (`events.ts:740-796`) writes from a read taken before its batch, so a second rework that lands
in between gets overwritten. Two concrete failures:

- **(a) A disqualification during a sign-off.** Admin A presses Disqualify on 1st (or fair play bans them: `setCase` →
  `disqualifyBanned`) while admin B's Sign off runs. A's `UPDATE event_entries SET struck = 1` lands, then B's `payPrize` for 1st
  passes its guard (the row is still `checked`) and pays 24,000 and the chest to the struck player before A's `rework` voids the row.
  Probe M1a: the struck 1st is paid 24,000. If A's `rework` read the payouts before B's payment and wrote after it, the row also stays
  `paid` and is listed as Paid on the event's page, which is the audit's probe 2 again.
- **(b) Two disqualifications at once.** A disqualifies 1st while fair play bans 2nd. B's whole disqualification lands between A's
  read and A's batch. A's stale batch re-opens 2nd's voided row (`ON CONFLICT … status = CASE WHEN event_payouts.status = 'void'
  THEN 'held'`, `events.ts:781-786`) and writes the places as if only 1st were struck. Probe M1b: the struck 2nd ends with a `held`
  share of 1st, and after the cron and a sign-off they're paid 18,000 and the chest. The real 1st gets 18,000 instead of 24,000.

Fix: make "never pay a struck player" part of the statements. Add `AND NOT EXISTS (SELECT 1 FROM event_entries WHERE event_id = ? AND
user_id = ? AND struck = 1)` to `still` in `payPrize`, and to `rework`'s prize upsert (as `INSERT … SELECT … WHERE NOT EXISTS (struck)`,
plus the same condition on the `DO UPDATE`). Stop a stale `rework` from writing: guard its batch on a version, such as `events.updated_at`
as read, bumped in the same batch, and run it again when the guard fails. Also have `signOff` refuse while any struck player has a row
that isn't void.

## S: should fix

**S1. The sign-off pays what is waiting at the click, not what the person saw.** The sign-off form (`events-api.ts:326`) sends no
fields, and `signOff` (`events.ts:603`) pays every `checked` row it reads at that moment. `payPrize`'s comment says it pays "still
`coins` (what the person saw)", but the coins it compares are the ones `signOff` itself just read. A natural flow breaks "look, then
pay": the person opens the card, follows a player's link to fair play's case page and bans them. `disqualifyBanned` reworks the prizes,
the next player down gets a `held` row, and the next cron marks it `checked` (the buffer to 12th was already read). The person comes back
to the stale tab and presses Sign off and pay all. A player they never saw on the card is paid, and others are paid different amounts
from the ones shown. Probe S1, using the real admin route and posting the form exactly as rendered, pays 2 players who weren't on the
card. Fix: put the card's prizes (`user:coins`, or a digest of them) in a hidden field, and have `signOff` refuse with "The prizes
changed since you opened the page. Look again." when the `checked` rows differ. The probe posts the form's hidden fields, so it passes
with this fix.

**S2. The ranked lock starts only when the event runs, and only on a search's first ask.** `inCupPlay` (`events.ts:328`) needs
`v.status = 'running'`. `duelRoute` checks it only when there's no ticket (`index.ts:650`), and the ticket path (`index.ts:620-636`)
never checks it again. A checked-in entrant who starts a ranked game during the 15 check-in minutes is still playing it when round 1's
clocks start about 2 minutes after 2:00 PM. The app rightly won't pull them out (`pullNow`), so they lose round 1 by the 30-second
first-move rule and are paused. A search begun before the start also keeps asking with its ticket after the start, unrefused, until the
app's pull cancels it. The check-in minutes are when players are most likely to queue a ranked game while they wait. Probe S2: a
checked-in entrant 5 minutes before the start isn't refused. Fix: count a checked-in entrant of a scheduled event as in the Cup (check-in
opens only 15 minutes before the start, so `checked_in_at IS NOT NULL` is enough), and re-check `inCupPlay` on ticket asks, dropping
the ticket the way a lockout does. The line `WEEKLY_CUP_TEXT.inCup` already fits.

## N: nits and small gaps

- **N1. An event reopened for a cleared player pays newcomers** (`undoDisqualify` sets it back to `checking`, `events.ts:701-716`).
  While it waits for that player's sign-off, `rework` uses the before-the-sign-off rules. A disqualification or ban of paid players in
  that window gives fresh prizes to whoever moves into the paid places, even though the rules say "once paid, they stay as they were
  paid". Probe N1: after two bans in that window, 1 or 2 players besides the cleared one are paid. It's rare (an undo after the sign-off
  plus a later disqualification), but the after-sign-off rule should not depend on whether a cleared player's prize is pending. A
  `signed_off_at` on the event, or using `rework`'s `done` branch for every row but the reopened one, would settle it.
- **N2. A player cleared more than 72 hours after the end gets no real checks.** `advancePayouts` measures `late` from the event's end
  (`events.ts:558`). The cleared player was never asked (struck players are skipped in the buffer), so the first cron marks their prize
  `checked` with "The checks didn't finish in 72 hours." The checks never had a chance. Measure the hold from the row's first ask
  (`asked_at`), or say "Cleared after the hold: the checks weren't waited for."
- **N3. Stale schema comments** in `event-schema.ts:67-68`: `paid_coins` "a player a disqualification moved up is owed the difference"
  and `status` "person". At `:49`, `forfeit` says "a first move that never came", but it now also covers a person's result and a removal.
- **N4. No migration for `person` rows.** Main's statuses included `person`, and this PR drops it. If any `event_payouts` row has
  `status = 'person'` at deploy, `signOff` ignores it and still marks the event `done`, so that prize is never paid. The first Cup is Dec
  5, so there are probably none. Check `SELECT COUNT(*) FROM event_payouts WHERE status = 'person'` is 0 before merging, or map
  `person` to `checked` with a one-line statement.
- **N5. Two rules lines on the event's page say less than the code** (`EventsUI.tsx:669-670`). "It ends early if everyone left has already
  played each other": the event ends whenever no pairing without a rematch is left. That can happen sooner, for example when one player
  has met everyone left in an even field, or when fewer than two are left to pair because the others are paused. The Handbook's line
  ("when no pairing without a rematch is left") is the accurate one. Also, "A prize needs at least one game played over the board" drops
  the Handbook's "and more than 0 points".
- **N6. A stuck board pauses two honest players, and nobody is told.** A game object that only errors becomes a double forfeit after 2
  hours (`event-do.ts:197-204`). `applyResult` then pauses both players, though neither missed a move. Nothing alerts while a board is
  stuck: the clock's step doesn't fail, it waits. So a whole round can hold for 2 hours unless someone opens `/admin/events`. Suggest
  writing an `event_log` line, which the alerts post, when a board still has no answer or only errors at `gameCheckMs`. Also don't pause
  players on this path.
- **N7. A Cup win on the profile without a prize.** `cupRecord` (`events.ts:1163`) counts `place = 1`. Since the floor, a 1st place
  can go unpaid: in probe 1's case of one turn-up with a forfeit win, that player shows a Weekly Cup win from an event that paid nothing.
  Count 1st places with a non-void prize row.

## What I checked and found sound

- **Paid once:** `payPrize` is unexported and called only from `signOff`. Each payment is one batch: the ledger op
  `event:<event>:<account>` and the row going to `paid` commit together, so a crash mid-sign-off leaves some rows `paid` and the rest
  `checked`, and a retry pays the rest. Two sign-offs at once: the op id's `ON CONFLICT DO NOTHING` plus the `ours` condition on the row
  update (the PR's test). The cleared-after-sign-off path makes a fresh op id once, and its insert never touches a row with `paid_at`.
- **Nothing before a sign-off:** `advancePayouts` only moves `held` to `checked`. The cron logs and pays nothing.
- **The floor:** `prizesNow` filters after `prizesFor`, so nobody moves up. Byes, forfeits, `0-0` and a person's results don't count as
  played. A game against a later-struck opponent does count as played, which is right.
- **The lock doesn't strand anyone:** a withdrawn, paused or struck player, a cancelled or ended event, and the end of your last round
  all free you. A stuck Cup game holds you at most until its 2-hour double forfeit, and the line says how to leave (withdraw). Reconnects
  to either game don't go through the check.
- **Pairing:** one budget per round, then a fallback that never pairs a rematch and never pairs anyone twice. With `pair-worst.ts`,
  the worst case (no pairing exists, and the unpairable player is ranked last, so the search runs to its budget) is 773 ms at 16 players
  with the look-ahead, 155 ms at 64, and 0 to 2 ms for every field where a pairing exists. The 511-player probe's slowest round here was
  under 320 ms.
- **Round starts:** computed once per pairing (`roundStartAt`) and kept in `events.round_starts_at` and each game object's
  `event.startsAt` (its persisted record). A retry after a lost claim makes new games with a new start, and the claim keeps them
  consistent. A cron miss only delays the pairing, never the 90 s or more until the start. Events and games from before the deploy fall
  back to `round_at` and an immediate start.
- **Migration:** one `ALTER TABLE events ADD COLUMN round_starts_at INTEGER` through `EVENT_COLUMNS`, with nulls handled. It's additive
  and safe on live rows.
- **`GET /api/events`:** no writes, and 4 reads at most for an entrant (the test's counting database). The 20-second idle cache delays
  the first pull of round 1 by at most 20 s, well inside the 90 s or more before the start.
- **Promises:** the Handbook and official rules match the code (minimum, early end, the floor, prizes only going up through `Set prizes`,
  payment after the checks and a person's review, after-payment disqualification, cancellation while running, the draw line), apart
  from N1's window and N5. The new player-facing lines follow `docs/rules/writing.md`.
