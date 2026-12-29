# Names on the big town map

**Light lane.** Brief: `notes/briefs/town-map-names.md` (Eric, Dec 29: "1, 2, 3, and 4 are fine").

**What changes for players**
- On the big town map, every face and door has its name on a small dark plate under it. The shop's plate is over its bag, as in the approved picture.
- A boss's home says the boss's name (English in every language). The Walk-up and the Battle Tower say the building's name. A player's town has no home of a boss who isn't out, so no name either. An admin's town names all 22.
- A name of several words takes two lines where one would touch another plate, and a plate that would still touch moves sideways a little.
- The small map, the big map's size and where taps land are unchanged.
- New text: "The park", "Colosseum", "Dungeon", in six languages.

**How.** `town/map-names.ts` (new) places the plates, `TownMap.tsx` draws them when the map opens. Nothing new runs per frame.

**Calls made**
- Your dot stays over the names, so you can find yourself at a boss's door. The park's name is over your arrow, as in the picture, because you start just below it.
- A shop word too long to fit over the bag ("Boutique", "Лавка") sits on the map's top edge.

**Changed checks (old → new). It guards no rule in `docs/rules/eric.md`.**
- `e2e/town-controls.spec.ts`, "the minimap: on by default…": the big map has no text → it says "The park", "Colosseum" and "Shop".

**New check** (same spec): "the large map's names…": a plate for each face and icon, none over a picture, another plate or the map's edge, in an admin's town (the fullest) at all 8 key sizes in six languages; a player's town names no boss who isn't out.

**Tested here:** typecheck, `i18n.test.ts`, the new check (phone), the minimap test (phone and computer). The key-size sheets, light and dark, are on `stills/town-map-names`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRtu1akVkYycHyAG4yz
