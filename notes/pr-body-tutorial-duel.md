# The 1 v 1 tutorial: a scripted match, the impossible move and fair play

Part 2 of the tutorials, behind the admins' switch (`TUTORIAL.live` is false): `/?tutorial=duel`, and `&at=<step>` starts at a step. Script: `notes/tutorial/duel.md`. It includes the kit (`claude/tutorial-kit` at 651b2f590), in main since Dec 23.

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

**Checks:** all added, none changed or removed. `packages/app/test/tutorial-duel.test.ts` (6): the match by the rules, the impossible move refused by them, every line and every lit name exists. `e2e/tutorial-duel.spec.ts` (2, phone and desktop): played start to end, and skipped from inside a pop-up. No check that guards a rule in `docs/rules/eric.md` is touched.

**Tested here:** typecheck, all of the app's unit tests (4,609), the new spec on phone and desktop, and the kit's check that the narrator never covers what's lit in this part (`e2e/tutorial-box.spec.ts`). Played through at all eight key sizes and 1536 x 730, in light and in dark. The rest of the kit's specs weren't run here. CI runs once the PR is open. Targeted lane for this part: `account.ts` and the server's files come from the kit and `main`.

**Stills:** `stills/tutorial-duel`: ten moments on a phone and at 1536 x 730 (20 pictures), key-size sheets of the clock and the points, and a phone video of the whole part (2.5 minutes, no sound), recorded before the board got lighter.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRsL2gXAHrjzLqpVcvi
