# The 50 v 50 tutorial starts from the normal position (from the director, Dec 26)

Eric, after playing the tutorials (Dec 26): "for the 50 verse 50, I'd rather it actually, instead of being a random opening, it should be the normal opening. Or like no opening. ... it's too much to be like, oh my gosh, like what's going on here? It's already like a random opening. So I think it should just be the normal opening, which I know changes the tutorial."

Only the tutorial changes. A real 50 v 50 already starts from the usual position unless players vote otherwise, and its vote stays as it is.

Read first: CLAUDE.md, `docs/rules/eric.md`, `docs/rules/writing.md`, `notes/briefs/rules-common.md`, `notes/briefs/tutorial-common.md` and `notes/tutorial/crowd.md` (these three on `claude/director-notes`), `docs/areas/tutorial.md`, `packages/app/src/tutorial/crowd/`, `packages/app/scripts/tutorial-crowd-game.ts`, `packages/app/test/tutorial-crowd.test.ts`, `e2e/tutorial-crowd.spec.ts`.

**What it should be**
- In the second vote **Normal** wins, and the player puts their pawn on Normal. Today's line "Next is how the game starts. Take the middle again." must point at the card that glows. The line after says in plain words that the game starts from the usual position. Don't teach the other two options beyond a few words, if any.
- The game is then played from move 1, with all the pieces at home and no opening moves playing by themselves. The simplest way: today's opening moves become the first moves of the scripted game (`OPENING` empty, those eight moves at the front of `PLAYED`), so the later positions, the cuts and the mate stay as they are. Rerun the script for `game.json`.
- The player's first pick is move 1, one a beginner expects (1. e4).
- "This move is harder to find. Try a power-up." isn't true on move 2 of a normal game. Pick the smallest honest fix: skip ahead to a middle-game move for the power-up (there's already a skip-ahead transition), or change the line. Say which and why.
- Check what each line claims against what's on the screen from move 1: the score (early moves lose little: does "The closer you are to the best move, the more you get" still show it?), the count, the place on the list, the clock.
- Everything the lines say has to be true of the real game. Same length or shorter than now.

**Only this:** `tutorial/crowd/`, its script, its tests, its words and the docs. Another helper is changing the kit at the same time (`Stage.tsx`, `Opening.tsx`, `runner.ts`, `Checklist.tsx`, the boss part): don't touch those files.

Branch `claude/tutorial-crowd-normal` from main. Targeted lane. Play it through at 440x786, 360x640 and 1886x959 and watch it as a new player would. Existing walk tests cover the sizes; change only what the new start makes wrong and list each changed check, old to new. Translations of tutorial words wait until Eric is happy with the English. If `docs/internal/handbook.md` or the area page says how the tutorial starts, keep it true. One decision note of 250 words or fewer, with his words.

Stills for Eric in a separate last commit on your own branch (deviceScaleFactor 2, light mode): the second vote with his line, and the first move, each on the phone (440x786) and as a whole computer page (1886x959). The PR's head is that commit's parent.

Report by message to the director: the head, a PR text of 40 lines or fewer, every line old to new, what you didn't check. About an hour and a half.
