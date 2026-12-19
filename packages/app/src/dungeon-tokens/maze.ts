/**
 * The Holiday Dungeon's maze (Eric, Dec 18: "rebuild the map with more obstacles and more dead ends ... it's a maze, the wrong direction
 * can fuck you over"). One file: change a row to change the maze. North is the top row. The legend (rules.ts `MazeData`): `#` woods,
 * `.` path, `S` start, `G` goal, `b` snowbank, `f` fence, `i` ice, `p` present, `g` the golden present, `n` `x` `r` `q` a knight, bishop, rook
 * or queen to pick up, `w` Santa's workshop, a capital letter a minion. The six pieces to pick up (Dec 19) stand on side paths and near
 * dead ends.
 *
 * The last stretch (Eric, Dec 19: Santa "in a little workshop that sits at the end of the path"; once "the last minion before Santa was
 * beat ... it loads in a part of the map that otherwise doesn't normally load yet"): the 17 northmost rows (`last`), which the screen
 * builds only once Holly is beaten. From Holly the path runs straight north, 20 tiles, to the goal at the workshop's door. Holly's win
 * gives the pawn tokens for the walk and more (`gives`). Where the path used to end, in the north-west, is a dead end with a present now.
 *
 * The way to the goal passes all four minions (J, T, P, H): nothing walks around them (test: dungeon-tokens.test.ts). The golden present
 * sits in the west pocket behind the Abominable Snowman (A), a side boss at 1800 (Eric: "this boss always run 1800 or higher"). Each
 * minion's `sheet` is its kind's roster id: its art in the maze and the boss its fight is played against (state.ts `bossOf`).
 */
import type { MazeData } from "./rules.ts";

export const HOLIDAY_MAZE: MazeData = {
  id: "holiday",
  music: "dungeon-holiday",
  last: { after: "holly", rows: 17 },
  rows: [
    "#####################",
    "################www##",
    "#################G###",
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
    "#################.###",
    "#########..##p###.###",
    "#########..##.###.###",
    "#########.........###",
    "#########...iii...###",
    "#################H###",
    "#######p#####p###.###",
    "#######.#####.###.###",
    "#######n#####x###.###",
    "###........f....P.###",
    "###..b............###",
    "###T#################",
    "###.#################",
    "###.######.##########",
    "###.######q##########",
    "###.######.##########",
    "###...f....iiiii..###",
    "#.......f.........###",
    "#.###############J###",
    "#A###############.p##",
    "#.#p#############..##",
    "#.#.#############..##",
    "#g#x#############..##",
    "###.........b.n....##",
    "###......b.........##",
    "#####.####.###.######",
    "#####.####.###.######",
    "#####r####.###.######",
    "#####.####.###.######",
    "#####p####S###.######",
    "#####################",
  ],
  minions: {
    J: { id: "jingle", name: "Jingle", facing: "S", sight: 3, across: [0, 1], maia: 600, sheet: "gingerbread-man" },
    T: { id: "tinsel", name: "Tinsel", facing: "S", sight: 3, across: [0], maia: 700, sheet: "little-snowman" },
    P: { id: "sprout", name: "Sprout", facing: "W", sight: 3, across: [0, -1], maia: 900, sheet: "little-reindeer" },
    H: { id: "holly", name: "Holly", facing: "S", sight: 3, across: [0], maia: 1200, sheet: "gingerbread-man", gives: { pawn: 25 } },
    A: { id: "abominable-snowman", name: "The Abominable Snowman", facing: "N", sight: 2, across: [0], maia: 1800, sheet: "abominable-snowman", side: true },
  },
};
