# Santa: his design still (the holiday dungeon's boss)

`8-santa-design.png` is Santa's design draft for Eric (Dec 18), from the dungeon task. Nothing on it is built into the game yet: the
plan says his design goes to Eric before his art is built.

What it shows:
- Santa standing, his bag over his shoulder: frame 116 x 108, about 82 px to the top of his hat (the God King's height, wider).
- His belt buckle carries a plain black king's crown, only its top, short and wide (Eric's change, Dec 18; it replaced a letter C).
- His landing, as he drops from the tree in his entrance.
- The missing piece: the bag set down at his front, he reaches in, finds a piece and throws it.
- Naughty and nice: the red hat and the black cap on two of his pawns, each with a small face.
- Him at one scale beside the three minions, the Abominable Snowman, Ginger and the God King.

How it was made: drawn to scale without a browser. His figure is code in the game's own sprite format (the minions' drawing kit),
painted by the game's own painter (`renderFrame`); the sheet is put together with Pillow. The pawns are the game's own pieces; their
hats and faces are drawn on the sheet only and get made properly with the naughty and nice step. Not on the sheet yet: the sleigh
(it gets its own still with the Ultimate Sleigh Ride step) and the two giant trees of his entrance.

## `10-santa-sleigh-ride.png`: the Ultimate Sleigh Ride, a storyboard for Eric (Dec 18)

A mockup drawn to scale, from the dungeon task. Nothing on it is built into the game yet; it goes to Eric before the ride is built.

What it shows, on four 328 px boards and one close-up:
1. His meter fills, the banner reads "The Ultimate Sleigh Ride", and an empty sleigh comes across the board.
2. Santa jumps on and rides past his pieces. Two of his pawns and one other piece hop on (here: the nice pawn in its red hat, a plain
   pawn and a knight). The naughty pawn stays home.
3. He rides into the player's half and drops them on empty squares.
4. They stay where they landed, and he plays his turn as usual.

The sleigh is 176 x 76 sprite pixels (about 4.3 squares wide on a phone board), in two layers so Santa and his riders sit between its
far and near walls. It has no reindeer: the brief names only a sleigh, and one of his lines asks where his reindeer are.

How it was made: the sleigh is code in the game's own sprite format, painted by the game's own painter; the sheet is put together with
Pillow, with the game's own pieces and Santa's built frames. On the sheet Santa is his standing figure cut off at the sleigh's floor;
the built ride gives him a seated pose. The landing squares on the sheet are picked by hand; in the game the engine picks them, inside
the plan's band.
