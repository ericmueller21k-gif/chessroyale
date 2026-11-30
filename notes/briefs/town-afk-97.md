# town-afk.spec.ts:97 at its cause (the Nov 30 bloat sweep, H3). Opus, high. Targeted lane. About 45 minutes.

high: the town's picture service; a slip leaks GPU memory or frees a picture still drawn.

Read `notes/briefs/rules-common.md`, `notes/pipeline-audit-2026-11-30.md` (N3) on `claude/director-notes`, `docs/areas/town-square.md` (the
picture service) and #1059 (its earlier fix). `town-afk.spec.ts:97` [phone] "the pictures made for her are let go as she leaves" failed
(Expected 0, Received 1) twice on main, the second time after #1059, whose fix waits a beat longer: a symptom fix. Find why one picture
is still held when she has left (a release racing a draw, a reference kept by a frame in flight, a cache entry), fix the cause in the
app, and make the test check the real condition (no fixed wait). Proven by: typecheck; the app unit tests you touch; the spec 20 times
running locally, phone; the town specs `node e2e/ci-select.mjs files <paths>` names. Branch `claude/town-afk-release` from origin/main; a
decision note of about five lines; PR body in `.pr-body.md` (at most 40 lines). Push `.done`, check `git ls-remote`, stop. No PRs, no
comments. Commits end ONLY with `Claude-Session:` and your link.
