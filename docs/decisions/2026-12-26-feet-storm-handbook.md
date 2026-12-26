# One line for the feet, no champion taps in the storm, the Handbook keeps the unlocked bosses to itself (Dec 26, 2026)

Eric, after beating the Stranger:

- **The feet:** "they should be standing on roughly the same pixel". The end page lifted your pawn 12 px, for the row of crowns under a
  champion that only a battle has, and each boss's drawing stops 1 to 3 art rows above its box's bottom, by a different amount. Now your
  pawn's base goes to the soles beside it: `soleRows` (body.ts) reads them from the drawing, on the end page and in a battle on a computer.
  Only the pawn's drawing moves, so no box, leap or attack changes. `boss-side.spec.ts` holds it within 3 px for every boss.
- **The storm:** "disable tapping of your champion altogether while his ult is in effect". His button is off for the storm's three turns.
- **The Handbook:** "if you haven't unlocked something yet, it shouldn't show in the handbook". A boss you unlock by a win is told of only
  to an account that has him, and nothing says a hidden boss waits in town. The Claus Crate's odds stay: odds are shown before anyone buys.
- **The champion's menu:** "This thing has been bothering the piss out of me." The small white triangle under it is gone.
