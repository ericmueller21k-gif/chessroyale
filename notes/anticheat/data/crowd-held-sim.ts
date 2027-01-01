/**
 * The crowd's room model on held-out positions and people (nothing here ships): positions from real people's own games
 * (crowd-real-games.ts, opened outside the repo), rooms answered by Maia at every strength, a record over 30 matches beside today's rule
 * on the same picks. The model's numbers come from the first bank (crowd-room-sim.ts fit); half the players' games set the bars, the
 * other half reads them. The room is somebody else's picks throughout: a player's own never count for their own difficulty.
 *
 *   npx tsx packages/sim/scripts/crowd-held-sim.ts run <opened.jsonl | bank> <honest a kind> <engine users a kind> <seed> [today: 1]
 *   npx tsx packages/sim/scripts/crowd-held-sim.ts real <opened.jsonl>          # the real players themselves, beside Maia on their positions
 *   npx tsx packages/sim/scripts/crowd-held-sim.ts town <opened.jsonl | bank> <players> <engine users' share> <seed>
 *     # everybody in every room is a player with a record of their own; OUT: a record from which one's picks no longer count for the
 *     # difficulty (none: 99); GROUP=1: the engine users always play in the same room
 * Env: PEOPLE (real people in the room, 50; 0: the position's shape alone), MEAN and SD (their strength), HELP (share of the room on an engine), GROUP=1 (they all play
 * the same engine's best), ENGINE (measured | weak: how often a player's own engine plays the deep check's best, about 83% and 72%), HALF (a: the bars' half, b: the other).
 */
import { readFileSync } from "node:fs";
import { FAIRPLAY } from "@chessroyale/core";
import { atRoomWatch, looksHuman, matchSignals, roomPicks, roomRecord, playerLevel, referenceStrength, skipReason, type FairMove, type FairSummary, type RoomPick as Kept } from "@chessroyale/anticheat";
import { D, MODEL_FILE, READS, classOf, clearOf, gauss, loadGames, loss, matchTable, perRead, recordOf, reseed, rng, roomChances, roomDifficulty, shapeMean, table, type Models, type Pos, type Read, type RoomPick } from "./crowd-room-sim.ts";
import { duelPositions } from "@chessroyale/chess/duel";
import type { RealMove } from "./crowd-real-games.ts";

const env = (k: string, d: number) => Number(process.env[k] ?? d);
const [PEOPLE, MEAN, SD, HELP] = [env("PEOPLE", 50), env("MEAN", 1500), env("SD", 350), env("HELP", 0)];
const GROUP = process.env.GROUP === "1";
const MATCHES = env("MATCHES", 30);
/** The record adds up the newest this many matches. */
const WINDOW = 30;
const ROOMS = 4;
/** Past the opening: from this ply a pick is `late` (what a prepared player no longer has). */
const LATE = env("LATE", 20);
/** The whole reading counts up to this many times what the picks from `LATE` on say by themselves. */
const BACK = env("BACK", 2);
/** The pool's later picks: from this ply on (move 15). */
const ENDPLY = env("ENDPLY", 28);
type Pick = RoomPick & { late: boolean; end: boolean };
export interface Held extends Pos {
  real?: { p: number; band: string; g: number; elo: number; move: string; theory: boolean };
  others: string[];
}
/** One side of a game as the sealed file has it (anticheat-people/score.ts `Line`, as its author described it): what's read of it here. */
interface SealedSide {
  p: number;
  n: number;
  rating: number;
  moves: string[];
  plies: { ply: number; decided?: boolean; m?: { legal: number }; scores?: [string, number][]; more?: [string, number][]; maia?: [string, number][][] }[];
}
const SEALED_LEVELS = [1000, 1400, 1800, 2200, 2600];
/** Its counted moves: judged, undecided, and with Maia's chances (an only move or a recapture has none: left out here, though live counts a few). */
export function unseal(x: SealedSide): RealMove[] {
  const fens = duelPositions(x.moves);
  return x.plies.filter((y) => y.m && y.scores && y.maia).map((y) => {
    const top = [...y.scores!].sort((a, b) => b[1] - a[1]);
    const move = x.moves[y.ply]!;
    return {
      p: x.p, band: "", g: x.n, ply: y.ply, fen: fens[y.ply]!, legal: y.m!.legal, last: x.moves[y.ply - 1] ?? "", theory: false, elo: x.rating, move,
      top, extra: Object.fromEntries(y.more ?? []), cheat: top.slice(0, 3).map(([m]) => m), others: [], maia: Object.fromEntries(SEALED_LEVELS.map((lv, i) => [lv, y.maia![i]!])),
    };
  });
}
export function loadHeld(file: string): Held[][] {
  if (file === "bank") return loadGames("a").flatMap((g) => [0, 1].map((c) => g.filter((p) => p.ply % 2 === c).map((p): Held => ({ ...p, others: [] }))));
  const sides = new Map<string, Held[]>();
  let sealed = false;
  for (const l of readFileSync(file, "utf8").split("\n")) {
    if (!l) continue;
    const x = JSON.parse(l) as RealMove | SealedSide;
    sealed ||= "plies" in x;
    for (const r of "plies" in x ? unseal(x) : "error" in x ? [] : [x as RealMove]) add(r);
  }
  function add(r: RealMove) {
    // (TRIM=1: only the 8 best and the played move keep their scores, as in the sealed file.)
    const exp = new Map<string, number>([...r.top, ...Object.entries(r.extra).filter(([m]) => !process.env.TRIM || m === r.move)]);
    const sorted = [...exp].sort((a, b) => b[1] - a[1]);
    const bestExp = sorted[0]![1];
    const losses = r.top.map(([, e]) => Math.max(0, (bestExp - e) * 100)).sort((a, b) => a - b);
    const gap = losses[1] ?? null;
    const pos: Held = {
      ply: r.ply, fen: r.fen, legal: r.legal, exp, worst: Math.min(...exp.values()), best: sorted[0]![0], bestExp, near: losses.filter((x) => x <= FAIRPLAY.signals.nearPoints).length, gap,
      recapture: !!r.last && sorted[0]![0].slice(2, 4) === r.last.slice(2, 4), sh: {}, maxDepth: 0, cheat: r.cheat, top: sorted.slice(0, FAIRPLAY.deep.candidates).map(([m]) => m), maia: r.maia, diff: 0,
      x: [1, gap !== null && gap >= FAIRPLAY.duel.hardGap ? 1 : 0, sorted.filter(([, e]) => (bestExp - e) * 100 <= FAIRPLAY.signals.foundLoss).length >= 2 ? 1 : 0],
      real: { p: r.p, band: r.band, g: r.g, elo: r.elo, move: r.move, theory: r.theory }, others: r.others,
    };
    pos.diff = 1 - (r.maia[1400] ?? []).reduce((t, [m, p]) => t + (loss(pos, m) <= FAIRPLAY.signals.foundLoss ? p : 0), 0);
    const k = `${r.p}:${r.g}`;
    sides.set(k, [...(sides.get(k) ?? []), pos]);
  }
  return [...sides.values()].filter((s) => s.length >= (sealed ? 1 : 6));
}

const levels = (pos: Pos) => Object.keys(pos.maia!).map(Number);
/**
 * How real people differ from Maia at their rating, by the part of the game (before ply 20, before ply 28, after): the log-odds added to
 * the best move and to a mistake, each [at 1500, per 400 rating]. `tilt <file>...` fits it. env TILT=packages/sim/data/crowd-room-tilt.json: the simulated people play so.
 */
