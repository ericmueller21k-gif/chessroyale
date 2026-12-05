# A bigger moment when a crate lands on a rider or on Transcendent: mockups (Dec 5)

Eric, Dec 5: "we actually need a bit more of an epic like thing when it does land on a rider, or when it lands on a transcendent case."

These are the game's own crate opening (the real strip, tiles, tease, beam and banner) with each direction added, recorded on the crate
preview page at phone size (390 × 844), frame by frame. Code: branch `claude/epic-landing-mockup` (`crate-open/epic.tsx`, switched on by
`?epic=a|b|c` on `crate-open-preview.html` only); the GIFs come from `npx tsx scripts/epic-landing-mockup.ts <dir> kind=rider|trans epic=a|b|c`.
The rings of banding in the gradients are the GIF's 128 colors; the real thing is smooth.

## Start here

- `compare-rider.gif`: the rider landing, today and A, B and C side by side, in step.
- `compare-trans.gif`: the Transcendent landing, the same way.

Each one alone at phone size: `rider-today.gif`, `rider-a.gif`, `rider-b.gif`, `rider-c.gif`, `trans-today.gif`, `trans-a.gif`,
`trans-b.gif`, `trans-c.gif`. The rider GIFs run from the strip's slow teeter (the "back" way) to the Mythic card; the Transcendent ones
from the strip's last second to well into the TRANSCENDENT! banner.

## The three directions

**A, Push-in.** As the strip stops, the screen goes dark around the winning tile and the camera pushes in on it until it is nearly
twice its size. It beats twice like a heart. On a rider the shadow then fills in with the ride, big in the middle of the screen, and a
flash pulls the camera back out as the beam shoots up. On Transcendent the tile beats twice in a glow of prism colors, then a flash
brings the banner in. It adds about half a second to a rider landing and two thirds of a second before Transcendent's banner. Sound:
the box's thud twice for the heartbeat, then the sting as usual.

**B, Shockwave.** The landing hits like an impact the moment the strip locks: the stage jolts, the strip squashes, three rings blast
out across the whole screen and sparks fly out of the tile. On a rider the sparks are the ride's Mythic red with violet and white, and
the shadow filling in sets off a second, smaller shock. On Transcendent the rings are violet, cyan and gold and the sparks are
rainbow confetti that tumble down behind the banner. It is the fastest of the three: no extra time on a rider and a quarter of a
second before the banner. Sound: the box's thud under the lock, louder, with a second thud as a rider fills in.

**C, Sunburst.** The screen goes dark, then a shaft of light comes down from the top of the screen onto the tile. When it lands, a
sunburst of rays unfolds behind the tile and keeps turning. On a rider the shadow fills in under the shaft and the beam then goes back
up through it, the rays in the ride's Mythic red. On Transcendent the rays are every color of the prism and they keep turning behind the
banner for its whole length. It adds about a third of a second to a rider landing and seven tenths before the banner. Sound: the box's
shaking build under the falling shaft, then the sting; Transcendent's own sound starts as the shaft lands.

## My pick

**A for riders and C for Transcendent.** A rider is won on its fill, and pushing in makes the ride appear big in the middle of the
screen, where you can see what you won before the card. Transcendent is a door to a second spin, and the sunburst turning behind its
banner makes the banner itself the big moment. The two then feel different from each other, as the brief asks. If Eric wants one look
for both, C is the most "epic" of the three and B is the cheapest and quickest.

## On a phone

Everything moves by transform and opacity in the opening's existing Web Animations, on its own clock: no canvas, no frame loop and no
layout during the moment. A scales the strip (one layer) and fades one dark layer. B moves about 40 small squares and three rings. C
turns one large ray layer, which is the costliest of the three in memory on a phone with a sharp screen; built, it can be drawn smaller
and scaled up, since the rays are soft. Each would be checked with the `@perf` specs and the frame scripts once built.

## Reduced motion

Every direction gets the same calm version: the dark closes in around the tile with a soft glow behind it, and nothing zooms, shakes,
flashes or flies. (A rider landing doesn't tease under reduced motion today, and that stays.)
