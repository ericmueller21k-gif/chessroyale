/**
 * The Holiday Dungeon's maze (Eric, Dec 18: "rebuild the map with more obstacles and more dead ends ... it's a maze, the wrong direction
 * can fuck you over"). One file: change a row to change the maze. North is the top row. The legend (rules.ts `MazeData`): `#` woods,
 * `.` path, `S` start, `G` goal, `b` snowbank, `f` fence, `i` ice, `p` present, `g` the golden present, `n` `x` `r` `q` a knight, bishop, rook
 * or queen to pick up, `w` Santa's workshop, `=` the Abominable Snowman's wall of ice, a capital letter a minion (`C` Santa, the boss). The six pieces to pick up (Dec 19) stand on side paths and near
 * dead ends.
 *
 * The last stretch (Eric, Dec 19: Santa "in a little workshop that sits at the end of the path"; once "the last minion before Santa was
 * beat ... it loads in a part of the map that otherwise doesn't normally load yet"): the 17 northmost rows (`last`), which the screen
 * builds only once Holly is beaten. From Holly the path runs straight north, 20 tiles, to the goal at the workshop's door. Holly's win
 * gives the pawn tokens for the walk and more (`gives`). Where the path used to end, in the north-west, is a dead end now, with a present
 * at its mouth.
 *
 * Santa (C, the maze's `boss`) stands in front of the door, looking down the path. He sees two tiles, so your walk north stops 17 tiles
 * past Holly with him two tiles ahead, where the blizzard is at its thickest; his arrival plays there, he says his lines and his fight
 * starts (DungeonTokens.tsx). Beating him ends the run. He plays at Maia 1600, as his refereed match does (core's `SANTA_MATCH`).
 *
 * Four presents stood at the ends of long pockets, a walk that cost far more than a present gives. Since Dec 21 they stand at the pockets'
 * mouths, a step or two off the way to Santa and out of every minion's sight (`moved`: a run that opened one before finds it opened).
 *
 * The way to the goal passes all four minions and the pair (J, T, P, then K and M, then H): nothing walks around them (test:
 * dungeon-tokens.test.ts). The pair (Eric, Dec 17 and Dec 20: "a pair of guys that appear and you play 2"), Cocoa and Nutmeg, stand side by
 * side in the corridor north of Sprout, out of Holly's sight; either one seeing you stops you, and their fight is a two-board match at
 * Maia 750 each (900 until Dec 23, Eric: "nerf the dungeon a little bit too"). The golden present
 * sits at the end of a dead end north of the corridor past Tinsel, behind the Abominable Snowman (A), a side boss at 1800 (Eric: "this
 * boss always run 1800 or higher"), and he waits behind a wall of ice (`=`, Eric, Dec 19) at its mouth, off the way to Santa: breaking it
 * spends 5 boss tokens from your account, picked at random, once (docs/areas/snowman-quest.md). The dead end looks north, as the camera does, so
 * the wall stands in front of him and he behind it (Dec 21: in the west pocket, south of the corridor, he stood in front of it). He sees
 * one tile, the wall's, so once it's down he never watches the corridor; breaking it starts his fight where you stand. Each
 * minion's `sheet` is its kind's roster id: its art in the maze and the boss its fight is played against (state.ts `bossOf`).
 */
import { SANTA_ARRIVAL, SANTA_ARRIVAL_NOTES } from "../dungeon/holiday/santa-lines.ts";
import type { MazeData } from "./rules.ts";

export const HOLIDAY_MAZE: MazeData = {
  id: "holiday",
  music: "dungeon-holiday",
  last: { after: "holly", rows: 17 },
  wall: { guard: "abominable-snowman" },
  moved: { "13,29": "16,27", "3,10": "9,7", "1,8": "1,13", "5,1": "8,7" },
  rows: [
    "#####################",
    "################www##",
    "#################G###",
    "#################C###",
    "#################.###",
    "#################.###",
    "#################.###",
    "#################.###",
    "#################.###",
    "#################.###",
    "#################.###",
    "#################.###",
    "#################.###",
    "#################.###",
    "#################.###",
    "#################.###",
    "#################.###",
    "#################.###",
    "#########..##.###.###",
    "#########..##.###.###",
    "#########.......p.###",
    "#########...iii...###",
    "#################H###",
    "#######g#####p###.###",
    "#######A#####.###.###",
    "#######=#####x###KM##",
    "###........f....P..##",
    "###..b.............##",
    "###T#################",
    "###.#################",
    "###.######.##########",
    "###.######q##########",
    "###.######.##########",
    "###...f....iiiii..###",
    "#p......f.........###",
    "#.###############J###",
    "#n###############.p##",
    "#.#.#############..##",
    "#.#.#############..##",
    "#.#x#############..##",
    "###.....pp..b.n....##",
    "###......b.........##",
    "#####.####.###.######",
    "#####.####.###.######",
    "#####r####.###.######",
    "#####.####.###.######",
    "#####.####S###.######",
    "#####################",
  ],
  minions: {
    J: { id: "jingle", name: "Jingle", facing: "S", sight: 3, across: [0, 1], maia: 600, sheet: "gingerbread-man" },
    T: { id: "tinsel", name: "Tinsel", facing: "S", sight: 3, across: [0], maia: 600, sheet: "little-snowman" },
    P: { id: "sprout", name: "Sprout", facing: "W", sight: 3, across: [0, -1], maia: 750, sheet: "little-reindeer" },
    K: { id: "cocoa", name: "Cocoa", facing: "S", sight: 2, across: [0], maia: 750, sheet: "little-snowman", pair: "nutmeg" },
    M: { id: "nutmeg", name: "Nutmeg", facing: "S", sight: 2, across: [0], maia: 750, sheet: "little-reindeer", pair: "cocoa" },
    H: { id: "holly", name: "Holly", facing: "S", sight: 3, across: [0], maia: 1000, sheet: "gingerbread-man", gives: { pawn: 25 } },
    C: { id: "santa", name: "Santa Claus", facing: "S", sight: 2, across: [0], maia: 1600, sheet: "santa", theme: "santa", boss: true, intro: SANTA_ARRIVAL, notes: SANTA_ARRIVAL_NOTES },
    A: { id: "abominable-snowman", name: "The Abominable Snowman", facing: "S", sight: 1, across: [0], maia: 1800, sheet: "abominable-snowman", side: true },
  },
};
