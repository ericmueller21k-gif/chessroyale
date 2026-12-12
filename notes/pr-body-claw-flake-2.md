# claw.spec: tap STOP within the claw's roam on a busy runner

**Cause (main 9f164192, run 48941750694, phone, first try):** after the coin went in, the test read `/api/locker` during the roam, and on the busy runner that read took 6.0 s. A fixed 1.2 s sleep followed. Together they used up the roam's own 8 s (`CLAW.roamSeconds`), so the claw dropped by itself and STOP was greyed when the test tapped it ("element is not enabled", then gone at "You won"). The app is right: a player gets the full 8 s, and STOP never changes the result. PR #1379 isn't involved.

**Fix (test only, `e2e/claw.spec.ts`):**
- The locker read still starts during the roam, but it runs beside the play and is checked only after the win has been watched. The check is unchanged: 2 tokens and 1 crate.
- The pause before STOP (1.2 s for the win, 0.8 s for the loss) now counts from when the roam showed, not from the step before it (`stopAfter`).

**Proof:**
- With every `/api/locker` read held for 6 s, the old test fails (the roam is over before STOP) and the new one passes.
- 30/30 on phone (`--repeat-each 30 --workers 4 --retries 0`). For this local run only, each worker got its own admin email, because copies of the test running side by side share one admin email (one per file and project) and take admin from each other. That patch is not in this PR.

**Player-visible changes:** none. **Changed checks:** the two separate locker reads (tokens 2, then crate 1, each awaited during the roam) → one read with both values, checked after the win. **Lane:** light (a test).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRvWFR9bCJ7e4qRTc5M
