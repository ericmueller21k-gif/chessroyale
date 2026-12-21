# Brief: the bosses talk to each other on shared tower floors (Dec 21)

Boss lane. Branch `claude/boss-banter` from main. Read rules-common.md, wave-dec21.md (rules 4 to 8), docs/areas/ for the tower and bosses, docs/rules/writing.md,
LESSONS.md, and row 1 of "Not done" in notes/queue-check-2026-12-21.md.

Eric, Nov 28, asked about "the interaction chat between the bosses". The lines were written Nov 21 (`packages/app/src/characters/tower-banter.ts`: `TOWER_BANTER`,
and the clerk's `CLERK_LINES`), but only their test imports them, so no player has ever seen one.

1. Check that every line still fits today's bosses, rules and names, and reads in American English; fix or drop the ones that don't. List each change.
2. Show them where bosses share a tower floor, in the speech bubbles the bosses already have: one answers the other, with a beat between. Rare
   enough to stay fun: at the floor's start, then now and then at a quiet moment. Never over a power's line, a cast, your turn's clock running low, or the
   Last Stand; never the same exchange twice in a climb. The clerk's lines where he already speaks. Nothing moves or changes size (eric.md).
3. Every line whole in its bubble at all 8 key sizes. One e2e check in an existing tower spec, one unit test for when it stays quiet.
A clip and stills of two exchanges to `stills/boss-banter`, sent to the director for Eric. PR body to notes/pr-body-boss-banter.md. About 1.5 hours.
