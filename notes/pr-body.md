## AntiCheat: a pooled player's new account is linked, and nobody sits pooled forever (Fable 1.4 and 2)

From Fable's whole look at AntiCheat (`review/fable-anticheat-whole`, items 1.4 and 2). **Lane: full** (fair play and stored identities). Add the `full-e2e` label; the diff touches shared foundations, so the whole suite runs anyway.

### What changed
**1.4, a new account when pooled.**
- A pooled account's sign-in identities (hashed email and Google id, as a ban keeps them) are now kept while it's pooled, and removed on release (`setCase`). A pooled guest who signs in to an account brings this with it (`fairPlayMoves`).
- `banCheck` (PLAY, a lobby's hello, the Hidden Boss's door, friends' routes) links an account or guest made after the pooling to the pooled account (`linkPooled`) when:
  - it played from a device the pooled account played from within 30 days of its pooling, or after, and 3 accounts or fewer have played from that device;
  - or it has a variant of the pooled account's email, such as `pat+2@…`.
- A linked account starts at watch by "evasion", with a line "linked to pooled account …". Nothing it sees changes.
- A link is to one pooling: it ends when the pooled account leaves the pool or a person decides on the linked account, and an account released from the pool since its link isn't linked to that pooling again. A linked case is a person's: the reviewer neither sees it in its open list nor can decide it.
- While linked (`LINKED_SQL`), every game is deep-checked first:
  - 1 v 1 sides wait at tier 0 (core `duelDeepTier`'s new `linked`);
  - every crowd match is queued and read at any hour, in full, as a review's.
- The crowd's review level now pools a linked account (mode "crowd", so the crowd's one look can still release it). 1 v 1's review level already pooled anyone, so "pool it on the first review-level read" needed nothing new there.
- An account deleted while pooled still sends a new account with its identity straight to the pool, as before.

**2, pooled with no end.**
- New setting `FAIRPLAY.anticheat.personAfterDays: 14`.
- A pooled player with no lock that long is listed in the review page's own block above the cases, the longest pooled first: "Pooled 14 days or more, no lock: a person decides" (`longPooled`; 20 shown, then a link to the pool tab). The open list itself is unchanged, so they never push reviews and appeals off it.
- The morning digest counts and links them.
- Nobody is released automatically.

### Calls I made (decision notes `2026-12-02-anticheat-new-account-link.md`, `-pooled-no-end.md`)
- **A link needs an account made after the pooling**, by device or by email. Families share devices and mailboxes, so an older account on the same tablet, or a parent's `+kid` account, is never linked.
- **A device links only when it's the pooled player's own device now** (used within 30 days of the pooling, 3 accounts or fewer on it), so a school's or club's machine links nobody.
- **A link is to one pooling, and a linked case is a person's.** A person's decision ends it for good; the reviewer can't decide one.
- **Network (IP): not used at all.** Addresses are shared (a phone carrier can put thousands of people behind one) and change with a VPN, so they're poor evidence either way. Using them would also break the privacy page's "We never keep your IP address".
- **Ranked 1 v 1 only after N unranked games: not built.** A gate that only linked accounts meet is a tell. Gating every new account would change the front door for everyone, which is Eric's call. It's in fairplay.md's open items.
- **14 days** is about twice the median honest release (6 days, reports/anticheat-pool.md).

### What it costs an honest relative (estimated, no sim run)
A new account made on a pooled player's device while they're pooled is pooled where it would have gone to a person, if its crowd play reaches the review level. In the crowd sim, that happens to 4.6, 17.0, 35.6 and 98.0 honest players per 1,000 within 5 matches at 1,500, 2,000, 2,400 and 2,700 (reports/fairplay.md). The report says the sim's honest players read as more engine-like than real players, so these numbers are an upper bound. Once pooled, they get the crowd's one look, and if it releases them they stay released (the link isn't made again for that pooling); after 14 days a person. When the pooled player is released, the relative is anyone again. Their 1 v 1 play is unchanged, since 1 v 1's review level already pools everyone. No bar or threshold moved, so no sim was run.

### Stored data
There's no schema change. `fairplay_identities` now also holds pooled accounts' rows, written as they're pooled and deleted on release. New SQL reads use existing indexes: `fairplay_devices` (device, user_id) and user_id; `fairplay_log` (user_id, at); `anticheat_pool` by key. `banCheck` adds one query per PLAY for an account with no case, a watch or a closed case (two with a pooled identity), plus one more when it finds a link. The device read stops at a device more than 3 accounts have played from, so a busy machine costs a few index rows.

### Player-visible
The privacy page's fair play line now reads: "If you're banned, or while we look into your account, a fingerprint of your email or Google id, so a new account made with it can't be used to get around our decision." Its "Deleting your account" line now reads "If fair play has acted on your account (it's banned, or we're looking into it), …" (was "banned or under review"), so it covers an account deleted while pooled without naming the pool. Nothing else changes for players.

### Checks changed (old → new)
- `packages/anticheat/test/duel-fairplay.test.ts`, "reported games and a watched player's new games, …" → "reported games, a linked account's and a watched player's new games, …". The test is otherwise as before, plus one expectation: a linked side is at tier 0.
- Added in `engine-pool.test.ts`, "a pooled player's new account (Fable 1.4)":
  - a device-linked new account starts at watch and is linked once; a quiet match is queued; one review-level match pools it with no email;
  - a +tag email on another device is linked; the identity is gone after release;
  - a pooled guest's sign-in keeps the account's identity;
  - an honest new account on a new device, and an older account on the shared device, are left alone (review, not the pool);
  - a person's Watch ends the link.
- Added in `engine-pool.test.ts`, "nobody sits pooled forever (Fable 2)": the open list's order (20 days, then 14, then a review with an appeal; 13 days and locked players left out), the label, the reviewer's list and the digest.
- Added: `fairplay-deep.test.ts` (a linked account's quiet match is read at peak hours, in full) and `fairplay-duel-detection.test.ts` (a linked account's games wait at tier 0; a new account's at tier 2).
- None removed. I checked that each new test fails without the change it guards: the link, the review-level pooling, the deep queue, the newness rule, keeping identities, the guest merge, the open list, its order, locked players left out, the digest, the crowd deep order and the 1 v 1 tier.

### Tests run
`npm run typecheck`; `vitest run packages/anticheat packages/server` (128 files, 2,113 tests passed); app `handbook.test.ts`.

### Note
#1157 (Fable's first change) is open and also touches `settings.ts` (`FAIRPLAY.anticheat`) and `duel-fairplay.ts`. Any conflict should be next-door lines only.

### Review fixes (the review at `acb10a62`: `review/anticheat-evasion`, review.md)
- **M1, the reviewer's Watch ended every link** → a case with a live link (`LINK_LIVE`) is a person's: the reviewer's open list leaves it out in SQL, `decide` answers the reviewer 409 ("an account linked to a pooled one is for a person"), and `docs/fairplay-reviewer.md` says so (with N4). The person's list marks it "linked". Once the pooled account is released the reviewer may decide it again.
- **M2, long-pooled players pushed reviews and appeals off the open list** → the open list is reviews, watches and appeals again, for the person and the reviewer; the long-pooled are the page's own block above it (20, then "N more: the pool tab"). The reviewer's filter is in SQL before the limit.
- **M3 a, a link outlived its reason** → a link lives only while the account it names is pooled, and only for that pooling (`LINK_LIVE` joins the named account's case and its pool row's `since`). P3 is a test, plus Pat pooled again.
- **M3 b, the crowd's release was undone at the next PLAY** → an account released from the pool since its link to a pooling isn't linked to that pooling again. A watch that closed on its own (30 days with nothing new) is linked again, so waiting doesn't end a link (P7 kept as a test). P2 is a test.
- **S1, device recency and a cap** → done: `FAIRPLAY.anticheat.link` = `{ deviceRecentDays: 30, deviceAccounts: 3 }`, the reasons in the decision note. Also bounds N1's read and N3's deep queue.
- **S2, "a mailbox is one person's"** → changed: an identity link needs an account made after the pooling, as the device link does. (A live pooled account's exact email and Google id are its own, so an identity link is always a variant.) An account deleted while pooled still sends its identity straight back to the pool.
- **S3, a pooled guest signing up kept no identity** → fixed: `keepIdentities` (fairplay-schema.ts, shared with `fairPlayMoves`) runs where a guest signs up in place and where Google brings an email to an account.
- **S4, the 14 days drifted for a merged guest** → `POOLED_SINCE` reads the pool row's `since` first, then a "pool" or "guest pool" line.
- **S5, a deleted pooled account led the list for good** → left out of the long-pooled block and the digest (no one to decide for), and the privacy page's deletion line now covers it. Not done: an end date for a deleted pooled or in-review account's kept identity. That's a retention rule with a new purge, and it predates this PR; it's a follow-up for the director.
- **S6, three parts untested** → tests: the person rule (no line after a person's Watch), the `decided_at` bound (the crowd's release), and a deleted pooled owner counted before a live one on one identity.
- **N2** → done (the deep queue sorts by its `watched` column). **N1, N3** → bounded by S1's cap. **N4** → in M1's brief change.

Checks changed (old → new):
- `engine-pool.test.ts`, "nobody sits pooled forever": "… first in the review page's open list, the longest first, "pooled N days, no lock" …" → "… the review page's own block above the cases, the longest first …": the open list is now `[Rev]` only, the block lists Long then Just with days and reasons, and `longPooled` returns names and reasons.
- `engine-pool.test.ts`, "a person's decision ends the link for good": one more expectation (the log has only the two lines after a later PLAY).
- `engine-pool.test.ts`, the helper `pooledPat` takes when Pat last used the device; Pat is now 300 days old (was 30).
- `fairplay-duel-detection.test.ts`, "an account linked to a pooled one …": the link names a real pooled account (was the made-up "someone", which M3 a rightly ends).
- Added in `engine-pool.test.ts`: the linked case is a person's (M1, P1); the link ends with the pooling, pooled again too (M3 a, P3); linked once per pooling, a closed watch linked again (M3 b, P2, P7); recency and the cap (S1, P5); an older +tag account (S2, P6); a pooled guest signing up (S3, P10); a deleted pooled owner first (S6); 101 long-pooled players and a review with an appeal (M2, P4); the days from the pool row (S4, P8); a deleted pooled account (S5, P9).
- None removed. Each new check fails without its fix: I removed each fix in turn (15 mutations, the decided_at bound and the person rule included) and the tests caught every one.

Tests run for the fixes: `npm run typecheck`; `vitest run packages/server packages/anticheat` (128 files, 2,127 tests passed).

---
_Generated by [Claude Code](https://claude.ai/code)_
