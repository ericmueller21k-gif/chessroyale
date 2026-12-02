## AntiCheat follow-up to #1169: a deleted pooled account's links and kept markers end; the open list keeps reviews

The #1169 delta review (`review/anticheat-evasion-delta`, review.md) had no Musts. This does its S1, S2 and the cheap nits, and gives the
retention end #1169's PR body left for later. Full lane: fair play, stored identities and retention.

### What changed
- **S1, a link to an account deleted while pooled ends.** `LINK_LIVE` and `linkPooled` now need the pooled account to still exist, or
  its `account deleted` line to be under `personAfterDays` (14) days old (`TARGET_THERE`). Nobody decides a deleted pooled account (it's
  off the long-pooled block), so before this a sibling linked through the family tablet stayed linked for good, out of the reviewer's
  reach. `LINK_LIVE`, `LINKED_SQL` and `isLinked` now take `now`; their callers in `admin.ts`, `fairplay-deep.ts` and `fairplay-duel.ts`
  pass it.
- **The retention end.** A deleted pooled or in-review account's hashed identities and device markers are deleted
  `FAIRPLAY.deletedKeepDays` (90, new) days after the deletion, in `purgeEvidence`. When a person decides such a case, its device
  markers now go along with its identities (`setCase`), since they were kept only for that decision. A ban's stay while it stands.
- **S2, the open list.** `openCases` orders appeals, then reviews, then watches in SQL before `LIMIT 500`, so 500 newer watches can't
  push a review or an appeal off the list.
- **N3:** a linked account's pooling line names the pooled account: `level review (linked to pooled account <id>): …`.
- **N5:** an account made before a deleted pooled account's pooling, with its identity, goes to review rather than straight to the
  pool. A newer one still goes to the pool.
- **N1:** tested (a pooled Google account keeps the email a later Google sign-in brings).
- **N2, N4:** kept as they are, and written down in fairplay.md. A linked case is a person's whatever its status, and an account made
  during a first pooling isn't linked to a second.

### Calls I made (decision note `2026-12-02-anticheat-evasion-followup.md`)
- **90 days** for the kept markers. An evader comes back within days, and the pool already treats a return within `againDays` (90) as a
  repeat. An honest player who left starts fresh after it. A person who bans a deleted account after the 90 days bans its case only.
