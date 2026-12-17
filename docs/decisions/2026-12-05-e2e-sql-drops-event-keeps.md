# A test's SQL write drops the Weekly Cup's kept copies (Dec 5, 2026)

- Main went red on `e2e/events.spec.ts:177` (passed only on its retry). The server keeps the events list up to 20 s per Worker instance
  (`PAGE_KEEP.idle`). The test makes this week's rows by SQL after a home visit has already read the list, so the list it got had no event
  and the pop-up never opened. It reproduced locally every time on a fresh server, 4 of 4 runs.
- The call: `POST /api/e2e/sql` (the e2e's local server only) now drops every kept event copy (`forgetKept`). The cause is a test's write
  going around the server, so the fix sits where that write happens. Players are unaffected: the cron makes each week's rows days before
  sign-up opens, and the 20-second copy is by design.
