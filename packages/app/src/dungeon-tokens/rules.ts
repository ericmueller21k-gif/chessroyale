/**
 * The token maze's rules (Eric, Dec 18; docs/areas/dungeon-tokens.md): pure, no DOM. A maze is a grid of tiles from one data file
 * (maze.ts). You move by spending a piece's token: `reachable` lists the tiles that piece can reach from yours, `walkOf` the tiles your
 * pawn walks to get there (four ways only: a diagonal is a staircase, a knight's jump its L), and `stopOf` where a minion's sight line
 * ends the walk. Counts, presents and rewards sit on top of these lists (state.ts).
 *
 * Tiles are (c, r): c east, r north, as the world engine's squares (world/types.ts).
 * The sim plays by these too (packages/sim/src/dungeon), so nothing here may import the app's words (i18n/).
 */

export type Piece = "pawn" | "knight" | "bishop" | "rook" | "queen" | "king";
/** The tray's order (Eric: "a pawn token X3, bishop x2 etc."). */
export const PIECES: readonly Piece[] = ["pawn", "knight", "bishop", "rook", "queen", "king"];
/** A piece that can stand on a tile to be picked up (Eric, Dec 19: "a little knight rotating on a square"). */
export type PickupPiece = "knight" | "bishop" | "rook" | "queen";
/** The maze's letter for each piece standing on a tile to pick up (`MazeData.rows`). */
export const PICKUP_LETTER: Readonly<Record<string, PickupPiece>> = { n: "knight", x: "bishop", r: "rook", q: "queen" };

export interface Tile {
  c: number;
  r: number;
}
export type Dir = "N" | "E" | "S" | "W";
const STEP: Record<Dir, readonly [number, number]> = { N: [0, 1], E: [1, 0], S: [0, -1], W: [-1, 0] };
export const DIRS: readonly Dir[] = ["N", "E", "S", "W"];
/** The way one four-way step from `a` to `b` goes (null: no step, or not one of the four ways). */
export function dirOf(a: Tile, b: Tile): Dir | null {
  return DIRS.find((d) => b.c - a.c === STEP[d][0] && b.r - a.r === STEP[d][1]) ?? null;
}
/**
 * A move's direction for the pawn's two-step (Eric, Dec 19): the way its last step went, from `from` along `walk` (the tiles walked,
 * `walkOf`'s). A diagonal or a knight counts its last step's way. Null: nothing was walked.
 */
export function lastDirOf(from: Tile, walk: readonly Tile[]): Dir | null {
  if (!walk.length) return null;
  return dirOf(walk.length > 1 ? walk[walk.length - 2]! : from, walk[walk.length - 1]!);
}

/**
 * A maze's tile kinds. Walls are the woods round the paths; a snowbank and a fence stand on the path and block it like a wall (Eric:
 * "obstacles"); ice keeps a sliding piece going until something stops it.
 */
export const enum Kind {
  Wall = 0,
  Path = 1,
  Snowbank = 2,
  Fence = 3,
  Ice = 4,
  /** A building standing on the path's ground (Santa's workshop at the end of the last stretch): it blocks like a wall, and no tree grows on it. */
  Building = 5,
}

/** A minion: the way it looks, how far it sees (tiles), the offsets across its look it also sees, its strength, and its art. */
export interface MinionDef {
  id: string;
  name: string;
  facing: Dir;
  sight: number;
  /** Offsets across the way it looks (east for a minion looking north or south, north for one looking east or west). */
  across: readonly number[];
  /** Its strength in the fight: the Maia rating its moves are picked at. */
  maia: number;
  /** Its kind's roster id (docs/areas/dungeon-minions.md): its sheet (world.ts `MINION_SHEETS`; none there: the elf's) and the boss its fight is played against (state.ts `bossOf`). */
  sheet?: string;
  /** A side boss off the way to the goal (the golden present's guard). */
  side?: boolean;
  /**
   * The id of the minion it stands beside and fights with (Eric, Dec 17 and Dec 20: "a pair of guys that appear and you play 2"): either
   * one seeing you stops your walk, both walk up, and the fight is a two-board match, one board each. Winning beats both; losing beats
   * neither (state.ts `settle`). Each names the other.
   */
  pair?: string;
  /** Its fight's own music (a key in themes.json: Santa's `santa`); none, the maze's (`MazeData.music`), carried on from the maze. */
  theme?: string;
  /**
   * Tokens its win gives you (Eric, Dec 19, of the last minion before Santa: "have the last minion give just like basically more than
   * enough tokens" for the walk to him). An unlimited count stays unlimited.
   */
  gives?: Readonly<Partial<Record<Exclude<Piece, "king">, number>>>;
  /**
   * The dungeon's boss (Santa, at the end of the last stretch): he stops your walk where he sees you as any minion does, but he never
   * walks up. His arrival plays where he stands (the "!", the snow drawn into his hands), he says his `intro`, and his fight starts.
   * Beating him ends the run (state.ts `land`). The blizzard is full where his sight stops you (`stormSpan`), and neither map shows
   * him until he's beaten.
   */
  boss?: boolean;
  /** What a boss says before his fight starts, a line at a time (docs/rules/writing.md; his own voice). */
  intro?: readonly string[];
  /** The maze's line at the top while a boss arrives: `seen` from his "!" until he has shown himself, `speaks` while he says his intro. */
  notes?: { readonly seen: string; readonly speaks: string };
}
export interface Minion extends MinionDef, Tile {}

