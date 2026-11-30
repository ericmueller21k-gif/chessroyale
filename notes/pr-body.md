## The Stranger's farewell: never beside another floor's bosses

Eric, Nov 30 (floor 11): the Stranger stood in the floor room between the gingerbread man and the giraffe, though he wasn't in the battle.

**The cause.** His farewell played on floor 11 (pending: Eric's unlock most likely came before the farewell shipped, Nov 29). At its end, `floorShown` stopped its page watch, and that stop also set his clock back to its start (right for a hidden page, wrong for an ending). So the scene drew him on the boss's mark again, through the notice and the whole walk-in. The spec missed it because its recorder kept only frames where his clock ran.

**Why it could still be pending in normal play:** going up the elevator (or down to the lobby) while he talked after his battle cut it off, so it played in the next floor room.

**The fix** (`Town.tsx`, `tower-floor-scene.ts`, `tower-floor.ts`):
- When the farewell plays to its end, he's removed from the room (`delete s.farewell`). The server is told and his notice shows once, as before.
- The scene never draws him once a floor's walk-in has started (`s.times` set).
- While he talks, the floor room's ways out (the elevator's Up, Down to the lobby) stay on screen but greyed, with "The Stranger has something to say first." under them. A party's START isn't held.

**Player-visible:** he no longer stays behind after his farewell. While he talks, the elevator card's Up is greyed with the note above.

**Lane:** targeted. Specs: `e2e/stranger.spec.ts` (his farewell test, phone: passes; it fails with the fix's `delete` removed). Typecheck and `tower-floor.test.ts` pass.

**Changed checks (old → new), all additions in `stranger.spec.ts` "his locked card …":**
- (none) → in floor 10's room during his farewell, the elevator's "Up to floor 11" is disabled with the note.
- (none) → every frame from his notice through floor 11's walk-in: he is never drawn (`farewell.a > 0` count is 0).
No checks removed. No guard test edited.

Docs: `docs/areas/battle-tower.md`, `docs/decisions/2026-11-30-stranger-farewell-floor.md`, lessons (`docs/history/lessons.md`, `.claude/LESSONS.md`).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRtFny5CF2qe6dLdYxR
