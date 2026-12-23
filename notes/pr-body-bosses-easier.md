# Easier bosses, an easier tower start and an easier dungeon

Eric, Dec 23: "very easy for like bosses is like 600 or whatever. Like it's got to be like stupid easy." Floor 1 is "supposed to be like a free as hell match", and on the dungeon, "Just dial the numbers down."

**What players see**
- **Very easy** plays at 600 (was 700) with a looser draw, and never gives its queen or rook away. A win stored at 700 keeps its mark.
- **Nobody's pick yet:** Very easy, not Medium, in Boss Battle, the town's challenges and a new party. A pick already made stays.
- **Battle Tower:** floor 1 at 600 (was 700), floor 5 at 640 (780), floor 10 at 730 (930). A lone boss's +100 starts at floor 11. From floor 20 on as before.
- **Dungeon:** Jingle and Tinsel 600, Sprout, Cocoa and Nutmeg 750, Holly 1000, Santa 1600. The Snowman stays 1800. A saved run plays on with the new numbers.

**Wins, before → after** (`reports/easy-bosses.md`): floor 1, 600 player 50/60 → 51/60 (85%), 800 player 56/60 → 57/60 (95%): on the aim, but within chance of before. Very easy, three bosses: 600 player 21/60 → 47/60, 800 player 42/60 → 59/60. Floor 5: 7/20 → 14/20 and 11/20 → 18/20. Floor 2 at 600: 17/20 → 13/20, within chance.
Dungeon fights alone, reaching Santa: 800 player 1% → 14%, 1200 player 70% → 93%. The 1200 careful and typical bots reach him 94% and 87% of the time, above that report's targets.

**Fixed after the first CI run (4 flaky tests over two runs, each cause found; each passed 20 of 20 here):** **a boss's words are never hidden while he leaps.** A real bug, on `main` too: Sawyer's "Measure once, cut twice!" went after 1 of its 4.2 seconds when his leap home left no room by his head. It now stands at his own spot. **The admins' debug line** left out the number when Very easy's loose draw picked a move past Maia's eight listed ones. The draw was right; Maia now says the move's place ("Maia's #13"). **The Ninja's preview:** the test looked for cuts that show for a few frames. It now watches from before the tap.

**Not fixed:** a device where Maia fails or isn't loaded in 20 s gets Stockfish, which won all 40 floor 1 games against the 600 and 800 players. That gets its own PR next (claude/easy-stand-in).

**Lane:** light plus the sim. CI runs every spec (`packages/core/src/settings.ts`).
**Run here:** the full typecheck; the three flaky tests 20 times each; before those fixes, 38 unit test files (1,099 tests), not the whole suite; `e2e/boss-select.spec.ts` on phone and desktop (33 passed, 11 skipped) on this machine's Chromium. Boss Battle at every key size.

**Changed checks, old → new** (`docs/rules/eric.md` names none of these files; none removed)
- core `boss.test.ts`: Very easy −500 → −800. core `tower.test.ts`: floors 1, 5, 6, 10, 11 from 700, 780, 610, 730, 770 to 600, 640, 600, 630, 680; the steps; the lone bonus from 11; "one boss stronger than two" from floor 2.
- chess `several-bosses.test.ts`: floor 1 700 → 600, floor 10 730 → 630. `maia-bosses.test.ts`: new Very easy test.
- app `boss-difficulty.test.ts`: default normal → very-easy, 0 → −800, 700 → 600. `tower.test.ts`: 700/600/780/730 → 600/600/640/630. `dungeon-santa-arrival.test.ts`: 1800 → 1600. `dungeon-tokens.test.ts`: the pair 900 → 750.
- server `boss-party.test.ts`: default normal → very-easy (2 places). `boss-marks.test.ts`: new test, wins at 700 and 600 both mark Very easy.
- `e2e/boss-speech.spec.ts`: 2 new tests (Sawyer's split fails without the fix; Big Boy's bounce guards). While a boss is out on the board his words may be over its squares; before, that counted as hidden. `champion-tab.spec.ts`: "cuts attached now" → "cuts seen since before the tap". Unit: a new test each in `boss-brain.test.ts` and `maia-worker/test/uci.test.ts`. `tiger.spec.ts`: three balloon tests made one move and expected the balloon to go; now they play on while his check holds it back (his rules), and fail if it waits for anything else.
- `e2e/boss-select.spec.ts`: default Medium → Very easy (5 places), the ribbon and arrow tests start there, a new Ginger at 600 case.

🤖 Generated with [Claude Code](https://claude.com/claude-code)
https://claude.ai/code/session_01JuCWRuHmJdwVRQ2Mk8r19W
