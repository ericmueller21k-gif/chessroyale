Fair play without an engine: three changes, one commit each. Full lane (`full-e2e`).

## What changed

1. **Opponents who stayed (`fb7f5fac4`).** The 50 v 50 daily limit on small matches (#2003) now counts the real opponents who were still in, or cut by the rules, when a player's own match ended. Someone who resigned, was away, went AFK or was kicked before that no longer makes a match big. New column: `results.rp_stayed`. Older rows have none and count as they did.
2. **One-sided pairs (`521733dba`).** The review page gets a `pairs` tab: two accounts with 15 or more rated 1 v 1 games against each other in 30 days, where one won 70% or more and 3 standard deviations above what the ratings said. Shown only: it opens no case, sets no level and stores nothing.
3. **Shared device (`80e43f42c`).** Two accounts that both played from one device in the last 30 days don't count as each other's opponents for the 50 v 50 rank, the same as two in one party. Everyone else still counts for both. When a player is banned, Rank Protection leaves out accounts that shared a device with them, in matches played since this rule.

## What players see

- No new text or screens. The end page's line about the daily limit can now also show after a 50 v 50 that began with 10 or more real opponents and ended with fewer.
- Two people on one device, such as a family, no longer move each other's 50 v 50 rank. If they are the only real players, the match moves no rank. Nobody is flagged or told.

## Checks changed, old → new

- `mode-ranks.test.ts` (core): a 50 v 50's rank change equals the earlier result → equals it plus `stayed: 9`.
- `account-data.test.ts`: the list of `results` columns → the same list plus `rp_stayed`.
- `purchases.test.ts`: kept results compared with the older empty columns → plus `rp_stayed: null`.
- `mode-ranks-store.test.ts`: finds the small-match query by `rp_opponents <` → by `rp_opponents)`, as the query changed.
- `resign.test.ts` (guards the AFK rule in `docs/rules/eric.md`): one test added and its imports. No existing check changed.
- No check was removed. New tests: `pairs.test.ts`, `fairplay-pairs.test.ts`, and one or more in `mode-ranks`, `mode-ranks-store`, `resign`, `lobby-do-mode-ranks` and `rank-protection`.

## Decisions

- `docs/decisions/2027-01-01-opponents-at-the-end.md`: places say who left first. Rank points, the hidden rating and Rank Protection still use every opponent.
- `docs/decisions/2026-12-31-one-sided-pairs.md`: why 70%, with the simulation in `reports/one-sided-pairs.md`.
- `docs/decisions/2026-12-31-shared-device-50v50.md`: 30 days is the Weekly Cup's number. A device read that fails leaves nobody out.

## Tests

On `80e43f42c`: server 4,212, core and anti-cheat 875, app 5,694 (4 skipped) passed, and the typecheck is clean. No e2e has run yet: this PR's own run is the first.

https://claude.ai/code/session_01JuCWRs42FjvAVhBM1dZM31
