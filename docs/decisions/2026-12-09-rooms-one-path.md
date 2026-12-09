# One path for every room: the return point, one way in, a room's own extras (Dec 9)

**Eric:** "one set of code for every room, even the battle tower. The only difference is a switch in the battle tower that basically
says, hey, if you left the town, you spawn back here after you've left. Everything else you can always just spawn back in the center
of town." "You walk into the room, it loads the room, and that's it. But it's the same engine." "once this new engine is done well, a
new room should be easy to build."

**What changed** (steps 1 to 3 of the scope, `notes/rooms-one-path-scope.md`):
- **The return point is one setting:** `ShopDef.returnPoint`, true on the Battle Tower alone. Only a return point is kept as the last
  town spot (`town/spot.ts`). Closing the app inside any other building opens the town on the plaza; a finished game in another
  building puts you outside its door with the street loading, as before.
- **One way in:** Town.tsx `enterRoom(home, part, how)`. By the door, through a door between rooms, by a challenge started inside, or
  with the town opened straight in (back from a tower floor and the last spot are the same call).
- **A room names its own extras:** its scene (`ShopDef.scene`) and its cards (`ShopDef.cards`), loaded with it by `loadExtras`
  (`shops/extras.ts`). Town.tsx hands every room the same `RoomHost` and no longer picks a scene or a card by a room's id.

**Calls made:**
- Nov 27's last spot kept every building; Eric's Nov 27 words named only the tower, and his Dec 9 words say the rest go to the center
  of town. A spot kept before today for another building is let go on the next load.
- A challenge started inside (Don Dough's) now sets the − / + buttons to the front room's starting zoom, as every other way in does.
- A room's scene or cards that fail to load mean the room didn't load, on every way in (back from a tower floor used to show the room
  without its scene).
- The tower's and the Hidden Boss's cards are chunks of their own, loaded with their rooms (`town/tower-cards.tsx`,
  `town/hidden-cards.tsx`); `tower-ahead.ts` loads the tower's ahead with its rooms.
- Kept as it was: on the walk-up's landing you arrive by the stairs up whichever way you came (`arrived: true`), though
  `recluse-building.test.ts` says "you arrive at the stairs you came by". Changing where a player lands wasn't asked for here.

**From the review of #1344** (all three already true before, cheap now that the way in is one place): the town closed while the
engine was being made for a room opened straight in shows nothing and starts no music; back from a floor whose room doesn't load,
a result that failed to send is still said (on the street) and no floor script is kept; a room that doesn't load as you go through a
door leaves things as they were: his room's server is told you've left (it counted you in as you climbed), and the tower keeps the
script of the floor room you're still in. Test: `e2e/town-street-load.spec.ts`, "a room that doesn't load".

**Left in Town.tsx by a building's id** (game flows, not what a new room needs): the Battle Tower's climb (the elevator's run check,
the floor's walk-in and match, back from a floor, a party's floor, the town chat's "Go to the tower") and the Hidden Boss's room (the
server's answer before you climb to it, its client). A new room is its `ShopDef`, its art module with its line in ShopRoom.tsx's `ART`
table, and its house on the street.
