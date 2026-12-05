# Boss crates' random riders: mockups first (Dec 5)

Model Opus, effort **high** (animation and drawing; mockups, no odds or server yet). Branch `claude/boss-crate-riders-mockup` from
`origin/claude/crate-riders` (PR #997: the five non-boss rides are drawn there). Push stills and GIFs to `claude/director-notes` under
`notes/assets/boss-crate-riders/`. This is a mockup job: the build (odds, server, the real reel) comes after Eric picks.

## Eric, Dec 5 (his words, trimmed)
"when the box spins ... the animation where it goes from item to item. What's added there ... we take the silhouette of a basic pawn
that's on a rider, and then we shade it out ... that sits in the reel ... you should only get that from a boss crate ... 10% of the
time in total, it teases you ... it teeters on the line of the rider, and then it either like shoots, or it like bounces back, or it like
moves forward and it misses it ... 1% it actually lands on one of those riders ... we could probably just use the actual, like, shaded
version of what the actual ride is gonna be ... We don't even need to put a pawn on it, or we can if it's not more work ... so you can
actually kind of see from the shape ... which one you'd actually unlock."
"when you do get one from your own rider crate ... (the boss's own ride, from the Transcendent crate inside the boss crate) ... you
always get one of the rarest colors ... the pearlescent. Let's add another rainbow color scheme ... the third one that we can come up
with ... the only way to unlock those color schemes is ... open a big boy crate, get into the transcendent crate within it."

## Calls already made (the director's; say if a mockup shows one is wrong)
- The random riders are the five non-boss rides (Shopping Cart, Robo Vac, Magic Carpet, Skateboard, Rocket). They leave the Beta Crate
  and come only from boss crates.
- Odds (the build, not this job): a boss crate's strip gains a rider tile at 1%, taken from Common (40 → 39). 10% of all boss-crate
  opens tease. The boss's own ride keeps its place and odds (behind Fischer Random's Mythic: about 0.4%), still the rarer one.
- The boss's own ride, won from its own crate, always comes in one of three exclusive colors: Pearl (exists: `ITEM_COLORS`), Rainbow
  (new) and a third new one. Rainbow and the third can't be rolled any other way.

## Mock up (real game drawing code where you can: the strip in `packages/app/src/crate-open/`, the paint in `item-paint.tsx`)
1. **The rider tile in the strip:** a dark silhouette of the ride's own shape (shaded, so the shape reads), one per ride, as a tile in
   the boss crate's strip. Show both the ride alone and the ride with a pawn on it (Eric: "or we can if it's not more work"); say which
   costs less.
2. **The tease,** three versions as GIFs at phone size: the strip slows onto the rider tile, teeters on its edge, then (a) shoots on to
   the next tile, (b) bounces back to the one before, (c) creeps forward and misses. Reuse the strip's ease and its settle
   (`timeline.ts`) before writing new motion.
3. **The landing** on a rider tile: the silhouette fills in with the real ride, then the usual reveal.
4. **Rainbow** and two or three candidates for the third color (for example Gold Leaf, Aurora, Galaxy), on two rides (one boss ride, one
   crate rider) next to Pearl, in the locker's card at phone size. Simple paint: a gradient or banded fill through the existing paint
   path, nothing per-frame (CLAUDE.md, "Simple beats flashy").
Keep the mockups to about 10 images and 3 GIFs. Phone first (390x844); one computer still of the strip.

## Report
The branch, the assets' paths and one line per image of what it shows, plus your estimate of the build (what files, what's risky).
