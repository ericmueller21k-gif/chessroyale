Fair play without an engine: three changes, one commit each, one commit for the review's fixes (`5d69dcd06`), and one for the pairs tab's follow-up (`076be798f`). Full lane (`full-e2e`).

## What changed

1. **Opponents who stayed (`fb7f5fac4`).** The 50 v 50 daily limit on small matches (#2003) now counts the real opponents who were still in, or cut by the rules, when a player's own match ended. Someone who resigned, was away, went AFK or was kicked before that no longer makes a match big. New column: `results.rp_stayed`. Older rows have none and count as they did.
2. **One-sided pairs (`521733dba`).** The review page gets a `pairs` tab: two accounts with 15 or more rated 1 v 1 games against each other in 30 days, where one won 70% or more and 3 standard deviations above what the ratings said. Shown only: it opens no case and sets no level.
3. **Shared device (`80e43f42c`).** Two accounts that both played from one device in the last 30 days don't count as each other's opponents for the 50 v 50 rank, the same as two in one party. Everyone else still counts for both. A result that lost points keeps the accounts left out (new column `results.rp_apart`), so after a ban Rank Protection doesn't pay back points that were never lost to that player.
4. **The review's fixes.** F1: the lobby tells each person whether the match counts for them, where it gave everyone one answer. F2: Rank Protection reads what the match did, where it read the devices again after the ban.
5. **The pairs tab's follow-up (`076be798f`).** A second list shows one account that gains from several: 3 or more others, each with 7 or more games against it, 2 standard deviations above what the ratings said. A "Looked at" button takes a row off until the games after it are one-sided by themselves. New table: `fairplay_looked` (the accounts, the last game seen, the admin), deleted with either account. New address, admins only: `POST /admin/fairplay/looked`. Each list reads its own pairs, and the page says when a list had more.

## What players see

- No new text or screens. The end page's line about the daily limit can now also show after a 50 v 50 that began with 10 or more real opponents and ended with fewer.
- Two people on one device, such as a family, no longer move each other's 50 v 50 rank. If they are the only real players, the match moves no rank. Each person is told for themselves whether the match counts, so the queue's "Unranked match" and the Resign window's cost are right for each. Nobody is flagged or told.

## Checks changed, old → new

- `mode-ranks.test.ts` (core): a 50 v 50's rank change equals the earlier result → equals it plus `stayed: 9`.
- `account-data.test.ts`: the list of `results` columns → the same list plus `rp_stayed` and `rp_apart`.
- `purchases.test.ts`: kept results compared with the older empty columns → plus `rp_stayed: null` and `rp_apart: null`.
- `mode-ranks-store.test.ts`: finds the small-match query by `rp_opponents <` → by `rp_opponents)`, as the query changed.
- `resign.test.ts` (guards the AFK rule in `docs/rules/eric.md`): one test added and its imports. No existing check changed.
- `account-data.test.ts` and `permissions-table.ts` (the pinned lists): the new table and the new address are added.
- No check was removed. New tests: `pairs.test.ts`, `fairplay-pairs.test.ts`, and one or more in `mode-ranks`, `mode-ranks-store`, `resign`, `lobby-do-mode-ranks` and `rank-protection`.

## Decisions

- `docs/decisions/2027-01-01-opponents-at-the-end.md`: places say who left first. Rank points, the hidden rating and Rank Protection still use every opponent.
- `docs/decisions/2026-12-31-one-sided-pairs.md`: why 70%, with the simulation in `reports/one-sided-pairs.md`.
- `docs/decisions/2027-01-01-pairs-many-and-looked.md`: why these bars, and what is still missed. Simulated honest accounts are listed at most 1.63% of the time.
- `docs/decisions/2026-12-31-shared-device-50v50.md`: 30 days is the Weekly Cup's number. The accounts left out aren't in the data download, and a deleted account is taken out of them.

## Tests

On `6b7df7acf`, with main at `79847e82f` merged in: server 4,365, core, anti-cheat, sim and chess 3,751 (2 skipped), app 5,708 (4 skipped) passed, and the typecheck is clean. `e2e/matchmaking.spec.ts` on the phone project passed (7) on `5d69dcd06`, before the pairs follow-up and this merge. The rest of the e2e suite hasn't run yet. The merge kept both sides in four files where #2015 and this branch each added a table, its account data or an export.

https://claude.ai/code/session_01JuCWRs42FjvAVhBM1dZM31
