# The layout audit

A helper goes through the game's screens at every size we use and writes down anything that is cut off, covered, squeezed or in the wrong
place. It only looks. Fixes are made separately. This page is updated as it works.

**Last update:** December 22, 2026, fourth shift. Three new things checked before they go live, and five new findings: 58 to 62. Newest main checked: `73014e09`.

## 1. The sizes

| Name | Size | What it stands for |
| --- | --- | --- |
| small phone | 360 × 640 | the smallest phone we support |
| phone | 390 × 844 | an ordinary iPhone |
| big phone | 430 × 932 | a Pro Max |
| tablet | 768 × 1024 | an iPad held upright |
| tablet across | 1024 × 768 | the same iPad on its side |
| small window | 900 × 700 | half of a computer's screen |
| laptop | 1366 × 768 | a small laptop |
| Eric's laptop | 1536 × 730 | the window on Eric's own laptop |
| desktop | 1920 × 1080 | a big monitor |

Each screen is looked at in light and in dark.

## 2. Open findings, worst first

A finding is listed here once it has been seen twice, the second time on the newest main.

| No. | Screen | Size | What's wrong | Picture |
| --- | --- | --- | --- | --- |
| 4 | Battle Tower lobby | small window | The town chat's box is see-through but lies over the clerk, so clicking him does nothing. We found no way to start a climb at this size. For a guest, clicking the desk's sign opens the sign-up page. **Being fixed.** | [small window](found/04-small-window-900x700.webp) |
| 9 | Boss raid, and a Battle Tower floor with a party | small window, and any computer window up to 1099 px wide | The crowd's list lies over the God King's words. With a party or online, the chat beside it is also cut by the window's right edge. At 1024 to 1099 px a party's chat is almost all off the window, and its list shows only the position numbers. **Being fixed.** | [small window](found/09-small-window-900x700.webp), [1024 px wide](found/09-computer-1024x768.webp) |
| 24 | Boss battle, raid and Battle Tower, in a computer window 1100 to about 1320 px wide | none of the nine; it happens when you make the window a little narrower than a laptop's screen | At 1100 px the board shrinks from 536 px to 320 px, and in a raid or a party the chat disappears. The bottom half of the window stays empty. A window one pixel narrower has the bigger board. **Being fixed.** | [1100 × 800](found/24-computer-1100x800.webp) |
| 29 | Boss raid against Timber, whom only admins can meet for now | small window, tablet across, and computer windows up to 1208 px wide, a little on laptop | The row of pieces he is building lies over "Move 3" and "Strikes after this move", so you can't read them. At the small window the last piece is cut by the bar's right end. | [small window](found/29-small-window-900x700.webp) |
| 7 | Boss battle, while the God King strikes or plays a move | phone, big phone | He raises his sword in front of your clock for about 4 seconds each time (measured on `5f49cace`). On the big phone it hides the "0:" completely, so "0:59" reads as "59" with less than a minute left. With minutes on the clock, the minutes can't be read. On the phone only the left edge of the first number is covered and the time can still be read. On the small phone the flame's tip touches the last number and hides nothing. The God Queen's sword never reaches the clock. **Being fixed.** | [big phone](found/07-strike-big-phone-430x932.webp), [phone](found/07-strike-phone-390x844.webp); a move played: [big phone](found/07-big-phone-430x932.webp), [phone](found/07-phone-390x844.webp) |
| 8 | Boss battle and Battle Tower matches | tablet | The God King and your pawn are smaller than they are on an ordinary phone, beside a board almost twice as big, and his menu is as small as on a phone. | [tablet](found/08-tablet-768x1024.webp) |
| 11 | The game review on the results page | tablet | The board is 260 px wide on a 768 px screen, smaller than on any phone. The line over it is cut ("best e…"), and the board runs past the bottom. **Being fixed.** | [tablet](found/11-tablet-768x1024.webp) |
| 12 | 1 v 1 match | small phone | Short names are cut: "Ann Stills" shows as "Ann…". **Being fixed.** | [small phone](found/12-small-phone-360x640.webp) |
| 21 | Boss raid, just after the crowd's move | phones, small window | The line under the board is cut before it says which move was played: "3.8 not counted · opening · Crowd p…". **Being fixed.** | [phone](found/21-phone-390x844.webp) |
| 22 | Boss raid | tablet across, laptop, Eric's laptop, desktop | "The crowd" list cuts most names to about seven letters, and there is empty room between the columns beside them. **Being fixed.** | [Eric's laptop](found/22-eric-laptop-1536x730.webp) |
| 23 | Battle Tower floor with a party | small phone | The players' list shows only the first letter of most names ("B…", "T…"), and the heading "PLAYER" is cut. **Being fixed.** | [small phone](found/23-small-phone-360x640.webp) |
| 26 | Boss raid and 50 v 50, when you come back to a match in the same turn | seen on the phone in the raid; the cause is the same at every size | The count of players who have picked starts again from 0. After a reload it went from "44/50 picked" to "0/50 picked", then climbed again. | none, it is a moment |
| 27 | Boss raid against Grex, once his ultimate is under way | small window, and computer windows up to about 1180 px wide | At the small window the row of rockets left is only 86 px wide for 24 rockets, too small to count. In wider windows the rockets' tops touch "Move 3". From 1100 to 1150 px it is smaller still: 20 px wide at 1100. | [1099 × 700](found/27-computer-1099x700.webp) |
| 28 | Boss raid against Boingo the Clown | small phone | His name is cut to "Boingo the Clo…" while the bar says "Strikes in 3 moves". On a 320 px phone, "Strikes after this move" cuts six names: Wrangler, Chandy, Don Dough, Smudgy, Moo & Moon and Boingo. | [small phone](found/28-small-phone-360x640.webp) |
| 30 | The Last Stand, with the God King or any champion | phones, small window | The line under the board is cut twice: "Your chances 53% → 47%" loses its end, and so does which move is taken back ("He takes the blow! · h4…"). | [small phone](found/30-small-phone-360x640.webp) |
| 13 | 50 v 50 match | tablet across, laptop, Eric's laptop, desktop | Longer names in the list are cut though there is room beside them. **Being fixed.** | [Eric's laptop](found/13-eric-laptop-1536x730.webp) |
| 15 | Squads, while you watch | small window | The settings gear is in the middle of the top edge, away from the corner. **Being fixed.** | [small window](found/15-small-window-900x700.webp) |
| 5 | Battle Tower match | small phone, and phone with a party | The hearts at the top touch the floor number, and with a party they lie over it. **Being fixed.** | [small phone](found/05-small-phone-360x640.webp) |
| 6 | Boss battle, as a Last Stand begins | big phone | A short opening line from the God King jumps left for about a tenth of a second, and its first letter is off the screen. **Being fixed.** | [big phone](found/06-big-phone-430x932.webp) |
| 50 | 1 v 1 match, in dark only | all nine | The black player's pawn beside the name is black on an almost black page, so you can hardly see it. White's is fine. | [laptop](found/50-laptop-1366x768.webp) |
| 58 | The Hidden Boss's fight, as he talks | phones | His longer lines end in "…" and you never read the rest: "It made me mad that they thought they could get…". 18 of his 88 lines are cut on the small phone, 7 on the phone and 3 on the big phone. | [small phone](found/58-small-phone-360x640.webp) |
| 59 | Two boards at once, as you pick a board for the champion's move | small window | "Tap the board she plays on." is cut at both ends, under both boards. | [small window](found/59-small-window-900x700.webp) |
| 60 | Two boards at once | small window | "Move 1" lies over the minion's name in both bars: "Ginger", "Grex". | [small window](found/60-small-window-900x700.webp) |
| 61 | Squads, Mercenary: the list of squads at the left | Eric's laptop, desktop | **Fixed on #1669.** Who a squad plays is cut: "Round 2 · v Bisho…". There are 30 empty pixels to the right of the clock. | [Eric's laptop](found/61-eric-laptop-1536x730.webp) |
| 62 | Squads, the bracket at the right | tablet across, Eric's laptop | **Fixed on #1669.** The last round's heading is cut: "Final · Team v…". The other two fit. | [Eric's laptop](found/62-eric-laptop-1536x730.webp) |
| 48 | A boss battle, after a boss's last ultimate: seen with Chub & Chirp | small window, tablet across, all computers | His rage bar goes away and his name and level drop 6 px. On phones they stay in place. Most bosses keep the bar, empty and dimmed. | [laptop, before and after](found/48-laptop-1366x768.webp) |
| 63 | The Holiday Dungeon, leaving the fight with Santa | all nine | The questions' words are wrong. "Leave the match?" says "You'll go home, and your seat is freed.", but you land back in the maze and Santa has won. After the first move, "Resign?" says "It goes on without you", and the end page says "Out in 1st place of 1. The match goes on without you.", though you were the only player. | [phone, before and after](found/63-phone-390x844.webp) |
| 64 | Two boards at once, during the champion's strike | small window | The line under the board is cut: "She strikes! Clock st…" on `claude/layout-battle`. Main cuts "She strikes the boss!" there. | [small window](found/64-small-window-900x700.webp) |
| 65 | Squads, the Relay: the list of who moves next | all but the big phone and the tablet, which weren't looked at this closely | The tails of g, p and y are cut off: "Castling", "Tempo", "Discovery". On the tablet across, the small robots after the names lose the top of their heads. | [small window, three times its size](found/65-small-window-900x700.webp) |
| 49 | 50 v 50 match, for someone whose chat is off | tablet across | "Turn on chat to read." is cut to "Turn on chat to …". On the laptop and wider it fits. | [tablet across](found/49-tablet-across-1024x768.webp) |

### The causes, for the helper who fixes them

Code lines are main's at `0af32cb7`, under `packages/app/src/`. The fixes are suggestions from reading the code. None has been tried.

- **4, the chat over the clerk.** `town/town-chat.css:74` makes the box 500 × 340 on any window from 900 px, and `:69` lets it take every
  click while it shows. It covers 8 to 508 px across and 60 to 400 px down, and the clerk stands at about 312 to 365 across and 277 to 368 down.
  From 1024 px the box is 190 px tall (`:85`), so it ends above him. Smallest fix: the same 190 px for a window of 900 to 1023 px. It would
  end at 250 px, 27 px above his name. The comment at `:80` keeps 340 px there on purpose, so that line changes too.
- **5, the hearts over the floor number.** `tower.css:58` lays the hearts over the title's row (`position: absolute`), so the title leaves
  no room for them, and `tower.css:598` pushes the title 44 px in from the left to center it. In a party your place ("P1/2") takes more of
  the row, so it happens at 390 px too. Smallest fix: on phones, drop those 44 px, so the title starts at the left, and keep the hearts' width
  free at its right end. Letting the title shorten itself would cut the floor number, since that comes last.
- **9, the crowd's list and the chat at the small window.** One cause for both. From 1100 px the box beside the board is the `.side` one, and
  `styles.css:28728` puts it under the Moves box and ends it above the God King. From 900 to 1099 px `components/QuickChat.tsx:776` (or the
  scoreboard alone, when chat is off) draws the phone's box, which that rule doesn't match. It falls back to `styles.css:6324`, which moves it
  right by the God King's width and lets it run down beside him, over his words. In a party `styles.css:29301` moves it 180 px further, off
  the window. The same rule for this box would settle both, but only about 60 px are left there between the Moves box and the God King. So the smallest fix that
  leaves room to read is one box with Players, Moves and Chat tabs in the Moves box's place, as phones have. The 50 v 50 already uses one box at this size (`CROWD_MID`, `styles.css:17424`).
- **11, the small review board on the tablet.** `end-screen.css:1510` gives the board whatever height is left under the result, and never less than
  260 px. At 768 × 1024 nothing more is left. The 1 v 1's page had the same problem until December 13, and `end-screen.css:1529` to `:1538` fixed it
  there by letting the page scroll and giving the board 320 px or more. Smallest fix: the same rule for the boss battle's page.
- **12, the cut names on the small phone.** In a player's strip (`screens/Duel.tsx:338`) only the name can shrink. The pawn, the flag, the rank and the
  clock keep their full width (`styles.css:25000` to `:25030`). Smallest fix: on phones under 380 px, show "0/5" where the rank says "Placement 0/5".
- **19, the figures over the options window.** `styles.css:3682` gives the gear's corner (`.mm-corner`) its own layer, `z-index: 2`, and the window opens
  inside that corner. Its own 65 (`styles.css:2412`) then counts only inside the corner, so everything on the page with a layer of 2 or more is drawn over it.
  Smallest fix: `.mm-corner:has(.mm-scrim) { z-index: 65 }`.
- **24, the small board from 1100 px.** From 1100 px the page has three columns: the players' list, the board, and the moves with the chat. The two side columns keep
  their width, so the board only gets what is left. The height makes no difference: we measured 640 to 1080 px. These are the sizes in px:

  | Window's width | 1099 | 1100 | 1200 | 1280 | 1320 | 1366 |
  | --- | --- | --- | --- | --- | --- | --- |
  | Board in a raid | 536 | 320 | 424 | 504 | not measured | 584 |
  | Chat's height in a raid | 328 | none | 73 | 113 | not measured | 153 |
  | Board in a party of four | 536 | 320 | 424 | 504 | 544 | 584 |
  | Chat's height in a party | 328, mostly off the window | none | 92 | 162 | 162 | 162 |
  | Board in a battle alone | 600 | 424 | 520 | 600 | 640 | 672 |

  The board is as big again as at 1099 px from about 1320 px in a raid or a party, and from 1280 px alone. Smallest fix: start the three columns there, and keep the layout
  for 1024 to 1099 px below it (the many `min-width: 1100px` rules in `styles.css`, with `WIDE_SIDES` in `components/BossCharacter.tsx:825`,
  `WIDE` in `components/QuickChat.tsx:25` and `CROWD_FRAME` in `components/MatchMenu.tsx:44`).
- **25, 27 and 29, the rows in the boss's bar.** On a computer the bar is one short row, 49 px tall, and each boss's own row gets a fixed size there whatever the bar's
  width: `styles.css:20940` (Chub & Chirp, about 420 px), `:29494` (Timber, 252 px) and `:19097` (Grex, up to 198 px). A bar under about 575 px has no room for Chub & Chirp's,
  and Timber's needs about 610. Smallest fix for Grex: let his row use the room under the status as well (`grid-column: 2 / 4`, at the bar's foot). For the other two: smaller
  rows on a short bar. Timber's squares could be about 24 px, at the bar's foot. Chub & Chirp's buttons could keep only their icon and number, as they do under 360 px.
  That alone saves about 85 px, so "Open" would have to go too at the small window.
