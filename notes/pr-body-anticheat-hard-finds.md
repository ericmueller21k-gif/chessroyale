# Fair play: good moves over many games, measured on real people

**What changed.** Only scripts, one test and a decision note: no live code. `packages/sim/scripts/anticheat-hard-finds/` measures on public games how much likelier a player's moves over many games are from somebody with an engine on a share of them than from a person of their level. `good-moves.ts` there is the formula.

**Player-visible changes:** none.

**Why.** Eric, Jan 1: somebody who cheats on a steady 20% "plays exceptionally well in 1 out of every 5 moves … that would just never make sense for a human". Measured on real people's games, he's right, over 30 to 100 games.

**Results** (Lichess, September 2025; `notes/anticheat/hard-finds.md` on `claude/director-notes` has the rest)
- Real accounts, a rule written down first and read once, 25 games: 0 of 160 unmarked people over 20 to 1, and 38 of 160 that Lichess has marked since (for any reason).
- Simulated engine users on real people's games, from move 15, read after every game: 20% users 72% by 50 games and 94% by 100. Honest people ever over: 3 and 5 of 217.

**Tried on games our own judge has read** (the ideas lane): 0 of 30 honest over, 12% of 20% users found at 25 games, little that lane's own Readers don't find. Those games have about 3 late moves read each, the public ones 9, and cutting the public ones to 3 gives about the same share. So no Reader is made of it. Its start at move 15 is taken up there.

**Calls made:** `docs/decisions/2027-01-01-good-moves-over-many-games.md`.

**Checks changed or removed:** none. New: `packages/sim/test/good-moves.test.ts` (4).
**Tests:** all of `packages/core`, `server`, `app` and `anticheat` unit tests, the new test and the typecheck pass. e2e: `ci-select` picks 4 smoke specs; not run here.

**Lane:** light: nothing a player's browser or the server runs is touched.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRtJyDEdDYKvyKjH71c
