Sawyer's room: his woodshed and his own challenge intro

**What changed for players**
- Sawyer's Woodshed has an inside. "Go in" on his home (it used to say "Shop · Coming soon") walks you into a weathered workshop: Timber's lodge pieces recolored gray-brown with his red and hard-hat yellow, the windows boarded up (one patched with tin), his big circular blades leaning on the walls, stumps with axes, log piles, and his blade on the octagon's emblem. Chip keeps the shop, standing on the workbench.
- Chip's Talk (no Boss Crate yet) closes his card and he says one of three lines in a bubble: "Chip keeps the shop! Sawyer's out back, sharpening.", "No crates yet. Chip is building one. It's a little crooked." and "Hard hats on in here. Chip's is too big."
- Challenging Sawyer plays his own intro in the room. You both step onto your marks. He runs his tape measure out from his mark to yours and says his line ("Measure twice, cut once." unless he just said it in the town, under the no-repeat rule). The tape snaps back, he revs his saw, and the table pops in where the tape lay while you both hop back. The wipe is a column of his big blades spinning across the screen ahead of sawdust, with his big-saw sound. He has no God King swing.

**Code**
- New: `shops/sawyer-art.ts` (Timber's pieces recolored, plus the boarded windows, the blade emblem and his blade), `shops/sawyer-intro-art.ts` (the tape, and the blades' front over Timber's sawdust tile), `shops/intros/sawyer.ts` (the intro as data, with his own `rev`).
- Each shared file gets one entry, right after Timber's: `SHOPS.sawyer` plus `"sawyer"` in `ShopDef.kid`, `ART.sawyer`, `BOSS_INTROS.sawyer`, the Woodshed's area in `e2e/areas.json`, and the town-square.md bullet. Chip's Talk uses the crate-less keeper's line from Chub & Chirp's room (#1476, merged into this branch; `__shopKeeperSay()`).
- Decision note: docs/decisions/2026-12-17-sawyer-room.md.

**Changed checks (old → new)**
- The four list checks below already have `hopper` from #1476; this PR adds `sawyer` beside it.
- shop-room.test.ts "only … homes have an inside": the list adds `sawyer`.
- boss-challenge.test.ts "every boss whose home has an inside has an intro": the list adds `sawyer`, and a new check covers `introOf("sawyer")`.
- intro-timeline.test.ts "every intro as data is found by its home's name": adds `sawyer`, checked against `SAWYER_INTRO`.
- shop-talk-front.test.ts "covers every shop": `ARTS` adds `sawyer`.
- None of these guards a rule in docs/rules/eric.md.
- New tests: `test/shop-sawyer.test.ts` (Chip's place and lift against the art, the walkable aisle and marks, the solid props, the intro's beats and cues) and `e2e/sawyer-home.spec.ts` (Go in, the banner, Chip's Talk line on phone and computer, the challenge to its wipe with its steps and sounds in order).

**Tests** (on the branch with #1476 merged in): the typecheck passes. 657 unit tests pass (the app's shop, intro and challenge tests plus the boss kit). sawyer-home.spec passes on phone and computer.
**Stills**: `claude/room-sawyer-stills`, `stills/` (both key-sizes sheets, light and dark, plus the intro GIF).
**Lane**: targeted (a room plus an intro as data). ShopRoom.tsx is a shared foundation, so CI runs the whole e2e suite.
