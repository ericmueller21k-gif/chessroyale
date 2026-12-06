# Delta review: PR #1290's fix round (country flags)

Reviewed Dec 6, 2026: `9b7ee27c..61b2aedc` (commits 59ffa1d0, 4adc5f4f, 61b2aedc), against `notes/review-country-flags.md`. Effort
high, read-only.

**Verdict: MERGE.** Every major and minor is fixed as the review asked, with the tests it asked for. Nothing new is broken. Two nits,
neither blocking. CI on `61b2aedc`: `check` (unit, chess, typecheck) green; e2e 14 of 15 shards green, shard 6 still running when I
finished, so read the `result` job before merging.

What I ran: old `profileOf` (from `9b7ee27c`) against new over all 200 names in `scripts/residents/names.json`, through Node's type
stripping (this container has no `node_modules`): **identical** (`JSON.stringify` equal). Over the same 200, `residentCountry` gives
28 countries: US 83, IN 18, CA 12, AU 11, GB 10, … (matches the fix round's figures). No other tests were needed: CI's `unit` job
ran the new ones.

## Findings checked

- **M1, residents' flags: fixed, and safe.**
  - *No resident's profile changes.* Core's `hashString` is the same FNV-1a (`0x811c9dc5` = 2166136261, `0x01000193` = 16777619).
    `residentRegion` uses `weightedIndex`, which is `drawShare` step for step: one `rng()`, the same total and region order, and the same
    `< 0` test. So the region draw takes the same single number from the stream, and every later draw in `profileOf` is unchanged.
    Confirmed by the 200-name comparison above. `seedOf` and `ratingOf` now use core's `hashString`; nothing else imported it from
    `profiles.ts`.
  - *The country is drawn from the same region as the hours.* `residentCountry` reruns `residentRegion` on `mulberry32(residentSeed(name))`
    and then draws the country from a separate stream (`resident-country:`), so the profile's stream is untouched. The program's names
    all pass `cleanName` unchanged (`residents-program.test.ts:26`), so the route's `residentCountry(cleanName(body.name))` is the
    program's `residentCountry(p.name)`.
  - *It's saved before the first GET `/api/me`.* `resident.ts:95-103`: the route, then `/api/me`, and `/api/me` is the program's only
    call to it. The route's UPDATE (`residents.ts:458`) runs after `residentAccount` and `residentLabel` and before the ban check and the
    session. Any failure before or in it returns a non-200, and the program stops before `/api/me`. A banned resident still gets its
    country, which does no harm.
  - *The host's country is never saved.* Only `profile` (GET or POST `/api/me`) writes a guessed country (`accounts.ts:1601`), and it
    runs only while the row has none. The route fills that first. No resident has a country today (the columns aren't on main yet), so
    no old host country needs fixing. Existing residents get theirs at their next sign-in (tested).
  - Docs: `fairplay.md` "Residents" and the decision note have the line.
- **M2, the guest merge: fixed.** `accounts.ts:1023-1024`, in the one batch, after `stillSo` and before `DELETE FROM users WHERE id = ?`
  (the guest). Parameters are in the right order: `flag_off` gets `(owner, guest)` and `country` gets `(guest, owner)`. If the guard
  fails, the whole batch rolls back. A self-referencing subquery in an UPDATE is plain SQLite. This is the only place a guest merges into
  an account (the one other `DELETE FROM users` is Delete account). The test covers the review's case, an account with no country,
  and an account already off. One limit: an account that is off stays off even when the guest turned the flag on (0). That matches
  the review's "an opt-out always carries".
- **M3, the font: fixed.** The `vite.config.ts` filter matches Vite's hashed name (`[\w-]+` covers the hash's `-` and `_`), and its
  comment matches the others. The fix round checked the built `sw.js` (0 matches).
- **M4, the legal basis: fixed as the review proposed.** The decision note has the reasoning (Art. 6(1)(f), weighed against
  Art. 25(2)) and names "off by default for EU and UK" as Eric's to approve. The policy's "Why we're allowed to" lists the flag among
  the legitimate interests, and "Object or restrict" (`Legal.tsx:396`) already covers objecting.
- **m1: fixed.** `UPDATE … SET country = COALESCE(country, ?) WHERE id = ? RETURNING country` through `first` (D1's `.first()` returns
  the RETURNING row, and the code already does this at `accounts.ts:1181/1229/1264` and `boss-tokens.ts:181`). It returns the stored
  country, so a load that lost the race shows the winner's. A missing row returns null and leaves `country` null. A write error is
  caught and logged, as before. The UPDATE now writes the row even when another load got there first, which costs nothing (it only runs
  when the read found no country).
- **m2: fixed** with the review's wording, in both places.
- **m3: fixed.** hub.md's order matches `Settings.tsx` (InstallCard's THE APP, then THEME … 1 V 1 · SQUADS · CHAT · QUICK CHAT ·
  FriendSettings · HOW TO PLAY · HELP · ACCOUNT · EMAIL · TESTING).
- **Nits: all fixed.** The Settings doc comment is above `SettingsScreen` again. For `saveFlag` I traced four cases: both changes fail
  (back to before the first), the first saves and the second fails (back to the first's server answer), the first fails and the
  second saves (the second's answer), and a sign-out mid-save (`flagPending` drops before the early return). The license file says
  TalkJS made the font. "grays" is used in the PR's new text; the "greyed" left in `Settings.tsx:316-319` was there before.

## New text

American English throughout; no British words in the added lines. The privacy and Settings lines follow `docs/rules/writing.md`
(whole sentences, no aside in parentheses, no tag-on fragments).

## Nits (optional, a follow-up or not at all)

- **n1. Every resident shows a flag.** `flag_off` is never set for residents, while some real players will turn theirs off. In the
  silent pool this tells nobody they're pooled, because a missing flag points to a person, not to the pool. If fair play wants it, a
  small share of residents (say 5%, drawn from the name like the country) could save `flag_off = 1` in the same route statement. Not
  needed now.
- **n2. A few added lines are much longer than their neighbors:** `Legal.tsx:314-315` (175 characters), the decision note's "Guests"
  line (217), and hub.md's EMAIL line (170). They are prose, nothing else depends on them, and they can be rewrapped at any later touch.