/**
 * A maze as data (Eric: "it's a maze, the wrong direction can fuck you over"): `rows` north first, one character a tile:
 * `#` woods, `.` path, `S` the start, `G` the goal, `b` a snowbank, `f` a fence, `i` ice, `p` a present, `g` the golden present, a piece
 * to pick up on the path (`n` a knight, `x` a bishop, `r` a rook, `q` a queen: `PICKUP_LETTER`), `w` a building (Santa's workshop), `=`
 * the wall of ice (`wall`), and a capital letter a minion standing on the path, described in `minions` under that letter.
 */
export interface MazeData {
  id: string;
  /** Its walking music (a key in themes.json), looping while it's up and on through its minions' fights. */
  music: string;
  rows: readonly string[];
  minions: Readonly<Record<string, MinionDef>>;
  /**
   * The last stretch (Eric, Dec 19: when "the last minion before Santa was beat ... it loads in a part of the map that otherwise doesn't
   * normally load yet ... at the end of the path"): the northmost `rows` rows are part of the place only once the minion `after` is
   * beaten (`placeOf`'s `open`, `lastOpen`). Nothing walks round that minion, so until then nobody could stand there anyway: leaving the
   * rows out changes no rule, only what the screen builds and draws.
   */
  last?: { after: string; rows: number };
  /**
   * The wall of ice in front of a minion (Eric, Dec 19: the Abominable Snowman "waits behind a wall"; docs/areas/snowman-quest.md), its
   * tile `=` in `rows`: while it stands it blocks every move and its minion's sight, as woods do; once broken (for the account, on the
   * server) it's path. `guard`: the minion behind it, who goes wild while you stand next to it.
   */
  wall?: { guard: string };
  /**
   * The presents that have moved since runs were first kept, each old tile to its new one, as "c,r": one opened on its old tile stays
   * opened on the new one (state.ts `runFrom`), so no present can be opened twice.
   */
  moved?: Readonly<Record<string, string>>;
}

export interface Place {
  maze: MazeData;
  w: number;
  /** Its rows, south to north. Without its last stretch (`MazeData.last`, not open) it is that many rows shorter than `full`. */
  d: number;
  /** The whole maze's rows, its last stretch included: what a run's `seen` and `trail` are sized by, open or not. */
  full: number;
  /** Each tile's kind, by `r * w + c`. */
  kind: Uint8Array;
  start: Tile;
  goal: readonly Tile[];
  presents: readonly Tile[];
  golden: Tile | null;
  minions: readonly Minion[];
  /** The pieces standing on tiles to pick up (Dec 19). */
  pickups: readonly (Tile & { piece: PickupPiece })[];
  /** The building's tile (`w`; the middle one of a row of them): Santa's workshop, drawn as one picture standing there. Null: none. */
  workshop: Tile | null;
  /**
   * The wall of ice (`=`; Eric, Dec 19: the Abominable Snowman "waits behind a wall"), and the minion behind it (`MazeData.wall`). Its tile
   * is path in `kind`: whether it stands is the moment's (`Board.wall`), so a wall broken for the account changes no place and builds
   * no world again. Null: none.
   */
  wall: (Tile & { guard: string }) | null;
  /** You run through it (settings `HOLIDAY_DUNGEON.walk` "run"): it has no presents and nothing to pick up, and a lost fight costs nothing. */
  run: boolean;
}