- **26, the count that starts again.** `progress.ts:19` has `Math.max(0, startsInMs)`. For someone coming back, the turn began in the past, so the bots' times are counted from
  now. Smallest fix: drop the `Math.max`, so the bots who are already done are marked at once.
- **28, Boingo's name.** The bar gives the status its full width and the name what is left (`styles.css:5261`), and "Strikes in 3 moves" is a few px too wide. Smallest fix: his name
  a little smaller at 360 px.
- **30, the Last Stand's line.** `screens/Crowd.tsx:481` to `:503` puts two sentences side by side in one line, about 55 to 70 px too long at 360 px. Smallest fix: on phones and at
  the small window, "Chances 53% → 47%" alone after "??", and "h4 taken back" alone after "Blow taken!".
- **31, the raid's Home button.** The list "Most dangerous players this match" (`screens/Results.tsx:324`) adds about 90 px that a solo battle's page doesn't have. Smallest fix:
  smaller gaps in that column when the list is there, or the two buttons side by side.
- **32, no gear after Squads.** `screens/Squads.tsx:228` draws the gear in the match only. Smallest fix: the same gear at the top right of the end page wherever there is no side menu.
- **20, no gear at the small window.** `screens/Results.tsx:250` hides the gear from 900 px because the side menu has Settings, but the side menu only
  shows from 1024 px (`GAME_MENU` in `components/MatchMenu.tsx:40`). Smallest fix: hide the gear on `GAME_MENU` instead of `MOUSE_LAYOUT`.

