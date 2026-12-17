## What changed

`__townSeat`, the town's test hook that seats bots at a park table (`packages/app/src/town/Town.tsx`, `hookSeat`), skipped a stool whenever any bot stood on it at that moment, even one only walking over it on its way somewhere else. That bot walked on, the stool stayed empty, and the table waited forever (`waiting:1`). The stool check now uses keepApart's existing rule, `taken(town, c, r, null)`: a square belongs to whoever will end their walk on it. A bot passing over no longer counts, and a bot already headed to that stool is left to sit there.

## Why

`e2e/town-street-render.spec.ts:515` (desktop) flaked on #1451 and #1453 (":633, Expected "playing", Received "waiting:1""). It's a race on main too, not the CSP: a headless sim of the real town world failed 22 of 6,000 runs (0.4%), every one a skipped stool under a passing bot; with the fix, 0 of 25,000. The retry's trace had no CSP refusals.

## Player-visible

None (a test hook only).

## Tests

- `npx playwright test e2e/town-street-render.spec.ts:515 --project desktop --repeat-each 5 --retries 0`: 5 passed.
- Typecheck passes.
- Checks changed: none.

Lane: targeted.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRsjucXVmvWfxQAC7Dn
