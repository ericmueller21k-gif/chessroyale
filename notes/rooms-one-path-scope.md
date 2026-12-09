# One path for every room: the scope (Dec 9)

For the PR after #1342. Written by the rooms-engine helper for the director. Counts are greps on `claude/rooms-engine` at 6216b9447;
sizes are estimates, not measured.

**Eric (Dec 9):** "one set of code for every room, even the battle tower. The only difference is a switch in the battle tower that
basically says, hey, if you left the town, you spawn back here after you've left. Everything else you can always just spawn back in the
center of town." "once this new engine is done well, a new room should be easy to build."

## Where it stands after #1342

- **Drawing is one path.** Every room, scene and intro draws through `ShopRoom.tsx startRoom` and the engine's layer (`world/pen.ts`).
  No room has drawing code of its own engine.
- **A room is mostly data:** a `ShopDef` (`shops/shops.ts`, 21 fields), a `RoomArt` (45 optional fields) from its art module, one line in
  `ShopRoom.tsx`'s `ART` table.
- **What isn't one path** is listed below: who decides how you come back, how a room is opened, and game code for single rooms that
  lives inside the shared files.

## What is per room today

| Where | What | Count |
| --- | --- | --- |
| `Town.tsx` | Branches on the tower's id (`def.home === "tower"` 11, `id === "tower"` 5): coming back from a floor, the clerk's and the seal's cards, the elevator, the floor's zoom, its music | 16 |
| `Town.tsx` | Branches on the walk-up (2) and Birdie (1); `roomFxOf` picks a room's scene by id (tower lobby, tower floor, Birdie's birds, the walk-up's three rooms) | 3 + 1 function |
| `Town.tsx` | Places a room is shown (`setInside`): by the door (with or without a challenge), room to room, back from a tower floor, the last spot, Don Dough's walk-out | 5 |
| `ShopRoom.tsx startRoom` | Intro kinds, each with its own state and draw functions: Hollow's dark, Wrangler's rope, Folio's folds, Dash's dashes, Ginger's ice, Grex's crew, and the intros as data (`cast`: Timber, Chandy, Don Dough and others). `introNow` is read 73 times; 11 `draw…Boss` / `draw…Center` functions | 7 kinds |
| `ShopRoom.tsx startRoom` | Room features read from `RoomArt` inside the shared loop: Grex's crew, Ginger's elves and catwalk, Boingo's claw machine, Birdie's flap board, Chandy's water, Rolling Dough's people | 6 |
| `shops/challenge.ts`, `intro.ts`, `intros/` | The intros' timing, art loading and transitions | 3,789 lines |
| `spot.ts`, `Town.tsx canStartIn` | The last spot: **every** building with a room but the walk-up is a return point today | 1 rule |

Adding a room today: a `ShopDef`, an art module, an `ART` line, its house on the street, an `e2e/areas.json` entry. A scene adds a
branch in `Town.tsx`. An intro of its own adds code in `challenge.ts`, `intro.ts` and `ShopRoom.tsx`.

## The steps, each its own PR

1. **The return point is one setting.** `ShopDef.returnPoint` (true on the tower only). `canStartIn` reads it. Back from a tower floor
   and the last spot become the same "open straight into a return point" call.
   **This changes what players get:** closing the app inside Babur's tent and opening it again puts you in the center of town, not
   back in the tent. That is Eric's Dec 9 words, and it undoes how Nov 27's "last spot" was built for the other buildings (his Nov 27
   words named only the tower). Worth one line to Eric before it ships.
   Size: small. `spot.ts`, `Town.tsx`, `shops.ts`, the spot's tests. Full lane (it changes where you land).
2. **One way in.** The five `setInside` places become one `enterRoom(home, part, how)`: it makes sure the engine is there, loads the
   room behind the black or its card, and lets nothing from outside load. The guard from #1342 (none of the street's pictures fetched in
   a room opened straight into) runs on every way in.
   Size: medium. `Town.tsx` only. Full lane (every door, the tower's flows, the walk-up).
3. **A room names its own extras.** A scene (`RoomFx`) and a room's own cards (the clerk's desk, the seal's shop, the elevator's
   buttons) are named by its `ShopDef`, loaded by one function. `roomFxOf` and the `home === "tower"` branches for cards leave
   `Town.tsx`.
   Size: medium. `shops.ts`, `Town.tsx`, `ShopRoom.tsx`'s props. Targeted lane.
4. **Intros out of the shared loop.** One interface an intro implements (its figures by row, what it draws over the room, its step),
   as `RoomFx` is for scenes. Each of the 7 kinds moves behind it, one PR an intro kind, with `boss-challenge.spec.ts` and the A/B
   stills (`scripts/rooms-ab/` on `claude/rooms-ab`) as the proof that nothing shifts. After the last one `startRoom` has no boss's
   name in it.
   Size: large in all (about 1,500 lines leave `ShopRoom.tsx`), small to medium each. Boss lane for each.
5. **Room features the same way.** Crew, elves and catwalk, claw machine, flap board, water, people: each becomes a scene module its
   art names. `RoomArt` loses those fields.
   Size: small each, six of them. Targeted lane, the room's own spec and an A/B still each.
6. **The street lets go as a challenge goes in** (option (a) of the Challenge-loading helper, PR #1343 "For the director"). Today the
   street stays open under a challenge's intro, so Stockfish stays ended (the Nov 27 iOS memory rule) and the battle can't load ahead.
   With the street let go under the black, Stockfish can start during the intro; Back during the intro loads the street again under
   its card. This is Eric's own model ("you walk into the room, it loads the room ... you're gonna have to load the town itself").
   It needs one engine change: `Engine.clearWorld()`, which lets the street's world go and keeps the renderer and the pen (today
   `setWorld` works once, from no world). The way out already exists: the wake path a room opened straight into uses.
   Size: medium. `world/engine.ts`, `engine3d.ts`, `Town.tsx`, the challenge flow. Full lane (memory on iOS, loading, the battle's start).
   **Measure first:** the street's load under its card on a phone, from a room. If it's short, every door could let the street go,
   which is the model in full; that is Eric's call with the number in front of him.
7. **The old room goes with the old street.** `?engine=old`'s room code: the kept back, `back-gl.ts` (356 lines), the counter's and
   the claw cabinet's kept pictures. On the date the old street's code goes.
   Size: small, deletions.

## Order and what each needs

1, 2 and 3 first: they are `Town.tsx` and small, and they are what Eric described. 6 next, since it also unblocks the battle's
loading. 4 and 5 are the bulk and can run one room at a time beside other work; each needs the A/B tool for its room. 7 last.

## Not in this scope

- Rooms as world data with a depth buffer. The ordered layer already puts every room on the engine; depth would be a port per room
  for no change a player sees.
- `boss-storm` and `boss-wipe`: they cover the switch from the town to the battle and outlive the town's canvas.

## Open questions

- Step 1's change for players (above).
- After step 6, where Back during an intro puts you: at the boss's door on the street (as a finished game does), or back in his room.
- Whether a home's second room (Rolling Dough's back room, the walk-up's floors) is a `part` of one building or a building of its own
  in the definition. Today it's a `part`; `enterRoom` can keep that.
