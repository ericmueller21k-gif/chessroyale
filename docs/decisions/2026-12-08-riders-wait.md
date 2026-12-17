# The other riders' wait in the rides test (Dec 8, 2026)

**Brief:** #1333's run 48140549196, `town.spec.ts` "rides…" (phone) failed both tries: Moony (Moon's Ride) not yet listed after 30 s;
the retry passed that at 29.3 s, then ran out of its 180 s test time 1 s into the Birdie's Train load (each load 10 to 12 s: no stall).

**Cause (the test's):** another's rider is listed once its frames are composed, one job an animation frame (rides.ts `compose`; only
yours is hurried). Moon's Ride is 84 jobs, about 1.5 s at 60 fps; CI's software-GL phone drew a frame every 0.35 to 0.8 s, so 30 to 70 s.
Nothing dropped a rider and nothing changed in rides.

**Fix:** that poll waits 90 s and logs how long it took; the test's time is 300 s. What it checks is unchanged.

**Director's calls:** composing others' riders by a time budget a frame is not made (a game change with its own lag risk, no player
has seen the wait). 2 of 16 local runs hung at the Dozer's sound read (`heard`), both at once, no trace: left as is and watched on
CI's runs; a hang there gets traced and fixed at its cause.
