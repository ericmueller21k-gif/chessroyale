# perf-battle: the match screens, home and the queue on a phone's budget (Dec 3)

Main at `0a3ca68d`. The production build on the local Worker (`wrangler dev`, `ENGINE_OFF`, `MATCH_FILL_SECONDS:8`), headless Chromium
158 at 390 x 844 (iPhone 13's), **CPU slowed 4x** (CDP `Emulation.setCPUThrottlingRate`), a Chrome trace (devtools.timeline, plus
invalidation tracking for the "why" column) of 10 s per window. Probe: `notes/tools/perf-battle/perf-screens.probe.spec.ts` (copy it to
`e2e/`, run with `E2E_REUSE=1 E2E_PORT=<port>`; `PERF_ONLY=home,boss,crowd,tower,duel,squads`, `PERF_WHY=1`, `PERF_PROFILE=1`). Helpers:
`raf.cjs` (who asks for animation frames), `comp.cjs` (which animations the compositor refused, and why).

"Busy" is the main thread's task time over the window (a phone's core, est., since the CPU is slowed 4x). "Rest" is your move, nothing
touched; "play" is a move of yours at the window's start and what follows (the reveal, the boss's reply).

## The table

| Screen | State | Main thread busy | Script ms/s | Layouts/s | Layout ms/s | Style recalcs/s | Style ms/s | Paints/s | Frames p50 / p95 ms | Frames > 33 ms | Long tasks | Heap MB | DOM nodes | Workers |
|---|---|--:|--:|--:|--:|--:|--:|--:|--:|--:|--:|--:|--:|---|
| home | rest | 21% | 15 | 0 | 0 | 60 | 17 | 44 | 17 / 17 | 0 | 0 | 17 | 419 | 1 Stockfish |
| 50 v 50 queue, then its pre-game vote | rest | 96% | 18 | 28 | 53 | 35 | 159 | 261 | 17 / 67 | 88 | 0 | 27 | 9558 | 3 Stockfish |
| boss alone | rest | 36% | 94 | 65 | 14 | 69 | 28 | 106 | 17 / 17 | 0 | 0 | 37 | 844 | 3 Stockfish, Maia, sound |
| boss alone | play | 46% | 78 | 53 | 16 | 62 | 41 | 110 | 17 / 17 | 7 | 0 | 27 | 863 | 3 Stockfish, Maia, sound |
| tower floor 1 | rest | 36% | 30 | 83 | 20 | 87 | 36 | 103 | 17 / 17 | 2 | 0 | 34 | 1331 | 3 Stockfish, Maia, sound |
| tower floor 1 | play | 47% | 38 | 52 | 19 | 61 | 48 | 108 | 17 / 17 | 8 | 0 | 35 | 1366 | 3 Stockfish, Maia, sound |
| 50 v 50 (bots) | rest | 65% | 18 | 50 | 25 | 60 | 57 | 147 | 17 / 33 | 17 | 0 | 41 | 7053 | 3 Stockfish |
| 50 v 50 (bots) | play | 63% | 14 | 28 | 20 | 38 | 58 | 75 | 17 / 67 | 42 | 0 | 61 | 6736 | 3 Stockfish |
| 1 v 1 | time-control vote | 28% | 11 | 59 | 14 | 60 | 16 | 178 | 17 / 17 | 0 | 0 | 20 | 1337 | 3 Stockfish |
| 1 v 1 | rest | 8% | 7 | 1 | 1 | 0 | 0 | 2 | 17 / 17 | 0 | 0 | 18 | 1341 | 3 Stockfish |
| Squads | mode vote | 62% | 18 | 58 | 30 | 59 | 45 | 290 | 17 / 17 | 3 | 0 | 17 | 2568 | 3 Stockfish |
| Squads | rest (relay) | 26% | 14 | 9 | 17 | 13 | 13 | 18 | 17 / 17 | 8 | 0 | 16 | 5255 | 3 Stockfish |

No long task (> 50 ms) in any window. The cost is steady, every frame, for as long as the screen is up.

## The causes, ranked by what they cost (each one's root)

1. **The move clock's bar re-renders and lays the page out every frame, on every match screen** (`components/Countdown.tsx`,
   `TimerBar`). `useFrameNow()` sets state on every animation frame, so Preact renders the component 60 times a second, and each render
   writes a new `width: N%` (and `background`) on the two `.timer-fill` divs: `width` is a layout property, so every frame is a style
   recalc and a layout (the trace: "Inline CSS style declaration was mutated on DIV class='timer-fill'" then "Layout: Style changed",
   about 120 a second for the two bars). It is the whole of the audit's "61 layouts a second" in a boss battle (hiding the bars: 61 → 1
   layouts/s), and the same in the tower, the 50 v 50, the 1 v 1's vote and Squads' votes. Its rAF also keeps a main-thread frame
   running every vsync, which is what makes your pawn's bob cost a style recalc a frame (next item).
   *Fix:* the bar's shrink as a compositor animation (`transform: scaleX`, the Web Animations API, from the same times), the color
   and the seconds from a timer only when they change. → `claude/perf-battle-1`.