- **21, the move that is cut.** `styles.css:11341` shortens the words before it ("3.8 not counted") only on the narrowest phones, and `screens/Crowd.tsx:568` keeps
  "· opening" everywhere else. Smallest fix: use the short words on every phone and at the small window.
- **22, the raid's names.** `styles.css:1520` gives the score, the average, the rating and the clock 170 px in all plus their gaps, so about 75 px is left for a name.
  In our matches the rating column only held a dash. Smallest fix: leave out the average in a raid's list, as the phone's list does.

- **23, a party's names on the small phone.** Your pawn and your friends' pawns stand to the right of the list, so it is about 190 px wide, and the score, the rating and
  the power-ups leave the names about 20 px. In our matches the rating only held a dash. Smallest fix: leave the rating out of a party's list at this size, as the
  narrow list already does (`.mini-tower.narrow`, `styles.css:17044`).

- **33, the walkthrough's light.** `components/Walkthrough.tsx:128` (`boxOf`) measures the button from the screen's corner, but the light is placed inside `.wt-root`, which
  doesn't start there on a tablet. Across, the whole page is moved down (`styles.css:86`). Upright, the column is enlarged by `zoom: var(--tz)` (`styles.css:464`). Smallest fix:
  take away the corner of `.wt-root` and divide by that zoom.
- **34, the words over the logo.** `styles.css:30754` puts the box 16 px from the top and the words above it. Smallest fix: put the words under the box when the box is at the top.
- **35, the bright chat.** `styles.css:9183` (`isolation: isolate`) keeps the locker's windows inside the shop's own layer, and the chat column is drawn after it. Smallest fix: draw these
  windows outside the page, as the profile's and Settings' windows are.
- **38, the shop's cards.** `styles.css:7274` puts four cards in a row from a 1024 px window, but with the friends and chat column there the cards have only 307 px. A price button is at least 96 px
  wide, and so is the crate's picture. Smallest fix: choose two, four or six cards by the room the cards have (`@container shop-cards`, as the six already do), four from about 470 px.
- **39, the street's gap.** `home-art/Pic.tsx:123` and `:124` fill the gap by stretching the picture's outermost column, and that column looks to be the drawing's dark outline. Smallest fix: stretch the
  column next to it.
- **40, the lobby's words.** `components/QuickChat.tsx:598` (`.qhead-sub`). Smallest fix: smaller or shorter words there on computers, on one line.
- **41, the coin bar.** `.shop-head` in `styles.css` has three columns with a 10 px gap, and the third is empty now that the crate page's red ring sits inside the bar. Smallest fix: two columns in the shop.
- **44, "Possible rides".** `styles.css:9252` makes these headings dark purple in light, for headings on the pale page. This one is on the crate's own dark card. Smallest fix: leave out headings
  inside `.crate-room`.
- **45, "Remove Friend".** `screens/PublicProfile.tsx:586`. Smallest fix: smaller words in that button on phones, so each fits on one line.
- **55, the jumping "/ 32".** `screens/Squads.tsx:129`. The 50 v 50's count holds room for the total's digits (`screens/Queue.tsx:368`, a `minWidth` in `ch`); Squads' doesn't. Smallest fix: the same
- **56, the ladder's badge and numbers.** `ladder.css:100`: the W – L column is 58 px wide and "700 – 480" needs about 65 px, so it runs over the 6 px gap to the badge. Smallest fix: smaller text for the W – L numbers and for the rank's line on a phone.
- **57, the banner behind the shop's window.** `styles.css:9262` (in main `750be664`) puts the shop's middle column at z-index 60 while a window is open, over the banner's 48 (`styles.css:24272`). Smallest fix: start that column under the banner, or put the banner above it.
  `minWidth` there.
- **58, the Hidden Boss's lines.** `styles.css:18552` keeps every boss's words to two rows in the bar. `e2e/boss-bar-same.spec.ts` measures every line of the playable bosses, and he isn't one of them, so nobody
  saw it. Smallest fix: smaller words for a line that needs three rows, as the tower's bar has (`tower.css:727`), and his lines in that test.
- **50, the black pawn in dark.** `screens/Duel.tsx:329` and `:333` draw the board's own pawn, whose outline is black too. Smallest fix: a thin light outline round
  `.dv-strip-pawn` in dark.
- **49, "Turn on chat to read."** The words are in `chat-on.ts:16`. The chat beside the board is 4 px narrower there than on the laptop. Smallest fix: slightly smaller words in that field.
- **48, the rage bar.** `chess/src/boss-powers.ts:461` gives no bar once the last ultimate is spent, unless the boss's rules say `spentMeterShown`. Chub & Chirp's
  (`bosses/hopper.ts:436`) don't, and by the code neither do Smudgy's or the Abominable Snowman's. Smallest fix: `spentMeterShown: true` for them, as Timber and seven others have.
