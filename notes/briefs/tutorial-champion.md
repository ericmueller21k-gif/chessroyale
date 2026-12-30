# The boss tutorial: pick a champion on the board, and see its save (Eric, Dec 30)

Read `notes/briefs/rules-common.md` (this branch), `CLAUDE.md`, `docs/areas/tutorial.md`, `docs/areas/god-king.md`, `docs/rules/writing.md`, `notes/briefs/tutorial-common.md`, `notes/briefs/tutorial-boss.md`. Branch: your outcome
branch, from main (bebc4b192 or newer). Another helper has the kit, home and the skip question (`tutorial-start.md`): change the kit only if you must, and tell the director what.

Eric's idea, in his words: "It would be cool to have a chessboard there with all the champions standing in an array." "Right when the game starts with Hollow and it loads up … it says something like, you know, we could use a little
help for this game, and then it can drop all of the champions down. It should load it first so it's not laggy … onto the chessboard before the actual chess pieces appear." "It can dim the others and shine a light down on one … this
turtle looks like a powerful ally, let's pick him." "We can just make the tutorial the turtle for everyone." "Have you make a bad move on purpose so you can see a save?" "Champions are just there to give you a little boost when you
need it, but they can't be relied on." (Never the word "cosmetic".)

**The scene** (in `packages/app/src/tutorial/boss/`, after Hollow's and his song's lines, before the bar):
1. The board is empty. The narrator: we could use some help with this one.
2. The champions for sale (`READY_CHAMPIONS`, 12) drop onto it in rows, 4 by 3 or whatever fits every size, each with a soft landing. Never the Snowman or anything a player hasn't met: nothing is given away.
3. The others dim, the light goes to the Turtle: he looks like a strong ally. Tap to pick him (the kit's `only` and glow).
4. He goes to the champion's place beside your pawn, the others leave, the pieces appear, and the battle goes on. He is your champion for this part alone, for everyone and on every replay: his figure, lines, sounds and effects; your own
   champion is untouched, on the device and the server.
5. A true line that he's with you for this battle, and that you can win champions and switch between them in your inventory (it replaces today's `swap`). One line: a champion gives you a little help when you need it, but winning is up to you.

**The save, shown:** today it's only a sentence (`tutorial.boss.save`). Instead, once, the player is asked to play a bad move on purpose, and the Turtle steps in and takes it back by the game's real rule (`champion-save`: read when it may
fire; the script must be a position where it really would). Then the player's right move goes on to the end. "Play move" still gives the checkmate, or say why it can't. The part shouldn't get longer by more than about 40 s: cut lines that
the new scenes make needless, and list what you cut.

**No lag:** everything is loaded and decoded during the town walk or the black, before the first one falls. Simple beats flashy: one still picture each, moved with transforms, no 12 live animations. Measure frames on a phone size with the
CPU slowed 4x (`@perf` style, once). A return, a skip-ahead, `&at=` and Save & exit must all work through the new steps. Reduced motion: they fade in.

**First, pictures for Eric:** as soon as the scene draws, stills at 390x844 and the whole page at 1366x768 of: the champions landed, the Turtle lit, him beside your pawn with the board set, the save. Push them to `stills/tutorial-champion`
and message the director. Then go on without waiting.

`TUTORIAL.live` stays false. Lane: targeted. Tests: the boss part's own, `e2e/tutorial-box.spec.ts` and `tutorial-still-boss.spec.ts` (the boss part), every key size. Update the area page, a note of at most 250 words.
Deliver: the sha, `notes/pr-body-tutorial-champion.md` (at most 40 lines, on this branch), the stills again if they changed. Don't open a PR.
