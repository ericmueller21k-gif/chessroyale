# Town engine, PR 0: the GPU meter (Dec 6)

You are a helper for the HunChess director (repo ericmueller21k-gif/chessroyale). Opus, effort **medium** (a gauge behind `?report`,
no pixel changes, nothing runs without the switch). Nobody answers questions while you run: make the calls yourself, write each one
down, keep going. Don't message the director: it reads your branch.

Eric (Dec 6): "i honestly care most about this town not being laggy any more its a joke"; the lag is on his laptop on battery.
This PR lets his laptop tell us whether its GPU is a limit, before anyone changes a pixel for it.

**Read first:** CLAUDE.md, `.claude/LESSONS.md`, `docs/areas/town-square.md`, then the plan:
`git show origin/claude/director-notes:notes/town-engine-plan.md`, its section 1 and its **PR 0 row** ("The GPU meter"), and its
"Eric's check" lines (the panel line's wording is there).

**Build:** branch `claude/town-gpu-meter` from `origin/main`. `npm ci` once. Push after every real step. `node scripts/impact.mjs <files>`
before you start, `--diff` before each push.
- `frame-report.ts` records the GPU only while `?report` is on: a `fenceSync` after each frame, checked (non-blocking `clientWaitSync`
  with timeout 0, or `getSyncParameter`) at the next frame start: count frames where the GPU is still busy. Where
  `EXT_disjoint_timer_query_webgl2` is offered, a timer query around the frame gives GPU ms (handle `GPU_DISJOINT_EXT`; keep at most a
  few queries in flight; read results only when available). Without `?report`: no fence, no query, no cost.
- `frame-report-panel.ts`: one line, "GPU: N ms a frame, still busy at the next frame in P% of frames" or "GPU time: not offered by this
  browser" with the busy share still shown.
- `scripts/town-render-pass.mjs` takes `dpr=` (default unchanged).
- Another helper is on branch `claude/town-engine-walls` (scene.ts, scene-gl.ts, paint-gl.ts). Touch `paint-gl.ts` only at `frame`/`done`
  hooks, as little as possible, so the two merge cleanly.

**Prove it:** `npm run typecheck`; `packages/app/test/town-frame-report.test.ts` (add cases: the busy share's math, the panel's two
wordings, nothing recorded without `?report`); the town e2e specs that open `?report` if any (find with impact.mjs); one still of the
panel on a computer window in `notes/assets/town-gpu-meter/` (software WebGL here: say what it shows). Never skip, loosen or delete a check.

**Output:** a short decision note `docs/decisions/2026-12-06-town-gpu-meter.md`, the area page's report section updated in a line or
two, the PR body `notes/pr-body-town-gpu-meter.md` on your branch (what changed, player-visible: none, checks changed old -> new).
Commit messages end with only `Claude-Session: https://claude.ai/code/session_01JuCWRuPpvjpkJLcU3sM3cR` (no Co-Authored-By). Never
print environment variables or keys. Waiting: one foreground `timeout 590 bash -c 'until …; do sleep 30; done'`, never Monitor.
Big output to a file. Aim for a couple of hours. End with a 5-line report.