type Tilt = { best: [number, number]; miss: [number, number] }[];
const TILT: Tilt | null = process.env.TILT ? (JSON.parse(readFileSync(process.env.TILT, "utf8")) as Tilt) : null;
const phaseOf = (ply: number) => (ply < 20 ? 0 : ply < 28 ? 1 : 2);
function tilted(pos: Pos, ms: [string, number][], elo: number): [string, number][] {
  const { best, miss } = TILT![phaseOf(pos.ply)]!;
  const d = (Math.min(2700, elo) - 1500) / 400;
  return ms.map(([m, p]) => {
    const c = classOf(pos, "judge", m);
    return [m, p * (c === 0 ? Math.exp(best[0] + best[1] * d) : c === 3 ? Math.exp(miss[0] + miss[1] * d) : 1)];
  });
}
export function person(pos: Pos, elo: number, likeliest = false): string {
  const ls = levels(pos);
  const step = ls[1]! - ls[0]!;
  const at = Math.max(ls[0]!, Math.min(ls.at(-1)!, ls[0]! + Math.round((elo - ls[0]! + step * (rng() - 0.5)) / step) * step));
  const ms = TILT ? tilted(pos, pos.maia![at]!, elo) : pos.maia![at]!;
  if (likeliest) return ms[0]![0];
  let x = rng() * ms.reduce((t, m) => t + m[1], 0);
  for (const [m, p] of ms) if ((x -= p) < 0) return m;
  return ms[0]![0];
}
/** Somebody's own engine: how often it plays the deep check's best where the judge agrees with it, and where it doesn't (then how often the judge's); else the second line. */
const OWN = ({ measured: [0.93, 0.52, 0.3], weak: [0.85, 0.34, 0.33] } as Record<string, number[]>)[process.env.ENGINE ?? "measured"]!;
export const engine = (p: Pos): string => {
  const [best, second, x] = [p.cheat[0]!, p.cheat[1] ?? p.cheat[0]!, rng()];
  if (p.best === best) return x < OWN[0]! ? best : second;
  return x < OWN[1]! ? best : x < OWN[1]! + OWN[2]! ? p.best : second === p.best ? (p.cheat[2] ?? second) : second;
};

// ---------------- Rooms ----------------

/** Rooms with another number of people than PEOPLE (the pool's: one number a run). */
const poolRooms: typeof rooms = new Map();
interface RoomRead {
  h: Record<Read, Float32Array>;
  n: number;
  found: number;
  picks: Record<string, number>;
  /** Each move's count, its pickers' ratings added up and its loss: what the live record keeps (FairMove.room). */
  room: Record<string, [number, number, number]>;
}
const model = (JSON.parse(readFileSync(MODEL_FILE, "utf8")) as Record<string, Models>).mixed!;
// (How much more a strength matters in real people than in the simulation's: `spread` on the first month of real games. The second month tests it.)
const REAL_SLOPE = (process.env.REAL_SLOPE ?? "0.11,0.11,0.17").split(",").map(Number);
for (const read of READS) model[read] = { ...model[read], slope: model[read].slope.map((b, k) => b + REAL_SLOPE[k]!) };
const rooms = new Map<Pos, RoomRead[]>();
export function roomFor(pos: Held, others = PEOPLE): RoomRead {
  const kept = others === PEOPLE ? rooms : poolRooms;
  let all = kept.get(pos);
  if (!all) kept.set(pos, (all = []));
  const i = Math.floor(rng() * ROOMS);
  if (all[i]) return all[i]!;
  const rs: number[] = [];
  const ms: string[] = [];
  // (The knockouts: a team of 50 is down to about half by the middle of the match.)
  const alive = Math.min(others, Math.round(others * (1 - 0.6 * Math.min(1, pos.ply / 60))));
  for (let k = 0; k < alive; k++) {
    const elo = Math.max(1000, Math.min(2700, MEAN + SD * gauss()));
    rs.push(D(elo + 100 * gauss()));
    ms.push(rng() < HELP ? (GROUP ? pos.cheat[0]! : engine(pos)) : person(pos, elo));
  }
  const h = {} as RoomRead["h"];
  for (const read of READS) {
    const mod = model[read];
    const cs = ms.map((m) => classOf(pos, read, m));
    const a = mod.prior.map((w, t) => roomDifficulty(shapeMean(w, pos), mod.sd[t]!, mod.slope[t]!, rs, cs.map((c) => (c <= t ? 1 : 0)), -1));
    h[read] = table((d) => roomChances(a, d, mod));
  }
  const picks: Record<string, number> = {};
  for (const m of ms) picks[m] = (picks[m] ?? 0) + 1;
  const answers: RoomRead["room"] = {};
  ms.forEach((m, k) => {
    const [n, rating] = answers[m] ?? [0, 0, 0];
    answers[m] = [n + 1, rating + Math.round(1500 + 400 * rs[k]!), Math.round(loss(pos, m) * 10) / 10];
  });
  return (all[i] = { h, room: answers, n: ms.length, found: ms.filter((m) => loss(pos, m) <= FAIRPLAY.signals.foundLoss).length, picks });
}

// ---------------- Players ----------------

