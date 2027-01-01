# Good moves over many games (Jan 1, 2027)

**Eric:** somebody who cheats on a steady 20% "plays exceptionally well in 1 out of every 5 moves … that would just never make sense for a human … especially when those moves are hard to find".

**What changed:** `goodMovesEvidence` (packages/anticheat/src/hard-finds.ts) adds up every judged move of many games against a person of the level. Nothing reads it yet.

**Calls made:** read from move 15, because two memorized moves a game before it look like an engine. A person's strength may differ from their level for good. All judged moves count, which finds more than the hard ones alone. Its chances must be fitted on games our own judge has read before it runs, and then logged only.

Measured on real people: `packages/sim/scripts/anticheat-hard-finds/`.
