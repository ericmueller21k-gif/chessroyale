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

## `10-santa-sleigh-ride.png`: the Ultimate Sleigh Ride, a storyboard for Eric (Dec 18, redrawn the same day with reindeer)

A mockup drawn to scale, from the dungeon task. Nothing on it is built into the game yet. Eric saw the first drawing (a sleigh with no
reindeer) and asked for this one: two reindeer side by side pull the sleigh, and Santa holds their reins as he rides across the board.

What it shows, on four 328 px boards and one close-up:
1. His meter fills, the banner reads "The Ultimate Sleigh Ride", and his two reindeer pull an empty sleigh onto the board.
2. Santa jumps on, takes the reins and rides past his pieces. Two of his pawns and one other piece hop on (here: the nice pawn in its
   red hat, a plain pawn and a knight). The naughty pawn stays home.
3. He rides into the player's half and drops them on empty squares.
4. They stay where they landed, and he plays his turn as usual.

The sleigh is 176 x 76 sprite pixels, in two layers so Santa and his riders sit between its far and near walls. The team is one
96 x 98 picture of two reindeer in red harness with gold bells, the far one a little ahead and a shade darker, with a standing pose
and a three-frame gallop. Sleigh and team together are 268 pixels long, about 6.5 squares of a phone's board. The reins run from
Santa's mittens to each collar and on to each halter; with nobody aboard they hang from the dash. Santa has a seated pose for the
ride: no legs (the sleigh's wall hides them), both mittens out in front.

How it was made: the sleigh, the reindeer and Santa's seated pose are code in the game's own sprite format, painted by the game's own
painter; the sheet is put together with Pillow, with the game's own pieces. The reins and the traces are lines drawn on the sheet;
the built ride draws them once into the rig's own picture. The landing squares on the sheet are picked by hand; in the game the
engine picks them, inside the plan's band.

## 11. The last stretch and the workshop (Santa's arrival, step 1; Dec 19)

`11-santa-last-stretch.png`: the maze's north end as the map has it, and Santa's workshop as the maze paints it. The 17 rows above the
blue line are the last stretch: the screen builds them only once Holly is beaten. From Holly the path runs straight north for 20 tiles
to the goal at the workshop's door.

How it was made: the map is drawn from `maze.ts`'s own rows, a square a tile. The workshop is painted by the game's own painter
(`dungeon-tokens/art.ts` `workshop`), enlarged eight times. It is not a screenshot: there is no browser on this machine.

## 12. Santa's arrival (step 3; Dec 19)

`12-santa-arrival.png`: three moments in order. Your walk stops in the whiteout two tiles from him and an "!" shows; his arms go out
and the snow winds into his two hands while the storm clears; he stands in front of his workshop and says his first line. His three
lines are listed under the pictures. They are drafts for Eric.

How it was made: put together with Pillow from the game's own pictures: Santa's baked maze sheet (`santa-maze.png`, rows idle, draw
and speak), the snow's stream (`santa-swirl.png`, one frame, drawn on each hand, the second mirrored) and the workshop from
`dungeon-tokens/art.ts`. The ground, the whiteout, the "!" and the bubble are drawn on the sheet to stand for the game's own. It is
not a screenshot: there is no browser on this machine.
