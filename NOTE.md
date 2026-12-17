# Holiday dungeon: stills for Eric (Step 1 of the plan, Dec 17)

Stills only. The code that drew them is on branch `claude/dungeon-stills` (its draft PR). Nothing here is wired into the game.

## The stills

| File | What it shows |
|---|---|
| `1-map-from-above.png` | The whole dungeon from above: the winding path, where each of the eight matches stands, the snow wall and its puzzle table, Ginger's clearing and Santa's. |
| `2-minions.png` | The three minions (the gingerbread man, the little snowman, the little reindeer): standing, spotting you, and beside Ginger's small figure and his shop elf at one scale. |

Still to come: the dressed gate and its card, and the two-board screen, each at phone and computer size.

## What is real and what is drawn

- **The minions** are real sprites in the game's sprite format, drawn by the game's own sprite code (`renderFrame`). Each has a
  standing loop and a hop for the moment it sees you. Ginger's small figure and the shop elf in the scale row are the game's own.
- **The map** is a drawn plan made from `scripts/dungeon-stills/map.json`. The tiles are real (the draft the kit's PR starts from).
  The look is a stand-in: the game will show the dungeon in the town's 3D view, with its own trees, presents and snow.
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
