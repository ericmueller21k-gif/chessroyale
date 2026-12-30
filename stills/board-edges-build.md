# Build brief: one distance around every board

For the director. Copy to `notes/briefs/board-edges-build.md` on `claude/director-notes`. Pictures and today's measurements: branch
`stills/board-edges`, folder `stills/` (`edges-overview-*.png`, `edges-table.md`). Line numbers are main's at `9898a4bd`.

**Start when `claude/captured-pieces` is on main.** Lane: targeted, one PR per group (step 8).

## The smallest phone: A

**The director's call (Dec 30): boss fights at 360 x 640 take A,** a 289 px board (310 today) with the captured pieces under it, and everything below stays where it is.
Eric sees `edges-smallest-phone-choice.png` with A as the pick and can say otherwise. No number in `board-layout.spec.ts` changes.

**No name ends in "…" because of the smaller board** (the director, Dec 30). Smaller letters come first: the boss's name never under 12 px, a name in the list never under 11.
Column A in the picture is drawn this way.

- The boss's name: "Little Snowman" fits at 13.9 px (15 today).
- The list: a long name already shrinks to 11 px (`.t-name-text`, `styles.css:1810`), but "Hedgehog Hope" needs 13 px more room than the narrower list has at that size.
  At 360 x 640, make the list 4 px wider toward the God King (4 px still between them), points 42 px (46), Elo 38 (40) and column gaps 2 (3). It then fits at 11.1 px.
  A name longer than that can still be cut. I drew this and didn't build it, so check the widest points ("+38.91") in 42 px.

**The CSS I ran for A is `edges-a-prototype.css`,** a sketch to read, not to paste. The three options, as tried:

- **A, the board at 289 px, the pieces under it.** No row is lost: the moves list keeps 5 and the raid's scoreboard 3. The boss's bar, the lists and the
  status box are about 20 px narrower; the names are handled as above.
- **B, the board stays at 310 px, the pieces beside the words, no box.** No row is lost there either, and no name is cut. The status line pays: with "Your move. 16/46 picked
  0:55" whole, 27 px is left for both sides' pieces together, which is one or two pieces. All 15 on each side need 164 px at the smallest size
  (16 px), so the words go and only the clock stays. Alone, "Your move." and an 11:49 clock leave 93 px, about three kinds a side. A language with longer words
  has less. B was drawn, not built, so his lines beside your row should hold as today but weren't run.

- **C, the board stays at 310 px and the room comes from the top row (48 to 31 px), the thinner bar and 4 px at the foot.** Built and run. **It works for
  Squads. It can't be used for boss fights:** the bar moves up 17 px and three bosses are cut off at the top of the screen at 360 x 640, which
  `e2e/boss-side.spec.ts` guards (`eric.md:73`, and Bramble: "don't want him getting cut off ever anywhere"). Their highest point is Chandy 1.8 px,
  Bramble 6.4 px and Ginger 16.3 px from the top today, so the bar can move up 1 px.

**What C leaves over at 360 x 640.** The line needs 21 px under the board.

| Screen | Can take under the board | Left over |
|---|---|---|
| Boss alone | all 21 px; the moves list shows 4 rows, 5 today | 0 |
| Raid | 10 px pass, 12 fail | about 11 px |
| Hidden Boss's room | 5 px pass, 10 fail (his tips) | 11 to 16 px |
| Tower, party of four | 5 px fail (two of his tips) | more than 16 px |
| Pairs | all of it, with C | 0 |
| Relay | all of it, with C; 6 whole rows, as today | 0 |

So boss fights take A, and Squads takes C.

`docs/rules/eric.md` has no rule on the board's size that I could find.

## The numbers

| What | Today | New |
|---|---|---|
| Nearest ink above and below the board | 5 to 54 px beside most boards (`edges-table.md`) | 7 px |
| The move clock's bar (`--timer-bar-h`) | 6 px | 4 px, inside the 7 |
| Captured piece (`--cap`, set by `captured.css`) | none here | 26 px; 21 in a line up to 590 px wide; 20 up to 365; 19 up to 350; 16 up to 320 |
| Captured line's height | none | 0.8 of the piece: 15.2 px at 360 x 640, 16.8 at 390 x 844 |
| Board to the row under it, 360 x 640 | 8 px | 29.2 px (7 + 15.2 + 7) |
| Board to the row under it, 390 x 844 | 8 px | 30.8 px (7 + 16.8 + 7) |
| Boss fight's board, 360 x 640 | 310 px | 289 px |
| Boss fight's board, 768 x 1024 | 694 px | 682 px (its top stays at 153) |
| Two boards, 1366 x 768 | 416 px | 408 px |
| Two boards, 360 x 640 | 248 px | 240 px |
| Hidden Boss's four boards, phone / computer | 280 / 484 px | 288 / 508 px |
| Puzzle, phone | 252 px | 268 px |
| Watched 1 v 1, computer | 596 px | 620 px |
| Boss dock's status box, computer | about 552 px | 308 (Hidden Boss 308, tower 280, raid 252) |

