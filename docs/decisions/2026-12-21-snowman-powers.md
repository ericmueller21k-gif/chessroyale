# The Abominable Snowman's kit and powers (Dec 21, 2026)

Eric, Dec 19: "He gets powers of his own, probably snowballs or freezing."

**His kit (#1517, merged in):** he fights as himself in place of the stand-in. His attack on a king throws ten big snowballs with a burst
of his own (`bigSnowHit`), because a test forbids an attack showing another boss's effect.

**His powers (my call; `bosses/snowman.ts`):**
- **Snowball** (passive): every 3 of your turns, one of your pieces is frozen for that turn. The piece is picked at random, never the
  king, and you always keep a legal move. This is Moo's Moonbeam pick with the random target, which the raid sim found fair.
- **Avalanche** (ultimate, rage speed 1.5, warned a turn ahead, at most 2 a battle): your pieces in the 3 x 3 around your most crowded
  piece are frozen for one turn. This is Ginger's Super Freeze pick.

Both reuse Ginger's ice: the ice bolt, the ice on a piece and the Super Freeze block. The only new art is two poses (`throw`, `roar`)
made from his own parts. Neither power asks an engine, so his refereed match stays on the server's word. A frozen turn counts for fair
play unless his freeze held the engine's best move (the clock note).

**Roster:** with powers he is his dungeon's own boss (`dungeon`), like Santa, and no longer a minion.

**Numbers** (`BOSS_POWERS.snowman`, `rageSpeed`) are estimates for a 3-minute match and haven't been sim-tested.
