# Review: 1 v 1 fair play simplified (PR #1127, branch claude/duel-detection-simplify). One independent review, read-only. Opus, xhigh

Full lane (fair play, stored data, a new route for our residents' program, a new column). Read `CLAUDE.md`, `docs/areas/fairplay.md`,
the brief `notes/briefs/duel-detection-simplify.md` (branch `claude/director-notes`) and the two reviews it answers (`git show
origin/review/fable-duel-look:review.md`, `git show origin/review/duel-detection-top:review.md`), `reports/fairplay-duel.md`, the PR body
(`gh api repos/ericmueller21k-gif/chessroyale/pulls/1127 --jq .body`), then `git diff origin/main...origin/claude/duel-detection-simplify`.

1. **Trust:** the residents' program now scores every ply two devices didn't agree on, and "a device whose numbers differ from ours on
   that build lied, charged to its owner only". Can an honest player be charged (a different build, a flaky phone, a mid-game app update,
   our program wrong)? Can a cheater dodge it (claiming a build we don't have, posting nothing, two accounts on one device)? Only our
   program can post as it.
2. **The removals** (aloneCap, disputeTie, charging both, serverFirst, projected evidence, accuracy/results/climb points, the look-back,
   cheatServer): really dead, nothing left referring to them, and the "sim reproduces main exactly" claim holds (spot-check).
3. **Deep checks on the residents' host:** cost and throughput claims (276 sides a day at 500 players), the queue order (tier 1, newest
   only, once a watch), failures, "a deep-read game is read twice; the higher level stands".
4. **Scoring unscored moves** (Maia's 2%+ moves the judge never scored): correct, bounded cost, no honest player made to look worse.
5. **Page switches:** recorded per move, shown only on the case page, never scored; the privacy line true and plain (`docs/rules/writing.md`).
6. **Stored data:** `ranked_1v1_games.away`, the new JSON keys; safe on full tables, re-runnable, erased with the account, nothing a
   player can read.
7. Note (don't fix): honest players who play engine-checked preparation are reviewed 753 per 1,000 at 2100 (true on main too); say
   whether anything in this PR makes it worse.

Each finding: severity (must-fix / should-fix / nit), file:line, the failing case, a one-line fix. ≤ 1 page `review.md`, pushed to an
orphan branch `review/duel-detection-simplify`. Don't edit the PR's branch. Commits end with only `Claude-Session: <your session URL>`.
American English. About an hour.
