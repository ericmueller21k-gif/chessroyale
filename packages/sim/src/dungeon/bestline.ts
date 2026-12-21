/**
 * The best line through a token maze: an exact search over (tile, the last move's way, the lit piece, minions beaten) with the whole map
 * known, every fight won and tokens unlimited, for the fewest tokens spent on average, to the goal or the move that meets the dungeon's
 * boss (Santa: his fight won ends the run). The wall of ice stands (`Moves.wall`). The roll is chance (`DUNGEON_TOKENS.roll`'s weights,
 * rolled again for free while neither the pawn nor the lit piece can move, as state.ts `rollAfter` does), so the answer is a policy and an
 * expected cost, not one path. A king's move is free; every other move spends one token. The moves are the game's own (rules.ts
 * `reachable`, `stopOf`, `lastDirOf`, through `Moves`). The side boss is never fought.
 *
 * Optionally the line must also take one place on the way (a present: a move ends on it; a piece to pick up: a walk crosses it, and the next
 * roll is that piece): the difference in expected cost is what the detour costs.
 */
import { DUNGEON_TOKENS } from "@chessroyale/core";
import { DIRS, groupOf, isGoal, lastDirOf, walkable, type Dir, type Piece, type PickupPiece, type Place, type Tile } from "../../../app/src/dungeon-tokens/rules.ts";
import { SPECIALS, type Special } from "../../../app/src/dungeon-tokens/state.ts";
import type { Moves } from "./run.ts";

const LASTS: readonly (Dir | null)[] = [null, ...DIRS];
const lastIdx = (l: Dir | null) => (l === null ? 0 : DIRS.indexOf(l) + 1);

/** The main minions in the order the way to the goal meets them (the side boss left out; a pair, fought together, once: its first). */
export function mainOrder(p: Place): string[] {
  const n = p.w * p.d;
  const dist = new Int32Array(n).fill(-1);
  const s = p.start.r * p.w + p.start.c;
  dist[s] = 0;
  const q = [s];
  while (q.length) {
    const i = q.shift()!;
    for (const j of [i - 1, i + 1, i - p.w, i + p.w])
      if (j >= 0 && j < n && Math.abs((j % p.w) - (i % p.w)) <= 1 && dist[j]! < 0 && walkable(p, j % p.w, Math.floor(j / p.w))) {
        dist[j] = dist[i]! + 1;
        q.push(j);
      }
  }
  return p.minions.filter((m) => !m.side && groupOf(p, m)[0]!.id === m.id).sort((a, b) => dist[a.r * p.w + a.c]! - dist[b.r * p.w + b.c]!).map((m) => m.id);
}

/** One move from a state: the piece, the tile picked, and where it leaves you. */
interface Edge {
  piece: Piece;
  to: Tile;
  cost: number;
  /** The next state's index (tile, last, stage), or -1: the goal. */
  next: number;
  /** The walk crossed the target place (a piece to pick up), or ended on it (a present). */
  hits: boolean;
}

export interface Target {
  tile: Tile;
  /** A piece to pick up (crossed on a walk; the next roll is it), or a present (a move must end on it). */
  pickup?: PickupPiece;
}

export interface BestLine {
  p: Place;
  order: string[];
  /** Expected tokens from each state (tile, last, stage), the roll still to come; and with each roll lit. */
  W: Float64Array;
  V: Float64Array;
  /** The expected tokens from the start, before the first roll. */
  start: number;
  stateOf(at: Tile, last: Dir | null, stage: number): number;
  /** The best move from a state with `roll` lit (null: none). */
  best(at: Tile, last: Dir | null, stage: number, roll: Special): { piece: Piece; to: Tile } | null;
}

/**
 * Solves the best line (value iteration until nothing moves by 1e-9; it throws if 5,000 sweeps don't get there). `target`: a place the line must take before the goal (its states
 * get a second layer: taken or not).
 */
