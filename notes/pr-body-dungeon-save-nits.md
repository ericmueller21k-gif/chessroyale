# The dungeon's save, last nits: a fight's result survives a reload under the cover; a stalled checkpoint can't hold back leaving; the saved-elsewhere line stands

#1522's final delta review, nits 1, 2 and 4, then this PR's own review (`notes/delta-review-dungeon-save-nits.md`).
- **A fight's result survives a reload under the cover.** The host keeps it for the tab (`kept-result.ts`, sessionStorage) until the maze
  settles it. It's dropped once settled, for a taken copy, on leaving or entering, and as a fight starts. `santaFought` is kept with it.
- **A stalled checkpoint can't hold back leaving:** given up after `DUNGEON_TOKENS.saveSendMs` (10 s, new). Leaving has no limit.
- **The saved-elsewhere line stands for the visit.** Same slot, same text.

This round (the review's Should and nits 1 and 2):
- **An old visit's leave never replaces another device's newer run.** Each visit's sender knows the stamps its run grew from, and sends
  nothing once the device's record names any other. The review's sketch (one agreed copy) also silenced the current visit when its own
  earlier leave landed late, so the whole line of stamps is kept; two tests hold that. A late refusal no longer renames a later visit's run.
- **A result names who the fight was against** (`FightResult.minion`) and settles only that fight, either of a pair.
- **A leave sent because the page was only hidden has the 10 s limit too,** and counts as sent only once it landed. In Chromium the page
  gives up at the limit, and a `keepalive` request with a limit still finishes after its page navigates away or closes.

## Player-visible
- Back from a fight, a reload under the black cover no longer makes you play that fight again.
- "Your run was saved on another device. Leave and come back in to pick it up." stays after a tap. No new text, nothing moves.

## Checks changed (old → new); removed: none
- `dungeon-santa-fight.test.ts`, the result handed back: `setDungeonResult((old) => …n: (old?.n ?? 0) + 1…)` → `const next: FightResult =
  { …, n: ++dungeonN.current, minion: dungeonFoe.current, … }`, kept, then set; plus the foe set as a fight starts and `isWaiting` as it settles.
- `dungeon-last-stretch.test.ts`, `winning`: `… run.fight?.minion === maze.last.after` → the same `&& result.minion === maze.last.after`.
- Added: `dungeon-save.test.ts`, 7 (the stalled checkpoint; the Should; the current visit still saves, twice; the late refusal; the hidden
  leave; a result only for its own fight). `dungeon-save.spec.ts`: the reload test, its last part a win over Jingle never settling Tinsel.

Tests: typecheck; the dungeon's unit tests (225 pass); the reload test 5 times on phone and desktop, no retries. Lane: full (`full-e2e`).
Follow-ups (the review's nits 3 and 4, left):
- Santa's end card loses how he was fought when the page going away settles the result; keep `fought` under its own key.
- The standing line hides one-off reasons (Santa's refusal, the wall, out of tokens) for the rest of the visit; show the note first.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRuGPhciLr2sJrN3btB
