# How far everything sits from the board today

Measured on frozen screens at all 8 key sizes, on commit dd509602. "Ink" is the first drawn pixel of the letters or art. "Box" is a
background, ring or button you can see. All numbers are CSS pixels. "Wider" is how far a row runs past the board's left / right edge.
Every number for every size is in `edges-measured.txt` (ink/box, then left,right; a minus sign means past the board).
CSS paths are under `packages/app/src/`.

| # | Mode | What | Today | Code line |
|---|---|---|---|---|
| 1 | Hidden Boss 2 | boss bar above the board | 75 to 107 (the small boards are in between) | `styles.css:24737` |
| | | small boards above | 15.5 to 33, unevenly spread | `styles.css:24737`, slots in `Recluse2.tsx` |
| | | status words below | ink 16 to 19, box about 7 | `styles.css:6268` |
| | | hearts at the right | 2 to 6.5 | `styles.css:24958` |
| | | bar and bottom row | up to 50 wider a side | they take the column's width |
| 2 | 1 v 1 and a watched 1 v 1 | "to move" line below (phones) | 53.9 | `styles.css:26761` |
| | | clock | ink 18 above, 20 below; box 10 and 12 | `styles.css:26475` |
| | | name; rank; medal | 20 / 21; 21 / 23; 13 / 15 | `styles.css:26475` |
| | | pawn | 14.4 above, 11.6 below, its items 4.9 wider at the left | `styles.css:26475` |
| 3 | Replay after a game | step arrows above | box 40 to 44, ink 51 to 55 | `styles.css:16066` |
| | | Est. rating above; words below | 17 to 19; 11 to 15 | `end-screen.css:1041`; `end-screen.css:1731` |
| | 1 v 1 review | arrows | box 10 to 12, ink 19 to 23 | `styles.css:26475` |
| 4 | Auto Chess | benches (from the squares) | 11 above and below | `styles.css:28726`, `--rgap` 29237 |
| | | name, HP and XP | 13.7 above, 13 to 26 below | `styles.css:28605` |
| | | pawn | 12 above, 23 below | `styles.css:28598` |
| | | shop panel | 74 to 111 below | `styles.css:28845`, `--dock-gap` 28495 |
| 5 | Squads (Pairs, Relay) | team clocks below | 13 to 20.5 | `styles.css:23028` |
| | | arrows below | box 8 to 10, ink 19.3 to 21.3 | `styles.css:4018` |
| | | status words; board number above | 12.7 to 14; ink 13.5 to 14.5, box 8 to 9 | `styles.css:22836` |
| | | rows wider than the board | 11 / 13 (Pairs 360x640), 42 / 42 (Relay 360x640), 23 to 29 (768x1024, 900x700) | they take the column's width |
| 6 | Boss alone, raid, dungeon and town, Battle Tower, Hidden Boss 1 | status box below | 8 on phones, 6 on computers; its digits 15.5 to 18.5 | `styles.css:6268`, `game-frame.css:191` |
| | | arrows' ink below | 18.3 to 20.3 | `styles.css:6268` |
| | | boss bar above | 6 on phones, 8 on computers | `styles.css:5534`, `game-frame.css:189` |
| | | boss bar wider than the board | 0 / 2 on phones, 11 / 13 at 360x640, 23 / 25 at 768x1024 | it takes the page's width |
| 7 | 50 v 50 | arrows below; power dots | box 8, ink 19.3; box 11, ink 18.2 | `styles.css:4018`; `styles.css:4055` |
| | | clock above | box 7, ink 11.5 | `styles.css:3303` |
| | | number row above (computers) | 9 to 11.7 | `board-size.css:398` |
| | | "You're on White" above | 11 | `styles.css:463` |
| | 50 v 50 vote | vote cards | box 8, ink 21; 73 / 75 wider at 768x1024 | `styles.css:5388` |
| 8 | Two boards | boss bar; bottom row (computers) | 8 above; 8 below, digits 20 (a normal fight has 6) | `screens/two-boards.css:122`, 179 |
| | | side column (phones) | 6 at the left | `screens/two-boards.css` |
| 9 | Puzzle while you wait | stars line above | 16; 41 wider a side at 360x640, 8 to 20 on computers | `styles.css:26077` |
| | | Retry below | 12.4 to 15.5 | `styles.css:26153` |

The tutorials use their modes' own screens and have the same distances. Their boards are smaller, so their rows run further past the
board: 25 / 27 at 360x640, up to 87 / 89 at 768x1024, and 41 / 43 for Squads at 900x700.

## Why it drifts

1. Rows are placed by their box. A row 28 to 40 px tall holds digits 9 to 18 px tall, centered, so the digits sit 11 to 23 px away while
   the box sits at 6 to 12.
2. Every mode sets its own gap: `.board-area` 6 or 8 (`styles.css:456`), `.screen.game` 10 (`styles.css:1378`), the boss's 6 and 8
   (`game-frame.css:189`), the 50 v 50's 9, the 1 v 1 strip's padding, `--es-gap`, `--rgap`, `--dock-gap`.
3. The move clock's green bar (6 px, `styles.css:3266`) uses up that gap in some modes. Other modes have no bar.
4. Rows take the width of the column. The board is often narrower: by 2 px on phones, because it's drawn in steps of 8, and by 11 to
   73 px where the page's height limits it.

## What the captured line costs on the smallest phone (360x640)

The line moves everything under the board down 21 px. The 50 v 50, raid, party of four and Relay were counted in the running game with
21 px added there. The boss fight alone was counted on its saved page. Only whole rows count.

| Screen | List | Rows today | Rows with the line |
|---|---|---|---|
| 50 v 50 | votes | 4 | 4 |
| | scoreboard | 2 | 1 (the second is cut by 2.4 px) |
| Boss fight, alone | moves | 5 | 4 |
| Raid (50 players) | players | 3 | 2 |
| | moves | 4 | 3 |
| Raid with a party of four | players | 3 of 4 | 2 of 4 |
| | moves | 4 | 3 (by size: its list is the raid's, and had no moves yet) |
| Squads Relay | turn order | 6 of 8 | 5 of 8 |

## Boss fights on a computer: the arrows

With 40 px arrows and room for all 15 pieces on both sides, an arrow at each end leaves the status box 308 px (raid 252). Both arrows
at the left leave it 312 px (raid 256). The pictures keep an arrow at each end: the box stays centered under the board and the arrows
stay where they are today. `edges-boss-arrows-computer.png` shows both.
