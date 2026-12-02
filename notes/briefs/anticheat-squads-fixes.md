# Squads fair play: the review's fixes (PR #1129, branch claude/anticheat-squads). Opus, xhigh. FULL lane

Read `CLAUDE.md`, `docs/areas/fairplay.md`, `docs/areas/squads.md`, the PR body (`gh api repos/ericmueller21k-gif/chessroyale/pulls/1129
--jq .body`) and the review (`git fetch origin review/anticheat-squads && git show origin/review/anticheat-squads:review.md`): every fix
is spelled out there with file:line. Work on `claude/anticheat-squads` (merge origin/main first).

Fix, each with a test that fails without it: **M1** (a pick outside the top with no trusted after-score uses the top's lowest expected
as a lower bound, never a find), **M2** (trust read from the devices that answered when the job settled; the pickers' own parties left
out of `fairDevices` and of the `up` count), **m1** (no bot-work strikes from fair jobs; stop only that device's fair work), **m2**
(devices holding fair work sort after the rest in `pickDevices`), **m3** (`&& !own.follows` in askFair's reuse), **m4** (`<` for the
teammate tie), **m5** (trim `fair` once a reward is written; record only accounts' picks), and **the known gap** (hold a reward while its
person has an open ask, at most 3 × `answerMs`). Typecheck, the Squads and fair-play unit suites, `e2e/squads.spec.ts` (state its result
in the body this time). Push; update `notes/pr-body.md` (changed checks old → new). Don't open PRs or wait on CI. Commits end with only
`Claude-Session: <your session URL>`. American English. Report in 4 lines.
