/**
 * The learned case reader: a small network that gives each counted move a number per story, added up over all of a player's games. The
 * numbers it learned come from outside the repository (`Weights`); this file is only the arithmetic, the same as
 * packages/sim/scripts/case-reader-b/model.py's (checked against it by case-reader-b.test.ts). No library, one CPU thread.
 */
import { CASE_ENGINE_STORIES, CASE_STORIES, type CasePlayer } from "../case-reader/format.ts";
import { encodePlayer, GAME_FEATURES, MOVE_FEATURES, TIMING_FEATURES, type EncodedPlayer } from "./encode.ts";

/** A table of numbers, row after row. */
export interface Table {
  shape: number[];
  data: Float32Array;
}
export interface Weights {
  /** Tables by the names PyTorch gives them. */
  tables: Record<string, Table>;
  /** Whether it learned from think times. */
  timing: boolean;
  /**
   * What a raw score is worth: the log of how much likelier an engine user is to get it than an honest player, a + b × score, by how many
   * moves counted (the last row whose `moves` is reached). Fitted on players the network never learned from.
   */
  scale: { moves: number; a: number; b: number }[];
  /** The bar for "stands out" (on that log ratio), and the fewest counted moves a reading rests on. */
  flag: number;
  least: number;
}

const S = CASE_STORIES.length;
const gelu = (x: number) => 0.5 * x * (1 + Math.tanh(0.7978845608028654 * (x + 0.044715 * x * x * x)));
const sigmoid = (x: number) => 1 / (1 + Math.exp(-x));

/** weight · x + bias, into `out` from `o`. */
function linear(w: Table, b: Table, x: Float32Array, xo: number, out: Float32Array, o: number): void {
  const [rows, cols] = w.shape as [number, number];
  for (let i = 0; i < rows; i++) {
    let t = b.data[i]!;
    const at = i * cols;
    for (let j = 0; j < cols; j++) t += w.data[at + j]! * x[xo + j]!;
    out[o + i] = t;
  }
}

/** One direction of PyTorch's GRU over n rows of x; writes its state into `out` (rows of `width`) from column `col`. */
function gru(t: Record<string, Table>, name: string, back: boolean, x: Float32Array, n: number, size: number, out: Float32Array, width: number, col: number): void {
  const end = back ? "_l0_reverse" : "_l0";
  const wi = t[`${name}.weight_ih${end}`]!;
  const wh = t[`${name}.weight_hh${end}`]!;
  const bi = t[`${name}.bias_ih${end}`]!;
  const bh = t[`${name}.bias_hh${end}`]!;
  const d = wh.shape[1]!;
  let h = new Float32Array(d);
  const a = new Float32Array(3 * d);
  const c = new Float32Array(3 * d);
  for (let k = 0; k < n; k++) {
    const row = back ? n - 1 - k : k;
    linear(wi, bi, x, row * size, a, 0);
    linear(wh, bh, h, 0, c, 0);
    const next = new Float32Array(d);
    for (let i = 0; i < d; i++) {
      const reset = sigmoid(a[i]! + c[i]!);
      const keep = sigmoid(a[d + i]! + c[d + i]!);
      next[i] = (1 - keep) * Math.tanh(a[2 * d + i]! + reset * c[2 * d + i]!) + keep * h[i]!;
    }
    h = next;
    out.set(h, row * width + col);
  }
}

export interface RawRead {
  /** Each story's score, and each move's part of it (rows of CASE_STORIES; zeros for a move that doesn't count). */
  total: Float32Array;
  parts: Float32Array;
}

