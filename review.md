# Review: the Weekly Cup (#1187)

Independent review, read-only, at the PR's head `d1cb9ec5` (branch `claude/weekly-tournament`). Brief:
`notes/briefs/review-weekly-cup.md`. Probes are in `probes/` on this branch; copy each into the package's `test/` folder (core's
into `packages/core/test/`, the server's into `packages/server/test/`) on the PR's branch and run it with `npx vitest run <file>`
from the repo root.

**Verdict: not ready. 5 Musts** (3 about money, 1 about pairing, 1 about fair play), 6 Shoulds, 8 Nits. The core is sound: one ledger op per
prize, the chest's one-per-account key, guarded round claims and results, and an additive schema. The Musts are cases the tests don't play:
a disqualification after the automatic payouts, an admin's short prize table, a registered player who missed check-in, the minimum field
of 8, and the line a held player reads.

Baseline: the PR's own new and changed unit tests (core `weekly-cup`, server `events` and `events-do`, chess `duel-rules`, server
`duel-room`, app `events`) pass locally, 106 of 106. I didn't run the e2e.

---

## Musts

### M1. Disqualifying 1st after the others were paid: nobody gets 1st's 24,000 coins or the chest

`packages/server/src/events.ts:556-583` (`strike`; the filter `prizes.filter((p) => !paid.has(p.id))` at :568) with
`advancePayouts` (:475-503) and `personWhy` (:453).

The usual order makes this the likely case. `advancePayouts` pays 2nd to 8th automatically once their checks read clean, and 1st
always waits for a person. So by the time a person looks at 1st and presses Disqualify, everyone else is already paid. `strike` then
works out the new places but skips every player already paid. The new 1st keeps 2nd's 12,000, nobody is owed 1st's 24,000 or the
chest, the paid players who moved up keep their lower prizes, and only the player newly in the paid places gets anything. Their
payout rows also keep the old places, so the standings say "1st" while the prize table says "2nd", and Past winners lists no 1st at all.
The Handbook promises "A player found cheating is disqualified and the places move up."

Probe P1 (`probes/server-zz-review-probe.test.ts`, 32 players, 5 rounds, the higher seed always wins):
```
advance: { paid: 7, person: 1 }
before DQ 1:1:24000:1:person 2:2:12000:0:paid 3:3:5000:0:paid 5:3:5000:0:paid 4:5:2500:0:paid ...
after DQ  1:1:24000:1:void   2:2:12000:0:paid 3:3:5000:0:paid 5:3:5000:0:paid 9:4:4000:0:paid ...
new 1st in standings: P2 coins 12000
chests granted: 0
a live 1st-place payout row: NONE
```
(Format: seed : payout place : coins : chest : status.)

Fix: when a strike moves a paid player up, pay the difference as a second ledger op (for example `event:<id>:<account>:up<place>`) and
update their row's place and coins. Give the chest to the new 1st through its own op, under the same one-per-account guard as now. Add
a test in the order production runs: `advancePayouts` first, then Disqualify 1st.

### M2. An admin's short prize table stops every payout

`packages/core/src/weekly-cup.ts:348-350` (`paidPlaces` reads the settings' table length, never the event's), `:369-370`
(`prizesFor` writes a prize row even when its coins come to 0), `packages/server/src/events.ts:424-425`, `:529` (`leg.coins` of 0),
and `ledger.ts:408` (an op with a 0 leg throws).

Admin's "Set prizes" (for example `50000` alone, for a special week) with 16 checked in gives 4 paid places, three of them 0 coins.
The first 0-coin row throws inside `advancePayouts`. Nothing catches it per row, so the Weekly Cup's part of the cron fails at that
row on every run. The event stays `checking` for good. Every event after it in the loop is never paid either. The admin's Pay for that
row throws too.

