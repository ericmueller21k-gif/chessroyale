# Case reader A: stories and odds
Branch `claude/case-reader`. Code: `packages/anticheat/src/case-reader/` (the reader), `packages/sim/scripts/case-reader/` (converter, learning, bar, the exam's command).

**In one line:** each way a player's games could have been played is a story with its own odds for every move; the answer is how the stories compare over all their games. It decides nothing.

**State, Dec 31:** built. NO REAL GAME READ YET. Every number below is from made-up positions and players that I generated myself, with starting values set by hand. They show whether an idea works at all, not how often it catches anyone. "Evidence" is log odds; higher means more like an engine user.

## Dec 31 (newest first)
- **Prepared openings, story of its own: alive, with a gap.** 50 made-up honest players a row, 30 games each. Engine moves up to move 15, on 60% or 90% of them: all 50 read as prepared, highest evidence -13. Up to move 20 on 60%: median -3.7, highest 4.2, too high for an honest player. Up to move 20 on 90%: highest -1.7. The story stops at move 15 today; whether to stretch it waits for real prepared players. The other side of it: an engine used only in the opening reads as preparation.
- **Spikes, story of its own: alive.** One stretch of 2 to 8 moves in a row, place and length unknown, coming back in game after game. 50 players a row, 30 games: spikes in 80% of games, median 16 (4.6 without the story); honest, highest 0.9; honest with their own good runs in 40% of games, highest 0.8; one spike in about 30 games, highest 1.3. The cost: honest players' median rose from -1.2 to -0.8.
- **A person's strength worked out from the moves, not the rating: alive.** 40 underrated by 400 points and 40 new accounts underrated by 600, 20 games each: all under evidence 2. Engine on 95% of moves, and 2nd or 3rd choices on 90%: every one of 40 above it.
- **Engine on 35% of moves, 20 games: alive.** At least 34 of 40 above evidence 2. On 20% of moves (60 players): median 2.4, often taken for an improver or a prepared player.
- **A plain likelihood sum: built, the baseline.** Everything above has to beat it on real players.
- **Think times, page switches, the opponent's replies: not used.**

## Not done
- Learning the numbers, the bar, and switching each story on alone: waits for the learn and choose players.
- The first gate that decides who gets Maia's two extra levels, and how many engine users it loses.
- The crowd's modes: the input has a place for the room's picks, the reader doesn't read them yet.