export function run(e: EncodedPlayer, w: Weights): RawRead {
  const t = w.tables;
  const n = e.counted.length;
  const N = e.start.length - 1;
  const d = t["move1.weight"]!.shape[0]!;
  const total = Float32Array.from(t["start"]!.data);
  const parts = new Float32Array(n * S);
  const h = new Float32Array(n * d);
  const x = new Float32Array(MOVE_FEATURES + GAME_FEATURES);
  const mid = new Float32Array(d);
  const act = (a: Float32Array, o: number, len: number) => {
    for (let i = o; i < o + len; i++) a[i] = gelu(a[i]!);
  };
  for (let g = 0; g < N; g++)
    for (let r = e.start[g]!; r < e.start[g + 1]!; r++) {
      x.set(e.moves.subarray(r * MOVE_FEATURES, (r + 1) * MOVE_FEATURES));
      if (!w.timing) for (const k of TIMING_FEATURES) x[k] = 0;
      x.set(e.games.subarray(g * GAME_FEATURES, (g + 1) * GAME_FEATURES), MOVE_FEATURES);
      linear(t["move1.weight"]!, t["move1.bias"]!, x, 0, mid, 0);
      act(mid, 0, d);
      linear(t["move2.weight"]!, t["move2.bias"]!, mid, 0, h, r * d);
      act(h, r * d, d);
    }
  const byGame = !!t["game_mix.weight"];
  const byPlayer = byGame && Object.keys(t).some((k) => k.startsWith("player_gru"));
  const s = new Float32Array(byGame ? n * d : 0);
  const v = new Float32Array(byGame ? N * d : 0);
  const c = new Float32Array(byPlayer ? N * d : 0);
  const whole = new Float32Array(byPlayer ? d : 0);
  if (byGame)
    for (let g = 0; g < N; g++) {
      const a = e.start[g]!;
      const len = e.start[g + 1]! - a;
      const inRows = h.subarray(a * d, (a + len) * d);
      const outRows = s.subarray(a * d, (a + len) * d);
      gru(t, "game_gru", false, inRows, len, d, outRows, d, 0);
      gru(t, "game_gru", true, inRows, len, d, outRows, d, d / 2);
      const q = new Float32Array(2 * d + GAME_FEATURES);
      for (let i = 0; i < d; i++) {
        let sum = 0;
        let most = -1;
        for (let r = 0; r < len; r++) {
          sum += outRows[r * d + i]!;
          most = Math.max(most, outRows[r * d + i]!);
        }
        q[i] = sum / Math.max(1, len);
        q[d + i] = len ? most : -1;
      }
      q.set(e.games.subarray(g * GAME_FEATURES, (g + 1) * GAME_FEATURES), 2 * d);
      linear(t["game_mix.weight"]!, t["game_mix.bias"]!, q, 0, v, g * d);
      act(v, g * d, d);
    }
  const usual = new Float32Array(byPlayer ? d : 0);
  if (byPlayer) {
    // The player's averages over the counted moves, and their spread.
    const q = new Float32Array(2 * MOVE_FEATURES);
    let many = 0;
    for (let r = 0; r < n; r++) {
      if (!e.counted[r]) continue;
      many++;
      for (let i = 0; i < MOVE_FEATURES; i++) {
        const y = !w.timing && TIMING_FEATURES.includes(i) ? 0 : e.moves[r * MOVE_FEATURES + i]!;
        q[i]! += y;
        q[MOVE_FEATURES + i]! += y * y;
      }
    }
    for (let i = 0; i < MOVE_FEATURES; i++) {
      q[i]! /= Math.max(1, many);
      q[MOVE_FEATURES + i] = Math.max(0, q[MOVE_FEATURES + i]! / Math.max(1, many) - q[i]! * q[i]!);
    }
    linear(t["usual.weight"]!, t["usual.bias"]!, q, 0, usual, 0);
    act(usual, 0, d);
    gru(t, "player_gru", false, v, N, d, c, d, 0);
    gru(t, "player_gru", true, v, N, d, c, d, d / 2);
    for (let g = 0; g < N; g++) for (let i = 0; i < d; i++) whole[i]! += c[g * d + i]! / N;
  }
  const row = new Float32Array(t["head1.weight"]!.shape[1]!);
  const out = new Float32Array(S + 1);
  for (let g = 0; g < N; g++)
    for (let r = e.start[g]!; r < e.start[g + 1]!; r++) {
      if (!e.counted[r]) continue;
      row.set(h.subarray(r * d, (r + 1) * d));
      if (byGame) {
        row.set(s.subarray(r * d, (r + 1) * d), d);
        row.set(v.subarray(g * d, (g + 1) * d), 2 * d);
      }
      if (byPlayer) {
        row.set(usual, 3 * d);
        row.set(c.subarray(g * d, (g + 1) * d), 4 * d);
        row.set(whole, 5 * d);
      }
      linear(t["head1.weight"]!, t["head1.bias"]!, row, 0, mid, 0);
      act(mid, 0, d);
      linear(t["head2.weight"]!, t["head2.bias"]!, mid, 0, out, 0);
      for (let k = 0; k < S; k++) {
        parts[r * S + k] = out[k]!;
        total[k]! += out[k]!;
      }
    }
  return { total, parts };
}

