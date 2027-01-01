# Fair play: the case reader's exam

**What changed.** Scripts, one test, a decision note and one area-page row: no live code. `packages/sim/scripts/case-exam/` turns real people's judged games (claude/case-people) into an exam for a new cheat reader:
- `run.ts make` opens the sealed games, plants engine users in real honest players' games, and writes one players file and the answers. The same parts, table, seed and kinds give everybody the same files, checked by a hash.
- `run.ts today` runs the game's own 1 v 1 rules on them, after every game.
- `run.ts marks` compares a reader with today's rules: honest players flagged, the catch for each kind with the people behind it, and whether a stated chance is true. A reader is scored only if it answers for every player exactly once.
- `played.ts` plays whole games out, Maia against Maia, for a row of their own. Tried on two small runs (9 and 12 games), not yet at size.

**Player-visible changes:** none.

**Why.** Eric, Dec 31: "I want to have the best anti-cheat chess system." A new reader has to beat today's rules on people nobody tuned on.

**How a player was made doesn't show.** Honest and planted players go through one preparation: the second engine's moves and the opponent's moves are left out, games are spaced evenly, prices are worked out one way. Since Jan 1 the judge also records a move's place and ties; games scored before that lack them, so they're worked out for everybody. A test guards this.

**Checked on real games:** the first part (100 players) and the choose part (546).

**Not here:** some kinds of engine user are kept back from the builders. No exam has been run.

**Calls made:** `docs/decisions/2027-01-01-case-reader-exam.md`.

**Checks changed or removed:** none. New: `packages/sim/test/case-exam.test.ts` (22).
**Tests:** all core, server and app unit tests (10,843), the new test and the whole typecheck pass. e2e not run here.

**Order:** claude/case-people merges first; until then its files show here too.
**Lane:** full, with an independent review.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRsb82UXtJx5iJxaQgE
