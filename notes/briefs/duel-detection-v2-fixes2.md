# 1 v 1 detection v2: the delta review's fix round (PR #1120, branch claude/duel-detection). Opus, xhigh, alone. FULL lane

Read `CLAUDE.md`, `docs/rules/writing.md`, `docs/areas/fairplay.md`, the PR body (`gh api repos/ericmueller21k-gif/chessroyale/pulls/1120
--jq .body`), `reports/fairplay-duel.md`, and the delta review (`git show origin/review/duel-detection-v2-delta:review.md`): every fix
below is described there with file:line and a probed number. Work on `claude/duel-detection` (merge origin/main first).

**Fix, each with a test that fails without it:**
- **N1 (must):** decide `above` with a settled deviation (`rd: Math.min(rd, minRd)`), the level unchanged; add a seeded new account to V2's test.
- **N2:** the Handbook line becomes "We know how real players at every level play, from millions of games. Play that falls far outside
  that, in one game or over many, is flagged for review automatically." (Chess first's cap kept; `handbook.test.ts`.)
- **N3:** a failed pricing doesn't hold the level (`!a.failed`), and the hold applies only when the held row is newer than the last decision.
- **N4:** the decision floor never sits above today's rating's top (`Math.max(Math.min(top, was), Math.min(top, floor ?? -Infinity))`).
- **Nits:** `reviewAll` without the climb's points; `DUEL_ABOUT` and `docs/fairplay-reviewer.md` on the floor and new accounts; the decision's
  "no people there" sentence.
- **Honest improvers and returning players (the director's call, Dec 1, between the review's two options):** an anchored game counts
  toward a watch only (as the climb does), AND accuracy and results points raise a watch only (a review rests on the move evidence
  alone). The review probed this at: improvers 237 → 52, returning 102 → 63, steady 9.0, every move unchanged, critical moments 80% within 5,
  40% part-timers 22% within 30. Chosen over raising the games' bars (improvers 125) because it protects honest players more for the same
  every-move catch. Record the call in the decision note.
- **Past Maia's range:** a review from one game of 16 or more agreed evidence; otherwise a watch only from `fast.one`, never the games' bars
  (the review: no honest 2400/2700 game reached 16; 20% of every-move 2400 engine users did within 30 games).

Re-run the sim once at this setting: the PR body leads with the held-out honest rows (steady, improvers, returning, 2400, 2700, seeded new
accounts), then the engine users' table, part-timers and climbers. Prove it: unit tests, the sim, typecheck, `fairplay.spec.ts`. Push at
each real step; PR body to `notes/pr-body.md` (< 40 lines). Don't open PRs or wait on CI. Run `npm run typecheck` before every push.
Commits end with only `Claude-Session: <your session URL>`. American English. Report in 10 lines.
