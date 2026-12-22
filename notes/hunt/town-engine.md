# Town and engine hunt (finder 1), Dec 22, 2026

Measured on `996c5fd5` (the town, the engine and the Colosseum are the same on main now; the maze's files changed since, its frame loop didn't). Production build, local server only, phone
390 × 844 (iPhone 13's settings) and laptop 1366 × 768, normal speed throughout: the 4x slowdown wasn't needed. No game code was changed.

**In short:** the engine is in good shape. Standing in the town costs our script 1.2 ms a frame, with no layout and no style work, and ten minutes of walking grow nothing. The waste is in
**screens that keep drawing when nobody can see them or nothing has changed**: a room under an open page, the maze under its big map, and the arena between its flames' frames. The town's load also
**fetches and decodes every picture twice**, because the old renderer still loads beside the engine.

**Read these numbers with care.** This machine draws WebGL in software, so its frame rate says nothing about a phone's. The numbers that carry over are our script's ms a frame, the calls and bytes
sent to the graphics chip, and whether a frame's pixels differ from the last one's. I had no real phone, so the graphics chip's own time is **not measured** anywhere below. "At 60 fps" figures are worked out: ms a frame × 60.

## The table (phone; laptop in brackets where it differs)

| Screen | Our script, ms a frame | Layouts, style passes a second | Calls to the chip a frame | Sent a frame, KB (in uploads identical to the last) | Frames of 60 with no pixel changed | Pictures held, MB |
| --- | --- | --- | --- | --- | --- | --- |
| Town, standing | 1.22 (1.33) | 0, 0 | 221 (228) | 4.4 (3.4) | 0 | 118 |
| Town, walking | 1.74 (1.54) | 0.2, 0.2 | 264 (269) | 4.1 (1.6) | 0 | 118 |
| Town, 40 more people | 1.27 | 0, 0 | 224 | 13.4 (10) | 0 | 118 |
| Town, night | not measured | not measured | 274 (279) | 3.3 (2.8) | 0 | 118 |
| **Town under an open page** | 0.05 | the page's own | **0** | 0 | 60 | 118 |
| **Room under an open page** (Babur's) | **0.84** | the page's own | **84** | **175.5** | 0 | 139 |
| Babur's room, standing | 0.75 (0.86) | 0, 0 | 84 (81) | 175.5 (17.3) | 1 (4) | 139 (135) |
| Smudgy's room, standing | 0.88 (0.80) | 0, 0 | 84 (81) | 194.7 (132) | **41 (43)** | 139 (135) |
| Maze, standing | 0.64 (0.55) | 0, 0 | 87 | 8.6 (6.2) | 0 | 22 |
| **Maze under the big map** | **0.68** (0.62) | 0, 0 | **87** | **8.6** | 0 | 22 |
| Colosseum | 0.13 (2.02, see the small list) | 19 to 44, 21 to 51 (12, 16) | 36 | 0.1 | **40** (12) | 24 |

The KB column is the phone's. The laptop's were close: town 6.2 standing and 5.0 walking, rooms 163 to 203, maze 8.6, Colosseum 0.1.

**Memory, ten minutes walking in the town** (phone, after a full collection each minute): 24.9 → 27.0 MB, level from minute 8. Pictures on the chip 117.6 MB throughout, the same 8. Listeners 134 throughout.
Buffers 178 → 226 in the first minute, then level. Page nodes 3,181 → 3,411, about 20 a minute (small list). Standing still can't be measured for ten minutes: the town sends you home after five, by design. Those first
four minutes were flat too (laptop, 25.2 → 26.4 MB).

**Requests:** 23 to 26 a minute: `/api/live` 12, `/api/town/here` 11, `/api/status` 1, `/api/events` 1. No socket. This was the local server's guest, who only watches. A signed-in player's beat also goes out when they
change squares, checked once a second (`town/here-net.ts`, `check`), so more while walking; I read that and didn't measure it.

## Known items

| Known item | Now |
| --- | --- |
| perf-town 1: the camera's work done again while it stands still (box plans, ground, haze) | **Gone for players.** It was the old renderer's; everyone has been on the engine since Dec 7. Its draw doesn't run (0 samples in the profile) |
| perf-town 2: garbage from each frame | **Not seen as a cost** in the town at rest; 0.02 ms a frame in a room, 0.07 in the maze |
| perf-town 4: SVG documents left after leaving the town | **Still there**, as described: 9 documents in the town, 20 after it closed. Limited by Chrome's own cache |
| perf-town 5: no layout at rest | **Holds** |
| Neon 1 #5, neon 2 #1 and #3: leaks over a long visit | **Fixed**: ten minutes above |
| Neon 1 #6: a full-size hidden canvas behind the engine | **Fixed**: that canvas is 0.17 MB now |
| Neon 1 #8: whole buffers sent for one label | **Fixed**, but what is sent is mostly unchanged (finding 6) |
| Neon 2, the list's 3: pictures decoded twice, two renderers in memory | **Half fixed.** The decoded files are let go once the engine is up; they're still fetched and decoded twice, and the old renderer still makes pictures only it uses (finding 2) |
| Neon 2 #5: one long stall in the load | **Fixed**: the load goes in named steps |
| town-render-neon 2: a second canvas laid over the town for the edge chips | **Still there**: one canvas of 8.2 MB on the phone. Redrawn only when a chip moves, so nothing at rest |

## Findings, best first

### 1. A room keeps drawing at full rate under a page opened over it
- **Where:** `packages/app/src/town/shops/ShopRoom.tsx:3457` (`run`) and `:3358` (`frame`). The town stops for this at `packages/app/src/town/Town.tsx:356` (`squeeze(narrow || covered || crateUp)`), but nothing tells the room.
- **What:** Quests, Shop & crates and Friends in the phone's bar open over a room, as over the town. The town was made to stop under them on Nov 30. The room was missed.
- **Now:** Shop open over Babur's room: 84 calls, 6 draws and 175.5 KB **every frame**, 0.84 ms of our script a frame. Shop open over the town: 0 calls, 0 draws, 0.05 ms.
- **After (expected):** 0, as the town. At 60 fps that is about 50 ms of script and 10 MB of uploads a second, and all of the chip's drawing of the room.
- **Smallest fix:** hand the room the same "covered", and check it where `openingUp()` is checked (`:3458`), with a stop and a start as it changes, as `onOpeningUp` does at `:3474`. A few lines, and the way is already there for crates.
- **Risk:** low. Coming back must draw at once. Anything timed in the room (an intro, a walk) must take up where it was; `run()` already restarts the clock for a hidden tab and for a crate opening.
- **A player would notice:** the Shop scrolls with the phone to itself, and less heat and battery. The room looks the same on return.

### 2. The town's load fetches and decodes every picture twice, and the old renderer makes pictures nobody sees
- **Where:** `packages/app/src/town/Town.tsx:3853` (`loadBaked`, the old renderer's) then `packages/app/src/town/engine3d.ts:2115` (`loadPages`, the engine's). What's made for the old renderer only: `packages/app/src/town/render.ts:2219` (`propMask`) and parts of `askAhead` (`:3650`).
- **Now:**
  - 38 files, **76 decodes**, 77 fetches of 39 addresses. One set is 22.3 million pixels, about **89 MB** decoded. Both sets are in memory together until the engine is up. Phone and laptop alike.
  - The engine takes all 38 of its own set. The old set is read 219 times: **189 are `propMask`** (which pixel of a home a tap is on, asked only by the old renderer's taps: the engine has its own `pick`). The other 30 are the places' and sidekicks' faces and two statues.
  - `propMask` takes **50 to 54 ms** of our script. The old name tags, home names, clouds and suns take about 15 to 20 ms more; the engine makes its own.
  - Those canvases stay for the whole visit: about **17 MB** of the 32 MB of canvases held (propMask's 9.3, names 3.1, tags 1.8, clouds 1.4, suns 1.3).
- **After:** decoding once was tried from outside the game (the script's `loadonce`, 6 loads each way, in turn): 76 → **38** decodes, and the "unpacking" step 178 → **132 ms** (medians; ranges 156 to 203 and 109 to 202, so they overlap). **The whole load didn't get measurably
  shorter here** (3.04 → 3.03 s), because most of it is this machine's software drawing. Leaving out `propMask` and the rest should take about 70 ms more (from the profile, not tried). The sure gain is memory: about 89 MB less at the load's peak and 17 MB less for the visit.
- **Smallest fix, in two steps:** (a) with the engine on, decode the old load's files the way the engine asks (`premultiplyAlpha: "none"`) and hand those pages to `startTown3D` in place of `loadPages`. (b) With the engine on, leave `propMask` out of `plan()`, and the tags, names, suns and clouds out of `askAhead`.
- **Careful, still needed from the old renderer:** the faces (edge chips, the map, cards) and the **statues' close-up drawings** (`closeStep`, about 72 ms): the engine shows those (`town/close3d.ts`, `fine`).
- **Risk:** medium. (a) changes how the faces are cut: compare their pixels. The engine lets its pages go after upload, and the old load lets its own go later, so exactly one of them must own them; a lost context still loads them again (`engine3d.ts:2042`). (b) is only safe with `?engine=old` left as it is.
- **Or wait:** all of this goes by itself when the old renderer is retired, which was planned for about two weeks after Dec 7, once Eric has played on the engine. If that's near, do only that.
- **A player would notice:** a slightly shorter loading screen, and less chance of an iPhone reloading the page as the town opens.

### 3. The maze keeps drawing under its big map
- **Where:** `packages/app/src/dungeon-tokens/DungeonTokens.tsx:521` (`frame`), which always asks for the next one. `mapOpen` (`:237`) isn't looked at.
- **Now:** map open or closed, the same: 87 calls, 9 draws, 8.6 KB and 0.68 ms of script a frame (closed: 0.64). The map is a full-screen sheet, 94% opaque (`.dt-bigmap`), and takes every tap.
- **After (expected):** nothing drawn while the map is open: about 41 ms of script a second at 60 fps, and the chip's whole picture of the forest, the heaviest scene here for it (the lowest frame rate in software, 16 fps against the town's 18 and a room's 34 to 39).
- **Smallest fix:** stop the loop while `mapOpen` is true and start it as it closes.
- **Risk:** low. Through the 6% that isn't opaque, the snow would hold still behind the map. In the phone still I could barely see the maze at all. Check that a walk can't be under way as the map opens, or let it finish first.
- **A player would notice:** nothing but less heat.

### 4. The Colosseum is drawn 60 times a second for a picture that changes about 13 times
- **Where:** `packages/app/src/colosseum/Colosseum.tsx:165` (`frame`), which calls `arena.draw` every time.
- **What:** at rest only the flames (a frame every 120 ms, `sprites/arena-pillar.ts:108`) and the banners (every 220 ms, `sprites/arena-banner.ts:79`) move. Animations are off by default there, so a move's piece jumps.
- **Now:** phone: **40 of 60 frames in a row had no pixel changed**. Laptop: 12 of 60, but at 15 fps in software, so each frame spans more time.
- **After (expected):** 8.3 + 4.5 = at most 13 draws a second in place of 60, about 78% fewer. Our script is small already (0.13 ms a frame): the gain is the chip's, a full screen with smoothing on.
- **Smallest fix:** keep what the last draw used (the view, the turn, the size and shift, the two frame numbers, whether a slide or the crowd's jump is under way, and a counter bumped by `setPieces`, `setCrowd`, `setProps`, `setPieceStyle`) and skip the draw when it's the same. A canvas not drawn to keeps its picture.
- **Risk:** low to medium. Forget one of those and the arena looks stuck. `e2e` reads its pixels (`sample`), which must draw first.
- **Worth:** smaller than its size: it's a side page ("Look inside").
- **A player would notice:** nothing but less heat and battery while watching a game there.

### 5. A room at rest sends its whole picture again every frame, and in some rooms nothing has changed
- **Where:** `packages/app/src/world/pen.ts:642` (`flush`; the uploads at `:657` and `:662`), from `ShopRoom.tsx:3358`.
- **Now:** 159 to 237 KB every frame in the 14 bosses' rooms measured. Standing still, **175.4 of Babur's 175.5 KB are the same bytes in the same places as the frame before** (Smudgy's: 194.6 of 194.7). Walking, 119.6 of 155.8 and 148.4 of 185.5.
  Frames of 60 with no pixel changed (phone): Smudgy 41, Puddles 30, Boingo 26, Big Boy 22, Sawyer 5, Grex 2, Babur 1, and 0 in Ginger's, Hollow's, Moo & Moon's, Alfil's, Chub & Chirp's, Wrangler's and Folio's (something small always moves).
- **After (expected):** in the first four rooms 37 to 68% of frames skipped at the frame rates here, and more at 60 fps. In the others no draw is saved, only the bytes.
- **Smallest fix:** in `flush`, compare the frame's vertices, indices and runs with the last frame's. All the same, no picture touched and the size the same: skip the clear, the upload and the draws (the clear moves from `begin` to `flush`).
- **Risk:** medium: a resize, a lost context, or the engine drawing on the same canvas in between must force a draw. The comparison itself costs a little, not measured.
- **Worth:** modest. The upload is only 0.04 ms of the room's 0.91 ms frame (profile), so sending less isn't the gain; skipping the chip's work is. Working out the still back again each frame (`drawBack2d`) is 0.20 ms, and keeping its vertices while the camera rests would save that in every room, but that's a larger change.
- **A player would notice:** nothing but less heat.

### 6. The town sends its small buffers every frame, most of them unchanged
- **Where:** `packages/app/src/world/engine.ts`, `Batch.end` (about `:908`): every batch marks its buffers for upload each frame.
- **Now:** 33.5 uploads a frame standing, **25.7 of them exactly what the chip already held** (77%). Laptop 25 of 33.8, maze 8.1 of 11, forty more people 10 of 13.4 KB. By bytes in place, 3.3 of 3.4 KB. Three.js's buffer updates are 0.14 ms of the town's 1.36 ms frame in the profile.
- **After (expected):** about 26 fewer uploads a frame and at most 0.1 ms, 7 to 8% of the town's script.
- **Smallest fix:** as a rectangle is written, note whether any number differs from what's there. In `end`, mark only the buffers that changed.
- **Risk:** low to medium. The sorted order and a changed count need their own check. A lost context isn't a problem, since Three.js sends everything again.
- **A player would notice:** nothing.

### 7. One new name tag or bubble rebuilds a whole page's smaller copies
- **Where:** `packages/app/src/world/engine.ts:1732` (`copyPictures`), the page's `generateMipmaps` on its last picture.
- **Now:** a 2048 × 2048 page is made again at every smaller size for a picture of 672 to 5,000 pixels: 2 times in 6 s standing, 9 in 6 s walking on the phone, 16 on the laptop. It's between frames, never inside one.
- **After (expected):** unknown: it's the chip's time, which I couldn't measure. Pages of 1024 for tags and bubbles would make each rebuild a quarter of the size, at the price of another draw or two.
- **Risk:** medium for an unmeasured gain. Two other ways were measured on Dec 8 and cost more (`docs/areas/world-engine.md`, "A crowd goes up between frames"). **I'd leave it** unless a real phone's `/town?report` shows hitches as people arrive.
- **A player would notice:** nothing I could show.

### 8. The Colosseum's eval bar lays the page out on every frame it moves
- **Where:** `packages/app/src/colosseum/colosseum.css:314` (`.col-eval-w`, `transition: height 0.4s`).
- **Now:** its height was moving in 207 of 1,148 frames over 25 s (13 plies). 19 to 44 layouts a second on the page as is, 2.8 in the one run with that transition off; layout and style together 6 to 16 ms a second. The runs differ a lot with the game being played, and a run with the clock's redraw
  off as well read 31.5, so take the bar as **a** cause, not the only one.
- **After (expected):** a few ms a second less.
- **Smallest fix:** `transform: scaleY()` from the bottom in place of the height, as the match's timer bar was changed.
- **Risk:** very low.
- **A player would notice:** nothing.

## Could be cleaner (small, or no number)
- `/api/live` (12 a minute) and `/api/town/here` (11 a minute) both ask every five seconds in the town. One could carry the other, which would halve a town player's requests. It's a change to two servers' answers: for `ops` to weigh.
- About 20 page nodes a minute appear during a walk and stay after a collection. 230 in ten minutes is harmless. Not traced.
- A street's 118 MB of pictures stay on the chip while you're in a room, for a quick way out. By design; noted because the two together (139 MB, 159 in Grex's) are the most the chip holds.
- The Colosseum's script read 2.02 ms a frame on the laptop and 0.13 on the phone. One run at 15 fps in software, probably our calls waiting on the drawing; not chased.
- For the shop's lane: with the Shop page open over the town, its own page does 60 style passes and 19 layouts a second.

## Not measured
The chip's own time on a real phone or laptop; the tower, the town shop, Don Dough's, the other bosses' rooms not named above; night's script time; a signed-in player's beats while walking.

## How to repeat it
From a clean checkout: `npm ci && npm run build`, save the script below as `e2e/hunt-town.spec.ts` (**don't commit it**), then:

```sh
# HUNT = the screens, HUNT_DEV = phone or laptop, HUNT_PASS = what to measure, HUNT_OUT = where the JSON goes. Playwright starts and stops the server.
run() { E2E_PREBUILT=1 PW_CHROMIUM=/opt/pw-browsers/chromium E2E_PORT=$1 HUNT=$2 HUNT_DEV=$3 HUNT_PASS=$4 HUNT_TAG=-$4 HUNT_OUT=/tmp/hunt \
  npx playwright test e2e/hunt-town.spec.ts --project desktop --workers ${5:-1} --retries 0 --fully-parallel --trace off; }
mkdir -p /tmp/hunt
# Script time, layouts, style passes: nothing else running, one worker, the counters off
HUNT_SECS=5 run 8834 town,walk,busy,maze,mazemap,arena,tiger,smudgy phone cpu     # the table (then laptop, without busy)
HUNT_SECS=8 run 8835 layer phone cpu                                              # finding 1
HUNT_SECS=10 run 8836 arena,arena-noeval,arena-notick phone cpu                   # finding 8
HUNT_SECS=25 run 8837 arena-what phone cpu                                        # finding 8: what moves on the page
# Calls, bytes, pixels: counts, so several at once is fine
HUNT_SECS=6 run 8838 town,walk,night,busy,maze,mazemap,arena,tiger,smudgy phone gl,px 3   # the table (then laptop)
HUNT_SECS=4 run 8839 layer,room-gingerbread,room-grex,room-bigboy,room-hollow,room-moo,room-alfil,room-clown,room-hopper,room-gardener,room-sawyer,room-pig,room-folio phone gl,px 3   # findings 1, 5
run 8840 load phone gl                                                            # finding 2: decodes, fetches, who reads which set, canvases held
HUNT_RUNS=6 run 8841 loadonce phone x                                             # finding 2: decoded once, in turn with as is
HUNT_WALK=1 HUNT_MIN=10 run 8842 mem phone gl                                     # memory and requests (without HUNT_WALK: standing, home after 5 minutes)
```

What the names mean: `upKB` sent a frame, `sameKB` in uploads wholly equal to what the buffer held, `eqKB` bytes equal in place, `identical` frames of 60 whose every pixel is the last frame's.
`load` also prints `used`: `default` is the old renderer's set of decoded pictures, `none` the engine's.

For names in a profile, build once unminified (`cd packages/app && npx vite build --minify false`), then `HUNT_SECS=6 run 8843 town,walk,maze,tiger,smudgy phone prof` and `run 8844 loadprof phone x`, and read a file with
`python3 prof.py <file.cpuprofile> <frames, from the run's line; 1 for loadprof> 30`. (`load`'s stacks and canvases also read best on that build.) Build again normally before timing anything.

### prof.py

```python
import json,sys,collections
# prof.py <file.cpuprofile> <frames> [n]: ms a frame by function, self and inclusive
d=json.load(open(sys.argv[1]));N=int(sys.argv[2]);top=int(sys.argv[3]) if len(sys.argv)>3 else 30
nodes={n['id']:n for n in d['nodes']};par={}
for n in d['nodes']:
    for c in n.get('children',[]):par[c]=n['id']
self_=collections.Counter()
for s,dt in zip(d['samples'],d['timeDeltas']):self_[s]+=dt/1000
nm=lambda n:f"{n['callFrame']['functionName'] or '(anon)'} {n['callFrame']['url'].split('/')[-1][:24]}:{n['callFrame']['lineNumber']+1}"
S=collections.Counter();I=collections.Counter()
for i,ms in self_.items():
    S[nm(nodes[i])]+=ms;seen=set();k=i
    while k is not None:
        a=nm(nodes[k])
        if a not in seen:seen.add(a);I[a]+=ms
        k=par.get(k)
print('SELF');[print(f'{v/N:7.3f} {k}') for k,v in S.most_common(top)]
print('INCL');[print(f'{v/N:7.3f} {k}') for k,v in I.most_common(top+25)]
```

### e2e/hunt-town.spec.ts

```ts
// The improvement hunt, town-engine (Dec 22): what each 3D screen redraws and sends to the graphics chip, at rest and moving.
// HUNT=town,walk,... picks the screens; HUNT_DEV=phone|laptop; HUNT_PASS=gl,cpu,px,prof; HUNT_OUT=<folder>.
import { writeFileSync } from "node:fs";
import { devices, type Browser, type Page } from "@playwright/test";
import { tapInTown, test, townReady } from "./helpers.ts";

if (process.env.PW_CHROMIUM) test.use({ launchOptions: { executablePath: process.env.PW_CHROMIUM } });
const DEV = process.env.HUNT_DEV ?? "phone";
const OUT = process.env.HUNT_OUT ?? ".";
const PASS = (process.env.HUNT_PASS ?? "gl,cpu,px").split(",");
const SECS = Number(process.env.HUNT_SECS ?? 6);
const EXTRA = process.env.HUNT_EXTRA ?? "";
const CTX = DEV === "phone" ? { ...devices["iPhone 13"] } : { viewport: { width: 1366, height: 768 }, deviceScaleFactor: 1 };

/** In the page, before anything runs: every WebGL 2 call counted, every buffer upload compared with what that place held already. */
function probe() {
  const w = window as any;
  const G = (w.__gl = { on: false, calls: 0, draws: 0, up: 0, upB: 0, sameB: 0, sameN: 0, eqB: 0, tex: 0, texPx: 0, mip: 0, clears: 0, uni: 0, by: {} as Record<string, number>, texB: 0, bufB: 0, bitmaps: 0, bitmapPx: 0, bitmapLog: [] as any[], stacks: {} as Record<string, number>, stack: false });
  const P = WebGL2RenderingContext.prototype as any;
  const T = (w.__texB = new Map<any, number>());
  const B = (w.__bufB = new Map<any, Uint8Array>());
  let unit = 0;
  const units: Record<string, any> = {};
  const bufs: Record<number, any> = {};
  const wrap = (n: string, f: (gl: any, a: any[]) => void) => {
    const was = P[n];
    P[n] = function (...a: any[]) {
      f(this, a);
      return was.apply(this, a);
    };
  };
  const stack = (what: string) => {
    if (!G.stack) return;
    const s = `${what} ${(new Error().stack ?? "").split("\n").slice(4, 9).map((l) => l.trim().replace(/^at /, "").replace(/\(?https?:\/\/[^/]+\/assets\//, "(")).join(" < ")}`;
    G.stacks[s] = (G.stacks[s] ?? 0) + 1;
  };
  for (const n of Object.getOwnPropertyNames(P)) {
    const d = Object.getOwnPropertyDescriptor(P, n)!;
    if (typeof d.value !== "function" || n === "constructor") continue;
    wrap(n, (_gl, a) => {
      if (n === "activeTexture") unit = a[0];
      else if (n === "bindTexture") units[`${unit}|${a[0]}`] = a[1];
      else if (n === "bindBuffer") bufs[a[0]] = a[1];
      else if (n === "deleteTexture") T.delete(a[0]);
      else if (n === "deleteBuffer") B.delete(a[0]);
      else if (n === "texStorage2D") T.set(units[`${unit}|${a[0]}`], a[3] * a[4] * 4 * (a[1] > 1 ? 4 / 3 : 1));
      else if (n === "texStorage3D") T.set(units[`${unit}|${a[0]}`], a[3] * a[4] * a[5] * 4 * (a[1] > 1 ? 4 / 3 : 1));
      else if (n === "texImage2D") a[1] === 0 && T.set(units[`${unit}|${a[0]}`], a.length > 6 ? a[3] * a[4] * 4 : (a[5]?.width ?? 0) * (a[5]?.height ?? 0) * 4);
      else if (n === "bufferData") B.set(bufs[a[0]], typeof a[1] === "number" ? new Uint8Array(a[1]) : a[1] ? new Uint8Array(new Uint8Array(a[1].buffer ?? a[1], a[1].byteOffset ?? 0, a[1].byteLength)) : new Uint8Array(0));
      if (n === "bufferSubData") {
        const src = a[2];
        const E = src.BYTES_PER_ELEMENT ?? 1;
        const off = (a[3] ?? 0) * E;
        const len = a[4] ? a[4] * E : src.byteLength - off;
        const now = new Uint8Array(src.buffer ?? src, (src.byteOffset ?? 0) + off, len);
        const had = B.get(bufs[a[0]]);
        let same = 0;
        if (had && had.length >= a[1] + len) {
          for (let i = 0; i < len; i++) if (had[a[1] + i] === now[i]) same++;
          had.set(now, a[1]);
        }
        if (G.on) ((G.up += 1), (G.upB += len), (G.eqB += same), (G.sameB += same === len ? len : 0), (G.sameN += same === len ? 1 : 0));
      }
      if (n === "texSubImage2D" || n === "texSubImage3D" || n === "texImage2D") w.__use?.(n, a[a.length - 1]);
      if (!G.on) return;
      G.calls++;
      G.by[n] = (G.by[n] ?? 0) + 1;
      if (n.startsWith("draw")) G.draws++;
      else if (n.startsWith("uniform")) G.uni++;
      else if (n === "clear") G.clears++;
      else if (n === "generateMipmap") (G.mip++, stack("mip"));
      else if (n === "texSubImage2D" || n === "texSubImage3D" || n === "texImage2D" || n === "texImage3D") {
        G.tex++;
        const o = a[a.length - 1];
        const px = n === "texSubImage2D" ? (a.length === 7 ? (o.width ?? 0) * (o.height ?? 0) : a[4] * a[5]) : n === "texSubImage3D" ? a[5] * a[6] * a[7] : 0;
        G.texPx += px;
        stack(`${n} ${px}`);
      }
    });
  }
  w.__bmp = new WeakMap();
  w.__used = {} as Record<string, number>;
  w.__usedPx = {} as Record<string, number>;
  w.__useBy = {} as Record<string, number>;
  const use = (how: string, o: any) => {
    const k = o && typeof o === "object" ? w.__bmp.get(o) : null;
    if (k === "default") {
      const st = (new Error().stack ?? "").split("\n").slice(3, 10).map((l) => l.trim().replace(/^at /, "").replace(/\(?https?:\/\/[^/]+\/assets\//, "(")).join(" < ");
      w.__useBy[st] = (w.__useBy[st] ?? 0) + 1;
    }
    if (k) (w.__used[`${k} ${how}`] = (w.__used[`${k} ${how}`] ?? 0) + 1);
  };
  // Every canvas given a 2D context, by who made it: which are still held after a collection (4 bytes a pixel).
  w.__cv = [] as any[];
  const seen = new WeakSet();
  const gc0 = HTMLCanvasElement.prototype.getContext as any;
  (HTMLCanvasElement.prototype as any).getContext = function (...a: any[]) {
    if (a[0] === "2d" && !seen.has(this)) {
      seen.add(this);
      w.__cv.push([new WeakRef(this), (new Error().stack ?? "").split("\n").slice(2, 9).map((l) => l.trim().replace(/^at (async )?/, "").replace(/ ?\(?https?:.*/, "")).join(" < ")]);
    }
    return gc0.apply(this, a);
  };
  const C2 = CanvasRenderingContext2D.prototype as any;
  for (const n of ["drawImage", "createPattern"]) {
    const was = C2[n];
    C2[n] = function (...a: any[]) { use(n, a[0]); return was.apply(this, a); };
  }
  w.__use = use;
  w.__closed = {};
  const close0 = ImageBitmap.prototype.close;
  ImageBitmap.prototype.close = function () { const k = w.__bmp.get(this) ?? "?"; w.__closed[k] = (w.__closed[k] ?? 0) + 1; return close0.call(this); };
  const cib = w.createImageBitmap;
  w.createImageBitmap = async (...a: any[]) => {
    const t0 = performance.now();
    const r = await cib.apply(w, a);
    w.__bmp.set(r, a[a.length - 1]?.premultiplyAlpha ?? "?");
    G.bitmaps++;
    G.bitmapPx += r.width * r.height;
    G.bitmapLog.push([Math.round(t0), Math.round(performance.now() - t0), r.width, r.height]);
    return r;
  };
  w.__fetches = [];
  const f0 = w.fetch;
  w.fetch = (...a: any[]) => {
    const u = String(a[0]?.url ?? a[0]);
    if (u.includes("town-pictures")) w.__fetches.push([Math.round(performance.now()), u.split("/").pop()]);
    return f0.apply(w, a);
  };
}

const R = (n: number, d = 2) => +n.toFixed(d);

async function measure(page: Page, name: string, act: (() => Promise<unknown>) | null, canvas: string) {
  const res: any = { name, dev: DEV };
  const cdp = await page.context().newCDPSession(page);
  const go = async (ms: number) => {
    const t0 = Date.now();
    if (act) while (Date.now() - t0 < ms) await act();
    const left = ms - (Date.now() - t0);
    if (left > 0) await page.waitForTimeout(left);
  };
  if (PASS.includes("cpu")) {
    await cdp.send("Performance.enable");
    const read = async () => Object.fromEntries((await cdp.send("Performance.getMetrics")).metrics.map((m) => [m.name, m.value])) as Record<string, number>;
    await page.evaluate(() => {
      const w = window as any;
      w.__n = 0;
      const t = () => (w.__n++, (w.__raf = requestAnimationFrame(t)));
      w.__raf = requestAnimationFrame(t);
    });
    const a = await read();
    const t0 = Date.now();
    await go(SECS * 1000);
    const b = await read();
    const s = (Date.now() - t0) / 1000;
    const n = await page.evaluate(() => (cancelAnimationFrame((window as any).__raf), (window as any).__n as number));
    const d = (k: string) => b[k]! - a[k]!;
    res.cpu = { fps: R(n / s, 1), scriptMsFrame: R((d("ScriptDuration") * 1000) / n), taskMsFrame: R((d("TaskDuration") * 1000) / n), layoutsSec: R(d("LayoutCount") / s, 1), recalcsSec: R(d("RecalcStyleCount") / s, 1), styleLayoutMsSec: R(((d("LayoutDuration") + d("RecalcStyleDuration")) * 1000) / s), heapMB: R(b.JSHeapUsedSize! / 1048576, 1), nodes: b.Nodes };
  }
  if (PASS.includes("gl")) {
    await page.evaluate(() => {
      const w = window as any;
      Object.assign(w.__gl, { on: true, calls: 0, draws: 0, up: 0, upB: 0, sameB: 0, sameN: 0, eqB: 0, tex: 0, texPx: 0, mip: 0, clears: 0, uni: 0, by: {}, stack: true, stacks: {} });
      w.__n = 0;
      const t = () => (w.__n++, (w.__raf = requestAnimationFrame(t)));
      w.__raf = requestAnimationFrame(t);
    });
    await go(SECS * 1000);
    const g = await page.evaluate(() => {
      const w = window as any;
      cancelAnimationFrame(w.__raf);
      w.__gl.on = false;
      let tex = 0;
      let buf = 0;
      for (const v of w.__texB.values()) tex += v;
      for (const v of w.__bufB.values()) buf += v.length;
      return { ...w.__gl, bitmapLog: 0, n: w.__n, texMB: tex / 1048576, bufMB: buf / 1048576, textures: w.__texB.size };
    });
    const n = Math.max(1, g.n);
    res.gl = { frames: n, clears: R(g.clears / n), calls: R(g.calls / n, 0), draws: R(g.draws / n, 1), uniforms: R(g.uni / n, 0), uploads: R(g.up / n, 1), upKB: R(g.upB / n / 1024, 1), sameKB: R(g.sameB / n / 1024, 1), eqKB: R(g.eqB / n / 1024, 1), sameUploads: R(g.sameN / n, 1), texUploads: g.tex, texMpx: R(g.texPx / 1e6), mipmaps: g.mip, texMB: R(g.texMB, 0), bufMB: R(g.bufMB, 1), textures: g.textures, top: Object.entries(g.by as Record<string, number>).sort((x, y) => y[1] - x[1]).slice(0, 14).map(([k, v]) => `${k} ${R(v / n, 1)}`).join(", "), stacks: Object.entries(g.stacks as Record<string, number>).sort((x, y) => y[1] - x[1]).slice(0, 8) };
  }
  if (PASS.includes("px")) {
    // Each frame's own pixels against the frame before: how many frames show anything new, and how much of the picture.
    const job = page.evaluate(([sel, want]) => new Promise<any>((done) => {
      const cv = document.querySelector<HTMLCanvasElement>(sel as string)!;
      const gl = cv.getContext("webgl2") as WebGL2RenderingContext;
      const W = gl.drawingBufferWidth;
      const H = gl.drawingBufferHeight;
      let was = new Uint32Array(W * H);
      let now = new Uint32Array(W * H);
      const share: number[] = [];
      let n = -1;
      const t = () => {
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(now.buffer));
        if (n >= 0) {
          let k = 0;
          for (let i = 0; i < now.length; i++) if (now[i] !== was[i]) k++;
          share.push(k / now.length);
        }
        [was, now] = [now, was];
        if (++n < (want as number)) requestAnimationFrame(t);
        else done({ W, H, frames: share.length, same: share.filter((x) => x === 0).length, share: share.sort((x, y) => x - y) });
      };
      requestAnimationFrame(t);
    }), [canvas, 60] as const);
    let over = false;
    void job.finally(() => (over = true)).catch(() => undefined);
    if (act) while (!over) await act();
    const p = await job;
    res.px = { size: `${p.W}x${p.H}`, frames: p.frames, identical: p.same, medianShare: R(p.share[p.share.length >> 1] * 100, 2), maxShare: R(p.share.at(-1) * 100, 2) };
  }
  if (PASS.includes("prof")) {
    await cdp.send("Profiler.enable");
    await cdp.send("Profiler.setSamplingInterval", { interval: 200 });
    await page.evaluate(() => {
      const w = window as any;
      w.__n = 0;
      const t = () => (w.__n++, (w.__raf = requestAnimationFrame(t)));
      w.__raf = requestAnimationFrame(t);
    });
    await cdp.send("Profiler.start");
    await go(SECS * 1000);
    const { profile } = await cdp.send("Profiler.stop");
    const n = await page.evaluate(() => (cancelAnimationFrame((window as any).__raf), (window as any).__n as number));
    writeFileSync(`${OUT}/${name}-${DEV}.cpuprofile`, JSON.stringify(profile));
    res.prof = { frames: n };
  }
  if (process.env.HUNT_SHOT) await page.screenshot({ path: `${OUT}/${name}-${DEV}.png` });
  await cdp.detach();
  console.log(JSON.stringify(res));
  writeFileSync(`${OUT}/${name}-${DEV}${process.env.HUNT_TAG ?? ""}.json`, JSON.stringify(res, null, 1));
}

async function open(browser: Browser, path: string) {
  const ctx = await browser.newContext({ ...CTX, baseURL: test.info().project.use.baseURL, serviceWorkers: "block" });
  if (PASS.includes("gl") || path.includes("load")) await ctx.addInitScript(probe);
  await ctx.addInitScript(() => { try { localStorage.setItem("hunchess.tutorial.dismissed", "1"); localStorage.setItem("hunchess.quests.noPop", "1"); localStorage.setItem("hunchess.events.quiet", "1"); } catch {} });
  await ctx.addInitScript(() => { if (!location.search.includes("hunt-notick")) return; const si = window.setInterval; (window as any).setInterval = (f: any, ms: number, ...a: any[]) => (ms === 200 ? 0 : si(f, ms, ...a)); });
  await ctx.addInitScript(() => document.addEventListener("DOMContentLoaded", () => {
    const s = document.createElement("style");
    s.textContent = ".town-chat,.town-chat *{pointer-events:none!important}";
    document.head.append(s);
  }));
  const page = await ctx.newPage();
  page.on("pageerror", (e) => console.log("pageerror", String(e)));
  await page.goto(path + EXTRA);
  return page;
}
const keys = (page: Page) => {
  let i = 0;
  const K = ["ArrowLeft", "ArrowUp", "ArrowRight", "ArrowDown"];
  return async () => {
    const k = K[i++ % 4]!;
    await page.keyboard.down(k);
    await page.waitForTimeout(700);
    await page.keyboard.up(k);
  };
};
const ROUTE = [[22, 14], [50, 14], [53, 14], [53, 29], [34, 29], [25, 27], [22, 17]];
const stroll = (page: Page) => {
  let i = 0;
  return async () => {
    await page.evaluate((s) => (window as any).__townYou?.()?.moving || (window as any).__townWalk(s), ROUTE[i++ % ROUTE.length]);
    await page.waitForTimeout(400);
  };
};
const TOWN = "canvas.town-canvas";
const inRoom = async (page: Page, id: string, name: string) => {
  await townReady(page);
  const card = await tapInTown(page, "home", id, page.getByRole("dialog", { name, exact: true }));
  await card.getByRole("button", { name: "Go in" }).click();
  await page.waitForFunction(() => document.querySelector<HTMLElement>("canvas.town-shop-canvas")?.dataset.ready === "1", null, { timeout: 60_000 });
  await page.waitForTimeout(4000);
};

const ROOMS = [["gingerbread", "Ginger Igloo"], ["grex", "Grex's Fireworks"], ["bigboy", "Big Boy's Crib"], ["hollow", "Hollow Peak"], ["moo", "Moo & Moon Meadow"], ["alfil", "Alfil's Pyramid"], ["clown", "Boingo's Funhouse"], ["hopper", "Chub & Chirp's Grassland"], ["gardener", "Puddles' Botanical Garden"], ["sawyer", "Sawyer's Woodshed"], ["pig", "Wrangler's Stall"], ["folio", "Folio's Folded House"]];
const SCENES: Record<string, (b: Browser) => Promise<void>> = {
  town: async (b) => { const p = await open(b, "/town?sky=day"); await townReady(p); await p.waitForTimeout(3000); await measure(p, "town", null, TOWN); },
  walk: async (b) => { const p = await open(b, "/town?sky=day"); await townReady(p); await p.waitForTimeout(3000); await measure(p, "walk", stroll(p), TOWN); },
  night: async (b) => { const p = await open(b, "/town?sky=night"); await townReady(p); await p.waitForTimeout(3000); await measure(p, "night", null, TOWN); },
  busy: async (b) => { const p = await open(b, "/town?sky=day&crowd=40"); await townReady(p); await p.waitForTimeout(6000); await measure(p, "busy", null, TOWN); },
  maze: async (b) => { const p = await open(b, "/dungeon-tokens?seed=6"); await p.waitForSelector('.dt-root[data-drawn="1"]', { timeout: 60_000 }); await p.waitForTimeout(4000); await measure(p, "maze", null, ".dt-root canvas"); },
  mazemap: async (b) => { const p = await open(b, "/dungeon-tokens?allpieces"); await p.waitForSelector('.dt-root[data-drawn="1"]', { timeout: 60_000 }); await p.waitForTimeout(3000); await p.getByRole("button", { name: /map/i }).first().click(); await p.waitForTimeout(1500); await measure(p, "mazemap", null, ".dt-root canvas"); },
  arena: async (b) => { const p = await open(b, "/colosseum"); await p.waitForFunction(() => (window as any).__colosseum?.state?.()?.crowd > 0, null, { timeout: 60_000 }); await p.waitForTimeout(4000); await measure(p, "arena", null, ".col-arena canvas, canvas"); },
  "arena-noeval": async (b) => { const p = await open(b, "/colosseum"); await p.addStyleTag({ content: ".col-eval-w{transition:none!important}" }); await p.waitForFunction(() => (window as any).__colosseum?.state?.()?.crowd > 0, null, { timeout: 60_000 }); await p.waitForTimeout(4000); await measure(p, "arena-noeval", null, "canvas"); },
  "arena-notick": async (b) => { const p = await open(b, "/colosseum?hunt-notick"); await p.addStyleTag({ content: ".col-eval-w{transition:none!important}" }); await p.waitForFunction(() => (window as any).__colosseum?.state?.()?.crowd > 0, null, { timeout: 60_000 }); await p.waitForTimeout(4000); await measure(p, "arena-notick", null, "canvas"); },
  // A page opened over the town, then over a room (the bar's Shop): does what's under it keep drawing?
  layer: async (b) => {
    const p = await open(b, "/town?sky=day");
    const shop = async () => { await p.getByRole("button", { name: /shop/i }).first().click(); await p.getByTestId("town-layer").waitFor(); await p.waitForTimeout(2000); };
    await townReady(p);
    await shop();
    await measure(p, "layer-town", null, TOWN);
    if (process.env.HUNT_SHOT) await p.screenshot({ path: `${OUT}/layer-town-${DEV}.png` });
    await p.goBack();
    await p.waitForTimeout(1000);
    await inRoom(p, "tiger", "Babur's Circus");
    await shop();
    await measure(p, "layer-room", null, TOWN);
  },
  // Every boss's room, standing still: how many of 60 frames show anything new.
  ...Object.fromEntries(ROOMS.map(([id, name]) => [`room-${id}`, async (b: Browser) => { const p = await open(b, "/town?sky=day"); await inRoom(p, id!, name!); await measure(p, `room-${id}`, null, TOWN); }])),
  // What moves on the arena's page: every animation running, a frame at a time, and every element whose style or class was written.
  "arena-what": async (b) => {
    const p = await open(b, "/colosseum");
    await p.waitForFunction(() => (window as any).__colosseum?.state?.()?.crowd > 0, null, { timeout: 60_000 });
    await p.waitForTimeout(4000);
    const r = await p.evaluate((ms) => new Promise((done) => {
      const anim: Record<string, number> = {};
      const mut: Record<string, number> = {};
      const nm = (e: any) => `${e?.nodeName}.${String(e?.className?.baseVal ?? e?.className ?? "").split(" ").slice(0, 2).join(".")}`;
      const mo = new MutationObserver((l) => l.forEach((m) => { const t = m.target as any; const k = `${m.type} ${m.attributeName ?? ""} ${nm(t.nodeType === 3 ? t.parentNode : t)}`; mut[k] = (mut[k] ?? 0) + 1; }));
      mo.observe(document, { subtree: true, childList: true, attributes: true, characterData: true });
      let n = 0;
      const t0 = performance.now();
      const plies = (window as any).__colosseum.state().plies;
      const f = () => {
        n++;
        for (const k of new Set(document.getAnimations().filter((a) => a.playState === "running").map((a: any) => `${a.transitionProperty ?? a.animationName ?? JSON.stringify(a.effect?.getKeyframes?.().map((k: any) => Object.keys(k).filter((x) => !["offset", "computedOffset", "easing", "composite"].includes(x)))[0])} ${nm(a.effect?.target)}`))) anim[k] = (anim[k] ?? 0) + 1;
        if (performance.now() - t0 < ms) requestAnimationFrame(f);
        else (mo.disconnect(), done({ n, s: (performance.now() - t0) / 1000, plies: (window as any).__colosseum.state().plies - plies, anim, mut: Object.fromEntries(Object.entries(mut).sort((x, y) => y[1] - x[1]).slice(0, 25)) }));
      };
      requestAnimationFrame(f);
    }), SECS * 1000);
    console.log(JSON.stringify(r));
    writeFileSync(`${OUT}/arena-what-${DEV}.json`, JSON.stringify(r, null, 1));
  },
  // The load with every picture fetched and decoded once: the second ask is handed the first's (decoded "none", as the 3D engine asks).
  loadonce: async (b) => {
    const rows: any[] = [];
    for (let i = 0; i < Number(process.env.HUNT_RUNS ?? 4); i++)
      for (const once of [false, true]) {
        const ctx = await b.newContext({ ...CTX, baseURL: test.info().project.use.baseURL, serviceWorkers: "block" });
        await ctx.addInitScript((on) => {
          const w = window as any;
          w.__dec = 0;
          const cib = w.createImageBitmap;
          const maps = new Map<number, Promise<ImageBitmap>>(); // (By the file's size: all 38 differ.)
          w.createImageBitmap = (o: any, ...a: any[]) => {
            if (!on || !maps.has(o.size)) w.__dec++;
            if (!on) return cib.call(w, o, ...a);
            let m = maps.get(o.size);
            if (!m) maps.set(o.size, (m = cib.call(w, o, { premultiplyAlpha: "none", colorSpaceConversion: "none" })));
            return m;
          };
          if (!on) return;
          ImageBitmap.prototype.close = () => {};
        }, once);
        const p = await ctx.newPage();
        await p.goto("/town?sky=day");
        await townReady(p);
        const r = await p.evaluate(() => { const t = (window as any).__townPaint(); const by: Record<string, number> = {}; for (const s of t.loadSteps) by[s.piece] = (by[s.piece] ?? 0) + s.ms; return { decodes: (window as any).__dec, loadMs: Math.round(t.loadMs), files: by.files, pages: by.pages, place: by.place, make: by.make }; });
        rows.push({ once, ...r });
        console.log(JSON.stringify(rows.at(-1)));
        if (i === 0) await p.screenshot({ path: `${OUT}/loadonce-${once}-${DEV}.png` });
        await ctx.close();
      }
    writeFileSync(`${OUT}/loadonce-${DEV}.json`, JSON.stringify(rows, null, 1));
  },
  // The load under the profiler (an unminified build: names).
  loadprof: async (b) => {
    const p = await open(b, "/");
    const cdp = await p.context().newCDPSession(p);
    await cdp.send("Profiler.enable");
    await cdp.send("Profiler.setSamplingInterval", { interval: 200 });
    await cdp.send("Profiler.start");
    await p.goto("/town?sky=day");
    await townReady(p);
    writeFileSync(`${OUT}/loadprof-${DEV}.cpuprofile`, JSON.stringify((await cdp.send("Profiler.stop")).profile));
  },
  // Ten minutes standing in the town (HUNT_MIN): the heap after a full collection, what the graphics chip holds, the page's nodes, every request.
  mem: async (b) => {
    const p = await open(b, "/town?sky=day");
    const reqs: Record<string, number> = {};
    let ws = 0;
    p.on("request", (r) => { const u = new URL(r.url()); const k = `${r.method()} ${u.pathname}`; reqs[k] = (reqs[k] ?? 0) + 1; });
    p.on("websocket", (s) => { s.on("framesent", () => ws++); s.on("framereceived", () => ws++); });
    await townReady(p);
    await p.waitForTimeout(5000);
    const cdp = await p.context().newCDPSession(p);
    await cdp.send("Performance.enable");
    const rows: any[] = [];
    const MIN = Number(process.env.HUNT_MIN ?? 10);
    for (let m = 0; m <= MIN; m++) {
      await cdp.send("HeapProfiler.collectGarbage");
      const a = Object.fromEntries((await cdp.send("Performance.getMetrics")).metrics.map((x) => [x.name, x.value])) as Record<string, number>;
      const g = await p.evaluate(() => { const w = window as any; let t = 0; let bf = 0; for (const v of w.__texB.values()) t += v; for (const v of w.__bufB.values()) bf += v.length; return { textures: w.__texB.size, texMB: +(t / 1048576).toFixed(1), buffers: w.__bufB.size, bufMB: +(bf / 1048576).toFixed(2) }; });
      rows.push({ min: m, heapMB: R(a.JSHeapUsedSize! / 1048576, 1), nodes: a.Nodes, listeners: a.JSEventListeners, docs: a.Documents, ...g, ws, reqs: { ...reqs } });
      for (const k of Object.keys(reqs)) delete reqs[k];
      ws = 0;
      console.log(JSON.stringify(rows.at(-1)));
      writeFileSync(`${OUT}/mem-${DEV}.json`, JSON.stringify(rows, null, 1));
      // (Walking, HUNT_WALK=1: standing still, the town sends you home after TOWN_AFK's five minutes.)
      const t0 = Date.now();
      const step = stroll(p);
      if (m < MIN) while (Date.now() - t0 < 60_000) process.env.HUNT_WALK ? await step() : await p.waitForTimeout(1000);
    }
  },
  tiger: async (b) => { const p = await open(b, "/town?sky=day"); await inRoom(p, "tiger", "Babur's Circus"); await measure(p, "tiger", null, TOWN); await measure(p, "tiger-walk", keys(p), TOWN); },
  smudgy: async (b) => { const p = await open(b, "/town?sky=day"); await inRoom(p, "smudgy", "Smudgy's Art Gallery"); await measure(p, "smudgy", null, TOWN); await measure(p, "smudgy-walk", keys(p), TOWN); },
  load: async (b) => {
    const p = await open(b, "/town?sky=day");
    await townReady(p);
    await p.waitForTimeout(3000);
    const cdp = await p.context().newCDPSession(p);
    await cdp.send("HeapProfiler.collectGarbage");
    await cdp.send("HeapProfiler.collectGarbage");
    const r = await p.evaluate(() => {
      const w = window as any;
      const by: Record<string, [number, number]> = {};
      let held = 0;
      for (const [ref, st] of w.__cv) { const c = ref.deref(); if (!c) continue; const b = c.width * c.height * 4; held += b; const e = (by[st] ??= [0, 0]); e[0]++; e[1] += b / 1048576; }
      const canvases = { made: w.__cv.length, heldMB: held / 1048576, by: Object.entries(by).sort((x, y) => y[1][1] - x[1][1]).slice(0, 25) };
      const names = w.__fetches.map((f: any) => f[1]);
      const t = w.__townPaint();
      return { canvases, useBy: Object.entries(w.__useBy).sort((x: any, y: any) => y[1] - x[1]).slice(0, 12), used: w.__used, closed: w.__closed, bitmaps: w.__gl.bitmaps, bitmapMpx: w.__gl.bitmapPx / 1e6, fetches: names.length, unique: new Set(names).size, loadMs: t.loadMs, loadPaintMs: t.loadPaintMs, steps: t.loadSteps, log: w.__gl.bitmapLog, pictures: t.pictures, bytes: performance.getEntriesByType("resource").filter((e) => e.name.includes("town-pictures")).map((e: any) => [e.name.split("/").pop(), Math.round(e.startTime), Math.round(e.duration), e.transferSize, e.encodedBodySize]) };
    });
    writeFileSync(`${OUT}/load-${DEV}.json`, JSON.stringify(r, null, 1));
    console.log(JSON.stringify({ ...r, steps: 0, log: 0, bytes: 0 }));
  },
};
for (const s of (process.env.HUNT ?? "town").split(",")) test(`hunt ${s}`, async ({ browser }) => { test.setTimeout(s === "mem" ? 900_000 : 240_000); await SCENES[s]!(browser); });
```
