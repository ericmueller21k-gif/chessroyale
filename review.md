# Review: #1169, a pooled player's new account is linked; nobody sits pooled forever

Read-only review at the PR's head `acb10a62`. I read CLAUDE.md, `docs/areas/fairplay.md`, the PR body, its two decision notes,
Fable's items 1.4 and 2, the whole diff, and the code around it (`banCheck`, `setCase`, `raiseCase`, `identityOwner`, `crowdPoolAct`,
`purgeEvidence`, `fairPlayMoves`, the guest sign-in, account deletion and the data download, the reviewer's brief).

I wrote ten probe tests against the PR's code; all of them pass, which means each one confirms a finding. They're in `probes/` on this
branch. To run them, copy them into `packages/server/test/` at the PR's head and run `npx vitest run packages/server/test/zz-probe-*`.
I also ran three mutations; they're listed under S6.

## Verdict

**Not ready: 3 Musts.**
- The automated reviewer's routine pass ends every link.
- Long-pooled players push reviews and appeals off a 100-row list.
- An honest relative's link outlives its reason and comes straight back after the automatic release.

The rest is sound. Identities are dropped on release and the data download shows nothing. The SQL uses indexes, nothing on screen
changes, and IP addresses are never used. Fix the Musts in this PR, then run a short delta review.

## Must

