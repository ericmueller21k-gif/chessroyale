# Delta review: 1 v 1 detection v2 after its fix round (PR #1120). Read-only. Opus, xhigh

Full lane. The v2 review (`git show origin/review/duel-detection-v2:review.md`) found V1-V3, S1-S5 and nits at `fb49870a`. A fix round
followed (brief `notes/briefs/duel-detection-v2-fixes.md` on `claude/director-notes`). Read `CLAUDE.md`, `docs/areas/fairplay.md`, the PR
body (`gh api repos/ericmueller21k-gif/chessroyale/pulls/1120 --jq .body`), `reports/fairplay-duel.md`, then `git diff
fb49870a..origin/claude/duel-detection` (whole PR vs origin/main for context).

1. **Each finding really fixed** (V1, V2, S1-S5, the nits), with a test that fails without it; revert-probe the riskiest two.
2. **The honest rows that are still high:** improvers 1300→1800 in 50 games reviewed 225 per 1,000; a returning player (1800 on an
   account settled at 1400) 133. Which path reviews them now that the look-back can't (the fast path, the games' score, the anchor)?
   Propose the smallest change that cuts these without losing the every-move catch rates, with the numbers from a sim probe (don't
   commit it). Also: is "past Maia's range: watch only" (engine users settled past ~2380 never reviewed by detection) the right trade?
3. **New regressions** from the fix round: pricing order (`human_wait` 1/2/3), failed pricing (`hf`/`hbf`), the held level while
   waiting for prices, the S2 floor after a decision; stored data safe and re-runnable; nothing a player can read.
4. **Player-facing lines** true to the code and plain (`docs/rules/writing.md`).

Each finding: severity, file:line, the failing case, a one-line fix. ≤ 1 page `review.md`, pushed to orphan branch
`review/duel-detection-v2-delta`. Don't edit the PR's branch. Commits end with only `Claude-Session: <your session URL>`. About an hour.
