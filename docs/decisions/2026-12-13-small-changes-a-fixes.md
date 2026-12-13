# Small changes A: the five red e2e checks, fixed at their causes (Dec 13, 2026)

1. **end-screen.css lost its place in the cascade.** Home now draws the end page's rank row (`RankBarRow`), so `EndScreen.tsx` came with
   the first load, and its sheet with it, ahead of styles.css: every equal-specificity tie flipped (the boss result's title took styles.css'
   12 and 14 px margins, 26 px that the upright tablet's review board and the short phone's buttons lost). It is now imported in `main.tsx`
   after game-frame.css, where it sat when it came with the match's screens, and `EndScreen.tsx` no longer imports it. Fixed the boss result
   at 1024 × 1366, the quests' short phone and the crowd end page on the 1536 × 730 laptop.
2. **The sideways-tablet frame outlived the tablet.** `tablet-across.ts` re-checked only on a turn or a pointer change, so a window that grew
   past 1366 px kept `.tablet-across` (and its transformed body held full-window panels to the 768 px frame). It re-checks on resize too.
3. **The 320 px column floor against the side menu's labels.** Nov 25's order is: the board keeps its size, the labels show, the column
   beside the board gives them their room first, down to 280 px. The 320 px floor (Dec 13, 900 × 700) now holds only where the menu is
   icons; with labels the least is 280 again, in play and on the end page alike.
One check changed in round 2 (below).

Round 2 (the same day): the re-check on resize turned a red in `e2e/desktop-board.spec.ts`, "phones and tablets: … board box". Its resized
touch window (an iPhone's, made 1024 × 768 and 1180 × 820) now becomes a sideways tablet, as a real tablet has been since Dec 8; its old
numbers were the phone's layout that the missing re-check left there. The check now holds the laptop's boards in the 1366 px page. And
home's rank row moved to its own module (`RankBar.tsx`), so home no longer loads the end screen's code (Nov 10's split).