/**
 * How hard the blizzard blows on row `r` (0 to 1; Eric, Dec 19: "a blizzard starts ... more snow, more flurry as you go ... until like
 * your pawn is basically invisible"): nothing up to the minion that opens the last stretch, then harder with every row north of it, to
 * full at the stretch's end (where the boss's sight stops you, or with no boss its goal's row). 0 everywhere in a place with no last
 * stretch in it.
 */
export function stormAt(p: Place, r: number): number {
  const span = stormSpan(p);
  return span ? stormOf(span, r) : 0;
}
/**
 * The minions a fight with `m` is against: `m` alone, or `m` and the minion it stands beside (`MinionDef.pair`), in the place's order
 * (north first, then west first), so the pair's names and boards always come in the same order.
 */
export function groupOf(p: Place, m: Pick<MinionDef, "id" | "pair">): Minion[] {
  return p.minions.filter((x) => x.id === m.id || (!!m.pair && x.id === m.pair));
}
/** The place's boss (`MinionDef.boss`), or null. */
export const bossIn = (p: Place): Minion | null => p.minions.find((m) => m.boss) ?? null;
/**
 * The rows the blizzard builds over: where it starts (the minion that opens the last stretch) and where it's full: the row where the
 * boss's sight stops your walk north to him, or with no boss the goal's. Null: no blizzard here.
 */
export function stormSpan(p: Place): readonly [from: number, to: number] | null {
  const last = p.maze.last;
  const boss = bossIn(p);
  if (!last || p.d < p.full || (!boss && !p.goal.length)) return null;
  const from = p.minions.find((m) => m.id === last.after)?.r ?? p.full - last.rows;
  // (A boss looking south down the path sees `sight` tiles: your walk stops on the furthest of them.)
  const to = boss ? Math.min(...sightOf(boss, p).map((t) => t.r), boss.r - 1) : p.goal[0]!.r;
  return to > from ? [from, to] : null;
}
/** `stormAt` from a place's span, for the frame loop (a few sums, nothing made). */
export const stormOf = (span: readonly [number, number], r: number): number => Math.min(1, Math.max(0, (r - span[0]) / (span[1] - span[0])));
/**
 * How white the screen's veil is with the blizzard blowing `a` hard (0 to 1; `s`: DUNGEON_TOKENS.storm): a part by the blow's square,
 * and the rest by a high power of it, so the walk whitens slowly and the last two rows go near white.
 */
export function veilAt(a: number, s: { veil: number; veilEnd: number; late: number }): number {
  return s.veil * a * a + (s.veilEnd - s.veil) * a ** s.late;
}

/** The maze's last stretch is open: it has none, or the minion that opens it is among `beaten`. */
export const lastOpen = (maze: MazeData, beaten: readonly string[]): boolean => !maze.last || beaten.includes(maze.last.after);

/**
 * The maze as a place. `open` false: without its last stretch (`MazeData.last`), for the screen until the stretch's minion is beaten.
 * `r` counts from the south, so every tile keeps its coordinates either way. The rules, the tests and the balance sim use the whole maze.
 * `run`: the place you run through (`Place.run`).
 */
export function placeOf(maze: MazeData, open = true, run = false): Place {
  const full = maze.rows.length;
  const rows = open || !maze.last ? maze.rows : maze.rows.slice(maze.last.rows);
  const d = rows.length;
  const w = Math.max(...maze.rows.map((s) => s.length));
  const kind = new Uint8Array(w * d);
  let start: Tile = { c: 0, r: 0 };
  const goal: Tile[] = [];
  const presents: Tile[] = [];
  let golden: Tile | null = null;
  const minions: Minion[] = [];
  const pickups: (Tile & { piece: PickupPiece })[] = [];
  const built: Tile[] = [];
  let wall: Place["wall"] = null;
  rows.forEach((row, i) => {
    const r = d - 1 - i;
    for (let c = 0; c < row.length; c++) {
      const ch = row[c]!;
      const k = ch === "#" ? Kind.Wall : ch === "b" ? Kind.Snowbank : ch === "f" ? Kind.Fence : ch === "i" ? Kind.Ice : ch === "w" ? Kind.Building : Kind.Path;
      kind[r * w + c] = k;
      if (ch === "S") start = { c, r };
      else if (ch === "w") built.push({ c, r });
      else if (ch === "G") goal.push({ c, r });
      else if (ch === "p") presents.push({ c, r });
      else if (ch === "g") golden = { c, r };
      else if (ch === "=") {
        if (!maze.wall) throw new Error(`maze ${maze.id}: a wall with no guard`);
        wall = { c, r, guard: maze.wall.guard };
      }
      else if (PICKUP_LETTER[ch]) pickups.push({ c, r, piece: PICKUP_LETTER[ch]! });
      else if (/[A-Z]/.test(ch)) {
        const def = maze.minions[ch];
        if (!def) throw new Error(`maze ${maze.id}: no minion for "${ch}"`);
        minions.push({ ...def, c, r });
      }
    }
  });
  const workshop = built.length ? built[built.length >> 1]! : null;
  return { maze, w, d, full, kind, start, goal, presents: run ? [] : presents, golden: run ? null : golden, minions, pickups: run ? [] : pickups, workshop, wall, run };
}