- **46, "No event this week".** `events/EventsUI.tsx:432`. Smallest fix: smaller words there, so they fit on one line.
- **47, the empty page.** `App.tsx:3352` draws an empty `ev-page` when the list has loaded with no event in it. Smallest fix: the same Back button as while it loads, with
  "No event this week" under it.
- **36, the three pawns.** `styles.css:31718` shrinks them with `transform: scale(0.85)`, but they keep their full 50 px of room in a 44 px frame, so they sit off center. Smallest fix: a
  smaller width and smaller pawns there in place of the scale.
- **37, the Weekly Cup's boxes.** `.ev-swap` (`events/`, line 243) is a grid whose column grows with its widest line. Smallest fix: `grid-template-columns: minmax(0, 1fr)`.
- **3, windows while scrolled.** `styles.css:83` to `:87`: on a tablet across the body is both what scrolls and what windows are placed in, so they scroll away with the page. Smallest fix:
  let `#app` scroll inside the body.

- **61, the squads' rows.** `styles.css:21593`, `.sq-row-pos` is one line that ends in "…", and Mercenary puts the squad's coins between it and the clock (`.sq-row-top:has(.mc-coins)`). Smallest fix: smaller
  text for the row's place in Mercenary, or "R2 · v Bishops". The empty space after the clock is kept for its red arrow.
- **62, the bracket's headings.** `styles.css:22952`, `.sq-bracket-title` is one line at 11 px in a column of a third. Smallest fix: smaller text, or "Final · Vote".
- **63, leaving Santa's fight** (lines at `73014e09`). `match-exit.ts:50-58`, `exitNote` knows the tower and a party's floor, but not a fight from the dungeon, and it takes any online match for one with other players. Smallest fix: a
  dungeon case ("You'll go back to the maze, and Santa wins this one."), and no "without you" when `m.totalPlayers` is 1, here and on the end page.
- **64, the strike's line.** `screens/Play.tsx:401` on `claude/layout-battle`: "Clock stopped." isn't marked to be left out where there's no room. Line 406, the same words for Boingo, is (`<Extra>`).
- **65, the cut tails** (lines at `73014e09`). `styles.css:30673`, `.sq-to-row` has `line-height: 1`, and the name inside it hides what's outside its box. Smallest fix: `line-height: 1.3` on the name. The row's height is fixed, so nothing moves.

### Seen once, waiting for a second look

These may turn out to be nothing. The next look decides.

- The Battle Tower's "Climb over" page in dark: Hollow is a dark figure on a dark page, so only his purple outline shows.
- Babur's Circus room, phones: the bottom quarter is blank.
- Battle Tower, small phone: as Babur the tiger acts in the boss's bar, the hoops cover part of "59 moves left".
- Battle Tower with Boingo and two other bosses, computers: the box with Boingo's words bobs up and down with the pogo stick as you read it.
- Two boards at once, big phone: the God King's longest line ends 2 px below the screen.
- Two boards side by side, small phone: "Your move on the bottom board" is cut. Someone else saw this one and it is already being fixed.

## 3. What has been checked

| Screen | Sizes | Light or dark | Date | Main | Result |
| --- | --- | --- | --- | --- | --- |
| Handbook, ladder, settings, profile, another player's profile, daily quests, friends, Squads party, locker, tower room | all nine | light | Dec 21 | `c9292c56` | nothing wrong seen |
| Shop, crates, coins window, a crate's page and opening | all nine | light | Dec 21 | `c9292c56` | finding 1 |
| The same, at tablet across and the computer sizes | five | light | Dec 22 | `1ec853db` | finding 1 again |
| Sign-in and terms | all nine | light | Dec 21 | `c9292c56` | finding 2 |
| Home, town and its rooms, Colosseum | all nine | light | Dec 21 | `c9292c56` | waiting for a second look |
| Boss battle with the God King's menu and banner | all nine | light | Dec 22 | `0af32cb7` | findings 7 and 8 |
| Battle Tower floors of two and three | laptop, Eric's laptop, desktop | light | Dec 22 | `2feb16f7` | nothing wrong seen |
| 50 v 50 lobby, match and end page, 1 v 1 queue, match and results, boss battle results | all nine | light | Dec 22 | `0af32cb7` | findings 10 to 14, 16 and 17 |
| Squads party, watching and end page | all but big phone for the last two | light | Dec 22 | `0af32cb7` | findings 10 and 15 |
| The moments in a raid, a 50 v 50, its vote, a 1 v 1 and Squads: the options, the resign question, a full chat, a long name | all nine | light | Dec 22 | `0af32cb7` | findings 21 and 22 |
| The options window on every end page | all nine | light | Dec 22 | `0af32cb7` | findings 19 and 20 |
| Boss battle, 50 v 50, 1 v 1, Squads, tower, with their lobbies, votes and results | all nine | light | Dec 21 | `c9292c56` | waiting for a second look |
| The locker, every tab, five previews and both delete questions; each Close tapped; signed in, friends and chat showing | all nine | light and dark | Dec 22 | `066e1f1a` | finding 35 |
| Every window on home, Friends, your profile and Settings; each Close tapped; signed in, friends and chat showing | all nine; dark at phone, tablet and Eric's laptop | light and dark | Dec 22 | `066e1f1a` | findings 3, 36 and 37 |
| The welcome walkthrough, all 13 steps | all nine | light | Dec 22 | `066e1f1a` | findings 33 and 34 |
| Home, the shop, the locker, picking a boss, your profile, Friends, Settings and the town, signed in, at full size, the top of each page | all nine | light | Dec 22 | `066e1f1a` | findings 38, 39 and 41 |
| The same pages in dark, by comparing where everything is with light | all nine | dark | Dec 22 | `066e1f1a` | nothing moves |
| The same pages with the window resized or the tablet turned while they're open, by comparing with a fresh open | desktop to small window, laptop and Eric's laptop; small window to laptop and desktop; tablet both ways | light | Dec 22 | `066e1f1a` | finding 43; everything else ends up where a fresh open puts it |
| The same pages, the three queues, and every window on home, Friends, your profile and Settings; each Close tapped | computer windows 1024, 1100, 1200 and 1280 px wide | light | Dec 22 | `066e1f1a` | findings 14, 16 and 38; every window fits and closes |
| A Welcome Crate's page, a crate from its page to its prize, a friend's profile, your public profile, and the options over a live boss battle and a 50 v 50 with bots; signed in | all nine; dark at phone, tablet, laptop and desktop | light and dark | Dec 22 | `066e1f1a` | findings 44 and 45; findings 1 and 13 are still there |
| The 50 v 50 and Squads end pages; the 50 v 50 match | all nine | light | Dec 22 | `e1c27eb4`, the match at `01b1e403` | findings 10, 17 and the label of 13 are gone |
| The known-good pictures against the new version | the 49 saved | light | Dec 22 | `01b1e403` | nothing moved |
| A boss battle, a raid, a Last Stand, the 50 v 50 with its votes, the 1 v 1 and Squads, by comparing with light and by eye | all nine | dark | Dec 22 | `76fafa34` | finding 50; nothing moves |
| The end pages: the 1 v 1, the 50 v 50, a boss battle, a raid, the Battle Tower, the dungeon, Squads and the end of a guest's trial | all nine | dark; four of them again in light | Dec 22 | `bdcca811` | findings 51 to 54 |
| The three queues while you wait, signed in, with friends and chat showing | all nine | light by eye, dark by comparing where everything is with light | Dec 22 | `bdcca811` | finding 55; nothing moves in dark |
| The end pages of the 1 v 1, the 50 v 50 (ranked and unranked), a boss battle (with and without a Last Stand), a raid, the Battle Tower (a floor won, a climb over), the dungeon, Squads (and knocked out) and a guest's trial, and the 1 v 1's vote and "Reconnecting…", with the window resized or the tablet turned while they're open, by comparing with a fresh open | desktop to small window, laptop, 1024 px wide, Eric's laptop, small window, desktop; tablet both ways | light | Dec 22 | `bdcca811` | nothing wrong: everything ends up where a fresh open puts it |
| The known-good pictures against the new main | the 49 of the menus and the town; the matches were not looked at again | light | Dec 22 | `bdcca811` | nothing moved; Friends only had other test friends online |
| A boss battle, a Last Stand, a vote, a raid, Squads, the 50 v 50 and the 1 v 1 in play, by comparing with their known-good pictures | all nine; the 50 v 50 not at big phone, tablet, laptop and desktop | light | Dec 22 | `bdcca811` | the board and what is beside it haven't moved |
| A boss battle, a raid, Squads, the 50 v 50 and the 1 v 1 in play, with the window resized or the tablet turned while they're open, by comparing with a fresh open | the five computer sizes; tablet both ways | light | Dec 22 | `bdcca811` | nothing wrong |
| The ladder with 240 players, long names and three-digit wins | all nine | light | Dec 22 | `a38e1d43` | finding 56 |
| The God Queen's Play move on two boards, on each board, a picture every tenth of a second | all nine | light | Dec 22 | `7fa3e37c` | right on both boards; findings 59 and 60 were seen on the way |
| Every line the Hidden Boss says, in his bubble | phones and tablet | light | Dec 22 | `7fa3e37c` | finding 58; the tablet shows them whole |
| Squads played through: the three votes, a Relay turn, the cheat lines, the options, the resign question, being knocked out, the Mercenary shop and its match, the final and its results | all nine; phone, tablet across and Eric's laptop in dark | light, dark | Dec 22 | `73014e09` | findings 61 and 62 |

