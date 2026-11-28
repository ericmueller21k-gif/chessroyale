# Every boss: a strike, a defeat collapse and a nervous loop (Nov 28)

Eric: "every boss needs to have an attack animation to strike ... a defeat animation where they kind of collapse ... looks nervous
when you're about to beat him ... for every boss to be consistent."

- From each boss's own poses: rattled loops and collapses for Big Boy, Sawyer, Wrangler, Chandy; strikes for Chandy, Birdie, the
  Stranger (`king-strikes.ts`). Rattled keeps `mood`'s rule.
- The new strikes play in the save and on the loss screen, not at the mate: `KING_ATTACKERS` unchanged (Chandy's mate is his Dodge).
- New rest frames stay in each figure's old bounds, so no bar or side number moves.
- `showing` now plays a kit's `loops.defeat` after its `defeat` (the Stranger's never showed).
