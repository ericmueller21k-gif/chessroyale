## Review fixes

The independent review (`review.md` on branch `review/weekly-cup`) found 5 Musts, 6 Shoulds and 8 Nits. All are fixed except S6's
take-back, which is a follow-up. The calls are in `docs/decisions/2026-12-03-weekly-cup-review-fixes.md`, and `docs/areas/events.md`
follows them. Each Must and Should has a test that fails without its fix. The unit tests for M1 to M5 and S1 to S3 were run against
the old code and fail there; S4's, S5's and S6's fail by what they check (no rules entry, no Join now or confirm, no paid list).

**Musts**
- **M1. Disqualifying 1st after the others were paid.** Each prize now keeps what's paid of it (`event_payouts.paid_coins`, new in this
  PR's own table). A player a disqualification moves up is held again for the difference and paid as its own ledger op
  (`event:<event>:<ledger id>:to<coins>`). The new 1st also gets the chest under the one-per-account guard and, being 1st, waits for a
  person. A player moved down keeps what they were paid. Test: `events.test.ts`, "1st disqualified after 2nd to 8th were paid (the
  usual order)…": 32 players, `advancePayouts` first, then Disqualify 1st. The new 1st ends with 24,000 and the chest, every prize
  matches its place, everyone is paid in full and the ledger agrees.
- **M2. An admin's short prize table.** The event's own table decides the paid places (`paidPlaces(checkedIn, table)`), so a longer
  table pays more places. `prizesFor` never writes a prize of 0. `advancePayouts` catches each row: a payout that fails goes to a person
  with the error, and the rest are paid. Tests: `events.test.ts`, "an admin's one-place prize table…" and "a prize that fails goes to a
  person…"; core's prizes test (a one-place table).
- **M3. A registered player who missed check-in.** Join now (a sign-up again) or Check in checks them in as a late joiner while late
  join is open, guarded in the UPDATE itself (`lateCheckIn`). The page shows them Join now, greyed with "Sign-up for this event has
  closed." once round 3 begins. Tests: `events.test.ts`, "registered but missed check-in…"; `e2e/events.spec.ts`, "Unregister asks
  first; registered but missed check-in…" (phone and desktop).
- **M4. 8 players, 7 rounds.** A field of up to 16 is paired a round at a time only if the rounds after it can still be paired with no
  rematch and colors kept (a look-ahead search). A pair level on their color wishes may take either color, so the plan can be played.
  A rematch never happens: with no pairing left (players gone), the event ends and keeps the rounds it played. `roundsFor` never gives
  more rounds than the field can play. With the review's probe and nobody leaving, 1,000 random events at each of 8, 9, 10, 11, 12 and
  16 players had no rematch and no color break (before: 13% and 15.5% at 8). The slowest round took 2 ms, and 511 and 512 players were
  unchanged. Tests: core, "%i players over 7 rounds, %i events of random results…" (8, 9, 10, 12) and "never a rematch…";
  `events-do.test.ts`, "never a rematch: two left who have met end the event…" and "8 checked in over 7 rounds…".
- **M5. The refusal that told a pooled player they're flagged.** Fair play never refuses an entry now. Watch, review, pool and linked
  accounts sign up and play like anyone, and their prizes go to a person, as before. `WEEKLY_CUP_TEXT.ineligible` is gone. The cost is
  that an honest player can meet a suspected one in a free, unrated event (the decision note). Tests: `events.test.ts`, "refused, each
  with its line… held by fair play, never"; core's eligibility test.

