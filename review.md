# Delta review: #1169's fix round

Read-only review at the PR's head `458325a2`. I read the fix commit (`c77a547a`, against its main-merge parent `a2fdc713`), the docs
commit (`b01e332d`), the PR body's "Review fixes", and the code around them (`banCheck`, `linkPooled`, `LINK_LIVE`, `setCase`,
`raiseCase`, `actOn`, `crowdPoolAct`, `purgeEvidence`, `decide`, `openCases`, `longPooled`, `fairPlayMoves`, `signIn`, account
deletion, the reviewer's brief and the privacy page).

I re-ran the first review's probes P1-P10 against the new code, and wrote six new probes (`probes/zz-delta-probe.test.ts`). To run
them, copy the file into `packages/server/test/` at `458325a2` and run `npx vitest run packages/server/test/zz-delta-probe`. Each
probe passes, which confirms its finding (D4 prints numbers). I also ran three mutations.

## Verdict

**Ready: no Musts.** Every Must is closed, and each of the first review's probes now fails the way it asked for. The new link rules
can't be dodged any more easily than with the private window the decision note already accepts. They link honest families less than
before, with one exception (S1). The SQL each PLAY runs stays bounded.

- S1 is small and new with this PR: fix it here, or write it down as a follow-up with the retention end the PR body already defers.
- S2 is older than the PR, and it's a follow-up.

## The first review's probes, at the new head

| Probe | Was | Now |
|---|---|---|
| P1, the reviewer's Watch ends the link | `decide(…, "reviewer")` ok | 409, "an account linked to a pooled one is for a person" (M1 closed) |
| P2, the crowd's release undone at the next PLAY | linked again, then a second pooling | not linked again (M3 b closed) |
| P3, Pat released and the sibling stays linked | linked, pooled at review | not linked (M3 a closed) |
| P4, 100 long-pooled push out a review with an appeal | open list was 100 pooled; the reviewer got `[]` | open list `[Rev]`, the reviewer's too (M2 closed) |
| P5, a school machine used 200 days before the pooling | linked | not linked (S1 done) |
| P6, an older `pat+sib@` account | linked | not linked (S2 done) |
| P7, a watch closed on its own | linked again | still linked again (kept on purpose, and tested) |
| P8, the 14 days for a merged guest | never listed | listed at 30 days (S4 done) |
| P9, deleted while pooled, first on the list for good | first | on no list (S5 done) |
| P10, a pooled guest signing up | no identity kept | identity kept (S3 done) |

The three parts S6 named are each tested now, and I checked the `la.since` bound in `LINK_LIVE` as well. With it removed, "a link lives
only while its pooled account is pooled" fails.

## Must

None.

## Should

**S1. A device link to an account deleted while pooled never ends. Nobody is asked about the deleted account, and the reviewer can't
decide the linked one.**
- Where:
  - `packages/server/src/account-data.ts:356-364`: an account deleted while pooled keeps its case at `pool`, its pool row and its
    device markers.
  - `packages/server/src/fairplay.ts:421-427`: the device read joins any `pool` case, deleted or not.
  - `fairplay.ts:374-377`: `LINK_LIVE` needs only that the named case is still `pool`.
  - `packages/server/src/admin.ts:112-113`: the S5 fix takes deleted accounts off the long-pooled block and the digest.
- How it fails, probe D1: Pat is pooled, then deletes the account. A sibling's account is made afterwards on the family tablet, and it's
  linked. A year later, after ten automatic closings, each followed by a new link (eleven link lines), it's still linked.
  - `decide(kid, "watch", "reviewer")` answers 409.
  - `longPooled` and the digest leave Pat out.
  - The sibling's first review-level crowd match pools them.
- So the PR body's bounds don't hold here: "after 14 days a person" and "when the pooled player is released, the relative is anyone
  again". The sibling's watch comes back to the person's open list every 30 days, marked "linked". Nothing ever ends the link, so nobody
  decides it. Before the fix round, the reviewer's routine Watch ended it (M1). Before S5's fix, the deleted account at least led the
  open list.
