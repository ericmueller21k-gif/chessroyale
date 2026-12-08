# The seal's shop: every item drawn, his lines, Extra Time 5 minutes, sounds and ticket piles (Dec 8, 2026)

Eric, Dec 7: "He says he's stocking the shelves. Come back soon. But there's clearly stuff on the shelves. Also, I see nothing drawn for
some of these ... I don't think we need 30 seconds on your clock extra. That's like nothing. If anything ... an extra 5 minutes." On the
tickets: "it should just do more stack, and then it can do multiple piles of stacking."

- Every item's icon in one `Record<TowerItemId, …>` (components/TowerItemIcon.tsx), the three not built yet too; the shop, the top bar's
  chip, the God King's menu and the dice line all draw it. The chip's piece items keep the board's own piece.
- The seal's lines are a stocked shop's. The counter is never empty (three items unlock from the start), so no line says to come back.
- The "weird line" was his cap's gold chin strap running down his cheek to the bow tie; the white dashes were his whiskers, a pixel off
  his muzzle. Both are gone; rooted whiskers still read as stray bars at the page's size.
- `extraTimeSeconds` is 300. A floor's bank starts at 10:00, so the clock's width doesn't change.
- Every ticket flies, 10 to a pile, the piles' room kept for 40 (the most a floor pays) so nothing moves. One riffle a pile, on timers.
  They wait for the end screen's sequence to end (the XP fill, then the coins and quests; a tap skips it), at most 15 s.

**The layout** (Eric, Dec 8, of the mockup: "Those mockups look fine. I don't see any issue here."): the bubble's tail at the seal's
mouth; the chosen item's details under the shelves; an Inventory box with your three slots, Buy and "Refresh items 1/1" side by side;
"More items unlock as you climb." and the counter's "Your items" gone; the phone stacks the same boxes (it replaces his counter-top ask).
Calls: the line under the buttons stays for what a tap did; the refresh's arrow goes on phones so both buttons fit; the two-column
breakpoint moved from 860 to 800 px so a 1366 x 768 laptop's column (855 px) gets it, as the mockup showed.
