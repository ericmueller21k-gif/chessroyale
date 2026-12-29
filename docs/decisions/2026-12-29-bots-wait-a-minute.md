# Practice bots stay on for the opening, and join after a minute (Dec 29, 2026)

Eric, asked whether the practice players stay in the ranked 1 v 1 line at the opening: "the practice bots, definitely yes. However ... it
should be a 1-minute idle until a bot ... it shouldn't be like just a bot joins after 5 seconds."

- **They stay on** (`RESIDENTS_PLAY` is "1").
- **People first.** A practice player may take a person's game only once that person has waited `RESIDENTS.duel.joinAfterMs` (60 s). Two
  people meet as soon as they fit, and so do two practice players. Before, a person met one within seconds.
- **Where:** the server's pairing (`queue.ts`, `residentMayJoin`), so it holds whatever the practice players' program does.
- **The minute** counts from the player's own press (or from the end of ranked's delay). A phone that sleeps for a moment keeps its wait; a
  Cancel starts a new one.
- **Measured** (`scripts/residents/spread-estimate.ts`, 200 tries a rating, nobody else in line): half the players meet one at 60 s, and
  9 in 10 within 72 to 116 s, the longest at 2,300 and up.
- **On screen nothing is new:** the search still says "Expanding the search…" at 45 s, and the puzzle runs meanwhile.
