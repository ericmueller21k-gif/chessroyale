# Intros and room features out of the room's loop (Dec 9)

**Eric:** "one helper just do them all, this isn't that hard, doesn't need to be tested, if it breaks it's easier to just try have it
try each intro after it's merged and see which one breaks." "once this new engine is done well, a new room should be easy to build."

**What changed** (steps 4 and 5 of `notes/rooms-one-path-scope.md`), a pure move, one commit a boss or feature:
- `shops/room-kit.ts`: the room's kit (`RoomKit`) and the one interface an intro implements (`IntroFx`).
- Each boss's own intro in `shops/intro-fx/<home>.ts` (Dash, Folio, Ginger, Wrangler, Grex, Hollow), found by its file's name.
- Each room feature is a scene its room's definition names: Grex's crew, Ginger's elves, Boingo's claw machine, Birdie's flap board,
  Chandy's water, Rolling Dough's people. `RoomArt` loses `crew`, `elves`, `claw`, `flaps`, `wade`, `people`, `scene`, `overTable`.

**Calls made:**
- Ginger's catwalk stays `RoomArt.levels`: it is the room's shape, which `makeRoom` needs before any scene exists.
- A scene's frame step runs at one place, before the cards: the claw machine's glide used to run just after them.
- A scene's test hooks (`__shopCrew`, `__shopElves`, `__shopZebra`, `__shopFlaps`) exist only in its room; they said null elsewhere.
