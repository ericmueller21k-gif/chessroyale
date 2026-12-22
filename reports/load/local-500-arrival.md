# Arrival, before and after `/api/me`'s shared reads (Dec 21, 2026)

Local only (wrangler dev on a 4-core container, D1 and the lobbies on the same machine). 500 players over 30 s (17 a second, as staging's
1,000 over 60 s), each staying 25 s. One run each: main (c9292c56) against `claude/arrival-load`. Signed-in players are new with `--signed-in`.

| | Guests, main | Guests, now | Signed in, main | Signed in, now |
| --- | ---: | ---: | ---: | ---: |
| D1 reads, whole run | 29,173 | 17,014 | 34,102 | 27,385 |
| `/api/me` in the Worker, p50 | 1,210 ms | 216 ms | 1,833 ms | 562 ms |
| `/api/me` in the Worker, p99 | 6,052 ms | 761 ms | 8,630 ms | 2,447 ms |
| Page to your account, p50 | 2,954 ms | 722 ms | 4,111 ms | 2,337 ms |
| PLAY to the lobby, p50 | 8,819 ms | 2,605 ms | 4,553 ms | 5,086 ms |
| Reached a lobby | 448 | 466 | 328 | 452 |
| Dropped by the local proxy | 52 | 34 | 172 | 48 |

- **What this can't show:** a local D1 never says "overloaded", so the busy answer and the waiting line are proven by tests
  (`arrival.test.ts`, `account-load.test.ts`, `e2e/busy.spec.ts`) and only staging shows how many of 1,000 now get in.
- Every failure in these runs is wrangler's own dev proxy ("Network connection lost"), on main and now. None is the Worker's answer.
- Signed in, PLAY to the lobby is no faster at p50: 124 more players reached one, on the same machine.
- The biggest read left is `SELECT sessions`, about 12 a signed-in player in this run: every call reads it for the account (`userFromToken`), and the ban gate reads it too when its own kept answer has run out.
- 1,000 over 20 s was also run, and is more than one machine's dev proxy carries. Signed in, 438 reached their account on main and 930 now.

**Staging, not run (it costs money, so Eric decides):** `scripts/load/staging.sh up`, `run 1000 60 300`, then `run 5000 120 300`, and `down`.
Dec 17's 1,000 cost about 2 cents, so about 12 cents for both. Staging has no sign-in, so its players are guests.