export interface Who {
  name: string;
  honest: boolean;
  /** Their strength at match m (of `MATCHES`) in this position; the rating the server has for today's rule. */
  elo: (m: number, pos: Held) => number;
  rating: (m: number) => number;
  likeliest?: boolean;
  /** Their move, given their own and how many counted moves they've made this match. */
  play?: (pos: Held, own: string, k: number) => string;
}
const flat = (elo: number, more: Partial<Who> = {}): Who => ({ name: `maia ${elo}`, honest: true, elo: () => elo, rating: () => elo, ...more });
/** The engine's lines a person would look at: its top three that lose 5 points or less, and of those the one a player of their strength likes best. */
const among = (p: Held, elo: number): string => {
  const ls = levels(p);
  const ms = p.maia![ls.reduce((a, b) => (Math.abs(b - elo) < Math.abs(a - elo) ? b : a))]!;
  const like = (m: string) => ms.find((x) => x[0] === m)?.[1] ?? 0;
  const top = p.cheat.filter((m) => p.exp.has(m) && loss(p, m) <= 5);
  return (top.length ? top : [p.cheat[0]!]).reduce((a, b) => (like(b) > like(a) ? b : a));
};
export const HONEST: Who[] = [
  ...[1000, 1200, 1400, 1600, 1800, 2000, 2200, 2400, 2600].map((e) => flat(e)),
  flat(1400, { name: "Climbs 600 (1200 to 1800)", elo: (m) => 1200 + (600 * m) / MATCHES, rating: (m) => 1200 + (600 * Math.max(0, m - 5)) / MATCHES }),
  flat(2100, { name: "Climbs 600 (1800 to 2400)", elo: (m) => 1800 + (600 * m) / MATCHES, rating: (m) => 1800 + (600 * Math.max(0, m - 5)) / MATCHES }),
  flat(1900, { name: "Uneven: 2500 in tactics, 1300 elsewhere", elo: (_m, p) => (p.x[1] ? 2500 : 1300) }),
  flat(1900, { name: "Uneven: 2500 openings (ply 20), 1300 after", elo: (_m, p) => (p.ply < 20 ? 2500 : 1300) }),
  flat(2500, { name: "Strong (2500) on a new account", rating: () => 1500 }),
  flat(1900, { name: "Mixed speeds: 1500 one match, 2100 the next", elo: (m) => (m % 2 ? 2100 : 1500), rating: () => 1800 }),
];
/** Strong, and prepared for `n` of their own moves in a share `q` of their matches. */
const sometimes = (n: number, q: number, elo: number): Who => {
  let [on, last] = [false, 0];
  return flat(elo, { name: `${elo}, ${n} prepared moves in ${q * 100}% of matches`, play: (p, own) => {
    if (p.ply < last || !last) on = rng() < q;
    last = p.ply;
    return on && p.ply < FAIRPLAY.signals.bookPlies + 2 * n ? p.cheat[0]! : own;
  } });
};
/** Told apart from the rest: these can look like an engine for an honest reason. */
export const APART: Who[] = [
  // (Prepared for this many of their own moves from the first that counts, FAIRPLAY.signals.bookPlies.)
  ...[2, 4, 6, 8, 10].map((n) => flat(1700, { name: `${n} prepared engine moves a match`, play: (p, own) => (p.ply < FAIRPLAY.signals.bookPlies + 2 * n ? p.cheat[0]! : own) })),
  ...[0.3, 0.5].flatMap((q) => [4, 6, 8, 10].map((n) => sometimes(n, q, 2400))),
  ...[1600, 2000, 2400, 2600].map((e) => flat(e, { name: `Always the likeliest move, maia ${e}`, likeliest: true })),
];
const user = (name: string, elo: number, play: NonNullable<Who["play"]>): Who => ({ name, honest: false, elo: () => elo, rating: () => elo, play });
/** A run of `len` picks in a row from an engine, somewhere in the match; the rest their own. */
const spike = (len: number, elo: number) => {
  let [from, last] = [0, 0];
  return user(`A run of ${len} engine moves a match, ${elo}`, elo, (p, own, n) => {
    if (p.ply < last || !last) from = Math.floor(rng() * Math.max(1, 9 - len));
    last = p.ply;
    return n >= from && n < from + len ? engine(p) : own;
  });
};
const some = (q: number, elo: number) => user(`Engine on ${q * 100}% of moves, ${elo}`, elo, (p, own) => (rng() < q ? engine(p) : own));
/** A scored move within 5 points of the best that isn't one of `not` (any, by luck); none there: the best of the moves left. */
const decent = (p: Held, not: readonly string[]): string => {
  const left = [...p.exp.keys()].filter((m) => !not.includes(m)).sort((x, y) => loss(p, x) - loss(p, y));
  const ok = left.filter((m) => loss(p, m) <= FAIRPLAY.duel.goodLoss);
  return ok[Math.floor(rng() * ok.length)] ?? left[0] ?? p.cheat[0]!;
};
/** Of the moves within 5 points that aren't the best, the one a player of this strength likes most. */
const natural = (p: Held, elo: number): string => {
  const ls = levels(p);
  const ms = p.maia![ls.reduce((a, b) => (Math.abs(b - elo) < Math.abs(a - elo) ? b : a))]!;
  return ms.find(([m]) => p.exp.has(m) && m !== p.top[0] && m !== p.cheat[0] && loss(p, m) <= FAIRPLAY.duel.goodLoss)?.[0] ?? decent(p, [p.top[0]!, p.cheat[0]!]);
};
export const USERS: Who[] = [
  user("Every move", 1500, (p) => engine(p)),
  some(0.2, 1500), some(0.3, 1500), some(0.4, 1500), some(0.5, 1500), some(0.3, 2000), some(0.5, 2000),
  ...[3, 4, 6].map((n) => spike(n, 1500)),
  ...[4, 6].map((n) => spike(n, 2000)),
  user("Hard positions only", 1500, (p, own) => (p.diff >= 0.6 ? engine(p) : own)),
  user("When its own move is a mistake", 1500, (p, own) => (loss(p, own) >= 5 ? engine(p) : own)),
  user("A person choosing among its lines", 1500, (p) => among(p, 1500)),
  user("Choosing among its lines, half the moves", 1500, (p, own) => (rng() < 0.5 ? among(p, 1500) : own)),
  user("1st, 2nd or 3rd choice", 1500, (p) => { const r = rng(); return r < 0.5 ? engine(p) : (p.cheat[r < 0.8 ? 1 : 2] ?? p.cheat[0]!); }),
  user("Decent, never the best", 1500, (p) => decent(p, [p.top[0]!, p.cheat[0]!])),
  user("Decent, never one of the top three", 1500, (p) => decent(p, [...p.top.slice(0, 3), ...p.cheat])),
  ...[0.5, 0.3].flatMap((q) => [1500, 2000].map((e) => user(`Decent, never the best, ${q * 100}% of moves, ${e}`, e, (p, own) => (rng() < q ? decent(p, [p.top[0]!, p.cheat[0]!]) : own)))),
  user("Decent, never the best, 2000", 2000, (p) => decent(p, [p.top[0]!, p.cheat[0]!])),
  user("Decent, best moves too", 1500, (p) => decent(p, [])),
  user("Its most natural decent move, never the best", 1500, (p) => natural(p, 1500)),
  user("2nd or 3rd choice every move", 1500, (p) => p.cheat[rng() < 0.5 ? 1 : 2] ?? p.cheat[0]!),
];

export function fairMove(pos: Held, room: RoomRead, move: string): FairMove {
  return {
    ply: pos.ply, fen: pos.fen, move, best: pos.best, loss: Math.round(loss(pos, move) * 100) / 100, bestExp: pos.bestExp, near: pos.near, gap: pos.gap, crowd: room.n, crowdFound: room.found, picks: room.picks, room: room.room,
    thinkMs: Math.round(Math.max(800, Math.min(20_000, Math.exp(Math.log(3500 + 9000 * pos.diff) + 0.5 * gauss())))), away: 0, legal: pos.legal, top: pos.top, ...(pos.recapture ? { recapture: true } : {}),
  };
}
export function roomPick(pos: Held, room: RoomRead, move: string): Pick {
  const h = {} as RoomPick["h"];
  for (const read of READS) h[read] = { room: room.h[read], shape: room.h[read], maia: room.h[read] };
  return { c: perRead((read) => classOf(pos, read, move)), h, late: pos.ply >= LATE, end: pos.ply >= ENDPLY };
}
const deepOf = (m: FairMove, pos: Held): FairMove => {
  const order = [...new Set([...pos.cheat, ...pos.top])];
  const at = order.indexOf(m.move);
  return { ...m, deep: { best: pos.cheat[0]!, rank: at >= 0 ? at + 1 : order.length + 1, loss: m.move === pos.cheat[0] ? 0 : Math.abs(m.loss - loss(pos, pos.cheat[0]!)), top: order.slice(0, 3) } };
};

/**
 * The record's highest reading so far over the newest 30 matches, after each of `at` matches: `b` its best move, `t` its 2nd and 3rd too;
 * `bg` and `tg` hold each to twice what the picks past the opening say on their own (so preparation alone can't carry it).
 */
export function readings(ms: readonly Pick[][], at: readonly number[]): { run: Record<string, number[]>; end: Record<string, number>; by: Record<string, number[]> } {
  // (After every match: the readings then, `clear`, and the counted picks so far.)
  const by: Record<string, number[]> = { n: [] };
  let n = 0;
  for (const x of ms) by.n!.push((n += x.length));
  const run: Record<string, number[]> = {};
  const end: Record<string, number> = {};
  const r2 = (x: number) => Math.round(x * 100) / 100;
  for (const read of READS) {
    let [sum, late]: (Float64Array | null)[] = [null, null];
    const top: Record<string, number> = { b: 0, t: 0, bg: 0, tg: 0 };
    const kept: [Float64Array, Float64Array][] = [];
    // (What the picks from ply 28 on say by themselves: `q` best move only, `qt` also 2nd and 3rd.)
    let tail: Float64Array | null = null;
    const tails: Float64Array[] = [];
    ms.forEach((x, m) => {
      const l = matchTable(x.filter((p) => p.late), read, "room");
      const tb = matchTable(x.filter((p) => !p.late), read, "room");
      sum ??= new Float64Array(tb.length);
      late ??= new Float64Array(tb.length);
      kept.push([tb, l]);
      const old = kept.length > WINDOW ? kept.shift()! : null;
      for (let i = 0; i < tb.length; i++) {
        sum[i]! += tb[i]! + l[i]! - (old ? old[0][i]! + old[1][i]! : 0);
        late[i]! += l[i]! - (old ? old[1][i]! : 0);
      }
      const e = matchTable(x.filter((p) => p.end), read, "room");
      tail ??= new Float64Array(e.length);
      tails.push(e);
      const gone = tails.length > WINDOW ? tails.shift()! : null;
      for (let i = 0; i < e.length; i++) tail[i]! += e[i]! - (gone ? gone[i]! : 0);
      const [r, q, z] = [recordOf(sum), recordOf(late), recordOf(tail)];
      if (read !== "judge") {
        (by[`${read}.q`] ??= []).push(r2(z.best));
        (by[`${read}.qt`] ??= []).push(r2(z.both));
      }
      const now: Record<string, number> = { b: r.best, t: r.both, bg: Math.min(r.best, BACK * q.best), tg: Math.min(r.both, BACK * q.both) };
      for (const k of Object.keys(top)) {
        top[k] = Math.max(top[k]!, now[k]!);
        if (at.includes(m + 1)) (run[`${read}.${k}`] ??= []).push(r2(top[k]!));
        (by[`${read}.${k}`] ??= []).push(r2(now[k]!));
        if (m + 1 === 20) end[`${read}.${k}`] = r2(now[k]!);
      }
      if (read === "either") {
        (by.clear ??= []).push(r2(clearOf(sum)));
        (by.late ??= []).push(r2(clearOf(late)));
        (by.tail ??= []).push(r2(clearOf(tail)));
      }
      // (The same by the judge's numbers alone: what a match's summary keeps live.)
      if (read === "judge") {
        (by.jclear ??= []).push(r2(clearOf(sum)));
        (by.jlate ??= []).push(r2(clearOf(late)));
        (by.jtail ??= []).push(r2(clearOf(tail)));
      }
    });
  }
  return { run, end, by };
}