### The known-good pictures

They are in `good/`, a picture and the places of its main parts for each. A picture is there only if someone looked at it at full size and saw nothing wrong. All are light and show the top of the page.

| Screen | Sizes | What's missing |
| --- | --- | --- |
| Picking a boss, Friends, your profile, Settings, the town | all nine | |
| Home, the locker | all nine | |
| The shop | all but tablet across and laptop | those two, until the rest of finding 38 is fixed |
| The queues, while you wait | all nine | in the 1 v 1's, the puzzle and which side it shows change from run to run |
| A boss battle, as the boss thinks | all but the tablet and the small window | the tablet until finding 8 is fixed; the small window's empty bottom third is still waiting for a decision |
| The 50 v 50, as you pick | phones, tablet, small window | the wide sizes, until finding 13's names are fixed |
| The 1 v 1, as you pick the speed | all but the small phone and the phone | finding 12: a 16-letter name is cut on the phone too |
| Squads, the tower | none | Squads' test page shows two buttons players never see, so its picture has to come from a real match |
| Computer windows 1024, 1099, 1100, 1199, 1240 and 1299 px wide, 700 px tall: home, the shop and its three other tabs, ladder, friends, events, profile, settings, Handbook, the town, the maze, the 1 v 1 queue, two boards, and the end pages of a boss battle, a raid, a tower floor, a 50 v 50, a 1 v 1 and Squads | six widths, plus a maze pair at thirteen windows from 900 to 1299 px | light | Dec 22 | `5f49cace` | nothing cut, covered or past the edge |
| Ten scenes picked at random: a champion's opening, a 1 v 1's countdown and lost division, the end pages of the dungeon, a tower floor and a ranked 50 v 50, and the Gold Forge's five pages | all nine | light | Dec 22 | `5f49cace` | nothing wrong seen |

## 4. What's next

1. Every new thing before it goes live. First is the last version of `claude/layout-battle`: it fits the words under the board in code (`watch-standline` reads that too),
   keeps the God King's sword behind the clock on phones (finding 7), and touches findings 6 to 8, 21 to 23, 30 and 48. An early look at `a2416dcd` found the
   blunder's line whole on the three phones, the small window and two boards. The line after it, "The God Queen has fallen · She leaves you ×3" under a board, and
   the exd8=Q+ line on two boards on Eric's laptop still need a look.
2. "You have a game in progress": once its last line is fixed, "count." isn't alone any more (`watch-forfeit`).
3. Findings 59 and 60 on `claude/layout-battle`, which fits the words under two boards in code.
4. The matches against their known-good pictures again, once the battle screens' fixes are live, and new good pictures of them.
5. The page where you start Squads (its options and matches are done).
6. The screens our tools can't reach yet: a 1 v 1 watched from a town table, a 50 v 50 watched after you're cut, the Hidden Boss's rooms, Auto Chess, the dungeon with
   Santa, the claw machine, the Weekly Cup, the side menu's windows, the welcome crate and the page where you pick a boss.
7. Five random spots, different ones than last time (section 3 lists the ten already seen).

## New things checked before they went live

