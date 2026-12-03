# Review of PR #1202's review fixes (3415612d..b8c895ac)

Branch `claude/events-audit-fixes`, the delta from `3415612d` to `b8c895ac` (2 commits), Dec 3, 2026. Full lane, independent review,
read-only on the PR. I read the PR body's review-fixes section, the earlier review (`review.md` on `review/events-audit-fixes`), the
decision note's section 9, `docs/areas/events.md` and the whole delta. I traced every path that pays or gives a prize (`signOff`,
`payPrize`, `rework`, `undoDisqualify`, `finishEvent`, the ledger's `applyOp`), ran the PR's tests (events, events-do, alerts,
account-data, duel-room, core, app events and Handbook: 669 passed in 43 files), and wrote 8 probes in
`probes/events-delta-probes.test.ts`.

To run the probes, copy the file to `packages/server/test/` and run `npx vitest run packages/server/test/events-delta-probes.test.ts` from
the repo root. On `b8c895ac`, the 4 "sound" probes pass and F1 to F4 fail. Each F probe asserts the behavior the fix should give.

## Verdict: SHIP

Every finding from the earlier review is fixed at its cause:

- **M1 (a struck player paid):** "not struck" is now part of the payment's own `when` (`events.ts:694`, inside the ledger op's INSERT),
  part of rework's upsert (the INSERT's SELECT and the `DO UPDATE`), and part of a cleared player's owed prize. A strike that lands at any
  moment beats the payment.
- **M1b (two reworks):** every statement in rework's batch needs the version it read, and the batch bumps it last, so a stale batch writes
  nothing and reads again. Each strike is followed by its own rework, which reads after that strike, so the last rework to commit has
  seen every strike. That holds even though the strike itself doesn't bump the version.
- **S1 (pay what was seen):** the card's prizes travel in a hidden field. `signOff` refuses on any difference, and each payment's
  statement requires the card's coins and chest. A bare post is refused.
- **S2, N1 to N7:** each is fixed as described.

I found no blocker and no major issue. The four minor findings below cause no money harm: no struck player is paid, nobody is paid twice,
and nobody is paid something other than what the card showed. Each can be fixed in this PR or as a follow-up before the first sign-off,
which comes after Saturday's Cup.

What I checked and found sound (the "sound" probes, plus reading):

- **Paid once.** A payment is one batch: the ledger op `event:<event>:<account>` (with `ON CONFLICT DO NOTHING`) and the row's move to
  `paid` commit together. A sign-off sent twice, two at once (probe 2), or one that dies halfway (probe 1: the Worker gone after the 3rd
  of 4 payments) pays each prize once. After it dies, the stale card is refused, and a fresh card lists only what's left.
- **A cleared player is paid once.** If they're struck again, cleared again and signed off twice at once, there is still one ledger op
  (probe 2). An undo after payment puts back `paid` and never adds a second owed prize.
- **The card.** In a reopened event, the confirm and the hidden field count only the prizes still to pay (probe 3).
- **Done.** The event moves to `done` only when nothing is left to pay, and `signed_off_at` is kept (`COALESCE`).
- **The migration.** Three nullable columns are added through `EVENT_COLUMNS`, with no defaults and no rebuild: `round_starts_at`,
  `signed_off_at` and `version`. The two `then` updates run once, in the same transaction as the column (`schemaRun` keeps a column and
  its fill together, even on the "duplicate column" path). No event is `done` yet and no row is `person` before the first Cup, so both
  touch 0 rows on live today. `version IS ?` treats the existing NULLs correctly. This is safe on the live database, and no pre-deploy
  check of `event_payouts.status = 'person'` is needed: the migration maps any such rows.
- **The ranked lock (S2).** The window is check-in to 15 minutes after the start for a `scheduled` event. A ticket ask now re-checks it and
  drops the ticket the way a lockout does. The app turns any non-OK answer to a ticket ask into "refused" with the line
  (`duel.ts:966`), so a mid-search 409 shows `WEEKLY_CUP_TEXT.inCup` and stops the search.
- **N6.** `NO_ANSWER` writes `0-0`, `forfeit = 1`, pauses nobody, and isn't a played game. It's counted on its own on the card.

## Findings

### Blocker

None.

### Major

None.

### Minor

**F1. A disqualification that lands while the event finishes leaves the struck player with a prize, a place and a line on the public
page until the first sign-off tap.**
`events.ts:521-544` (`finishEvent`) and `events.ts:810` (rework returns early while the event is `running`).

- *Scenario:* the clock's `finishEvent` reads the entries and games. A person's Disqualify, or fair play's ban (`setCase` →
  `disqualifyBanned`), strikes 1st. `disqualify`'s rework sees `running` and does nothing. Then `finishEvent`'s batch writes 1st's place
  and a `held` prize, because its `INSERT OR IGNORE` has no struck condition.
- *Probe F1:* the struck player has a `held` 24,000 prize, `place = 1`, is listed in the event page's prizes (`pagePublic` filters only
  `void`) and is on the sign-off card. The 3rd player isn't moved up.
- *Limit (probe "F1's limit"):* the first sign-off tap finds the struck player's row, reworks the places and refuses. The person looks
  again, and the payouts end the same as a disqualification after the finish, so nobody is mispaid.
- *Why it matters:* `events.md:72` and `:198` say "every statement that pays or gives a prize refuses one", and this one doesn't. A
  disqualified player is listed as a winner, which is the audit's issue 5. The window is the few milliseconds of one finish, so it's rare.
