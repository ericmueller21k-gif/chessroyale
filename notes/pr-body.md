- **Figures always sharp (Eric, Dec 9, his preview stills of the tower lobby: "the pawn should always be sharp").** Cause: the rooms smoothed a
  figure drawn under 1.5 times its picture in CSS pixels, so at Eric's 2000 px window your Grasshopper's frame (1.32x) and a phone's Close
  view (2.6x) were enlarged with bilinear filtering; the street's 3D engine filtered enlarged figures linearly too. Not new this round: the
  same rule is on main and at e714f040.
- **Fix:** one rule, `town/sharp.ts` `smoothDown`: smoothed only when drawn smaller than its pixels on the screen's own; bigger, nearest.
  Every figure draw in the rooms (your pawn, ride, bosses, keepers, crews, party mates), the old renderer's figures, and the street
  engine's figure pages (`magFilter` nearest; mipmaps kept for small).
- **Player-visible:** your pawn, its ride and every figure crisp when enlarged (rooms and street, phone and computer); unchanged when drawn
  smaller. Stills: `reports/screenshots/tower-blur/` (key-sizes sheet of the lobby; before/after crops at 2000 px, lobby and street).
- **Lag (10 s at 5 fps after loading in):** not reproduced headless. "After the card", refresh into the lobby at 2000 x 1090: before 597
  frames in 10 s, worst 33.3 ms, 0 programs linked; after 596, worst 50 ms, 0 programs. At 4x CPU: about 17 fps steady both (the room's own
  drawing), no 10 s burst; our JS is 0.6 s of those 11 s. Needs Eric's `/town?report` from that PC.
- **Checks changed (old -> new):** none changed. New: `battle-tower.spec.ts` "your pawn and its ride drawn sharp in the tower…" (phone and
  2000 x 1090): fails before (computer 2.51 px against 2.25 allowed; phone 1.91 against 1.87), passes after. New Eric rule + guard in
  docs/rules/eric.md. Hooks: `__shopRide()` adds `box`, `scale`; `__shopYouPic()`.
- Ran: typecheck; unit tests recluse-room, world-engine, town-bot-game; the new check both projects, before and after.
- Decision: `docs/decisions/2026-12-09-figures-sharp.md`. Lesson added (.claude/LESSONS.md, docs/history/lessons.md).
