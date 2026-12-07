# Tower shop v2, phase A: key-size sheets (Dec 7)

Branch `claude/tower-shop-v2-a`. Each sheet is one screen at every key size (`scripts/key-sizes.mjs`).

- `shop-sheet.png`: the seal's page with one item of each tier built now (common, uncommon, rare), the Bishop chosen, the free
  refresh, and your items (an Extra Pawn and a Dice Block) on his counter. The counter is mocked to what a best floor of 5 or more shows.
- `sell-sheet.png`: the same page with your Extra Pawn chosen: "Sell for 4" in Buy's box.
- `menu-sheet.png`: the God King's menu in a floor carrying an Extra Pawn (landed), a Comeback Knight (waiting) and a Dice Block.
- `chip-sheet.png`: the same floor's top line, with the three items' icons and the Knight's waiting words.
- `refresh-none-sheet.png` (the review's fixes, Dec 7): a new player's seal page, the refresh greyed "No new items" in its own box
  while the counter can't show anything new (m2). Taken through the real town and server; at 900 × 700 the town chat's log lies over the
  tower's door, so the still's walk-in let the tap through it (the still itself is untouched).

## Phase B (Dec 7, branch `claude/tower-shop-v2-b`)

- `items-sheet.png`: floor 1 through the real town and server, carrying Roadblock, Freeze and Sleepy Bosses, with an Extra Life on the
  climb (three hearts in the two's room), Roadblock and Freeze used (the striped barrier on e5, the ice on the pawn they'd move), and the
  God King's menu open ("Your items": both used, Sleepy Bosses "On this floor"). At 900 × 700 the walk-in was at 1366 × 768 (the town
  chat's log covers the tower's door there), the window then made 900 × 700 for the still.
- `items-board-360.png`: the same floor on a 360 × 640 phone with the menu closed: the strip's title whole beside three hearts, the
  barrier and the ice.

## Phase B's fix round (Dec 7, the review of #1318; branch `claude/tower-shop-v2-b`)

Taken through the real town and server (`notes/tools/tower-items-fixes.spec.ts`: copy it into `scripts/screen-stills/` and run
`npx playwright test -c scripts/screen-stills tower-items-fixes`). At 900 × 700 the walk-in was at 1366 × 768, then the window made 900 × 700.

- `fixes-1318-menu-sheet.png`: floor 1 of a climb that has had a Queen's Return, carrying another one and a Freeze (and an Extra Life: three
  hearts), the God King's menu open: Freeze live, Queen's Return greyed "One a climb." (m1). Every row whole at every size.
- `fixes-1318-over-sheet.png`: the clerk's "Start over" confirm on a climb with an Extra Life: "Your run on floor 1 ends, and a new one
  starts on floor 1. The Extra Life you bought for it ends with it." (the review's nit).

## Phase C (Dec 7, branch `claude/tower-shop-v2-c`)

Taken through the real town and server (`notes/tools/tower-crystal.spec.ts`: copy it into `scripts/screen-stills/` and run
`npx playwright test -c scripts/screen-stills tower-crystal`). Floor 1 carrying a Crystal Ball and an Extra Pawn. At 900 × 700 the walk-in
was at 1366 × 768, then the window made 900 × 700.

- `crystal-menu-sheet.png`: the God King's menu: "Your items", the Extra Pawn greyed with its wait, the Crystal Ball live ("Shows the 3 best
  moves."). Every row whole at every size.
- `crystal-lines-sheet.png`: the ball used: the engine's three moves as the power-up's arrows and numbers, "⚡ Top 3" in the box.
- `crystal-result-sheet.png`: the floor won (the admins' Win this match) with 2 best moves counted: "+7", "You have 7 tickets.", then
  "2 of them came from best moves." on one line. The button stays whole at every size (360 × 640: it ends at 576).

## Phase C's fix round (Dec 7, the review of #1319; branch `claude/tower-shop-v2-c`)

Taken through the real town and server (`notes/tools/fixes-1319.spec.ts`: copy it into `scripts/screen-stills/` and run
`PW_CHROME=/opt/pw-browsers/chromium npx playwright test -c scripts/screen-stills fixes-1319`). Floor 1 carrying a Crystal Ball and an
Extra Pawn, at 360 × 640 and 1366 × 768.

- `fixes-1319-menu-360.png`, `fixes-1319-menu-laptop.png` (m3): the God King's menu with your pick in, the Crystal Ball greyed "Your move
  is in.". Staged on the solo floor by setting the match's `myPick`, as a party's match has it once your pick goes in (solo never has a
  pick in during play); only the note differs from `crystal-menu-sheet.png`.
- `fixes-1319-result-360.png` (m4): the floor won with 2 best moves: "2 of the 7 you won came from best moves." on one line (17 px, as
  before), and the button still ends at 576 of 640, so the rest of `crystal-result-sheet.png` holds; only its words changed. At 1366 × 768
  the line is one line too.
