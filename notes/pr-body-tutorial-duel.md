# The 1 v 1 tutorial: a scripted match, the impossible move and fair play

Part 2 of the tutorials, behind the admins' switch (`TUTORIAL.live` is false): `/?tutorial=duel`, and `&at=<step>` starts at a step. Script: `notes/tutorial/duel.md`. It includes the kit (`claude/tutorial-kit`).

**What a player sees (admins only for now)**
- The real 1 v 1 screens over a scripted match: the versus moment, the vote, the countdown, the board, the end page. One thing is lit at a time, and only what glows answers a tap.
- They play 1. e4 e5 2. Bc4 Nc6 3. Qf3 Bc5 4. Qxf7#. On move 3 the opponent's rook slides through three pieces and takes the queen. The narrator stops the game, the player sends the rook back, and he explains that our servers check every online move.
- Fair play in the Handbook's own terms: what cheating is, reports, a person's review, appeals and Rank Protection. No numbers and nothing on how checks work.
- The end: points won and lost, placement games, and leaving early.
- The opponent (Knightowl) and the borrowed Gold III rank are made up, and he says so.

**How it works:** the match is played by the game's own rules on this device. It sends, pays and keeps nothing. Its clock stands still at every step.

**Real screens changed:** only `data-tut` names, an optional `over` layer on the 1 v 1's board, and an optional `demo` on the report sheet, whose reasons then send nothing. Players see no difference.

**Left out**
- Translations: on hold until the English is settled, so every language shows English.
- For the kit: at 1920 x 1080 the light and the glow are smaller than what they light in the side column (Decline, "Victory!", the points), because that column is zoomed. In a 900 x 700 window the narrator's box covers a corner of the board, your strip, the report sheet and the ranks list (by 7 px on the first two). "Skip tutorial" covers the mode's name on a phone, and part of "Victory!" at 360 px. The light cuts close to bare text such as "RP EARNED".

**Checks:** all added, none changed or removed. `packages/app/test/tutorial-duel.test.ts` (6): the match by the rules, the impossible move refused by them, every line and every lit name exists. `e2e/tutorial-duel.spec.ts` (2, phone and desktop): played start to end, and skipped from inside a pop-up. No check that guards a rule in `docs/rules/eric.md` is touched.

**Tested here:** typecheck, all of the app's unit tests (4,738), the new spec on phone and desktop. Played through on the kit's second version at all eight key sizes and 1536 x 730, each in light or dark, and once with reduced motion. CI runs once the PR is open. Targeted lane.

**Stills:** `stills/tutorial-duel`, nine moments, phone and 1536 x 730.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRsL2gXAHrjzLqpVcvi
