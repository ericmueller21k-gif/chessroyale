# Boss art: sidekick-tower-shopkeeper

- Model claude-opus-5-5, effort high, adaptive thinking. 27 turns, 17 renders.
- Spend: **$1.82** of the $10 cap (56 input, 93,260 cache-write, 1,620,646 cache-read, 51,571 output tokens).
- Finished: it called done.
- The drawing: scripts/boss-art/out/sidekick-tower-shopkeeper/sidekick-tower-shopkeeper.ts.
- Previews: scripts/boss-art/out/sidekick-tower-shopkeeper/preview/ (GIFs, the frame sheet, the comparison). Each look it took: scripts/boss-art/out/sidekick-tower-shopkeeper/looks/.

## Its notes

I've finished the shopkeeper: a harbor seal standing on his tail, facing left toward the clerk, in the clerk's gold cap and a gold bow tie. I looked at idle, talk and wave at 4–8x and at phone size beside Boingo. I couldn't compare him side by side with the clerk, because the render tool won't take the clerk as the second figure (it showed the Black Knight instead). The size match is by the numbers: same frame, same 57 px height, same golds and halo.

**Size and placement**
- **Frame:** 64 x 68, the clerk's (drawn on a 64 x 64 grid set 4 px lower). Foot at (33, 65); the bottom of his tail flippers is at y 64.
- **Height:** 57 px from the floor to the top of the cap (cap top at frame y 8), the same as the clerk.
- **Rows for the 30 px counter** (counter top at frame y 35, floor at y 65), at rest; his breath drops everything 1 px:
  - Cap: frame y 8–13.
  - Eyes: y 16–20 (45–49 px above the floor). Brows at 14–15.
  - Muzzle: y 20–30. Nose 22–24, mouth 25–27 (the widest talk shape reaches 29), whiskers 24–28.
  - Chin: about y 30.
  - Bow tie: y 29–31, so 3 px above the counter at rest and 2 px on the breath.
  - Everything from the cap to the tie is in his top 24 px.

**Look**
- Dove-gray coat (lit #b4bac0, shade #5f666f), cream-gray belly #dcd8cf, and about a dozen fixed dark spots #4a5059 on the head, back and sides, plus a few faint ones on the belly.
- Short round muzzle with a dark nose and two pale whiskers each side.
- The face: big dark eyes with a white catchlight and a flat upper lid (narrowed and knowing), the near brow raised, a half-smile curling up at the back corner of the mouth, and a pink blush.
- The cap and chin strap are the clerk's exact pixels and golds; the bow tie is the clerk's tie part.
- His hind flippers spread on the floor as one curved fishtail with notched, fanned tips. The near fore-flipper hangs out at his back side; the far one just peeks out by the belly.

**Animations**
- **idle** (30 frames x 100 ms = 3 s, loops):
  - A 1 px breath: up for 8 frames, down for 7, twice per loop.
  - A blink at frames 4–5 and again at 28.
  - A whisker twitch twice at frames 9–12, and one more at 23.
  - A sly side-glance at frames 14–18: eyes squinted toward the back, brow higher, head 1 px back.
  - A pleased nose wiggle at frames 21–25: happy closed eyes, the nose bobbing up and down twice.
- **talk** (8 x 150 ms = 1.2 s, loops): the mouth cycles small-open, wide-open with a tongue, half-open and shut. The brow lifts on the wide-open frame. The near flipper rises and opens back toward his shelves ("have a look") and drops again. The upper body bobs 1 px and the whiskers flick.
- **wave** (9 frames, 1.2 s, once):
  - The near flipper lifts, then waves high through three positions (100–120 ms each), eyes happy, mouth grinning, head up 1 px.
  - It ends on a pleased look and his idle pose (260 ms).
  - The first raised frame carries the cue "wave".
- **walk** and **sit:** one frame each, idle's first frame, 300 ms, looping.

**Choices you might want to change**
- **He waves and gestures with the flipper on his back side**, not the one toward the customer. I first tried waving with the front flipper, but it went behind the muzzle and got lost in the whiskers. The talk gesture also points back toward his shelves.
- **Hidden flippers:** below the counter the fore-flippers hang hidden, so only gestures that rise above the counter's top show in the shop.
- **The cap sits straight**, just set slightly back on his head to look a bit jaunty, because tilting it would mean changing the clerk's pixels. It could be nudged 1 px sideways if you want more.
- **The tail base** is a single curved fishtail, so at phone size it can read a little like a stand.
