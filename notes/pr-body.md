## AntiCheat: a pooled player's new account is linked, and nobody sits pooled forever (Fable 1.4 and 2)

From Fable's whole look at AntiCheat (`review/fable-anticheat-whole`, items 1.4 and 2). **Lane: full** (fair play and stored identities). Add the `full-e2e` label; the diff touches shared foundations, so the whole suite runs anyway.

### What changed
**1.4, a new account when pooled.**
- A pooled account's sign-in identities (hashed email and Google id, as a ban keeps them) are now kept while it's pooled, and removed on release (`setCase`). A pooled guest who signs in to an account brings this with it (`fairPlayMoves`).
- `banCheck` (PLAY, a lobby's hello, the Hidden Boss's door, friends' routes) links two kinds of account to a pooled one (`linkPooled`):
  - an account or guest made after the pooling that played from a device the pooled account played from;
  - any account with a pooled account's normalized email or Google id, such as `pat+2@…`.
- A linked account starts at watch by "evasion", with a line "linked to pooled account …". Nothing it sees changes.
- While linked (`LINKED_SQL`), every game is deep-checked first:
  - 1 v 1 sides wait at tier 0 (core `duelDeepTier`'s new `linked`);
  - every crowd match is queued and read at any hour, in full, as a review's.
- The crowd's review level now pools a linked account (mode "crowd", so the crowd's one look can still release it). 1 v 1's review level already pooled anyone, so "pool it on the first review-level read" needed nothing new there.
- An account deleted while pooled still sends a new account with its identity straight to the pool, as before.

**2, pooled with no end.**
- New setting `FAIRPLAY.anticheat.personAfterDays: 14`.
- A pooled player with no lock that long goes to the top of the review page's open list, the longest pooled first, labeled "pooled N days, no lock: a person decides" (`openCases`, `longPooled`).
- The morning digest counts and links them.
- Nobody is released automatically. The automated reviewer's open list leaves these players out, because it can never decide a pooled case.

### Calls I made (decision notes `2026-12-02-anticheat-new-account-link.md`, `-pooled-no-end.md`)
- **A device link needs an account made after the pooling.** Families share devices, so an older account on the same tablet is never linked. An identity link has no age limit, because a mailbox belongs to one person.
- **A person's or the reviewer's decision ends the link for good.** After that, a person decides.
- **Network (IP): not used at all.** Addresses are shared (a phone carrier can put thousands of people behind one) and change with a VPN, so they're poor evidence either way. Using them would also break the privacy page's "We never keep your IP address".
- **Ranked 1 v 1 only after N unranked games: not built.** A gate that only linked accounts meet is a tell. Gating every new account would change the front door for everyone, which is Eric's call. It's in fairplay.md's open items.
- **14 days** is about twice the median honest release (6 days, reports/anticheat-pool.md).

### What it costs an honest relative (estimated, no sim run)
A new account made on a pooled player's device is pooled where it would have gone to a person, if its crowd play reaches the review level. In the crowd sim, that happens to 4.6, 17.0, 35.6 and 98.0 honest players per 1,000 within 5 matches at 1,500, 2,000, 2,400 and 2,700 (reports/fairplay.md). The report says the sim's honest players read as more engine-like than real players, so these numbers are an upper bound. Once pooled, they get the crowd's one look, and after 14 days a person. Their 1 v 1 play is unchanged, since 1 v 1's review level already pools everyone. No bar or threshold moved, so no sim was run.

### Stored data
There's no schema change. `fairplay_identities` now also holds pooled accounts' rows, written as they're pooled and deleted on release. New SQL reads use existing indexes: `fairplay_devices` (device, user_id) and user_id; `fairplay_log` (user_id, at); `anticheat_pool` by key. `banCheck` adds one query per PLAY for an account with no case or a watch, plus one more when it finds a link.

### Player-visible
The privacy page's fair play line now reads: "If you're banned, or while we look into your account, a fingerprint of your email or Google id, so a new account made with it can't be used to get around our decision." Nothing else changes for players.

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

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRvLmAK8rdwCxmaGBMz
