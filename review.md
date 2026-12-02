# Review: the #1169 follow-up (PR #1177)

This is a read-only review of `git diff 98e5f497..be8d94ea` (branch `claude/anticheat-evasion-followup`), checked against the #1169 delta
review's S1, S2 and nits and the new retention end. I read the diff and the code around it: `banCheck`, `identityOwner`, `linkPooled`,
`LINK_LIVE`, `linkedTo`, `setCase`, `raiseCase`, `decide`, `purgeEvidence`, `openCases`, `deleteAccount`, the guest merge
(`fairPlayMoves`), the privacy page, the draft list, the reviewer's brief and the decision note.

How I checked:
- `npm run typecheck` passes. The 11 fair-play, account and admin test files pass (223 tests).
- I undid each fix in turn (14 mutations) and ran its tests. The table below lists which ones the suite catches.
- I wrote six probes in `probes/zz-followup-probe.test.ts`. To run them, copy the file into `packages/server/test/` and run
  `npx vitest run packages/server/test/zz-followup-probe`. Each probe passes at `be8d94ea`, which confirms what its name says.
- `probes/zz-followup-plan.test.ts` runs the purge at scale (64,000 cases, 12,000 identity rows, 256,000 device rows) and prints its plans.
- CI on `be8d94ea`: `unit`, `chess` and `plan` were still queued when I looked.

## Verdict

**Ready once S1 and S2 are fixed. There are no Musts.** The delta review's S1 and S2 are done, and so is the retention end. The purge
deletes exactly what it should, and the SQL order is right. Both Shoulds are small and belong in this PR:
- S1: N5's new review isn't a person's, as the PR says it is, and the reviewer's routine Watch on it comes back at every PLAY.
- S2: two of the new guarantees pass the suite with their code removed.

## The delta review's asks, at the new head

| Ask | What the follow-up did | Does a test fail without it? |
|---|---|---|
| S1, a link to a deleted pooled account | `TARGET_THERE` in `LINK_LIVE` and `linkPooled`: the link ends 14 days after the deletion | Yes. Removing it from either place fails "a link to an account deleted while pooled ends 14 days…" |
| S2, priority before `LIMIT 500` | Appeals, then reviews, then watches in the SQL `ORDER BY` | Only the review half. The appeal half: no (S2 below) |
| Retention end | `purgeEvidence` deletes identities and devices 90 days after the deletion; `setCase` drops a deleted account's devices at a decision | Yes for the purge, its date, its statuses and the decision. setCase's live-account guard: no (S2 below) |
| N1, the Google email | Tested | Yes |
| N2, a linked review | Kept, and written down in fairplay.md and the reviewer's brief | (no code) |
| N3, naming the target | The pooling line is `level review (linked to pooled account <id>): …` | Yes |
| N4, the second pooling | Kept, and written down | (no code) |
| N5, an older account of a deleted pooled one | Review instead of the pool | Yes, both ways. But see S1 |

Mutations the suite catches: `TARGET_THERE` out of `LINK_LIVE`, then out of `linkPooled` alone; the SQL order reverted; setCase's device
delete removed; the purge removed; bans added to the purge; the purge without its `account deleted` date; N5 always pooling, then always
reviewing; the Google path; the old pooling line. Not caught: the appeal term, setCase's live-account guard, and the purge's own
`NOT EXISTS users` (that one is harmless: see "Looked at and fine").

## Must

None.

## Should

**S1. N5's review isn't "for a person", and the reviewer's routine Watch on it comes back at the next PLAY.**
- Where:
  - `packages/server/src/fairplay.ts:347-352`: banCheck's new branch raises a plain review by "evasion".
  - `fairplay.ts:552-566`: `decide` refuses the reviewer banned, pooled, linked, deleted and appealed cases. Nothing there covers this
    one.
  - `packages/server/src/admin.ts:146`: the reviewer's open list leaves out only `LINK_LIVE`.
  - The comment at `fairplay.ts:342-344`, `docs/areas/fairplay.md:86` ("to review for a person") and PR #1177's body ("A person looks
    instead") all say a person decides it.
- How it fails:
  - Probe F3: Pat is pooled. `pat+sib@` is Sib's account, 250 days older. Pat deletes the account, and Sib's next PLAY puts Sib in
    review. Sib is on the reviewer's own open list, and `decide(sib, "clear", "reviewer")` is accepted. From then on Pat's email no
    longer counts for Sib, because identityOwner leaves out rows a clearing weighed. An evader takes the same route: an old guest that
    signs up with the deleted account's email can be cleared by the reviewer after a few clean games and go back to the honest queues.
    Before the follow-up it went to the pool, and only a person could release it.
  - Probe F4: the reviewer's brief says "when unsure, choose watch". Each Watch is undone at Sib's next PLAY, because the branch raises
    whenever the case isn't already in review. Each new review holds Sib's results from the last 7 days again. Five rounds over five
    weeks gave five reviews, and it stops only at day 90's purge. Sib is the honest sibling N5 was meant to protect.
  - Probe F5: the same loop is older than the PR for an account with a deleted in-review account's identity (`fairplay.ts:339`), so the
    two share a cause.
- Fix:
  - (a) Fix the loop's cause. banCheck raises again because nothing records that a person or the reviewer has weighed that identity:
    identityOwner's filter counts only a clearing. In both review branches, raise only when the account has had no decision by a person
    or the reviewer since the owner's identity row (`fairplay_identities.at`).
  - (b) Then choose who decides. One way keeps the reviewer out, as the PR says: leave the case off the reviewer's list and refuse its
    decision while the deleted pooled owner's identity row lives, as `LINK_LIVE` does. The other lets the reviewer decide, and changes
    the comment, fairplay.md, the decision note and the PR body to say so. I'd make it a person's. The identity is the only evidence
    there is, and the reviewer decides from games.
  - Add F3 and F4 as tests. F4 fails until (a) is in.

