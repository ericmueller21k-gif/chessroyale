# Brief: the dungeon balance sim, fixed and re-run on today's maze (Dec 21)

Queue job 2 of Eric's Dec 21 queue ("have one opus run and consecutively build these things"). Opus, effort xhigh (balance numbers
decide whether the mode works). Runs alone.

## Background
- The sim (`npm run sim:dungeon`, packages/sim/src/dungeon/, packages/sim/scripts/dungeon-balance.ts, report reports/dungeon-balance.md)
  was built Dec 19 (brief notes/briefs/maze-balance.md on branch claude/director-notes: read it for the original targets and method).
- Since then the maze changed a lot (Dec 19 to 21): the minion pair, the puzzle wall dropped, the candy-cane trail, Santa's fight at the
  end, the Abominable Snowman's wall of ice (`=` tile, a side path, #1587), and more. **The sim now reports 0% reaching Santa on
  today's maze.** Find out why (a real map change it doesn't handle, a tile it doesn't know, a path it can't find, the pair, the goal
  moved) and fix the cause in the sim, through the game's own code as before (never a copy of the rules).
- Eric, Dec 20: the minion pair stays at Maia **900** each ("900 is good"). Use that. The director's estimate was that the pair at 900
  lowers a 1200 player's reach-Santa chance from about 87% to about 72%: measure it.

## The job
1. Fix the sim for today's maze (start from origin/main after #1587 merges; it adds the wall tile). Add a unit test that the sim walks
   today's real map from the start to Santa's tile (so a map change that breaks the sim fails a test, not a report).
2. Re-run: 1,000 runs per bot (careful, typical, careless) per rating (800, 1200, 1600) at today's settings (`DUNGEON_TOKENS` as on main;
   say whether `stuck`/`outOfTokens` are on). One run at one setting, plus the best line. No big sweeps unless the numbers miss the
   targets badly, and then one small sweep over the start tokens only.
3. Report: reach-Santa % by bot and rating with confidence intervals, the best line's cost, where tokens came from and went, fights lost
   (the pair as one fight, Holly, others), runs stuck. Targets (Dec 19): careful 1200 about 85 to 90%, typical 60 to 70%, careless 30 to
   40%. Say plainly what misses and what would fix it (numbers in settings, or a map edit for Eric). Don't change the numbers in this PR
   unless the fix is a plain number in `DUNGEON_TOKENS` that brings the typical 1200 player into range; say which.
4. The Snowman's side path: count it as a detour the bots may skip; it costs boss tokens, which the maze sim doesn't model (say so).

## Rules
Targeted lane (sim and report; no stored data or money). Decision note `docs/decisions/2026-12-21-maze-balance-rerun.md` (about five
lines, under 250 words), area page docs/areas/dungeon-tokens.md updated if what it says changed. Run `node scripts/impact.mjs` before and
`--diff` before pushing. Branch `claude/maze-balance-rerun`. Push at each real step; don't open a PR; report to the director
(session_01JuCWRsjucXVmvWfxQAC7Dn) with send_message: the cause of the 0%, the headline numbers, any recommendation, and a PR body file
path (what changed, checks changed old → new). Commit messages end only with the `Claude-Session:` line, no Co-Authored-By. Never
force-push. Never print env vars, list processes or read auth files. American English. Aim for about two hours.
