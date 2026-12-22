The back gesture now closes the question or window on top in Chess Town and the dungeon, and nothing under it. Follow-up to #1676.

**What changes for players**
- Back over a question is its Cancel: "Cancel your game request?", the tower's "End your run?", the board keeper's "Buy?", the maze's "Start over?" and the others like them. Before, "Leave Chess Town?" (or "Leave the dungeon?") came up as well.
- Back closes Town settings, the town's large map, the maze's big map, a room's note and the board keeper's preview.
- Back over "Leave Chess Town?" or "Leave the dungeon?" is Stay. In the town, a second back used to leave the site, which broke Eric's rule ("back never leaves the site unasked").
- No text or layout changed, so there is no sheet.

**How:** each of these draws `<OnTop close={…}/>` (new, in `back-steps.ts`), and App.tsx's popstate closes the topmost one. It has no history step of its own, so a question that goes away by itself leaves nothing behind. The town's own step goes back at once, before anything is asked. #1676's special case for the forfeit question is gone, since this rule covers it. The decision note says which rule a new window uses, `OnTop` or `BackStep`.

**Checks**
- New tests: `town-leave.spec.ts` ("the back gesture closes what's on top…"), `battle-tower.spec.ts` ("…two things on top…") and `dungeon-tokens.spec.ts` ("…over "Start over?" or the big map…").
- Lines added to two existing tests: the Hidden Boss's room (`hidden-boss-room.spec.ts`) and the board keeper (`board-colors.spec.ts`).
- All five fail on main (99c0b8f53) and pass here, on phone. The three that also run on a computer (town, board keeper, Hidden Boss) pass there too.
- No existing check was changed or removed. `docs/rules/eric.md`: the new town test is named in the Guard line of "Leaving Chess Town asks first".
- Tried by hand with a throwaway test: the Hidden Boss's game found while his question is up. The question goes, and the next back asks to leave.
- The app's unit tests: 4,695 passed, 4 skipped (run before the last test and docs edits). The typecheck passes.

**Not changed:** a guest's "Make an account to keep exploring" has no Cancel, so back asks over it as before. Cards such as the clerk's or a boss's don't take the gesture either.

**For the merge:** `claude/wide-columns` and `claude/two-boards-xp` also change App.tsx.

Targeted lane.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRtmKipDSxFF4VjkA34
