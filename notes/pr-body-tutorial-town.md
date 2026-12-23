## The walk to Hollow (part 3's first piece)

Part 3 opens in a small empty town at dusk. A dark figure comes out from behind a tree and leads you along one street, past Moo & Moon
Meadow, to Hollow Peak. You tap one lit square at each stop. He talks to Hollow without words, Hollow answers, and he fades away. Then
Hollow's own challenge plays in his cave and ends on black, where the fight begins. Admins only, as every tutorial is until `TUTORIAL.live`.

**How it's built:** `packages/app/src/tutorial/town/`. The town is the real town's engine, buildings and baked pictures on a map of its
own. Only the pages it needs are fetched, and it never asks the live town's server. Outside that folder, a few functions in
`town/world-town.ts` and `town/engine3d.ts` are exported or take a narrower type, with no change in what they do.

**Cost, on the built app at a phone's size:** 268 KB of pictures; 880 KB in all after home has loaded, Hollow's cave included. On a CPU
slowed four times, a frame of the walk takes 4.2 ms of script and 2.1 ms of layout and style. This was measured in a container with no
graphics card, so the frame rate on a real phone is not measured.

**Checks**
- `e2e/tutorial-town.spec.ts` (phone and desktop): played to black by tapping only what glows, with no request to the live town; the box
  never covers Hollow or his bubble; a skip in the middle of his challenge stops it at once.
- `packages/app/test/tutorial-town.test.ts`: every line said is written, everything lit is on the screen, and nobody names the figure.
- Looked at in every key size and at 1536 x 730, in light and dark (the same picture), and with reduced motion on a phone.
- Checks changed or removed: none.

**Lane:** targeted. **Stills:** branch `stills/tutorial-town`, `stills/final-*`.
