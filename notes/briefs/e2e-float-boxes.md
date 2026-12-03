# Fix the cause: e2e checks that compare layout boxes with exact float equality. Opus, medium. About 1 h

Twice on Dec 2-3 a spec failed with nothing moved: xp.spec.ts:82 (341.1 vs 341.09999999999997; #1173) and profile.spec.ts:805
(183.390625 vs 183.39060974121094; #1184). Fractional layouts (the results column centered, `zoom` on the upright tablet `--tz` and the
wide 1 v 1 panel) make boxes fractional; exact `toBe`/`toEqual` on boxes or differences of boxes then fails by float noise. Eric's rule:
fix the cause, not add a checker (docs/decisions/2026-11-13-fix-the-cause.md).
Do: find every e2e check that compares a box value (x, y, width, height, or a difference of them, or an array of them) with exact
equality (`toBe`, `toEqual`, `===`) and give them one shared way to compare: e.g. a helper in `e2e/helpers.ts` that rounds boxes to
0.1 px (`round1`) or `toBeCloseTo(v, 1)`, used everywhere; same strictness (0.1 px), never looser. Leave integer and text checks alone. Don't
change what a check means; list every changed check in the PR body (old → new). Run typecheck and a handful of the touched specs locally
(the ones that run fast); CI runs the rest. Add one line to `.claude/LESSONS.md` (compare layout boxes with the shared helper, never
exactly). Branch `claude/e2e-float-boxes` from origin/main (after #1184 merges if it has; else include its four checks). Lane: light
(tests only), but helpers.ts is a shared foundation, so the PR runs everything. Push; `notes/pr-body.md`; two-line report. Don't open a PR.
Commits end only with `Claude-Session: <your session URL>`.
