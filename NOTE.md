# Holiday dungeon: stills for Eric (Step 1 of the plan, Dec 17)

Stills only. The code that drew them is on branch `claude/dungeon-stills` (its draft PR, #1499). Nothing here is wired into the game.

## The stills

| File | What it shows |
|---|---|
| `1-map-from-above.png` | The whole dungeon from above: the winding path, where each of the eight matches stands, the snow wall and its puzzle table, Ginger's clearing and Santa's. |
| `2-minions.png` | The three minions (the gingerbread man, the little snowman, the little reindeer): standing, spotting you, and beside Ginger's small figure and his shop elf at one scale. |
| `3-two-boards-phone.png` | The two-board match on phones. A: the brief as written on a small phone (18 px squares). B: the proposed layout on the same phone (25 px). C: the proposed layout on a taller phone (32 px). |
| `4-two-boards-computer.png` | The two-board match on a laptop, stacked as the brief says (39 px squares). |
| `5-two-boards-computer-side-by-side.png` | An option nobody asked for: the two boards side by side on a laptop (54 px squares). |
| `6-gate-art.png` | The west gate's art today and dressed for the dungeon, both frames of the blinking lights. |
| `7-gate-in-town.png` | The dressed gate in town on a phone and on a computer, with its card, the beam of light behind the wall and the wreath mark on the small map. |

## The decision the two-board stills are for

The plan guessed 22 px squares on the smallest phone. Measured against the real boss battle screen, the brief's split gives 18 px
there (still A), where one board alone has 38 px.

The proposal (stills B and C) gives the two boards the room the boss bar has today, and stands each minion beside its own board
with its name, its clock and whose move it is. That gives 25 px on a 360 x 640 phone and 32 px on a 390 x 844 phone. Your pawn,
your one clock and the God King stay where they are.

Moving the God King and the clock into the side column too would reach about 31 px on the small phone. That screen is not drawn.

On a computer the brief's stacked boards have 39 px squares on a laptop (one board alone has 80 px). Side by side they would have
54 px. Phones would stay stacked either way.

## What is real and what is drawn

No browser runs where these were made, so stills 3 to 7 are drawn to scale and are not screenshots.

- **The minions** are real sprites in the game's sprite format, drawn by the game's own sprite code (`renderFrame`). Each has a
  standing loop and a hop for the moment it sees you. Ginger's small figure and the shop elf in the scale row are the game's own.
- **The map** is a drawn plan made from `scripts/dungeon-stills/map.json`. The tiles are real (the draft the kit's PR starts from).
  The look is a stand-in: the game will show the dungeon in the town's 3D view, with its own trees, presents and snow.
- **The two-board screens** use the game's own pieces, board colors, minions, God King and crowns. Every box is placed from
  measurements of the real boss battle's key-size sheet (360 x 640, 390 x 844 and 1366 x 768). Inter stands in for the system
  font, and the icons in the laptop's side rail are stand-ins.
- **The gate** is the town's own baked gate picture with the dress drawn on top of it. The wall and the Colosseum either side are
  the town's own pictures, placed by eye. The top bar, the side menu and the right column are a real screenshot of the town. The
  small map is redrawn from the street plan in the minimap's own colors. The ground, the beam and the card are drawn.
- **Santa** has no design yet (his design still comes with his own PR). The "?" marks where he lands.
- **The three lines** in the speech bubbles are first drafts.

## Calls made

1. The path starts in the south-east, sweeps west to Ginger and back east to Santa: 16 stretches, none longer than 8 tiles, two
   tiles wide, with a clearing at Ginger, at the puzzle and at Santa.
2. A minion stands at the end of a stretch and looks back down it. It sees the path's whole width for 4 tiles, so you can't slip
   past. In a two-minion round the two stand side by side.
3. Who stands where: the gingerbread man first (Maia 600), the little snowman second (700), both together third (900 each), the
   little reindeer fifth (1200), the gingerbread man and the reindeer sixth (1200 each), the snowman last (1600).
4. The snow wall stands right after Ginger, its puzzle table beside the path in front of it.
5. The gingerbread man is drawn to stand apart from Ginger's own gingerbread figure: a darker bake, a bow tie and holly, nothing in
   his hands.
6. The minions are about 30 px tall where the shop elf is 25 px.
7. In a two-board match a green line over and under a board marks the board where it is your move. The words under the boards say
   "Your move on the top board." Small phones say "Your move." because the longer line does not fit beside the clock.
8. A minion shows its name and its clock in a two-board match, with no level.
9. The gate's card says "Go in", as the town's other cards do. The approved plan said "Enter".
10. Through the gate's arch you see a snowy path between pines. The stills show the town by day. The town's lights are off by
    day, so the two blinking frames and the beam carry the look. There is no night still.