export function solve(p: Place, moves: Moves, target?: Target): BestLine {
  const order = mainOrder(p);
  const T = p.w * p.d;
  const S = order.length + 1;
  const layers = target ? 2 : 1;
  const nState = T * LASTS.length * S * layers;
  const idx = (i: number, l: number, s: number, k: number) => ((k * S + s) * LASTS.length + l) * T + i;
  const w = DUNGEON_TOKENS.roll;
  const edges: (Edge[] | null)[][] = [];
  const rollP: Float64Array[] = [];
  const valid = new Uint8Array(nState);
  const tIdx = target ? target.tile.r * p.w + target.tile.c : -1;
  for (let k = 0; k < layers; k++)
    for (let s = 0; s < S; s++)
      for (let l = 0; l < LASTS.length; l++)
        for (let i = 0; i < T; i++) {
          const at = { c: i % p.w, r: Math.floor(i / p.w) };
          const id = idx(i, l, s, k);
          if (!walkable(p, at.c, at.r) || isGoal(p, at)) continue;
          valid[id] = 1;
          // (A pair is beaten together: `groupOf`.)
          const beaten = order.slice(0, s).flatMap((id) => groupOf(p, p.minions.find((m) => m.id === id)!).map((m) => m.id));
          const per: (Edge[] | null)[] = [];
          for (const piece of ["pawn", ...SPECIALS] as Piece[]) {
            const list: Edge[] = [];
            for (const to of moves.reachable(piece, at, beaten, LASTS[l]!)) {
              const st = moves.stop(piece, at, to, beaten);
              if (!st.walk.length) continue;
              let ns = s;
              if (st.minion) {
                if (st.minion.side || groupOf(p, st.minion)[0]!.id !== order[s]) continue;
                ns = s + 1;
              }
              const last = lastDirOf(at, st.walk);
              const end = st.at;
              const hits = !!target && (target.pickup ? st.walk.some((t) => t.c === target.tile.c && t.r === target.tile.r) : !st.minion && end.c === target.tile.c && end.r === target.tile.r);
              const nk = k === 1 || hits ? 1 : 0;
              // (The goal ends it, or the dungeon's boss beaten: state.ts \`land\`. Once the target is taken.)
              const goal = (!st.minion && isGoal(p, end)) || !!st.minion?.boss;
              const next = goal && (!target || nk === 1) ? -1 : goal ? -2 : idx(end.r * p.w + end.c, lastIdx(last), ns, layers === 2 ? nk : 0);
              if (next === -2) continue;
              list.push({ piece, to, cost: piece === "king" ? 0 : 1, next, hits: hits && k === 0 });
            }
            per.push(list.length ? list : null);
          }
          edges[id] = per;
          // The roll's odds here (`rollAfter`): by weight while the pawn can move, else only among pieces that can (rolled again for free).
          const pawnCan = !!per[0];
          const ws = SPECIALS.map((sp, j) => (pawnCan || per[j + 1] ? w[sp] : 0));
          const sum = ws.reduce((a, b) => a + b, 0);
          rollP[id] = new Float64Array(ws.map((x) => (sum ? x / sum : 0)));
          if (!sum) rollP[id]![SPECIALS.indexOf("king")] = 1;
        }
  // States the goal can't be reached from (a stage's minion behind you, the pocket behind the wall of ice): their cost would only grow with
  // every sweep, and the sweeps would never settle. They're left out, at a cost no line takes.
  const alive = new Uint8Array(nState);
  for (let changed = true; changed; ) {
    changed = false;
    for (let id = nState - 1; id >= 0; id--)
      if (valid[id] && !alive[id] && edges[id]!.some((list) => list?.some((e) => e.next === -1 || (e.next >= 0 && alive[e.next])))) ((alive[id] = 1), (changed = true));
  }
  const DEAD = 1e6;
  const W = new Float64Array(nState);
  const V = new Float64Array(nState * SPECIALS.length);
  for (let id = 0; id < nState; id++) if (!alive[id]) ((W[id] = DEAD), V.fill(DEAD, id * SPECIALS.length, (id + 1) * SPECIALS.length));
  const after = (e: Edge, forced: number) => (e.next < 0 ? 0 : forced >= 0 ? V[e.next * SPECIALS.length + forced]! : W[e.next]!);
  const pick = target?.pickup ? SPECIALS.indexOf(target.pickup) : -1;
  for (let it = 0; it < 5000; it++) {
    let delta = 0;
    // (Last state first: a move leads to a later stage or layer, and the maze climbs north, so values flow down the indexes and one sweep
    // this way carries them far. The fixed point is the same either way.)
    for (let id = nState - 1; id >= 0; id--) {
      if (!alive[id]) continue;
      const per = edges[id]!;
      let wv = 0;
      for (let r = 0; r < SPECIALS.length; r++) {
        let best = Infinity;
        for (const list of [per[0], per[r + 1]])
          if (list)
            for (const e of list) {
              // (A piece picked up lights itself next, unless it can't move and the pawn can't either.)
              const forced = e.hits && pick >= 0 && e.next >= 0 && rollP[e.next]![pick]! > 0 ? pick : -1;
              const v = e.cost + after(e, forced);
              if (v < best) best = v;
            }
        if (best === Infinity) best = DEAD;
        V[id * SPECIALS.length + r] = best;
        wv += rollP[id]![r]! * best;
      }
      delta = Math.max(delta, Math.abs(wv - W[id]!));
      W[id] = wv;
    }
    if (delta < 1e-9) break;
    if (it === 4999) throw new Error("the best line's sweeps didn't settle");
  }
  const stateOf = (at: Tile, last: Dir | null, stage: number) => idx(at.r * p.w + at.c, lastIdx(last), stage, 0);
  const startId = stateOf(p.start, null, 0);
  return {
    p,
    order,
    W,
    V,
    start: W[startId]!,
    stateOf,
    best(at, last, stage, roll) {
      const id = stateOf(at, last, stage);
      const per = edges[id];
      if (!per) return null;
      const r = SPECIALS.indexOf(roll);
      let best: Edge | null = null;
      let bv = Infinity;
      for (const list of [per[0], per[r + 1]])
        if (list)
          for (const e of list) {
            const v = e.cost + after(e, -1);
            if (v < bv - 1e-12) ((bv = v), (best = e));
          }
      return best ? { piece: best.piece, to: best.to } : null;
    },
  };
}
