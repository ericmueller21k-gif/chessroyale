## Payments: closed accounts' last pieces

PR 10's open items, from the director's brief (`notes/briefs/payments-closed-accounts.md`). Calls: `docs/decisions/2026-12-02-closed-accounts.md`.

**What changed**
1. **A closed account is erased once its 90 days pass.** The Worker's 15-minute schedule erases accounts closed `PAYMENTS.closed.keepDays`
   (90) days ago or more, from the closing's own minute on day 90 (the moment Reopen stops), as Delete account erases them
   (`account-data.ts` `eraseClosed` → `deleteAccount`): the sales rows stay as the deleted account's, a banned one keeps fair play's file,
   and the live hub forgets it. At most `erasePerRun` (5) a run, oldest first, each in its own batch.
2. **Download data and Erase** for a closed or banned account, beside Reopen on the Payments tab's account page and on fair play's case
   page (greyed with why for an open or deleted account). Download gives the file "Download my data" gives (the confirm says support
   emails it only to the verified owner) and is logged; Erase deletes at once through the same path, logged with the admin.
3. Both erases are `deleteAccount` with an **`EraseBy` guard**: its `payments_log` row goes first in the batch and is written only while
   the account still qualifies and its fair-play case is as read; otherwise the table's NOT NULL refuses the whole batch (a Reopen, a
   ban lifted, a second run or press meanwhile). A case changed meanwhile is read again once.
4. **Others see a closed account as a deleted one:** no profile (404), out of friends' lists, requests, invites, blocks, online and the
   search, refused as a request's, invite's or block's target, off every ladder and its count (`LEFT_OUT`, with a partial index
   `users_closed`), and "Deleted account" in 1 v 1 games. A Reopen brings it all back.
5. **Privacy page and area pages:** closed accounts kept 90 days, then deleted the same way, seen as deleted meanwhile; a closed or banned
   account's copy goes only to its email address. `payments.md`, `accounts.md` and `fairplay.md` updated; PR 8's to-do noted (have the
   live hub forget an account when `chargeback()` closes it).

**Player-visible.** Nothing sold yet, so nothing closes an account in production until PR 8. Once one does: other players see it as a
deleted account, and it's erased after 90 days. Two sentences on the privacy page. Admins get two buttons on two pages.

**Stored data.** One new index (`users_closed ON users (closed_at, id) WHERE closed_at IS NOT NULL`); no new table or column. New
`payments_log` actions `download` and `erase`, and `by` = `schedule` for the schedule's erase. A new setting, `PAYMENTS.closed.erasePerRun`.

**Checks changed (old → new).** None removed or loosened.
- New `packages/server/test/closed-accounts.test.ts` (13 tests): the erase after 90 days, the same rows gone as a twin's Delete account,
  idempotent and two runs at once, a Reopen or a ban landing mid-erase, `erasePerRun`, wired into the Worker's schedule; Download and
  Erase on both pages (greyed, confirms, the file, logging, refusals, admins only and this site only); a closed account seen as a deleted
  one everywhere above, matching a deleted twin, back after a Reopen. Removing the cron call, the erase guard, the case clause, the
  profile filter, `LEFT_OUT`'s clause, the games' join or the friends target's filter each fails its test (checked by hand).
- `e2e/public-profile.spec.ts`, "a tap on another player's name opens the public profile…" (phone): at its end, Bo's account closed,
  his page answers 404 and shows "No such player." Run locally: passes; with the profile filter removed it fails (404 expected, 200).
- Existing suites run locally and green: account-data, payments-admin, fairplay-admin, purchases, schema-fast, friends, ladder,
  ranked-store, mode-ranks, accounts, live, residents and the rest that read the changed queries; typecheck green.

**Lane: full** (stored data, privacy, admin actions): the whole suite on the PR (`full-e2e`), and an independent review.

## Review fixes (the review of #1154: `review/payments-closed`)

Calls: `docs/decisions/2026-12-02-closed-accounts-review-fixes.md`. Each fix has a test that fails without it (each fix removed by hand,
one at a time: 15 removals, each failed its test).

