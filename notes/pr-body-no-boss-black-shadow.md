# No boss's own black shadow anywhere: the rule in frameKeys, marked in the data

Eric, Dec 13: the Stranger walking out of the Battle Tower's elevator "still has like a black shadow ... force drawn under his sprite".
Lane: targeted (shared drawing path, art data; no rules or protocol).

## What changed
- **The cause:** Dec 4's rule (`standing()`) was a wrapper only BossEffect.tsx and GodKing.tsx called, for ids a registry in kits.ts filled
  as that module loaded. The tower floor (`tower-floor-scene.ts`, `spriteCanvas`), the town street and its bake, the rooms and their intros
  drew bosses through `renderFrame` directly, so each boss's black bar or ellipse showed under the scene's own soft shadow. The town's bake
  never loads kits.ts at all.
- **The fix:** `Character.boss` marks a boss's drawing in its data (copies made by spreading carry it: attacks, intros, town figures, bars,
  clones). `frameKeys`, which every drawing of a frame goes through, skips that drawing's ground-shadow layers. `standing()`,
  `standsOnPage` and `isOnPage` are gone. The scene's own shadows stay (the tower's soft pools, the town's and the rooms' two).
- Kept with their own shadows: board effects (Babur's balloon, Don Dough's lump, the Hidden Boss's book, Birdie's train) and Folio's
  intro, whose warm see-through shadow is its paper room's. Sidekicks, NPCs and buildings are not bosses and are unchanged.
- King attacks: the drop-in's speck shadow still marks where he lands. Once he's down the layer is gone (`attack-landing.png`: top row of
  each pair is the old frame, bottom row the new one).
- portraits.gen.ts was made again (the portraits no longer carry the shadow). Birdie's `SIDE_REACH` down reach is now 1 (as drawn).

## Player-visible
No boss in the tower, the town, its rooms or their intros has the hard black shadow under him any more. Only the scene's soft shadow
is left. The match and the select are unchanged: they already left the shadow out.

## Checks (old → new)
- `stand-on-page.test.ts`: "registers every boss's drawings … no ground shadow left" (via `isOnPage`/`standing`) → "marks every boss's
  drawing (battle, bar, attack, town, tower) and draws none of its ground shadow" (via `frameKeys` over every idle frame), plus a **new
  guard**: every character exported under characters/ that lays a ground shadow is marked a boss's, unless it's named there as an effect.
  The guard isn't in eric.md; the director decides whether it goes there.
- `characters.test.ts`, `pig.test.ts`, `king-attack.test.ts` "stands on the ground point": now read the art with its shadow
  (`{ ...ch, boss: undefined }`). It's the same check on the art.
- `tiger.test.ts`, `gardener.test.ts` approved stills: same, read with the shadow as approved. The hashes are unchanged.
- `tower-side.test.ts`: renders the frame as is (was `standing(...)`).
- `battle-desktop.test.ts`: Birdie's SIDE_REACH down reach 2 → 1 (the constant, measured).
- `portraits.test.ts`: portraits.gen.ts regenerated.

## Run
Typecheck clean. The app's unit tests: before the test edits there were 16 failures, all of them frame measures or cwd artifacts. After the
edits, the 11 affected files pass from the repo root (417 tests).
Stills: `notes/assets/no-boss-black-shadow/`: `tower-strip.png` (the Stranger on floor 10 before and after; floor 9 dealt Jefferson in the
before run and Folio in the after run), the full phone frames, and `attack-landing.png`. The key-size sheet isn't included: the change moves
no layout (it only changes a sprite's pixels), and the tower floor needs a tower run to reach.
Decision: docs/decisions/2026-12-13-no-boss-black-shadow.md. Lesson: "A black shadow the tower still drew".
