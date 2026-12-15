# This week's small changes (Eric, Dec 11: "I'm going to be just sending voice notes like this for the next 24 hours, and we can
# ALL BUILT Dec 13: part A #1388, part B #1387 (both merged, live).
# throw all the changes in at once so we can run the tests at the same time.")
# Don't build them one by one. Collect every voice note here with Eric's words and the date; when Eric says go (or the 24 hours are
# up and he hasn't said otherwise, ask once), one helper builds them all on one branch and one PR runs the tests once.
# Each item names where it must be checked. Every item a player sees: every key size (scripts/key-sizes.mjs) in every mode it shows in.

- [x] **Big Boy's block pop gets too loud (Dec 11).** "His blocks build up to 10, and then when they fall, that's all fine. But then when
  they splatter the next turn and kind of pop, it looks like with 10, it gets quite loud because of the way the sound stacks. So we just
  want to have a top level sort of maximum sound that it can hit ... or just make it all like the same, whether it's 10 or 1, it
  should probably just sound like whatever when like 1 pops."
  Do: the pop's loudness doesn't grow with the stack: 10 blocks popping sound as loud as 1. Check: solo, a raid and his tower floor
  (every place Big Boy plays), with 1 and with 10 blocks.

- [x] **The God King's crowns under him are too close (Dec 11; Eric's screenshot: a desktop 1 v 1-style board, the dock under the
  move list, his figure beside another player's pawn).** "his crowns at the bottom, they're too close to each other. Not only are they
  too close to him like vertically, but when they're horizontal, so they need a little more padding between the left and right of them."
  Do: more room between the crown row and his figure (vertical), and more room between the crowns (horizontal).
  Check (Eric: "this would be an example of a change that has to be checked on every mode where the king is present, and then every
  different screen size"): every mode the God King appears in (find them all in code: e.g. 1 v 1, 50 v 50, Squads, raids, solo,
  tower, the town if he's there) x every key size, the stills in the PR, each cell looked at. His size against the other figures
  stays as it is.

- [x] **The God King's menu titles look rough: "Play move", "Strike" (Dec 11; Eric's screenshot: the blue pixel menu over the board
  on a computer, white titles with a black drop shadow over pale blue descriptions).** "it never used to look this like hard to read. So
  we need to see why it looks like that and then kind of fix that ... I just changed my monitor over and it still looks like crummy ...
  we could probably get away with just making it the same style text below it or something ... make it look a little bit more polished
  ... we want it to stay in the style that it already is."
  Do: find WHY first (likely suspects to check, not conclusions: the pixel font drawn at a size that isn't a whole multiple of its
  grid, so strokes blur or double; a fractional scale or transform on the menu; the shadow offset not on whole pixels; font smoothing).
  Then fix that cause so the titles are crisp in the same pixel style (the descriptions under them read cleanly, the model to match).
  Check: every mode the God King's menu shows in x every key size (his figure rule), and on a 1x and a 2x screen.

- [x] **"QUESTS" isn't centered in its tab (Dec 11; Eric's screenshot: a tower floor's end screen on a computer, the Quests box
  above "Back to the tower").** "The quests here is not centered in that little box that it's in." The pixel word sits low/left in
  the small gold tab on the box's top edge.
  Do: center the word in its tab, both ways (measure the glyphs' ink, not the text box: the pixel font's line box isn't its ink,
  cf. #1349's `pixelCentered`). Check every end screen that has the Quests box (tower floor, and every mode's results that show
  quests) x every key size.

- [x] **Tower shop: Pawn Pair's price, and the sell line (Dec 11; Eric's screenshot: the tower shop on a computer, Pawn Pair selected in
  the inventory, "Sell for 7").** "This pawn pair should probably cost about 25, not 14. And I don't know why it says the seal pays half
  what you paid for. That just looks like a bug ... it's confusing. We don't need that line there. It should just maintain the same
  line. Like if it says rare, then just have it stay rare or whatever."
  Do: (a) Pawn Pair's price 14 -> 25 (`packages/core/src/settings.ts`, `"pawn-pair"` price; it sells for half, so 12 or 13: say which
  rounding the code uses). Check whether a test or the Handbook pins 14. (b) The detail panel for an item you own keeps its usual
  line (the tier, e.g. "Uncommon", as when it's for sale) instead of "The seal pays half what you paid." (`SELL_WORDS.why` in
  `packages/app/src/town/TowerShop.tsx`); "Sell for N" on the button already says what you get. Keep `SELL_WORDS.busy` if it's
  still used for a real reason. Check: the tower shop, buying and selling, every key size.

