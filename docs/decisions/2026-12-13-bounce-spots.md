# Big Boy's bounce always lands on pieces (Dec 13, 2026)

**Why:** main's flake on Dec 13 (`e2e/bigboy.spec.ts:220`, run on 5988759a): the Big Bounce played, but no piece was knocked up.
When the engines pick no candidate, nothing moves, and all three bounce spots are free spots on the crowd's half. Free spots
were drawn at random from the crowd's ranks 1 to 3, and a spot on rank 3 covers ranks 3 and 4. After 1. Nf3 or 1. Nc3, all three
could land on empty squares (seed 54: a3, d3, g3), so Big Boy bounced on nothing. A real player could see this too.

**How often there's no pick:** about 1 opening bounce in 6, with a working engine (10 of 60 seeds after 1. Nf3 or 1. Nc3, one
engine at 100k nodes). It isn't a timeout. The quick look picks the three candidates nearest a one-pawn loss, and the proper look
then scores all three outside 0 to 1.5 pawns. Given no pick, the old spots knocked up nothing for about 0.4% of seeds.

**The call:** free spots now go, in the seed's order, only where a piece of the crowd's (not its king) stands under the 2x2
block, still apart from each other, so every bounce knocks something up. Only if three such spots don't exist does a spot fall on
an empty block. On a Black crowd the free spots now cover ranks 5 to 8 (the old ones skipped rank 5). Spots over the pieces the
bounce moves are unchanged. Server, host and solo all work the spots out the same way (`bounceSpots`, pure), so nothing else changes.
