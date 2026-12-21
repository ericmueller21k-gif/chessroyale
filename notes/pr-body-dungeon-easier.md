# The Holiday Dungeon: two extra lives, four presents nearer the way, and three fixes to its save

Eric, Dec 21: "you can move the presence", and on Holly at 900: "I would not. I guess you can add an extra life." Lane: full (`full-e2e`), plus a short delta review: it touches saves.
- **Two extra lives** (`DUNGEON_TOKENS.lives` 1 → 2): two hearts in the tray, one above the other, greyed as they're used; the tray keeps its size. A run saved before keeps the lives it had.
- **Four presents moved** to their pockets' mouths: (13,29) → (16,27), (3,10) → (9,7), (1,8) → (1,13), (5,1) → (8,7), a step or two off the way and out of every minion's sight. One already opened stays opened. The second and fourth share one side hall, so they stand side by side.
- **From #1602's review:** the wall of ice changing a run between two sends no longer loses play (Should 1); a second tab never writes an older copy over the device's newer run (nit 1); in an older tab, a move a minion stops starts no fight (nit 2).
- **From this PR's review:** a second tab, opened before the first one's first move or following the ice wall, never drops the fight waiting in the first.

## The sim: a 1200 player reaching Santa, with the token limits on (they stay off on main)
| | before | now |
|---|---|---|
| Careful / typical / careless | 52% / 47% / 1% | 70% / 65% / 3% |
| The most the fights allow | 50% | 70% |

With today's unlimited tokens: 71%, 70% and 69%. A moved present costs 1.7 to 3.3 tokens to visit (5 to 8 before).

## New text
- "Jingle spotted you! If you lose, you use one of your two extra lives." / "… you use your last extra life."; with none left, "If you lose, your run starts over."
- "Jingle won this time, so you have one extra life left (or: no extra lives left). You're back where your move started with your token."
- "Jingle beat you with no extra lives left, so your run starts over."
- Heart labels: "Two extra lives left", "One extra life left", "No extra lives left". Privacy page: "tokens and extra lives".

## Checks changed (old → new); removed: none
- `dungeon-tokens.spec.ts`: "Extra life left" / "used" → the labels above; `lives` after a loss 0 → 1; the fight and loss lines → the new text, whole; the pop-up's present (5,1) → (8,7).
- `dungeon-save.test.ts`, random orders: 600 → 2,720; the ice wall now changes and fights wait; a tab may not write an older copy over newer play, nor drop a waiting fight. Any one of the five save rules turned off fails them.
- The same file, two tabs on a device with no run yet: the second tab's answer "take" → "device", and it joins the first one's run.
- `sim/dungeon.test.ts`: the fights' cap by hand for one life → one and two.
- Added: 7 unit cases (lives, moved presents, five on the save), 1 in the sim, 2 in `dungeon-save.spec.ts`; both hearts inside the tray and its size kept.

Tests: typecheck; the dungeon's unit tests (274 pass); the six touched e2e tests on phone and computer (12 pass, before the review's two fixes).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRtNF9pgGXXfqjMhJkZ
