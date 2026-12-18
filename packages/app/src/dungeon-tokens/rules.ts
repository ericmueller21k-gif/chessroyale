/**
 * The token dungeon's rules (Eric, Dec 18; docs/areas/dungeon-tokens.md): pure, no DOM. A map is a grid of tiles, the path made of
 * straight stretches. You move by spending a piece's token: `reachable` lists the tiles that piece can reach from yours, `route` the
 * tiles a move passes over, and `stopOf` where a minion's sight line ends it. Counts and rewards plug in on top of these lists.
 *
 * Tiles are (c, r): c east, r north, as the world engine's squares (world/types.ts), so a tile is drawn where it stands.
 */

export type Piece = "pawn" | "knight" | "bishop" | "rook" | "queen" | "king";
/** The tray's order (Eric: "a pawn token X3, bishop x2 etc."). */
export const PIECES: readonly Piece[] = ["pawn", "knight", "bishop", "rook", "queen", "king"];

export interface Tile {
  c: number;
  r: number;
}
export type Dir = "N" | "E" | "S" | "W";
const STEP: Record<Dir, readonly [number, number]> = { N: [0, 1], E: [1, 0], S: [0, -1], W: [-1, 0] };
const BACK: Record<Dir, Dir> = { N: "S", E: "W", S: "N", W: "E" };

/** A stretch of the path: a rectangle of tiles (corners inclusive) you travel along in `go`'s direction. */
export interface Stretch {
  c0: number;
  r0: number;
  c1: number;
  r1: number;
  go: Dir;
}

/** A minion on the path: its tile, the way it looks, how far it sees (tiles) and the offsets across its look that it also sees. */
export interface Minion {
  id: string;
  name: string;
  c: number;
  r: number;
  facing: Dir;
  sight: number;
  /** Offsets across the way it looks (east for a minion looking north or south, north for one looking east or west): the path's width. */
  across: readonly number[];
  /** Its strength in the fight: the Maia rating its moves are picked at. */
  maia: number;
}

export interface DungeonMap {
  w: number;
  d: number;
  stretches: readonly Stretch[];
  start: Tile;
  goal: readonly Tile[];
  minions: readonly Minion[];
}

/** A map ready to play on: which tiles are path, and each path tile's ways forward (its stretches' `go`). */
export interface Place {
  map: DungeonMap;
  /** 1 for a path tile, by `r * w + c`. */
  path: Uint8Array;
  /** The stretches' directions each path tile is in (a corner is in two). */
  ways: readonly (readonly Dir[])[];
}

export function placeOf(map: DungeonMap): Place {
  const path = new Uint8Array(map.w * map.d);
  const ways: Dir[][] = Array.from({ length: map.w * map.d }, () => []);
  for (const s of map.stretches)
    for (let r = Math.min(s.r0, s.r1); r <= Math.max(s.r0, s.r1); r++)
      for (let c = Math.min(s.c0, s.c1); c <= Math.max(s.c0, s.c1); c++) {
        if (c < 0 || r < 0 || c >= map.w || r >= map.d) continue;
        path[r * map.w + c] = 1;
        if (!ways[r * map.w + c]!.includes(s.go)) ways[r * map.w + c]!.push(s.go);
      }
  return { map, path, ways };
}

export const onPath = (p: Place, c: number, r: number): boolean => c >= 0 && r >= 0 && c < p.map.w && r < p.map.d && p.path[r * p.map.w + c] === 1;
export const same = (a: Tile, b: Tile): boolean => a.c === b.c && a.r === b.r;
export const isGoal = (p: Place, t: Tile): boolean => p.map.goal.some((g) => same(g, t));

/** What stands in the way this moment: the minions not yet beaten (their tiles can't be entered or passed). */
export interface Board {
  beaten: ReadonlySet<string>;
}
const minionOn = (p: Place, b: Board, c: number, r: number): Minion | undefined => p.map.minions.find((m) => !b.beaten.has(m.id) && m.c === c && m.r === r);
/** A tile you can stand on: path, and no minion standing there. */
const open = (p: Place, b: Board, c: number, r: number): boolean => onPath(p, c, r) && !minionOn(p, b, c, r);

const KNIGHT: readonly (readonly [number, number])[] = [[1, 2], [2, 1], [2, -1], [1, -2], [-1, -2], [-2, -1], [-2, 1], [-1, 2]];
const ORTHO: readonly (readonly [number, number])[] = [[0, 1], [1, 0], [0, -1], [-1, 0]];
const DIAG: readonly (readonly [number, number])[] = [[1, 1], [1, -1], [-1, -1], [-1, 1]];
const KING = [...ORTHO, ...DIAG];

