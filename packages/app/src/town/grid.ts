/**
 * A grid over the town (Nov 28, the town's structure, phase 4: "only what's near"): what stands still (a box, a home's or a prop's
 * item) is listed once, in the cell its anchor is in; a frame asks for the cells within reach of the camera's focus and visits only
 * what's listed there, so placing and sorting cost what's near, whatever the town's size.
 *
 * Pure (no canvas, no camera): squares in, ids out. The world is `cols` x `rows` squares, a square's middle at whole numbers (the
 * camera's convention), wrapping either way as told. Nothing is allocated once it's built: `near` writes into the caller's array.
 */
export interface Grid {
  /** A cell's side, in squares. */
  readonly cell: number;
  /** Lists `id` in the cell that (x, y) is in (wrapped where the world wraps; off the world: its nearest edge cell). */
  add(id: number, x: number, y: number): void;
  /** No more adds: packs the lists. (`near` does it if nobody has.) */
  seal(): void;
  /**
   * Every id listed within reach of (x, y), into `out` (each once); returns how many. The reach is the camera's rim's shape: `reach`
   * squares along the way (hx, hy) it faces (a unit vector) and `reach * stretch` across it; what's more than `behind` squares behind
   * it is left out too (no heading: a circle of `reach`, nothing behind left out). By the cell: a cell whose things could be in reach
   * comes whole, so some past it come too; none within it is ever missed.
   */
  near(x: number, y: number, reach: number, out: Int32Array, hx?: number, hy?: number, behind?: number, stretch?: number): number;
  /** (Tests) How many cells the last `near` read (cells with nothing listed aren't counted). */
  readonly visited: number;
}

/** A grid of `cell`-square cells over a world of `cols` x `rows` squares. */
export function makeGrid(cols: number, rows: number, cell: number, wrapX: boolean, wrapY: boolean): Grid {
  const nx = Math.ceil(cols / cell);
  const ny = Math.ceil(rows / cell);
  const lists: number[][] = Array.from({ length: nx * ny }, () => []);
  let start: Int32Array | null = null;
  let ids = new Int32Array(0);
  const wrap = (v: number, n: number) => ((v % n) + n) % n;
  /** The cell index along one axis of the square coordinate `v` (a square spans v - 0.5 to v + 0.5), or -1 off a world that doesn't wrap. */
  const cellOf = (v: number, n: number, cells: number, wraps: boolean): number => {
    const u = v + 0.5;
    if (wraps) return Math.min(cells - 1, Math.floor(wrap(u, n) / cell));
    return Math.min(cells - 1, Math.max(0, Math.floor(u / cell)));
  };
  const seal = () => {
    if (start) return;
    start = new Int32Array(nx * ny + 1);
    let n = 0;
    for (let k = 0; k < lists.length; k++) ((start[k] = n), (n += lists[k]!.length));
    start[lists.length] = n;
    ids = new Int32Array(n);
    n = 0;
    for (const l of lists) for (const id of l) ids[n++] = id;
  };
  /** The cells along one axis within `reach` of `v`: the first, and how many (walking up, wrapping). */
  const span = (v: number, reach: number, n: number, cells: number, wraps: boolean, out: { from: number; count: number }) => {
    // (The whole way round, or near enough that the two ends meet.)
    if (wraps && 2 * reach + cell >= n) return ((out.from = 0), void (out.count = cells));
    // (A world that doesn't wrap: its edge cells hold what's listed past the edge, so a reach off the world still reads one.)
    const a = cellOf(v - reach, n, cells, wraps);
    const b = cellOf(v + reach, n, cells, wraps);
    out.from = a;
    out.count = wraps ? wrap(b - a, cells) + 1 : b - a + 1;
  };
  /** A cell's middle along one axis, in squares. */
  const mid = (c: number) => c * cell + cell / 2 - 0.5;
  /** How far the farthest thing listed in each cell is from its middle (squares). */
  const rad = new Float64Array(nx * ny);
  const sx = { from: 0, count: 0 };
  const sy = { from: 0, count: 0 };
  const g = {
    cell,
    visited: 0,
    add(id: number, x: number, y: number): void {
      if (start) throw new Error("town grid: sealed");
      const cx = cellOf(x, cols, nx, wrapX);
      const cy = cellOf(y, rows, ny, wrapY);
      const k = cy * nx + cx;
      lists[k]!.push(id);
      let ox = x - mid(cx);
      let oy = y - mid(cy);
      if (wrapX) ox = wrap(ox + cols / 2, cols) - cols / 2;
      if (wrapY) oy = wrap(oy + rows / 2, rows) - rows / 2;
      rad[k] = Math.max(rad[k]!, Math.sqrt(ox * ox + oy * oy));
    },
    seal,
    near(x: number, y: number, reach: number, out: Int32Array, hx = 0, hy = 0, behind = Infinity, stretch = 1): number {
      seal();
      // (The widest the reach comes, whichever way the camera faces: what the spans and the first test go by.)
      const wide = reach * Math.max(1, stretch);
      // (A thing `r` from its cell's middle is up to this much nearer the camera in the rim's measure, where across counts 1 / stretch.)
      const slack = Math.max(1, 1 / stretch);
      span(x, wide, cols, nx, wrapX, sx);
      span(y, wide, rows, ny, wrapY, sy);
      let n = 0;
      let visited = 0;
      for (let j = 0; j < sy.count; j++) {
        const cy = (sy.from + j) % ny;
        // (The cell's middle's offset from (x, y), the shortest way round.)
        let oy = mid(cy) - y;
        if (wrapY) oy = wrap(oy + rows / 2, rows) - rows / 2;
        for (let i = 0; i < sx.count; i++) {
          const cx = (sx.from + i) % nx;
          const k = cy * nx + cx;
          if (start![k] === start![k + 1]) continue;
          let ox = mid(cx) - x;
          if (wrapX) ox = wrap(ox + cols / 2, cols) - cols / 2;
          // (Everything listed here is within `r` of its middle: all of it past the reach, or all of it behind, and it's left out.)
          const r = rad[k]!;
          if (ox * ox + oy * oy > (wide + r) * (wide + r)) continue;
          // (A cell half the world away is reached either way round: which side of the camera its things are on isn't one answer.)
          const round = (wrapX && Math.abs(ox) + r >= cols / 2) || (wrapY && Math.abs(oy) + r >= rows / 2);
          if (!round && (hx !== 0 || hy !== 0)) {
            const ahead = ox * hx + oy * hy;
            if (ahead + r < -behind) continue;
            const across = (ox * hy - oy * hx) / stretch;
            const far = reach + r * slack;
            if (across * across + ahead * ahead > far * far) continue;
          }
          visited++;
          for (let e = start![k]!; e < start![k + 1]!; e++) out[n++] = ids[e]!;
        }
      }
      g.visited = visited;
      return n;
    },
  };
  return g;
}
