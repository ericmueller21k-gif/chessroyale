# Santa in Boss Battle once he's beaten in the Holiday Dungeon

## What changed for players
- Santa has a card on the Boss Battle select, after the Stranger's. Until his refereed dungeon match is won it's dark; tapped, he stands on the stage, START is greyed and the line under it says "Beat him in the Holiday Dungeon". Once won he's an ordinary boss there: your difficulty, solo with or without bots, and online parties and raids, with his missing piece, hats and Sleigh Ride. No crate and no maze.
- The win that grants the Claus Crate unlocks him (one `boss_unlocks` row, written once). A held win unlocks him once a person releases it. Accounts that won the crate before today are unlocked by the schema's backfill. Guests never get him.
- His sounds (his own pack): a bell's toll once as he wins, a slump as he's beaten, low sleigh bells on the select. Before, both ends were silent.
- The select: four of his own lines, his mouth for the bubble's tail, a green tile. The Handbook: "Beat him in the Holiday Dungeon to unlock him."
- Admins: Settings, Testing, "Santa unlocked" (on or off for their own account; it never gives the crate).

## Calls (docs/decisions/2026-12-21-santa-playable.md)
- The Stranger's unlock reused (`unlock: "dungeon"`, `boss_unlocks`); a held win waits for its release; no town intro, since he has no building.
- His passive's `hats` event as the first turn begins shows nothing and takes no time; boss-smoke reads it.

## Changed checks (old → new); none guards a rule in docs/rules/eric.md
- core `minions.test`: Santa never pickable → pickable only with his unlock, and in `unlockBosses`.
- chess `stranger.test`: `unlockBosses()` ["stranger"] → ["stranger", "santa"] (the tower's alone still ["stranger"]).
- app `dungeon-santa.test`: his entry has `unlock`; `victory` loops → `victory` once, then `victoryLoop`; a new sounds check.
- app `boss-select.test`: the framing and tint list includes a dungeon boss with an unlock. `santa-sleigh.test`: his moment kinds add "hats".
- e2e `boss-select.spec`: tile 15 was the Hidden Boss's → Santa's card (the Hidden Boss's is 16); a new check, "Santa's card…".
- e2e `boss-smoke.spec`: `PASSIVE_EVENTS` gains naughtynice ["hats"], so Santa joins the smoke. `helpers.ts` `asAdmin` answers his switch as the test ladder's.
- server `accounts-audit.test`: the admin route tables gain `/api/admin/santa-unlock`.

## Tests
- Typecheck; unit tests locally: app and core 4,916, server 2,919, Santa's chess tests and the boss kit for him, all pass.
- e2e locally (phone): the new select check, the select's first test, boss-smoke for Santa.
- Key-size sheets and his sounds as WAV: branch `stills/santa-playable` (commit ef6faf2e): the select unlocked, the select locked, his fight.

## Lane
Full lane (stored data: the unlock row and its backfill): label `full-e2e`, and an independent review.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRuGbc1VD7BUFbYFKAv