const rank = { none: 0, watch: 1, review: 2, ban: 3 } as const;
/** Today's rule on the same matches: when a review and the pooling came (match number, 0 never), each match's score, and the one look over 20. */
export function todayOf(fair: readonly FairMove[][], pos: readonly Held[][], rating: (m: number) => number) {
  const sums: (FairSummary & { at: number; deepDone: boolean })[] = [];
  const deep = (m: number) => fair[m]!.map((f, i) => (skipReason(f) === null ? deepOf(f, pos[m]![i]!) : f));
  const ref = (i: number) => referenceStrength(sums.slice(Math.max(0, i - 10), i).map((s) => s.perf), rating(i));
  let [best, review, pool] = [0, 0, 0];
  const levels: number[] = [];
  const all: (FairSummary & { at: number; deepDone: boolean })[] = [];
  fair.forEach((f, m) => {
    const at = (m + 1) * 43_200_000;
    const dp = { ...matchSignals(deep(m), ref(m)), at, deepDone: true };
    all.push(dp);
    let s = { ...matchSignals(f, ref(m)), at, deepDone: false };
    let lv = rank[playerLevel([...sums, s], at + 1).level];
    if (s.score >= FAIRPLAY.deep.queueScore || lv || best) {
      s = dp;
      for (let i = Math.max(0, m - 10); i < m; i++) sums[i] = all[i]!;
      lv = rank[playerLevel([...sums, s], at + 1).level];
    }
    sums.push(s);
    levels.push(lv);
    best = Math.max(best, lv);
    if (lv >= 2 && !review) review = m + 1;
    if (lv === 3 && !pool) pool = m + 1;
  });
  return { review, pool, lv: levels, s: sums.map((s) => Math.round(s.score * 100) / 100), out: fair.length >= FAIRPLAY.release.lookAt ? looksHuman(all.slice(0, FAIRPLAY.release.lookAt), 1) : null };
}

/** The live code's own record (anticheat room-record.ts) after every match: its two readings, and when it first reached watch (0 never). */
export function liveOf(fair: readonly FairMove[][]): { best: number[]; both: number[]; watch: number } {
  const ms = fair.map((f) => roomPicks(f));
  const at = ms.map((_, m) => roomRecord(ms.slice(0, m + 1).reverse()));
  return { best: at.map((x) => x.best), both: at.map((x) => x.both), watch: at.findIndex(atRoomWatch) + 1 };
}

/**
 * FIXED Jan 1, 2027, before the sealed people were scored: what one look at them measures. 247 people, 30 real games each in their order,
 * none drawn twice; the judge's numbers only; the other 49 simulated at 1500 +/- 350 and playing as real people do, twice: with the tilt
 * fitted on the months of 2014 and 2015 (TILT=crowd-room-tilt.json, as committed with this), and with one fitted on other people of June
 * 2026 (pushed before the look). A bar holds only if it holds in both rooms. Each person's reading is averaged over `seeds` (the rooms drawn again); `same` are 8 simulated people a person, at
 * their ratings, in their positions. "Reached" means at any of the 30 matches.
 *   - `watch`: the live bar. It holds if at most 10% of the people reach it (24), and at most half as many as today's one-match rule.
 *   - `look`: a reason for a person to look, nothing by itself. It holds if at most 1 in 100 of the people reach it (2).
 *   - `sound`: a second reading, of picks that are sound move after move, best or not (soundRecord): the same mark as `look` (2).
 *   - `lookLower`, `soundLower`: reported, never chosen from this look.
 *   - The pool isn't measured: its rule reads the deep check, which these games don't have. Nobody may be pooled from this look.
 * `picks <file> real <seed>` (TODAY=1 PLANTED=1) for each seed, then `frozen` on what they wrote, prints it. Whoever reaches `look` may also be a real engine user nobody marked: said as a count, no more.
 */
export const FROZEN = {
  watch: { best: 3, both: 4.5, most: 0.1, ofToday: 0.5 },
  look: { best: 7, both: 10, most: 0.01 },
  lookLower: { best: 5.5, both: 8 },
  sound: { bar: 6, most: 0.01 },
  soundLower: { bar: 5 },
  seeds: [21, 22, 23, 24],
} as const;

/** Any sound move (within duel.goodLoss), best or not: its chances of the four classes, and the shares of moves tried. */
const SOUND = { any: [0.1, 0.4, 0.48, 0.02], shares: [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.8, 1] } as const;
/**
 * The room's second reading, by the same kept picks as the live record: how much better "a sound move on some share of the moves, whichever"
 * explains them than a person of any strength. Somebody strong enough to make no mistakes also finds the best move; this is for picks that
 * do the one without the other. After each match (newest 30), held to twice what the picks past the opening say, as the record is.
 */
export function soundRecord(ms: readonly (readonly Kept[])[]): number[] {
  const { slope } = FAIRPLAY.room.model.judge;
  const [G, n] = [Array.from({ length: 23 }, (_x, i) => (100 * i - 500) / 400), SOUND.shares.length];
  const person = (h: readonly number[], d: number) => {
    let last = 0;
    const out = slope.map((b, k) => {
      const q = Math.min(0.97 + 0.005 * k, Math.max(0.02, last + 0.01, 1 / (1 + Math.exp(-(h[2 * k]! + b * d) / Math.sqrt(1 + (Math.PI / 8) * h[2 * k + 1]!)))));
      const c = q - last;
      last = q;
      return c;
    });
    return [...out, 1 - last];
  };
  const tables = ms.map((m) => [false, true].map((late) => {
    const t = new Float64Array(G.length * n);
    for (const [c, l, ...h] of m) if (!late || l) G.forEach((d, i) => { const q = person(h, d)[c]!; SOUND.shares.forEach((x, j) => (t[i * n + j]! += Math.log((1 - x) * q + x * SOUND.any[c]! + 1e-4))); });
    return t;
  }));
  const over = (t: Float64Array) => {
    let [a, b] = [-Infinity, -Infinity];
    t.forEach((x, i) => (i % n ? (b = Math.max(b, x)) : (a = Math.max(a, x))));
    return b - a;
  };
  return ms.map((_m, k) => {
    const [all, late] = [0, 1].map((w) => { const sum = new Float64Array(G.length * n); for (const t of tables.slice(Math.max(0, k + 1 - MATCHES), k + 1)) t[w]!.forEach((x, i) => (sum[i]! += x)); return over(sum); });
    return Math.round(100 * Math.max(0, Math.min(all!, BACK * late!))) / 100;
  });
}

export type By = Record<string, number[]>;
/** The record's bars after match `m`: the whole record, and what its picks from ply 28 on say by themselves; lower ones in the first five matches. */
export const over = (b: By, m: number, [B, Q, D]: readonly [readonly number[], readonly number[], readonly number[]]) => {
  const v = (k: string) => b[k]![m]!;
  return (v("either.b") >= B[0]! && v("either.q") >= Q[0]!) || (v("either.t") >= B[1]! && v("either.qt") >= Q[1]!) || (v("deep.b") >= B[2]! && v("deep.q") >= Q[2]!) ||
    (m < 5 && ((v("either.b") >= D[0]! && v("deep.b") >= D[1]! && v("either.q") >= D[3]!) || (v("either.t") >= D[2]! && v("either.qt") >= D[4]!)));
};
/** Today's pool level counts only when the later picks lean the same way. */
export const leans = (b: By, m: number) => b["either.q"]![m]! >= 1.5 || b["either.qt"]![m]! >= 2.5 || b["deep.q"]![m]! >= 1.5;
export const FIRST = [[7.5, 15, 5.5], [3, 5, 3], [5, 4, 10, 2.2, 4]] as const;

