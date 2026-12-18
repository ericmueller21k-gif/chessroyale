# Mode ranks PR 4: Squads recorded (Nov 30, 2026)

The design's PR 4 ([docs/ideas/mode-ranks.md](../ideas/mode-ranks.md)), in PR 3's shapes; Eric's rules unchanged. How it works:
[docs/areas/ranked.md](../areas/ranked.md).

**Calls (the director can reverse any):**
1. **Gated:** `MODE_RANKS_LIVE.squads` off for players until the director's look; test servers record it.
2. **A place is written once it can be compared.** Squads' places come match by match, so a reward with a rank waits in the queue
   until every other squad with people is placed or still in beyond it (at most the rest of its round); the rest go on.
3. **A lobby over early** (everyone left): squads still in count at the worst place they could finish.
4. **A squad on its own party's devices' word** (`unvouched`): not compared with, its people unmoved (as 50 v 50's).
5. **Leaving** once the bracket is drawn (Squads' loss rule): fee and mark (mode "squads"); before it, nothing; three misses aren't a
   leave. Everyone gone: each a leave.
6. **Bots:** a person's seat a bot plays (left or missed) at their level, as fill bots at their people's mean.
7. **A result's time** is its placement's or leave's (`SquadsReward.at`), not its write's.
8. **A counted row is `ranked`** (the profile's "Ranked"): another squad with a person to compare with.
9. **#1111's N1:** `recordResult` refuses an unkeyed rank part, and the rank write sends a bad code to one plain write. **N2:** a seat
   read as the match starts keeps none; one record per account.

## Review fixes (Dec 2, 2026)

The review (no blockers; S1-S3, nits) and the director's calls. Main merged in first: fair play's reward hold (#1129) already kept
each reward's `queuedAt`, the same moment as this PR's `at`, so `at` folded into it (call 7 now reads `SquadsReward.queuedAt`).

- **S1, the director's option (a): only the rank waits.** A reward with a rank goes in at once (XP, coins, crates, its results row
  with `rp` null), so a knocked-out player's results screen has its XP. Calls:
  - **The marker is a new column, `results.rank_wait`** (1 while the rank is to come), not `ranked` NULL, which already means "before
    the rule" on the profile and in the rating's reads. `recordModeRank` writes the rank in one batch guarded on it: the compare-and-set,
    a leave's mark, the row's `rp` and `ranked`, the column back to NULL. A retry, or a lost answer, finds nothing waiting.
  - **One path:** every reward with a rank writes its row waiting, then its rank (in the same pass when its place can be compared).
    Keeping the old one-batch path for a settled rank would let a retry, after a row written waiting, take that path and find its
    result "in", dropping the rank with the row stuck waiting.
  - **The row is labeled as it should end** (`ranked`: another squad with people to compare with, and not held) when it goes in, so the
    profile doesn't flip from "Casual" to "Ranked"; the rank's write sets it again.
  - **Ranks paused or off while one waits, or a rank still failing past `MATCH_SAVE.strictMinutes`:** the row stops waiting, unranked,
    as before this fix.
  - **`GET /api/xp`'s `rank` says `waiting`** meanwhile (core `ModeRankResult.waiting`), so PR 5's screen can say the rank comes after
    the round, rather than "didn't count".
  - **The result's own time** for the XP's day and the daily crate cap (and the ledger's time for its XP, coins and crates); the
    Welcome Crate keeps the write's.
- **S2:** as the review says (`writePending` answers `{ failed, waiting }`; the loop goes again on `!failed && writeAgain`).
- **S3:** a squad whose every person left during the votes has no people; early leavers in a squad with someone still in it count in
  its strength.
- **Nits taken:** N2 (`ranked` false when held or on the bad-code fallback; the latter is 50 v 50's too, unreachable), N3 (a waiting
  entry keeps its own failure window).
- **Nits skipped:** N1, Eric's last-place rule is written for 50 v 50 (Nov 29); extending it to Squads is his or the director's call.
  N4, the race is the read's few milliseconds at the fill, and a retry without a record wouldn't seat anyone the fill had already shut
  out; closing it means holding the object's input during a D1 read. N5, decision 6 as it stands, for the director before the switch.
- **For #1143 (Rank Protection):** a Squads result's `rp` is now set by an UPDATE once its rank lands (`recordModeRank`), at most a round
  after the row. #1143 doesn't list Squads yet; when it does, it should read only rows with `rank_wait` NULL (its 15-minute re-listing
  of recent bans then picks up a rank that landed late), and its `rp_opponents` must be set in that UPDATE too.