- It's the same gap the PR body leaves for later as retention: "an end date for a deleted pooled or in-review account's kept identity".
  Here the kept device markers also drive links, with no end.
- Fix, either of these:
  - (a) End a link to a deleted target after `personAfterDays`. In `LINK_LIVE`, require that the named account still exists, or that its
    `account deleted` line is less than `personAfterDays` old. In `linkPooled`, require the same.
  - (b) List deleted pooled accounts that a live link names in the long-pooled block, so a person decides them. A person's decision
    releases them and drops their identities and links.
  - (a) is a few lines and keeps the catch for an evader who deletes and starts again on the same tablet. That's when it matters most.
- Add D1 as a test.

**S2 (older than the PR). 500 watches updated more recently push a review with an open appeal off the open list.**
- Where: `packages/server/src/admin.ts:154` (`ORDER BY long DESC, c.updated_at DESC LIMIT 500` in SQL) and `:191` (the priority
  sort runs after that cut). On main it's the same: `ORDER BY c.updated_at DESC LIMIT 500`, then the sort.
- Probe D6: a review with an open appeal, updated 3 days ago, plus 500 watches updated since. `openCases(open)` returns 100 watches and
  leaves out the review.
- This is M2's harm by another route. Every report opens a watch, and watches close only after 30 quiet days. At the pool sim's scale,
  roughly 12,000 players or more, 500 open watches is likely. The PR's fix line says reviews and appeals keep their place, but this
  limit can still drop them, for the person and for the reviewer.
- Fix: put the priority in the SQL `ORDER BY` (appeal, then review, then watch, then `updated_at`) before `LIMIT 500`, or select
  reviews and appeals without the limit. A follow-up is fine.

## Nits

- **N1. The Google-email path of `keptIdentities` has no test.** `accounts.ts:811` keeps a pooled account's identities when a Google
  sign-in brings it an email. I replaced it with a plain `return (await getUser(…))!` and all 208 tests in `engine-pool`, `accounts`,
  `fairplay*` and `account-data` passed. It's rare, since a Google-made account takes its email at creation. Add one line to S3's test:
  a pooled account with a Google id and no email signs in with Google, and its email row is kept.
- **N2. A linked account in review is off the reviewer's list too, and its results stay held until a person looks.** Probe D2: reports
  move a linked account to review. `openCases(…, { reviewer: true })` leaves it out (`LINK_LIVE` ignores the status), and `decide`
  answers 409. That fits "a linked case is a person's". But M1's reason, a Watch made before any evidence, doesn't apply to a review,
  and a review holds results (`holdBackDays`). Either keep it and say so in the reviewer's brief, or limit the reviewer's exclusion to
  `LINKED_SQL` (watch only).
- **N3. A relative pooled through a link stays pooled after Pat's release, and the pooling doesn't name Pat.** `fairplay.ts:933`
  writes `level review (linked to a pooled account): …` without the target's id. When a person releases Pat as honest, nothing points
  to the accounts pooled through Pat, and they wait for their own crowd look or 14 days. The PR body's "When the pooled player is
  released, the relative is anyone again" holds only for a relative who hasn't been pooled yet. Naming the target in that reason (and
  perhaps listing such accounts on the target's case page) is enough.
