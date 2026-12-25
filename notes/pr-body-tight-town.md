**Town: a boss over you is see-through, and six fixes from walking the town square by square**

**What changed**
- A boss between the camera and your own pawn is drawn see-through (0.35, as the room doors) while his body covers at least 30% of your pawn, and whole again under 27%, over 200 ms. His card, words and taps don't change. New: `town/boss-body.ts`. To take it out alone: commits 3c17a19d7, 1d78b34ad and aa5b9535a.
- Looking back from the Colosseum's plaza, the Colosseum's inside wall filled the screen. It's now left out between the camera and you, as every building is.
- In rooms with a fixed camera (the tower's lobby and floors, the town shop, the walk-up, Don Dough's back room), your pawn could be off the screen in the front row or side columns. The camera now moves just enough to keep you in view.
- A card whose place was off the screen took your next tap without showing. It takes no tap now, and the tap walks you.
- In a room, a tap on floor you can't reach did nothing. It now walks you to the nearest square you can reach.
- A boss or a ride turned the other way stood beside its own shadow (Wrangler by 0.8 of a square). It's now mirrored about its feet, in the town and the dungeon.

**Player-visible:** all of the above. No words changed.

**Stills** (branch `stills/tight-town`): `boss-phone.png` (440x786, before | after), `boss-wide.png` (1886x959, before above after, zoomed out one step), and every key size in `sizes-touch.png` and `sizes-wide.png` (plaza, boss, tower lobby, town shop), made by hand because these places have no scene. All 32 cells checked by eye.

**Lane:** targeted. **Areas:** the town, its rooms, the dungeon's pawn (`dungeon-tokens/world.ts`).

**Tests:** on 28665286a (main 07493e37c merged): typecheck clean; the app's unit tests 5,001 passed, 4 skipped; `town-fixed` and `town-street` 38 passed, 4 skipped, phone and computer.

**Frame time** (busy town on a slowed phone, our part of a frame, medians of 5 alternating pairs, measured at 1d78b34ad): 12.8 ms before, 13.1 after; single runs vary by about 1 ms. That spec's "the page's other scripts" check (under 2 ms) fails on and off on this machine, with and without this change.

**Changed checks (old → new)**
- `world-engine.test.ts`, "a covered side wears a picture…": hedges and the Colosseum's ring and portal always stand → only hedges do. It isn't a guard named in `docs/rules/eric.md`.
- Added: `boss-body.test.ts` (3); one test each in `shop-moo.test.ts` and `town-camera.test.ts`; four in `town-fixed.spec.ts`; one check in `town-street.spec.ts`.

**Docs:** `town-square.md`, `world-engine.md`; decisions `2026-12-24-boss-see-through.md` and `2026-12-24-town-walk.md`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRsHS9oosTkJ8uYinN2
