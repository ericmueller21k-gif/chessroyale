# The dungeon's save, last nits: a fight's result survives a reload under the cover; a stalled checkpoint can't hold back leaving; the saved-elsewhere line stands

#1522's final delta review, nits 1, 2 and 4, then this PR's own review (`notes/delta-review-dungeon-save-nits.md`).
- **A fight's result survives a reload under the cover.** The host keeps it for the tab (`kept-result.ts`, sessionStorage) until the maze
  settles it. It's dropped once settled, for a taken copy, on leaving or entering, and as a fight starts. `santaFought` is kept with it.
- **A stalled checkpoint can't hold back leaving:** given up after `DUNGEON_TOKENS.saveSendMs` (10 s, new). Leaving has no limit.
- **The saved-elsewhere line stands for the visit.** Same slot, same text.

Round 1 (the first review's Should and nits 1 and 2):
- **An old visit's leave never replaces another device's newer run.** Each visit's sender knows the stamps its run grew from, and once
  you've left, sends nothing if the device's record names any other.
- **A result names who the fight was against** (`FightResult.minion`) and settles only that fight, either of a pair.
- **A leave sent because the page was only hidden has the 10 s limit too,** and counts as sent only once it landed.

Round 2 (`notes/delta2-review-dungeon-save-nits.md`, the Should and nit 1; nit 2 left):
- **The visit you're in always saves.** Round 1's guard also stopped it, silently, once another tab or an older visit's late leave had saved.
- **An answer older than this device's own save never puts an older run back** (the two answers crossed): the run and its record stay.

## Player-visible
- Back from a fight, a reload under the black cover no longer makes you play that fight again.
- "Your run was saved on another device. Leave and come back in to pick it up." stays after a tap. No new text, nothing moves.

## Checks changed (old → new); removed: none
- `dungeon-santa-fight.test.ts`, the result handed back: `setDungeonResult((old) => …n: (old?.n ?? 0) + 1…)` → `const next: FightResult =
  { …, n: ++dungeonN.current, minion: dungeonFoe.current, … }`, kept, then set; plus the foe set as a fight starts and `isWaiting` as it settles.
- `dungeon-last-stretch.test.ts`, `winning`: `… run.fight?.minion === maze.last.after` → the same `&& result.minion === maze.last.after`.
- Added: `dungeon-save.test.ts`, 7; `dungeon-save.spec.ts`, the reload test.
- Round 2, no check changed; added to `dungeon-save.test.ts`: two tabs; back in once offline; the crossed answer (an older copy, nothing,
  and in `weigh`); 600 random orders over a bad network. All fail on 50a934b0. Run locally on 18,000 orders with the phone alone (none of
  its play lost) and 18,000 with another device (none of that device's lost).

Tests: typecheck; the dungeon's unit tests (245 pass). Lane: full (`full-e2e`).
Follow-ups (left):
- Not new, as on main: two tabs, one picks up another device's run, you play on in the other: its older run replaces that copy.
- Santa's end card loses how he was fought when the page going away settles the result; keep `fought` under its own key.
- The standing line hides one-off reasons (Santa's refusal, the wall, out of tokens) for the rest of the visit; show the note first.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRseHmw2HD3NU4uqzFm
