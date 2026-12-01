# 1 v 1 detection: the top-players review's follow-ups (#1126 merged; Opus, xhigh, alone; FULL lane)

The independent review of #1126 (`git show origin/review/duel-detection-top:review.md`) found no must-fix and five should-fix plus four
nits; #1126 merged with them left for this job (the director's call). Read `CLAUDE.md`, `docs/rules/writing.md`, `docs/areas/fairplay.md`,
the review, `docs/decisions/2026-12-01-duel-detection-top.md` and `reports/fairplay-duel.md`. Branch `claude/duel-detection-top-2` from main.

- **S3 first (simple beats flashy):** drop `cheatServer` unless a surplus fixture shows it earns its place; the review measured no gain.
- **S5:** `deepFirst` at tier 1, and only the newest `serverGames` once per watch, so disputes and in-range flags aren't pushed back.
- **S1:** past ~2700 and deep opening preparation fall outside the calibration: count from a later ply past the range, or raise the
  `above` bars with rating past 2700, whichever the sim shows keeps engine users' catch; add a prep-repeating honest kind to the sim.
- **S4:** a checked game's devices' read still counts toward `above.review` (so the server's read never lowers what the devices showed);
  state the devices-only floor in the report.
- **S2:** say in the decision that the server bars come from the emulation; add a script that runs public 2400+ games through
  `engine/server.mjs` and refits them, to run before launch (don't run it at scale now).
- Nits N1-N4 as the review says.

Honest numbers lead the PR body (held out, every kind, including the new prep-repeating one). Prove it: unit tests (each fix fails without
it), one sim run, typecheck, `fairplay.spec.ts`. Push at each real step; PR body to `notes/pr-body.md` (< 40 lines). Don't open PRs or wait
on CI. Run `npm run typecheck` before every push. Commits end with only `Claude-Session: <your session URL>`. American English.
