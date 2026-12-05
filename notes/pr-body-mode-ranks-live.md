## Ranked 50 v 50 and Squads on for players (job R1)

**Lane: full** (ranks, the stored rank tables' reads and writes, fair play's lockouts). **Label: `full-e2e`.** Branch
`claude/mode-ranks-live`, from main at `10cf2a7a`, with main merged in after #1249 landed. Brief: `notes/briefs/mode-ranks-live.md`.

Eric, Dec 5: "Why isn't 50v50 and squad ranked on? ... There's no non-ranked modes available right now. Everything's just ranked by
default so whatever we got to do to get those up and running. We should be able to reuse a lot of the same logic and code from the 1v1
ranked." This fixes what the audit's pass 3 found, gives both modes 1 v 1's leave lockout, and turns `MODE_RANKS_LIVE` on for both.
`PAUSE_MODE_RANKS` stays the kill switch. One commit per step. The calls and the judges' note are in
`docs/decisions/2026-12-05-mode-ranks-live.md`, and `ranked.md`, `crowd.md`, `squads.md` and the internal handbook follow.

1. **Last place (the audit's pass 3, #1).** A lone finisher whose rivals all left, or a field all tied, was both 1st and last, and the
   last-place clamp took a winner's RP. Core's `lastPlaceRule` now makes nobody last unless a real player finished strictly ahead, and
   `modePoints` lets 1st win over last. Unit tests cover both cases and the flag pair.
2. **Squads' last place (PR 4's N1).** Squads uses the same rule (`squadsIsLast`). With placement alone it changes no Squads result
   today (a squad below its expected result already can't gain), but both modes now follow one rule. A test covers squads all tied at
   5th-8th behind squads of bots (not last, so the catch-up still pays) and a leaver's own place.
3. **Seeding (#2).** A new rank seeds from ranked records only: 50 v 50 from the 1 v 1 rating, Squads from 50 v 50 else 1 v 1, else
   1500. It never seeds from `users.rating`, which casual play moves (1 v 1 has started everyone at 1500 since Dec 3). `KnownRatings`
   loses `account`, and `modeRecordOf` no longer reads it. `seedRating` stays because it still clamps the seed and 1 v 1's sim seeds
   through it. Two stale notes about 1 v 1's seed are fixed too (settings.ts, ranked.md).
4. **Leaves.** This is 1 v 1's code with the mode as a parameter: `marksOf`, `rankedLeaves` and `lockedLine` take the mode, and core's
   `leaveStanding` and `LEAVES` are unchanged. Eight leaves among a mode's last 20 counted matches lock that mode for 24 hours, and its
   PLAY answers 403 `{ message, lockedUntil, lock }`, as 1 v 1's does (`modeLockOf`, read as the search starts). A party with a locked
   member waits in line with a line naming them and asks again each minute, so a party of one can't get round the lock. Squads' leave
   path already went through the same shared writes (`leaveMark`, `withLeaveFee`), so nothing was copied. **No delayed queue in these
   modes.** That's a call, and the note says why.
5. **The judges' scores (risk 1, #1249, merged to main during this work).** The decision note says what 50 v 50's RP rests on: both
   the cuts and the points a move come from judged scores, so the 30% score part adds no new trust surface. It also covers what #1249
   changes (a spent day's audits are replayed, so a ring's lie scores that match and is struck within hours, and a person's ban repays
   victims) and what must hold (the replays run, watches get read, Rank Protection keeps listing 50 v 50). #1249's work isn't redone
   here.
6. **The switch.** `MODE_RANKS_LIVE` is `{ crowd: true, squads: true }`.

### What players see

- Matchmade 50 v 50 and Squads matches now move a rank of their own. The app doesn't show it yet (R2 does), but the server answers
  `GET /api/ladder?mode=50v50|squads`, the profile's `crowdRank`/`squadsRank` and `/api/xp`'s `rank`.
- A leave once a match is under way goes on that mode's record and, once placed, costs 10 RP.
- With 8 such leaves, PLAY in that mode shows the error line "You've left too many 50 v 50 matches early, so 50 v 50 is locked for 24
  hours." (Squads the same.) A party with that player in it shows "Bo is locked out for leaving matches early." in its status line
  until the lock ends or they leave the party.
- The 50 v 50 party's status line now shows the server's own line. While servers are busy it reads exactly as before, and a resting
  mode now shows its own words in place of "Servers are busy".
- In matchmade Squads lobbies, fill bots play at the squad's people's level and a leaver's bot at the leaver's (PR 3 and 4's rules, now
  for players).
- The internal handbook's "Leaving or resigning" says a ranked 50 v 50 or Squads leave's cost and lock.

### Checks changed (old → new; none removed)

- `core/test/mode-ranks.test.ts`, the seed test: "50 v 50 from the account's Rating, else 1 v 1; Squads from 50 v 50, else 1 v 1, else
  the Rating" → "ranked records only: 50 v 50 from 1 v 1; Squads from 50 v 50, else 1 v 1; else the start". Three other uses of
  `{ account: x }` became `{ duel: x }` (the placements test, the fresh-row test and the seed-near-even test; same numbers).
- `server/test/mode-ranks-store.test.ts`, the join's read: Bo (`users.rating` 1300, no 1 v 1 row) was seeded at 1300 and now starts at
  1500.
- `server/test/lobby-do-mode-ranks.test.ts`, the join's read: Ann was seeded from her Rating (1700). Now she has a 1 v 1 row at 1700 and
  a Rating of 2300, and is seeded at 1700; Bo has a Rating of 2000 and starts at 1500.
- "Off for players until MODE_RANKS_LIVE" (mode-ranks-store) → "on for players since Dec 5". The off case is kept with the switch set
  off for the test (`withLive`).
- "None for players while it's off" (lobby-do-mode-ranks, squads-mode-ranks): the `{}` env case now runs with the switch set off. Added:
  `PAUSE_MODE_RANKS` without a test server, and the switch on (a public lobby off a test server reads the seat).
- The ladder's `{}` env 404 (mode-ranks-store, squads-mode-ranks) → 404 with the switch off, 200 on.
- `server/test/ladder.test.ts` "other modes are refused": `?mode=squads` 404 → `?mode=classic` 404 and `?mode=squads` 200.
- New: core's lone-finisher, all-tied, 1st-over-last and Squads last-place tests; `server/test/mode-leaves.test.ts` (5: each mode's
  standing from its own marks, the lock's gate, both PLAY routes, a 50 v 50 party of one, a Squads party until the member leaves); the
  internal handbook's leave line.

### Tests run

- `npm run typecheck`: clean.
- Every unit test outside `packages/chess` (CI's first job), before merging main: 425 files, 6,553 tests, with one failure
  (`ladder.test.ts`, the check above), fixed and re-run (21/21). After merging main (#1249): typecheck again, and the 12 files nearest
  the change (the mode ranks, leaves, ladder, judges, account data, internal handbook): 308 passed. `packages/chess` isn't touched and
  wasn't run.
- e2e, locally under the e2e lock, both projects (before the merge): `crowd.spec.ts`, `squads.spec.ts`, `home-ranked.spec.ts` and
  `friends.spec.ts`: 45 passed, 10 skipped (each spec's one-project skips), none failed. The container's Chromium is newer than the
  project's Playwright expects, so the run used a scratch config pointing at it; nothing in the repo changed for that.
- **Key sizes** (the one screen change, the 50 v 50 party's status line): `notes/assets/mode-ranks-live-party-lock-sheet.png` on
  `claude/director-notes`, all eight sizes with a member locked. The line was first two lines at 360 px and pushed the seats down;
  shortened, it's one line (15 px) at every size, as the busy line it stands in for. A very long name can still wrap, as on any line
  with a name.

### For the director

- **Calls to look at:** no delayed queue in these modes (decision 3). (The lock's read and the marks with nobody to compare with:
  changed by the review, below.)
- **Rank Protection doesn't list Squads yet** (its named follow-up), so a banned Squads cheater's victims get nothing back. That is live
  with this PR.
- **The mode ranks' fair-play hold stays.** Dec 3's no-hold note left it for this switch: a held player's 50 v 50 or Squads rank doesn't
  move while everyone else's counts. 1 v 1 dropped its hold because a frozen player could feed one chosen opponent without limit. Here
  feeding needs the same lobby outside your party and is spread over the field, so I left it as it is. Reverse it if you'd rather match
  1 v 1.
- **For R2 (screens):** home's line per mode (`rankedLeaves(sql, id, now, mode)` has the lock's countdown and the marks for a
  warning), the players' Handbook's leave rule for these modes (players get no warning before the lock until then), and the Podium's
  "— RP · ranks soon" placeholder.

### Review fixes (Dec 5, `notes/review-mode-ranks-live.md`)

- **F1, the lock read on every ask.** `/api/play` (50 v 50) and `/api/squads/play` read the leave lock whether or not the ask carries a
  `ticket` (the `!ticket` condition is gone from both). Before, any `?ticket=…` skipped the lock and the matchmaker turned a ticket it
  never issued into a fresh search, so a locked player got a seat. It also covers a lock that begins while the player is in line. Two
  indexed D1 reads per ask with a ticket, which only come while servers are busy.
- **F2, a leave marked only where the match counted.** `recordModeResult` and `recordModeRank` mark a leave only when the match had
  someone to compare with, held or not (a held leave with a field is still marked, as 1 v 1's). Only counted matches clear the window,
  so a party of friends in otherwise-bot lobbies could otherwise be locked for good.
- **N1** `crowdLastPlace` dropped (no caller); its checks now ask `crowdIsLast`. **N2** `lastPlaceRule`'s comment says "placed
  strictly ahead" and why a leaver placed ahead counts. **N3** the lock's ops counter is per mode: `ranked.locked.crowd` and
  `ranked.locked.squads` (1 v 1 keeps `ranked.locked`). **N6** the gate pinned (below).
- Docs: the decision note's call 3, `docs/areas/ranked.md` (the lockout's read, the marks, the tests) and `docs/ideas/mode-ranks.md`
  (the function's name).

**Checks changed (old → new):**
- `mode-leaves.test.ts`, the queues' test: `POST /api/play?ticket=ticket-0001` from a locked player went to the matchmaker → refused
  with 403 and no matchmaker asked, as are `?ticket=x`, Bots off with a ticket, and Squads' `?ticket=x` and `?ticket=ticket-0001`.
- `mode-leaves.test.ts`, the gate's test: new lines. The lock holds with the live switch alone (no `TEST_SWITCHES`), and with
  `MODE_RANKS_LIVE.crowd` off and no test server there's none.
- `mode-ranks-store.test.ts`: a new test. Nine leaves with only a party friend real write nine results and no mark, and 50 v 50 isn't
  locked; a held leave with nobody to compare with is unmarked too. (A held leave with a field stays marked: the existing test.)
- `squads-mode-ranks.test.ts`, the leaver test: new lines. A squad of two friends against bots, one leaves: the result with no rank
  points and no mark.
- `e2e/squads.spec.ts`, "a matchmade lobby records its Squads rank": its leave in a lobby with no other squad with a person expected
  the mark `{ squads, leave, rp 0 }` → no mark. It now polls for the result row with its rank written (`rank_wait` null, the same batch
  a mark would go in) and then expects no `ranked_conduct` row.
- `core/test/mode-ranks.test.ts`: four `crowdLastPlace` checks → `crowdIsLast` on the same lobbies (99th last and 98th not; nobody
  stayed: nobody last; 9th and 10th last, 8th not); `crowdLastPlace(won)` is 1 dropped, since `crowdIsLast(won)(1)` is false right after.
- No check removed or weakened. The three new unit checks (F1, F2 in 50 v 50 and in Squads) each fail on the code before the fix.

**Run:** `npm run typecheck` clean; `npx vitest run packages/core packages/server`: 179 files, 2,995 tests, all pass. No e2e run
locally (the brief's budget): the changed `squads.spec.ts` check runs in CI's e2e.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRuztKjBsWt75iBrBS7
