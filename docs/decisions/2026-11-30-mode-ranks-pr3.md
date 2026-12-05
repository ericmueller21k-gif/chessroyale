# Mode ranks PR 3: 50 v 50 recorded (Nov 30, 2026)

The design's PR 3 ([docs/ideas/mode-ranks.md](../ideas/mode-ranks.md), sections 3 and 5). Eric's rules unchanged. How it works:
[docs/areas/ranked.md](../areas/ranked.md), "Mode ranks".

**Calls (the director can reverse any):**
1. **Gated:** `MODE_RANKS_LIVE.crowd` off for players until `engine` and `fairplay` look; a test server always records (the e2e runs
   it); `PAUSE_MODE_RANKS` rests reads, writes and every view.
2. **The rank reaches the results screen with its XP** (`GET /api/xp?game=CODE`'s `rank`), not the socket's `results`, which goes
   out before the player's row is read fresh and written.
3. **`ranked_modes.last_match`** (beyond the design's columns): the write's guard (the result row only with its rank) and "counted".
4. **Leaving before move 1 records nothing**, as before (no 50 v 50 dodge fee): a bot takes the seat and the match is unharmed.
5. **A 50 v 50 leave's mark is mode "crowd"**; 1 v 1's lockouts and window read 1 v 1's marks only. A held leaver is still marked
   (no fee), as 1 v 1's.
6. **Not counted:** a match resting on one device's word, a practice seat, a seat taken after the match began, a failed join read.
7. **Windows keyed by their cut's move** (null: the end), each with its counted moves, kept in core's `PlayerState`; the entrant's
   whole-match `moves` is gone.
8. **The 50 v 50 ladder's rows:** wins are 1st places; losses, draws and streak 0; every row gains `games`.
9. **Deleting an account** nulls `rp` on the results kept.
