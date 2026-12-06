# Independent review: PR #1305, the Dice Block (full lane, xhigh, read-only)

You're a fresh reviewer for the HunChess director. Read CLAUDE.md (American English), `.claude/LESSONS.md`, docs/rules/eric.md,
docs/areas/battle-tower.md, docs/areas/god-king.md and the PR body notes/pr-body-dice-block.md on claude/director-notes. Brief the build
followed: notes/briefs/dice-block-build.md and notes/briefs/dice-block.md. Review `git diff origin/main...origin/claude/dice-block`.

Don't change code. Focus, in order:
- Fair and correct: the server decides every roll (seeded; a solo roll's claim re-drawn and checked; a party's roll through the host).
  Can a player choose, re-roll, see the result early, roll twice a floor, roll in check, keep a rolled one on a free leave, or desync solo
  vs server? Can the host forge a roll's landing (answerDice)? Is a held piece's rule symmetric and does it end?
- The board: every face and boss move's landing legal (no king in check created illegally, no piece on an occupied square, promotion,
  en passant, stalemate after Tusks/Gnaw), the turn and clock restored after a roll, fair play's power-turn marks right.
- Stored data: the new `tower_shop.hinted_run` column (migration safe on existing rows; account-data export/delete include it).
- Odds: face weights and tiers match settings and the brief; a face that can't land re-weights the rest.
- The app: the menu greyed states, nothing hidden or shifting (Eric's rule), every key size, frame budget plausible.
Run the PR's unit tests once (core/chess/server tower-dice.test.ts, tower-shop tests, account-data test, several-bosses).

Write the verdict to notes/review-dice-block.md on claude/director-notes (MERGE / MERGE AFTER FIXES / HOLD; Blocker, Major, Minor with
file:line and a concrete failing case each; "Checked and fine"). Commit ending only with
`Claude-Session: https://claude.ai/code/session_01JuCWRuPpvjpkJLcU3sM3cR`, push. Don't message the director; it reads the branch.
