# No boss's own black shadow anywhere: the rule in frameKeys, marked in the data (Dec 13, 2026)

Eric, Dec 13: "the stranger in the battle tower... when he walked in from the elevator... He still has like a black shadow, like that's force
drawn under his sprite... there's like a pure black shadow that's drawn underneath him... it seems to be gone in other spots. So we need to
make sure the bosses don't have that like hard coded black thing on them." Brief: notes/briefs/stranger-black-shadow.md (director-notes).

**The cause.** Dec 4 left a boss's ground-shadow layer out with `standing()`, a wrapper only BossEffect.tsx and GodKing.tsx called, for ids a
registry in kits.ts filled as that module loaded. The tower floor (tower-floor-scene.ts `spriteCanvas`), the town street and its bake
(`renderFrame`), the rooms and their intros never called it, and the bake never loads kits.ts. So the Stranger (and every boss on a tower
floor, in the town and in its rooms) drew his black bar or ellipse under the scene's own soft shadow.

**What changed.** `Character.boss` marks a boss's drawing in its data; `frameKeys` (which `renderFrame` and every drawing path use) skips its
`isGroundShadow` layers. Copies made by spreading (attacks, intros, town figures, bars, clones) carry the mark. `standing()`, `standsOnPage`
and `isOnPage` are gone. The scene's own shadows (the tower's soft ellipse, the town's and the rooms' two) stay.

**Calls made.**
- A flag in the data, not a list of ids or a registry: no load order can skip it, and a new boss's copies inherit it. A test walks every
  character exported under characters/ and fails on one that lays a ground shadow unmarked, unless named an effect there.
- Kept: board effects (Babur's balloon, Don Dough's lump, the Hidden Boss's book, Birdie's train) and Folio's intro, whose warm see-through
  shadow is its paper room's (intro-fx/folio.ts draws no town shadow under it); sidekicks, NPCs and buildings are not bosses.
- King attacks drop the layer too: the drop-in's speck shadow still marks where he lands, and goes as he lands.
- Tests that guard the art itself (approved stills, the art's ground point) read it with its shadow (`{ ...ch, boss: undefined }`);
  Birdie's SIDE_REACH down is 1 as drawn; portraits.gen.ts made again.
