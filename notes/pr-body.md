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

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRrSHBxeu8x5raNBSGe
