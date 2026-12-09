- **Figures always sharp (Eric, Dec 9, his preview stills of the tower lobby: "the pawn should always be sharp").** Cause: the rooms smoothed a
  figure drawn under 1.5 times its picture in CSS pixels, so at Eric's 2000 px window your Grasshopper's frame (1.32x) and a phone's Close
  view (2.6x) were enlarged with bilinear filtering; the street's 3D engine filtered enlarged figures linearly too. Not new this round: the
  same rule is on main and at e714f040.
- **Fix:** one rule, `town/sharp.ts` `smoothDown`: smoothed only when drawn smaller than its pixels on the screen's own; bigger, nearest.
  Every figure draw in the rooms (your pawn, ride, bosses, keepers, crews, party mates), the old renderer's figures, and the street
  engine's figure pages (`magFilter` nearest; mipmaps kept for small).
- **Player-visible:** your pawn, its ride and every figure crisp when enlarged (rooms and street, phone and computer); unchanged when drawn
  smaller. Stills: `reports/screenshots/tower-blur/` (key-sizes sheet of the lobby; before/after crops at 2000 px, lobby and street).
- **Tower lag (Eric: "10 seconds at 5 frames per second" opening Town into his saved tower spot).** Cause: opened straight into a building,
  `startTown` still dressed every bot and the preview's crowd (12 riders, ~80 frames each, one an animation frame); on the street that runs
  under the card, here behind the room, outside our code (his `?report`: ~100 ms a frame of stalls). Fix: nobody else is dressed until the
  street wakes (`dressLater`), its card waiting for them as before. As the preview, at 2000 x 1090: before 5–6 fps for 8 s after the card
  (~70 canvases, ~130 SVGs a second); after 60 fps from the card's going, nothing made. Going out: their frames made under the street's card.
- **`?report`:** a worst frame says "N ride frames made"; the After the card line "ride frames made after it: N". New switch `?crowdRides=N`
  (preview default unchanged), hook `__rideFrames()`.
- **Checks changed (old -> new):** `town-frame-report.test.ts` "after the card (Dec 9)": its panel lines end "… shaders compiled after it: …"
  -> the same plus " · ride frames made after it: N". New: `battle-tower.spec.ts` "your pawn and its ride drawn sharp in the tower…; opened
  straight in, nobody's ride frames made behind the room" (phone and 2000 x 1090): the sharp reads fail before (computer 2.51 px against
  2.25 allowed; phone 1.91 against 1.87); the busy town (crowd 6, 3 riding) opened straight in fails before (99 -> 200 ride frames in 2 s),
  passes after. New Eric rule + guard in
  docs/rules/eric.md. Hooks: `__shopRide()` adds `box`, `scale`; `__shopYouPic()`.
- Ran: typecheck; unit tests recluse-room, world-engine, town-bot-game; the new check both projects, before and after; battle-tower's
  "the clerk's Start…" and "no Last Stand…" (phone).
- Decision: `docs/decisions/2026-12-09-figures-sharp.md`. Lesson added (.claude/LESSONS.md, docs/history/lessons.md).
