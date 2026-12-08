/**
 * The park's chess tables in the world engine (Dec 7): each table's slab and board, its pieces, and over a game its clock; under a
 * waiting table's free stool, the ring. Who sits decides what a table shows (world.ts `tableStates`): two playing, its pieces move
 * and its clock runs (table-games.ts); otherwise its pieces stand set up.
 *
 * Built once: one picture (the board's top, the slab's side color, the twelve pieces, the clock's characters), the tops and sides as
 * solid decals, and one mesh of small sprites with a slot for every piece and clock character of every table. After that a board is
 * touched only when its game makes a move (for the 350 ms the piece slides) and its clock once a second. A frame in which no game
 * moves writes nothing: it costs one comparison a table.
 */
import { TOWN_FEEL } from "./feel.ts";
import { PARK_TABLE, TABLE_BOARD, TABLE_CLOCK_INK, TABLE_DIGITS, TABLE_INK, TABLE_PIECES, TABLE_RING } from "./houses/park.ts";
import { clockText, newGame, pieceAt, setUp, stepGame, type TableGame, type TablePiece } from "./table-games.ts";
import { PROPS, TABLES, tableStates, type TableState, type Town } from "./world.ts";
import type { OwnSprite, SpriteSet } from "../world/engine.ts";

/** A part of the tables' picture: its texture points and its size in the picture's pixels. */
interface Cell {
  u0: number;
  v0: number;
  u1: number;
  v1: number;
  w: number;
  h: number;
}
type P3 = [number, number, number];
export interface TableArt {
  img: HTMLCanvasElement;
  /** Each table's top and four sides, for `Engine.decals`. */
  tops: { pts: [P3, P3, P3, P3]; u0: number; v0: number; u1: number; v1: number }[];
  /** The pieces by kind and side ("Kl", "Pd"), and the clock's characters. */
  piece: Map<string, Cell>;
  glyph: Map<string, Cell>;
}

const CLOCK_CHARS = "0123456789:";
/** A clock's slots: "mm:ss" at most. */
const CLOCK_SLOTS = 5;
const SLOTS = 32 + CLOCK_SLOTS;
/** How often who sits where is read (ms): a game starts or ends within a quarter second of the stools. */
const SEATS_MS = 250;
const RING = (TABLE_RING.edge[0] << 16) | (TABLE_RING.edge[1] << 8) | TABLE_RING.edge[2];

