# PR #1116, review fixes (Dec 2)

Main merged in first (no rebase). Squads fair play's reward hold (#1129) already kept each reward's `queuedAt`, the same moment as
this PR's `at`, so `at` folded into it. The privacy policy takes main's shorter text, with Squads ranks named.

**What changed**
- **S1, only the rank waits (the director's option a).** A Squads reward with a rank goes in at once: XP, coins, crates, and its
  results row with `rp` null and a new column `results.rank_wait` set to 1. Its rank is written in the same pass when its place can
  be compared. Otherwise the entry stays queued for its rank alone (`rankOnly`), and `recordModeRank` writes it later in one batch:
  the `ranked_modes` compare-and-set, a leave's mark, then the row's `rp` and `ranked`, guarded on the row still waiting. The XP's
  day and the daily crate cap use the result's own time. `GET /api/xp`'s `rank` says `waiting: true` meanwhile.
  - Stored data: the `rank_wait` column (a `COLUMNS` migration, NULL on every row from before), `SCHEMA_COLUMNS`, the download, and
    NULL on the rows kept after deleting an account.
  - Every reward with a rank takes this one path. A second path for ranks that can be compared at once would let a retry drop the
    rank and leave its row waiting for good.
- **S2:** `writePending` answers `{ failed, waiting }`. `writeRewards` goes again on `!failed && writeAgain` and answers
  `!failed && !waiting`.
- **S3:** a squad whose every person left during the votes has no people. Early leavers in a squad that still has someone count in
  its strength.
- **Nits taken:** N2 (a held row, or the bad-code fallback, isn't `ranked`) and N3 (a waiting entry keeps its own failure window).
- **Nits skipped:** N1 (Eric's last-place rule is written for 50 v 50; extending it is his call), N4 (closing the race would mean
  holding the object's input during a D1 read; a retry wouldn't seat anyone anyway), N5 (decision 6, for the director before the
  switch).
- **For #1143:** a Squads `rp` is now set by an UPDATE when the rank lands, at most a round after the row. When #1143 lists Squads,
  it should read only rows with `rank_wait` NULL and set `rp_opponents` in that UPDATE. Written up in the decision note.

**Player-visible:** nothing while `MODE_RANKS_LIVE.squads` is off. On test servers, a knocked-out player's XP box fills at once. For
everyone, a Squads reward's XP day and daily crate cap are the day it was decided. That differs from today only across UTC midnight
or after D1 trouble.

**Checks changed (old → new)**
- `squads-mode-ranks.test.ts`, the wait: before, nothing was written while the rank waited (`written: 1`, Ann's results empty).
  Now the reward goes in at once (`written: 2`), with Ann's XP, her row waiting and the results answer's `waiting`. Her rank lands
  once Bo's squad is decided, and the profile shows it.
- `squads-mode-ranks.test.ts`, a placement's retry: `writeReward` carrying the rank becomes `writeReward` then `writeRank`.
- `squads-mode-ranks.test.ts` "not counted" (held): also expects `ranked` 0 (N2).
- `squads-lobby.test.ts` and `squads-mode-ranks.test.ts` (the merge): the reward's `at` becomes `queuedAt`.
- `account-data.test.ts` `SCHEMA_COLUMNS` and the live-schema migration in `purchases.test.ts`: results gain `rank_wait`.
- **Added:**
  - the ranks paused while a rank waits, and held (not "Ranked");
  - N3;
  - the result's own time for XP and crates;
  - S3;
  - S2, through the object's own loop.

Each new check was run against the old code and fails there, each for its own fix's reason. Also ran: the typecheck, every server
unit test (1,870), core's mode-ranks tests, and `e2e/squads.spec.ts` on a local Worker (desktop, its only project: all 4 pass,
including the rank check and fair play's reward hold). CI runs the whole e2e suite on this PR, because it touches shared foundations.
