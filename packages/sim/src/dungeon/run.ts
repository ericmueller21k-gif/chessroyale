/**
 * One run through the token maze by a bot, step by step through the game's own code: `usable` and `reachable` for the choices, then
 * `startMove`, `endWalk`, `land` and `settle` (state.ts) as the screen calls them. The bots see only what the fog shows (`Run.seen`).
 * Only the fight's result and the match's challenges are drawn here (model.ts).
 */
import { DUNGEON_TOKENS, mulberry32 } from "@chessroyale/core";
import { groupOf, isGoal, reachable, sightOf, stopOf, walkable, type Minion, type Piece, type Place, type Tile } from "../../../app/src/dungeon-tokens/rules.ts";
import { endWalk, keyOf, land, newRun, outOfTokens, settle, spend, startMove, usable, type Run, type Token } from "../../../app/src/dungeon-tokens/state.ts";
import type { BestLine } from "./bestline.ts";
import { matchRewards, winChance } from "./model.ts";

export const TOKENS: readonly Token[] = ["pawn", "knight", "bishop", "rook", "queen"];
export type BotName = "careful" | "typical" | "careless";
export const BOTS: readonly BotName[] = ["careful", "typical", "careless"];

export interface RunOpts {
  bot: BotName;
  rating: number;
  seed: number;
  /** The match rewards' multiplier and the challenges' odds scale (model.ts `matchRewards`). */
  rewardMult?: number;
  challengeScale?: number;
  /** A run longer than this many moves is called wandering (a bot lost in the maze). */
  maxMoves?: number;
  /** Plays the best line's policy instead of the bot (the whole map known: bestline.ts). */
  policy?: BestLine;
  /** Every fight won (the best line's spread). */
  alwaysWin?: boolean;
  /** Each walked tile, counted (the best line's map). */
  heat?: Float64Array;
}

export interface RunStats {
  reached: boolean;
  /** Why it ended: the goal, a second lost fight, no tokens left (`DUNGEON_TOKENS.outOfTokens` "over"), or wandering. */
  end: "goal" | "fights" | "tokens" | "wander";
  moves: number;
  /** Fights started, lost, and those against the side boss. */
  fights: number;
  lost: number;
  side: number;
  /** Tokens held at the goal (the counted pieces; null counts are left out). */
  left: number;
  /** Tokens in and out, by source; `spent`: the moves made with each piece (a lost fight's move gives its token back and isn't counted). */
  start: number;
  presents: number;
  presentLoss: number;
  pickups: number;
  matches: number;
  spent: Record<Piece, number>;
  /** Dead-end pockets walked into (`deadEnds`), presents opened, and moves after which the roll was stuck and rolled again for free. */
  deadEnds: number;
  opened: number;
  stuckMoves: number;
  rerolls: number;
  /** Moves made with no tokens left (the free king, `outOfTokens` "play"). */
  brokeMoves: number;
  golden: boolean;
}

const total = (r: Run) => TOKENS.reduce((s, t) => s + (r.tokens[t] ?? 0), 0);

/**
 * The maze's dead-end pockets: the side corridors left when every path tile with one open neighbor (but the start and the goal) is taken
 * away, again and again. Each tile's pocket (-1: not in one).
 */
export function deadEnds(p: Place): Int16Array {
  const n = p.w * p.d;
  const alive = new Uint8Array(n);
  for (let i = 0; i < n; i++) alive[i] = walkable(p, i % p.w, Math.floor(i / p.w)) ? 1 : 0;
  const keep = (i: number) => (p.start.c === i % p.w && p.start.r === Math.floor(i / p.w)) || isGoal(p, { c: i % p.w, r: Math.floor(i / p.w) });
  const nb = (i: number) => [i - 1, i + 1, i - p.w, i + p.w].filter((j) => j >= 0 && j < n && Math.abs((j % p.w) - (i % p.w)) <= 1 && alive[j]);
  for (let changed = true; changed; ) {
    changed = false;
    for (let i = 0; i < n; i++)
      if (alive[i] && !keep(i) && nb(i).length <= 1) {
        alive[i] = 0;
        changed = true;
      }
  }
  const id = new Int16Array(n).fill(-1);
  let k = 0;
  for (let i = 0; i < n; i++) {
    if (alive[i] || !walkable(p, i % p.w, Math.floor(i / p.w)) || id[i]! >= 0) continue;
    const q = [i];
    id[i] = k;
    while (q.length) {
      const j = q.pop()!;
      for (const x of [j - 1, j + 1, j - p.w, j + p.w])
        if (x >= 0 && x < n && Math.abs((x % p.w) - (j % p.w)) <= 1 && !alive[x] && walkable(p, x % p.w, Math.floor(x / p.w)) && id[x]! < 0) {
          id[x] = k;
          q.push(x);
        }
    }
    k++;
  }
  return id;
}

/**
 * The game's own move lists, remembered (they're pure: the same tile, piece, way and beaten minions give the same tiles). With the
 * Abominable Snowman's wall of ice standing (`wall`, Dec 21): a run is an account's that hasn't broken it, as the game's own steps
 * (state.ts `boardOf`) play it.
 */
export class Moves {
  private reach = new Map<string, Tile[]>();
  private stops = new Map<string, ReturnType<typeof stopOf>>();
  constructor(
    readonly p: Place,
    readonly wall = true,
  ) {}
  reachable(piece: Piece, from: Tile, beaten: readonly string[], last: Run["last"]): Tile[] {
    const k = `${piece}|${from.c},${from.r}|${last}|${beaten.join(",")}`;
    let v = this.reach.get(k);
    if (!v) this.reach.set(k, (v = reachable(piece, from, this.p, { beaten: new Set(beaten), wall: this.wall }, last)));
    return v;
  }
  stop(piece: Piece, from: Tile, to: Tile, beaten: readonly string[]): ReturnType<typeof stopOf> {
    const k = `${piece}|${from.c},${from.r}|${to.c},${to.r}|${beaten.join(",")}`;
    let v = this.stops.get(k);
    if (!v) this.stops.set(k, (v = stopOf(piece, from, to, this.p, { beaten: new Set(beaten), wall: this.wall })));
    return v;
  }
}

/** A choice on the tray: a usable piece and a tile it can reach, with where the move would end. */
interface Option {
  piece: Piece;
  to: Tile;
  at: Tile;
  minion: Minion | null;
  walk: Tile[];
}

/** Shortest walking distances (four ways, tiles) over the tiles a bot has seen, from `sources` (each with a starting distance). */
function distances(p: Place, seen: string, sources: readonly { i: number; d0: number }[], blocked: ReadonlySet<number>): Float64Array {
  const n = p.w * p.d;
  const d = new Float64Array(n).fill(Infinity);
  const q: number[] = [];
  for (const s of sources)
    if (s.d0 < d[s.i]!) {
      d[s.i] = s.d0;
      q.push(s.i);
    }
  // (A small graph and few starting distances: relaxing from a queue settles it.)
  while (q.length) {
    const i = q.shift()!;
    const c = i % p.w;
    for (const j of [i - 1, i + 1, i - p.w, i + p.w]) {
      if (j < 0 || j >= n || Math.abs((j % p.w) - c) > 1 || seen[j] !== "1" || blocked.has(j)) continue;
      if (!walkable(p, j % p.w, Math.floor(j / p.w))) continue;
      if (d[i]! + 1 < d[j]!) {
        d[j] = d[i]! + 1;
        q.push(j);
      }
    }
  }
  return d;
}

/** How each bot plays (the brief: careful, typical, careless). */
const STYLE: Record<BotName, { detour: number; frontierPull: number; noise: number; topK: number; lambda: number; mobility: number; golden: number }> = {
  // Plans with what it has seen, saves its rarer tokens, takes a present or a piece only on a short detour, never the side boss.
  careful: { detour: 4, frontierPull: 0.6, noise: 0, topK: 1, lambda: 1.5, mobility: 1.5, golden: 0 },
  // Heads for the unexplored, spends whatever moves it furthest, takes presents nearby; now and then a weaker move; sometimes the golden one.
  typical: { detour: 7, frontierPull: 0.4, noise: 0.25, topK: 4, lambda: 0.8, mobility: 0, golden: 0.3 },
  // Random among moves that don't lose ground, opens every present it sees, the golden one too.
  careless: { detour: 99, frontierPull: 0.2, noise: 1, topK: 99, lambda: 0, mobility: 0, golden: 1 },
};
const VALUE: Record<Piece, number> = { pawn: 1, knight: 1.3, bishop: 1.3, rook: 1.5, queen: 2, king: 0 };