const lse = (xs: number[]) => {
  const m = Math.max(...xs);
  return m + Math.log(xs.reduce((t, x) => t + Math.exp(x - m), 0));
};
const isEngine = CASE_STORIES.map((x) => CASE_ENGINE_STORIES.includes(x));
/** The log odds of any engine story against any honest one, from the stories' scores. */
export const engineScore = (total: ArrayLike<number>): number => lse(CASE_STORIES.flatMap((_, k) => (isEngine[k] ? [total[k]!] : []))) - lse(CASE_STORIES.flatMap((_, k) => (isEngine[k] ? [] : [total[k]!])));

export interface CaseReading {
  games: number;
  counted: number;
  /** The log of how much likelier these games are from an engine user than from an honest player. */
  weight: number;
  /** The chance of any engine use, taking `share` of players to be engine users. */
  engine: number;
  stories: Record<string, number>;
  /** False: not enough to say. */
  enough: boolean;
  flag: boolean;
  /** The moves that weighed most toward an engine: how far the score falls without each, largest first. */
  weighed: { game: number; ply: number; weight: number }[];
}

export function readCase(p: CasePlayer, w: Weights, share: number): CaseReading {
  const e = encodePlayer(p);
  const { total, parts } = run(e, w);
  const counted = e.counted.reduce((a, b) => a + b, 0);
  const score = engineScore(total);
  const s = [...w.scale].reverse().find((x) => counted >= x.moves) ?? w.scale[0]!;
  const weight = s.a + s.b * score;
  const engine = sigmoid(Math.log(share / (1 - share)) + weight);
  const within = (yes: boolean) => lse(CASE_STORIES.flatMap((_, k) => (isEngine[k] === yes ? [total[k]!] : [])));
  const stories = Object.fromEntries(CASE_STORIES.map((x, k) => [x, (isEngine[k] ? engine : 1 - engine) * Math.exp(total[k]! - within(isEngine[k]!))]));
  const weighed: CaseReading["weighed"] = [];
  for (let g = 0; g + 1 < e.start.length; g++)
    for (let r = e.start[g]!; r < e.start[g + 1]!; r++)
      if (e.counted[r]) weighed.push({ game: g, ply: e.ply[r]!, weight: s.b * (score - engineScore(total.map((x, k) => x - parts[r * S + k]!))) });
  weighed.sort((a, b) => b.weight - a.weight);
  // Enough: some games to go on, and a reading that settles it either way (nine to one).
  const enough = counted >= w.least && (engine >= 0.9 || engine <= 0.1);
  return { games: p.games.length, counted, weight, engine, stories, enough, flag: counted >= w.least && weight >= w.flag, weighed: weighed.slice(0, 12) };
}

/** The learned numbers' file: a JSON line (each table's name and shape, and the settings), then the tables' numbers (float32). */
export function parseWeights(buf: Uint8Array): Weights {
  const cut = buf.indexOf(10);
  const head = JSON.parse(new TextDecoder().decode(buf.subarray(0, cut))) as Omit<Weights, "tables"> & { tables: [string, number[]][] };
  const data = new Float32Array(new Uint8Array(buf.subarray(cut + 1)).buffer);
  const tables: Record<string, Table> = {};
  let at = 0;
  for (const [name, shape] of head.tables) {
    const size = shape.reduce((a, b) => a * b, 1);
    tables[name] = { shape, data: data.subarray(at, at + size) };
    at += size;
  }
  return { ...head, tables };
}
