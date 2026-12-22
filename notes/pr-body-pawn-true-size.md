# Your pawn is made big once and only ever shrunk

Branch `claude/pawn-true-size`. Eric, Dec 22: "It keeps getting fixed and it keeps reverting"; "our own piece needs to be crystal clear."

**Cause.** The town made one picture of your pawn, 160 px, and stretched it. His still is one press of Zoom out in his 2000 px window: 1.25 times, copied nearest, so some rows and columns doubled. Zoomed in it was 2 times.

**Fix, Eric's idea.** Your pawn, its items and every ride frame are made once, as big as the closest view in your window shows you. From there they are only shrunk, each screen pixel the average of what is under it (`you-figure.ts` `yourPx`, `world/averaged.ts`). This covers the street, the rooms, the dungeon and the old renderer. Nothing is redrawn on a zoom.

**It won over redrawing at every size** (same frames, compared with a fresh drawing): the eye can't tell them apart at 354, 248, 186 or 113 px, standing or running. Redrawing added 944 lines in the app; this adds 380. It takes more memory:

| His cart and outfit, MB | 2000 x 1000, 1x | 1536 x 730, 1.25x | 2000 x 1000, 2x | Phone, 3x |
| --- | --- | --- | --- | --- |
| This | 42 | 38 | 48 | 21 |
| Redrawing, default zoom / zoomed in | 5 / 17 | 4 / 14 | 19 / 69 | 3 / 13 |

That is the pictures alone. With the GPU's copies, the street holds (main → this): phone on the cart 164 → 225 MB, no ride 159 → 160; 2000 x 1000 on the cart 162 → 284, no ride 156 → 158. It stays sharp on phones too: the Nov 27 reloads came at about 690 MB, and a battle holds none of the ride. If a phone ever reloads, a 300 px cap on phones is the next step (not built).

**Limits**
- A pawn's picture is at most 640 px (`TOWN_FEEL.youPxMost`): without it a 2000 px window at 2x took 95 MB and overfilled the GPU's pages. There the closest views still enlarge you about 1.3 times. A phone at 3x still shows the whole town drawn at 2x; what 3x would cost could not be measured here.
- Everyone else's pawns keep main's one picture and nearest drawing. Shared code changed two things for them: ride frames are cut to what is drawn, and a tilted pawn is turned as shapes. Doing them like yours would take about 20 to 48 MB for each different rider.

**Changed checks (old → new)**
- `town-street-render.spec.ts` "your pawn and its ride drawn sharp on the street…" (its grey no wider than its own picture's) → removed, replaced by `pawn-size.spec.ts`: the pawn on the screen against the same frame drawn from its shapes, at most 10% of its outline off by more than 40 of 255 (20% only where the 640 px limit enlarges you). The fresh drawing is made up to 8 times as big and averaged, as the browser's own at 40 px was up to 10% off. Every key size, his windows, ratios 1 to 3, every zoom, running; cart, on foot, bird; street and lobby. The running frame is held in the page on the frame that shows it, so a slow machine can't miss it. Each pixel ratio of his window is its own test. One open town is taken past 1024 px both ways, and a tablet turned and turned back. New: his cart's pictures on a phone stay under 25 MB (22.6 now).
- `battle-tower.spec.ts` "…drawn sharp in the tower" (the same grey) → the same comparison. Its "no ride frames made behind the room" part is unchanged.
- `docs/rules/eric.md`, the sharp pawn rule: yours is made big and only shrunk; everyone else's rule is the same.

**Proof.** Off by 0 to 6%, and up to 18% where the limit enlarges you. Drawn main's way (main's size and nearest copying put back in this branch), all five parts failed, at 21 to 33% (measured before the averaged comparison). In each run the test also stretches a picture main's way, and that is 15% off or more. At 2 frames a second, 10 runs each, on foot and on a bird: the old running test failed 20 of 20, this one passed 20 of 20.

**Speed, main → this.** Computer 11.7 → 12.0 fps, phone profile 7.2 → 7.1 (software GPU). At 2000 x 1000 and 2x, about 360 ms a frame on both without a graphics card. Town load on a slowed phone: 6.3 to 8.1 → 6.2 to 8.2 reference jobs, limit 8; the first run on this machine goes just over on both. With his cart, about 0.2 to 0.3 s longer to load on a computer; on the slowed phone 8.5 → 9.3 s, noisy.

**Fails on main too (local, Chromium 159):** `battle-tower.spec.ts` `@perf` "memory across two floors", limit 40 MB. First battle: main 41.0 and 41.5, this 42.4. Second battle: main 53.3, this 54.
Lane: targeted plus town `@perf`; CI runs every spec (a shared foundation changed). Stills: branch `stills/pawn-true-size`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRvbNjpvprzzGgW7DtR
