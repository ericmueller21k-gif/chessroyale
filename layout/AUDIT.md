# The layout audit

A helper goes through the game's screens at every size we use and writes down anything that is cut off, covered, squeezed or in the wrong
place. It only looks. Fixes are made separately. This page is updated as it works.

**Last update:** December 23, 2026 (02:49 UTC), sixth shift. 70, 71 and 72 seen fixed on main. Eight new findings (76 to 83). Nothing is waiting for a second look. Newest main checked: `6b1dd7c0`.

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
| 24 | Boss battle, raid and Battle Tower, in a computer window 1100 to about 1320 px wide | none of the nine; it happens when you make the window a little narrower than a laptop's screen | At 1100 px the board shrinks from 536 px to 320 px, and in a raid or a party the chat disappears. The bottom half of the window stays empty. A window one pixel narrower has the bigger board. **Fixed in #1679,** not on main yet. | [1100 × 800](found/24-computer-1100x800.webp) |
| 83 | Squads on a phone after Round 1 (Relay), while others still play: your squad is through, or it's out and you tap "Watch the bracket" | the three phones and the upright tablet; the other five are right | The card and the bracket are drawn up into the board. **Out:** "Queue again" and "Home" are behind the board. On the big phone you see their lower half, on the other three you can't tap them. **Through:** the card that says so is hidden, on the phone all of it. The bracket's first rows lie over the « » arrows and the team clocks, and nothing scrolls. It stays so until a Round 2 match begins. **Being fixed** (`claude/squads-after-relay`). | [out](found/83-three-phones.webp), [through](found/83-through-three-phones.webp) |
| 73 | Battle Tower with a party, when the boss is Babur | none of the nine; a window about 1100 × 800 (1098 × 800 on main, 1100 × 800 too once #1679 is in) | His board is 536 px where every other boss's is 496. The crowd's list below it shows one player of four, and the chat no whole line. | [1098 × 800](found/73-computer-1098x800.webp) |
| 74 | 1 v 1: the names beside the board | the three phones | A name of 16 letters is cut once ranks and points show. At 390 px, "Maximilian Wolfe" beside "Transcendent – 2200" is "Maximi…". The computer windows are fixed in #1685, and phones come later. | [phone](found/74-phone-390x844.webp) |
| 75 | Boss battle against Puddles the Gardener | the three phones | The box with his words covers the bottom half of "Seeds 6" in his bar. It comes back when he's done talking. | [phone](found/75-phone-390x844.webp) |
| 79 | Nine bosses' houses in Chess Town, as you come in: Big Boy's Crib, Alfil's Pyramid, Smudgy's Art Gallery, Puddles' Botanical Garden, Wrangler's Stall, Folio's Folded House, Babur's Circus, Dash's Kicks, Birdie's Station | all nine on phone; the first seven on Eric's laptop too; Babur's also on small phone, big phone, tablet and small window | Your pawn arrives behind the door. All you see is its name, or the tip of its head, until you walk away. It's fine at Ginger's, Grex's, Hollow's, Moo & Moon's, Chub & Chirp's, Sawyer's, Boingo's, Timber's, Chandy's and Don Dough's. Jefferson's wasn't looked at. | [Eric's laptop, the first seven](found/79-eric-laptop-1536x730.webp) |
| 76 | The players' list in a 50 v 50, a raid and a tower party, once a player has picked | tablet across, both laptops and desktop in all three; small phone in all three; small window in the 50 v 50; big phone in the party | The green check after the name takes the name's room. On those computer sizes every name is whole before the pick, and names of about 13 letters or more are cut after it: "Halloween H…", "Caro-Kann K…". Your own too: "Maximilian Wolfe" becomes "Maximilian W…". Light and dark. **Being fixed** (`claude/layout-fixes-9`). | [Eric's laptop, before and after](found/76-eric-laptop-1536x730.webp) |
| 77 | Tower party and raid on phones: the players' list beside your champion | small phone in both, phone in the party; big phone is right | Names of 10 letters or more are cut before anyone has picked: "Nimzo N…", "Bongclou…", "Tromp Tri…". With the check (76) they lose 15 px more. | [phone](found/77-phone-390x844.webp) |
| 80 | Battle Tower on a floor of two or three bosses: the name of the boss to move | the three phones | "Boingo the Clown" is cut beside "60 moves left": "Boingo …" on the small phone, "Boingo the…" on the phone. On those two "Chub & Chirp" is cut too, and on the small phone "Moo & Moon" and "Don Dough". | [phone](found/80-phone-390x844.webp) |
| 78 | The 50 v 50's cut, after you're out, when nobody else is cut | every size where it came up: the three phones, small window, tablet across and laptop in dark; Eric's laptop in light | "Everyone at the cut line was tied, and ties go through." starts at the left edge of the column. Every line above it is centered. Plainest on a computer. | [Eric's laptop](found/78-eric-laptop-1536x730.webp) |
| 81 | 1 v 1's end page in dark: the "Item scoresheets ›" line in the Quests box | all nine, dark only | The line is almost white on the cream box, so the box looks empty under "No quests this game." You can still tap it, if you know it's there. In light it's black and easy to read. Only admins get this line until scoresheets open to everyone. | [Eric's laptop](found/81-eric-laptop-1536x730.webp) |
| 82 | 1 v 1, while it looks for an opponent | small phone, tablet across, small window, both laptops | Your rank's badge covers the right side of your pawn's crown. On the other four sizes the pawn is bigger and the badge stands clear of it. Light and dark. | [Eric's laptop](found/82-eric-laptop-1536x730.webp) |

### The causes, for the helper who fixes them

Code lines are main's at `0af32cb7`, under `packages/app/src/`. The fixes are suggestions from reading the code. None has been tried.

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
- **76, the check** (lines at `6b1dd7c0`). `components/RaceTower.tsx`, `.t-check` stands after the name inside `.t-name`, and the name gives way (`styles.css:1669`). The check and its gap take 10 to 15 px. The name's room, before and after the pick: 101 and 91 px in the 50 v 50, 109 and 94 in a raid and a party on a computer. "Maximilian Wolfe" needs 101 and 109. The sizes with no cut have room to spare. Numbers from `watch-picked`.
- **77, phones beside the champion.** The list there is the small one (`.tower-mini`). The name's room is 75 px on the phone in a party, 70 on the small phone in a party and 74 in a raid. "Bongcloud Bea" misses by 21 px, "Gambit Gwen" by 11, "Nimzo Nina" by 3, "Maximilian Wolfe" by 34 to 39.
- **78, the line about ties.** `styles.css:8475`, `.cut-tied` has no `text-align`, and `.cut-outview` around it says left.
- **81, the scoresheets line.** `scoresheets/scoresheets.css:186`, `.ss-end-line` has `color: inherit`. The Quests card is cream in light and dark alike, but `.es-quests` (`end-screen.css:831`) sets no color, so in dark the line takes the page's light text. The words beside it set their own (`.es-quests-none`, `#7a5a2a`; `.es-q`, `#3a2405`).
- **82, the badge on the crown.** `styles.css:25052`: since December 22 the pawns shrink to as little as two thirds in a window under 820 px tall. The badge (`.dv-st-emblem`, `styles.css:24722`) keeps its size and its corner, and that corner comes in with the pawn. Its own note says it should stand "clear of the pawns". The pawns' size is the same once an opponent is found, so look at that moment too. We didn't.
- **83, Squads after Relay** (lines at `6b1dd7c0`). `styles.css:30776`: on a phone the Relay screen is exactly the window's height, `overflow: hidden`, and `.board-area` (`:30782`) takes what the panel leaves (`flex: 1 1 0; min-height: 0`). That counts on an empty panel (`:30805`). Once your squad is done, the panel holds the card and the bracket, 354 px, so the board's area gets that much less room and the board runs out of it, over the panel. In px, on the phone: the board ends at 580, the panel starts at 484. The turn order's list is squeezed to nothing.
  - How long: the screen stays on your finished Relay match until a Pairs match begins, then shows that one, and Pairs is right. In our short games that took 6 to 20 s. In a real one it takes as long as the other Relay matches do.
  - A win puts "Through!" and the bracket (334 px) in the same panel. We saw it over the board on all four sizes too.
  - After Pairs, a loss is right on all nine. A win with others still playing didn't come up. The knocked-out card itself is right everywhere.
  - `watch-sqthrough` plays a short endgame until the moment comes up.
- **79, the pawn behind the door.** `town/feel.ts`, `seeThrough` (0.35) makes whatever stands between you and the camera see-through, but only in a cave-shaped room, because "a box room's walls stand at its edges, so this never comes up there". The door's picture is taller than the wall and does come up there. Jefferson's roll-up door already goes see-through for this reason (`docs/decisions/2026-11-04-jefferson-home.md`).
- **80, the names in the shared bar.** `tower.css:668`, `.tw-bcard .boss-name strong` is 14 px. The name's room with two bosses is 68, 88 and 118 px on the three phones, and 8 px less with three. "Boingo the Clown" needs 120, "Chub & Chirp" 90, "Moo & Moon" 85 and "Don Dough" 76. A lone boss's bar was fixed as 28. Numbers from `watch-tower` with `WATCH_NAMES`.
- **73, Babur's tall board** (lines at `617550fe`). `board-size.css`, `.screen.game:has(> .boss-dock):has(.tg-pump-slot.tg-tall)` sets his board's height and wins over the `.under-board` rule, which leaves 147 px for the row below. Every other boss keeps that room. Numbers from `watch-babur`; bosses are drawn by chance, so it takes about 40 runs to meet him.

### Seen once, waiting for a second look

Nothing is waiting. The last ones were settled on December 23 at `6b1dd7c0`. All of these are nothing:

- The 50 v 50's cut, small phone and small window: "Still in" half behind the buttons scrolls clear.
- "Climb over" in dark: Hollow's purple outline, eyes and lights can be made out.
- The empty strip under Babur's Circus on phones: every boss's house has it, and the walking buttons stand on it.
- Babur in his bar on the small phone: his balloons pass behind "59 moves left" for about a second. The words stay on top.
- Boingo's bobbing box in the tower on computers: on the three floors looked at, each box kept its place for its whole line.
- Two boards, the God King's longest line: whole on all three phones.
- Two boards, small phone, "Your move on the bottom board": someone else's, already being fixed. Not looked at again.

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
| Findings 4 to 9, 11 to 13, 15, 21 to 23, 26, 29, 30, 48 to 50, 59 and 60 again, each at the sizes where it was seen; a reload in the middle of a turn in a raid and a 50 v 50 | all nine for the reload; a raid and a party also at six computer windows | light; 50 in dark | Dec 22 | `adafac76` (the matches on `claude/layout-battle` at `082df1c0`, whose battle code is the same) | all fixed; finding 66 |
| The main menu with Squads picked, and the "Squads party" window | all nine shot; looked at on small phone, phone, both tablets, small window and Eric's laptop | light | Dec 22 | `388d4411` | nothing wrong |
| Auto Chess, the Weekly Cup, the claw machine, the boss page, the Welcome Crate, a watched table, the Hidden Boss's rooms and Santa's match | the three phones, both tablets and the small window | light | Dec 22 | `73014e09` | finding 63 |
| Findings 28, 63 to 65 and 67 again: every boss's bar beside "Strikes after this move" at 320, 360, 390 and 900 px; Santa's match left before a move, and "Resign?" after one; a Relay turn; the God Queen's strike on two boards; the trade page. The names in a 50 v 50 through two turns | all nine; the strike on the small window, the bars at four | light | Dec 22 | `99c0b8f5` | all five fixed, and 66 in the 50 v 50; finding 69 |
| The review's line under a result, with long lines put in | all nine | light | Dec 22 | `99c0b8f5` | finding 68, with its numbers |
| Auto Chess, the Weekly Cup, the claw machine, the boss page, the Welcome Crate, a watched table, the Hidden Boss's rooms and Santa's match | both laptops and desktop in light; phone, tablet and Eric's laptop in dark | light, dark | Dec 22 | `4fa4c119` | findings 71 and 72 |
| The line beside the clocks in a 1 v 1, from the vote to the third move | all nine | light | Dec 22 | `4fa4c119` | finding 70 |
| The players' names in a raid with bots and a tower party | 900 × 700 and 1099 × 700 | light | Dec 22 | `4fa4c119` | finding 66 is gone |
| The page where you start Squads, and its party window | all nine | dark | Dec 22 | `4fa4c119` | nothing wrong |
| A 50 v 50's last duel: choosing, watching, the answer and the end page | phone, tablet and small window in light; phone, small window and Eric's laptop in dark | light, dark | Dec 22 | `4fa4c119` | nothing wrong |
| A 50 v 50 lost for real: the cut, "Why was I cut?", watching both teams, and the next cut | all nine | light | Dec 22 | `4fa4c119` | nothing certain; one under "Seen once" |
| The line beside the clocks in a 1 v 1; six names in Auto Chess; the black pawn in Auto Chess | all nine | the line in light, the other two in dark | Dec 23 | `6b1dd7c0` | 70, 71 and 72 are fixed |
| The side menu during a boss battle and a 50 v 50: each of its 12 items tapped, the question it opens, and Cancel | tablet across, both laptops, desktop (the others have no menu in a match) | dark | Dec 23 | `6b1dd7c0` | nothing wrong: whole, nothing over it, and the match goes on |
| The players' list before and after a pick, in a raid with bots, a tower party and a 50 v 50 | all nine | light | Dec 23 | `6b1dd7c0` | findings 76 and 77 |
| A 50 v 50 lost for real: the cut, watching, and the next cut, scrolled to its end where it scrolls | all nine in dark; small phone, small window and Eric's laptop in light | light, dark | Dec 23 | `6b1dd7c0` | finding 78. "Still in" half behind the buttons is nothing: it scrolls clear |
| A boss battle, a raid, a Last Stand, the 50 v 50, its vote, the 1 v 1 and Squads in play | all nine | dark | Dec 23 | `6b1dd7c0` | only 74 to 77 again. By eye: a raid, a Last Stand and Squads; the rest by its measurements |
| Inside 19 of the bosses' houses, as you come in | phone; seven of them on Eric's laptop; Babur's on four more sizes | light | Dec 23 | `6b1dd7c0` | finding 79 |
| Bosses' names in the tower's shared bar, 16 names | the three phones and the tablet | light | Dec 23 | `6b1dd7c0` | finding 80 |
| Five scenes picked at random: the 1 v 1's search, its scoresheet pops, its end page into a top tier, the end page's scoresheets line, and a tower floor lost to Don Dough | all nine | light, dark | Dec 23 | `6b1dd7c0` | findings 81 and 82. A scoresheet pop over the rank is how Eric approved it |
| A boss battle against its known-good pictures | all nine | light | Dec 23 | `6b1dd7c0` | the board and what is beside it haven't moved |

### The known-good pictures

They are in `good/`, a picture and the places of its main parts for each. A picture is there only if someone looked at it at full size and saw nothing wrong. All are light and show the top of the page.

| Screen | Sizes | What's missing |
| --- | --- | --- |
| Picking a boss, Friends, your profile, Settings, the town | all nine | |
| Home, the locker | all nine | |
| The shop | all but tablet across and laptop | those two, until the rest of finding 38 is fixed |
| The queues, while you wait | all nine | in the 1 v 1's, the puzzle and which side it shows change from run to run |
| A boss battle, as the boss thinks | all nine | |
| The 50 v 50, as you pick | phones, tablet, small window | the wide sizes, until finding 13's names are fixed |
| The 1 v 1, as you pick the speed | all but the small phone and the phone | finding 12: a 16-letter name is cut on the phone too |
| Squads, the tower | none | Squads' test page shows two buttons players never see, so its picture has to come from a real match |
| Computer windows 1024, 1099, 1100, 1199, 1240 and 1299 px wide, 700 px tall: home, the shop and its three other tabs, ladder, friends, events, profile, settings, Handbook, the town, the maze, the 1 v 1 queue, two boards, and the end pages of a boss battle, a raid, a tower floor, a 50 v 50, a 1 v 1 and Squads | six widths, plus a maze pair at thirteen windows from 900 to 1299 px | light | Dec 22 | `5f49cace` | nothing cut, covered or past the edge |
| Ten scenes picked at random: a champion's opening, a 1 v 1's countdown and lost division, the end pages of the dungeon, a tower floor and a ranked 50 v 50, and the Gold Forge's five pages | all nine | light | Dec 22 | `5f49cace` | nothing wrong seen |

## 4. What's next

1. Every new thing before it goes live. Waiting now, in this order:
   - Nothing is waiting. Next are `claude/layout-fixes-9` (73 to 76), `claude/layout-fixes-10` (79 and 80) and the six tutorials (`claude/tutorial-*`). Once #1679 is on main, look at finding 24 there (`watch-columns`).
2. New known-good pictures of the matches, now that the battle screens' fixes are live (section 3 lists what's missing).
3. Five random spots, different ones than last time (section 3 lists the fifteen already seen).

## New things checked before they went live

| What | Where | Date | Answer |
| --- | --- | --- | --- |
| The 1 v 1's line, names in Auto Chess, and a light edge on black pawns in dark (findings 70 to 72) | PR #1685 (`claude/layout-fixes-8`). At `1293955d`: the line from the vote to the third move, players with and without ranks and points: nine sizes, light and dark, and three more windows; six names in Auto Chess, nine sizes, light and dark; a black pawn on home, the side menu, Boss Battle, profiles, Auto Chess, the Moves list, the 50 v 50's cut and a ride, nine sizes in dark, three in light. At `985391b0`: the pawns again, nine sizes in dark; long names beside top ranks, six windows in light, three in dark; the podium with a short and two long names, six sizes in light, beside main | Dec 22 | Fine to go live. 70, 71 and 72 are fixed, and on computers a 16-letter name is whole beside a top rank with points. The version before it wasn't: in the 50 v 50's cut in dark the edge covered pawns 12 or 13 px wide, so the black team looked cream. Phones still cut a long name (74). |
| "The price is 800 coins now. You weren't charged." | PR #1684 (`claude/champion-price-shown`) at `6f9b261a`. The buy windows of the champion, the key, the bundle and the Boss, Winter, Beta and Spring Crates, the price up, down and five digits long, with coins enough and short: all nine sizes, light and dark | Dec 22 | Fine to go live. The window keeps its size and place, and the line is two whole rows. The HunChess Crate isn't sold yet, so it has no buy window. |
| The review's line, a held item's card in a trade, and the question to leave a 1 v 1 | PR #1682 (`claude/leave-questions-2`) at `5f13c203`. The line with six real texts and the card with all 90 names, two colors and each reason: all nine sizes, light and dark. The trade page: nine sizes in light, three in dark. A ranked 1 v 1 between two signed-in players, the question left open from the vote to the 24th move: the gear at all nine sizes and three in dark, the side menu at the four that have one and two in dark | Dec 22 | Fine to go live. Findings 68 and 69 are fixed. On a phone, the longest names leave little or none of the picture showing. Not tried: the side menu's question in Squads, the Weekly Cup and a maze fight. |
| Three columns only where there's room (finding 24) | PR #1679 (`claude/wide-columns`) at `4d82ccee` and `93dbc87a`, signed in with friends and chat showing: Boss alone, a raid with bots, an online raid, a tower party of four and the Hidden Boss's phase 2, 1099 to 1366 px wide, 700 and 800 px tall. Light at 21 windows (the online raid at six), dark at seven without the online raid. Five of the nine sizes beside main | Dec 22 | Fine to go live. The board never gets smaller as the window gets wider, the chat shows two whole lines or all there are, the champion's words clear the crowd's list, and the side menu stays icons until the three columns. Babur's floor (73) is the same as on main. |
| Words that stay on their row as a line types, and the shop's preview | PR #1681 (`claude/champion-lines-steady`) at `5b9480b3`, `0811c1ab` and `5df8ae9e`, light. Every line of four champions and four bosses in a battle alone, and the Goose's and the Baboon's subtitles in the Battle Tower: all nine sizes, beside main. The preview: Reina, the Goose and the Ninja at three sizes | Dec 22 | Fine to go live. No word moved, nothing is cut, and no box is taller than main's tallest. The older browser our checks use isn't here, and that's where the first two versions still moved words, so that part rests on the PR's own checks. |
| Leaving the maze's fight on two boards, the pair picked up again, and "resting for a bit" | PR #1675 (`claude/two-boards-xp`) at `53f2a5e0`, signed in with friends and chat showing. "Leave the match?" before your turn and "Resign?" once it's your move, each tapped, all nine sizes, light and dark; held open until the fight began on two sizes. The pair after a reload, with its options, question and result: all nine in light, four in dark. The line in the maze while solo games are paused: all nine, light, at `d8a0e227` | Dec 22 | Fine to go live. The version before it (`d8a0e227`) wasn't: "Leave the match?" said "Nothing goes on your record." and then counted a loss. Now the words say what happens, and they change to "Resign?" by themselves. Not tried: the same question from a computer's side menu, and a reload during Santa's or the Snowman's match. |
| The names in a trade, leaving a minion's fight, and going back in the tower's lobby | PR #1676 (`claude/leaving-fixes`) at `0495b943`: the trade page with the longest names, all nine sizes, light and dark; "Leave the match?" with all 35 bosses' names and back over "Forfeit your game in progress?", all nine, light. At `2fb5c576`, the trade page at four sizes, light | Dec 22 | Fine to go live. 67 is fixed and no card grew. One back closes only the question on top. In today's game too: 69. |
| The shop's four tabs with no color behind them | PR #1674 at `89ca67ba`, all nine sizes, light and dark, against main | Dec 22 | Fine to go live. Nothing moved. In light, the words on a locked Welcome Crate are slightly paler ("Reach level 5 to open" 3.95 to 1, it was 4.26). |
| The result page of the fight on two boards, with its XP and coins | Branch `claude/two-boards-xp` at `e32e9701`, all nine sizes, signed in, light and dark: a win and a loss that ended before move 10 | Dec 22 | Fine to go live. Nothing is cut or covered. On the small phone the figures are bigger than a normal minion's, but they cover nothing. The page with +120 XP and +22 coins was only seen on its helper's sheet (light, eight sizes). Not tried: leaving the fight and coming back to it, and the forfeit question. |
| Champions on sale | PR #1673 at `0d66648f`, all nine sizes, signed in with friends and chat showing, light and dark: the shop's tab with its price, the buy window with enough coins, too few, no answer and "Reload the page", the odds with seven champions, the opening after a buy (all seven champions in light, the Goose and the God Queen in dark), the locker's Champions tab and the Handbook's lines; the tab, the odds and the preview resized while open, in light | Dec 22 | Fine to go live. Nothing wrong found. |
| Findings 28 and 63 to 66 | PR #1672 (`claude/layout-fixes-7`) at `a784a066`, light, and a party's floor on two phones in dark too: Santa's match left before a move and resigned after one, with its end page, the Relay, a raid and a 50 v 50, and a strike on two boards, all at all nine sizes; a party's floor and a raid at 900, 1024 and 1099 px; every boss's bar beside "Strikes after this move" at 320, 360, 390, 430, 900 and 1180 px; the trade page at all nine | Dec 22 | Fine to go live. All five are fixed. Every boss's name is whole, at 320 px too. A party's list on phones is dark even in light, and its names were always easy to read. |
| The same branch's last version: the Hidden Boss's lines, each champion's effects in the preview, the opening's strike, and "You have a game in progress" | PR #1670 at `c1cdd306`, all nine sizes, signed in with friends and chat showing: all 88 of the Hidden Boss's lines measured in light with the Storm Wizard, six looked at in dark; Strike, Play a move and the Last Stand of seven champions, light and dark, every frame measured, Close tapped; the opening's strike of all eight; the card, light and dark, resized and turned; 36 opening lines of the God King and the Ninja on the three wide sizes | Dec 22 | Fine to go live, with one small thing to fix after it: in the preview, four champions' effects are cut flat by the stage's left edge, for a moment, at every size but the small phone: Reina's rays by up to 9 px, the Goose's brush, the Baboon's burst and the Ninja's slash by 5 to 8 px ([phone](found/new-champion-preview-edge-phone-390x844.webp)). Smallest fix: `champion-tab/effects.tsx:28`, keep the square's middle `side * 0.95` from the left edge, not `0.8`. The rest is fine. Finding 58 is fixed: none of the 88 lines is cut. A few long ones leave a single word on the third row ("it."). No weapon is cut in the opening. The card never ends in one word. A line's box keeps its size while it's typed. The tab opens about as fast as today's (2.5 s and 2.4 s, one run each). |
| Squads' list and bracket at the sides, "SD" in the list, and the bot's loading card | PR #1669 (`claude/layout-fixes-6`) at `ddebe5bc`: the Relay, the Mercenary shop and match, the final and the results at all nine sizes, light; the final and Mercenary at five sizes, dark; Mercenary in sudden death at all nine, light; the bracket on the tablet across, Eric's laptop and the desktop; the loading card with a black and a white pawn at all nine, dark, and at three, light | Dec 22 | Fine to go live. 61 and 62 are fixed, "SD" leaves who the squad plays whole, and the black pawn has a light outline. New, but in today's game too: 65. |
| The words under a boss battle's board, the battle screens' findings, and bigger figures on an upright tablet | PR #1668 (`claude/layout-battle`) at `cae86daf`: every match at all nine sizes, light and dark; two boards at all nine, light and dark; the Last Stand with its longest words, the Strike and Play a move on two boards, all nine, light; the God King's sword on phones and the tablet; five bosses' bars at six sizes; tower floors, and a party's floor, at four sizes, light. At `082df1c0`: short lines in a boss's bubble, all nine | Dec 22 | Fine to go live. 5, 7, 8, 21, 22, 23, 29, 30, 48, 59 and 60 are right on the branch, and "Gotcha, gingersnap!" is one row on the tablet across. Two small things stay open and aren't worse than today: 64 (new), and 28, which the branch doesn't touch. |
| Each champion's own effects in the shop's preview, and the bosses' words about the champion | Branch `claude/champion-words-preview` at `be07061a`, all nine sizes, signed in with friends and chat showing: Strike, Play a move and the Last Stand of seven champions in light, Reina and the Baboon in dark; Close tapped; the opening's strike of all eight on the three phones; the Ninja's, the God Queen's and the Storm Wizard's words in a solo battle; every line of the Hidden Boss with the Storm Wizard | Dec 22 | One thing first: the Hidden Boss's lines with "Storm Wizard" in them end in "…" [on the phone](found/new-champion-words-storm-wizard-phone-390x844.webp) and the small phone (finding 58 is the same, for his other lines). The rest is fine. No champion is cut off by the stage any more (this row said nothing was: four champions' effects are, see the row above), no weapon leaves a phone's screen in the opening, and the champions' words no longer hop with their heads. The tab takes about 0.65 s longer to open. |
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

**Fixed, and seen right on main at `6b1dd7c0` (December 23):**
- 70, the line beside your clock in a 1 v 1. Between two 16-letter names, all ten lines from the vote to the third move are whole for both sides, at all nine sizes in light.
- 71, the other side's black pawn in Auto Chess in dark. It has a light edge beside the name while you buy and while the pieces fight, at all nine sizes.
- 72, your name in Auto Chess. Six names, from 2 letters to 16 of the widest, are whole at all nine sizes in dark. The widest take two rows.

**Fixed, and seen right on main at `617550fe` (December 22):**
- 68, the review's line under a result. In a raid at 390 px and on the tablet, all six test lines are whole, the long ones on two rows.
- 69, the trade card's "Tradeable Dec 30" over the item's name. At 360 and 390 px, all 90 names are whole under it.

**Fixed, and seen right on main at `4fa4c119` (December 22):**
- 66, the pale names in the players' list. In a raid with bots and a tower party at 900 and 1099 px wide, every name reads at 6.3 to 1 or better (1.6 to 1.9 before). The 50 v 50 was right at `99c0b8f5`.

**Fixed, and seen right on main at `99c0b8f5` (December 22):**
- 28, Boingo's cut name. All 19 bosses' names are whole beside "Strikes after this move", on a 320 px phone too.
- 63, the words when you leave Santa's fight: "You'll go back to the maze, and Santa wins this fight. It counts as a loss."
- 64, the line under the board during the champion's strike on two boards, and 65, the cut tails of g, p and y in the Relay's list.
- 67, the cut item names in a trade. A long name takes two lines.

**Fixed, and seen right on main at `adafac76` (December 22):**
- 4, the town chat over the clerk in the Battle Tower's lobby. Clicking him, his name or his desk opens his window again.
- 5, the hearts over the floor number, alone and with a party, and 23, a party's names on the small phone.
- 6, the opening line that jumped left. Twelve openings on three phones, read frame by frame: never off the screen.
- 7, the sword in front of your clock, 8, the small figures on the tablet, and 48, the rage bar after a boss's last ultimate.
- 9, the crowd's list over the champion's words and the cut chat, at six computer windows from 900 to 1240 px.
- 11, the small review board on the tablet. It's 320 px wide now and the page scrolls, like the 1 v 1's.
- 12, short names cut in a 1 v 1 on the small phone, 13, names cut in the 50 v 50's list, and 22, in the raid's list. Only the very widest names, 16 letters of W and M, still end in "…".
- 15, the gear in the middle while you watch in Squads.
- 21, the raid's line that lost its move, and 30, the Last Stand's line.
- 26, the count of players who have picked, when you come back in the same turn: after a reload it goes on from where it was, at all nine sizes.
- 27, Grex's row of rockets, too small to count at the small window, and 29, Timber's row of pieces over "Move 1".
- 49, the chat box's words when your chat is off. They're "Turn on chat" now, with room to spare.
- 50, the black pawn beside the name in a 1 v 1 in dark. It has a light edge now.
- 59 and 60, two boards at the small window: "Tap the board she plays on." and "Move 1".

**Fixed, and seen right on main at `388d4411` (December 22):**
- 58, the Hidden Boss's long lines. All 88 fit on the three phones.
- 61, who a squad plays in Mercenary's list, on Eric's laptop and the desktop.
- 62, "Final · Team vote" in the bracket beside the board, on the tablet across and Eric's laptop, in five games our squad lost.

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
