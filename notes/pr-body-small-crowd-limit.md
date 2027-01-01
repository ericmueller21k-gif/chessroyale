Eric said yes to the limit on Dec 31 ("that's fine"). Every 50 v 50 stays ranked. From all of a player's matches with fewer than 10 real opponents together, at most +40 rank points net count in any 24 hours.

**How it works**
- `SMALL_CROWD` in `settings.ts` holds the numbers: 10 opponents, 40 points, 24 hours.
- A gain is cut to what's left of the 40. A loss counts in full and makes room for what it took. The hidden rating moves as before.
- The server adds up the points already stored on the player's results, so there is no new column or migration. It reads them after the player's own row, so a match that ends at the same moment makes the write fail and try again.
- Matches with 10 or more real opponents are untouched and use none of the limit.

**What players see**
- The end page, home and the profile show the points really given.
- When the limit is reached, the end page says under the points: "You reached the daily RP limit for small matches." It is in all six languages. In that case XP shows first and the rank points last, as on an unranked 1 v 1 game.
- Handbook, 50 v 50: "Small matches have a daily limit on rank points."

**Tests**
- New: 9 and 10 opponents, a party member not counting as an opponent, a loss at the limit, two matches ending at the same moment (with the other one landing at each point of the write), one written late, and a match just inside and just after the 24 hours.
- New: the language guard opens this end page at every key size.
- Changed or removed checks: none.

Lane: full (rank points). Decision: `docs/decisions/2026-12-31-small-50v50-limit.md`. Area page: `docs/areas/ranked.md`.
