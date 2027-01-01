# Review: 1 v 1's pool rules (claude/anticheat-duel, 1de83c5966c56ee261855ac0c8f5ddadc71ad0da)

Independent, about 40 minutes, no fuzz marathons, no waiting on CI. Read `notes/briefs/rules-common.md` first, then the PR text
`notes/pr-body-anticheat-duel.md`, `docs/decisions/2027-01-01-duel-pool-rules.md` and `docs/areas/fairplay.md` on the branch, and the
difference `origin/main...1de83c596`. The shipped code is `packages/anticheat/src`, `packages/core/src/settings.ts` and `packages/server/src`;
skim the sim scripts only where a number in the PR text rests on them.

What it must do:
1. **The guard:** a review stands only if the moves past each game's first four counted ones point to an engine by themselves. Else a watch.
2. **The way out of the pool:** their pool games say a person, over at least 4 games and 30 moves; or the newest ten long games read clean.
3. **After 20 pool games** neither locked nor released: a person decides. Nothing changes for the player, and nobody is locked by this.

Look hardest at:
- Somebody honest left in the pool with no way out: few games, short games, long breaks, a new engine build, games with no numbers, a
  rating or price that was never stored, games against residents only.
- The edges: exactly 4 games, 30 moves, 20 games, ten long games; the same run twice; two games settled at the same instant; a release and a
  new review in one run; what the release does to the sums that count next.
- Anything that locks, bans, or takes points that didn't before, and anything that now keeps an engine user out of review who plays engine
  moves from move 1 in short games.
- What the schedule costs per run now (rows read), since it runs all day.
- The admin page's and the digest's words: true, and no player's page says any of it.
- The changed checks: does each new one fail without its rule? Try the three that matter most. Was any check weakened?
- `docs/rules/eric.md` and the fair play decisions he made: fully automatic limits, a ban only by a person, honest players out fast (3 to 4
  games), nothing untrue written to a flagged player.

Weak spots you find go to the director by message only, in neutral words, never in a file, a commit or the PR. Push probe tests, if any, only
to your own branch `review/duel-pool-rules`, with plain names.

Answer the director with SHIP or NOT YET, then each finding with the file and line, how to see it, and how bad it is for a player.
