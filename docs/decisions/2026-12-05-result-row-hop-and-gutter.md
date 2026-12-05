# The result row: 16 px through your pawn's hop, and inside the 16 px gutters (Dec 5, 2026)

Eric's rule: 16 px between the boss and your pawn, 16 px screen gutters (docs/rules/eric.md). Two gaps were found while fixing PR #1279:
- **The level-up hop.** `fd-hop` widens your pawn's art box to 1.13× at its landing, about its middle, so on a draw the gap fell to 4.9–15 px
  for most bosses at 390. The row now keeps room for the hop's widest box (`--rd-hop`, `--rd-ph` in end-screen.css): 16 px to his drawing and
  the row's edge. The call: room is kept on every result, hop or not, so nothing moves when the hop starts. Where the row is tight, the pair
  is drawn about 3% smaller.
- **The gutter.** The result screen's sides are 14 px, and a boss drawn up to the row's edge painted at 14 (Wrangler's taunt, Grex, Folio,
  Timber, Dash, Chandy). `.rd-room` gets 2 px more on each side. His 104 px box is now fitted too (Hollow's hung 0.25 px past the gutter).
  His words start at his box's edge (they began 4 px left of it), so they stay in the gutter with his box (CI: Hollow's bubble at 14 px).
Out of scope, for the director: a loss's king attack (the `on` stage) still paints 7–14 px from the left edge for some bosses (Hollow,
Big Boy, Grex, Smudgy, Timber, Wrangler). The rule's checks skip the attack.
Check: `formats.spec.ts:235` now reaches a level-up (`xp=990&xpgame=12`), samples the hop, and checks his painted pixels and the hopping
box against the gutters.
