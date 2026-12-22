# 1,000 players arriving at once (Dec 21, 2026)

**Why:** staging's Dec 17 run lost 677 of 1,000 arrivals to an overloaded D1; an arrival cost about 62 statements, 37 of them `/api/me`'s.

- **Fewer reads.** `/api/me` reads through `reads.ts` `readTogether`: reads asked for in one moment go in one batch, the same read is made once, and a write makes the next read new. A returning player's load: 37 statements in 37 trips before, 16 in 3 now, with the same answer (`arrival.test.ts`, against main's own answers). The day's first quests read takes 10, was 12.
- **Busy.** D1's overload answers a read, and the app's load, 503 `{busy}`; PLAY answers with a place in line, except from a queue you're already in (you stay in it). No part of a profile falls back on an overload but the flag's country, saved at the next load, so an account never looks empty. Other actions stay a 500, since the shop reads a 503 as resting; buys and opens are sent once more with the same request id.
- **The app waits.** The splash stays up with "Servers are busy. You're in line…" and asks again after random, growing waits (`CAPACITY.overload.retry`), for two minutes; then "couldn't load", with Try again. Each ask is worked out anew, so a game begun in another tab is never settled as left. A sign-in waits the same way, already signed in.
- **Left:** each open app's minute read of `/api/events` (a kept copy would bring closed notices back on another Worker instance), sharing the ban gate's session read (sign-in code, one statement), and D1 read replication (large, for 5,000 and up).