Two boards stay at 280 px at 390 x 844. A lone pawn sits 8.5 to 9 px away, because all the pieces stand on one line.

## The steps

1. **One number.** Add `--edge: 7px` beside `--timer-bar-h` (`styles.css:3267`) and set that bar to 4 px.
2. **Two shared classes,** one for the row above a board and one for the row below. Each places the ink, not the box around it.
3. **Those rows take the drawn board's width,** not the column's.
4. **Delete the separate gaps:** `.board-area` (`styles.css:456`, `531`, `1401`, `3673`, `6669`, and `.screen.game` at `1378`); `.cf-row`
   (`board-size.css:398`); the boss's 6 and 8 px (`game-frame.css:189`, `191`, `styles.css:5534`, `6279`); `.bm-est` (`end-screen.css:1041`);
   the puzzle's row heights (`styles.css:26077`, `26153`); `--rgap`; `--es-gap` where it touches a board; the two boards
   (`screens/two-boards.css:111-125`, `173-182`, `241`, `308`). The God King, your pawn and a party's pawns are placed from the dock's top
   (`game-frame.css`, `calc(100% + 6px - 14px)`): use the same number there, or they leave the board's bottom line.
5. **Reuse the captured pieces:** `captures.ts`, `components/Captured.tsx`, `captured.css`. Write no second version.
6. **Remove three boxes:** the 50 v 50 clock's pill, the CUT LINE pill on computers, and the watched 1 v 1's clock boxes.
7. **Where the captured line goes.** It always has its room, empty or not, so nothing shifts.
   - Phones and 900 x 700: its own line under the board.
   - Computers: beside the arrows in boss fights and Squads, with one arrow at each end (40 px arrows, 10 px gaps, room for all 15 pieces on
     each side). Under the board in the other modes. Check the longest status lines there, in every language: the box loses about 240 px.
   - The 50 v 50's line sits under the shared bottom line, and the columns still end together.
   - Auto Chess has it under your row, 27 to 30 px from the board, and its shop goes 12 to 17 px lower. Puzzles have none.
   - **360 x 640, boss fights:** the board gives up the line's 21 px (310 to 289), so the dock and the list stay where they are.
     Shorten one of his tips (`power-tips.ts:80`) to "Nobody can step on splattered squares for a while. Two splats on one piece freeze it!" With that, the
     Hidden Boss's room passes from start to finish. If the tip is translated, change its translations too.
   - **Boss fights on phones under 800 px tall:** the board gives up the same amount there (the line plus 6 px), so his tips stay off the chat. Under 360 px wide
     I left the page as it is today, with no captured line. Neither shape is a key size.
   - **768 x 1024, boss fights:** see "The upright tablet" below.
   - **360 x 640, party of four:** let the four rows share the list's height, as the Hidden Boss's room does (`partyRowFor` in
     `MiniTower.tsx`, never over 22 px). With the smaller board I expect rows of about 19 px. With the old board size they came out at 14 px on the
     throwaway build, under that function's 16 px minimum, though all four showed.
   - **360 x 640, 50 v 50:** trim 3 px above the board, so the scoreboard keeps its second row (it is cut by 2.4 px without the trim).
     At 390 x 844 its board must stay at y = 70: move the row above it, never the board.
   - **Squads takes C** (`edges-smallest-phone-squads.png`; the CSS I tried is `edges-c-prototype.css`, a sketch to read, not to paste). At 360 x 640, on phones under 800 px tall and
     on an upright tablet: 3 px over the top row (6 today), that row 32 px (36), 4 px between the rows (6), 7 px over the board (8). The gear keeps its 36 px box, with its
     44 px tap area moved down to stay on the screen. Pairs and Relay keep their boards at 360 x 640 (310 and 248 px). Pairs on the upright tablet gives
     up 6 px (694 to 688). Phone shapes that aren't key sizes give up 2 or 3 px. Relay's turn order shows 6 whole rows and its test stays as it is.
   - The Hidden Boss's bar stays wider than his four boards.
8. **Three PRs:** (1) the shared rule, the 50 v 50 and boss fights; (2) Squads, two boards, the Hidden Boss's four boards; (3) Auto Chess, puzzles, replays,
   watched games.
