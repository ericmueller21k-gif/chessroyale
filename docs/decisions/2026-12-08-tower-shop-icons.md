# The seal's shop: icons, lines, Extra Time, sounds, ticket piles and the new layout (Dec 8, 2026)

Eric, Dec 7: "He says he's stocking the shelves. Come back soon. But there's clearly stuff on the shelves. Also, I see nothing drawn for
some of these ... an extra 5 minutes." On the tickets: "it should just do more stack, and then it can do multiple piles of stacking."
On the layout mockup, Dec 8: "Those mockups look fine. I don't see any issue here."

- Every item's icon lives in one `Record<TowerItemId, …>` (components/TowerItemIcon.tsx), so an item without one doesn't compile.
- The counter is never empty, so none of the seal's lines says to come back.
- The "weird line" was his cap's gold chin strap, and the white dashes were his whiskers. Both are gone.
- `extraTimeSeconds` is 300. A floor's bank starts at 10:00, so the clock keeps its width.
- Every ticket flies, 10 to a pile, in room kept for 40. They wait for the end screen's rewards to finish, at most 15 s.
- Calls: the two-column layout starts at an 800 px box (was 860) so a 1366 x 768 laptop's column gets it, as the mockup showed. The
  refresh's arrow is dropped on phones so both buttons fit.
