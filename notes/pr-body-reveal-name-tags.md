# The reveal's and the 50 v 50's names never lie on each other

The follow-up to #1700 (stacked on `claude/layout-fixes-11`; merge that first). The same fault was on two more boards, and both cases
happen in real matches: the moves aren't merged before they're drawn.

**What players see**
- **The reveal (the final, Pairs, Classic):** two moves to one square, or long names side by side, no longer cover each other. Names are
  whole up to 16 letters at 11 px (they were cut at 10 letters, at 10 px) and stay inside the board. No tag moves while the reel steps.
- "You" is now the name lit as yours. Before, it was the first name in the tag, even a teammate's.
- **50 v 50 and raids:** different moves to one square share one name and one "+N" (the voters of all of them). They used to be drawn
  on top of each other. The vote box still counts each move. Once the winner lands, its square shows only that move's voters.
- There is no new text.

**How:** the final's placement code moved to `components/NameTags.tsx`, and the final and the reveal share it. It measures only when
names, squares or the board's size change. `CrowdGhosts` groups its tags by square.

**Checks**
- New in `squads-play.spec.ts`: "the reveal's names (Dec 23)…", five groups of picks at every size, then a tie's reel read every frame.
- New in `crowd.spec.ts`: "the 50 v 50's ghosts (Dec 23)…", every key size. Both new checks fail on the code before this change.
- Changed, in `squads-play.spec.ts`, "the final (a test lobby)…": Lock in's place was read right after the window went back to
  390 px → it waits for the 390 px page first, then compares the same way. Once, on a busy machine, it read the sideways
  tablet's page (1745 px, not 700). It guards no rule in `eric.md`.
- Changed, same file, #1700's own check: it finds the tags by `.name-tags` (was `.sq-pick-tags`). Same comparisons.
- Run locally and passing: the final's and the reveal's e2e, the new 50 v 50 check, 55 unit tests, the typecheck.

**Left as is:** the reveal's caption above the board still cuts names at 10 letters.

Stills (before and after): `stills/reveal-name-tags` at `d611ea233`. The reveal's pairs are seen from opposite sides of the board,
because the squad's color is drawn at random.

Lane: targeted.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRsBTUxJ7Smdi7VUfAx
