# Review: the town frame-drop hunt's Top 3 (Dec 21)

Read-only review of `swarm.md` on `swarm/town-perf` (65 findings, ten Haiku helpers, none measured), against main at `de67cd3c`.

**Short answer: nothing dramatic.** All three of the Top 3 are real in the code, and all three are small. None is a drop a player
would feel on a phone. F4.3 is worth its ten-line fix; the other two are optional tidy-ups.

## How I measured

An unminified build (`vite build --minify false`), `wrangler dev --var TEST_SWITCHES:1`, headless Chromium as a phone (390 x 844,
ratio 3), CPU slowed 4x over CDP, V8's sampling CPU profiler (200 µs) for 6 s per scene. The number that counts is **JS ms a frame
by function** (a function's time with everything it calls). Frame rates mean nothing here: this container draws WebGL in software,
so every frame was 50 to 100 ms of GPU emulation whatever the JS did. Each figure is one run, not an average.

| Scene (4x slowed) | All JS a frame | The finding's share |
| --- | --- | --- |
| Town at rest, start square | 7.2 ms | (baseline; GC 0) |
| Standing at the marble statue, quote up | 6.4 ms + 1.2 ms GC | `quote` 1.0 ms (`layout` 0.86, of it `wrapQuote` 0.6, `lineWidth` 0.47), and the GC it causes: 1.2 ms a frame against 0 at rest |
| Puddles' shop room at rest | 4.9 ms | `drawBack2d` 0.96 ms (`flat` 0.77, `tri` 0.53); the room sends 2,878 triangles in 4 draw calls |
| Town load (old renderer's tags) | 8.0 s load | `Renderer.paintTag` 19.8 ms for the load's tags: about 1 ms a tag |

## The Top 3

**1. F4.3, the statue's quote re-wrapped every frame (`close3d.ts:283-300`): real. Cheap tidy-up, and the one to do.**
The code is as described: `layout()` stores only a size that fits (`continue` at `:293` comes before `lays.set`), so every too-big
size is wrapped again each frame, for both leadings. Measured: about 1 ms of JS a frame at 4x, plus garbage (a key string per size,
a split and line strings per wrap) that brought the collector from 0 to about 1.2 ms a frame. So roughly 2 ms a frame on a slow
phone, a third of the town's JS while you stand there. It is not a felt drop: the view is at rest, and the town's JS has 9 ms of
room in a 16.7 ms frame. The helpers' guess (0.5 to 2 ms) was about right; "a few ms" in the Top 3 text was high.
Fix (about 10 lines): one slot in `Close3D`, `{ i, fw, fh, lay }`; `layout()` returns it when `i`, `fw` and `fh` match, else
computes and stores it (null too). `clear()` empties it. `fw` and `fh` already carry the DPR. Light lane; `town.spec.ts`'s statue
tests cover it.

**2. F10.1, a shop room's floor laid every frame at rest (`ShopRoom.tsx:3071-3083`, `:2932`): real, by design. Leave it, or a cheap tidy-up later.**
The engine branch does skip the `still` copy; its comment says so ("Nothing is kept"), and `docs/areas/world-engine.md:366` records
that the kept back is `?engine=old` only since Dec 9. Measured: 0.96 ms a frame at 4x in a 20-square room, a fifth of the room's
4.9 ms of JS. The Nov 11 problem (20 fps against 60) was Canvas 2D's clipped triangles; on the GPU pen the same floor is 4 draw
calls. The proposed fix (a kept picture of the floor as one full-screen quad) adds a canvas, an upload and a second code path to
save under 1 ms, and the floor's "nothing shifts" rule (`B = 1`) is easy to break with it. Not worth that. If anyone is in the file
anyway: skip a square whose row is wholly off screen before its four projections.

**3. F6.9, the old renderer's name tags made on the 3D path (`Town.tsx:4212-4215`, `:2704`): real waste, tiny. Cheap tidy-up.**
Confirmed: on the 3D path `others()` calls `r.askTags(came)`, and `pumpSoon` paints them on the old renderer's hidden 2D canvas.
`drawTag` is reached only from `Renderer.draw`, which the 3D path never calls (`Town.tsx:2583`); the engine paints its own
(`engine3d.ts:215`). The cost is about 1 ms a newcomer at 4x, in a timer between frames, capped at 3 ms a slice. One player
arriving is nothing, and 55 at once is about 50 ms spread over a second. Before launch the town holds only Eric, so today it's zero.
The load does the same for everyone in the town (`askAhead` → `askTags`, and the homes' names): about 47 ms of an 8 s load at 4x.
Fix (2 lines): `if (!dressLater && !eng) r.askTags(came)` and keep the `pumpSoon()`. Don't remove the `r.svc.pump` slice in
`pumpSoon`: the old service still makes what the screen reads from it (the chips' faces, your dressed pawn, `Town.tsx:1989-1993`).
The Top 3's proposed fix would have cut that too.

## Runners-up

- **F2.2** (`hidden()` rays, `engine3d.ts:1212`, `:1350`): **not worth fixing.** Measured 0.02 ms a frame at 4x at the start square
  with the 20 bots; all of `labels` is 0.3 ms. I did not measure the "Everyone" names mode, where more tags pass the alpha test.
- **F4.2** (`ground-gl.ts` `mesh`): **not real on the default path.** `engine3d.ts` doesn't import `ground-gl.ts` or `paint-gl.ts`;
  they run only with `?engine=old`. H6 said so in the file, and the Top 3 text still listed it as "next".
- **F9.1** (the town's files loaded twice): **real and already known.** `Town.tsx:3955-3958` names it ("Dec 8, neon's second audit's
  known list") and lets the old load's pages go after warm-up. It's a memory peak during the load, not a frame cost. Handing the
  engine the decoded pages is the real fix, and it's a job of its own (targeted lane), worth a phone memory check first.

## Did the hunt find anything the earlier work missed?

Yes, two small things: F4.3 and F6.9 are new (neither is in `docs/areas/town-square.md`, `world-engine.md` or the town's lessons),
and both are leftovers of moving to the 3D engine. Nothing in the 65 findings explains a stutter Eric would see; the earlier work
(the Dec 6 stutter hunt, the `?report` rows, the perf specs) had the frame's real costs covered. The frame at rest is about 7 ms
of JS at 4x, and its top entries are the engine's own draw and buffer uploads, which no finding touches.

## About the method

Ten readers with no measurement over-rated what they could see in the code: the top vote went to a real cost, but votes followed
how clear the code looked, and one runner-up was on a path players don't run. A profile of three scenes took less time than the
reading and ranked them at once. Next time: profile first (`scripts/town-stutter.mjs profile=1` on an unminified build), then
send readers only at what the profile names.
