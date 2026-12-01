# 1 v 1 detection: simpler and harder to dodge (Opus, xhigh, alone; `fairplay` with `engine`; FULL lane)

Two reviews feed this job; read both first: Fable's fresh look (`git show origin/review/fable-duel-look:review.md`; Eric asked for it,
Dec 1: "maybe your eyes are getting tired") and the #1126 review (`git show origin/review/duel-detection-top:review.md`, its brief
`notes/briefs/duel-detection-top-followup.md`). Then `CLAUDE.md`, `docs/rules/writing.md`, `docs/areas/fairplay.md`, the decisions
`docs/decisions/2026-12-01-duel-detection*.md`, `reports/fairplay-duel.md`. Branch `claude/duel-detection-simplify` from origin/main.

**Do, in this order (each with a test that fails without it; simple beats flashy):**
1. **No side left alone (Fable 1, 9):** our residents' program is the second scorer for any side that is alone, disputed or missing
   (same build as the devices; it already scores residents' games). Then retire what that makes dead (`aloneCap`, the dispute tie-vote,
   charging both, `serverFirst`, projected evidence), keeping only what still earns its place. The app posts its app and engine version
   with its numbers; a version mismatch is a missing check, never a dispute.
2. **Remove what changes nothing (Fable 2, 3; #1126 S3):** the accuracy, results and climb points leave the score and show on the case
   page as facts (one watch bar, one review bar); the look-back and its second pricing pipeline go; `cheatServer` goes unless a surplus
   fixture shows it earns its place. Say in the PR body what was removed and that the catch and honest numbers didn't move (show it).
3. **The engine server's queue (Fable 4; #1126 S5, S4):** estimate the queue at 500 daily players; make a 1 v 1 side cheaper (the best
   move, the move played and the moves Maia gives a real chance: one group of 8, not every legal move), price running deep checks on the
   residents' host instead, and pick the cheaper one that keeps up; `deepFirst` at tier 1, newest only, once per watch; a checked game's
   devices' read still counts. State the devices-only floor in the report.
4. **Unscored moves (Fable 7):** measure how often Maia gives real weight to moves outside the judge's scored 8; if often, leave those
   plies out (or score them), so honest players' good moves don't read as engine moves.
5. **Second choices and page switches (Fable 8):** record page switches per move in 1 v 1 now (case page only, not scored, nothing on
   game screens); add the cheap test "mistakes made against the mistakes Maia expects at their level", scored only if the sim shows it
   separates.
6. **Bars (Fable 6; #1126 S1):** stop single-point tuning on the sim; replace the `above` tables with a start and a step per game; add a
   prep-repeating honest kind and a 2800+ kind to the sim; report confidence ranges beside each honest number.

The honest numbers lead the PR body (held out, every kind, with ranges). Prove it: unit tests, one sim run, typecheck, `fairplay.spec.ts`.
Push at each real step; PR body to `notes/pr-body.md` (< 40 lines). Don't open PRs or wait on CI. Run `npm run typecheck` before every
push. Commits end with only `Claude-Session: <your session URL>`. American English. Report in 10 lines.
(Fable 10, calibrating on real games, is the next job after this one: `notes/briefs/duel-detection-real-games.md`.)