export const kindAt = (p: Place, c: number, r: number): Kind => (c >= 0 && r >= 0 && c < p.w && r < p.d ? (p.kind[r * p.w + c] as Kind) : Kind.Wall);
/** A tile you can stand on: path or ice (never woods, a snowbank or a fence). */
export const walkable = (p: Place, c: number, r: number): boolean => {
  const k = kindAt(p, c, r);
  return k === Kind.Path || k === Kind.Ice;
};
export const same = (a: Tile, b: Tile): boolean => a.c === b.c && a.r === b.r;
export const isGoal = (p: Place, t: Tile): boolean => p.goal.some((g) => same(g, t));

/**
 * What stands in the way this moment: the minions not yet beaten (their tiles can't be entered or passed), and the wall of ice
 * (`Place.wall`) while it stands (`wall`; left out: it doesn't, as in the balance sim, which plays the maze without it).
 */
export interface Board {
  beaten: ReadonlySet<string>;
  wall?: boolean;
}
const minionOn = (p: Place, b: Board, c: number, r: number): Minion | undefined => p.minions.find((m) => !b.beaten.has(m.id) && m.c === c && m.r === r);
/** The wall of ice stands on tile (c, r) this moment. */
export const wallOn = (p: Place, b: Pick<Board, "wall">, c: number, r: number): boolean => !!b.wall && !!p.wall && p.wall.c === c && p.wall.r === r;
/** Tile (c, r) can be stepped onto this moment. */
export const open = (p: Place, b: Board, c: number, r: number): boolean => walkable(p, c, r) && !minionOn(p, b, c, r) && !wallOn(p, b, c, r);
/** You stand next to the wall of ice (one tile any of the four ways) while it stands. */
export const byWall = (p: Place, b: Pick<Board, "wall">, t: Tile): boolean => !!p.wall && wallOn(p, b, p.wall.c, p.wall.r) && Math.abs(p.wall.c - t.c) + Math.abs(p.wall.r - t.r) === 1;

const KNIGHT: readonly (readonly [number, number])[] = [[1, 2], [2, 1], [2, -1], [1, -2], [-1, -2], [-2, -1], [-2, 1], [-1, 2]];
const ORTHO: readonly (readonly [number, number])[] = [[0, 1], [1, 0], [0, -1], [-1, 0]];
const DIAG: readonly (readonly [number, number])[] = [[1, 1], [1, -1], [-1, -1], [-1, 1]];
const KING = [...ORTHO, ...DIAG];
const slides = (piece: Piece) => (piece === "rook" ? ORTHO : piece === "bishop" ? DIAG : piece === "queen" ? KING : null);

/**
 * One step of a move from (c, r) by (dc, dr), walked four ways (Eric: "your guy doesn't run diagonally"): straight, or a diagonal as two
 * steps, up or down the screen first ("up and left constantly"), across first only where the first way is blocked. Null: it can't be
 * walked. The tiles walked, in order.
 */
function stepWalk(p: Place, b: Board, c: number, r: number, dc: number, dr: number): Tile[] | null {
  if (!open(p, b, c + dc, r + dr)) return null;
  if (!dc || !dr) return [{ c: c + dc, r: r + dr }];
  if (open(p, b, c, r + dr)) return [{ c, r: r + dr }, { c: c + dc, r: r + dr }];
  if (open(p, b, c + dc, r)) return [{ c: c + dc, r }, { c: c + dc, r: r + dr }];
  return null;
}

