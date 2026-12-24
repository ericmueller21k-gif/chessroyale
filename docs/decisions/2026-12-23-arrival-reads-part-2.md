# 1,000 players arriving at once, part 2 (Dec 23, 2026)

**Why:** new features added reads to an arrival since Dec 21 (the tower's marks on home, the capsule, scoresheets).

- **Fewer reads.** 1 v 1 PLAY 25 statements → 11, the friends list and the tower 7 → 4 each, the live line's first 2 → 1, a joining socket's 6 → 4. Same answers. Numbers: `reports/load/arrival-2026-12-23.md`.
- **Busy.** An overload no longer ends a 1 v 1 or Auto chess search. The app keeps searching and asks again.
- **The guard** (`arrival.test.ts`) holds exact numbers, so a read added or saved shows in the PR.
- **Nothing older is shown.** No answer is kept longer than before: the live line's one-minute memory of a session is now filled by the ban gate's read too.
- **Left alone:** the ban gate's read on `/api/status` and `/api/auth/config`, as a ban covers every route.
