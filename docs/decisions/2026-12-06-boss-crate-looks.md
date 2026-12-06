# Each boss's own crate, and the crate room's pop-up (Dec 6, 2026)

Eric, on iPhone screenshots of Smudgy's Boss Crate: "why is it showing beta crate where it should be showing boss crates ... make sure
that they're actually showing the correctly drawn boss crates." And on "Open this crate?": "It looks nothing like our game pattern."

What changed: wherever one boss's crate shows (the Crates tab's row, the level's boss crate choice, the crate's page stage, a bonus
crate's card), it's the crate his shop room draws, its first idle frame, as the shop's card already showed it. The pop-up is dressed in
the crate room's look (its glow in the crate's color, the pixel heading, the gold Open) at the same size and place.

Calls made:
- The pictures are baked (`scripts/bake-boss-crates.ts`, 0.2 to 0.5 KB each) rather than loaded from each room's art chunk (5 to 16 KB
  gzipped each, about 150 KB for all 14, and every piece of the room built as it loads). A unit test checks them against the rooms.
- No token on a drawn crate: at the row's 64 px the token covered about a fifth of the drawing, and the name is always beside it. A boss
  with no drawn crate keeps the Beta look with his token.
- The level's boss crate choice row shows the first choosable boss's crate, as it showed his Beta look before.
- The opening's strip keeps the Beta crate's supply boxes: those are the tiers' boxes, not the crate.
- The pop-up's Open keeps its word "Open" (the page's button says "▶ Open"), so its name for screen readers and the tests stays the same.
