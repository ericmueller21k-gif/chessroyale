# 1,000 players arriving at once (Dec 21, 2026)

**Why:** staging's Dec 17 run lost 677 of 1,000 arrivals to an overloaded D1. An arrival cost about 62 statements, 37 of them `/api/me`'s.

- **Fewer reads.** `reads.ts` `readTogether` sends reads asked for together in one batch, makes the same read once, and forgets them at a write. A returning player's `/api/me`: 37 statements in 37 trips before, 16 in 3 now, the same answer (`arrival.test.ts`).
- **Busy.** An overload answers a read and the app's load 503 `{busy}`, and PLAY a place in line, except from a queue you're already in (you stay in it). Only the flag's country falls back, saved at the next load. Other actions stay a 500, since the shop reads a 503 as resting.
- **The app waits.** The splash says "Servers are busy. You're in line…" and asks again after random, growing waits (`CAPACITY.overload.retry`) for two minutes, each ask worked out anew. A sign-in waits the same way, already signed in.
- **Left:** each open app's `/api/events` read a minute, the session read on every call (the next job), D1 read replication.