Probe P3:
```
payout rows: [{"place":1,"coins":50000,"status":"held"},{"place":2,"coins":0,"status":"held"},{"place":3,"coins":0,...},{"place":4,"coins":0,...}]
advancePayouts: Error: ledger: op event:wc-2026-12-05:… needs legs of whole, non-zero amounts
```
Fix: `paidPlaces(checkedIn, { ...WEEKLY_CUP, prizes: table })` in `finishEvent` and `strike` (this also lets a longer admin table pay
more than 8). `prizesFor` should skip places with no coins. `advancePayouts` should catch each row's error, log it and go on, so one
bad row can't hold up the rest.

### M3. A registered player who missed check-in is never paired, and the page tells them to wait

`packages/server/src/events.ts:231` (`register` returns ok for an existing entry before doing anything), `:265` (`checkIn` refuses
once the event has started), `:317` (`pairable` needs `checked_in_at`), `packages/app/src/events/EventsUI.tsx:903-909`.

The rules on the page say: "Check in during the 15 minutes before it starts, or you won't be paired in round 1. You can still join
until round 3 begins." A new sign-up during rounds 1 and 2 is checked in at once. A player who registered earlier and missed check-in
can't join at all. Register answers ok and changes nothing, and Check in answers "Check-in isn't open." Their page shows "Waiting for
round 2", then "Waiting for round 3", and so on until the end. They are never paired.

Probe P2:
```
register: { ok: true } checkIn: { ok: false, message: "Check-in isn't open." } checked_in_at: null
fresh late joiner checked in: true
```
Fix: while the event runs and `round < lateJoinThrough`, `register` (or `checkIn`) should set `checked_in_at` on an existing entry
that has none. Write that guard into the UPDATE itself, as the INSERT's guard is. The page should show such a player **Join now**,
greyed with "Sign-up for this event has closed." once late join ends, in place of "Waiting for round N".

### M4. 8 players, 7 rounds: rematches in about 1 event in 8, and broken color rules

`packages/core/src/weekly-cup.ts:180-225` (`solve` pairs one round at a time with no look-ahead. When it gets stuck it relaxes colors,
then rematches.)

8 checked in is the minimum, and with a small player base it's probably a common turnout. 7 rounds for 8 players is a full round robin.
Pairing round by round can leave rounds 6 and 7 with no pairing that avoids a rematch. Probe (`probes/core-zz-review-swiss-probe.test.ts`,
`CHURN=0`, 200 random events per size, nobody drops out, results 45% White, 10% draws, 45% Black):

| Field | Events with a rematch | Events with 3 of one color in a row, or a color gap over 2 |
| --- | --- | --- |
| 8 | 26 of 200 (13%), always from round 6 | 31 of 200 (15.5%) |
| 10 | 0 | 4 of 200 (2%) |
| 9, 11 to 65, 511, 512 | 0 | 0 |

The page and the Handbook promise "never the same person twice". The core test "8 players over 7 rounds: still no rematch" passes only
for its one result pattern. Speed is fine: the slowest round took 5 ms at 511 and 512 players.

Fix: when the number checked in is at most rounds + 1, play a round robin from a Berger table. Everyone meets everyone once, colors
balance, and the standings and tiebreaks code doesn't change. For bigger small fields (9 to about 16), add a completion check: before
accepting a round's pairs, check that the players still pairable can still be paired for the rounds left without a rematch (a perfect
matching on the not-yet-met graph; cheap at these sizes). Then add a core test that runs many random 8- and 10-player events.

### M5. "You can't enter this event right now." tells a pooled player they're flagged

`packages/core/src/weekly-cup.ts:392`, `packages/server/src/events.ts:172-178`, `WEEKLY_CUP_TEXT.ineligible`.

