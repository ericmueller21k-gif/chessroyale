# This week's small changes (Eric, Dec 11: "I'm going to be just sending voice notes like this for the next 24 hours, and we can
# throw all the changes in at once so we can run the tests at the same time.")
# Don't build them one by one. Collect every voice note here with Eric's words and the date; when Eric says go (or the 24 hours are
# up and he hasn't said otherwise, ask once), one helper builds them all on one branch and one PR runs the tests once.
# Each item names where it must be checked. Every item a player sees: every key size (scripts/key-sizes.mjs) in every mode it shows in.

- [ ] **Big Boy's block pop gets too loud (Dec 11).** "His blocks build up to 10, and then when they fall, that's all fine. But then when
  they splatter the next turn and kind of pop, it looks like with 10, it gets quite loud because of the way the sound stacks. So we just
  want to have a top level sort of maximum sound that it can hit ... or just make it all like the same, whether it's 10 or 1, it
  should probably just sound like whatever when like 1 pops."
  Do: the pop's loudness doesn't grow with the stack: 10 blocks popping sound as loud as 1. Check: solo, a raid and his tower floor
  (every place Big Boy plays), with 1 and with 10 blocks.

- [ ] **The God King's crowns under him are too close (Dec 11; Eric's screenshot: a desktop 1 v 1-style board, the dock under the
  move list, his figure beside another player's pawn).** "his crowns at the bottom, they're too close to each other. Not only are they
  too close to him like vertically, but when they're horizontal, so they need a little more padding between the left and right of them."
  Do: more room between the crown row and his figure (vertical), and more room between the crowns (horizontal).
  Check (Eric: "this would be an example of a change that has to be checked on every mode where the king is present, and then every
  different screen size"): every mode the God King appears in (find them all in code: e.g. 1 v 1, 50 v 50, Squads, raids, solo,
  tower, the town if he's there) x every key size, the stills in the PR, each cell looked at. His size against the other figures
  stays as it is.

- [ ] **The God King's menu titles look rough: "Play move", "Strike" (Dec 11; Eric's screenshot: the blue pixel menu over the board
  on a computer, white titles with a black drop shadow over pale blue descriptions).** "it never used to look this like hard to read. So
  we need to see why it looks like that and then kind of fix that ... I just changed my monitor over and it still looks like crummy ...
  we could probably get away with just making it the same style text below it or something ... make it look a little bit more polished
  ... we want it to stay in the style that it already is."
  Do: find WHY first (likely suspects to check, not conclusions: the pixel font drawn at a size that isn't a whole multiple of its
  grid, so strokes blur or double; a fractional scale or transform on the menu; the shadow offset not on whole pixels; font smoothing).
  Then fix that cause so the titles are crisp in the same pixel style (the descriptions under them read cleanly, the model to match).
  Check: every mode the God King's menu shows in x every key size (his figure rule), and on a 1x and a 2x screen.

- [ ] **"QUESTS" isn't centered in its tab (Dec 11; Eric's screenshot: a tower floor's end screen on a computer, the Quests box
  above "Back to the tower").** "The quests here is not centered in that little box that it's in." The pixel word sits low/left in
  the small gold tab on the box's top edge.
  Do: center the word in its tab, both ways (measure the glyphs' ink, not the text box: the pixel font's line box isn't its ink,
  cf. #1349's `pixelCentered`). Check every end screen that has the Quests box (tower floor, and every mode's results that show
  quests) x every key size.

- [ ] **Tower shop: Pawn Pair's price, and the sell line (Dec 11; Eric's screenshot: the tower shop on a computer, Pawn Pair selected in
  the inventory, "Sell for 7").** "This pawn pair should probably cost about 25, not 14. And I don't know why it says the seal pays half
  what you paid for. That just looks like a bug ... it's confusing. We don't need that line there. It should just maintain the same
  line. Like if it says rare, then just have it stay rare or whatever."
  Do: (a) Pawn Pair's price 14 -> 25 (`packages/core/src/settings.ts`, `"pawn-pair"` price; it sells for half, so 12 or 13: say which
  rounding the code uses). Check whether a test or the Handbook pins 14. (b) The detail panel for an item you own keeps its usual
  line (the tier, e.g. "Uncommon", as when it's for sale) instead of "The seal pays half what you paid." (`SELL_WORDS.why` in
  `packages/app/src/town/TowerShop.tsx`); "Sell for N" on the button already says what you get. Keep `SELL_WORDS.busy` if it's
  still used for a real reason. Check: the tower shop, buying and selling, every key size.
