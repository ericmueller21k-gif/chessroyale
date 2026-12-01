# 1 v 1 detection v2: the review's fix round (PR #1120, branch claude/duel-detection). Opus, xhigh, alone. FULL lane

Read `CLAUDE.md`, `docs/rules/writing.md`, `docs/areas/fairplay.md`, the v2 brief `notes/briefs/duel-detection-v2.md` (branch
`claude/director-notes`), the decisions `docs/decisions/2026-12-01-duel-detection*.md`, `reports/fairplay-duel.md`, and the review
(`git show origin/review/duel-detection-v2:review.md`). Work on `claude/duel-detection` (merge origin/main first). Eric's stance (Nov 11):
a flag is a review with the rank held and a person decides, never a ban; "better we put people in this queue than ... one cheater ruins
a game", but an honest player in review is a real cost, so keep the number honest and low.

**Fix, each with a test that fails without it:** V1 (the look-back and the climb raise watch and go on the case page, never a review on
their own), V2 (above Maia's range, rating + 2 deviations past `levelMax`: watch only, or the bars rise by the gap; say which and why),
S1 (a server-checked side waiting for prices stays pending, no relevel to none), S2 (after a decision, the level is at least the rating
+ 2 deviations at that decision), S3 (the look-back asks once per decision or when the level moves 50+; new games priced first), S4 (a
failed pricing is marked on the side and listed last), S5 (no rise or results points when the game's level is anchored below today's
rating), and the nits (settings comment, the report's opponent-rating line).

**The honest number (V3, the director's call):** the report, decision and PR body lead with the held-out honest rate (Stockfish's limited
strength) and the improver, 2400+ and returning-player rows, never the circular Maia-drawn 0. Tune the bars so held-out steady players
reach review at about **10 per 1,000 over 30 games or fewer** (say the exact number), then report the engine users' catch rates at that
setting (the table as before, plus part-timers and climbers). Also give one line with the catch rates at 5 per 1,000, for Eric to choose.

**Player-facing lines:** the Handbook's line becomes, in this spirit: "We know how real players at every level play, from millions of
games. Play that falls far outside that, in one game or over many, is flagged automatically, and a person looks at every flagged case."
(Keep the Chess first word cap; update `handbook.test.ts`.) The privacy line stays.

Prove it: unit tests, the sim (one run at the chosen setting, plus the 5-per-1,000 line), typecheck, `fairplay.spec.ts`. Push at each real
step; PR body to `notes/pr-body.md` (< 40 lines, the honest numbers first). Don't open PRs or wait on CI. Run `npm run typecheck` before
every push. Commits end with only `Claude-Session: <your session URL>`. American English. Report in 10 lines.
