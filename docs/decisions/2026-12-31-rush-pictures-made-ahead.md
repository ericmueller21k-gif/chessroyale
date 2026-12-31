# Rush's pictures are painted once, by a script (Dec 31, 2026)

A battle took 9.5 s to paint its pieces with the CPU at a quarter speed, and up to 8 s more for two decks' heroes. The shapes never
change, so `scripts/bake-rush.ts` paints them once and the phone only colors them.

- **What's shipped:** `packages/app/src/rush/figures/shapes.txt` (the pieces, the keys, the effects and the walls, about 203 KB over the
  wire, part of the battle's code) and one file per hero (`heroes/<id>.txt`, 4 to 39 KB, fetched when a deck holds him). They are plain
  rows of palette keys. A PNG or a WebP was no smaller, and a browser may change a picture's pixels when they're read back.
- **The heroes are files too**, instead of being made in small steps: building a boss's poses is one step of up to 3.9 s that can't be
  split, and a battle needs only a few dozen of his pictures. A battle no longer loads the bosses' own code for them.
- **They can't go stale:** `rush-figures.test.ts` and `rush-heroes.test.ts` paint everything again and compare. After changing Rush's art,
  or a boss's or champion's drawing, run `npx tsx scripts/bake-rush.ts`.