2. **The boss's sprite asks for a frame every vsync while its picture stands still** (`components/BossCharacter.tsx`, the `draw` loop:
   `requestAnimationFrame(draw)` unconditionally; 120 requests a second at rest in a solo battle, two loops). The God King's own loop
   (`GodKing.tsx`, `kingFrameAt`) already sleeps until his next frame change; the boss's doesn't. With the clock fixed, this is what still
   keeps a main frame running every vsync, and with it the pawn's bob restyled each frame: the bob itself is composited (checked: with
   every rAF loop stopped, the battle falls from 61 to 6 style recalcs/s, bob running). *Fix:* the same sleep as the God King's, from
   `pick(t)`, awake every frame only while a walk (`inPlace.run`) is on. (The characters' file; quality: same frames at the same times.)
3. **The pre-game vote (50 v 50 and Squads) renders the whole screen every frame, 100 SVG pawns in it** (`screens/Vote.tsx:199`,
   `useFrameNow()` in `VoteScreen`, plus the timer bar). About 9,500 DOM nodes; per frame Preact diffs them all, re-creates SVG paths
   ("Added/Removed from layout on path", about 300 a second, `blotchPath` in the profile), and `getBoundingClientRect` forces layouts
   (330 ms per 10 s). The pawns' `ia-twist` animation is on an SVG `<g>`, which the compositor can't run: each pawn's twist is a layout a
   frame. 96% of a slowed phone's main thread, a frame in five over 33 ms. *Fix (next after 1 and 2):* the screen renders on its own
   events (a vote landing, the clock's whole second) instead of every frame; then the twist's cost measured again.
4. **The 50 v 50's board restyles the whole document each frame** (rest: "StyleRecalc: Affected by :has() on HTML / BODY /
   .gm-main / .board-row", about 42 a second; 57 ms of style a second). The trigger is a per-frame DOM change under the board (the live
   picks, `LiveGhosts` in `screens/Crowd.tsx:57`, renders every frame with `useFrameNow`) matched by the stylesheet's `:has()` rules on
   `html`, `body` and `.screen.game`. *To do:* confirm the trigger once fix 1 is in (the timer's own mutations go away with it), then
   render the ghosts on their arrival times.
5. **Speech bubbles are placed every frame while a line shows** (`speech.tsx:244`, `useFrameNow(!!line)`; `placeBubble` 71 ms per 10 s
   in a solo battle's rest window, the God King's lines): a few seconds per line, so less than the above.
6. **Home's "View profile" shine** (`.fd-hero-profile-text`, `fd-profile-sweep`, `styles.css:11400`): a `background-position`
   animation, which the compositor can't run, so 60 style recalcs and about 44 paints a second for as long as home is up, though it moves
   only in the first 1.8 s of every 6 (it holds the other 70%). 21% of a slowed phone's main thread at rest on home. A fix that keeps the
   same pixels: run the sweep once per 6 s (the animation's 1.8 s part, then a pause) instead of an infinite animation whose 70% is a hold.
7. **Engine workers after a battle** (the audit's issue 6): 3 Stockfish, Maia and the sound worker alive during a battle on 4 cores. Still
   to measure: what is left on home after a battle without a reload (the audit's numbers were after a reload).

The 1 v 1 in play is quiet (8%, no per-frame work at rest), as is the God King's sprite (it sleeps between frames).

## What the first two fixes taught (Dec 3, later)

- **2, the boss's sprite loop, measured:** on fix 1's build, holding only that loop to 10 Hz takes a resting Gingerbread battle from 61
  to 22 style recalcs a second and its style time from 50 to 24 ms a second (CPU 4x). Worth doing, but it is the characters' file and
  every boss's frame timing runs through it (figure runs, in-place runs, Moo's rest, Hollow's lights, the suit, cues and haptics), so it
  needs a wake-up on each of those besides the sleep. Next after the director's word on lanes (`sprite-loop-cost.cjs`).
- **3b, the vote's glides:** with the per-frame render gone (fix 2), a vote is still saturated while pawns glide in. Each glide is a 700 ms
  `left`/`top` transition (`styles.css`, `.vote-layer.animate .vote-pawn`), so a hundred pawns lay out and repaint a 9,000-node page
  every frame (paint and layerize are about 70% of it; script is about 10 ms a second). The fix is the glide as a transform (same path
  and easing, on the compositor). It changes how every pawn moves, so stills frame by frame first.
- **The queue itself is light** (232 nodes, nothing running while you wait for people). The 84% "queue" in the table is the bots' seats
  filling in at once (99 avatars in a few seconds) and the vote that follows.
- **50 v 50's ":has()" storm** was mostly the clock's bar: fix 1 takes it from about 42 to 5 a second. What is left at rest is
  `LiveGhosts` rendering every frame and calling `match.standings()` (the whole leaderboard) each time (`ghostPicks`), cause 4.

## Fixes (one branch each, quality unchanged)

| # | Branch | Cause | Before → after (rest, CPU 4x) |
|---|---|---|---|
| 1 | `claude/perf-battle-1` (`f27c366e`) | the clock's bar (1) | boss alone: layouts 65 → 1/s, paints 106 → 3/s, script 94 → 32 ms/s, busy 36% → 23%; tower 36% → 20%; 50 v 50 65% → 55% (`notes/pr-body-perf-battle-1.md`) |
| 2 | `claude/perf-battle-2` (`57250051`) | the vote screen's per-frame render (3) | after the pawns land: 89% → 40% busy (on top of fix 1), 90% → 17% (on main); same landing timing to the frame (`notes/pr-body-perf-battle-2.md`) |
