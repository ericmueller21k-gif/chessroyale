## Moo's Full Moon: the moon and the land appear on the same frame

Eric, Dec 2: "it still shows the moon first, so you can see the moon before you see the landscape ... it should really be making sure
that they appear at the exact same moment."

**Cause.** The field's sky, rising moon and front (one picture file since Nov 20) were drawn as three elements, each with the fade-in's
opacity. While the field faded in, the bright moon showed through the half-faded hills and grass, its whole disc where only its top should
be. Each element could also be decoded and painted on a different frame.

**Fix.** The field is now one canvas (`drawField` in `MooCinematic.tsx`). Every layer of a frame is drawn on it at once from a loaded
picture, nothing is drawn until that picture has loaded, and the canvas fades as one. Looks, beats and the late-picture fallback are
unchanged. The other bosses have no layered backdrop: Birdie's cutscene is one picture, and the Stranger's storm is already drawn on a
canvas from loaded sheets.

**What players see.** As the Full Moon's field fades in, only the moon's top shows above the hill, and the moon and the land come in
together. Before, the whole moon showed through the hills for the first half second.

**Lane:** targeted (a boss screen's drawing). Touched e2e: `e2e/moo.spec.ts` (the two Full Moon tests, run locally on the phone: both
pass). Perf, the cinematic on a slowed phone (`e2e/perf.spec.ts`, `@perf`): p95 16.8 ms, 3% of frames over 20 ms, passes.

**Checks changed (old → new), `e2e/moo.spec.ts`:**
- The Full Moon test: "the hills and the grass are over the moon" (the elements' z-order) and "the moon only once its picture has
  arrived" (the fetch done) → `moonWithLand`: the field is one canvas, read from its own pixels every frame; the moon is drawn only with
  the land; the first frame shows both; under the hill line only the hill's dark shows. "The moon rises" is kept, read from the canvas.
- The cold-load test: the layers' picture held back → both pictures held back until the field is up. Nothing of the field shows until
  its picture arrives, then the moon and the land show on the same frame, and the field's own picture is kept for the whole rise.
- Removed: `keepTimings` (the fetch-done check it served is gone).

**Frames:** `npm run frames:moo -- <dir> full` now also saves every painted frame of the field's fade-in (`*-first-frames/`). Before and
after, on a phone: branch `stills/moo-moon-sync`, `moo-moon-sync.png` and `moo-moon-sync-first-frames.gif`.

Decision: `docs/decisions/2026-12-02-moo-moon-sync.md`. Lesson: `.claude/LESSONS.md`, "A moon seen through the land as it faded in".

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRs6RcbycU6MFitsTyz
