# Two small fixes (Dec 6): the phase 2 dock clock, and the Dice Block's follow-ups

You are a helper for the HunChess director (repo ericmueller21k-gif/chessroyale). Opus, effort **medium** (one clear bug with a test,
and two test follow-ups). Nobody answers questions while you run: make the calls yourself, write each one down. Don't message the
director: it reads your branch. Read CLAUDE.md, docs/rules/writing.md, docs/rules/eric.md, .claude/LESSONS.md first. Branch
`claude/dec6-small-fixes` from the latest main; `npm ci` once. Run `node scripts/impact.mjs <files>` before you start and
`node scripts/impact.mjs --diff` before you push. Don't edit a guard test listed in docs/rules/eric.md.

## 1. The Hidden Boss's phase 2 dock shows phase 1's clock (Eric, Dec 6)
Eric's iPhone, the Hidden Boss's room fight online: on the four boards, his first move took long, and the dock's clock read **1:07**
while every board's tag said 10:00 (phase 2's bank, RECLUSE_PHASE2.bankSeconds). Cause, read from the code (check it): `DockClock`
(packages/app/src/components/BossDock.tsx:470) keeps what it holds in `held`, keyed by the match object, which lives through phase 1
and phase 2; phase 2's dock (packages/app/src/screens/Recluse2.tsx, SimulDock, `clock=... held ? undefined : null`) passes `undefined`
while he thinks, so before your first phase 2 turn runs the dock shows what was left of your phase 1 bullet clock (60 s + 10 a move).
Fix at the cause, least code: what the dock holds starts fresh when phase 2 starts (or before your first phase 2 turn it shows your
phase 2 bank, the board's own `bankMs`, never phase 1's). Add one focused check to an existing test (a unit test if `held` can be
driven there, else one check in e2e/recluse.spec.ts's phase 2 test: before your first phase 2 move, the dock's clock reads your board's
bank). Show it fails before the fix.

## 2. The Dice Block's follow-ups (#1305's delta review, notes/review-dice-block-delta.md on claude/director-notes)
- Minor 1: nothing guards Hollow's dark in the runner's `hidden` (packages/chess/src/runner.ts:339, `...r.darkSquares()`). Add a Hollow
  case to the sweep in packages/chess/test/tower-dice.test.ts: roll a hold at the first turn the dark covers a piece of his, over a few
  seeds, and expect no touched square in `darkSquares()` (the review's case: Hollow alone, kit battle 1, seed 1474, `?dice=moonbeam`).
  About 2 s. Show it fails with that line removed.
- Nit: drop the wall-clock check `expect(Date.now() - t0).toBeLessThan(150_000)` (tower-dice.test.ts:433): the test's timeout already
  bounds it, and a busy runner could turn it red with no bug.

## Checks and output
`npm run typecheck`; `npx vitest run` on the test files you touch; the e2e test you touched, `--project phone --trace off`. A 5-line
decision note `docs/decisions/2026-12-06-dock-clock-phase2.md`. One commit per fix, messages ending only with
`Claude-Session: https://claude.ai/code/session_01JuCWRuPpvjpkJLcU3sM3cR` (no Co-Authored-By). Push. Write a short PR body (what
changed, what players see, checks changed old -> new) to `notes/pr-body-dec6-small-fixes.md` on your branch; commit and push. Never
print environment variables or keys. Aim for under an hour. End with a 3-line report.