/** The tables' picture and their slabs (render.ts `paintBoard`, `paintPiece`, `paintClock`: the same pixels). */
export function tableArt(): TableArt {
  const B = TABLE_BOARD;
  const pal = PARK_TABLE.palette;
  const px = TOWN_FEEL.housePxPerSquare;
  // The picture: the slab's top (80 px: its rim, the far lip a line lighter, the 64 px board in its middle), then a strip of the
  // slab's side color, then the pieces side by side (light, then dark), then the clock's characters.
  const TOP = 80;
  const kinds = Object.keys(TABLE_PIECES);
  const pw = 9;
  const ph = Math.max(...kinds.map((k) => TABLE_PIECES[k]!.length)) + 2;
  const img = document.createElement("canvas");
  img.width = Math.max(TOP, kinds.length * 2 * (pw + 1));
  img.height = TOP + 4 + ph + 1 + 7;
  const W = img.width;
  const H = img.height;
  const g = img.getContext("2d")!;
  g.fillStyle = pal["2"]!;
  g.fillRect(0, 0, TOP, TOP);
  g.fillStyle = pal["1"]!;
  g.fillRect(0, 0, TOP, 3);
  const edge = (TOP * (1 - B.board / B.half)) / 2;
  const cell = (TOP - 2 * edge) / 8;
  for (let r = 0; r < 8; r++)
    for (let f = 0; f < 8; f++) {
      g.fillStyle = (f + r) % 2 === 1 ? pal.D! : pal.L!;
      g.fillRect(edge + f * cell, edge + r * cell, cell, cell);
    }
  g.fillStyle = pal["4"]!;
  g.fillRect(0, TOP, W, 4);
  const cellOf = (x: number, y: number, w: number, h: number): Cell => ({ u0: x / W, v0: y / H, u1: (x + w) / W, v1: (y + h) / H, w, h });
  const piece = new Map<string, Cell>();
  const py = TOP + 4;
  kinds.forEach((kind, ki) =>
    [true, false].forEach((light, li) => {
      let rows = TABLE_PIECES[kind]!;
      // (Black's knight faces white.)
      if (!light && kind === "N") rows = rows.map((r) => [...r].reverse().join(""));
      const w = rows[0]!.length + 2;
      const h = rows.length + 2;
      const x0 = (ki * 2 + li) * (pw + 1);
      const y0 = py + (ph - h);
      const fill = (x: number, y: number) => rows[y - 1]?.[x - 1] === "#";
      const inside = (x: number, y: number) => fill(x, y) || rows[y - 1]?.[x - 1] === "x";
      for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++) {
          let col: string | null = null;
          if (fill(x, y)) col = light ? (fill(x + 1, y) ? TABLE_INK.light : TABLE_INK.lightShade) : fill(x - 1, y) ? TABLE_INK.dark : TABLE_INK.darkShade;
          else if (inside(x, y) || inside(x - 1, y) || inside(x + 1, y) || inside(x, y - 1) || inside(x, y + 1)) col = light ? TABLE_INK.lightLine : TABLE_INK.darkLine;
          if (col) {
            g.fillStyle = col;
            g.fillRect(x0 + x, y0 + y, 1, 1);
          }
        }
      piece.set(`${kind}${light ? "l" : "d"}`, cellOf(x0, y0, w, h));
    }),
  );
  // The clock's characters: black, their top edge lighter, a gray side a pixel under each lit one.
  const glyph = new Map<string, Cell>();
  const cy = py + ph + 1;
  let cx = 0;
  for (const ch of CLOCK_CHARS) {
    const rows = TABLE_DIGITS[ch]!;
    for (const side of [true, false])
      rows.forEach((row, j) => {
        for (let i = 0; i < row.length; i++) {
          if (row[i] !== "#" || j + (side ? 1 : 0) > 6) continue;
          g.fillStyle = side ? TABLE_CLOCK_INK.side : j === 0 || rows[j - 1]![i] !== "#" ? TABLE_CLOCK_INK.edge : TABLE_CLOCK_INK.face;
          g.fillRect(cx + i, cy + j + (side ? 1 : 0), 1, 1);
        }
      });
    glyph.set(ch, cellOf(cx, cy, rows[0]!.length, 7));
    cx += rows[0]!.length + 1;
  }
  const tops: TableArt["tops"] = [];
  const top = B.top / px;
  const low = (B.top - B.thick) / px;
  const h = B.half;
  const side = { u0: 1 / W, v0: (TOP + 1) / H, u1: 2 / W, v1: (TOP + 2) / H };
  for (const pr of PROPS) {
    if (pr.kind !== "table") continue;
    const { x, y } = pr;
    // Its top (the picture's first row at its far edge), and its four sides.
    tops.push({ pts: [[x - h, y - h, top], [x + h, y - h, top], [x + h, y + h, top], [x - h, y + h, top]], u0: 0, v0: 0, u1: TOP / W, v1: TOP / H });
    for (const [ax, ay, bx, by] of [[-h, -h, h, -h], [h, -h, h, h], [h, h, -h, h], [-h, h, -h, -h]] as const) tops.push({ pts: [[x + ax, y + ay, low], [x + bx, y + by, low], [x + bx, y + by, top], [x + ax, y + ay, top]], ...side });
  }
  return { img, tops, piece, glyph };
}

/** One table on the screen: where it stands, its game if two are playing, and what its clock last showed. */
interface Board {
  x: number;
  y: number;
  /** Its index in TABLES, and its first slot in the sprites. */
  table: number;
  slot: number;
  game: TableGame | null;
  /** (A finished slide is written once more, at rest.) */
  settled: boolean;
  clock: string;
  /** What each of its 32 piece slots shows now (its place on the board, NaN: none; its picture's key): only a slot that changes is written. */
  shown: Float64Array;
  kinds: string[];
}

export class Tables {
  private readonly boards: Board[] = [];
  private readonly set: SpriteSet;
  private states: TableState[] = [];
  private statesAt = -Infinity;
  private readonly at = { f: 0, g: 0 };
  private readonly q: OwnSprite = { x: 0, y: 0, z: 0, w: 0, h: 0, u0: 0, v0: 0, u1: 0, v1: 0, ox: 0 };
  /** (Tests) How many sprites were written since the town opened: none in a frame where no game moved and no clock turned. */
  writes = 0;

  /** `sprites`: makes the tables' sprites from their first look (`Engine.sprites` with the tables' picture). */
  constructor(
    private readonly art: TableArt,
    private readonly town: Town,
    sprites: (list: (OwnSprite | null)[]) => SpriteSet,
  ) {
    for (const pr of PROPS) if (pr.kind === "table") this.boards.push({ x: pr.x, y: pr.y, table: pr.table, slot: this.boards.length * SLOTS, game: null, settled: true, clock: "", shown: new Float64Array(64), kinds: [] });
    // Every table set up for a game, no clock.
    const still = setUp();
    const list: (OwnSprite | null)[] = [];
    for (const b of this.boards) {
      still.forEach((pc, k) => {
        list.push({ ...this.pieceSprite(b, pc, 0)! });
        b.shown[k * 2] = this.at.f;
        b.shown[k * 2 + 1] = this.at.g;
        b.kinds[k] = this.keyOf(pc);
      });
      for (let k = 0; k < CLOCK_SLOTS; k++) list.push(null);
    }
    this.set = sprites(list);
  }

