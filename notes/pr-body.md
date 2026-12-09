## One path for every room: the return point, one way in, a room's own extras

Eric, Dec 9: "one set of code for every room, even the battle tower. The only difference is a switch in the battle tower that
basically says, hey, if you left the town, you spawn back here after you've left. Everything else you can always just spawn back in
the center of town." "You walk into the room, it loads the room, and that's it." Steps 1 to 3 of `notes/rooms-one-path-scope.md`,
on top of #1342.

**What changed**
1. **The return point is one setting.** `ShopDef.returnPoint`, true on the Battle Tower alone (`isReturnPoint`). Only a return point
   is kept as the last town spot. Back from a tower floor and the last spot are the same call (`enterRoom`'s "straight").
2. **One way in.** The five `setInside` places are one `enterRoom(home, part, how)` in Town.tsx: by the door (with or without a
   challenge), through a door between rooms, by a challenge started inside (Don Dough's walk-out), or with the town opened straight
   in. One `setInside` is left, in it. It loads the room behind the black or its card, makes sure the engine is there, and loads
   nothing of the street's.
3. **A room names its own extras.** `ShopDef.scene` and `ShopDef.cards`, loaded with the room by `loadExtras` (`shops/extras.ts`).
   `roomFxOf`, `towerPass` and the tower's and the Hidden Boss's card branches are out of Town.tsx (`town/tower-cards.tsx`,
   `town/hidden-cards.tsx`, each a chunk loaded with its room; `tower-ahead.ts` loads the tower's ahead). `ShopDef.back`: the floor
   room's back button leads to the lobby.

**What a player sees**
- **Closing the app (or reloading) inside any building but the Battle Tower opens the town on the plaza**, not back in that building.
  Nov 27's last spot kept every building; this is Eric's Dec 9 rule. The tower is unchanged: back in front of the clerk.
- A finished game in another building puts you outside its door with the street loading, as before.
- **The walk-up's landing:** up the stairs from the hall you now stand at the head of the stairs you climbed (3,5), not by the next
  flight up (4,1). Eric's call, Dec 9; coming down from his room is unchanged.
- Don Dough's challenge: the − / + buttons now match the front room's starting zoom, as every other way in.
- Nothing else: the same rooms, cards and flows.

**Eric's answers (Dec 9, about 7:50 a.m. Central):** (1) the return point is the tower's alone: yes. (2) The walk-up's landing: the
tested design, as above (`goThrough` passes the room you left for every home, so `recluse-building.test.ts`'s rule holds in the
game). (3) Step 6 of the scope is not being done: the battle keeps loading after the intro, behind its cover; the street-load number
below stays for the record.

**Adding a room now:** its `ShopDef`, its art module with its line in ShopRoom.tsx's `ART` table, its house on the street (and its
paths in `e2e/areas.json`). No branch on its id in Town.tsx for a scene, a card, a back button or a way in.

**Still by a building's id in Town.tsx** (14 lines; game flows, none needed by a new room):
- The Battle Tower's climb: `goTower` and the chat's "Go to the tower" (3), the elevator's run check in `goThrough` (1), `towerBack`
  settling a floor's result (4), a party's floor (1), the floor's walk-in as its room shows (1), the `__towerFloor` test hook (1),
  the door you stand at back from a floor (1).
- The Hidden Boss's room: the server's answer before you climb to it (1), its client's start and stop (1).
- ShopRoom.tsx is untouched: the intros and room features in `startRoom` are steps 4 and 5.

**Guard tests:** none edited. (`hidden-boss-room.spec.ts` runs unchanged with the landing's new arrival: its 3 tests pass on both
projects.)

**Checks, old → new**
- `town-spot.test.ts`: + only a return point is kept; the tower's lobby is the only one; a spot kept for any other building is let go.
- `zebra-home.spec.ts` (both tests): + none of the street's pictures is fetched in a room entered by the door, through a door
  between rooms, or by a challenge started inside. (Straight in: #1342's check in `town-street-render.spec.ts`, unchanged.)
- `town-street-load.spec.ts`: + a reload inside Puddles' greenhouse starts on the plaza, the street loaded, no spot kept; + up from
  the hall you stand at (3,5) on the landing (in "a room that doesn't load").
- No check changed or removed.

**From the review** (three small ones, all true before this PR; fixed in `enterRoom`'s callers):
- The town closed while the engine was being made for a room opened straight in: nothing shown, no music started.
- Back from a floor whose room doesn't load: a result that failed to send is still said, on the street; no floor script kept.
- A room that doesn't load as you go through a door: his room's server is told you've left (it had counted you in); the tower keeps
  the script of the floor room you're still in.
- New check, `town-street-load.spec.ts` "a room that doesn't load": his room's cards' file blocked, you're back on the landing with
  the black lifted, the server asked `enter` then `leave`. It fails without the fix.

**The flaky, twice** (`town-afk.spec.ts:157`, phone, "toHaveCount(1) got 0": Ann's town gone while her clock was meant to stand
still): the test's fault, and not this PR's code. Playwright's running clock catches up after a long task by running the page's
overdue timers one by one, and `pauseAt` does not end a catch-up already under way. Both failed tries had an 18 to 19 s stall on her
page just before the pause. She hid, her frames stopped, and what was left of the catch-up (her away check, once a second) ran
through seconds of her clock in a few ms: 4 s hidden by her own clock, so the away rule put her out.
- Proven by a 10 s long task before the pause: her clock still moving after `pauseAt` (0, 128, 192, 240 ms on reads 150 ms apart),
  8 s on within half a second of hiding, her leave beat 18 ms after hiding, home at "/", the canvas removed by the app's own render.
- The same forced stall on #1342's code with its original test (df9bede0b, built here): 3 of 6 fail the same way. So it was there
  before this PR; 0 of 4 against 2 of 2 on CI is the stall's luck, as far as I can show. What makes CI's page stall 18 s at that
  point I did not find (it isn't in this PR's diff: nobody enters a room in that test).
- My first reading (the town loading again for a lost WebGL context) was wrong: forced, it gave the same "got 0", but its gate passed
  on CI and the test failed anyway. That gate is removed.
- Fix (the test only, not a guard test): her town's frames held (`__townHold`), the pause tried until it holds, her clock read until
  it stays put, then she hides. Check changed: `pauseAt` alone → frames held, `pauseAt` retried, four reads 150 ms apart all equal.
  Line 179's check and everything after it are unchanged.
- Proof: the forced stall with the fix, 12 of 12 (2 of 3 failed before it); `town-afk.spec.ts` whole, 5 times, three workers, both
  projects: 65 of 65, no retry.

**Proven locally** (headless Chromium, this branch's build): typecheck; the app's unit tests for the changed modules (187 pass);
phone: `town-street-render` four paths, `zebra-home` (2), `battle-tower` (the clerk's Start to floor 2 and a reload, sharp pawn by
door, refresh and back, the seal's shop, Win this match, the elevator from across, a free leave and out of the door), `hidden-boss-room`
(3), `birdie-home` (2), `chandy-home` (3), `shop` (Babur, Puddles, Alfil, up is up), `boss-challenge` (Alfil, with Back to town),
`tower-party` (an admin and two bots), the new plaza check: 25 pass. Computer: `battle-tower` (sharp pawn), `boss-challenge` (Alfil),
`shop` (Babur), `town-street` (the walk-up's three rooms, the tower's door), `zebra-home` (2), `hidden-boss-room` (his room): 8 pass.
No failure and no retry in any run. The full suite is CI's. `origin/main` (with #1342 and #1343) is merged in; after it and the
landing change: `hidden-boss-room` (3), the walk-up in `town-street`, `zebra-home` (2) on both projects, the tower's elevator and free
leave, and the new checks: 15 pass.

**The street's load under its card, from a room** (measure only, for step 6; `scripts/street-from-room.mjs`, phone 428 × 746 at 3x,
the town opened straight into the tower, then Back; 3 runs each, medians; headless, software GPU, files from this machine and
already fetched once on the page):

| CPU | Back tap → black | the card up | Back tap → street shown | longest frame under the card |
| --- | --- | --- | --- | --- |
| 1x | 0.7 s | 2.8 s (2.6 to 2.9) | 3.9 s | 350 ms |
| 4x | 1.0 s | 4.9 s (4.4 to 4.9) | 6.1 s (5.7 to 6.1) | 300 ms |

At 4x the slowest lines: sending the pictures to the GPU 0.65 s, the name tags 0.46 s, unpacking for 3D 0.35 s, the first view
0.28 s, the shadows' and tables' shaders 0.28 and 0.26 s. 36 files, 1.3 MB. Not measured: a real phone's GPU, or the network.
