## What changed
Stained Glass's panes no longer jump on wide parts. Each part's panes were turned along its cloth's length, and on a roundish part (the
Baboon's trunk) that direction flips as he breathes. Only clearly long or narrow parts turn their panes now; the rest keep them upright.

## Player-visible
In Stained Glass, some panes sit differently on the Ninja and the Storm Wizard (his hat most). No other chroma changes.

## Checks changed
`packages/app/test/champions.test.ts`, each champion's Stained Glass test:
- Old: over his idle, each part's most common pane stays the same.
- New: from one idle frame to the next, laid middle on middle (2 pixels either way), at most 45% of a part recolors.
- Why: near ties failed the old one with nothing to see. The new one fails the old rule on the Baboon (up to 78%).

## Tested
`champions.test.ts`, `lazy-art-paint.test.ts` and the typecheck pass on main's champions. The same measure, run as a script on scratch
merges of the six new champions, passes for all six (worst: the Baboon's arms, 41%). `@perf` not run.

Lane: boss.