/** The ways a piece slides (null: it doesn't slide). */
const slides = (piece: Piece) => (piece === "rook" ? ORTHO : piece === "bishop" ? DIAG : piece === "queen" ? KING : null);

/**
 * The tiles `piece` can move to from `from` (Eric: "when you tap on one it highlights the tiles you can legally go to"), the nearest
 * first along each way. The director's calls (Dec 18): a pawn steps one tile forward or sideways along the path, never back; a king
 * steps one tile any way; a knight jumps (the tiles between don't matter); a rook, bishop or queen slides until a tile off the path
 * or a minion stops it, and can't pass either.
 */
export function reachable(piece: Piece, from: Tile, p: Place, b: Board): Tile[] {
  const out: Tile[] = [];
  const sl = slides(piece);
  if (sl) {
    for (const [dc, dr] of sl)
      for (let k = 1; ; k++) {
        const c = from.c + dc * k;
        const r = from.r + dr * k;
        if (!open(p, b, c, r)) break;
        out.push({ c, r });
      }
    return out;
  }
  if (piece === "knight") {
    for (const [dc, dr] of KNIGHT) if (open(p, b, from.c + dc, from.r + dr)) out.push({ c: from.c + dc, r: from.r + dr });
    return out;
  }
  if (piece === "king") {
    for (const [dc, dr] of KING) if (open(p, b, from.c + dc, from.r + dr)) out.push({ c: from.c + dc, r: from.r + dr });
    return out;
  }
  // The pawn: forward or sideways, never back (the reverse of any stretch its tile is on).
  const here = onPath(p, from.c, from.r) ? p.ways[from.r * p.map.w + from.c]! : [];
  const back = new Set(here.map((d) => BACK[d]));
  for (const d of ["N", "E", "S", "W"] as const) {
    if (back.has(d)) continue;
    const [dc, dr] = STEP[d];
    if (open(p, b, from.c + dc, from.r + dr)) out.push({ c: from.c + dc, r: from.r + dr });
  }
  return out;
}

/**
 * The tiles a move from `from` to `to` passes over, in order, `to` last (`from` not included). A slide passes every tile between; a
 * knight's jump and a one-tile step only land.
 */
export function route(piece: Piece, from: Tile, to: Tile): Tile[] {
  if (!slides(piece)) return [{ c: to.c, r: to.r }];
  const n = Math.max(Math.abs(to.c - from.c), Math.abs(to.r - from.r));
  const dc = Math.sign(to.c - from.c);
  const dr = Math.sign(to.r - from.r);
  return Array.from({ length: n }, (_, i) => ({ c: from.c + dc * (i + 1), r: from.r + dr * (i + 1) }));
}

/**
 * Minion `m`'s sight line: the tiles it sees, nearest first, `sight` tiles the way it looks and `across` the path's width. It can't see
 * past a tile off the path (a tree, a wall, the edge).
 */
export function sightOf(m: Minion, p: Place): Tile[] {
  const [dc, dr] = STEP[m.facing];
  const out: Tile[] = [];
  for (const a of m.across) {
    // (Across: east for a minion looking north or south, north for one looking east or west.)
    const ac = dc === 0 ? a : 0;
    const ar = dc === 0 ? 0 : a;
    for (let k = 1; k <= m.sight; k++) {
      const c = m.c + dc * k + ac;
      const r = m.r + dr * k + ar;
      if (!onPath(p, c, r)) break;
      out.push({ c, r });
    }
  }
  // (Nearest first, row by row away from the minion.)
  return out.sort((x, y) => Math.abs(x.c - m.c) + Math.abs(x.r - m.r) - (Math.abs(y.c - m.c) + Math.abs(y.r - m.r)));
}

/** The minion not yet beaten that sees tile `t`, or null. */
export function seenBy(t: Tile, p: Place, b: Board): Minion | null {
  for (const m of p.map.minions) if (!b.beaten.has(m.id) && sightOf(m, p).some((s) => same(s, t))) return m;
  return null;
}

/**
 * Where a move ends (Eric: "when a mini stops you to fight, it ends your move so ie you queen 5 spaces ahead but the mini boss is 1
 * space ahead, after you beat him you are right where you stopped"): the first tile of its route a minion not yet beaten sees, and
 * that minion; else its last tile and no one. A knight's jump only lands, so it can clear a sight line if it lands outside it.
 */
export function stopOf(piece: Piece, from: Tile, to: Tile, p: Place, b: Board): { at: Tile; minion: Minion | null } {
  const way = route(piece, from, to);
  for (const t of way) {
    const m = seenBy(t, p, b);
    if (m) return { at: t, minion: m };
  }
  return { at: way[way.length - 1]!, minion: null };
}
