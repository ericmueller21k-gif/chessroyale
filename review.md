# Delta review of #1116 (mode ranks PR 4) after its review fixes

Read-only, head `a3ea5362`: the fixes (`bc35b3c7..a3ea5362`) and the merge of main (`bc35b3c7`, read with `--remerge-diff`). The typecheck
passes, `squads-mode-ranks.test.ts` passes (25), and so do the other touched server tests (113). I reverted each fix in turn. CI's full
e2e was still running on the head.

**Verdict: no blockers.** S1, S2 and S3 are fixed, each with a test that fails without it. One new nit.

- **S1 (only the rank waits): fixed.** XP, coins, crates, fair play and the results row go in at once (`rank_wait` 1, `rp` null). The
  rank follows in one batch guarded on the row still waiting: the compare-and-set, the mark, `rp` and `ranked`, then `rank_wait` NULL.
  A lost answer finds nothing waiting. A failed rank keeps its `rankOnly` entry, stored with the record, and tries again. Ranks paused,
  or a rank still failing past `strictMinutes`, end the wait unranked. The lobby can't close on a waiting rank. A row waits for good
  only if D1 is down for `rewardRetryHours`, where the whole reward used to be lost. The migration (`COLUMNS` and the version hash), the
  download and the NULL on rows kept after deleting are right. Probe: holding the whole reward again fails the S1 test, and the S2 and
  paused-or-held tests too.
- **S2 and S3: fixed.** Each probe fails its own test. `squadsEntrantsOf` has no caller but the rank. N2 and N3 are taken, and N3's
  probe fails its test.
- **The merge kept #1129 and #1130.** The reward hold, `recordFairPlay` with the picks, `caseMailer`, `connect`'s `admin` and the guest
  imports are main's. Only `at` folded into `queuedAt`. The XP's day and the crate cap now use the result's time, as 50 v 50's `p.at`
  already does.
- **#1143:** its listing reads `mode = 'crowd'` and `rp_opponents > 0`, so a Squads row whose rank lands late can't be paid wrongly,
  and the decision note's follow-up is right. Whichever merges second reconciles `recordResult`'s columns and placeholders,
  `ResultRankPart`, and `account-data.ts`'s lists with the erase's positional NULLs (four after `forms_beaten`). This PR split
  `recordModeResult` into helpers, so #1143's `party` and `opponents` move with them.

**N1 (new). A rank that waits lets fair play keep picks that go nowhere.** `SquadsCore.resultWritten` (`squads-lobby.ts:2062`)
treats any queue entry as unwritten. A `rankOnly` entry's picks were already written and taken out, but `noteFair` now adds picks
judged later (the last half's, after `fairHoldMs`) to `rec.fair` until the rank lands. Nothing writes them, as m5 intends, but they
stay in the record and its storage until the lobby closes. Fix: `!this.r.rewardQueue.some((r) => r.playerId === id && !r.rankOnly)`.
Nobody sees this while `MODE_RANKS_LIVE.squads` is off.