- *Fix:* make the strike and its undo bump `events.version` (in the same statement, or a batch with it). Then guard `finishEvent`'s status
  update on the version it read, as rework does. If a strike or undo lands in between, nothing is written (the other statements already
  hang on `moved`), and the clock finishes again on its next step. This also makes section 9's sentence ("every write the places are
  worked out from bumps it") true. As a backstop, have `signOff`'s struck check also match `e.struck = 1 AND e.place IS NOT NULL`.

**F2. A player cleared long after the end loses the whole hold if their first check throws once.**
`events.ts:579` and `events.ts:590`.

- *Scenario:* N2's cleared player has a fresh row with `asked_at` NULL. The cron's first `deep()` call throws (a D1 hiccup). `asked_at`
  is written only after a successful call, so the catch measures the hold from `ended_at`, which is 5 days ago. The prize is marked
  `checked` at once with "The checks failed: Error: D1 hiccup".
- *Probe F2:* expected `held`; got `checked` with that note.
- *Impact:* nobody is paid without a person, and the note is on the card. But the N2 promise ("the whole hold, counted from the first ask")
  doesn't hold, and the card has no way to run the checks again (only Disqualify and then Undo).
- *Fix:* write `asked_at = COALESCE(asked_at, now)` before calling `deep()`, keeping `asked` from the row read. In the catch, use
  `(p.asked_at ?? now) + hold`. A broken check then still ends 72 hours after its first try, so it can't hold the event forever, and the
  decision note's reason stays true.

**F3. rework counts its own applied batch as a miss whenever any write follows it, so a ban during a busy sign-off can throw.**
`events.ts:887-889`, with each payment's bump at `events.ts:719`.

- *Scenario:* the check after the batch is `version === token`. If a payment from a sign-off running at the same time lands after
  rework's batch but before that read, rework retries, even though its batch applied. A sign-off pays one prize every few D1 round trips,
  and one rework try is about three. A ban or Disqualify while a person signs off 8 prizes can see 5 "misses" and throw "the places kept
  changing".
- *Probe F3:* every one of 5 batches applied, and it threw anyway.
- *Consequences:*
  - The strike stands, and the struck player isn't paid (the payment's guard).
  - The admin's Disqualify answers with a server error.
  - `disqualifyBanned` (`events.ts:790`) stops at the first throw. A banned player in two open events, last week's `checking` and this
    week's `running`, isn't struck from the second. This is rare.
- *Fix:* prove the batch applied with a marker it alone writes. For example, add a last statement `INSERT INTO event_log (…, action
  'rework', detail token) SELECT … WHERE EXISTS (… version = token)` and check for that line, or check D1's per-statement `changes` if
  `Sql.batch` returns them. Also make `disqualifyBanned` go on to the next event when one throws.
- *Also worth a look:* `payPrize`'s bump may not be needed. A stale non-signed-off rework can't change a paid row: the void needs `held`
  or `checked`, and the upsert needs `paid_at IS NULL`. Dropping the bump would remove most of the contention.

**F4. A reopened event's sign-off card calls each paid prize "checked".**
`events-api.ts:312`.

- *Scenario:* after a cleared player reopens the event, the card's table lists the 4 paid prizes with "checked" in the Checks column,
  the same as the one prize the tap will pay. The confirm and the hidden field are right (probe 3), but the table doesn't show which row
  is being paid, and the pill's "N prizes, X coins" counts the paid ones.
- *Probe F4:* the paid rows' cells read "checked".
- *Fix:* show "paid <date>" for `status = 'paid'`, and count only the rows to pay in the pill, or say "1 to pay".

### Nits

- **N-a. One transient error pages.** `event-do.ts:198` turns any `eventEnd` error into `null`, and one `null` writes `BOARD_STUCK`, which
  the alerts page at once. A single Durable Object blip on one board pages the on-call, even though the next ask answers. Writing the line
  only on the second miss in a row, or from 40 minutes after the start, would avoid this. `events.md` says the same thing as the code
  today.
- **N-b. The undo's owed prize isn't guarded on what it read.** `undoDisqualify`'s owed prize (`events.ts:758-777`) is worked out from a
  read and written without the version guard. A strike of someone above the cleared player between that read and the INSERT leaves them
  owed the old place's coins. This is harmless, but `events.md:199` ("anything worked out from a read and written later is guarded on what
  it read") overstates it. Guard the INSERT on the version read, or soften the line.
- **N-c. A ban reaches a signed-off event that was reopened.** `disqualifyBanned` (`events.ts:787`) selects `status IN ('running',
  'checking')`, so it disqualifies from a signed-off event once that event is reopened for a cleared player. The PR's N1 test does exactly
  this, and the banned player's paid prize goes void. `events.md:77` and the function's comment say a ban reaches "an event running or not
  yet signed off". Add `AND v.signed_off_at IS NULL`, or change the docs to match.

## Docs against the code

The decision note's section 9 and `events.md` match the code, apart from three places:

- `events.md:72` and `:198`, "every statement that pays or gives a prize": `finishEvent`'s INSERT is the exception (F1).
- `events.md:199`, "guarded on what it read": the undo's owed prize is the exception (N-b).
- `events.md:77`, which events a ban reaches: a reopened event is the exception (N-c).

The PR body's checks-changed list matches the diff to the tests.

## Note for the director (not a finding)

`main` already runs the Weekly Cup with the old payouts, where the cron pays places 2 to 8 by itself unless a person must look. If this PR isn't live before
Saturday's event ends and its checks finish, the first Cup is paid the old way. The new code would still take over cleanly: the migration
moves `person` rows to `checked`, and paid rows stay paid.
