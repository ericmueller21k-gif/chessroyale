# The town's shop front, bigger and in the yellow house's spot (Eric, Dec 12). Opus, high (town art and layout). Targeted lane.

Read notes/briefs/rules-common.md first, then docs/areas/town-square.md. Code: `packages/app/src/town/shop-front.ts` (the storefront,
a look-alike's box drawn as a shop), `world.ts` (`SHOP_PLACE`, the row on Colosseum Row between the Battle Tower and Boingo's Funhouse),
`town-kit.ts`, `lookalike.ts`. Branch `claude/shop-front-2` from origin/main. `node scripts/impact.mjs` before, `--diff` before pushing.

Eric, Dec 12, with a live screenshot (the shop squeezed between a yellow house on its left and a brick one on its right; its green side
pillars overlap both neighbors): "I think it needs a little bit of love ... it's not jetting out properly ... Ideally, if we could
even shift this to the left, like there's a perfect spot where that yellow house is right now, where it would just fit better. And I'd
almost say just make it the size of both of them combined. It should be a bit bigger, just so it's clear that it's, you know, what it
is. Just like stretch it out a bit ... and then center ... add ... something a little flashy that could be put on the outside, like
how some of the other things have a bit of zest, just something that's a basic that won't actually cost any graphics, just like an
alternating color scheme or something ... maybe something that sits outside the door that's like what a shop would have."

1. **Place and size:** the shop takes the yellow house's spot and its own: one building as wide as the two together, its door and
   sign centered on it. The yellow house goes (the row closes the gap; nothing else in the row moves). Its edges must read as its
   own: no pillar or trim overlapping a neighbor, the front sitting flush in the row (or stepping forward a little, as a shop front
   would, if that reads better: your call, show it).
2. **Zest, no new art cost:** something cheap that catches the eye, in the town's pixel style: e.g. the awning's stripes running the
   full width, a string of alternating-color pennants (bunting) under the sign, the sign's trim in alternating gold and green, or a
   small sidewalk sign by the door. Pick one or two; keep it simple (Eric, Oct 14: simple beats flashy; less code, less lag).
3. **The door square moves with it:** the tap walks you to its door and Go in opens the board keeper's room, as now (e2e
   `town-street.spec.ts` "the shop on Colosseum Row" uses the door square (0, 39); update it to the new door square and list that
   change). Every path that walks to the shop (the card, the town chat's links, the map) still lands at the door.
4. NOT now (Eric: "Not important to do at the moment, but just an idea"): an inflatable tube-man rook wobbling by the door. Don't
   build it; note it in the PR body as a later idea.

Mockup first: one still of the new front in the live town (phone, and computer), before and after side by side, pushed to
`stills/shop-front-2`, then message the director (session_01JuCWRsjucXVmvWfxQAC7Dn) and carry on without waiting. Then the key-sizes
sheet of the town at the shop (`node scripts/key-sizes.mjs`), each cell looked at. Prove it: typecheck, the town's unit tests you touch,
`e2e/town-street.spec.ts` on phone and desktop. PR body (at most 25 lines: what players see, changed checks old → new) to
`notes/pr-body-shop-front-2.md` on claude/director-notes, then report by send_message. Commit messages end only with your
Claude-Session line. American English. Aim for about an hour.
