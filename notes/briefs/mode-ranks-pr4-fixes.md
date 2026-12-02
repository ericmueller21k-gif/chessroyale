# Mode ranks PR 4: the review's fix round (Opus, xhigh, alone; FULL lane)

PR #1116 (`claude/mode-ranks-pr4`), its review `git show origin/claude/mode-ranks-pr4-review:review.md` (no blockers; S1, S2, S3; nits).
Read the review, `docs/decisions/2026-11-30-mode-ranks-pr4.md`, and `docs/areas/ranked.md` ("Mode ranks").

**The director's calls:**
- **S1: option (a), only the rank waits.** A Squads reward writes at once (XP, coins, crates, its results row with `rp` null); the rank
  is its own queued entry, written once it can be compared, in one batch: the `ranked_modes` compare-and-set, then that result row's
  `rp` and `ranked`, guarded on the row not yet ranked (a marker that survives the player's later matches: pick the cleanest, a new
  column if `results.ranked`'s NULL already means something). A stored-data change: a migration, `SCHEMA_COLUMNS`, account data. The
  daily cap and XP then use the result's own time. A check: a round-1 loser with another squad with people still playing gets its XP
  from `GET /api/xp` within `XP.asksMs`; its rank lands later and the profile shows it.
- **S2:** as the review says (`writePending` returns `{ failed, waiting }`; loop on `!failed && writeAgain`; answer `!failed && !waiting`
  for `closeIfDue`), with a test.
- **S3:** a squad whose every person left early has no people (`people: []`); early leavers in a squad that still has someone keep
  counting in its strength. A "not counted" case.
- **Nits:** take the cheap correct ones, skip the rest with a line each.

**Prove it:** each fix's test fails on the old code; the Squads write tests; typecheck; the touched e2e (Squads results). No fuzz.

**Finish:** push to `claude/mode-ranks-pr4` (the PR's branch; it holds only the PR's own work); add a "Review fixes" section to the
decision note and the area page. A short summary of what changed to `notes/pr-body-fixes.md` on the branch (the director moves it).
Don't open anything or wait on CI. Commits end with only `Claude-Session: <your session URL>`, no model name. American English.

**Dec 2 update (the director):** the branch is 32 h behind main. First merge origin/main in (no rebase), resolving with both sides:
since then main gained Squads fair play (#1129: `writeReward`/`writeRewardQueue` gained a trailing parameter; `connect` opts), guest
limits (#1130) and more. Rank Protection (#1143, not merged yet) changes core `modeMatch` (the Wood floor) and pays 50 v 50 results
by `rp`: keep your changes compatible (a Squads result's `rp` written later must still be paid correctly if its player's opponent is
banned; note it for #1143 if not). Long runs go on GitHub Actions via batch.yml, never your box. Report in 4 lines.