- **N4. An account made during Pat's first pooling isn't linked to Pat's second.** This is deliberate, and the M3 a test asserts it:
  "Alt, older than that pooling, isn't linked anew". The cost: a cheater whose main account the crowd's look wrongly released keeps a
  free alt when the main is pooled again (`again`, a person's). If the newness rule read the first pooling within `againDays`, it
  would catch that alt. An honest sibling from the first pooling would then be linked again too, so it's a call. Write it down either
  way.
- **N5 (older than the PR). An older `+tag` account of an account deleted while pooled goes straight to the pool, with no mode.**
  Probe D5: `pat+sib@`, made 250 days before the pooling, is pooled the moment Pat deletes the account (`fairplay.ts:341`, the same on
  main). With no mode, there's no crowd look, and only a person releases it. S2's call, that families share mailboxes, applies here
  even more, since this path pools rather than links. Apply the same newness rule, and link (or review) an older account rather than
  pool it.

## Looked at and fine

- **Dodging the new rules.**
  - *The device cap.* An evader's third new account on one device isn't linked, and the decision note says so. Two throwaway accounts
    first, or three accounts on the device before the pooling, do the same. A private window does it with less effort, so the cap
    loses nothing.
  - *Recency.* It reads the pooled account's own `last_seen`, which the evader can't move back.
  - *The newness rule.* A `+tag` alt made before the pooling isn't linked, as the device rule already treated older accounts. It's
    written down.
  - *Once per pooling.* A linked alt released by the crowd's look goes onto the closer watch (`RELEASE_WATCH`), so one match at the ban
    bar pools it again. That's the general release, nothing new for links.
  - *Waiting it out.* A watch that closes on its own is linked again at the next PLAY (P7).
  - *Signing a linked guest in to an older account* drops the link, as the first review found, and the older account isn't linked
    again.
  - *A pooled guest signing in to an account.* The link dies with the guest's id, and comes back at the next PLAY against the account,
    because the pool row's `since` is copied (`fairplay-schema.ts:239-246`).
- **Honest families.** Apart from S1, the fix round links fewer of them.
  - A school or club machine and old devices link nobody.
  - An older `+tag` account isn't linked.
  - A link ends when the pooled account leaves the pool.
  - The crowd's release holds.
  - A linked watch sorts below reviews and appeals in the person's list.
- **The SQL's cost per PLAY.** Probe D4 ran with 2,000 pooled cases, 22,000 device rows, a school device with 3,000 accounts and
  20,000 log lines, after `ANALYZE`.
  - A PLAY by an account with no case runs 5 queries, one more than before the PR. A pooled identity adds one, and a found link adds
    the state read.
  - Every step in the plans is an index search. The cap's `NOT EXISTS … LIMIT 1 OFFSET 3` runs as a correlated subquery at the outer
    device loop, before the other accounts are read.
  - The device read took 0.078 ms on the school device and 0.079 ms on a 1-account device, so it doesn't grow with a device's
    accounts.
  - `LINK_LIVE`'s target join is an index search on `fairplay_cases`, through the `substr` expression.
  - The reviewer's open list with `NOT LINK_LIVE` over 5,000 watches took 33 ms, and it runs on the admin page, not on PLAY.
- **Privacy.** A pooled account's identities are kept only while it's pooled:
  - `setCase` deletes them on every way out but a ban.
  - `keepIdentities` writes only while the case is `banned` or `pool`.
  - A guest merge keeps them only for a pooled or banned account.
  - No path moves a case's status without `setCase`; only `purgeEvidence` closes cases, and it uses `setCase`.
  - The data download still carries only `banned` and appeals.
  - The privacy page's two new lines are true for live accounts. "While we look into your account" stretches for an account deleted
    while pooled, since nobody looks any more, which is S1 and the deferred retention end.
- **M1's wiring.**
  - The reviewer's filter is in SQL before the limit.
  - `decide`'s 409 comes before the deleted-account check.
  - The person's list marks the case "linked".
  - The reviewer's brief has both lines (N4 of the first review is folded in).
  - Once the target is released, the reviewer may decide the case again, and a test shows it.
- **`LINK_TARGET` parsing.** Ids never contain `:`, and every link line has one after the id. A line without one yields `" "` and
  matches nothing.
- **Tests.** I mutated `LINK_LIVE`'s `la.since` bound and the test suite caught it. Removing `'guest pool'` from `POOLED_SINCE`'s log
  fallback can't fail a test, because the pool row's `since` is read first and every pooled account has a row or adopts one. That's
  fine.
- **CI at `458325a2`.** `unit` passed. The e2e `chess (1)` and `plan` jobs were still queued when I looked.
