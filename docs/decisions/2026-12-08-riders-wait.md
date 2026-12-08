# The other riders' wait in the rides test (Dec 8, 2026)

**Brief:** #1333's run 48140549196, `town.spec.ts` "rides…" (phone) failed both tries: Moony (Moon's Ride) not yet listed after 30 s;
the retry passed that at 29.3 s, then ran out of its 180 s test time 1 s into the Birdie's Train load (each load took 10 to 12 s: no stall).

**Cause (the test's):** another's rider is listed once its frames are composed, one job an animation frame (rides.ts `compose`; only
yours is hurried): Moon's Ride is 84 jobs, about 86 frames, 1.5 s at 60 fps. CI's software-GL phone drew one every 0.35 s on that run
(Cheetah Shoes, 66 jobs, came at about 26 s), up to 0.8 s on slower runs, so 30 to 70 s. Nothing dropped a rider and nothing changed in rides.

**Fix:** that poll waits 90 s and logs how long it took; the test's time is 300 s. What it checks is unchanged. Locally (2 workers) they took 8.6 to 10.3 s in 16 runs. Composing other riders
by a time budget a frame (faster on slow phones) would be a game change with its own lag risk: not made here, the director's call.

**Seen meanwhile (not fixed here):** 2 of those 16 local runs hung at the Dozer's sound read (`heard`, no time cap) until the test's time
ran out, both at once; the next 6 passed. Without a trace the cause is open: the director's call whether to cap that read.
