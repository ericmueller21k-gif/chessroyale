/** A small board for reading many public games quickly: pieces on 64 squares, attacks, exchanges on one square, mate in one. */
export const VAL = [0, 1, 3, 3.2, 5, 9, 100];
// White 1..6 (P N B R Q K), Black −1..−6; a1 = 0.
const PC: Record<string, number> = { p: 1, n: 2, b: 3, r: 4, q: 5, k: 6 };
export const sq = (s: string) => s.charCodeAt(0) - 97 + 8 * (s.charCodeAt(1) - 49);
export const name = (i: number) => String.fromCharCode(97 + (i & 7)) + ((i >> 3) + 1);
const on = (f: number, r: number) => f >= 0 && f < 8 && r >= 0 && r < 8;
const jumps = (d: [number, number][]) => Array.from({ length: 64 }, (_, i) => d.map(([x, y]) => [(i & 7) + x, (i >> 3) + y] as const).filter(([x, y]) => on(x, y)).map(([x, y]) => x + 8 * y));
const KN = jumps([[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]]);
const DIRS: [number, number][] = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
const KI = jumps(DIRS);
const RAY = Array.from({ length: 64 }, (_, i) => DIRS.map(([x, y]) => {
  const o: number[] = [];
  for (let f = (i & 7) + x, r = (i >> 3) + y; on(f, r); f += x, r += y) o.push(f + 8 * r);
  return o;
}));
export type Board = Int8Array;
export const start = (): Board => Int8Array.from([4, 2, 3, 5, 6, 3, 2, 4, ...Array(8).fill(1), ...Array(32).fill(0), ...Array(8).fill(-1), -4, -2, -3, -5, -6, -3, -2, -4]);

/** Plays a UCI move; returns the value of what it took (en passant too). */
export function play(b: Board, uci: string): number {
  const f = sq(uci);
  const t = sq(uci.slice(2));
  const p = b[f]!;
  let took = VAL[Math.abs(b[t]!)]!;
  if (Math.abs(p) === 1 && (f & 7) !== (t & 7) && !b[t]) (b[(f & 56) + (t & 7)] = 0), (took = 1);
  b[t] = uci[4] ? Math.sign(p) * PC[uci[4]]! : p;
  b[f] = 0;
  if (Math.abs(p) === 6 && Math.abs(f - t) === 2) {
    const [a, c] = t > f ? [t + 1, t - 1] : [t - 2, t + 1];
    b[c] = b[a]!;
    b[a] = 0;
  }
  return took;
}

/** Squares of side `s`'s pieces that attack `t`. */
export function attackers(b: Board, t: number, s: 1 | -1): number[] {
  const o: number[] = [];
  const r = (t >> 3) - s;
  if (r >= 0 && r < 8) for (const d of [-1, 1]) if (on((t & 7) + d, r) && b[r * 8 + (t & 7) + d] === s) o.push(r * 8 + (t & 7) + d);
  for (const i of KN[t]!) if (b[i] === 2 * s) o.push(i);
  for (const i of KI[t]!) if (b[i] === 6 * s) o.push(i);
  RAY[t]!.forEach((ray, d) => {
    for (const i of ray) {
      const p = b[i]! * s;
      if (!b[i]) continue;
      if (p === 5 || p === (d < 4 ? 4 : 3)) o.push(i);
      break;
    }
  });
  return o;
}
export const kingOf = (b: Board, s: 1 | -1) => b.indexOf(6 * s);
export const inCheck = (b: Board, s: 1 | -1) => attackers(b, kingOf(b, s), -s as 1 | -1).length > 0;

/** What side `s` wins by starting captures on `t` (in pawns, 0 when it's best not to), and the piece it starts with. Pins to the king count for the first capture. */
export function exchange(b: Board, t: number, s: 1 | -1, top = true): { gain: number; from: number } {
  const best = { gain: 0, from: -1 };
  const from = attackers(b, t, s).sort((x, y) => Math.abs(b[x]!) - Math.abs(b[y]!));
  const took = VAL[Math.abs(b[t]!)]!;
  for (const f of from) {
    const p = b[f]!;
    const was = b[t]!;
    b[t] = p;
    b[f] = 0;
    const legal = !inCheck(b, s);
    const g = legal ? took - exchange(b, t, -s as 1 | -1, false).gain : -1;
    b[f] = p;
    b[t] = was;
    if (legal && g > best.gain) (best.gain = g), (best.from = f);
    if (legal && !top) break;
  }
  return best;
}

/** Every move of side `s` that may be legal (castling and en passant left out), checked for the king's safety by `tryMove`. */
function* moves(b: Board, s: 1 | -1): Generator<[number, number]> {
  for (let f = 0; f < 64; f++) {
    const p = b[f]! * s;
    if (p <= 0) continue;
    if (p === 1) {
      const u = f + 8 * s;
      if (u < 0 || u > 63) continue;
      if (!b[u]) {
        yield [f, u];
        if (f >> 3 === (s === 1 ? 1 : 6) && !b[u + 8 * s]) yield [f, u + 8 * s];
      }
      for (const d of [-1, 1]) if (on((f & 7) + d, 0) && b[u + d]! * s < 0) yield [f, u + d];
    } else if (p === 2 || p === 6) {
      for (const t of (p === 2 ? KN : KI)[f]!) if (b[t]! * s <= 0) yield [f, t];
    } else
      for (let d = p === 3 ? 4 : 0; d < (p === 4 ? 4 : 8); d++)
        for (const t of RAY[f]![d]!) {
          if (b[t]! * s > 0) break;
          yield [f, t];
          if (b[t]) break;
        }
  }
}
/** The number of legal moves (castling and en passant left out) and the first mate in one, if there is one (promotions to a queen). */
export function look(b: Board, s: 1 | -1): { legal: number; mate: string | null } {
  let legal = 0;
  let mate: string | null = null;
  const e = -s as 1 | -1;
  for (const [f, t] of moves(b, s)) {
    const p = b[f]!;
    const was = b[t]!;
    const promo = Math.abs(p) === 1 && (t >> 3 === 0 || t >> 3 === 7);
    b[t] = promo ? 5 * s : p;
    b[f] = 0;
    if (!inCheck(b, s)) {
      legal++;
      if (!mate && inCheck(b, e)) {
        let out = false;
        for (const [g, u] of moves(b, e)) {
          const q = b[g]!;
          const w = b[u]!;
          b[u] = q;
          b[g] = 0;
          out = !inCheck(b, e);
          b[g] = q;
          b[u] = w;
          if (out) break;
        }
        if (!out) mate = name(f) + name(t) + (promo ? "q" : "");
      }
    }
    b[f] = p;
    b[t] = was;
  }
  return { legal, mate };
}