- **S1, a Tower party's mates.** `GET /api/tower` names only open mates (`tower.ts` `namesOf`: `closed_at IS NULL`), and `viewOf` leaves
  out a mate it can't find, as `towerDeletes` leaves out a deleted one. The closed mate's id stays in `members`, so a Reopen brings it
  back. The answers to a floor's start or stop never read names, so they no longer list mates; before, each was "Player". The app doesn't
  draw `mates` (the floor scene's pawns come from the live party).
- **S2, erases that keep failing.** A scheduled erase that fails twice in a run is counted, passed to `failed` (/admin/ops) and **marked**:
  one `payments_log` row per account ("erase failed", by `schedule`, `op_id` `erasefail:<id>`, its time the last failure, updated in
  place). The schedule reads unmarked accounts first (oldest closing first), then the oldest failure, so 5 that keep failing never block
  the rest and are still retried. The morning digest says how many accounts are marked. The erase that finally succeeds keeps the mark
  with the account's other log rows (the deleted account's, its day only, no `op_id`).
- **Nits.** 1: Erase's confirm says "it can't be reopened" only for a closed account. 2: the success note leaves the name out ("Erased the
  account, …"). 3: when an erase's answer is lost and the account is gone, the live hub forgets it anyway (the schedule and the admin's
  Erase; not counted, since the run can't tell whose batch it was). 4: an admin's Erase refused twice answers why (changed, deleted, or
  `PAY_LINES.eraseFailed` with the error logged) instead of a 500. 5: one rule: another player's download never names a closed account
  (friends, requests, blocks and invites now join only open accounts, as ranked's games did); the rows stay, as they're still kept. 6:
  `ranked.md`, `hub.md` and the `ladder.ts` header name closed accounts among those left out. **Skipped: 7** (a hashed identity outliving
  the erase, so the same email can't buy again after two chargebacks): a product call for the director and Eric, not this code.
- **The sweep** (every read of another player's name or profile, `FROM users` and `JOIN users` across `packages/server/src`). Found and
  fixed: the profile's "Top N%" counted closed accounts' ratings (`accounts.ts` `publicProfile`; now `closed_at IS NULL`, as the ladders'
  count). Checked and fine: `friends.ts` (every list, the search and the targets filter `closed_at IS NULL`); the ladders and their counts
  (`LEFT_OUT`); 1 v 1 games and their download (the joins); the public profile (404); `friends-api.ts`'s invitee name (read only after
  `sendInvite`, which refuses a closed target); `hidden-room-api.ts`, `lobby-do.ts` and `global-chat-api.ts` (the reader's own row); the
  Durable Objects' names (lobbies, Squads, the hidden room, the live hub) come from signed-in sessions, which closing ends (the live hub's
  own copy is PR 8's to-do, as before); the admin pages (Payments, fair play, residents, ops) name closed accounts by design. No other
  table stores a player's name.
- **Player-visible.** None on screen: the profile's "Top N%" of open players leaves closed accounts out; the API's tower answer and the
  downloads drop a closed account's name. Admins: two texts on the Payments tab, and a digest line while an erase keeps failing.
- **Stored data.** No schema change. New `payments_log` rows with action "erase failed" (one per stuck account, `op_id` `erasefail:<id>`).

**Checks changed (old → new).** None removed or loosened.
- `closed-accounts.test.ts` (13 → 16 tests): new "erases that keep failing never hold up the rest" (S2), "an erase whose answer is lost"
  (nit 3), "an admin's Erase refused twice, or its answer lost" (nits 3 and 4). "closed: everything a deleted account shows" now also
  checks Ann's Tower party mates (S1) and her "Top N%" (both matching a deleted twin), and the friends part of Ann's, Cy's, Du's and Ed's
  downloads (named while open, unnamed while closed, back after a Reopen, gone once deleted). The Erase notes no longer carry the name
  (old: "Erased shut's account, …", new: "Erased the account, …"), and the banned account's confirm drops "and it can't be reopened".
- `alerts.test.ts` (8 → 9): the digest's line for marked accounts, its count from the marks only, nothing while none.
- Run locally, green: typecheck; account-data, accounts, alerts, closed-accounts, fairplay-admin, friends, ladder, payments-admin,
  purchases, ranked-store, schema-fast, tower, tower-party, tower-party-do (323 tests); and admin-copies, engine-pool, engine-server,
  fairplay, fairplay-bosses, fairplay-duel-detection, friend-bots, live, mode-ranks-store, residents, squads-mode-ranks, test-accounts, xp
  (231 tests).
- After merging main at 4ce98634 (#1143 Rank Protection; two conflicts, `admin.ts` and `index.ts`, both kept both sides): typecheck green;
  the touched suites above plus fairplay and rank-protection green (363 tests).

---
_Generated by [Claude Code](https://claude.ai/code)_