  /** A piece's sprite on board `b` at `now` (null: taken). The one object, written again each call. */
  private keyOf(pc: TablePiece): string {
    return `${pc.kind}${pc.light ? "l" : "d"}`;
  }
  private pieceSprite(b: Board, pc: TablePiece, now: number): OwnSprite | null {
    if (!pieceAt(pc, now, this.at)) return null;
    const B = TABLE_BOARD;
    const c = this.art.piece.get(this.keyOf(pc))!;
    const sq = (2 * B.board) / 8;
    const q = this.q;
    // (Ranks across, white's on the west; files away from the a-file at the south edge.)
    q.x = b.x - B.board + this.at.f * sq;
    q.y = b.y - B.board + this.at.g * sq;
    q.z = B.top / TOWN_FEEL.housePxPerSquare;
    q.w = c.w * B.piecePx;
    q.h = c.h * B.piecePx;
    q.u0 = c.u0;
    q.v0 = c.v0;
    q.u1 = c.u1;
    q.v1 = c.v1;
    q.ox = 0;
    return q;
  }

  /** Board `b`'s pieces at `now`: only the slots whose piece moved, went or changed are written (a move's one or two). */
  private pieces(b: Board, pcs: readonly TablePiece[], now: number): void {
    for (let k = 0; k < 32; k++) {
      const pc = pcs[k]!;
      const q = this.pieceSprite(b, pc, now);
      const f = q ? this.at.f : NaN;
      const g = q ? this.at.g : NaN;
      const key = this.keyOf(pc);
      const was = b.shown;
      // (NaN is never equal to itself: a slot empty before and now is checked by both being empty.)
      if ((f === was[k * 2] || (Number.isNaN(f) && Number.isNaN(was[k * 2]!))) && (g === was[k * 2 + 1] || (Number.isNaN(g) && Number.isNaN(was[k * 2 + 1]!))) && key === b.kinds[k]) continue;
      was[k * 2] = f;
      was[k * 2 + 1] = g;
      b.kinds[k] = key;
      this.set.put(b.slot + k, q);
      this.writes++;
    }
  }

  /** Board `b`'s clock showing `text` ("": none): its characters side by side, centered over the middle of the board. */
  private showClock(b: Board, text: string): void {
    if (text === b.clock) return;
    b.clock = text;
    const B = TABLE_BOARD;
    const ps = B.clockPx;
    let w = 1;
    for (const ch of text) w += this.art.glyph.get(ch)!.w + 1;
    let x = (-w * ps) / 2;
    const q = this.q;
    for (let k = 0; k < CLOCK_SLOTS; k++) {
      const c = k < text.length ? (this.art.glyph.get(text[k]!) ?? null) : null;
      if (c) {
        q.x = b.x;
        q.y = b.y;
        q.z = B.top / TOWN_FEEL.housePxPerSquare + B.clockLift;
        q.w = c.w * ps;
        q.h = c.h * ps;
        q.ox = x + q.w / 2;
        q.u0 = c.u0;
        q.v0 = c.v0;
        q.u1 = c.u1;
        q.v1 = c.v1;
        x += (c.w + 1) * ps;
      }
      this.set.put(b.slot + 32 + k, c ? q : null);
    }
    this.writes += CLOCK_SLOTS;
  }

  /**
   * This frame: the games move on. `marks`: the engine's ground marks (the ring under a waiting table's free stool, drawn each
   * frame as every mark is).
   */
  step(now: number, marks: { mark(kind: "ring", x: number, y: number, half: number, border: number, color: number, alpha: number): void }): void {
    const f = TOWN_FEEL;
    if (now - this.statesAt >= SEATS_MS) {
      this.states = tableStates(this.town.people);
      this.statesAt = now;
    }
    // (The park past the fog's end: its sets aren't drawn, so nothing is written; the boards catch up the frame they're back, only
    // the slots that changed meanwhile. Dec 8, neon's second audit, #1.)
    const seen = this.set.seen;
    for (const b of this.boards) {
      const st = this.states[b.table];
      if (st?.kind === "waiting") {
        const stool = TABLES[b.table]!.stools[st.free]!;
        marks.mark("ring", stool.c, stool.r, f.tableRingR, 0.16, RING, 0.55 + 0.2 * Math.sin(now / f.tableRingPulseMs));
      }
      if (!seen) continue;
      if (st?.kind !== "playing") {
        // (Its players got up: set up again, no clock.)
        if (b.game) {
          b.game = null;
          b.settled = true;
          this.pieces(b, setUp(), 0);
          this.showClock(b, "");
        }
        continue;
      }
      const game = (b.game ??= newGame(now));
      if (stepGame(game, now)) b.settled = false;
      // A move showing (a piece sliding, one being taken): its pieces written this frame; once more at rest, then left alone.
      if (!b.settled) {
        this.pieces(b, game.pcs, now);
        b.settled = now > game.busyTo;
      }
      this.showClock(b, clockText((now - game.since) / 1000));
    }
  }
}