/** The same with a lower bar for the 2nd and 3rd choices (solid strong people play many of those), or on the best move alone. */
const OTHERS: Record<string, Parameters<typeof over>[2]> = {
  "both 10": [[7.5, 10, 5.5], [3, 4, 3], [5, 4, 7, 2.2, 3]],
  "best only": [[7.5, 999, 5.5], [3, 999, 3], [5, 4, 999, 2.2, 999]],
  "best only, higher": [[10, 999, 7.5], [3.5, 999, 3.5], [6.5, 5, 999, 2.5, 999]],
};

if (import.meta.url === `file://${process.argv[1]}`) {
  const [mode, file] = [process.argv[2], process.argv[3]!];
  reseed(3);
  const sides = mode === "frozen" ? [] : loadHeld(file);
  if (mode === "run") {
    const [nh, nu, seed, withToday] = [Number(process.argv[4]), Number(process.argv[5]), Number(process.argv[6] ?? 1), process.argv[7] === "1"];
    const half = process.env.HALF;
    // (By player, so no player's positions are in both halves; the bank's by side.)
    const use = sides.filter((s, i) => !half || ((s[0]!.real?.p ?? i >> 1) % 2 === 0) === (half === "a"));
    reseed(1000 + seed);
    // (KINDS: only the kinds whose name matches.)
    const only = new RegExp(process.env.KINDS ?? ".");
    for (const w of [...HONEST, ...APART, ...USERS].filter((x) => only.test(x.name)))
      for (let i = 0; i < (w.honest ? nh : nu); i++) {
        const off = 60 * gauss();
        const [picks, fair, at] = [[] as Pick[][], [] as FairMove[][], [] as Held[][]];
        // (No game twice for a player.)
        const seen = new Set<number>();
        for (let m = 0; m < MATCHES; m++) {
          let g = Math.floor(rng() * use.length);
          for (let t = 0; t < 50 && seen.has(g); t++) g = Math.floor(rng() * use.length);
          seen.add(g);
          const form = off + 100 * gauss();
          const [ps, fs, xs] = [[] as Pick[], [] as FairMove[], [] as Held[]];
          const most = 6 + Math.floor(9 * rng());
          for (const pos of use[g]!) {
            if (ps.length >= most) break;
            const own = person(pos, w.elo(m, pos) + form, w.likeliest);
            const move = w.play?.(pos, own, ps.length) ?? own;
            const room = roomFor(pos);
            const f = fairMove(pos, room, move);
            fs.push(f);
            xs.push(pos);
            if (skipReason(f) === null) ps.push(roomPick(pos, room, move));
          }
          // (ENDBY: the later picks counted from the match's nth counted one instead of from ply 28.)
          if (process.env.ENDBY) ps.forEach((x, i) => (x.end = i >= Number(process.env.ENDBY)));
          picks.push(ps);
          fair.push(fs);
          at.push(xs);
        }
        const r = readings(picks, MATCHES > 30 ? [10, 30, 60, MATCHES] : [5, 10, 20, 30]);
        const apart = APART.includes(w);
        console.log(JSON.stringify({ k: w.name, h: w.honest, apart, run: r.run, end: r.end, by: r.by, n: picks.reduce((t, x) => t + x.length, 0), ...(withToday ? { today: todayOf(fair, at, w.rating) } : {}), ...(process.env.LIVE ? { live: liveOf(fair) } : {}) }));
      }
  }
  if (mode === "picks") {
    // Only what the live code keeps of each counted pick (anticheat roomPicks), a line a player: to try a reading without playing again.
    // `picks <file> <honest a kind> <users a kind> <seed>` for simulated players, `picks <file> real <seed>` for the real ones and 4 like them.
    const line = (x: Record<string, unknown>, ms: FairMove[][]) => console.log(JSON.stringify({ ...x, ms: ms.map((f) => roomPicks(f)) }));
    const real = process.argv[4] === "real";
    reseed(9000 + Number(process.argv[real ? 5 : 6] ?? 1));
    if (real) {
      const games = new Map<number, Held[][]>();
      for (const g of sides) if (g[0]?.real) games.set(g[0].real.p, [...(games.get(g[0].real.p) ?? []), g]);
      for (const [p, gs] of games) {
        gs.sort((a, b) => a[0]!.real!.g - b[0]!.real!.g);
        const at = gs.map((g) => g.filter((q) => !q.real!.theory));
        const elo = at.map((g, i) => (g[0] ?? gs[i]![0]!).real!.elo);
        const play = (k: string, f: (q: Held) => string) => {
          const ms = at.map((g) => g.map((q) => fairMove(q, roomFor(q), f(q))));
          const t = process.env.TODAY ? todayOf(ms, at, (m) => elo[m]!) : null;
          line({ p, elo: elo[0], games: gs.length, k, h: !k.startsWith("planted"), ...(t ? { lv: t.lv } : {}) }, ms);
        };
        play("real", (q) => q.real!.move);
        for (let i = 0; i < 4; i++) play("same", (q) => person(q, q.real!.elo));
        // (An engine's help planted on the same people's own moves, from nowhere but this script.)
        if (process.env.PLANTED) {
          for (const x of [1, 0.5, 0.3]) play(`planted, its best on ${100 * x}%`, (q) => (rng() < x ? engine(q) : q.real!.move));
          for (const x of [1, 0.5, 0.3]) play(`planted, sound moves on ${100 * x}%`, (q) => (rng() < x ? decent(q, [q.top[0]!]) : q.real!.move));
        }
      }
    } else {
      const [nh, nu] = [Number(process.argv[4]), Number(process.argv[5])];
      const only = new RegExp(process.env.KINDS ?? ".");
      for (const w of [...HONEST, ...APART, ...USERS].filter((x) => only.test(x.name)))
        for (let i = 0; i < (w.honest ? nh : nu); i++) {
          const off = 60 * gauss();
          line({ k: w.name, h: w.honest, apart: APART.includes(w) }, Array.from({ length: MATCHES }, (_x, m) => {
            const form = off + 100 * gauss();
            const most = 6 + Math.floor(9 * rng());
            const fs: FairMove[] = [];
            let n = 0;
            for (const pos of sides[Math.floor(rng() * sides.length)]!) {
              if (n >= most) break;
              const own = person(pos, w.elo(m, pos) + form, w.likeliest);
              const f = fairMove(pos, roomFor(pos), w.play?.(pos, own, n) ?? own);
              if (skipReason(f) === null) n++;
              fs.push(f);
            }
            return fs;
          }));
        }
    }
  }
  if (mode === "life") {
    // Sixty matches from the first pooling, whoever they are: how many an engine user plays with its help against honest rooms, how many an honest
    // player spends in the pool. `life <file> <honest a kind> <users a kind> <seed>`; env KINDS, POOLED (people in the pool's rooms who pick as people do, 10).
    const [nh, nu, seed, L, POOLED] = [Number(process.argv[4]), Number(process.argv[5]), Number(process.argv[6] ?? 1), 60, env("POOLED", 10)];
    reseed(5000 + seed);
    const only = new RegExp(process.env.KINDS ?? ".");
    type Match = { ps: Pick[]; fs: FairMove[]; xs: Held[] };
    const play = (w: Who, off: number, m: number, others: number, own1: boolean): Match => {
      const g = sides[Math.floor(rng() * sides.length)]!;
      const form = off + 100 * gauss();
      const out: Match = { ps: [], fs: [], xs: [] };
      const most = 6 + Math.floor(9 * rng());
      for (const pos of g) {
        if (out.ps.length >= most) break;
        const own = person(pos, w.elo(Math.min(m, MATCHES), pos) + form, w.likeliest);
        const move = own1 ? own : (w.play?.(pos, own, out.ps.length) ?? own);
        const room = roomFor(pos, others);
        const f = fairMove(pos, room, move);
        out.fs.push(f);
        out.xs.push(pos);
        if (skipReason(f) === null) out.ps.push(roomPick(pos, room, move));
      }
      return out;
    };
    const AGAIN = [[5, 7, 4.5], [2, 3, 2], [4, 3, 6, 1.7, 2.5]] as const;
    /** A stay's way out by the record: ahead by `by` nats with `least` counted moves; by the later picks alone (somebody prepared) with `late` and `most`. */
    const out = (b: By, by: number, least: number, late = by, most = least, j = "") =>
      b.n!.findIndex((n, m) => (n >= least && b[`${j}clear`]![m]! <= -by) || (n >= most && Math.min(b[`${j}late`]![m]!, b[`${j}tail`]![m]!) <= -late)) + 1;
    // (`again: null`: pooled again by today's rule. `judge`: the way out read by the judge's numbers alone.)
    const LADDERS: Record<string, { stays: readonly (readonly number[])[]; again: typeof FIRST | typeof AGAIN | null; judge?: true }> = {
      "today's door, one step": { stays: [[1.5, 25, 3.5, 60]], again: null },
      "today's door, one step, judge": { stays: [[1.5, 25, 3.5, 60]], again: null, judge: true },
      "today's door, one step of 40": { stays: [[1.5, 40, 3.5, 60]], again: null, judge: true },
      "today's door, one firmer step": { stays: [[2.5, 40, 4.5, 80]], again: null, judge: true },
      "today's door, one step, no later picks": { stays: [[2.5, 40, 99, 999]], again: null, judge: true },
      "two steps": { stays: [[1.5, 25, 3.5, 60], [3.5, 60, 99]], again: AGAIN },
      "one step, then a person": { stays: [[1.5, 25, 3.5, 60]], again: AGAIN },
      "no way out by the later picks": { stays: [[1.5, 25, 99, 999]], again: AGAIN },
    };
    for (const w of [...HONEST, ...APART, ...USERS].filter((x) => only.test(x.name)))
      // (Goes on, stops at the first pooling, or plays by themselves in the pool only.)
      for (const how of w.honest ? ["on"] : ["on", "stops", "off in the pool"])
        for (let i = 0; i < (w.honest ? nh : nu); i++) {
          const off = 60 * gauss();
          const line: Record<string, unknown> = {};
          const first = Array.from({ length: L }, (_x, m) => play(w, off, m, POOLED, how !== "on"));
          for (const name of ["today", ...Object.keys(LADDERS).filter((x) => !process.env.DOOR || x.startsWith(process.env.DOOR))]) {
            const lad = LADDERS[name];
            let [m, pooled, stays, person] = [0, 0, 0, false];
            const ins: number[] = [];
            while (m < L) {
              stays++;
              const stay = stays === 1 ? first : Array.from({ length: L - m }, (_x, k) => play(w, off, m + k, POOLED, how !== "on"));
              let n = 0;
              if (lad) {
                const rule = lad.stays[stays - 1];
                if (rule) n = out(readings(stay.map((x) => x.ps), []).by, rule[0]!, rule[1]!, rule[2], rule[3], lad.judge ? "j" : "");
              } else if (stays === 1) {
                const at = FAIRPLAY.release.lookAt;
                const deep = stay.slice(0, at).map((x, k) => ({ ...matchSignals(x.fs.map((f, j) => (skipReason(f) === null ? deepOf(f, x.xs[j]!) : f)), referenceStrength([], w.rating(k))), at: (k + 1) * 43_200_000, deepDone: true }));
                n = looksHuman(deep, 1) ? at : 0;
              }
              person = !n && (lad ? stays > lad.stays.length : true);
              const spent = n ? Math.min(n, L - m) : L - m;
              pooled += spent;
              ins.push(spent);
              m += spent;
              if (m >= L) break;
              const open = Array.from({ length: L - m }, (_x, k) => play(w, off, m + k, PEOPLE, how === "stops"));
              let back = 0;
              if (lad?.again) {
                const b = readings(open.map((x) => x.ps), []).by;
                back = open.findIndex((_x, k) => over(b, k, lad.again!)) + 1;
              } else back = todayOf(open.map((x) => x.fs), open.map((x) => x.xs), w.rating).pool;
              m += back || L - m;
            }
            line[name] = { pooled, open: L - pooled, stays, person, ins };
          }
          console.log(JSON.stringify({ k: w.name, h: w.honest, apart: APART.includes(w), how, stops: how === "stops", life: line }));
        }
  }
  if (mode === "town") {
    const [n, share, seed, out] = [Number(process.argv[4]), Number(process.argv[5]), Number(process.argv[6] ?? 1), env("OUT", 99)];
    const read: Read = "either";
    const mod = model[read];
    const half = process.env.HALF;
    const use = sides.filter((s, i) => !half || ((s[0]!.real?.p ?? i >> 1) % 2 === 0) === (half === "a"));
    reseed(4000 + seed);
    // (TOWN=weak: nine in ten near 1100, the tenth 2200 to 2600: strong people whose rooms are all weaker than they are.)
    const weak = process.env.TOWN === "weak";
    const honest = (): Who => weak ? (rng() < 0.9 ? flat(Math.max(1000, 1100 + 100 * gauss()), { name: "Honest, about 1100" }) : ((e) => flat(e, { name: `Honest, ${e} in a weak room` }))(2200 + 200 * Math.floor(3 * rng()))) : (rng() < 0.75 ? flat(Math.max(1000, Math.min(2600, 1500 + 400 * gauss())), { name: "Honest, 1500 give or take 400" }) : HONEST[Math.floor(rng() * HONEST.length)]!);
    const folk = Array.from({ length: n }, (_, i) => {
      const w = i < n * share ? USERS[i % USERS.length]! : honest();
      return { w, off: 60 * gauss(), sum: null as Float64Array | null, late: null as Float64Array | null, now: 0, top: 0, shut: 0, at: [] as number[] };
    });
    for (let m = 0; m < MATCHES; m++) {
      const order = folk.map((f, i) => [GROUP && i < n * share ? rng() * 0.3 : rng(), f] as const).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
      for (let t = 0; t + 25 <= order.length; t += 50) {
        const team = order.slice(t, t + 50);
        const side = use[Math.floor(rng() * use.length)]!;
        const strength = team.map((f) => f.off + 100 * gauss());
        const got = team.map(() => [] as Pick[]);
        for (const pos of side) {
          const alive = Math.max(1, Math.round(team.length * (1 - 0.6 * Math.min(1, pos.ply / 60))));
          // (Who's left: any of them, in a new order each match.)
          const here = team.slice(0, alive);
          const elos = here.map((f, i) => f.w.elo(m, pos) + strength[i]!);
          const ms = here.map((f, i) => { const own = person(pos, elos[i]!, f.w.likeliest); return f.w.play?.(pos, own, got[i]!.length) ?? own; });
          const rs = here.map((f) => D(f.w.rating(m) + 100 * gauss()));
          const cs = ms.map((x) => classOf(pos, read, x));
          const f0 = ms.map((x) => (loss(pos, x) <= FAIRPLAY.signals.foundLoss ? 1 : 0));
          const found = f0.reduce((a: number, b) => a + b, 0);
          const counts = here.map((f) => f.now < out);
          here.forEach((_f, i) => {
            const fm = fairMove(pos, { h: {} as RoomRead["h"], n: here.length - 1, found: found - f0[i]!, picks: {}, room: {} }, ms[i]!);
            if (skipReason(fm) !== null) return;
            const [r2, c2] = [[] as number[], [] as number[]];
            here.forEach((_g, j) => { if (j !== i && counts[j]) { r2.push(rs[j]!); c2.push(cs[j]!); } });
            const a = mod.prior.map((w, k) => roomDifficulty(shapeMean(w, pos), mod.sd[k]!, mod.slope[k]!, r2, c2.map((c) => (c <= k ? 1 : 0)), -1));
            const h = table((d) => roomChances(a, d, mod));
            const one = { room: h, shape: h, maia: h };
            got[i]!.push({ c: perRead(() => cs[i]!), h: perRead(() => one), late: pos.ply >= LATE, end: pos.ply >= ENDPLY });
          });
        }
        team.forEach((f, i) => {
          const l = matchTable(got[i]!.filter((x) => x.late), read, "room");
          const e = matchTable(got[i]!.filter((x) => !x.late), read, "room");
          f.sum ??= new Float64Array(l.length);
          f.late ??= new Float64Array(l.length);
          for (let k = 0; k < l.length; k++) {
            f.sum[k]! += l[k]! + e[k]!;
            f.late[k]! += l[k]!;
          }
          const [r, q] = [recordOf(f.sum), recordOf(f.late)];
          f.now = r.both;
          if (f.now >= (out === 99 ? 1 : out)) f.shut++;
          if (m >= 2) f.top = Math.max(f.top, Math.min(r.both, 2 * q.both));
        });
      }
      if ([5, 10, 20, 30].includes(m + 1)) for (const f of folk) f.at.push(Math.round(f.top * 100) / 100);
    }
    for (const f of folk) console.log(JSON.stringify({ k: f.w.name, h: f.w.honest, apart: false, run: { "either.tg": f.at }, shut: f.shut, end: f.now }));
  }
  if (mode === "spread") {
    // How much people of one strength differ from each other in finding the best move (and a good one), past the luck of the draw: every
    // real player's counted picks with the room's chances, one line a pick.
    for (const s of sides) for (const pos of s) {
      const room = roomFor(pos);
      if (skipReason(fairMove(pos, room, pos.real!.move)) !== null) continue;
      const twin = person(pos, pos.real!.elo);
      console.log(JSON.stringify({ p: pos.real!.p, g: pos.real!.g, elo: pos.real!.elo, c: classOf(pos, "either", pos.real!.move), t: classOf(pos, "either", twin), h: [...room.h.either].map((x) => Math.round(x * 1e4) / 1e4) }));
    }
  }
  if (mode === "frozen") {
    // `frozen <output of "picks <file> real <seed>", with TODAY=1, one a seed>...`: each bar over a person's whole run of games, by the live code.
    type Line = { p: number; games: number; k: string; ms: Kept[][]; lv: number[] };
    const names = ["watch", "today's one-match watch", "look", "sound", "look or sound", "look, lower", "sound, lower", "today's review"] as const;
    const people = new Map<number, Record<string, number[][]>>();
    const games: number[] = [];
    for (const f of process.argv.slice(3)) for (const l of readFileSync(f, "utf8").split("\n")) if (l.startsWith("{")) {
      const x = JSON.parse(l) as Line;
      const rec = x.ms.map((_m, i) => roomRecord(x.ms.slice(0, i + 1).reverse()));
      const sound = Math.max(...soundRecord(x.ms));
      const at = (b: { best: number; both: number }) => rec.some((r) => r.best >= b.best || r.both >= b.both);
      const [look, snd] = [at(FROZEN.look), sound >= FROZEN.sound.bar];
      const got = people.get(x.p) ?? people.set(x.p, {}).get(x.p)!;
      (got[x.k] ??= []).push([at(FROZEN.watch), x.lv.some((v) => v >= 1), look, snd, look || snd, at(FROZEN.lookLower), sound >= FROZEN.soundLower.bar, x.lv.some((v) => v >= 2)].map(Number));
      if (x.k === "real") games.push(x.games);
    }
    const all = [...people.values()];
    const mean = (xs: number[]) => xs.reduce((a, x) => a + x, 0) / Math.max(1, xs.length);
    console.log(`${all.length} people, ${all[0]!.real!.length} draws of the rooms, ${Math.min(...games)} to ${Math.max(...games)} games each`);
    names.forEach((name, b) => {
      const draws = Array.from({ length: 2000 }, () => Array.from(all, () => { const x = all[Math.floor(rng() * all.length)]!; const k = Math.floor(rng() * x.real!.length); return [x.real![k]![b]!, mean(x.same!.map((v) => v[b]!))]; }));
      const range = (f: (d: number[][]) => number) => { const v = draws.map(f).sort((a, c) => a - c); return `${v[50]!.toFixed(1)} to ${v[1949]!.toFixed(1)}`; };
      const real = all.map((x) => mean(x.real!.map((v) => v[b]!)));
      console.log(`${name}: real ${(mean(real) * all.length).toFixed(1)} people, ${(100 * mean(real)).toFixed(1)}% (${range((d) => 100 * mean(d.map((v) => v[0]!)))}), ${real.filter((v) => v >= 0.5).length} in half the draws or more; simulated ${(100 * mean(all.map((x) => mean(x.same!.map((v) => v[b]!))))).toFixed(1)}%; gap ${range((d) => 100 * mean(d.map((v) => v[0]! - v[1]!)))}`);
      for (const k of Object.keys(all[0]!).filter((x) => x.startsWith("planted"))) console.log(`    ${k}: ${(100 * mean(all.flatMap((x) => (x[k] ?? []).map((v) => v[b]!)))).toFixed(0)}%`);
    });
  }
  if (mode === "tilt") {
    // Real people's moves past theory against Maia's chances at their rating: the tilt above, by maximum likelihood (Newton steps).
    const all = [...sides, ...process.argv.slice(4).flatMap((f) => loadHeld(f))].flat().filter((p) => p.real && !p.real.theory && p.legal > 1 && p.ply >= FAIRPLAY.signals.bookPlies && p.bestExp < 1 - FAIRPLAY.signals.decided && p.bestExp > FAIRPLAY.signals.decided);
    const out: Tilt = [0, 1, 2].map((ph) => {
      const rows = all.filter((p) => phaseOf(p.ply) === ph).map((p) => {
        const ls = levels(p);
        const [elo, step] = [Math.max(ls[0]!, Math.min(ls.at(-1)!, p.real!.elo)), ls[1]! - ls[0]!];
        const lo = Math.min(ls.length - 2, Math.floor((elo - ls[0]!) / step));
        const w = (elo - ls[lo]!) / step;
        const q = [0, 0, 0];
        for (const [l, x] of [[ls[lo]!, 1 - w], [ls[lo + 1]!, w]] as const) for (const [m, pr] of p.maia![l]!) q[classOf(p, "judge", m) === 0 ? 0 : classOf(p, "judge", m) === 3 ? 1 : 2]! += x * pr;
        const c = classOf(p, "judge", p.real!.move);
        return { q, c: c === 0 ? 0 : c === 3 ? 1 : 2, d: (p.real!.elo - 1500) / 400 };
      });
      const b = [0, 0, 0, 0];
      const shares = (x: (typeof rows)[number]) => {
        const e = [x.q[0]! * Math.exp(b[0]! + b[1]! * x.d), x.q[1]! * Math.exp(b[2]! + b[3]! * x.d), x.q[2]! + 1e-9];
        const t = e[0]! + e[1]! + e[2]!;
        return e.map((v) => v / t);
      };
      const before = rows.map(shares);
      for (let it = 0; it < 400; it++) {
        const [g, h] = [[0, 0, 0, 0], [1, 1, 1, 1]];
        for (const x of rows) {
          const e = shares(x);
          for (const k of [0, 1]) {
            const [u, v] = [(x.c === k ? 1 : 0) - e[k]!, e[k]! * (1 - e[k]!)];
            g[2 * k]! += u; g[2 * k + 1]! += u * x.d; h[2 * k]! += v; h[2 * k + 1]! += v * x.d * x.d;
          }
        }
        for (let k = 0; k < 4; k++) b[k]! += (0.4 * g[k]!) / h[k]!;
      }
      const pc = (k: number, e: number[][]) => ((100 * e.reduce((t, x) => t + x[k]!, 0)) / rows.length).toFixed(1);
      console.error(`phase ${ph}: ${rows.length} moves; best ${((100 * rows.filter((x) => x.c === 0).length) / rows.length).toFixed(1)}% (Maia ${pc(0, before)}, fitted ${pc(0, rows.map(shares))}); mistakes ${((100 * rows.filter((x) => x.c === 1).length) / rows.length).toFixed(1)}% (Maia ${pc(1, before)}, fitted ${pc(1, rows.map(shares))})`);
      return { best: [b[0]!, b[1]!], miss: [b[2]!, b[3]!] };
    });
    console.log(JSON.stringify(out));
  }
  if (mode === "shift") {
    // Real people's moves against Maia's at their rating and above it, by the part of the game: at which shift does Maia find as many best moves,
    // and make as few mistakes, as they did? `shift <file>...`; the range is from drawing the people again.
    const people = new Map<string, Held[]>();
    [sides, ...process.argv.slice(4).map((f) => loadHeld(f))].flatMap((xs, f) => xs.map((side) => [f, side] as const)).forEach(([f, side]) => {
      if (!side[0]?.real) return;
      const key = `${f}:${side[0].real.p}`;
      people.set(key, [...(people.get(key) ?? []), ...side.filter((p) => p.real && !p.real.theory && p.legal > 1 && p.ply >= FAIRPLAY.signals.bookPlies && p.bestExp < 1 - FAIRPLAY.signals.decided && p.bestExp > FAIRPLAY.signals.decided)]);
    });
    const ups = [0, 100, 200, 300, 400, 500];
    const parts: [string, (ply: number) => boolean][] = [["moves 5 to 8", (x) => x >= 8 && x < 16], ["moves 9 to 14", (x) => x >= 16 && x < 28], ["move 15 on", (x) => x >= 28]];
    for (const [name, inPart] of parts) {
      const rows = [...people.values()].map((ps) => {
        const t = { n: 0, real: [0, 0], maia: ups.map(() => [0, 0]) };
        for (const p of ps.filter((x) => inPart(x.ply))) {
          t.n++;
          const c = classOf(p, "judge", p.real!.move);
          if (c === 0) t.real[0]!++;
          if (c === 3) t.real[1]!++;
          const ls = levels(p);
          ups.forEach((up, u) => {
            const elo = Math.max(ls[0]!, Math.min(ls.at(-1)!, p.real!.elo + up));
            const lo = Math.min(ls.length - 2, Math.floor((elo - ls[0]!) / (ls[1]! - ls[0]!)));
            const w = (elo - ls[lo]!) / (ls[1]! - ls[0]!);
            for (const [l, x] of [[ls[lo]!, 1 - w], [ls[lo + 1]!, w]] as const) for (const [m, pr] of p.maia![l]!) {
              const k = classOf(p, "judge", m);
              if (k === 0) t.maia[u]![0]! += x * pr;
              if (k === 3) t.maia[u]![1]! += x * pr;
            }
          });
        }
        return t;
      });
      const at = (xs: typeof rows) => {
        const n = xs.reduce((a, x) => a + x.n, 0);
        const sum = (f: (x: (typeof rows)[number]) => number) => (100 * xs.reduce((a, x) => a + f(x), 0)) / n;
        return [0, 1].map((k) => ({ real: sum((x) => x.real[k]!), maia: ups.map((_, u) => sum((x) => x.maia[u]![k]!)) }));
      };
      // (Where Maia's line crosses the real share; past the last shift, said so as more.)
      const cross = (v: { real: number; maia: number[] }, up: boolean) => {
        const g = v.maia.map((m) => (up ? v.real - m : m - v.real));
        if (g[0]! <= 0) return 0;
        const i = g.findIndex((x) => x <= 0);
        return i < 0 ? 999 : ups[i - 1]! + (100 * g[i - 1]!) / (g[i - 1]! - g[i]!);
      };
      const all = at(rows);
      const draws = Array.from({ length: 500 }, () => at(rows.map(() => rows[Math.floor(rng() * rows.length)]!)));
      console.log(`${name}: ${rows.reduce((a, x) => a + x.n, 0)} moves of ${rows.length}`);
      for (const k of [0, 1]) {
        const d = draws.map((x) => cross(x[k]!, k === 0)).sort((a, b) => a - b);
        console.log(`  ${k ? "mistakes" : "best moves"}: real ${all[k]!.real.toFixed(1)}%; Maia at +${ups.join("/+")}: ${all[k]!.maia.map((x) => x.toFixed(1)).join(" / ")}; even at +${Math.round(cross(all[k]!, k === 0))} (${Math.round(d[12]!)} to ${Math.round(d[487]!)}; 999 = over ${ups.at(-1)})`);
      }
    }
  }
  if (mode === "real") {
    const by = new Map<number, Held[][]>();
    for (const s of sides) if (s[0]!.real) by.set(s[0]!.real.p, [...(by.get(s[0]!.real.p) ?? []), s]);
    // (PART=i/n: a share of the people, each part its own luck.)
    const [part, parts] = (process.env.PART ?? "0/1").split("/").map(Number) as [number, number];
    reseed(3 + part + 100 * env("SEED", 0));
    for (const [p, gs] of by) {
      if (gs.length < 5 || p % parts !== part) continue;
      const one = (move: (pos: Held, k: number) => string, skipTheory: boolean, redraws = env("BOOT", 0)) => {
        const [picks, fair, at] = [[] as Pick[][], [] as FairMove[][], [] as Held[][]];
        for (const g of gs) {
          const [ps, fs, xs] = [[] as Pick[], [] as FairMove[], [] as Held[]];
          for (const pos of g) {
            if (skipTheory && pos.real!.theory) continue;
            const room = roomFor(pos);
            const mv = move(pos, ps.length);
            const f = fairMove(pos, room, mv);
            fs.push(f);
            xs.push(pos);
            if (skipReason(f) === null) ps.push(roomPick(pos, room, mv));
          }
          picks.push(ps);
          fair.push(fs);
          at.push(xs);
        }
        // (30 matches drawn from these games over and over: a person's own style kept, and the luck of these games with it, so it reads high.)
        const boot = Array.from({ length: redraws }, () => {
          const drawn = Array.from({ length: MATCHES }, () => Math.floor(rng() * picks.length));
          const { by } = readings(drawn.map((i) => picks[i]!), [MATCHES]);
          const now = todayOf(drawn.map((i) => fair[i]!), drawn.map((i) => at[i]!), () => gs[0]![0]!.real!.elo);
          const seen = (f: (m: number) => boolean) => by.n!.findIndex((_n, m) => f(m)) + 1;
          return { watch: seen((m) => by["either.bg"]![m]! >= 4 || by["either.tg"]![m]! >= 6 || by["deep.bg"]![m]! >= 4), pool: seen((m) => over(by, m, FIRST)), rule: seen((m) => over(by, m, FIRST) || (now.lv[m]! >= 3 && leans(by, m))), "free watch": seen((m) => by["judge.bg"]![m]! >= 3 || by["judge.tg"]![m]! >= 4.5), "free 4": seen((m) => by["judge.bg"]![m]! >= 4 || by["judge.tg"]![m]! >= 6), "free 5.5": seen((m) => by["judge.bg"]![m]! >= 5.5 || by["judge.tg"]![m]! >= 8), "free 7": seen((m) => by["judge.bg"]![m]! >= 7 || by["judge.tg"]![m]! >= 10), "today watch": now.lv.findIndex((x) => x >= 1) + 1, "today review": now.review, "today pool": now.pool, ...Object.fromEntries(Object.entries(OTHERS).map(([k, b]) => [k, seen((m) => over(by, m, b))])) };
        });
        const all = readings(picks, [gs.length]);
        return { boot, ...all.run, by: all.by, n: picks.reduce((t, x) => t + x.length, 0), c: [0, 1, 2, 3].map((c) => picks.flat().filter((x) => x.c.deep === c).length), today: todayOf(fair, at, () => gs[0]![0]!.real!.elo) };
      };
      const real = one((q) => q.real!.move, false);
      const same = Array.from({ length: 8 }, () => one((q) => person(q, q.real!.elo + env("TWIN_UP", 0)), false));
      console.log(JSON.stringify({ p, band: gs[0]![0]!.real!.band, elo: [gs[0]![0]!.real!.elo, gs.at(-1)![0]!.real!.elo], games: gs.length, real, ...(process.env.PEOPLE_ONLY ? { maia: same } : { noTheory: one((q) => q.real!.move, true, 0), maia: same, mixed: Object.fromEntries([1, 0.5, 0.3, 0.2].map((share) => [share, one((q) => (rng() < share ? engine(q) : q.real!.move), false)])), run4: one((q, k) => (k >= 2 && k < 6 ? engine(q) : q.real!.move), false) }) }));
    }
  }
}