| What | Where | Date | Answer |
| --- | --- | --- | --- |
| Squads' list and bracket at the sides, "SD" in the list, and the bot's loading card | PR #1669 (`claude/layout-fixes-6`) at `ddebe5bc`: the Relay, the Mercenary shop and match, the final and the results at all nine sizes, light; the final and Mercenary at five sizes, dark; Mercenary in sudden death at all nine, light; the bracket on the tablet across, Eric's laptop and the desktop; the loading card with a black and a white pawn at all nine, dark, and at three, light | Dec 22 | Fine to go live. 61 and 62 are fixed, "SD" leaves who the squad plays whole, and the black pawn has a light outline. New, but in today's game too: 65. |
| The words under a boss battle's board, the battle screens' findings, and bigger figures on an upright tablet | PR #1668 (`claude/layout-battle`) at `cae86daf`: every match at all nine sizes, light and dark; two boards at all nine, light and dark; the Last Stand with its longest words, the Strike and Play a move on two boards, all nine, light; the God King's sword on phones and the tablet; five bosses' bars at six sizes; tower floors, and a party's floor, at four sizes, light. At `082df1c0`: short lines in a boss's bubble, all nine | Dec 22 | Fine to go live. 5, 7, 8, 21, 22, 23, 29, 30, 48, 59 and 60 are right on the branch, and "Gotcha, gingersnap!" is one row on the tablet across. Two small things stay open and aren't worse than today: 64 (new), and 28, which the branch doesn't touch. |
| Each champion's own effects in the shop's preview, and the bosses' words about the champion | Branch `claude/champion-words-preview` at `be07061a`, all nine sizes, signed in with friends and chat showing: Strike, Play a move and the Last Stand of seven champions in light, Reina and the Baboon in dark; Close tapped; the opening's strike of all eight on the three phones; the Ninja's, the God Queen's and the Storm Wizard's words in a solo battle; every line of the Hidden Boss with the Storm Wizard | Dec 22 | One thing first: the Hidden Boss's lines with "Storm Wizard" in them end in "…" [on the phone](found/new-champion-words-storm-wizard-phone-390x844.webp) and the small phone (finding 58 is the same, for his other lines). The rest is fine. Nobody is cut off by the stage any more, no weapon leaves a phone's screen in the opening, and the champions' words no longer hop with their heads. The tab takes about 0.65 s longer to open. |
| "This screen didn't load" for Chess Town and the Colosseum | Branch `claude/small-fixes-dec22` at `e301606f`, and again at `e1cb46e3`, both at all nine sizes, light and dark, signed in with friends and chat showing; the code file and the style file refused; resized and turned while open; Try again tapped | Dec 22 | Fine to go live. In the second version only the small phone's title changed: "This screen / didn't load", two even lines. |
| "Leave the dungeon?" with the forfeit question and the kept fight's card | PR #1653 at `a8cd457d`, small phone, tablet across and Eric's laptop, light, signed in; Back, the back gesture and Escape at each, every frame read | Dec 22 | Fine to go live. There are never two questions at once, and only the maze's own view moves, with your pawn. |
| The champion shop's last version, and every pop-up that shares its window | PR #1605 at `8dae8436`, all nine sizes and a tablet across at 1180 × 820 and 1366 × 1024, light and dark, with and without the maintenance banner: the tab with six champions, the buy window and its error, "Your new champion", the odds, six previews, the Last Stand, the top tabs from 1024 to 1240 px, the Locker's nine tabs; three windows resized while open. The shop's, locker's, reward's and notices' pop-ups at four sizes against main `750be664` | Dec 22 | Fine to go live. Without a banner every pop-up is exactly where main has it. Under a banner each is whole and closes. Not seen under a banner: the scoresheet window. Finding 57 was there before. |
| Your own pawn, made once at its biggest and only shrunk | Branch `claude/pawn-true-size` at `c35a21ec`, against main `a38e1d43`, all nine sizes, light: on foot with the parrot, a tall hat with a cape and staff, the shopping cart and the Riding Chirp, at every zoom beside another player in the same outfit; running (not the tall hat); resized and the tablet turned (cart, tall hat); in and out of the Battle Tower and in the maze (cart, tall hat). Dark with the tall hat only, at small phone and Eric's laptop | Dec 22 | Fine to go live. He stands where he stood, within 3 px of the same size, with his name over his head and nothing cut. No line at the edges of the town at 1536 × 730. The Battle Tower was the only building checked. |
| Layout fixes 4: findings 38 and 51 to 54, and the ladder on a tablet across | PR #1654 at `a50e9093`, all nine sizes, light and dark: nine end pages, the shop, the ladder with 240 players, the longest names and 16 W's, the ban page; resized six ways; the shop's cards also at nine widths from 900 to 1920 px | Dec 22 | Fine to go live. All of them are fixed. Only a name of sixteen W's still ends in "…" in the best player's line and the chart at 360 and 390 px, as its note says. |
| The Baboon and the Bunny | Branch `claude/champion-baboon` at `8a9b9f8e`, all nine sizes in light: the opening, the shop's tab, the odds, the preview, Strike, Play a move, his "can't", the Last Stand on both edges of the board, and each one's longest lines alone, in a raid, in the Battle Tower and on two boards. Strike and Play a move in dark at four sizes, alone and in the tower | Dec 22 | Fine to go live. Neither leaves the window. For the director to decide, the same for the God King: with four players in the Battle Tower on a phone, a long line [covers the lower half of your pawn and two or three rows of the table](found/new-tower-bubble-small-phone-360x640.webp) while it's up. |
| "Leave the dungeon?" from Back and the back gesture | Branch `claude/dungeon-in-the-frame` at `b2c25c0b`: over the maze, the big map and the wall of ice, on the three phones and both tablets, light and dark, and the laptop in light; with the end card up; coming in from the town at four sizes | Dec 22 | Fine to go live. Stay keeps the map or the wall's card open. With the end card up nothing asks. The map button is now greyed while a page is open. |
| Findings 44 to 47, the Squads end page and both lobbies | PR #1650 at `5c841219`, after its merge with main, all nine sizes, light and dark; the sign-in page and the raid and 50 v 50 end pages again too | Dec 22 | Fine to go live. 44 to 47 are fixed. 37 and 40 still show on this branch: 40's fix is on `claude/layout-windows`. |
| The Holiday Dungeon in Chess Town's frame | PR #1649 at `4c83c175`, all nine sizes and 2000 × 1030, light and dark: loading, the maze, a picked token, the big map, both questions, the wall of ice, the golden present, the end, Santa's bubbles, a lost fight's line with the longest name, the pages opened from the side menu, and the way from the town to the maze, a fight and back. Resized six ways | Dec 22 | Fine to go live. The side columns stay in place from the town to the maze in every frame. Three small things: with a page open over the maze, the right column's map button opens the map behind that page, where you can't see it; Escape doesn't close the big map; and when the window crosses 1024 px, an open map or "Start over?" closes (the run is kept). |
| Champions for coins: "Loading champions", the shop's tab, the odds, the preview, the buy window and its answers, the opening with Use and Done, and the locker's Champions tab | PR #1605 at `50f36ef2`, all nine sizes, for the Storm Wizard, the Ninja, Reina and the Goose in Stained Glass. Light and dark; the odds and the moves in the preview in light only; the tab, odds and preview resized eight ways | Dec 22 | Fine to go live. One small thing, already seen with the Storm Wizard: in the preview's Last Stand, the top of Reina's scepter is cut off by the stage's edge for a moment on the three phones, up to 31 px ([big phone](found/new-1605-reina-big-phone-430x932.webp)). |
| Findings 3, 33, 34 and 36 to 42 | Branch `claude/layout-windows` at `d923adda`, all nine sizes, light and dark; the shop also at 13 window widths; on the tablet across, windows opened from a scrolled page, the board, the town and the matches (the last three, and the walkthrough in dark, at `70902e1b`) | Dec 22 | Fine to go live. All ten are right. For 42, only the pawn was seen, not a hand-drawn icon. |
| The 50 v 50 lobby's chat between 1024 and 1199 px | Branch `claude/layout-pages` at `4dfd14c5`, from its picture; then built together with the branch above, at nine widths from 1024 to 1280 px, light | Dec 22 | Fine to go live. With both, the chat's line is two short lines up to about 1100 px and one line from there. |
| Layout fixes 2: the menus and the end pages | Branch `claude/layout-pages` at `6d266c4b`, light only. The options window on ten end pages, sign-in at 17 windows, the 1 v 1 queue at 17 windows, every shop pop-up and the crate page, names with long points, the 50 v 50 and Squads queues at six sizes, and the board's place against today's game at seven windows. | Dec 22 | Not yet: one thing to fix. On a tablet across, the Squads queue is squeezed into a narrow strip and its words run under "Exit" ([picture](found/new-layout-pages-squads-queue-tablet-across-1024x768.webp)). Today's game doesn't do this. The newer version `7840f252` still does. Its smaller sign-in logo fits its column at 900, 960 and 1023 px. Everything else is fine. |
| Coming back after a lost connection | PR #1630 at `dcb6794c`, light only. "Reconnecting…" at phone and laptop. The board and what's beside it against today's game: the 1 v 1, the 50 v 50 and Squads in play at seven windows, and the 1 v 1's win page at eight. | Dec 22 | Fine to go live. Everything sits where it did. A second lost connection in the 50 v 50 on the phone wasn't seen, and neither were the 50 v 50 and Squads end pages. |
| Three champions: the Storm Wizard, Reina and the Goose | PR #1635 at `faf8fc51`, which holds all three. Last Stands on the a- and h-files at all nine sizes. Strike, Play move and "no charges" in a raid and on a tower floor, with the corners, at small phone, phone, small window and laptop. The shop's tab and preview at eight sizes. Light only, and no party of four. | Dec 22 | Fine to go live, once the branch with the silly champions' words is in too. Without it, the Goose's words jump 48 px to the right during his Strike and cover your pawn ([small phone](found/new-1635-goose-words-small-phone-360x640.webp)). With both merged, they stay in place. One small thing: in the shop's preview, the top of Reina's wand is cut off for a moment in her Last Stand, on phone, big phone and both tablets ([phone](found/new-1635-reina-wand-phone-390x844.webp)). |
| Chub & Chirp's bar | Branch `claude/chub-bar` at `83e251e9`, 20 windows from 320 × 568 to 1920 × 1080, with each power's explanation opened; 17 other bosses at 320, 360 and 1100 to 1208 px; light only | Dec 22 | Fine to go live. It also takes "Move 100" off Grex's name at 1100 px. |
| The shop's Champions tab, its odds and the preview | PR #1606 at `91326da9`, all nine sizes, light and dark, resized eight ways | Dec 22 | Fine to go live. One small thing: in the Last Stand preview, the tip of the Storm Wizard's staff is cut off for a moment at the top of the leap, on phone, big phone and both tablets ([phone](found/new-1606-staff-phone-390x844.webp)). Eight champions were tried by copying the two that exist. Reduced motion wasn't checked. |
| The champion opening | PR #1615 at `bf5dd0f6`, all nine sizes, skipped at five moments, resized six ways, reduced motion; dark at phone and Eric's laptop only | Dec 22 | Fine to go live. It shares finding 3 with the crate opening. Bunny and Reina weren't on that branch yet, so they still need a look. |
| The locker's Champions tab, and the other seven locker tabs | PR #1605 at `21501e0c` (and `c41a843d` before it), all nine sizes, light and dark, resized nine ways, with the Outfit tab at 17 widths | Dec 22 | Fine to go live. Two small things: the Storm Wizard's name is smaller than the names beside it on the tablet, small window, Eric's laptop and desktop, and "Get champions" runs straight into "Champions aren't on sale yet." |
| The bosses talking to each other in the Battle Tower, and the clerk's lines | PR #1618 at `2df7780a`: the bosses at all nine sizes, all 378 lines on the phones and the upright tablet, the clerk at all nine; light only | Dec 22 | One thing to fix first: on a floor of three with Grex in front, his head covers the words of the boss speaking behind him, on the wide sizes ([Eric's laptop](found/new-1618-grex-eric-laptop-1536x730.webp)). Every line fits on the phones. The small window's floors have since been run too, and nothing is covered there. |
| The same, a second look | PR #1618 at `db9c34f9`: floors of three with Grex in front and beside, and Boingo's floors, on the three wide computer sizes and the two smaller phones | Dec 22 | Fine to go live. The problem above is fixed: every line can be read whole. Boingo's box still bobs with the pogo stick on floors of three, up to 31 pixels on the desktop; the live game does the same. The big phone, both tablets and the small window were not looked at again on this version. |
| The fixes for findings 10, 13 and 17, with the queue, the power-up row and the first-match tips | Branch `claude/play-fixes-layout` at `bfbead78`, all nine sizes and 1280 × 720, light; dark on two phones and Eric's laptop | Dec 22 | Fine to go live. One small thing, since fixed: in a 1 v 1, the box under the move list still said "White is voting" with "0/1". |
| The same branch's last version: the queue page, and the box that says the other side is choosing | PR #1620 at `ba1e8e47`, all nine sizes, 1280 × 720, 320 × 568 and 390 × 664, light | Dec 22 | Fine. The queue never scrolls and its seats stay in place. At 320 px only, the box makes the rows about 12 px wider while the other side chooses. |
| The Ninja's own effects: Play move, Strike and the "can't" pose, and the God King's effects at tablet across | PR #1621 at `55701838`, then the fixed pose at `8be2f7d3`, all nine sizes, light, in a solo boss battle, a raid and the tower; Stained Glass in the solo battle | Dec 22 | Fine. The first version's nunchucks were cut by the edge of the small window ([before](found/new-1621-ninja-small-window-900x700.webp)), and that is fixed. Also, the God King's effects land on the right square at tablet across. |
| A silly champion's noise with plain words under it, seen with the Baboon | PR #1627 at `f37fc1bc`, all nine sizes, light, in a solo boss battle, a raid, the tower, a party of four and two boards | Dec 22 | Fine. The words are always whole, and the box is never taller than the God King's longest one. On phones and tablets the longest tip shows without the noise. |
| The small window's raid and party, last version: a row of their own under the board for the players' list and the chat | PR #1626 at `9b3333b3`, windows from 900 × 600 to 1099 × 900, and a raid and a party on the small phone and the phone, light; the boss's bar with 19 bosses, in solo raids | Dec 22 | Fine. The list, the chat and Send are whole at every width, "Move 100" stays clear of the longest name, and the hearts are clear on phones. Findings 25, 27 and 29 are older than it. In windows under 700 px tall the board is smaller than before, so those three get a little worse there. |
| "Reconnecting…" and "Your move." | Branch `claude/play-fixes-connection` at `f2915255`, all nine sizes, 320 × 568, 1023 × 700 and 1099 × 800, light: the queues, the votes, the turns, the raid's opening and the cut page | Dec 22 | Fine. The words are always whole, in a line that was there already, and nothing else moves. Finding 26 shows when you come back. |
| A raid and a tower party in a small computer window, the tower lobby's chat, and a party's hearts on phones | Branch `claude/small-window` at `2c129c02`, windows 900 to 1024 px wide at several heights, three phones, light; Floor 12 on two phones | Dec 22 | The final answer is in the row above, for the newer version. The list, the chat and the clerk are right from 900 to 1023 px. Two things to fix: in a window 640 px tall or less, a long boss name runs into "Move 1"; and at 360 px on Floor 12 the hearts cover part of the "2" when the admins' trophy button is there ([small phone](found/new-hearts-floor12-360x640.webp)). |
| Two boards at once in the maze, looking like a normal minion's fight | PR #1658 at `569c9c28`, all nine sizes, light and dark; its fixes at `d2fd3763`, all nine sizes, light | Dec 22 | Fine to go live after two fixes: in a Last Stand both minions vanished for about 2 s, and on an upright tablet the God King's menu ran 29 px past the window. Small and left as they are: "Your chances 53% → 50%" loses its end under a board at 1536 × 730 and 900 × 700; his menu is half as wide as in a normal fight on computers; on an upright tablet the minion's bubble covers the two figures on the board in the Last Stand. |
| The fixes for findings 18, 35, 55 and 56, and the town keeping one frame across 1024 px | PR #1657 at `be4b7a93`: the ladder, Squads' count and "Open this crate?" at all nine sizes, light and dark; a tablet turned and a window crossing 1024 px in the street, the shop, the profile, the ladder, the big map, the gate, the tower, the maze, its map and a maze fight, light | Dec 22 | Fine to go live. The town no longer starts over, so 43 should close with it. Small, and not from this PR: the maze's big map left open while the window shrinks to 900 × 700 is about 5% smaller than one opened there. |
| The God Queen, a champion | Branch `claude/champion-god-queen` at `0627b88a`, light at all nine sizes: Strike, Play move, "can't", the Last Stand on both edges, her longest lines in every mode, the Hidden Boss's fight by its solo test link, the opening, the preview, the odds, the Locker. A raid's and the tower's Strike and Play move at three sizes; dark at five | Dec 22 | Fine to go live. Her sword never touches the clock in a Strike or a Play move, and she never passes a side or the bottom of the window. Not seen: her on the new two boards of PR #1658. |
| The Welcome Champion Capsule | Branch `claude/champion-capsule` at `377ed61f`, all nine sizes, light and dark, with 0, 48 and 96 px of bars; the shop's, the Locker's, the reward and the notice windows under the real maintenance banner at six sizes, light | Dec 22 | Fine to go live. The banner's words show behind an open window, so 57 is fixed there. No window was tall enough to scroll. |
| The God Queen again: the capsule's odds with seven names, her on the two boards, and no drawn shadow under any champion | Branch `claude/champion-god-queen` at `217e06fe`, all nine sizes, light; the shadow at four sizes, light and dark | Dec 22 | Fine to go live. Not looked at: Play move on two boards. |
| The two boards' last differences from a normal fight | PR #1665 at `7de50f48`, all nine sizes, light and dark; its fixes at `740b6b66`, all nine sizes, light | Dec 22 | Fine to go live. On phones the minion's line covered him and the king when the blunder landed on the fifth rank; now it covers neither, on both boards. The Last Stand's lines are whole in a normal fight and on two boards. One rare line is left: on Eric's laptop, on two boards, a promotion with check is cut by 6 px. Sent to `claude/layout-battle`. |
| "Forfeit your game in progress?" over the dungeon, and no confirm ending in one word | Branch `claude/small-fixes-dec22` at `6f1ff61d`, all nine sizes, resized and turned while open; light at six, dark at four | Dec 22 | Fine to go live. The card "You have a game in progress" still ends in "count." alone. |

