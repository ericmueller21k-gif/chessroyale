# Ranked 1 v 1 playtest, Dec 17, 2026

A helper played ranked 1 v 1 for about an hour on a local server (main at `7053bfc`, built as the e2e server is, driven through
Playwright with two signed-in players). No code was changed.

## What was played

- **17 whole games at the key sizes**, each key size in both seats and both themes: small phone 360 × 640, phone 390 × 844, big phone
  430 × 932, tablet 768 × 1024, tablet across 1024 × 768, small window 900 × 700, laptop 1366 × 768, desktop 1920 × 1080, always a
  phone or tablet against a computer. Endings: resigning, checkmate, a flag, a draw agreed after a declined offer.
- **Ranks seeded for the edges:** a division up and down, a tier up (the rank-up window) and down, a win landing exactly on a
  division's first point, a win landing exactly on a new tier's first point, one point short (79), a loss to exactly 0, the floor
  (Wood V 0), into and out of Transcendent, the placing game, a first placement game.
- **Extras:** a first move that never comes (abort), Leave during the vote, a reload mid-game, in the vote, in the countdown and on
  the end page, the same pair four times in a row with Play again (the fourth is unranked), chat lines from the pawns and typed chat,
  a promotion, a win landing exactly on a level (450 + 50 XP), a game socket cut for 12 s and let back, an opponent who closes the
  tab, a computer window resized through every size mid-game and on the end page, a tablet turned in the vote, the countdown, play
  and the end page, and the end page loaded fresh at windows between the key sizes.
- About 1,300 stills, each with a measured audit (page scroll, anything off screen or clipped, text under 11 px, small buttons).
  No console errors and no page errors in any game. Every rank on the profile after a game matched the server.

The 1 v 1 search screen was skipped (PR #1463).

## Findings, worst first

| # | Sizes | Screen | What is wrong | What it should be | Cause | Still |
|---|---|---|---|---|---|---|
| F01 | Computer windows taller than their board is wide: 960 × 1080 (half of a 1080p monitor), 1080 × 1920; also 1280 × 1024, 1100 × 1000, 1024 × 900 | End page (right column) | At 960 × 1080 Play again shows as a sliver and Home, Download PGN and Open chat are cut off: neither button can be clicked (measured), with 490 px of empty window under the board. At 1080 × 1920 Home is cut off. At all five sizes the coin strip's "+27", "COINS" and "PLAY TODAY 96/300" are drawn over each other. | The column fits its content, or scrolls; the buttons always reachable. | The panel's zoom comes from the window's height (`packages/app/src/board-size.css:104`, `--dv-z`), which assumes the board fills that height. In these windows the board is limited by the width (536 px at 960 × 1080), so the zoomed panel is taller than its column and is clipped. | `F01a`, `F01b`, `F01c` |
| F02 | All (seen on 360 × 640 and 768 × 1024) | End page of an unranked game (the same pair's 4th game in a day) | Two Gold III players are shown "PLACEMENT, Placement 0/5" and "Placement games, 0 of 5 placement games", an empty bar and no emblem. Nothing before or during the game says it won't count. The server is right (ranks unchanged). | Their own rank as it stands, and a line saying the game was unranked and why. | `packages/app/src/screens/Duel.tsx:656-657, 665` pass no change and `now: null`; `EndScreen.tsx:345` then draws `rankView(null)`, which is Placement 0/5. | `F02` |
| F03 | All (logic; seen on 430 × 932, 900 × 700, 390 × 844) | End page, the RP bar and the XP bar | A win that lands exactly on a threshold never crosses it on screen. Silver IV + 21 RP reads "Silver IV, 80 / 80 RP" for good (the server, profile and home say Silver III – 0). Gold I + 21 landing on Paragon V – 0 reads "Gold I, 80 / 80 RP" and the rank-up window never opens. 450 XP + 50 reads "Level 1, 500 / 500 XP" behind the "Level 2!" reward card. A win pays a flat 50 XP and a level is 500, so the XP case is the common one. | The new division at 0 / 80 with its flash, the rank-up window for a new tier, Level 2 at 0 / 500. | `EndScreen.tsx:575-593`: going up, `stop = Math.min(to, edge)` and `if (stopped \|\| stop === to) break` leave the loop when the gain ends exactly on the edge, before the crossing is drawn. (A skip or a remount draws it right: `endState` at :452.) | `F03a`, `F03b`, `F03c` |
| F04 | All (seen on laptop 1366 × 768 against phone 390 × 844) | Play, a dropped connection | A player whose game socket drops sees no sign of it. A move made while cut off is drawn as played: their clock stops and the line reads "… is thinking", while the server still has them to move and their clock running. When the socket returned 12 s later the move went through and their clock jumped from 1:23 to 1:13. Had it not returned they would have lost on time while watching the opponent "think". The opponent does see "away". | A "Reconnecting…" state on the disconnected player's screen, and their own clock shown running until the server has the move. | `packages/app/src/duel.ts:288` reconnects silently; the move is shown before the server's answer (`duel.ts:207`). | `F04` |
| F05 | Phone layout at 600 to 750 px wide: 683 × 768 (half of a laptop screen), fold open 673 × 841, 700 × 900; also 1400 × 520 and a phone on its side | End page, "The game, move by move" | The review board is wider than the page: it runs off the right edge, the page scrolls sideways (39 to 52 px; 402 px at 1400 × 520) and the Next move button is off screen. On a fresh load and after a resize. | The board no wider than its column. | `packages/app/src/styles.css:14761`: `.breakdown.inline { width: calc(100vw - 32px) }`, narrowed only for `(pointer: coarse) and (min-width: 700px)` at :14768. | `F05a`, `F05b`, `F05c` |
| F06 | Computer windows 500 px tall or less: 520 × 480, 683 × 384 (a quarter of a laptop screen); 1400 × 520 | Every screen, mid-game too | A computer shows "Turn your phone upright to play" over the whole game while the clock runs. At 1400 × 520 the game drops to the phone column with a 216 px board in an empty window. | A computer with a mouse never gets the phone's rotate lock. | `packages/app/index.html:91`: `@media (orientation: landscape) and (max-height: 500px)` has no touch condition. | `F06a`, `F06b`, `F06c` |
| F07 | All (seen on 360 × 640 and 1920 × 1080) | End page, into and out of the top tiers | Winning from Radiant I – 70 into Transcendent: the RP spot reads "RP EARNED, Transcendent – 10" (the new rank, before the rank-up window opens), the row reads "Radiant I – 70" beside "10 / 80 RP", and "+20 RP" appears nowhere; afterward "Transcendent – 10, 10 / 80 RP", though the top tiers have no 80-point division. Falling out of Transcendent (– 21): no "RP LOST", no "– 21 RP", only "Radiant I – 65". | The points gained or lost, as on every other end page, and no "/ 80" on a top tier. | `EndScreen.tsx:342`: the count needs a division before and after, so any game touching a top tier is drawn still. | `F07a`, `F07b` |
| F08 | Small phone 360 × 640, both themes | The vote | The hint "Drag your pawn, or tap the speed you want" runs past its bubble and the board's edge: "want" is white text on the board, half cut. Fits at 390. | Inside its bubble. | `styles.css:24749-24756`: `.first-vote-hint.dv-hint { white-space: nowrap }` defeats its `max-width: 92%`. | `F08` |
| F09 | Phones 360 and 390 (a 16-letter name) | Ranks pop-up, the marked row | The rank's name is cut to "Gol…", "Parag…", "Pla…", and for Transcendent it is gone; the name pill sits on top of the Elo line. Fine at 430 and up. | The rank's name whole; the player's name gives way first. | `styles.css:24220-24238`: `.rk-who { flex: none; max-width: 40% }` while `.rk-name` shrinks. | `F09` |
| F10 | Small phone 360 × 640; small window 900 × 700 | Play, the name strips | At 360 a 10-letter name shows as "Ann …" or "An…" and a 16-letter one as "B…", while the flag, emblem, rank pill and clock keep their width. At 900 × 700 the status pill in your strip reads "Your …", "Ann…" and "Dra…" (Your move, … is thinking, Drag your pawn to vote). | The name readable at 360 (the pill gives up its points first); "Your move" never cut. | The strip's flex order: `.dv-name` (`styles.css:24066`) and the status pill are the only parts that shrink. | `F10` |
| F11 | All phones; 900 × 700; laptop | End page | The coin strip's lines ("PLAY TODAY 1/300", "Play +1 · Win +15") are 7 px on phones, 5.5 px at 900 × 700 and 7.4 px at 1366 × 768 ("No coins: …"). At 900 × 700 the whole panel is shrunk (quest goals and "/ 80 RP" 8.7 px) and the quest pictures touch each other and the first letter of their text, while 134 px under the board is empty. | Nothing a player reads under about 11 px. | `packages/app/src/end-screen.css:402` (`.es-cs-today { font-size: 7px }`), scaled down again by the panel at 900 × 700. | `F11a`, `F11b` |
| F12 | Laptop 1366 × 768; phone 390 × 844 | An aborted game | On a computer the chat box shrinks to make room for the "Game aborted" card. On a phone the status line and Offer a draw are swapped for a taller card and the chat moves down and shrinks. | Containers keep their size and place (nothing shifts). | The card is added to the column instead of taking the place of a fixed slot. | `F12a`, `F12b` |
| F13 | All (seen on 390 × 844) | End page, a division or tier lost | For 0.65 s the row reads the lower division's name with "0 / 80 RP" and an empty bar (Gold I, 0 / 80) before it jumps to 79 and counts down to 64. | The lower division shown full, then counting down. | `EndScreen.tsx:618-619`: the label changes, then the pause, then the bar moves to its other end. | `F13` |
| F14 | Small phone 360 × 640 | The countdown, the quick lines over the board | "Thanks!" wraps to "Thanks" and "!" on two lines. The chips are 33 × 33 px with 8 px text. | One line; a tap target nearer 44 px. | `styles.css:24645` (`.dv-sx-line`). | `F14` |
| F15 | Small phone 360 × 640 | The versus moment | A 16-letter name wraps to two lines, so the two names and rank pills are not level. Level at 390 and up. | Level. | The name's box grows with its lines. | `F15` |
| F16 | Tablet 768 × 1024 | End page | The page is a 340 px phone column in the middle of the screen with a 320 px review board; in play the board was 672 px. The chat is under the fold. | Eric's call: it reads as a phone page on a tablet. | By design since Dec 13 (`end-screen.css:1502-1512`). | `F16` |
| F17 | Computers | End page | The name strips over and under the board keep the rank from the start of the game ("Gold I – 70") beside the panel's new one ("Paragon V"). | The new rank, or no points in the strip once the game is over. | The strip reads the game's own snapshot. | `overview/13-end-settled-swapped-seats--tablet-across-and-computers.png` |
| F18 | Phones and tablet | End page, the quests | The quest's goal is cut ("Complete 10 g…"), on the tablet too, where the column has room to be wider. | The goal whole. | `.es-q-goal` in the 340 px column. | `overview/13-end-settled--phones-and-tablet.png` |

## Looked at and fine

- The versus moment, the vote, its result, the countdown and play keep the board in one place at every key size (the board's box was
  measured at each step and never moved). The match menu, the resign and leave confirms and the draw offer, decline and accept look
  the same at every size and in both themes.
- A division up, a tier up (the rank-up window on phones and computers), one point short (79 / 80), a loss to exactly 0, the floor
  (Wood V 0 with "RP LOST 3"), the placing game and placements all show the server's numbers.
- A reload mid-game, in the vote and in the countdown comes back to the same moment. An opponent who leaves the tab shows "away".
  Coming back to a finished game's address shows its end page.
- A tablet turned in the vote, the countdown, play and on the end page keeps the game and lays out again. A computer window resized
  between 900 × 700, 1366 × 768, 1920 × 1080 and 2560 × 1080 mid-game and on the end page lays out again with no leftovers.
- The tablet across is the laptop's screen with black bars, as decided on Dec 13.
- The promotion picker, the lines said from the pawns and typed chat at 360 × 640.

## Not tested, or not settled

- A typed message over 80 characters is refused after Send ("Messages are at most 80 characters."), so long-message wrapping was not
  seen. The field has no counter.
- The quick lines over the board were gray in most games (chat off for those accounts); with chat on they worked at 360 and 1920.
- A real phone's keyboard, safe areas and sound were not in reach of this run.
- The home screen's rank line after a game was under the Welcome Crate notice in most stills (this run's accounts were new); the
  profile's rank was checked instead.

## Stills

- `F…` files: one or more per finding, named by finding and size.
- `overview/`: every key size side by side for the versus moment, the vote, the countdown, mid-game, the menu, the ranks pop-up and
  the settled end page (both seats), plus the resize, rotate, cut-connection, chat and rank-up sequences.
