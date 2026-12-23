# The tutorial's small town (part 3's first piece)

- What: an empty town at dusk where a dark figure walks you to Hollow; his own challenge plays in his cave, then black, where the fight's piece begins. Code: `packages/app/src/tutorial/town/` (`steps.ts` the script and its times, `TownView.tsx` the screen, `scene.ts` the drawing and `WALK`, `place.ts` the map, `shadow-figure.ts`, `words/`). It runs in `tutorial/boss/` through `in-a-row.tsx`.
- It's the street town's engine, buildings and baked pictures, and `placePics` fetches only the pages it uses (268 KB with the manifest). A front whose picture leaves the bake shows as "not in the bake" in the console. It never opens the live town or asks its server.
- Nobody names the dark figure, on screen or in the words (`packages/app/test/tutorial-town.test.ts`). No figure has a shadow on the ground. A bubble never covers a sign, so he stops short of Hollow Peak's.
- Hollow comes out only as you walk to him: from Moo and Moon's, a computer's edge would cut him. Without WebGL there are no steps and the part starts at the fight. Tests: `e2e/tutorial-town.spec.ts`.
