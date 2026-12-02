# Delta 3 review: #1143, Rank Protection fitted to the final AntiCheat (`e3ee7e8a..e76307d8`)

Read-only, full lane, xhigh. **Verdict: merge after R1, which is one line and a test. N1 and N2 can follow.** The typecheck is green at
e76307d8, and the eight touched test files pass (164 tests: server `rank-protection`, `duel-queue`, `account-data`, `engine-pool`,
`fairplay`, `fairplay-duel` and `fairplay-admin`, plus core `ranked`).

## Checked and fine

- **The merge (6ce337a3).** I redid it from both parents (it has two merge bases, c003ae75 and ae8f0694). Every auto-merged file matches
  the commit except `duel-queue.test.ts`, which had to drop `FAIRPLAY` and `residentAfterMs` because #1139 removed that setting. Its wait is
  now 25 s, and it expects the same pairs. All eight conflicts keep both sides:
  - `fairplay-pool.ts` is #1139's byte for byte. #1143's only change there was the in-batch snap read, and #1139's `closePool` already
    has it.
  - `fairplay.ts` keeps `listOwed` and `forgetOwed` and takes #1139's imports. `banEvent` and `poolOf` went with their callers.
    `listOwed` is still in `setCase`'s update or insert batch, ahead of `closePool`.
  - `fairplay-schema.ts` has one `anticheat_events_user` index, #1139's `anticheat_events_opp`, the `rank_protection` table and its
    indexes, and both sides' `fairPlayMoves` lines (including #1139's `now`).
  - `queue.ts` keeps `games` on the tickets alongside #1139's two-argument `poolMayMeet`.
  - Home.tsx shows both notices. The account-data test keeps both sides' columns, and both area pages keep both sides' text.
- **50 v 50 pays a pooled victim exactly once.** The row's key (player, mode, match, banned player), INSERT OR IGNORE and the
  nonce-guarded pay all work as before. No release path writes `ranked_modes`: `closePool` restores `ranked_1v1` only, and nothing in fair
  play touches crowd ranks. So a release has no crowd points to give back a second time. The victim's own release runs
  `forgetOwed(victim)`, which deletes only rows where they are the banned player. 1 v 1's statement is unchanged. Probe: with
  `NOT pooledThen(…)` put back in the crowd statement, the new test fails because a release past 24 h is never listed again.
- **The cap tests.** Probe: without `MIN(?3, …)` in `listOwed`, the server test fails (193 listed instead of 100). Without `Math.min` in
  `placementBack`, the core test fails.
- **The queue.** Pooled and resident tickets count no games, so `pairUp` treats them as established players:
  - A pooled new account meets a resident or another pooled player at once, with no wait to cross kinds.
  - Two pooled new accounts meet within the normal range, without `widen`.
  - `poolMayMeet` still keeps them away from honest tickets, new or established.
  - A resident meets an honest new account only across kinds, after `crossAfterMs`, and only when neither has its own kind in range. A
    pooled ticket in the resident's range counts as its own kind, so the pooled ticket is paired first.

  Probe: without the no-games rule, the busy-queue test fails. The loss share reads the stored game count, not the ticket's, so the rule
  changes only pairing.

## R1 (fix before merging): an adopted row's early 1 v 1 games are never paid

The merge put #1139's n1 next to #1143's `pooledThen`, and they disagree. `closePool` now undoes only games after
`MAX(since, snap_at)`, but `pooledThen` still skips every game after `since`. Some rows have `snap_at` later than `since`: a row adopted
from before Dec 2 (`snap_at` is the adoption time), or a guest's pool row carried into an account at sign-in (`snap_at` is the sign-in).
A 1 v 1 game played between the two is skipped at the ban, and the release doesn't undo it either. It's paid only if the release comes
within `relistHours`.

Probe: Bob's case is `pool` with no row. He loses 12 points to the cheater at T0+10 min, and his row is adopted at T0+15 min. The cheater
is banned at T0+20 min, and Bob is released 25 h later. Nothing is listed, there's no `undone` event, and his ladder stays at 1088, still
12 down.

Fix: change `pooledThen`'s pool test from `p.since < at` to `MAX(p.since, COALESCE(p.snap_at, p.since)) < at`, the same bound
`closePool` uses, and add the probe as a test. It still pays once: a pooled victim paid for such a game keeps the points through the
release, because `payStatements` raises the saved ladder too. This case is rare before launch, but it breaks "all points back", and
`fairplay.md`'s line "so it never pays for a game the release gave back" reads as if these games were paid.

## Notes (can follow)

- **N1.** The internal handbook still says "A game in the silent pool and a banned opponent get nothing"
  (`packages/app/internal/faq-content.ts`; `docs/internal/handbook.md:137`). That is now true of 1 v 1 only. Fix the source and run
  `npm run handbook:internal`.
- **N2.** Main is 13 commits past the PR. It includes #1116 (Squads ranked), and #1139 has already merged it (f33bb5d5). A trial merge of
  e76307d8 with main conflicts in 10 files: `mode-ranks.ts`, `mode-ranks-schema.ts`, `squads-do.ts`, `account-data.ts`, `accounts.ts`,
  `Legal.tsx`, `ranked.md`, `squads.spec.ts` and two tests. Squads rank points are now on main, so `listOwed`'s "Squads once its rank is
  recorded" is due. As written, a banned player's Squads victims get nothing. Handle it in this PR after the merge, or as a named
  follow-up.
