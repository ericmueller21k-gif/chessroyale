# Audit job E: Board and town (Opus high, targeted lane)

From the pass-3 audit triage, `notes/audit-pass3-triage.md` on claude/director-notes, section "E. Board and town" (items 38, 39, 44, 45). Read that section
first: it has each bug, where it is, the failing case and the fix it proposes. Check each one is still real on current main before fixing
it (a fix may have landed since Dec 6 00:20); a stale one is reported, not changed.

## How
- One branch `claude/audit-e-board-town` from main, one PR, one commit per item. Each fix is the smallest that removes the cause, with a unit test that fails
  before it and passes after (the failing case from the triage). Simple beats flashy: the least code, reuse what's there.
- Run `node scripts/impact.mjs <files>` before starting and `node scripts/impact.mjs --diff` before pushing; read the area pages it names.
- A short decision note `docs/decisions/2026-12-06-audit-e.md`; area pages where an area's behavior changed.
- **No images under docs/** (check.yml fails the PR). Stills, if any, go in `stills/` (untracked).
Checks: `npm run typecheck`, the unit tests of the packages you touch, and the e2e specs `node e2e/ci-select.mjs files <paths>` picks
that a fix could change (run only those, under the shared e2e lock). Write the PR body to `notes/pr-body-audit-e.md`
on claude/director-notes (use a separate worktree of that branch; pull --rebase before pushing): what changed per item, player-visible
changes, checks changed old → new. Push at each real step. Don't open PRs and don't message the director (it reads the branch).
Commits end only with `Claude-Session: https://claude.ai/code/session_01JuCWRuPpvjpkJLcU3sM3cR`. End with a 5-line report.

## Also for E
- The town changed a lot today: #1296 (town round 3: chips and the minimap dot drawn on canvases, no Layerize per frame) merged at about
  12:50Z. Check each town item against current main first; report what that PR already fixed.
- Any change to the board, a move or an animation: watch it frame by frame with real taps (`npm run frames:boss`; the town's own frames
  tool for the town), per .claude/LESSONS.md. Measure frame rate only if the drawing or frame loop changes (`npx playwright test --grep @perf
  --project phone` for the touched area). One set of stills at the end, to `stills/` (untracked) or notes/assets/audit-e/ on
  claude/director-notes, never docs/.
- Memory fixes (45, music/sound): prove with a unit test (what's kept after a forget/overwrite), not a phone profile.
