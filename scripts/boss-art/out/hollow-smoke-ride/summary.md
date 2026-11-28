# Boss art (rider): hollow-smoke-ride

- Model claude-opus-5-5, effort high, adaptive thinking. 23 turns, 12 renders.
- Spend: **$1.38** of the $6 cap (48 input, 82,947 cache-write, 1,096,502 cache-read, 37,446 output tokens).
- Finished: it called done.
- The drawing: scripts/boss-art/out/hollow-smoke-ride/hollow-smoke-ride.tsx.
- Previews: scripts/boss-art/out/hollow-smoke-ride/preview/idle.png, scripts/boss-art/out/hollow-smoke-ride/preview/move.png, scripts/boss-art/out/hollow-smoke-ride/preview/look.png, scripts/boss-art/out/hollow-smoke-ride/preview/front-idle.png, scripts/boss-art/out/hollow-smoke-ride/preview/front-move.png, scripts/boss-art/out/hollow-smoke-ride/preview/back-idle.png, scripts/boss-art/out/hollow-smoke-ride/preview/back-move.png, scripts/boss-art/out/hollow-smoke-ride/preview/views.png, scripts/boss-art/out/hollow-smoke-ride/preview/trail.png. Each look it took: scripts/boss-art/out/hollow-smoke-ride/looks/.

## Its notes

**Hollow's Smog** (id `hollow-smoke-ride`): mythic, two colors. It's a small, plump cloud of Hollow's dark smoke made of round billows, with a bold scalloped outline, a few darker seam lines and lit tops. The pawn sits upright with its base sunk into the top puffs. Three puffs in front of it, drawn in the cloud's Front, make it read as sitting *in* the smoke. A soft shadow on the ground shrinks as the cloud rises. There are no bulbs, strand or face.

**Size:** about 106 units wide at most, wisps included (the GIF strip measured 107 before I trimmed the right puff by 1 unit). The front and back views are about 76 wide. The cloud's top stays below the pawn's shoulders (top puffs at y ≈ 44; collar at about 33). The pawn is raised 14 units (`pawnY -14`) and hidden below y 78 (`cut 78`), the same in all three views.

**Colors:**
- **Smoke (`p`):** the body is `darken(p.hex, 0.78)`, the lit tops 0.62 and the wisps 0.52. That's a bit darker than the brief's 0.72/0.55, because at 0.72 Yellow read as a brown lump rather than smoke. Purity blotches use a paint with a darker blotch, so they show as darker smoke instead of light patches.
- **Glints (`p2`):** 4 tiny four-point glints in `lighten(p2.hex, 0.35)`, each blinking on in turn (small, big, small, then off). At town size they read as a pair of sparks.
- **How each reads:**
  - **Red:** dark maroon smoke.
  - **Yellow:** dark olive-brown.
  - **Cobalt:** deep navy, the nicest.
  - **Midnight:** nearly black, separated only by its slightly lighter tops. A black pawn's base blends into it, but its silhouette above the cloud reads.
  - **Pearl:** a dark charcoal gray.
- **At 100% purity and shiny:** the game's shine band sweeps across and briefly lightens the cloud.

**Idle** (8 frames × 300 ms = 2.4 s): a gentle bob of ±1.6 with the shadow breathing in time. The billows churn: each swells, shrinks and drifts a little out of step. The two spiral wisps off the back edge curl in and out, and the glints twinkle in turn.

**Move, side** (8 frames × 60 ms; dx 0 to 87.5, so frame 0 of the next move follows on): one bob per square and a 3° forward lean on both cloud and pawn. The wisps stretch back a little while it goes, and nothing is left behind.

**Front and back:** the same cloud end-on, a rounder pile of billows with the pawn centered at the same height. They use the same 8-frame idle and move, in place (dx 0), with the same bob, churn and glints. From behind, one spiral wisp curls down toward us under the cloud. The front view has no wisps, since they trail away behind it.

**Trail:** the old SmudgeMark, copied exactly (`ms [180, 180, 180, 160]`, 32 × 18).

**Choices you might want to change:**
- **Darkness:** you could go back to the brief's 0.72/0.55 for more color, at the cost of Yellow looking muddy.
- **Back-view wisp:** a single small spiral; it's subtle at town size.
- **Move speed:** the 60 ms frames (480 ms per square) are a guess at the town's walking pace.
- **Pawn depth:** it sits fairly high on the cloud; a bigger `cut` and less lift would sink it deeper.
