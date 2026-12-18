# The end screen's cut-off containers (Dec 13, 2026)

Eric, Dec 13, from the end-screen stills: (1) the greyed "No coins" strip looks cut off on its left; (2) at 1024 × 768 "PLAY TODAY 1/300"
runs over "+16 COINS"; (3) at 768 × 1024 the move-by-move board runs off.

1. The column clips at its edges (`overflow: hidden`), and the strip's ring and drop shadow are drawn outside its box: the strip is now
   2 px in on the left and 4 on the right, greyed or blue. (The brief's lead, `contain: paint` on the strip, clips only its inside.)
2. The column was 280 px in windows under about 1100 px; with its floor of 320 the two lines have room (measured at 1024 × 768).
3. The upright tablet's review board had the boss review's 260 px floor, more than the room under the result and over the chat's 240 px,
   so it ran under the chat. Now the board fills the room down to the chat where there is room (the Dec 2 rule: no scroll at 1024 × 1366),
   never under 320 px (its title stays one line); where that doesn't fit (768 × 1024) the page scrolls down to the chat, as a phone's does, and nothing overlaps.
