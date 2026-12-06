# Chess Town render pass (Dec 6): build neon's findings, measured

You are a helper for the HunChess director (repo ericmueller21k-gif/chessroyale). Opus, effort **high** (drawing and the frame loop).
Nobody answers questions while you run: make the calls yourself, write each one down, keep going. Don't message the director: it reads
your branch.

**Read first:** CLAUDE.md, `.claude/LESSONS.md`, `docs/rules/eric.md`, `docs/areas/town-square.md` (its "Frame report" section and the
town's `@perf` specs), then **`notes/town-render-neon.md` on branch `claude/director-notes`**: an outside review of the town's drawing at
commit d80a2b7b (`git fetch origin claude/director-notes && git show origin/claude/director-notes:notes/town-render-neon.md`). Its costs
were read from the code, never measured, and it couldn't read `Town.tsx`. Treat each finding as a lead to check, not a fact.

**Eric's goal:** a town that stays smooth on a phone and on a laptop on battery, and that this is the last pass on how it draws.

## The job
Branch `claude/town-render-pass` from the latest `main`. Run `npm ci` once. Push after every real step.

1. **Baseline.** Measure the town as it is: the slowed phone (Playwright iPhone 13, CPU 4×) and a 1360 × 948 window at CPU 2×, each
   walking the same route (reuse the walk in `e2e/perf.spec.ts`'s "Chess Town" tests), at day and at night. Record `__townReport()`'s
   parts, fps percentiles, % frames over 20 ms, "stalls outside our code", and from one Chrome trace per setup: GPU-process time,
   Layerize/UpdateLayer, Paint and Commit per frame, and GC. Note that a headless runner's GPU is software (SwiftShader): GPU-side
   findings (1, 8, 9, MSAA) may not show there. Say so where it applies; don't claim a gain you couldn't see.
2. **Check each finding of section 1** against the code (Town.tsx too). Drop what isn't real, with one line of why.
3. **Fix the real ones, biggest win first, one commit each,** each with its before → after number in the commit message. **No pixel
   changes:** compare stills of the same spots (day and night, a busy park, snow on) before and after; they must be the same, or within
   what the town's own render specs already allow. Keep any fix that doesn't change pixels and isn't slower, even when its gain is too
   small to measure on this runner (the GPU-side ones above). Least code that does it (CLAUDE.md: simple beats flashy).
4. **Structural (section 2):** do item 1 (chips, and the small minimap if it's simple, inside the WebGL pass; one opaque canvas) if
   steps 1 and 3 show the overlay canvases cost real time. Its chip look must match `CHIP_LOOK`, and the checks that read the chips
   through the town's hooks keep passing. Items 2 to 5: only if a measurement says one of them is the big remaining cost. Otherwise list
   it in the PR body with the number that would justify it later.
5. **Pixel changes (section 3): build none of them for players.** Add each as an address switch only (for example `?msaa=0`,
   `?dpr=1.5`, `?lighthalf`, read once with the town's other switches; no effect without it), measure each on its own, and put the gains
   and side-by-side stills in the PR body for Eric to decide. Eric can then try them on his own phone and laptop.

## Checks
The fast checks (`npm run typecheck`, the app's unit tests for the files you touch: `packages/app/test/town-*.test.ts`), the town's
e2e specs you touch (`e2e/town-street-render.spec.ts`, `town-controls`, `town-tags`, `town-street-load`), and the town's `@perf`
specs once at the end (`npx playwright test e2e/perf.spec.ts --grep "Chess Town" --project phone`). Never skip, loosen or delete a
check. A guard test in `docs/rules/eric.md` changes only with Eric's OK: if a fix needs one changed, leave that fix out and say so.

## Output
- Update the town's area page (`docs/areas/town-square.md`, a short "Render pass (Dec 6)" section) and a decision note
  `docs/decisions/2026-12-06-town-render-pass.md` (what was real, what was dropped and why, the calls you made).
- The PR body in `notes/pr-body-town-render-pass.md` **on your branch** (not on director-notes): the baseline vs after table (both
  setups, day and night), each finding's verdict (fixed / dropped / not measurable here), the pixel-change switches and their numbers,
  and the checks changed old → new.
- Stills in `stills/` (untracked) or `notes/assets/town-render-pass/`; never under `docs/`. About 10 stills in all.
- Commit messages end with only `Claude-Session: https://claude.ai/code/session_01JuCWRuPpvjpkJLcU3sM3cR` (no Co-Authored-By).
- Waiting: one foreground `timeout 590 bash -c 'until …; do sleep 30; done'`, never Monitor. Big output goes to a file.
- Aim for a few hours. If time runs out, push what's done with the PR body saying what's left.
