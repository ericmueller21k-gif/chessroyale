# The world engine's outside audit, handled (Dec 7, 2026)

Eric, Dec 7: "Don't make it live till the audit comes back." The audit (neon, `notes/world-engine-audit-neon.md` on
`claude/director-notes`) is fixed on `claude/world-engine-audit`, each at its cause; its pixel changes (section 6) wait for Eric.

Calls made:
- **Taps find a building on its own drawn outline**, not by following the tap down to the ground: the curved ground draws a far
  building's foot on the same row as nearer ground, so no walk down the screen finds it (the audit's fix, a march down the screen,
  missed the Colosseum's wall for that reason). A box's top is its block's tallest wall or roof.
- **A figure behind a building isn't tapped**: the building wins unless the figure is nearer, or within 0.35 squares of its front.
- **The sprites and the lights are chunked four times the blocks' side.** Measured at night: twice halved the triangles but added
  a third more draws; four drew fewer than before and cut our frame's time most (phone 6.4 to 5.2 ms).
- **A light is left out past the fog's end by the most any light spans** (worked out from the meshes), so a quad is never half moved.
- **The soft pass for every prop, the shared label atlas, and the old renderer's load under the engine** stay as they are: listed as
  follow-ups (`notes/pr-body.md`). The old renderer's own load goes with its code (no longer Dec 14: Eric, Dec 7).
