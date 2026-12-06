## Town engine, PR 0: the GPU meter

Eric (Dec 6): "i honestly care most about this town not being laggy any more its a joke". The lag is on his laptop on battery. This PR
lets `/town?report` on his laptop tell us whether the GPU is a limit, before anyone changes a pixel for it.

**What changed**
- `frame-report.ts`: `GpuGauge` (on the recorder, `REC.gpu`). With `?report` only, it sets a fence after each frame and reads it at the
  next frame's start without waiting, counting the frames the GPU was still drawing. Where the browser offers
  `EXT_disjoint_timer_query_webgl2`, it times each frame on the GPU (at most 4 queries in flight, read only once available, a disjoint's
  results dropped). It counts only while the run records. The summary gains `gpu` (frames checked, busy share, GPU ms or null).
- `paint-gl.ts`: two lines, `if (REC) REC.gpu.start(gl)` at the end of `frame` and `if (REC) REC.gpu.end(this.gl)` at the end of
  `done` (merges cleanly with `claude/town-engine-walls`).
- `frame-report-panel.ts`: one line, "GPU: N ms a frame, still busy at the next frame in P% of frames", or "GPU time: not offered by
  this browser. The GPU was still busy at the next frame in P% of frames."
- `scripts/town-render-pass.mjs`: `dpr=` (the default is unchanged; the same lines as `claude/town-engine-walls`, so they merge
  cleanly; `claude/town-solid-buildings` writes its own `dpr=` and conflicts with both on that line), and each run's `gpu` in its output.
- Docs: `docs/decisions/2026-12-06-town-gpu-meter.md`; `docs/areas/town-square.md`, the frame report's section.

**Player-visible:** none. Only the `?report` panel gains a line.

**Checks changed (old → new)**
- `packages/app/test/town-frame-report.test.ts`: four new cases (the busy share's math and Again; GPU time with the in-flight cap and
  a disjoint; nothing counted before the run records and the painter's calls only behind `REC`; the panel's wordings). None changed or removed.
- `e2e/town-street-render.spec.ts`, "/town?report": one added check, the panel's GPU line in either wording. None changed or removed.

**Lane:** targeted (the town square's specs run on the PR).

Still: `notes/assets/town-gpu-meter/` on `claude/director-notes`.
