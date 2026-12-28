# 1 v 1: new times (Dec 28, 2026)

Eric, after a Blitz vote met a Rapid one at 5+3: "i wonder if 3 min is too short?", "If anything sounds like 10 is too much", then
"Seems good" to this table:

| Votes | Was | Now |
|---|---|---|
| Both Bullet | 1+1 | 1+1 |
| Bullet and Blitz | 2+1 | 3+2 |
| Both Blitz; Bullet against Rapid; nobody votes | 3+2 | 5+3 |
| Blitz and Rapid | 5+3 | 7+2 |
| Both Rapid | 10+5 | 10+0 |

What Lichess plays, 833,019 rated games (the first hours of Jun, Sep, Oct and Nov 2026; database.lichess.org): 1+0 27.8%, 3+0 19.9,
10+0 12.5, 5+0 12.3, 3+2 8.6, 2+1 5.9, 5+3 4.4, 10+5 2.0. Under 1200: 10+0 21.1, 5+0 17.3, 1+0 14.4, 3+0 12.4, 5+3 and 3+2 8.3 each.

Calls:
- **Ids never change meaning.** They're stored with each game, so 7+2 and 10+0 get new ids (`rapid-7-2`, `rapid-10-0`), and 2+1 and
  10+5 stay known for old games but are never voted.
- 7+2 and 10+0 are named Rapid, by minutes × 60 + 40 × increment.
- The Weekly Cup and the Colosseum stay 3+2.
- **Practice players** spread a clock with no increment over more moves (`RESIDENTS.duel.noIncrement`): at the old pace every one lost
  10+0 on time by move 100.
- A downloaded PGN takes the clock the server sent.