/** Plays one run. `place` and `moves` are shared across runs (pure). */
export function playRun(p: Place, moves: Moves, pockets: Int16Array, o: RunOpts): RunStats {
  const rng = mulberry32(o.seed);
  const style = STYLE[o.bot];
  let run = newRun(p, (rng() * 2 ** 32) >>> 0);
  const st: RunStats = { reached: false, end: "wander", moves: 0, fights: 0, lost: 0, side: 0, left: 0, start: total(run), presents: 0, presentLoss: 0, pickups: 0, matches: 0, spent: { pawn: 0, knight: 0, bishop: 0, rook: 0, queen: 0, king: 0 }, deadEnds: 0, opened: 0, stuckMoves: 0, rerolls: 0, brokeMoves: 0, golden: false };
  // (Whether this run goes for the golden present, until the side boss beats it once.)
  let wantsGolden = rng() < style.golden;
  const side = p.minions.find((m) => m.side) ?? null;
  const sideIdx = new Set<number>();
  if (side) {
    sideIdx.add(side.r * p.w + side.c);
    for (const t of sightOf(side, p, { wall: moves.wall })) sideIdx.add(t.r * p.w + t.c);
  }
  const maxMoves = o.maxMoves ?? 400;
  const n = p.w * p.d;
  while (st.moves < maxMoves) {
    // The choices: the pawn and the lit piece, where usable (state.ts `usable`), each tile it can reach (rules.ts `reachable`).
    const opts: Option[] = [];
    for (const piece of ["pawn", run.roll] as Piece[]) {
      if (!usable(run, p, piece)) continue;
      for (const to of moves.reachable(piece, run.at, run.beaten, run.last)) {
        const s = moves.stop(piece, run.at, to, run.beaten);
        if (!s.walk.length) continue;
        opts.push({ piece, to, at: s.at, minion: s.minion, walk: s.walk });
      }
    }
    if (!opts.length) return finish(st, run, p, pockets, "wander");
    if (outOfTokens(run.tokens)) st.brokeMoves++;
    const avoidSide = !wantsGolden;
    const blocked = avoidSide ? sideIdx : new Set<number>();
    // The bot's target: Santa once seen, else the unexplored edge of what it's seen (the north first: the path climbs the screen).
    const goalSeen = p.goal.some((g) => run.seen[g.r * p.w + g.c] === "1");
    const main: { i: number; d0: number }[] = [];
    if (goalSeen) for (const g of p.goal) main.push({ i: g.r * p.w + g.c, d0: 0 });
    else
      for (let i = 0; i < n; i++) {
        if (run.seen[i] !== "1" || !walkable(p, i % p.w, Math.floor(i / p.w)) || blocked.has(i)) continue;
        const c = i % p.w;
        const fr = [i - 1, i + 1, i - p.w, i + p.w].some((j) => j >= 0 && j < n && Math.abs((j % p.w) - c) <= 1 && run.seen[j] !== "1");
        if (fr) main.push({ i, d0: style.frontierPull * (p.d - 1 - Math.floor(i / p.w)) });
      }
    let h = distances(p, run.seen, main, blocked);
    // A present or a piece to pick up worth the detour (seen, not yet taken).
    const here = run.at.r * p.w + run.at.c;
    const fromHere = distances(p, run.seen, [{ i: here, d0: 0 }], blocked);
    const pois: number[] = [];
    for (const t of p.presents) if (!run.opened.includes(keyOf(t))) pois.push(t.r * p.w + t.c);
    if (p.golden && wantsGolden && !run.opened.includes(keyOf(p.golden))) pois.push(p.golden.r * p.w + p.golden.c);
    for (const t of p.pickups) if (!run.grabbed.includes(keyOf(t))) pois.push(t.r * p.w + t.c);
    let best: number | null = null;
    let bestCost = Infinity;
    for (const i of pois) {
      if (run.seen[i] !== "1" || !Number.isFinite(fromHere[i]!) || !Number.isFinite(h[i]!)) continue;
      const cost = fromHere[i]! + h[i]! - h[here]!;
      if (cost <= style.detour && cost < bestCost) ((best = i), (bestCost = cost));
    }
    if (best !== null) h = distances(p, run.seen, [{ i: best, d0: 0 }], blocked);
    const hHere = h[here]!;
    // Each choice's worth: how near it ends to the target, what it costs, and (careful) whether the pawn can carry on from there.
    const scored = opts.map((x) => {
      const ai = x.at.r * p.w + x.at.c;
      let v = h[ai]!;
      if (!Number.isFinite(v)) v = hHere + 6;
      if (x.minion?.side && avoidSide) v += 50;
      const count = x.piece === "king" ? null : run.tokens[x.piece as Token];
      const cost = x.piece === "king" ? 0 : VALUE[x.piece] * (count === 1 ? 1.5 : 1);
      v += style.lambda * cost;
      if (style.mobility && !x.minion && h[ai]! > 0) {
        const pawnOn = moves.reachable("pawn", x.at, run.beaten, null).some((t) => h[t.r * p.w + t.c]! < h[ai]!);
        if (!pawnOn) v += style.mobility;
      }
      return { x, v, progress: h[ai]! < hHere };
    });
    let pick: Option;
    const planned = o.policy?.best(run.at, run.last, run.beaten.filter((b) => o.policy!.order.includes(b)).length, run.roll);
    const toGoal = scored.find((s) => isGoal(p, s.x.at) && !s.x.minion);
    if (planned) pick = opts.find((x) => x.piece === planned.piece && x.to.c === planned.to.c && x.to.r === planned.to.r) ?? opts[0]!;
    else if (toGoal) pick = toGoal.x;
    else if (o.bot === "careless") {
      const fwd = scored.filter((s) => s.progress);
      const pool = fwd.length ? fwd : scored.filter((s) => s.v <= hHere + 1).length ? scored.filter((s) => s.v <= hHere + 1) : scored;
      pick = pool[Math.floor(rng() * pool.length)]!.x;
    } else {
      scored.sort((a, b) => a.v - b.v || rng() - 0.5);
      pick = rng() < style.noise ? scored[Math.floor(rng() * Math.min(style.topK, scored.length))]!.x : scored[0]!.x;
    }
    // The move, through the game's own steps.
    const m = startMove(run, p, pick.piece, pick.to);
    if (!m) return finish(st, run, p, pockets, "wander");
    st.moves++;
    st.spent[pick.piece]++;
    const e = endWalk(m.run, p, m.walk);
    if (o.heat) for (const t of m.walk.tiles) o.heat[t.r * p.w + t.c]!++;
    run = e.run;
    st.pickups += e.got.length;
    if (m.walk.minion) {
      const mn = m.walk.minion;
      st.fights++;
      if (mn.side) st.side++;
      const maia = mn.side ? Math.max(mn.maia, DUNGEON_TOKENS.sideMaiaMin) : mn.maia;
      // (A pair is a two-board match: both boards must be won, so each board's chance multiplies. `MinionDef.pair`.)
      const chance = groupOf(p, mn).reduce((x, m) => x * winChance(o.rating, m.side ? Math.max(m.maia, DUNGEON_TOKENS.sideMaiaMin) : m.maia), 1);
      const won = o.alwaysWin || rng() < chance;
      if (won) {
        const rw = matchRewards((rng() * 2 ** 32) >>> 0, o.rating - maia, rng, { mult: o.rewardMult, scale: o.challengeScale });
        let tokens = run.tokens;
        for (const t of TOKENS) if (rw.tokens[t]) ((tokens = spend(tokens, t, rw.tokens[t]!)), (st.matches += run.tokens[t] === null ? 0 : rw.tokens[t]!));
        const from = run.fight!.from;
        const s = settle({ ...run, tokens }, p, true);
        const l = land(s.run, p, from, rng);
        note(st, l);
        if (l.broke) return finish(st, run, p, pockets, "tokens");
        run = l.run;
        if (l.done) return finish(st, run, p, pockets, "goal");
      } else {
        st.lost++;
        if (mn.side) wantsGolden = false;
        const s = settle(run, p, false);
        // (The token comes back: it wasn't spent.)
        st.spent[pick.piece]--;
        if (s.over) return finish(st, run, p, pockets, "fights");
        run = s.run;
      }
      continue;
    }
    const l = land(run, p, e.back!, rng);
    note(st, l);
    if (l.broke) return finish(st, run, p, pockets, "tokens");
    run = l.run;
    if (l.done) return finish(st, run, p, pockets, "goal");
  }
  return finish(st, run, p, pockets, "wander");
}

function note(st: RunStats, l: ReturnType<typeof land>): void {
  if (l.rerolls) ((st.stuckMoves += 1), (st.rerolls += l.rerolls));
  const z = l.prize;
  if (!z) return;
  st.opened++;
  if (z.kind === "tokens") st.presents += z.n;
  else if (z.kind === "lose" && z.piece) st.presentLoss++;
  else if (z.kind === "golden") st.golden = true;
}

function finish(st: RunStats, run: Run, p: Place, pockets: Int16Array, end: RunStats["end"]): RunStats {
  st.end = end;
  st.reached = end === "goal";
  st.left = end === "goal" ? total(run) : 0;
  const seen = new Set<number>();
  for (let i = 0; i < run.trail.length; i++) if (run.trail[i] === "1" && pockets[i]! >= 0) seen.add(pockets[i]!);
  st.deadEnds = seen.size;
  return st;
}
