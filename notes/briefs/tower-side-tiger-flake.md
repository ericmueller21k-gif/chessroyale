# PR #1329: Babur's flight start at 1024 x 768 is flaky (Opus, effort medium)

Effort medium: one flaky check with a narrow cause to find, and its fix.

PR #1329 (`claude/tower-side-panel`, head 68d0e9c1) moved Boss alone from 900 px with a mouse to the boss's own column, and changed
`e2e/tiger.spec.ts` "Babur's pump on a computer ..." at 1024 x 768 from `tall` to `side`. Its PR run (47990997447) was green but
**flaky** on that test, desktop project, at 1024 x 768: "it starts at the pump's release knot (719 px of flight) · Expected: < 4 ·
Received: 4.58" (tiger.spec.ts:662). It passed on the retry. The same check at 1280, 1440 and 1920 ("side") isn't flaky.

Find the cause. Candidates: the pump's box read at the flight's first sampled frame (`fly[0].pump`) and the flight's declared start
read at mount differ because something moves between them at 1024 (the column or board settling, the boss at 2x bobbing, a resize).
If something on screen shifts, that's the bug (Eric's rule: nothing shifts): fix it in the app. If it's only the check reading two
moments, read both at the same moment. Don't widen the tolerance just to pass. Repeat the test at 1024 x 768 at least 20 times
(`--repeat-each 20 --project desktop --trace off`, under the shared e2e lock) before and after; report both counts.

Work on `claude/tower-side-panel`. Push, write a 5-line note of the cause and fix in `notes/pr-body-addendum.md`, push and stop.
Commits end with only `Claude-Session: <your session URL>`. American English.