**M1. The reviewer's first pass ends every link, so the feature lasts only until the reviewer's next run.**
- Where: `packages/server/src/fairplay.ts:370` (`LINKED_SQL` ends at any `by = 'reviewer'` line) and `:405` (`state.person` means the
  account is never linked again); `packages/server/src/admin.ts:673-675` (the reviewer's open list includes linked watch cases);
  `docs/fairplay-reviewer.md:62`.
- How it fails: the reviewer is told to work the open list from the top and, "when unsure, choose **watch**". A new linked account has
  zero or one match, so the reviewer's routine Watch is the expected outcome. That Watch ends the link for good: no more tier 0, and the
  crowd's review level opens a review again instead of pooling. Probe P1: a linked account appears in `openCases(open)`, then
  `decide(alt, "watch", "reviewer", …)`, then `isLinked` is false and a review-level crowd match returns `acted: "review"`. The PR body's
  "a person's or the reviewer's decision ends the link" is a deliberate call, but the brief gives the reviewer no word on linked cases,
  and it decides them before there is any evidence.
- Fix: treat a linked case as a person's, the way a pooled one is. Leave it out of the reviewer's list (in SQL, see M2) and have
  `decide` refuse a reviewer's decision on it with 409. Add a line to the brief. Another option: only a person's decision, or a
  reviewer's Clear after N deep-checked matches, ends a link.

**M2. Long-pooled players push reviews and appeals off the open list, for the person and for the reviewer.**
- Where: `packages/server/src/admin.ts:170` (sorted by `pooledDays` first, then `slice(0, limit)`), `:673` and `:769` (both use the
  default `limit = 100`), and `:675` (the reviewer's filter runs after the slice).
- How it fails, probe P4: 100 players pooled 20 days with no lock, plus one review with an open appeal. `openCases(open)` returns the 100
  pooled players and leaves out the review. The reviewer's `GET /api/admin/fairplay/cases?status=open` returns `[]`. Below 100 the
  reviewer still loses one slot for each long-pooled player.
- Scale: the pool sim has about 145 pooled per 6,000 players, 110 of them honest, and about half of those released were still in at 21
  days (`reports/anticheat-pool.md:16-17, :38`). So past roughly 12,000 active players the open list would be all long-pooled players.
  Reviews hold honest players' results (`holdBackDays`), and appeals wait behind them.
- Fix: filter the reviewer's list in SQL before the limit (`openCases(…, { excludeLong: true })`). On the person's page, show the
  long-pooled players as their own block above the list (or at most N of them, with a link to the pool tab), so reviews and appeals
  keep their 100 rows.

**M3. An honest relative's link outlives its reason and comes back right after the automatic release.**
- Where: `packages/server/src/fairplay.ts:367-370` (`LINKED_SQL` never checks that the account it names is still pooled), `:386-405`
  (after any automatic decision, `linkPooled` links again), and `:966` (the crowd's release writes `watch` by `anticheat`).
- Probe P2: a sibling made after Pat's pooling is linked, and one review-level match pools them. The crowd's one look releases them, and
  at their next PLAY they're linked again. Their next review-level match pools them again with `again: true`: a second pooling within
  `againDays`, so no automatic release and at least `personAfterDays` (14) days before a person decides. The PR body's "the crowd's one
  look can still release it" holds only until the next PLAY, so the cost table it gives for honest relatives is too low.
- Probe P3: a person releases Pat as honest, and the sibling stays linked. A review-level crowd match still pools them
  (`acted: "pool"`), for a link whose reason is gone. It lasts until the sibling's watch closes, which is `evidenceDays` (30) after its
  last note.
- Fix:
  - (a) A link lives only while its target is pooled. `LINKED_SQL` can check that the account its line names still has a `pool` case,
    for example `EXISTS (SELECT 1 FROM fairplay_cases pc WHERE pc.status = 'pool' AND ll.reason LIKE '${LINKED} ' || pc.user_id || ':%')`.
    Another way is to have `setCase` write an end line on that account's links when the target leaves the pool.
  - (b) Link once per pooling of the target. `linkPooled` skips an account that already has a link line naming the same target since
    that target's `anticheat_pool.since`, so the crowd's release holds.
  - Add P2 and P3 as tests.

## Should

**S1. The device link catches shared machines the pooled player used long ago.**
- Where: `packages/server/src/fairplay.ts:388-393`.
- The link needs only that the new account was made after the pooling. It doesn't check how recently the pooled account used the device,
  or how many accounts share it. Probe P5: Pat played once from a school or library computer 200 days before being pooled, and every
  account made afterwards that plays there is linked.
- Meanwhile a deliberate evader escapes the device link with a private window (a new cookie). So the link mostly catches people who
  share a browser without knowing it: siblings, classmates, a chess club's laptop.
- Suggest: link only when the pooled account was last seen on the device after, or shortly before, its pooling (for example 30 days),
  and skip a device that more than about 3 accounts have played from. Record the call in the decision note.

**S2. The identity link's "a mailbox is one person's" goes against the project's own record.**
- Where: `docs/decisions/2026-12-02-anticheat-new-account-link.md:5`, against `docs/decisions/2026-10-16-integrity-followups.md:44`,
  which names a cousin's account on the same email.
- A parent who makes each child an account as `parent+kid@…` is a common pattern. Probe P6: an account at `pat+sib@example.com` made
  250 days before Pat's pooling is linked, so its review-level crowd play pools it.
- Suggest: apply the newness rule when the matching identity is a +tag or dot variant rather than the exact email. Or keep the call and
  write down its cost the way the device link's is written.

**S3. A pooled guest who signs up keeps no identity.**
- Where: `packages/server/src/accounts.ts:815`. On a new email the guest row becomes the account in place, so `setCase` never runs
  again and `fairPlayMoves` isn't called.
- Probe P10: a guest is pooled by the crowd, then signs up with a new email. Same id, status `pool`, `fairplay_identities` empty. So a
  `+2` alias of that account isn't linked.
- This is the common path: crowd guests get pooled and then sign up. The PR covers a guest signing in to an existing account. An
  identity added later to a pooled account (adding Google, changing the email) isn't kept either.
- Fix: next to the in-place `UPDATE users SET …`, add `INSERT OR IGNORE INTO fairplay_identities …` when the case is `banned` or
  `pool`, as `fairPlayMoves:261` does. Do the same wherever a pooled account's email or Google id changes.

**S4. The 14-day clock drifts for a pooled guest who signed in.**
- Where: `packages/server/src/admin.ts:98`. `POOLED_SINCE` reads only `action = 'pool'`, but a merged guest's line is `guest pool`
  (`fairplay-schema.ts:223`). So it falls back to `updated_at`, which every note on a pooled case moves forward (`fairplay.ts:557`).
- Probe P8: the pool row's `since` is 30 days ago and a report came 2 days ago. `longPooled` returns `[]`, so the player never reaches a
  person.
- Fix: read the pool's own row first: `COALESCE(ap.since, <log 'pool' or 'guest pool'>, c.updated_at)`. That also lines up with
  `linkPooled`'s `COALESCE(ap.since, pc.updated_at)`.

**S5. An account deleted while pooled leads the open list for good, and the privacy page doesn't say its identity is kept.**
- Probe P9: an account deleted while pooled is first on the open list 400 days later, as `pooledDays: 400`.
- A person can't clear it without losing the evasion catch: every decision except a ban drops its identities (`setCase`). So either
  leave deleted accounts out of `LONG_POOLED` and count them separately in the digest, or give their kept identity a set end.
- The privacy page (`packages/app/src/screens/Legal.tsx:79-80`) says only that a ban's identity outlives the deletion. An account
  deleted while pooled also keeps its identity, with no end (`account-data.ts:22-25`). That predates this PR, but the PR rewrites that
  very sentence (`Legal.tsx:246-247`), so make it true: for example, if you delete your account while we look into it, we keep the
  fingerprint until a person decides, at most N days.

**S6. Three parts of the change pass the tests when they're removed.** I removed each one and ran the PR's tests, then the whole server
suite; everything stayed green.
- `state.person ||` (`fairplay.ts:405`). Without it, every PLAY after a person's Watch writes another "linked…" note and moves
  `updated_at`, so the watch never closes. The person's-Watch test checks only `isLinked`. Pin the log's line count.
- `AND ll.at > COALESCE(c.decided_at, 0)` in `LINKED_SQL`: no test reaches it. P2 would, once M3 is fixed.
- `, live` in `identityOwner`'s `ORDER BY` (`fairplay.ts:228`): no test has a deleted pooled owner and a live pooled owner on one
  identity. A new account with it should go straight to the pool.

## Nits

- **N1.** The PR body's cost line says "one query per PLAY for an account with no case or a watch". It's also every `closed` case.
  The device query reads one index row per account that ever shared any of the player's devices: a school machine with 2,000 accounts
  means about 2,000 covering-index rows and 2,000 primary-key lookups on every PLAY by any of them. I checked the plans with
  `EXPLAIN QUERY PLAN`, before and after `ANALYZE` with 2,000 pooled cases and 22,000 device rows. Every step is an index search, so this
  is fine today. S1's device cap would bound it too.
- **N2.** `fairplay-deep.ts:144-148` evaluates `LINKED_SQL`'s two correlated log lookups twice for every queued row, in the SELECT and
  in the ORDER BY. That's fine, but it could sort by the selected `watched` column.
- **N3.** A pooled cheater's linked accounts share tier 0 with reviews in the crowd's deep queue (newest first, `LIMIT 50`), so many
  linked accounts on one device could crowd out reviews' matches for a day. It's unlikely: an evader avoids the link. S1's device cap
  would close it.
- **N4.** The reviewer's brief (`docs/fairplay-reviewer.md:17-19`) doesn't say that the `open` list leaves out long-pooled players for
  it. Fold this into M1's brief change.

## Looked at and fine

- **Identities and release.** A release, a pool-to-review move and a lifted ban all delete the account's rows (`setCase`), and the PR
  has a test for the release. A ban keeps them, as before.
- **Tells on screen.** None.
  - PLAY's answer, `eligibleForRanked` and `server_wait` are unchanged. `server_wait` is the server's own queue.
  - The data download carries only `banned` and appeals (`account-data.ts:333-344`), so the "linked to pooled account X" line never
    reaches either account.
  - A linked PLAY makes one more D1 read, far under network jitter.
  - The pool's own matchmaking tell is unchanged and already documented.
- **IP addresses** are never used, so the privacy page's "We never keep your IP address" still holds.
- **A guest signing in to an older account.** The merged lines are `guest …`, so the older account isn't linked, and the device link
  sees the account's own creation date. That's correct.
- **The SQL plans.** The device query, `identityOwner`, `LINKED_SQL` and `LONG_POOLED` all use indexes. There's no schema change.
- **The PR's other new tests.** By reading, the reviewer-list filter, the deep queue's at-any-hour clause, the newness rule, the guest
  merge's identities, the order of the long-pooled list and the 1 v 1 tier each have a check that fails without them. The exceptions
  are the three parts in S6.
- **The numbers it cites** match `reports/fairplay.md:54` (4.6 / 17.0 / 35.6 / 98.0) and `reports/anticheat-pool.md:16` (30 games, 6
  days). M3 makes the honest-relative cost higher than the body's estimate.