- [x] **The tower shopkeeper says something when you buy or sell (Dec 11).** "every time you buy something, you should have a different
  line, probably like 10 different lines, just being like, thanks for your purchase, or, a great pickup. It could even be relative. If
  it's like a pawn piece, he could say, enjoy your extra pawn, or, hope that helps you. So kind of a combination of things relative to
  the item or just kind of generic. And then same when you sell an item, things like happy to take that back from you, or, was there
  something wrong with this item? Something kind of funny like that."
  Do: about 10 buy lines and 10 sell lines, a mix of general ones and ones about the item (Pawn Pair: your extra pawn, etc.), in the
  penguin keeper's voice (`packages/app/src/characters/tower-shopkeeper.ts`, the shop `packages/app/src/town/TowerShop.tsx`), shown
  where his other speech shows; don't repeat the last line. Lines in settings or a data file so they're easy to edit. Write them by
  `docs/rules/writing.md` (whole, plain sentences; funny is fine). Check: buy and sell, every key size.

- [x] **The Clerk's front desk sign is blank (Dec 11; Eric's screenshot: the Battle Tower lobby, the penguin Clerk behind the counter,
  a plain gold plate on its front).** "it looks like he has a little sign that's supposed to be sitting there in front of his shop, and
  there's just nothing showing. So I think we should just hard code on it. We don't want to do actual, just draw it so it doesn't
  look weird every time, the screen might move ... it should say, just like how shop is written there, same text or whatever style
  ... maybe front desk or something, if we can fit it in like left to right or top and bottom. We may need to actually make the sign
  a bit more vertical to do that, but that would be fine."
  Do: paint "FRONT DESK" into the plate's art (`packages/app/src/town/shops/tower-scene.ts` and its art), in the same pixel lettering
  as the shop signs, never floating text. One line if it fits; else two lines (FRONT / DESK) with the plate made taller. Check: the
  lobby near and far, phone and computer, every key size; the word keeps its size against the counter.

- [x] **"Start over" at the Clerk should only end your run (Dec 11).** "when you forfeit a run, you click on them and you hit start over.
  We don't want it to actually like start a run for you. We just want it to end your current run. But like right now, if you hit
  start over from the clerk, it actually like forces you to go up the elevator ... It just kind of like ends your current run. And then
  if you want to start another one, you click back on the clerk's menu to start."
  Today: `packages/app/src/town/TowerDesk.tsx`, the "Start over" button -> Confirm "Start over from floor 1?" -> `start(true)`, which
  starts a fresh run and sends you up. Do: the button ends the run and nothing more (you stay in the lobby; the card then shows Start).
  Name it for what it does now, e.g. "End run", with a confirm like "End your run on floor N?" and what you lose (TOWER_WORDS.replace's
  note, reworded). Server: check there's a way to end a solo run without starting one (Eric, Dec 8: tickets belong to the run and go to
  0 when it ends); if one has to be added, it's server code, so the batch's lane goes up to targeted with that part reviewed.
  Check: solo with a run, with an extra run, in a party (the button stays greyed as today), every key size.

- [x] **(Director's find, Dec 12, shift audit 3) 50 v 50 at 900 x 700: the arena's height changes 700 -> 739 between phases.** 39 px
  taller than the window, so something moves or the page can scroll. Do: find which phase grows it and keep the arena's box one size
  (Eric's nothing-shifts rule). Check: 50 v 50 at 900 x 700 and the other key sizes, each phase (vote, play, reveal, cut).

- [x] **"You'll be redirected to Stripe" under Pay (Eric, Dec 13).** In the coin checkout dialog (Coins.tsx StripeCheckout), a line right under the Pay
  button: "You'll be redirected to Stripe for payment." Shown in test mode too (today test mode shows only the test-card line, live only the
  "Stripe's secure page" line above the pack). Real money is bought only in this dialog; every other purchase is in coins.

- [x] **The test ladder's switch greys out silently after 12 hours (director's find, Dec 13; Eric: "it's grayed out in settings ... how do I
  test it?").** Admin routes need a sign-in from the last `ADMIN.sessionHours` (12); test-ladder.ts `asker` turns a stale admin session into
  404 "Not found", so Settings' TestLadder reads null and stays greyed with no line. Do: answer a stale session with `staleAdmin` (401, its
  "Sign in again" line) and show that line under the greyed switch. Check: test-ladder unit test (stale -> 401), Settings at every key size.

- [x] **The Ranks pop-up folds by rank (Eric, Dec 13, screenshot of it over a 1 v 1 board: "too messy to have to scroll ... I like the idea
  of tapping and then being able to unfold each one").** components/DuelRankPill.tsx's Ranks list. Keep the intro lines at the top and the
  white look. Transcendent and Pearlescent (the top two) stay rows of their own. Every other rank (Radiant, Sublime, ... Gold, Silver, Wood)
  is one row with its emblem and name; tapping it unfolds its divisions I to V (each with its Elo range and RP, as today), tapping again
  folds it. Like the crates' odds dropdowns (Crates.tsx `details.odds-more`). Your own rank's row starts unfolded. Placement stays at the end.
  Check: every key size, a rank folded and unfolded; the pop-up's box keeps its size (the list scrolls inside it).

- [x] **1 v 1 end screen: the chat opens from a button (Eric, Dec 13, his second thought, replacing "make the column scroll": "I don't
  like scrolling ... it takes away from a really clean design ... underneath home, the bottom right of the home button, put a little chat
  icon, or just make it say open chat ... if you click that, it opens up a window of the current game's chat, and then you can just exit
  out of it with an X").** On the computer's end column (and the sideways tablet, which has the laptop layout): the chat panel under Home
  goes; at Home's bottom right, a small "Open chat" with the chat icon. Tapped: the game's chat in its own window (the same chat, typing and
  quick chat as today) with an X to close. Eric's own exception to "nothing hidden" (he asked for it). A new message while it's closed: a dot
  on the button. Phones keep their column (chat at the end) unless Eric says otherwise. Check: every key size, light and dark, win and loss,
  the window open and closed; the column no longer runs out of room.
- [x] **The end screen's Home button a little darker (Eric, Dec 13: "the home button's a little hard to see ... maybe just a little bit
  darker gray").** Light mode's secondary button under Play again; check dark mode reads as well. Every end screen that has it.
- [x] **Download a game's moves as PGN (Eric, Dec 13: "Is there a way for players to export the game log ... either a button for it, or
  it's in your match history ... download the move list ... however normal chess sites read chess").** None today (no PGN anywhere in
  the app). Do: a "Download PGN" on the 1 v 1 end screen and on each 1 v 1 game in match history (standard PGN: the tags, the moves in
  SAN, the result), built from the moves the game already keeps, for as long as the history keeps the game. Opens in Lichess and
  Chess.com's analysis. Check: a unit test of the PGN text; the button at every key size.
- [x] **Cut-off containers on the end screen (Eric, Dec 13; every key size).** (1) The greyed "No coins" strip looks cut off on its left
  (Eric's 1 v 1 Defeat, computer). Lead: `.es-coin-strip` has `overflow: hidden; contain: layout paint`, which clips the `.ff-window`
  ring and drop shadow outside its box; check it greyed and blue. (2) 1024×768: the coin strip's "PLAY TODAY 1/300" runs over "+16 COINS".
  (3) 768×1024 (upright tablet): the move-by-move board runs off the right edge. Stills: scratchpad duel/ sheets, Dec 13.
- [x] **End screen: RP and XP share one spot (Eric, Dec 13).** Ranked: the big number shows RP earned/lost first and counts into the rank
  bar, then the same spot switches to "XP EARNED" (or its "No XP: …" line) and counts into the level bar. No second slot, no gap. The
  rank bar and the level bar sit together. Their look: Eric to pick from mockups A (one white card, small emblem), B (no box, big emblem
  left), C (the blue pixel window). Eric found the current two white boxes and the emblem in a box "cheap"-looking.
- [x] **Sideways tablet = the laptop's screen exactly, with bars above and below (Eric, Dec 13, his idea; "I don't care about people
  playing on tablet sideways").** Since Dec 8 (`src/tablet-across.ts`) a sideways tablet lays out 1366 wide but keeps its own height
  (1366 × 1024 at 1024 × 768), so it's a taller screen than the laptop's and needs its own checks. Instead: lay it out at exactly
  1366 × 768 (the laptop key size), centered, with solid bars (the theme's ground, or black) above and below. Then the laptop cell covers
  it. Note: the Dec 13 end-screen stills' "tablet across" cell was a plain 1024 window (no touch emulation in the throwaway spec), not
  what a tablet shows. Also: the small computer window (900 × 700) end column is thin (about 210 px vs the laptop's 340): give the column
  a floor and let the board shrink.

## Eric, Dec 13 (late): GO on the whole list. Picks:
- End-screen bars: **mockup B** (no box: the rank emblem big on the left, the rank bar and the level bar beside it). Mockup file:
  director scratchpad mock/m.html (option B's CSS: `.plate`, `.ln`); RP then XP share one spot.
- **Play again: black text in light mode** (like Home); white text stays in dark mode.
- **The rank bar's fill takes the rank's own color** (one solid color per rank, the builder picks them; today it's gold for every rank).
- He asked where "the game, move by move" is on a computer: it's the main board with the « Move n of n » stepper under it (answered).
- [x] **(Part A, added Dec 13 late) Home's ranked card: the bar, like the end screen's B (Eric, Dec 13, screenshot of "Your rank: Gold II – 19 /
  Win to climb, lose to drop" above the PLAY button).** "Win to climb, lose to drop" goes. Keep the white card; the emblem on the left,
  "Gold II" and the rank bar in the rank's color beside it, like mockup B (same component as the end screen's). "If you have a better
  idea of what could go in that spot… go ahead and run with it." The "4 leaves in your last 20: +2 min queue" line stays for now.