- **The link ends at 14 days** (the review's option a). For those 14 days it still catches an evader who deletes and starts again on
  the same device.
- **N5 goes to review, not "left alone".** Leaving an older account alone, as an older `+tag` account of a live pooled one is, would
  let an old guest sign up with the deleted account's own email without anyone seeing it. A person looks instead.

### Review fixes (#1177's review, `review/anticheat-evasion-followup`: no Musts)
- **S1 b, the older account's review is a person's.** N5's review now has its own line, `made before the pooling of deleted account
  <id>: signed in with its email address (a person decides)`, and `OLDER_REVIEW` reads it: while the case is in review, the deleted
  account's identities are kept and no person or the reviewer has written to it since, the reviewer's open list leaves it out (in SQL)
  and `decide` refuses the reviewer (409, "an older account of a deleted pooled one is for a person"). Once a person has decided it, it's
  the reviewer's, as a linked account's is; after the 90 days' purge too. Probe F3 is now a test that fails without it.
- **S1 a, a Watch holds.** `WEIGHED`: a decision by a person or the reviewer since evasion put an account in review or the pool for an
  owner weighs that owner, so the next PLAY leaves it out. It's in `identityOwner` (review and pool owners; a ban counts as ever) and in
  the banned-device query, so a weighed owner never hides a newer one. I matched it by the line naming the owner rather than the identity
  row's date (the review's suggestion), because a pooled account's row is dated at its pooling: a reviewer's Watch on a reported alt
  between the pooling and the deletion would otherwise have weighed an identity nobody had seen. It covers every loop with that cause:
  the deleted-in-review identity (F5), N5 (F4), the banned device, and a person's Watch on a newer account evasion pooled. A link line
  isn't counted (a link has its own end), so a person-watched linked account still goes to the pool when its pooled account is deleted,
  as before. Probes F4 and F5 are now a test.
- **S2.** The open-list test's appeal is now a ban's, the only kind `appeal()` takes, so it fails without the appeal term (F1). A new test
  has a person decide a live account's review, pooling and ban and keep its device markers (F2), so it fails without setCase's guard.
- **N1:** `fairplay_identities_user`, an index on the owner, so setCase's forgetting and the purge read by key. It's with the indexes
  that come after the columns, because a table from before Oct 16 is rebuilt first and its indexes would go with it.
- **N2:** the privacy line reads "If it's banned, they stay as long as the ban does."
- **N3** left: closing a deleted pooled account's case at the purge goes through the pool's closing (its rating undo), and the page would
  need a call on how long the record itself stays. A follow-up if wanted.
- Decision note, fairplay.md and the reviewer's brief updated (the brief: the new 409, and that a Watch holds).

### Stored data
One new index, `fairplay_identities_user` (accounts.ts `AFTER_COLUMNS`; `CREATE INDEX IF NOT EXISTS`, so the schema run adds it once). The purge deletes rows from `fairplay_identities` and `fairplay_devices` for deleted pooled or in-review
accounts past 90 days. It runs with `purgeEvidence` (at most every 10 minutes per instance), reading pooled and in-review cases through
`fairplay_cases_status`. The index is named (`INDEXED BY`) because, with the table's statistics, SQLite otherwise scans every case. Each
case is then read by its key and `fairplay_log_user`. `TARGET_THERE` adds one `users` key lookup per link line or candidate it weighs,
plus a `fairplay_log_user` lookup when that account is gone. `identityOwner` reads the owner's pool row by key.

### Player-visible
The privacy page's "Deleting your account" line now continues: "If it's banned, they stay as long as the ban does. If we were still looking into it,
the fingerprint and the browser identifiers are deleted when we decide, or 90 days after you deleted your account if that comes first."
The admins' draft list notes the same. Nothing else changes for players.

### Checks changed (old → new)
- `engine-pool.test.ts`, "a new account on a pooled account's device starts at watch, …": the pooling line's check
  `^level review \(linked to a pooled account\): a match scored` → `^level review \(linked to pooled account <Pat's id>\): a match scored` (N3).
- `engine-pool.test.ts`, "a pooled player's evidence and 1 v 1 games are kept past their dates; deleting the account keeps the case, and a
  new one goes back in": setup only. Its new account is now made after the deletion (a guest at that time signing up with the email). Before,
  the shared helper made it at a fixed time, which was older than the pooling and now goes to review (N5). Its expectations are unchanged.
- Added in `engine-pool.test.ts`:
  - a link to an account deleted while pooled ends 14 days after the deletion; then the reviewer's list has it, a newer account on the
    device isn't linked, a closed watch isn't linked again, and a review-level match goes to a person (S1, D1);
  - a deleted pooled or in-review account's identities and device markers are kept 90 days, or until a person decides it; a ban's stay,
    and afterwards a new account with the email is anyone;
  - an older account of a deleted pooled one goes to review, and a newer one to the pool (N5, D5);
  - a pooled Google account keeps the email a later Google sign-in brings (N1);
  - 500 newer watches never push a review with an appeal, or a plain review, off the open list (S2, D6).
- Review fixes (#1177's review), in `engine-pool.test.ts`:
  - changed: "an account deleted while pooled sends a newer account … to review for a person (N5, D5)": the review's reason
    `signed in with the email address of account <Pat>, deleted while in the engine pool (made before it was pooled)` →
    `made before the pooling of deleted account <Pat>: signed in with its email address (a person decides)`;
  - changed: "500 watches updated since never push a review or an appeal off the open list …" → "… a review or a ban's appeal …": its
    appeal was on a review (which the status order already sorts first); now it's a ban's, made through `appeal()`, ahead of a plain
    review (F1);
  - added: an older account of a deleted pooled one, in review for its identity, is a person's: off the reviewer's list and its decision
    refused until a person decides it or the deleted account's identities go (S1 b, F3);
  - added: a person's or the reviewer's Watch on evasion's review or pooling holds at the next PLAYs, and another owner is weighed afresh;
    a person-watched linked account still goes to the pool when its pooled account is deleted (S1 a, F4, F5);
  - added: a person's decision on a live account's review, pooling or ban keeps its device markers (S2, F2).
  Each fails without its change (undone one at a time: the reviewer list's term, decide's refusal, each of `OLDER_REVIEW`'s two
  conditions, `WEIGHED` in `identityOwner`, in the device query, its link-line exclusion, setCase's guard, the appeal term, the new line).
- None removed. Each new or changed check fails without the change it guards. I checked each by undoing it: `TARGET_THERE` in both
  places, then in `linkPooled` alone; the purge; the device markers in `setCase`; the SQL order; N5; the Google path; the named pooling line.

### Tests run
`npm run typecheck`. `vitest run packages/server packages/anticheat`: 128 files, 2,135 tests passed (after the review fixes). App `handbook.test.ts` (the legal
pages) passed. e2e: the server's fair-play files are a shared foundation, so CI runs every spec.

### Note
This branch starts from `claude/anticheat-evasion` (#1169, not merged when I began). Merge #1169 first, then bring this branch up to date
with main.
