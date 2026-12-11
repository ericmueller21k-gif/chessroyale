# Keep the screen awake while queued or in a match

Eric, Dec 4: his iPhone dimmed during a 60 s Squads queue. The screen now stays awake while a queue or a match is on, and sleeps as
usual everywhere else.

## What changed
- `packages/app/src/wake-lock.ts` (new): a small controller over `navigator.wakeLock` plus a hook, `useWakeLock(on)`. It takes the lock
  when wanted and the page shows, takes it again on `visibilitychange` (the browser drops it when hidden), and releases it when not
  wanted. No Wake Lock API, or a refused request (low battery, a policy): nothing happens, with no error and no message.
- `App.tsx`: one check decides: a match (solo, online, boss raid, tower floor, 50 v 50, a lobby waiting to start), the busy line, a
  stepped-out 50 v 50 or Squads lobby, Squads (unless "Can't join"), a 1 v 1 search or game, or watching a game.
- **The call on result screens:** held until you leave the result. App.tsx knows every mode's game but not every mode's end (1 v 1 and
  watching end inside their own screens), and one rule is simpler. Decision note: `docs/decisions/2026-12-11-screen-wake-lock.md`.
- `e2e/areas.json`: `wake-lock.ts` joins "home and the front door" (it was unmapped, so it would have run every spec).
- `docs/areas/hub.md`: three lines on it, and a row in "Where the code is".

## Player-visible changes
The phone no longer dims or locks during a queue or a match. Nothing on screen changes; no new text, no setting.

## Changed checks (old → new)
- None changed or removed. Added: `packages/app/test/wake-lock.test.ts` (6 tests: take, release, re-take on show, hidden page, a lock
  arriving late, refused or throwing requests, no API) and one test in `e2e/matchmaking.spec.ts` ("the screen stays awake in a queue and
  in a match…": a stub `navigator.wakeLock` via `addInitScript`; home 0 held, queue 1, home 0, a match 1, home 0).

## Tests
Locally: the new unit file (6 passed), `npm run typecheck`, the new e2e test (phone, passed in 6 s). CI runs the rest.

Lane: targeted.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRuCSpma8xjyuJqERRp
