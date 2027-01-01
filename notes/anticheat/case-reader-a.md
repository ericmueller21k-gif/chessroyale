# Case reader A: stories and odds
Branch `claude/case-reader`. Code: `packages/anticheat/src/case-reader/` (the reader), `packages/sim/scripts/case-reader/` (converter, learning, bar, the exam's command).

**In one line:** each way a player's games could have been played is a story with its own odds for every move; the answer is how the stories compare over all their games. It decides nothing.

**State, Dec 31:** built. NO REAL GAME READ YET. Every number below is from made-up positions and players that I generated myself, with starting values set by hand. They show whether an idea works at all, not how often it catches anyone. "Evidence" is log odds; higher means more like an engine user.

## Dec 31 (newest first)
- **Prepared openings, the end unknown: alive.** 60 made-up players a row, 30 games to about move 32, starting values set by hand. Evidence before → after the change:

| Player | Median | Highest (honest), lowest twentieth (engine) |
|---|---|---|
| Honest, prepared to move 20, 60% of moves | -3.0 → -12.8 | 6.9 → -3.5 |
| Honest, prepared to move 20, 40% | -0.4 → -6.3 | 4.0 → 0.8 |
| Honest, prepared to moves 10 to 23, varied, 60% | -5.4 → -14.2 | 1.8 → -6.5 |
| Honest, prepared to move 20, 60%, games over by move 23 | 12.3 → 3.8 | 22.9 → 12.7 STILL TOO HIGH |
| Honest, prepared to move 25, 60% | 24.4 → 6.0 | 44.7 → 21.7 STILL TOO HIGH |
| Engine, 95% of moves | 197.8 → 127.9 | 183.4 → 118.6 |
| Engine, 95%, games over by move 23 | 97.5 → 44.7 | 85.5 → 38.5 |
| Engine, 35% | 25.9 → 21.1 | 17.7 → 13.7 |
| Engine, 35%, games over by move 23 | 13.9 → 8.6 | 7.5 → 3.5 |
| Spikes in 80% of games | 16.8 → 16.0 | 7.2 → 5.8 |

  An engine on 95% of moves (100 players a row): after 3 games to move 32 the lowest was 8.6 and the highest honest player 0.4. In games over by move 23 the lowest was 1.9 after 3 games and 4.0 after 5, against 0.2 and 1.0 for honest players.
  When a game ends about where the preparation does, its moves alone can't tell the two apart; only longer games can. Real prepared players decide whether the two rows still too high matter. An engine used only in the opening reads as preparation.
- **Spikes, story of its own: alive.** One stretch of 2 to 8 moves in a row, place and length unknown, coming back in game after game. 50 players a row, 30 games: spikes in 80% of games, median 16 (4.6 without the story); honest, highest 0.9; honest with their own good runs in 40% of games, highest 0.8; one spike in about 30 games, highest 1.3. The cost: honest players' median rose from -1.2 to -0.8.
- **A person's strength worked out from the moves, not the rating: alive.** 40 underrated by 400 points and 40 new accounts underrated by 600, 20 games each: all under evidence 2. Engine on 95% of moves, and 2nd or 3rd choices on 90%: every one of 40 above it.
- **Engine on 35% of moves, 20 games: alive.** At least 34 of 40 above evidence 2. On 20% of moves (60 players): median 2.4, often taken for an improver or a prepared player.
- **A plain likelihood sum: built, the baseline.** Everything above has to beat it on real players.
- **Think times, page switches, the opponent's replies: not used.**

## Not done
- Learning the numbers, the bar, and switching each story on alone: waits for the learn and choose players.
- The first gate that decides who gets Maia's two extra levels, and how many engine users it loses.
- The crowd's modes: the input has a place for the room's picks, the reader doesn't read them yet.

## First reading of real games (Jan 1, 02:16Z): honest side only
Part 1: 100 unmarked learn players, up to 30 games each, 323 counted moves a player. Hand-set numbers, nothing fitted. No engine users yet, so nothing here says it catches anyone, and 100 players are too few for an honest rate.
- **Maia alone holds up as the person.** Over 32,291 moves, mistakes seen / expected: 31.5% / 33.4%. At hard moments (a mistake expected 60 to 90% of the time) people err about 3 points less than it says, so the gap found in today's rule isn't in this reader. Furthest off for strong players (2400+: 22.2% / 26.9%) and the prepared tag (22.9% / 26.7%).
- **Evidence on honest players** (log odds, highest of 100): plain sum 8.9, the full reader 0.9. Prepared tag 7.5 against 0.0 (only 4 players); strong 8.9 against 0.8 (16 players). The plain sum's false alarms come from strong players; averaging over strength removes them. The full reader halves its log odds (trust 0.5) and the plain sum doesn't, so part of the difference is scale. The fair comparison is how many it catches at the same honest count, and that needs the planted players.
