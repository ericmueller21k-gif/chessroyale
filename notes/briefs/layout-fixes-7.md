# Brief: layout fixes 7, small battle ones (Dec 22)

Branch `claude/layout-fixes-7`, from main adafac768 or later (#1668, the battle's layout fixes, is in it: read `components/DockWords.tsx` and its decision note first). The findings and pictures are in
`git show origin/claude/layout-audit:layout/AUDIT.md`; its causes are readings of the code, not proven. See each one yourself on main, at every key size and 1536 x 730, then fix its cause.

1. **64, two boards at 900 x 700:** "She strikes! Clock st…". `screens/Play.tsx`: "Clock stopped." isn't marked to go when there's no room; Boingo's line just below it is (`<Extra>`). Look over the
   dock's other lines in Play, Crowd, Boss and Recluse2 for any more that miss their mark.
2. **28, names in the boss's bar on phones:** "Boingo the Clo…" at 360 px, and six names at 320 px. Smaller letters for the name (never under 11 px, or 8 px in the pixel font), before anything is cut.
   One way of fitting for every boss, by measuring, never a list of names.
3. **27, Grex's rockets** in a raid between 900 and 1180 px: say first whether #1668 settled it; fix what's left.
4. **63, the words when you leave Santa's fight in the Holiday Dungeon.** `match-exit.ts`, `exitNote`, says "You'll go home, and your seat is freed."; you land in the maze and Santa has won. Resign says "It
   goes on without you" though you're alone, and the end page says "Out in 1st place of 1. The match goes on without you." Words to use: leaving, "You'll go back to the maze, and Santa wins this
   fight."; resigning alone, "You'll leave this match and it counts as a loss."; the end page alone: no place and no "goes on without you", the words a boss battle you lost alone already uses. First check in the server what
   leaving really costs there (his fight, the run, a try), and tell me if those words aren't the whole truth. docs/rules/writing.md for any word a player reads.

**Not yours, open in other branches:** GameInProgress, App.tsx, dungeon-tokens/ (claude/dungeon-in-the-frame); town/, world/ (claude/pawn-true-size); Recluse.tsx, recluse-talk, GodKing.tsx, champion-tab/
(claude/champion-words-preview); the three columns from 1100 px (claude/wide-columns). If a fix leads there, stop and tell me.

One check for each in an existing spec or unit test, seen failing on main first. Light lane: no sims, typecheck, the changed tests. PR body (at most 40 lines) to `notes/pr-body-layout-fixes-7.md`, a
before/after sheet to `notes/sheets/layout-fixes-7.png`. One push when all are done, then the full sha to me and to the layout watch (session_01JuCWRu7VBPuoGq9pCztUtj).