Only held accounts get this line: review, pool, banned, or linked to a pooled account. Every other refusal names its reason (country,
account age, games, device, full, closed). The pop-up opens by itself once a week for every signed-in account, and its Sign up opens
the page that shows the line. So every pooled player in the US or Canada with 10 ranked games is told, weekly, that something is held
against them. The design says "No tell for a pooled player, as fair play requires". `docs/areas/fairplay.md` treats even a queue wait
as a tell (the delta review's D3) and avoids it.

Fix (a director's call, recorded in a decision note): let watch, review, pool and linked accounts register and play like anyone. Their
prizes already go to a person (`personWhy`). A banned account can't sign in at all (eric.md, "A ban means you can't sign in"), so it
never reaches the page. The cost is that honest players can meet a suspected player in a free, unrated event. If that cost is too high,
the other way is a refusal line that many ordinary accounts also get. As it stands, the line names the hold.

---

## Shoulds

### S1. A deep check that gives up counts as read, and the prize pays without it

`packages/server/src/fairplay-duel.ts:1454` (`if (s.dm || (s.f ?? 0) >= FAIRPLAY.duel.deep.failTries) continue;`). After
`failTries` failed reads, the side counts as read and 2nd to 8th are paid on the devices' numbers alone. `events.md` and `fairplay.md`
say "No prize is paid before the deep check (tier 0) reads each winner's games". Fix: return a third state, so `advancePayouts` sends
the prize to a person with why "The deep check couldn't read N of their games."

### S2. A report during the event doesn't send the prize to a person

The design: "a prize winner at watch or above, linked, or reported during the event, goes to a person". `personWhy`
(`events.ts:452-460`) reads only `fairplay_cases`. A report that hasn't raised a case yet doesn't stop an automatic payout. Fix: also
check `reports` against the winner for the event's games (`r.match = substr(game id, 1, 5)`, as `residentsDeepList` does).

### S3. Two accounts on one device can both sign up if they do it at once

`events.ts:217` reads `deviceClash` before the INSERT at `:237`, so two sign-ups sent together both pass. The cap of 512 is checked
inside the INSERT; the device rule isn't. Fix: move the clash into the INSERT's WHERE as a `NOT EXISTS` over `event_entries` and
`fairplay_devices`.

### S4. The official rules fall short of the legal call

`docs/decisions/2026-12-03-weekly-cup-legal.md:21` asks for an official rules entry "linked from the event's page" that says who
runs it (the LLC), how winners are decided (points, then the tiebreaks), payment "within 72 hours of the end once checked", that we
may cancel or move an event with notice, and that names and results are public. The Handbook's section
(`packages/app/src/handbook/content.ts:258`) has no LLC, no tiebreak order and no 72 hours (it says "usually within a day"). It doesn't
say the standings are public; the privacy page does. The event's page has no link to it. Fix: add a "Weekly Cup rules" entry with those
points and link it from the page's How it works.

### S5. Two buttons on the event's page break "nothing hidden, nothing shifts" or drop a player on one tap

- While the event runs, a player who can't join sees only the line. The Join now button isn't there (`EventsUI.tsx:928-930`). Before
  the start, Register shows greyed with the line (`:992-1000`). Fix: Join now greyed with the line, the same way.
- "✓ You're in · Unregister" (`:970-981`) unregisters on one tap with no confirm. A player tapping their own "You're in" status loses
  their place and their check-in. Withdraw asks first (`:917-920`). Fix: ask first here too ("Unregister from the Weekly Cup?").

### S6. A ban after the payout isn't built, and the notes don't say so

The design: "A ban found after the payout takes back what's left of that player's prize through the ledger". Nothing does this. The
admin page lists only held and person prizes, so a paid player can't be disqualified from it either. Fix: build it, or add it to the
build note's "Not yet" (`docs/decisions/2026-12-03-weekly-cup-build.md`) and `events.md`.

---

## Nits

- **N1.** `event-schema.ts:29` says the name and seed are taken "again as it starts". Nothing refreshes the seed at the start
  (`event-do.ts:102`), so round 1 pairs on ratings from sign-up, up to a week old. Refresh it there, or fix the comment.
- **N2.** `EventRoom.step`'s `stepping` guard drops a result's alarm (`event-do.ts:49` sets 100 ms; `:58` returns while a step runs).
  The running step then sets its own alarm 60 s out (`:113`), so a round can pair up to about a minute later than "1 minute after the
  last game".
- **N3.** With an odd field, `pairRound` tries every player as the bye, those who had one last, before relaxing colors or rematches
  (`weekly-cup.ts:211`). So a second bye can win over a color break. It only happens below 8 live players after dropouts: 2 in 30
  events at 8 or 9 players with 2-3% dropping out each round.
- **N4.** The page's rules say "7 rounds" (`EventsUI.tsx:661`, `c.rounds`). From 129 players there are 8 or 9. Use the event's
  `rounds` once it has started.
- **N5.** A player who deletes their account mid-event stays pairable as "Deleted player" (`account-data.ts` erase keeps
  `checked_in_at`), so their next opponent waits for a forfeit. Set `withdrawn_at` in the erase while the event runs.
- **N6.** `packages/app/src/components/LiveWindow.tsx` (the Cup's board in the live window) doesn't map to `e2e/events.spec.ts` in
  `e2e/areas.json`. `event-schema.ts` runs the whole suite (`*-schema.ts`), which is right for this lane.
- **N7.** Admin's End early and Cancel write to `event_log` even when the guarded UPDATE changed nothing, for example when the event
  finished first (`events-api.ts:195-198`, `:224-227`). Log only when a row changed.
- **N8.** `/api/events/:id` keeps the page's public part per Worker instance (`events-api.ts:45-46`, 20 s before the start). After
  signing up, a read served by another instance can show Register again for up to 20 s.

---

## Checked and sound

- **Paid once.** Each prize is one ledger op (`event:<event>:<account>`, ON CONFLICT DO NOTHING) with the row's `paid` in the same
  batch, applied only while the row is held or with a person. A retry, two crons at once, an admin's Pay during the cron, or a restart
  mid-payout all pay once. One D1 batch is one transaction.
- **The chest.** `event_chests` is keyed by account and the op carries a NOT EXISTS guard, so a second win gets coins only. Opening is
  one op per account (`event-chest:<account>`), guarded by `opened_at IS NULL`. The roll comes from the server's randomness, evenly over
  the rides not owned, and the ride is never tradeable. The ledger's balances count an unopened chest. Erase closes it. A merge only
  ever comes from a guest, who can't hold one.
- **Never to a banned or held player.** A prize other than 1st goes to a person for watch, review, pool, banned or linked; 1st always
  does. A deleted account's prize is voided.
- **Finish and rounds once.** `finishEvent` is guarded by `status = 'running'`. A round is claimed by its `round_at`. A result is written
  only while the row has none and only from the game the row names. Games orphaned by a lost claim or a failed step end by forfeit and
  their reports are ignored. Durable Objects run one instance per id, and payouts run in the cron, not the object.
- **Stored data.** Migration `v8` only adds `EventRoom`. D1 gets `CREATE … IF NOT EXISTS` tables and indexes and one nullable `ALTER
  TABLE ranked_1v1_games ADD COLUMN event TEXT`, so no old row is rewritten and the schema fingerprint triggers one run. Rank readers
  (`rankedSummary`, Rank Protection's `listOwed`, the pool's `closePool`) skip `event IS NOT NULL` and keep their indexes. Export and
  erase cover the four tables (event games also show in the 1 v 1 download and in `recentColors`, which is fine), with "Deleted player" under one random id that keeps the standings whole. The privacy page says what is
  kept and that the standings are public.
- **The clock and the first move.** White has the 2.5 s versus, the 1.5 s overlay and 30 s. The app asks every 4 s for a registered
  player from 2 minutes before the start and while the event runs, at once when the tab comes back, and pulls them in unless they're in
  another match. No abort, and a resign before the first moves is a loss. Draw offers start at each side's 30th move.
- **Region and the cap.** The country check sits in the sign-up rules (a test server counts as the US). The 512 cap is inside the
  INSERT. Paid places count everyone who checked in, late joiners included.

## Changed checks

The PR's list matches its diff (home-layout, home-ranked :257 and :447, boss-select :818, account-data, handbook, payments-admin; the
home guard at home-ranked :375 unchanged). None guards a rule in `docs/rules/eric.md`.
