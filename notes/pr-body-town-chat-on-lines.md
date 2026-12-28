# Town chat e2e: the "chat off" test says what the chat asked when it fails

Main's run on 536bdc13: `e2e/town-chat.spec.ts`, "chat off …" (phone), found none of Ann's lines 12 s after Bo turned chat on. The retry
passed. The cause isn't found, so nothing in the game or the server changes.

**What changed:** Bo's page in that test records each question to `/api/live`, `/api/me` and `/api/town/chat`, its answer (or that it never
came), and the chat log as it changes. A failed run prints it beside the failed check. Nothing changes for players.

**What was tried**
- Chat turned off and on 186 times in the page, most under CPU load, with the held question, the save and the notice in random orders:
  every one got its lines, the slowest in 1.4 s.
- The test itself 19 times, 10 of them beside champion-shop as on CI: all passed.
- Failures made on purpose. Bo's first question after the tap left unanswered fails the test with the same page as main's. One dropped
  connection or one 500 recovers in 6 s and the test passes.
- 28,000 questions sent as Playwright switches its request holding off (the test's one route ends just then): all answered. This ran on a
  newer Chromium than CI's, so CI's isn't ruled out.

A hub restart wasn't tried. It would post "entered the town" again within seconds, and main's page had no such line.

**Checks changed or removed:** none. Added to the guard file: the recorder and an `afterEach` that speaks only when the test has already
failed.

**Tests:** the e2e typecheck passes (no other package changed; CI runs them all). The recorder was seen working in a failure made on purpose.

**Lane:** light (one test file and a note).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRtYXnFiJQnXHM3Cyim
