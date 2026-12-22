# Your pawn is drawn from its shapes at the size it shows

Branch `claude/pawn-true-size`. Eric, Dec 22: "Does this look sharp to you? ... It keeps getting fixed and it keeps reverting."

**Cause.** The town made one picture of your pawn (160 px) and stretched it 0.5 to 2.1 times. Dec 9 and Dec 17 only changed the stretching.

**What players see**
- Your pawn, its items and every ride frame are made at the exact pixels they take, on the street, in rooms and in the token maze (`town/sharp-you.ts`). A new zoom or window shows the old size stretched for a moment, never nothing.
- You keep one size a zoom step. The trailing camera used to draw you 0.71 to 1.7 times your size as you ran.
- Everyone else's pawns keep one shared picture, stretched with clean edges in the shader, at no extra memory. Tower mates and the shop's shoppers and items are made at their size.
- Mirrored rides now stand on their foot (they sat a little off it facing left).

**Not changed.** The town draws at 2 pixels a CSS px at most, so a phone at 3 enlarges all of it 1.5 times. In the tower's lobby view you are stretched while you walk and exact 0.25 s after you stop. Trail marks are made at your size, then stretched to their distance. No item's art is a bitmap.

**Changed checks (old → new)**
- `e2e/town-street-render.spec.ts` "your pawn and its ride drawn sharp on the street…" (the grey no wider than the stretched picture's own) → removed; `e2e/pawn-size.spec.ts` replaces it: the pawn on the screen against the same frame drawn from its shapes, at most 3% of its outline off. Every key size, 2000 x 1000, 1536 x 730, ratios 1 to 3, each zoom; cart with his outfit, on foot, a bird; street and tower lobby (windows over 1000 px wide, ratios to 2).
- `e2e/battle-tower.spec.ts` "…drawn sharp in the tower" (the same grey) → the same comparison, by the door, by a refresh and back from a floor. Its "no ride frames made behind the room" part is unchanged.
- `docs/rules/eric.md`: "copied whole (nearest)" → "drawn from its shapes at the size it shows, never a stretched picture".

**Proof.** New build: 0.000 to 0.004 off everywhere. On main at 2000 x 1000 (test hooks and this branch's trimmed frames ported in, main's drawing) every size fails: Dec 17's way 0.36 to 0.49, Dec 9's 0.40 to 0.48.

| His cart and outfit, default zoom | Main | 1x | 1.25x (1536 x 730) | 2x | Phone, 3x |
| --- | --- | --- | --- | --- | --- |
| Ride's pictures, MB | about 7.2 (worked out, not measured) | 4.8 | 3.7 | 19.0 | 3.4 |

Zoomed in, with the last size kept: 17.4, 13.6, 69.0 and 12.6 MB.

**Speed, main → this.** Slowed phone: load 6.6 → 6.6 reference jobs; busy town 7.2 → 7.9 ms a frame; maze 2.44 → 2.45 ms. Computer (software GPU, 4 runs each): 9.3 → 8.9 fps, inside the noise.

Local: town unit tests, typecheck, `pawn-size`, the maze, `town-looks` and most of `town-street-render` passed, not all rerun after the last tap-box fix or the merge with main. CI runs every spec. Lane: targeted plus town `@perf`. Stills: `stills/pawn-true-size` d230c77c2.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRvbNjpvprzzGgW7DtR
