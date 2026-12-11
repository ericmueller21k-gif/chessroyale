# The match chunk in pieces: traces and tools (PR from claude/match-chunk-per-boss)

Chrome traces (Playwright + CDP, iPhone 13 emulation, CPU throttled 4x or 1x) of the way into a match, before (main at e3091feb) and after.
"Longest" is the longest main-thread task from the first task that loads the match's code to the end of the trace (`tools/matchpath.mjs`).

| Scenario | Before (main) | After |
| --- | --- | --- |
| Home shows (the 1.5 s preload), 4x | 585 ms quiet; 1,158-1,729 ms busy (one task: game-screens' evaluation) | 141-235 ms (one art file's own task: boss-blitz.ts or folio.ts) |
| Home shows, 1x | 182 ms | 44 ms |
| Reload into a 50 v 50 party's queue, 4x | 1,272-1,879 ms | 130-202 ms |
| Reload into a party's queue, 1x | 304 ms | 43 ms |
| Solo bot match start, 4x (the chunk) | 1,235 ms | 207-225 ms (before the kits step); 52 ms at 1x after it |

Before and after were also run alternately, back to back, on the same machine (`pair*`, `k*` traces in the PR's notes): before 1.36-1.88 s, after 0.13-0.29 s.
The solo start also has a 0.7-1.3 s task at 4x (0.2 s at 1x) that is the match screen's first render (board-foot.ts, OwnBoard.tsx,
layout), the same in both builds: not the chunk.

What the before task was (4x, home): ~75% art painted at import in about 16 files (boss-blitz.ts 68 ms, folio.ts 45, effects/hopper.ts 40,
effects/ginger.ts 36, effects/gardener.ts 34, sidekicks/blitz.ts 33, gingerbread.ts 28, effects/smudgy.ts 27, effects/grex.ts 24, ...),
~11% the chunks' own top level, ~8% GC. `tools/longtasks.mjs` with `OWNER=1` prints it (needs the build's source maps).

Re-run: build with `TOWN_DOUBLED=1 npx vite build --sourcemap` in packages/app, then
`CPU=4 E2E_PREBUILT=1 E2E_PORT=8851 npx playwright test -c tools/pw.config.ts` (edit the paths in pw.config.ts and chunk.spec.ts),
then `node tools/matchpath.mjs <trace.json>`. Traces here are gzipped (`gunzip -k`).
