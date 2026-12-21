# The dungeon's save, last nits: a fight's result survives a reload under the cover; a stalled checkpoint can't hold back leaving; the saved-elsewhere line stands

#1522's final delta review, nits 1, 2 and 4 (`notes/delta2-review-dungeon-save.md`). Branch `claude/dungeon-save-nits`.
- **A fight's result survives a reload under the cover (nit 1).** The host keeps the result for the tab in sessionStorage
  (`dungeon-tokens/kept-result.ts`, a small module of its own so the maze's code stays out of the first bundle) from `backToDungeon` until
  the maze settles it, and reads it as the page loads on the maze again. It's dropped as the maze settles it (or drops it for a taken
  copy), on leaving, on entering from the town, and as a fight starts, so it settles only the fight it's for, once. How the fight was
  fought (`santaFought`) is kept with it, so Santa's end card still says the right thing about his crate after a reload.
- **A stalled checkpoint can't hold back leaving (nit 2).** A checkpoint's request gets `AbortSignal.timeout(DUNGEON_TOKENS.saveSendMs)`
  (10 s, a new setting), as hidden-net.ts does. Leaving goes after it, with `keepalive` and no limit.
- **The saved-elsewhere line stands for the visit (nit 4):** a flag the line reads first. Same slot, same text.

Found on the way: a reload cancels the maze's pending GET, and the page going away often settles the result itself (still once: it drops
the kept result). So the e2e test holds the ask with a stub of the page's own fetch, and that page runs nothing, as a killed app.

## Player-visible
- Back from a fight, a reload under the black cover no longer makes you play that fight again.
- "Your run was saved on another device. Leave and come back in to pick it up." stays in the line after a tap. No new text and nothing
  moves (the existing check of the line's y and height holds), so no key-sizes sheet.

## Checks
Changed: `dungeon-santa-fight.test.ts:180`, a wiring check on the result handed back: old `setDungeonResult((old) => ({ won: r.won &&
!r.none, n: (old?.n ?? 0) + 1, …none…` → new `const next: FightResult = { won: r.won && !r.none, n: ++dungeonN.current, …none…`, then
`keepFightResult({ result: next, … })` and `setDungeonResult(next)`. Same intent (no result is never a loss). Removed: none. Added:
- `dungeon-save.test.ts`: a checkpoint whose answer never comes is given up after `saveSendMs`, and leaving goes after it (fails on main:
  no time limit, and leaving never goes). The `cloud()` harness gains `stall`.
- `dungeon-save.spec.ts`: a page loaded again while the result waits under the cover still settles it, once, and a fight starting drops a
  kept result (fails on main: the fight is played again). The late-answer test taps a token and the line still says it (fails on main).

Tests: typecheck; `dungeon-save.test.ts` and `dungeon-tokens.test.ts` (70 pass); the two touched e2e tests, phone and desktop; `impact.mjs
--diff`. Decision: `docs/decisions/2026-12-21-dungeon-save-last-nits.md`. Lane: full (`full-e2e`), a player's run and fight results.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRrTdoBKi8wt4EMmhTb