**S2. Two of the new guarantees pass the suite with their code removed.**
- **The appeal half of the order** (`admin.ts:156`). With `c.user_id IN (… open appeals …) DESC` removed, all 55 tests in engine-pool and
  fairplay-admin pass. The new test puts its appeal on a review, which the status order already sorts first. In play, an appeal only
  exists on a banned case (`appeal()` checks it at `fairplay.ts:498`), and a ban sorts last by status. Probe F1 has a ban with an open
  appeal from 3 days ago and 500 newer watches, and it fails without the appeal term. Make the test's appeal a ban's, or add F1.
- **setCase's live-account guard** (`fairplay.ts:191`). With `AND NOT EXISTS (SELECT 1 FROM users …)` removed, the 122 tests in
  engine-pool, fairplay, fairplay-admin, accounts and account-data pass. Without the guard, a person's decision on a live account's
  review would delete its device markers, which the banned-device review and the links read. Probe F2 fails without it. Add it.
- PR #1177's body says each check fails without its change. Once these two are added, that's true.

## Nits

- **N1. The identities half of the purge reads the whole table every run.** `fairplay_identities` is keyed `(kind, hash, user_id)`, with
  no index on `user_id`, so `DELETE FROM fairplay_identities WHERE user_id IN (…)` scans every row (`SCAN fairplay_identities` in the
  scale probe: 12,000 rows read every 10 minutes per instance). A ban's rows stay for good, so this grows. It costs little today. The
  devices half uses `fairplay_devices_user`. `CREATE INDEX IF NOT EXISTS fairplay_identities_user ON fairplay_identities (user_id)`
  would serve setCase's delete too.
- **N2. "A ban's stay as long as the ban does"** (`packages/app/src/screens/Legal.tsx:402`) reads at first as "a ban's stay". A plainer
  sentence would be "If it's banned, they stay as long as the ban does."
- **N3. After the 90 days, a deleted pooled account's case stays at `pool` for good.** Its case, log, pool row and events remain, with
  nothing left for them to catch, and no list asks a person to decide it. The privacy page says the record stays "so a new account can't
  get around it", which is no longer true after the purge. Either close such a case at the purge (by "auto", with a line saying why) or
  say on the page how long the record stays. The page's line on the fingerprint and the identifiers is right as it is.

## Looked at and fine

- **The purge deletes exactly what it should.**
  - It takes in-review and pooled cases with no account and an `account deleted` line at least 90 days old. In the scale probe, it
    removed the rows of 450 accounts (250 pooled accounts deleted 190 days before, and 200 reviews). It kept 250 pooled accounts deleted
    50 days before, 300 deleted bans, and every live account's rows.
  - **Never a ban's evidence:** adding `banned` to its statuses fails the new test. Lifting a ban now drops a deleted account's devices
    as well as its identities, as the privacy page says.
  - **Never a live account's:** a row goes only when there's no `users` row and there is an `account deleted` line. Removing the users
    check passes the suite, but no live account can have that line. Ids are random and never reused, `deleteAccount` writes the line in
    the same batch that deletes the users row, and a guest merge renames a guest's lines "guest …". The check is a harmless second guard.
  - Both sides of the date are tested (`end - 1` and `end`).
  - **Cost:** the cases are read through `fairplay_cases_status`, and the users row and `fairplay_log_user` are read by key. The scale
    probe took 7.8 ms. `INDEXED BY` is used here for the first time in the codebase. The index has been in `FAIRPLAY_SCHEMA` from the
    start, so it exists wherever `ensureSchema` ran.
- **The 14-day end (S1).** Every caller of `LINK_LIVE`, `LINKED_SQL`, `linkedTo` and `isLinked` in `src` passes its own `now`. The cutoff
  is written into the SQL as a number, so the fragment works in queries with `?` and with `?1` placeholders. `linkedTo` matches
  `LINKED_SQL` row for row. Probe F6: an account linked 9 days after the deletion becomes the reviewer's at day 14.
- **The SQL order before `LIMIT 500`.** The order is the long-pooled first, then appeals, then reviews, then watches, then
  `updated_at`, and the cut is made after it. The JS priority (appeal 300, review 200, watch 100, plus reports and score) then sorts
  within those 500, so with more than 500 rows every appeal and review comes before any watch. The long-pooled term matters only for the
  `pool` and `all` lists.
- **The privacy page and the draft list match the code.** An account deleted in review or pooled keeps its fingerprint and identifiers
  until a person decides it or 90 days pass, whichever comes first, and a ban's stay while it stands. `FAIRPLAY` was already imported.
- **N3's line can't pass for a link line.** `LINK_LINE` needs action `watch` or `note`, by `evasion`, with a reason starting "linked to
  pooled account". The pooling line starts "level review (" and is by `detection`.
- **N5's newness** compares the account's `created_at` with the pool row's `since` (kept after the deletion), else the case's
  `updated_at`, as `linkPooled` does. A guest that signs up keeps its own `created_at`, so the changed setup in "a pooled player's
  evidence … a new one goes back in" (a guest made after the deletion) is right, and its expectations are unchanged.
- **Docs.** fairplay.md, the reviewer's brief and the decision note match the code, apart from S1's "for a person".