9. **One new check** for every mode at every key size: the nearest ink above and below the board is 7 px away, within 1. Allow 9 for a lone
   pawn, and measure Auto Chess's captured line from your row. `captured-pieces` already has a function that measures this from pixels: `inkGaps` in
   `e2e/focus-mode.spec.ts`. Move it to a shared file and use it.
10. **Update the area pages** and add a decision note. The PR carries the key-size sheet.

## Which check guards what

"Tried" means I ran it on the throwaway build: CSS only, with the bar at 4 px, the gaps at 7 and empty room where the captured line goes. It had
no real pieces, no removed boxes, and no changes to two boards, Auto Chess, puzzles, replays or watched games.

| Check | What it guards | Result | Numbers that change |
|---|---|---|---|
| `board-layout.spec.ts`, computers | board, bar and dock positions, to 1 px | Tried, passes | None |
| `board-layout.spec.ts`, phones | rows in order, no scrolling, his words clear of your row | Tried at 360 x 640: fails with the 310 px board (room for 10 px more, not 12), passes with 289. 390 x 844 and 320 x 568 pass with 8 px more; the full 21 px still has to be run there | None |
| `desktop-board.spec.ts`, Eric's column rule (`eric.md:62`) | columns end on the board's top and bottom lines | Tried, passes; it reads the bar's height from the CSS | None |
| `desktop-board.spec.ts`, phones and tablets | the board's exact place | Tried: the 50 v 50 failed because my build moved its board from y 70 to 66. Boss fights and the 1 v 1 passed then. With A's 682 px tablet board, boss fights fail | Boss fights at 768 x 1024: see "The upright tablet" |
| `desktop-board.spec.ts`, the 50 v 50's row 6 to 12 px over the board | the row above the board | Tried, passes | None |
| `boss-bar-same.spec.ts` (`eric.md:82` names the unit test and `bramble-whole.spec.ts`) | the boss's bar | Tried, passes; those two were not run | None |
| `hidden-boss-room.spec.ts` | his tips all show | Tried with A and the shortened tip: passes | None |
| `squads-three-boards.spec.ts`, after a round | your newest match in sight | Tried with C: passes | None |
| `squads-three-boards.spec.ts`, turn order with browser bars | at least 6 whole rows at 390 x 664, 393 x 659 and 428 x 746, 4 at 360 x 560 | Tried with C: passes | None |
| `boss-side.spec.ts` (`eric.md:73`) | every figure whole on the screen | Every boss tried with A at the three phones and the tablet both ways: passes. With C, three fail at 360 x 640 | None |
| `boss-dock.spec.ts`, phones | the dock's row, the figures, the chat | Tried with A: passes | None |
| `two-boards`, `recluse`, `autochess-board` | figures, columns, small boards | Not run. Run them in the PR that touches them | Not known |

`board-layout.spec.ts` isn't named in `docs/rules/eric.md`. `desktop-board.spec.ts`'s column rule is.

## The upright tablet (768 x 1024), boss fights

**The director's call:** the top row stays, the board gives up the room and its top stays at 153. At 682 px (694 today) the God King is 102.7 px wide; `boss-dock.spec.ts` wants more
than 100. At 674 px he is 110, about today's 109. No boss is cut off there.

**One thing to settle.** The director also asked to leave `desktop-board.spec.ts`'s number alone, and that can't hold with a smaller board. The test checks the board's left and side as well as
its top, to 1 px, so `alone "768x1024"` would go from `[37, 153, 693.3]` to `[43, 153, 682]`. (`eric.md` doesn't name that test.)
**The way that changes no number:** put the captured pieces beside the arrows on this tablet, as on computers. The row is 688 px wide, so the status box would keep about 340 px (308 on a computer).
The board, the God King and your pawn then stay as they are today. I worked this out from the widths and haven't built it. It's my pick.

**Not explained:** on the throwaway build the Hidden Boss's room on a computer failed once at its last line, a database read for who fought
(`hidden-boss-room.spec.ts:433`), and the test with two players who never arrive timed out once on a disabled Challenge button (`:436`). Both passed
in one run on main. They don't look like layout, but I didn't rerun them on the throwaway build, so watch them in PR 1.

**More from the runs with C.** `silly-fit.spec.ts` failed once at 390 x 664 (a long tip lay 4 px over the newest chat line in a boss fight). It passes on main and with A. Three `tower-party.spec.ts`
tests failed the same way on main in this container, so they say nothing about C. A fourth ("a floor that can't start") failed with C and wasn't separated out.
The tower party's two missing tips were seen with C and its taller player rows; on main that test stopped at an earlier step here, so I have no reading of today's. In two of
the runs the Hidden Boss's room test stopped at its door because the admin's "Fill with 3 bots" button was missing; the last full pass with C was the run
before the final trims at 390 x 664.