**Shoulds**
- **S1.** `eventDeepCheck` answers `{ unread: n }` for games it gave up on, and the prize goes to a person ("The deep check couldn't read
  N of their games."). Tests: `fairplay-duel-detection.test.ts`, "the Weekly Cup's prize hold: a side the deep check gave up on counts as
  unread…"; `events.test.ts`, "a prize goes to a person when the deep check couldn't read some games…".
- **S2.** Any report on one of the winner's event games (its code), case or not, sends the prize to a person ("Reported in this event
  (n)."). Test: the same `events.test.ts` test.
- **S3.** The device rule is inside the sign-up's INSERT (`NOT EXISTS`), so two at once can't both pass. Test: "two accounts on one
  device signing up at once: only one gets in".
- **S4.** The Handbook has "Weekly Cup rules" (`#weekly-cup-rules`): HunChess LLC runs it, how winners are decided with the tiebreaks
  in order, payment within 72 hours of the end once checked, no cash value, that we may cancel or move a week's event, and public
  results. The event's How it works links to it. Test: `handbook.test.ts`, "the Weekly Cup's official rules…".
- **S5.** While the event runs, Join now always shows, greyed with its line when you can't join. "You're in · Unregister" asks
  "Unregister from the Weekly Cup?" first. Test: the e2e check above.
- **S6. Not built: a follow-up.** Taking back a banned player's paid prize needs a take-back of earned coins only, the unopened chest or
  its ride, and a hook from fair play's ban, which is more than a small change. What's built: the admin page lists the last five
  weeks' paid prizes with Disqualify, so a cheat found after the payout is struck and everyone moved up is paid the difference. The
  struck player keeps what they were paid until the follow-up. This is said in `events.md`, `fairplay.md` and the build note's "Not
  yet". Test: `events.test.ts`, "the admin page lists the last weeks' paid prizes with Disqualify…".

**Nits**
- **N1.** The schema comment no longer says the seed is taken again at the start.
- **N2.** A wake that comes mid-step brings another step at once, so a round pairs a minute after its last game.
- **N3.** Colors give way before a second bye (core, "colors give way before a second bye").
- **N4.** The rules line says the event's own rounds once it has started.
- **N5.** Deleting an account mid-event withdraws it.
- **N6.** `LiveWindow.tsx` runs `events.spec.ts`.
- **N7.** Cancel and End early log only when they changed the event (in the admin page test).
- **N8.** The page reads your own entry fresh, so a sign-up served by another instance shows at once.

**Checks changed (old → new).** None guards a rule in `docs/rules/eric.md`.
- `packages/core/test/weekly-cup.test.ts`, "7 rounds, 8 from 129 players, 9 from 257" → "…; never more than the field can play without a
  rematch" (adds `roundsFor(6)` 5 and `roundsFor(5)` 5).
- Same file, the `play` helper pairs with the rounds left (`pairRound(players, rounds - r + 1)`), as the server does. Its tests
  ("%i players over %i rounds…", "8 players over 7 rounds…", "a whole simulated event…") are otherwise unchanged.
- Same file, "each reason, in order: a guest, the country, fair play (never named), …" → "… (fair play never refuses: review M5)": the
  held-account line is removed.
- `packages/server/test/events.test.ts`, "refused, each with its line: …, a pooled player (never named)" → "…; held by fair play, never
  (review M5)": a pooled, reviewed or watched account now signs up, and the list shows it no refusal.
- `packages/server/test/account-data.test.ts`, the pinned columns: `event_payouts` gains `paid_coins`. The data download lists it.

**Run:** typecheck; core, server and app unit tests (390 files, 5,894 tests); `e2e/events.spec.ts` on phone and desktop (8 of 8).
`event-schema.ts` changed, so CI runs the whole suite.

## E2E fixes

These fix run 47046997589's failures. Each one came from the new **Events** item in the computer's side menu (11 items, up from 10) or from
home's new row. [Decision note](../docs/decisions/2026-12-03-weekly-cup-e2e-fixes.md).
- **Where Events goes:** the side menu, under Ladder (the approved design). A phone's entry is home's Events card, so its top bar is unchanged.
- **Short windows (700 px tall or less):** menu rows go from 42 px to 40 px and the column's padding from 24 px to 16 px, so the menu fits at
  1280 x 600 with 5 px to spare. The Auto chess screen no longer scrolls (it was 9 px over).
- **Home's row:** nothing in the layout was wrong. The approved design ("scrunch boss and auto chess and put a reserved button to the far
  right") makes three equal cards, and the check had been written for two. The cards measure exactly: 3 widths plus two 8 px gaps equal
  Chess Town's width.

**Checks changed (old → new):**
- `e2e/desktop-board.spec.ts:818` and `e2e/home-layout.spec.ts:817`: the menu's item list gains "Events" between "Ladder" and "Daily Quests".
- `e2e/home-layout.spec.ts:91`, "two half cards and their gap are Chess Town's width" → "three cards and their gaps are Chess Town's
  width". The new check also requires all three cards the same width, the two gaps equal, and Events level with the others at the far
  right. This check came from Eric's Oct 26 "half width each", and his Dec 3 design replaces that. It isn't one of the guards in
  `docs/rules/eric.md` (the design's own "Tests this changes on home" says so). The director should confirm this call.

**Run locally:** the five failing checks on desktop, plus `home-layout:91` and `:790`, `autochess-board:59` and `:991`, and `events.spec.ts`
on both projects: 15 passed, 1 skipped (the phone skips :91). Stills are on `stills/weekly-cup`, in `e2e-fixes/`: home at 1024 and 390,
and Auto chess at 1280 x 600 and 390.
