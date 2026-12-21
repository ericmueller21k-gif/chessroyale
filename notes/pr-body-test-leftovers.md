# Town tests hold idle towns by default; Tusks' cast cap checked through stopped casts

Two test leftovers. No game code changes and nothing players see.

**Idle towns** (the cause behind five slow CI failures, Dec 7-8): three or four towns drawing on one software GPU made each step take
seconds. Town-chat and town-ranked each held the idle ones with their own copy. Now `e2e/helpers.ts` does it for all:
- `anotherPlayer(browser)` opens another player; `enterTown(page, url)` opens a town with the others held while it loads, and another
  player's stays held after. `soloTown(page)` or `townLetGo(page)` lets go the town a test drives or reads.
- Used by town-chat, town-chat-history, town-afk and town-ranked (town-chat-box had an unused copy). Two town-afk tests let Bo's town go, as they read what
  his frames draw. `tower-party.spec.ts` stays as it is: its players stand in the tower's room, where the street doesn't draw.

**Alfil:** a new test: he casts Tusks, the crowd takes a marked pawn (`tusksCasts` 1), he casts again (2), and a third never comes though
it's due and has its pawns; with one cast fewer it would. The caps note says "grayed".

**Changed checks:** none changed or removed; one added (`alfil.test.ts`).

**Run locally:** the Tusks tests; town-afk whole, both projects; town-ranked's three-town test, both; town-chat's four tests with
another player. town-chat-history (a real 4-minute wait) is left to CI.

Lane: light (tests and docs). `helpers.ts` makes the PR run 149 specs. `docs/decisions/2026-12-21-idle-towns-held.md`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRtni4mNutA3j1iRyG5