## 5. Fixed, and "looks odd, but Eric chose it"

- **The mirrored copy of the page behind the options window, tablet across: not our game.** An empty test page with only a blur on it does the same in our test browser when the page is
  drawn wider than the screen and scaled down, which is how the tablet across works. The same window without the scaling is fine. We can't try a real tablet here.

**Fixed, and seen right on main at `5f49cace` (December 22):**
- 18, the Battle Tower's climb that didn't start in a window made small. The fight now starts on time.
- 35, the friends and chat column over the locker's dimmed page, and 57, the maintenance banner's words behind a shop window.
- 38, the last pixels of the shop cards' price buttons. They're centered at nine window widths from 1024 to 1920 px.
- 43, the town starting over when a tablet is turned.
- 51, the long names on the 50 v 50's podium, 52, "20%" alone on a line after a Last Stand, and 53, the "Climb over" words under the gear.
- 54, "Your guest trial has ended." on the tablet across. It's in the middle now.
- 55, "/ 32" jumping in the Squads queue, and 56, the ladder's badge over three- and four-digit wins and losses.

**Fixed, and seen right on main at `bdcca811` (December 22):**
- 1, the side menu that disappeared on a crate's page, and 44, the dark heading on a Welcome Crate's page.
- 2, the sign-in page's picture on the small window.
- 3, windows opened from a scrolled page on the tablet across. The shop's buy window and a crate's opening were looked at again.
- 14, the small puzzle board in the 1 v 1 queue, and 16 and 40, the 50 v 50 lobby's chat.
- 19, 20 and 32, the options window and the missing gear on the end pages, and 31, the raid's "Home" button below the window.
- 33 and 34, the welcome walkthrough's light and its "Tap anywhere to continue".
- 36, the pawns of "Squad Up", 37 and 46, the Weekly Cup's window, and 47, the empty Events page.
- 39, the black gap in the Chess Town button, and 41, the shop's coin bar.
- 42, the pawn beside "Draw", and 45, "Remove Friend" on two lines.
- 38, all but its last few pixels, which stay in the list above.