/** A knight's jump walked as its L: the long side first, else the short side first. Null: neither can be walked. */
function knightWalk(p: Place, b: Board, from: Tile, dc: number, dr: number): Tile[] | null {
  const long: [number, number] = Math.abs(dc) === 2 ? [Math.sign(dc), 0] : [0, Math.sign(dr)];
  const short: [number, number] = Math.abs(dc) === 2 ? [0, Math.sign(dr)] : [Math.sign(dc), 0];
  for (const order of [[long, long, short], [short, long, long]] as const) {
    const out: Tile[] = [];
    let c = from.c;
    let r = from.r;
    for (const [x, y] of order) {
      c += x;
      r += y;
      if (!open(p, b, c, r)) break;
      out.push({ c, r });
    }
    if (out.length === 3) return out;
  }
  return null;
}

/**
 * The tiles `piece` can move to from `from`, the nearest first along each way. A pawn steps one tile any of the four ways (Eric, Dec 20:
 * a pawn that never went back "can lock you out of moving"), or two in a straight line in any of those ways but `last`, the way your last move
 * went (Eric, Dec 19: "pawns can move 2 spaces if it's in a direction you didn't just move in"; null, no move yet: two every way); both
 * tiles must be open, so it never jumps anything. A king one tile any way, and it's never used up; a knight to the end of an L it can
 * walk; a rook, bishop or queen slides until a wall, an obstacle or a minion stops it. A diagonal step needs one of its two corners open,
 * as your pawn walks it as a staircase.
 */
export function reachable(piece: Piece, from: Tile, p: Place, b: Board, last: Dir | null = null): Tile[] {
  const out: Tile[] = [];
  const sl = slides(piece);
  if (sl) {
    for (const [dc, dr] of sl) {
      let c = from.c;
      let r = from.r;
      while (stepWalk(p, b, c, r, dc, dr)) {
        c += dc;
        r += dr;
        out.push({ c, r });
      }
    }
    return out;
  }
  if (piece === "knight") {
    for (const [dc, dr] of KNIGHT) if (knightWalk(p, b, from, dc, dr)) out.push({ c: from.c + dc, r: from.r + dr });
    return out;
  }
  if (piece === "pawn") {
    for (const d of ["N", "E", "W", "S"] as const) {
      const [dc, dr] = STEP[d];
      if (!open(p, b, from.c + dc, from.r + dr)) continue;
      out.push({ c: from.c + dc, r: from.r + dr });
      if (d !== last && open(p, b, from.c + 2 * dc, from.r + 2 * dr)) out.push({ c: from.c + 2 * dc, r: from.r + 2 * dr });
    }
    return out;
  }
  for (const [dc, dr] of KING) if (stepWalk(p, b, from.c, from.r, dc, dr)) out.push({ c: from.c + dc, r: from.r + dr });
  return out;
}

/**
 * The tiles your pawn walks for a move from `from` to `to` (one of `reachable`'s), in order, `from` not included: four ways only. A
 * sliding piece that stops on ice slides on the same way until something stops it (Eric: "an ice patch keeps a slider going").
 */
export function walkOf(piece: Piece, from: Tile, to: Tile, p: Place, b: Board): Tile[] {
  const dc = Math.sign(to.c - from.c);
  const dr = Math.sign(to.r - from.r);
  if (piece === "knight") return knightWalk(p, b, from, to.c - from.c, to.r - from.r) ?? [];
  const out: Tile[] = [];
  let c = from.c;
  let r = from.r;
  const n = Math.max(Math.abs(to.c - from.c), Math.abs(to.r - from.r));
  for (let i = 0; i < n; i++) {
    const s = stepWalk(p, b, c, r, dc, dr);
    if (!s) break;
    out.push(...s);
    c += dc;
    r += dr;
  }
  if (slides(piece))
    while (kindAt(p, c, r) === Kind.Ice) {
      const s = stepWalk(p, b, c, r, dc, dr);
      if (!s) break;
      out.push(...s);
      c += dc;
      r += dr;
    }
  return out;
}

/**
 * Minion `m`'s sight line: the tiles it sees, nearest first, `sight` tiles the way it looks and `across` the path's width. It can't see
 * past a tile you can't stand on (woods, a snowbank, a fence), nor through the wall of ice while it stands (`b.wall`).
 */
export function sightOf(m: Minion, p: Place, b: Pick<Board, "wall"> = {}): Tile[] {
  const [dc, dr] = STEP[m.facing];
  const out: Tile[] = [];
  for (const a of m.across) {
    const ac = dc === 0 ? a : 0;
    const ar = dc === 0 ? 0 : a;
    for (let k = 1; k <= m.sight; k++) {
      const c = m.c + dc * k + ac;
      const r = m.r + dr * k + ar;
      if (!walkable(p, c, r) || wallOn(p, b, c, r)) break;
      out.push({ c, r });
    }
  }
  return out.sort((x, y) => Math.abs(x.c - m.c) + Math.abs(x.r - m.r) - (Math.abs(y.c - m.c) + Math.abs(y.r - m.r)));
}

