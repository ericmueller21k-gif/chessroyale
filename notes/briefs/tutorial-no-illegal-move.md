# Brief: the 1 v 1 tutorial, the fake rook move out (Eric, Jan 1)

Read `notes/briefs/rules-common.md`, `notes/briefs/tutorial-common.md`, and on main `docs/areas/tutorial.md`, `docs/rules/writing.md`. Your branch: `claude/tutorial-strong-moves`, from the newest `origin/main`.

**Eric's words:** "I want to pull out the part where the rook makes like a fake move in the 1v1 tutorial. ... nobody plays any version of chess thinking somebody's gonna play like an illegal move. ... What we want to swap that with is something like ... those moves look quite strong for a bronze player or something, and then like why don't you go ahead and hit the report button, could be part of it, but also ... that's where it can segue into ... let's take a deeper look at, like, this player, and then it can do the whole breakdown."

**The new order** (`packages/app/src/tutorial/duel/`: steps.ts, demo.ts, View.tsx, words/en.json). Reuse the steps that exist; the words below are mine, tighten them by the writing rules if one reads badly. One sentence a box.

1. Your queen comes out (`qf3`), and {them} answers with a real move by the rules: the engine's first choice, Qf6 (`LINES[0]`).
2. Board lit: "Wait a second." / "Those are strong moves for a {tier} player."
3. "If a player ever seems too good, you can report them. Tap their name." (only: `duel-their-name`; opens the report sheet, as the `report` step does today)
4. `sheet`, `reads`: as today.
5. "Now let's take a deeper look at {them}." / "HunChess AntiCheat does this by itself. We built the whole system ourselves."
6. On the board before their move, the three choices drawn: "These are an engine's three best moves here, and {them} played the first one."
7. `third`: "Some cheaters play the second or third one to look human. Our system looks for that too." (they play the third, as today)
8. `away`, `scored`, `wrong`, `judged`, `example`, `lit`, `one`, `ten`, `acts`, `sooner`: as today, in today's order.
9. `protect` and on: as today, but `take` becomes: "That was only an example. Back in our game, {them} pushes a pawn instead. Take it with your bishop." (Split it in two boxes if it reads better.)

**The rank:** you borrow Gold III today. Eric wants the lowest-sounding rank there ("bronze"); ours is Wood, so borrow Wood III for both players (theirs a little higher), and check every place that shows it: the versus page, the plates, the Ranks list, the end page's points and bars. If Wood breaks something on the end page, say so and keep Gold.

**Cut completely, with its code, styles and tests:** the impossible move (`stop`, `saw`, `rooks`, `undo`, `staged`, `servers`, `MOVES.cheat`, `CHEAT_PATH`, `forced`, the `cheat` moment, `.tut-duel-path`). Grep the other tutorials and docs for a mention.

**Rules that apply:** nothing a player reads says how long a cheater goes unnoticed, how many games a check lasts, or that new accounts are checked more; never "banned automatically"; no advice that a strong opponent is a cheater, only that they can report and we look. Tutorials stay hidden from players (`TUTORIAL.live`).

**The climb** (`claude/tutorial-climb`, held) changes the same files: try `git merge-tree` against it at the end and tell me what clashes. Don't merge it.

**Proof:** the tutorial's unit tests and its e2e spec changed to the new order (list old → new), typecheck, `npx vitest run packages/app/test`, the spec on phone and desktop. Look at every changed step at all 8 key sizes, and send me: one strip on a phone and one on a computer showing steps 1 to 7 and 9 (push the stills to your own branch `stills/` in a last commit but one, removed in the last), a decision note of about five lines, and the PR body. Lane: targeted. Don't open the PR.
