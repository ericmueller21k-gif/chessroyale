# Fair play: good moves over many games, measured on real people

**What changed.** One pure function, `goodMovesEvidence` (`packages/anticheat/src/hard-finds.ts`): how much likelier a player's judged moves over many games are from somebody with an engine on a share of them than from a person of their level. **Nothing reads it**: no level, no case, no page. Beside it, the scripts that measured it on public games (`packages/sim/scripts/anticheat-hard-finds/`).

**Player-visible changes:** none.

**Why.** Eric, Jan 1: somebody who cheats on a steady 20% "plays exceptionally well in 1 out of every 5 moves … that would just never make sense for a human". Measured on real people's games, he's right, over 30 to 100 games.

**Results** (Lichess, September 2025; `notes/anticheat/hard-finds.md` on `claude/director-notes` has the rest)
- Real accounts, a rule written down first and read once, 25 games: 0 of 160 unmarked people over 20 to 1, and 38 of 160 that Lichess has marked since (for any reason).
- Simulated engine users on real people's games, from move 15, read after every game: 20% users 72% by 50 games and 95% by 100.

**Tried on games our own judge has read** (the ideas lane): 0 of 30 honest over, 12% of 20% users found at 25 games, little that lane's own Readers don't find. So no Reader is made of it. Its start at move 15 is taken up there.

**Calls made:** `docs/decisions/2027-01-01-good-moves-over-many-games.md`.

**Checks changed or removed:** none. New: `packages/anticheat/test/hard-finds.test.ts` (4).
**Tests:** all of `packages/anticheat/test` (141) and the typecheck of core, anticheat, sim and server pass. The app and server unit tests weren't run here: no app or server file changed.

**Lane:** full (fair play), though no live code calls it. `packages/anticheat/src/index.ts` exports it, so every e2e spec runs.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRtJyDEdDYKvyKjH71c
