# Squads playtest, Dec 17: every key size, light and dark

Played on `main` at the commit named at the foot, on the local server the e2e suite uses (wrangler dev with the test switches), through
Playwright with real taps and clicks. No code changed.

**What was played** (about two and a half hours of play summed over 51 runs, 2,074 stills, each with an automatic check for scrolling, cut text, covered or
off-screen buttons, and layout shifts):

- All 8 key sizes, light and dark: a test lobby from the waiting room through the three votes, a Relay (moves, the standings, the gear, a
  watched board), Next round, a Pairs lobby, a final lobby, the results and back home. Dark runs voted Mercenary.
- All 8 key sizes (light and dark alternating): home, the party sheet, a party made, the real queue, the votes, the coach marks, a Relay,
  resign, back home.
- A computer window resized mid-match from 1920 × 1080 down to 640 × 700 and back (11 steps, Relay, Pairs and the final), and reloaded at
  5 sizes to compare a resized layout with a fresh one. A tablet rotated twice mid-match. A phone with its browser bar shown and hidden,
  at 320 × 568, and on its side.
- A player's view (the test controls hidden) of Pairs and the final at 6 sizes.

I looked at about 30 sheets and stills by eye (a sheet holds two to five screens): every key size in light for the main screens, dark for the phones, the laptop's
panel and a tablet. The other dark stills were checked by the automatic audit only.

## Findings, worst first

### 1. The final's vote list is cut off by its own button on every computer size, and Copy can't be clicked
- **Sizes:** small window 900 × 700, laptop 1366 × 768, desktop 1920 × 1080, tablet across. Pairs' pick panel has the same layout.
- **Screen:** the final (and Pairs), the panel beside the board.
- **What's wrong:** the list and "Lock in my vote" sit side by side in a column 280 to 300 px wide, so each teammate's row gets about
  100 px. Rows read "Battery Bart", "Budapest Bu", "Luft Lou: a" with the picked move cut or gone. A teammate's Copy button sits under
  the Lock in button and can't be clicked (measured: covered at all three sizes). On a phone the same rows read whole.
- **Should be:** each row whole, the button under the list, as phones up to 380 px already do.
- **Cause:** `.sq-duty` goes to one column only at `max-width: 380px` (`packages/app/src/styles.css:21562`); the rule looks at the
  screen's width, and on a computer the panel is narrow while the screen is wide.
- **Stills:** `01-final-vote-list-cut-by-lock-in-button.png`, `01b-…`, `01c-…`, `01d-laptop-1366-final-full.png`.
- Also at 390 × 844: a long name's Copy button is half under Lock in ("Cop", same still, second panel).

### 2. At 1100 px wide the board drops to 320 px (it is 448 px at 1099)
- **Sizes:** a computer window 1100 to about 1280 px wide (1100 × 700: board 320; 1280 × 800: board 504 with 240 px empty under it).
  Not a key size, but it's where the computer frame starts.
- **Screen:** every match screen (Relay, Pairs, the final).
- **What's wrong:** one pixel wider and the board loses 128 px. At 1100 × 700 the « » buttons overlap the squads' clocks under the
  board ("«ooks 2:45"), the standings box ends at 378 px with half the window empty, and Pairs' pick list is hidden behind Lock in.
- **Should be:** the frame starts where its board is at least as big as the layout below it gives, or the standings give up width first.
- **Cause:** the frame's media query, `packages/app/src/board-size.css:461` (`min-width: 1100px`): the standings keep 340 px and the
  column 280, so the board gets what is left.
- **Stills:** `02-window-1099-vs-1100-board-448-vs-320.png`, `02b-…`, `02c-window-1100x700-relay-full.png`.

### 3. Small phone: the final's "Lock in my vote" is below the screen and the page can't scroll to it
- **Size:** 360 × 640 (a player's view, no test controls).
- **What's wrong:** the button sits at 610 to 656 px, and at 623 to 669 once a teammate has picked: a 17 px sliver shows. The screen is
  `overflow: hidden` (content 683 px in 640), so a finger can't scroll to it; only the sliver can be tapped. A squad's clock
  drains until its slowest picker locks in, so this player costs their squad time every turn of the final. Pairs fits (576 to 622).
- **Should be:** the button on screen (Eric's small-phone rule: the easiest fix, such as a smaller board or tighter rows).
- **Stills:** `03-small-phone-360x640-final-lock-in-below-the-screen.png`, `03b-…` (a test lobby, where Cheat lines pushes Pairs' button
  off too).

### 4. Relay's turn order on a computer: "You" shows as "Y…" and names are cut with room to spare
- **Sizes:** laptop 1366 × 768, desktop 1920 × 1080, tablet across, 1280 × 800. Whole at 900 × 700.
- **What's wrong:** your own row reads "Y… Your turn · play now" (the name gets 19 to 23 px; "Your turn · play now" takes 118).
  Other rows cut at about 110 px ("Halloween H…", "Trompowsky…") with an empty gap before "in 2".
- **Should be:** "You" whole always; names use the free width.
- **Cause:** the row's columns, `.sq-to-who` / `.sq-to-name` (`packages/app/src/styles.css:29271`).
- **Stills:** `04-relay-900-and-1366-…png`, `04b-relay-1920-turn-order-you-shows-as-Y.png`.

### 5. The waiting room jumps when the squads form, and a laptop's squads are cramped
- **Sizes:** all. Exit and "Keep me in the queue" move down 125 to 131 px on phones, the tablet and 900 × 700; up 139 px on a laptop
  and 245 px on a desktop.
- **What's wrong:** the 32-seat box is replaced by the squads' grid at another size, so the Exit button moves under your finger as the
  lobby fills (Eric's rule: nothing shifts). On a laptop the eight squads are squeezed into about 340 px of a 500 px column: "Knights" and
  "Bishops" are cut by the next card and the pawns are about 10 px tall.
- **Should be:** one box size for both states; the laptop's grid as wide as its column.
- **Cause:** `.sq-squads-grid` goes to 4 columns from 1024 px (`packages/app/src/styles.css:22100`).
- **Stills:** `05-small-phone-waiting-room-…png`, `05b-…`, `05c-laptop-squads-grid-cramped-and-hero-text-overlap.png`.

### 6. Small window: the squads strip is squeezed into the side column
- **Size:** 900 × 700.
- **What's wrong:** eight chips share 280 px: names read "Kniq…", "Bish…", "Que…", "Cro…", "Tow…" in 9 px text.
- **Should be:** the strip across the top as on a tablet, or names that fit.
- **Still:** `04-relay-900-and-1366-…png` (left half).

### 7. Phones: a vote's name tag on an edge file runs off the screen
- **Sizes:** 390 × 844 seen; any phone, where the board is edge to edge.
- **Screen:** the final. "Lou · Bill · You" over an a-file pawn is cut at the left edge.
- **Should be:** the tag held inside the board.
- **Cause:** `.sq-pick-tag` (`packages/app/src/styles.css:21867`).
- **Still:** `07-phone-390-final-name-tag-cut-at-edge.png`.

### 8. The end page: Play again and Home are at the very bottom
- **Sizes:** all. The page is 550 to 800 px taller than the screen on phones (more than a screen at 360 × 640), 360 px on the tablet,
  600 px on a laptop and 290 px on a desktop, and the two buttons are the last thing on it, after the eight squads and the bracket.
- **Should be:** the buttons in reach without scrolling (pinned at the foot, or above the full table).
- **Stills:** `08-phone-results-…png`, `08b-tablet-results.png`.

### 9. The coach marks come up over the countdown and stay over your first move
- **Sizes:** all (a lobby joined from the queue). The three tips cover the "Round 1 · Relay" card while it counts down, and in one
  run at 390 × 844 tip 1 of 3 was still up with "Your turn · play now" and the free seconds at 0.8. Three taps before you can move.
- **Should be:** the tips before the round's clock starts, or the first move's time held until they close.
- **Still:** `09-coach-marks-over-the-countdown-and-resign-screens.png`.

### 10. Tablet upright: Relay shows 4 of the 8 turn rows
- **Size:** 768 × 1024. The turn order gets 77 px (a phone at 390 × 844 gets 209), and the tiny boards wrap three matches and one.
- **Should be:** at least the phone's 6 whole rows; the four matches on one line or two and two.
- **Still:** `10-tablet-relay-4-turn-rows-…png`.

### Smaller things
- **11. Phones: the strip jumps 17 px between votes.** The Start vote's cards are three lines tall, so the strip sits at 546 px for
  vote 2 and 529 px for votes 1 and 3 (390 × 844; the same at 360 and 430). `12-phones-strip-jumps-17px-between-votes.png`.
- **12. Small phone: "Keep me in the que…" is cut** in the waiting room (360 × 640). `05-small-phone-waiting-room-…png`.
- **13. Laptop and desktop, the queue screen: "Squads · Unranked" runs under "View profile"** in the profile card (the hub's card).
  `05c-…png`.
- **14. The standings sheet doesn't close on Escape** (900 × 700 and tablets with a keyboard); the gear's list and the party sheet do.
  No key handler: `packages/app/src/components/SquadsParts.tsx:204`.
- **15. "You resigned": the buttons move 13 to 16 px** in the first second (every size measured).
- **16. Computers: the board and standings sit 8 px lower in the match than in the votes** (laptop: 44 to 52 px, 20 to 28 px), a small
  jump as the match starts.
- **17. Test controls only (Eric sees these, players don't):** "Skip votes" wraps onto two lines and touches the replay button on
  phones and the tablet (`18c-…png`), and cuts "How do the boards st…" at 360 px; Cheat lines pushes Pairs' Lock in off a small
  phone and the final's last row off the tablet (`18-…png`); Mercenary's coins line covers the turn order's last rows on a small
  phone and the tablet (`18b-…png`).
- **18. Small tap targets:** the turn order's rows are 17 px tall on phones (each is a button), and the squads strip's names are 9 px.

## Checked and fine
- No sideways scroll at any size from 320 to 1920 px. No console errors or failed requests in any run. No slow frames worth a note.
- A resized window matches a fresh load at 900, 1099, 1100, 1366 and 1920 px (only live text differed). A tablet rotated twice comes
  back to the same boxes. The tablet across is the laptop's frame with black bars, as decided on Dec 13.
- A phone on its side shows "Turn your phone upright to play". With the browser bar showing (390 × 664) Relay's board is 272 px
  (360 px without) to keep the turn order; at 800 × 600 it is 264 px (`20-…png`).
- Phones: Relay, the standings sheet, the gear, Pairs, the party sheet and home fit at all three sizes (`21-…png`, `21b-…png`).
- Light and dark: no contrast problem seen in the stills I looked at.

## To run it again
`stills/tools/zz-playtest-squads.spec.ts` (copy into `e2e/`, untracked; it starts the browser this container came with, so drop its `launchOptions` line elsewhere):
`E2E_PORT=8790 PT_FLOW=test,queue,resize,player npx playwright test e2e/zz-playtest-squads.spec.ts --project phone --workers 4 --fully-parallel --trace off`.
It writes stills and `audit.jsonl` per size under `PT_OUT`.
Played at main 7053bfc9.
