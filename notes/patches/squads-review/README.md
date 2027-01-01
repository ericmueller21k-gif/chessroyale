# The Squads review rule: the reviewer's data

Rebuilds the table in `notes/pr-body-anticheat-squads.md`. From the root of a checkout of `claude/anticheat-squads`, with this folder's path in `D`:

```sh
mkdir -p /tmp/squads-review && for f in picks deep; do xz -dc "$D/$f.jsonl.xz" > /tmp/squads-review/$f.jsonl; done
GAMES=29 npx tsx packages/sim/scripts/anticheat-squads/real-review.ts read /tmp/squads-review/deep.jsonl /tmp/squads-review/picks.jsonl
```

- `picks.jsonl.xz`: the people lane's part 1, its 100 people (`p` is a random number) and their games' counted stretches, each pick with the light judge's scores (`s`) and the other engine's first choice (`e`). 92 have the 29 games the table reads.
- `deep.jsonl.xz`: the stand-in deep check of every counted pick of those 92: Stockfish 16, 500,000 positions a move, over the judge's top 8, the pick and `e`. `k` is person, game and ply.
- Engine users are the same people with `e` put in. The draws are seeded, so the table comes out the same each time.
- The 284 hardest honest people aren't here: their data was opened for another lane, and stays off branches.