**Fixed, and seen right on the live version (`e1c27eb4` or the one before it, `01b1e403`):**
- 10, the side menu moving in on the 50 v 50 and Squads end pages.
- 13, its first half: "YOUR POINTS" sits level with the labels beside it. The cut names are still open.
- 17, the power-up buttons over the arrows beside them.
- 25, Chub & Chirp's counts over his picture and his health. Looked at from 360 to 1366 px.

**Looks odd, but it was decided:**
- Boss battle, small window: the board is 400 px and the bottom of the page is empty (`docs/decisions/2026-12-22-small-window.md` keeps that size).

**Looks odd, but Eric chose it:**
- "Tap here to type" and "Click here to type" in the town are very faint, and hard to read over a roof (November 12).
- The "?" tile where you pick a boss is smaller than the others on phones and tablets (October 29).
- Tablet across has black bars above and below the game (December 13).
- Home, the shop and the other pages have empty room on both sides on a computer (December 2).
- The Colosseum's flat board is small on a phone (December 2).
- The end pages with little on them sit in the middle of the screen (December 2).
- A boss, the God King or your pawn may stand over the board or a menu (November 4). Only the window's edge may not cut them.
- In a 1 v 1 the side menu starts 15 to 102 px in from the window's left edge, so that it is as far from the board as the chat is (his column rule in `docs/rules/eric.md`).
- The very small phone may use smaller figures and tighter gaps than the other phones (December 6).

**Already known, being fixed:** the God King's strike lands two squares low on tablet across (right on PR #1621, not live yet). "Turn on chat" stays bright over a dimmed shop window.
