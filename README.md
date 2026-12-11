# A solo match's first frame: traces and tools (branch claude/solo-first-render)

Chrome traces (Playwright + CDP, iPhone 13 emulation, CPU throttled 4x) from the tap that starts a solo match to 3 s after its board
shows: vs bots (the Bot level box's OK: the queue, then the first pre-game vote, where the board first draws) and Boss alone (Ginger's
tile, START). Main (36bedacf) and the branch alternated, 3 rounds; round 3's traces are here (gzipped).

Longest main-thread task after the tap, ms (rounds 1, 2, 3):

| | main | branch |
| --- | --- | --- |
| Solo vs bots: the vote screen's first render | 655, 839, 725 | 520, 459, 471 |
| Boss alone: the START tap | 593, 396, 422 | 575, 532, 462 (unchanged; noise) |
| Boss alone: his first sound, made on the page | 253, 252, 323 | 167, 134, 169 (other work; the sound is made in the worker) |

What the solo task was on main (4x): `board-foot.ts` laying the screen out three times (172 ms; a phone never reads its lines), the
first layout forced by OwnBoard's size read (157 ms), building ~3,000 SVG parts for the crowd's 100 dressed pawns, Preact's own work.
Left on the branch: the pawns (about 200 ms with their style and layout) and the first layout.

Re-run: build each with `TOWN_DOUBLED=1 npx vite build --sourcemap --outDir <dir>` in packages/app, edit the paths in tools/, then
`tools/compare.sh 3` (needs tools/first.spec.ts and pw.config.ts in one folder with a `{"type":"module"}` package.json).
`node tools/after-tap.mjs <trace>` prints the longest tasks; `AT=<ms> OWNER=1 node tools/longtasks.mjs <trace>` what's inside one.
