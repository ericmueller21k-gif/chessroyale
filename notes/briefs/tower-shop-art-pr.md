# Battle Tower: the seal shopkeeper and his shop in the lobby

Branch `claude/tower-shop`. Art by the API runner on `claude/boss-art`: `sidekick-tower-shopkeeper` ($1.82) and `house-shop-tower-shop` ($1.43), **$3.25** in all.

## What changes for players
- The lobby has a second shop across the room from the clerk, mirroring his counter. It has a shelf of small goods on row 1 with a **SHOP** sign above it (the game writes the word on a blank plate, as it does "BEST FLOORS"), and a glass-front counter on row 3.
- **The seal shopkeeper** stands behind that counter: a harbor seal upright on his tail flippers, in the clerk's gold pillbox cap with its chin strap and a gold bow tie, facing the clerk. He's drawn at his art's size, the same as the clerk's. His idle breathes, blinks, twitches his whiskers and glances aside; he waves when his card opens and talks while his line shows.
- His tag is **Shop**. Tapping him, his counter or his shelf walks you in front of his counter and opens his card ("Shop", Talk). Talk closes the card and he says one line in a bubble:
  "I'm still stocking the shelves. Come back soon!" / "Good things are coming to this counter. Give me a little time." / "The clerk sends you up, and I'll make sure you're ready. Soon."
- The way from the door to the elevator and to both counters stays open, and the "Best floors" board stays clear at every key size. (The art's 80 px shelf covered the foot of the board under the room's tilted camera, so the game cuts it to 66 px.) No currency, items or server yet.

## Code
- A room's second keeper: `ShopDef.aside` (shops.ts) and room.ts `Room.aside`, `inAsideRange`, tap kind "aside". tap.ts treats him and his pieces as one target.
- ShopRoom.tsx: `RoomArt.aside` (his frames, made as the room loads), figure 7, his tag and bubble, card "aside", `asideTalk`. Test hooks: `__shopAt("aside")` and `__shopAside`. Also `RoomArt.signs`, which lets a room write more than one sign.
- `characters/tower-shopkeeper.ts` (the art) is kept out of `sidekicks/`, so the town's sidekick bake and its counts don't change. It's mapped in `e2e/areas.json`. The shop pieces are in `tower-art.ts` (`shop-shelf`, `shop-counter`, `SHOP_TOWER_SHOP_SIGN`, `SHOP_TOWER_SHOPKEEPER(_AT)`).
- Decision note: `docs/decisions/2026-12-05-tower-shopkeeper.md`. Area page: `docs/areas/battle-tower.md` ("The seal's shop").

## Checks
- Changed or removed: none. Added: app `tower-floor.test.ts` "the tower's shopkeeper" (4 checks: his place mirrors the clerk's, his talk squares and the clerk's, taps, the ways stay open) and `e2e/battle-tower.spec.ts` "the seal's shop across the lobby…" (his card, Talk, his line, then the clerk's card).
- Local runs: the app typechecks and the e2e project typechecks; `tower-floor.test.ts` and `town-bots.test.ts` pass, and the new e2e test passes on phone. CI runs the rest (ShopRoom.tsx selects the full suite).
- Lane: targeted (a room's logic and art). The key-size sheet is in the stills (`notes/assets/tower-shop/key-sizes-lobby.png`). At the small window (900 × 700) the "Shop" tag touches the bottom of the sign; the word still reads.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRvKVG4zGcSUjj3qi61
