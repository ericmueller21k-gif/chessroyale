# Tower floors: the bosses play their victory or defeat at the end screen

## A tower floor's end screen plays each boss's defeat or victory

**What changed:** the tower floor's end screen (`EndScreen.tsx`, the 1-2-1 lineup) read only the kit's names for its end animations, so 15 of 21 bosses (Boingo, Ginger, Grex, Hollow, Alfil, Chub & Chirp, Smudgy, Moo, Puddles, Babur, Folio, Timber, Dash, Don Dough, Birdie) stood idle after every floor. The floor now uses the battle's end-screen rule: `overShots` (BossCharacter.tsx), built from the pieces `showing` uses.

Those beats reach past the idle box the lineup places each boss by (Ginger's victory 37 px up, Don Dough's 39 px right). Each boss keeps his idle's place and size. The lineup keeps room for every frame his beat draws (`lineupRoom`, from `resultFigures`, as `ResultDuo` does): its margins grow and so does the row's height (108 px plus that room). The lineup's numbers (220 × 104, the back lift, the front's spot) moved from end-screen.css to `LINEUP` in EndScreen.tsx so the room math and the layout read the same values.

**Player-visible:**
- After a floor, the bosses play their defeat when you win and their victory when they win, then their loop. Bosses that animated already (the Stranger) play their defeat once, then its loop.
- When a beat reaches above or beside the lineup, the row grows by that much (Don Dough in front on a loss: 25 px taller), so it clears the XP number above and your pawn. A floor whose beats stay inside the box keeps the same layout.

**Lane:** targeted (a shared component's logic and layout).

**Checks (all added, none changed or removed):** `boss-character.test.ts`:
- "every boss's tower-floor end screen plays the battle's end beat": every kit, never idle on a win or a loss, frames match `showing`.
- "a tower floor's lineup keeps room for every frame its bosses' end beats draw": every boss in front, every result, every frame inside the lineup plus its room; no room when the beat is only his idle; Ginger and Don Dough get it.

**Scenes:** `tower-loss-dough` (Don Dough in front, Tiger and Timber behind, a loss) and `tower-win-ginger`.

**Stills:** branch `claude/tower-end-anims-stills` (never merged), `stills/tower-end-anims/room/`. Key-size sheets of both scenes at 0.7 s and 3 s, plus a per-frame probe (`probe.txt`, every 60 ms for 5 s, all 8 sizes). Smallest gaps: 11 px to the XP number above, 23 px to your pawn, 6 px to the XP bar below.

Decision: `docs/decisions/2026-12-17-tower-end-beat.md`. Area page: `docs/areas/bosses.md`.