/**
 * Where a tap on `t` runs to from `from`, as the town's path finding asks (`findPath`): the tile itself when it's open, else a tile beside
 * it (a minion, a wall, the woods). Null: nowhere, as you're beside it already.
 */
export function runGoal(p: Place, b: Board, from: Tile, t: Tile): ((c: number, r: number) => boolean) | null {
  if (open(p, b, t.c, t.r)) return (c, r) => c === t.c && r === t.r;
  const beside = (c: number, r: number) => Math.abs(c - t.c) + Math.abs(r - t.r) === 1;
  return beside(from.c, from.r) ? null : beside;
}
/** A run's way, cut where a minion not yet beaten first sees you: you stop on that tile, so no run gets past one. */
export function runWay<T extends Tile>(p: Place, b: Board, way: readonly T[]): T[] {
  const i = way.findIndex((t) => seenBy(t, p, b));
  return i < 0 ? [...way] : way.slice(0, i + 1);
}

/** The minion not yet beaten that sees tile `t`, or null. */
export function seenBy(t: Tile, p: Place, b: Board): Minion | null {
  for (const m of p.minions) if (!b.beaten.has(m.id) && sightOf(m, p, b).some((s) => same(s, t))) return m;
  return null;
}

/**
 * Where a move ends (Eric: "when a mini stops you to fight, it ends your move"; "No skipping minions"): the first tile your pawn walks
 * that a minion not yet beaten sees, and that minion; else the walk's last tile and no one. Every piece walks, the knight too, so no
 * move gets past a minion. `walk`: the tiles walked up to the stop.
 */
export function stopOf(piece: Piece, from: Tile, to: Tile, p: Place, b: Board): { at: Tile; minion: Minion | null; walk: Tile[] } {
  const way = walkOf(piece, from, to, p, b);
  for (let i = 0; i < way.length; i++) {
    const m = seenBy(way[i]!, p, b);
    if (m) return { at: way[i]!, minion: m, walk: way.slice(0, i + 1) };
  }
  return { at: way[way.length - 1] ?? from, minion: null, walk: way };
}

/**
 * The tiles a minion walks to come up beside the tile you stopped on: to the tile next to you nearest it, one beside you in your row
 * first (so the camera, looking north, shows you side by side), one tile at a time, four ways, never through your tile. A minion already
 * next to you (one of the four ways) stays where it is. `avoid`: tiles taken (the other of a pair: `walkUps`).
 */
export function walkUp(p: Place, m: Tile, at: Tile, avoid: readonly Tile[] = []): Tile[] {
  if (Math.abs(m.c - at.c) + Math.abs(m.r - at.r) === 1) return [];
  const near: Tile[] = [];
  for (let dr = -1; dr <= 1; dr++)
    for (let dc = -1; dc <= 1; dc++) {
      const t = { c: at.c + dc, r: at.r + dr };
      if ((dc || dr) && walkable(p, t.c, t.r) && !avoid.some((x) => same(x, t))) near.push(t);
    }
  const cost = (t: Tile) => (t.r === at.r ? 0 : 100) + Math.abs(t.c - m.c) + Math.abs(t.r - m.r);
  const goal = near.sort((a, b) => cost(a) - cost(b))[0] ?? m;
  const out: Tile[] = [];
  let c = m.c;
  let r = m.r;
  while (c !== goal.c || r !== goal.r) {
    const nr = r + Math.sign(goal.r - r);
    // (Down the column first, but across first where that step would land on you.)
    if (r !== goal.r && (c !== at.c || nr !== at.r)) r = nr;
    else if (c !== goal.c) c += Math.sign(goal.c - c);
    else r = nr;
    out.push({ c, r });
  }
  return out;
}
/** A minion's or a pair's walks up to you (`walkUp`), together: each to its own tile beside you, never onto the other's. */
export function walkUps(p: Place, group: readonly Tile[], at: Tile): Tile[][] {
  const taken: Tile[] = [];
  return group.map((m) => {
    const w = walkUp(p, m, at, [...taken, ...group.filter((x) => x !== m)]);
    taken.push(w[w.length - 1] ?? m);
    return w;
  });
}
