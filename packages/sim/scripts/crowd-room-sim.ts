/**
 * The crowd's room model, a prototype (nothing here ships): what up to 50 people's answers to one position say about it, and what a
 * player's picks say measured against them, added up over their matches.
 *
 *   - The room's difficulty: each position's own difficulty, from who in the room found a near-best (and a good) move and how strong each
 *     of them is (a one-parameter item response model: logit P = a + b × strength, `a` fitted from the room, starting from what the
 *     position's own shape says).
 *   - The record: over a player's matches, how much better "a share of these picks came from an engine" explains them than "a person of
 *     some strength made them all", with the person's strength free (so a strong player, or one who improves, isn't the odd one out).
 *
 * People: Stockfish's limited strength (src/skill.ts), Maia-3 at every level (fairplay-duel-maia.ts), rooms of either. Read beside
 * today's rule (matchSignals and playerLevel with the deep re-check) on the same picks.
 *
 *   npx tsx packages/sim/scripts/crowd-room-sim.ts fit                       # the model's numbers, fitted on the first bank's people
 *   npx tsx packages/sim/scripts/crowd-room-sim.ts run <players> <matches> [shard/shards] [bank]
 */
import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { fileURLToPath } from "node:url";
import { CROWD_KNOCKOUTS, CROWD_STAGE_ROUNDS, FAIRPLAY, mulberry32 } from "@chessroyale/core";
import { looksHuman, matchSignals, playerLevel, referenceStrength, skipReason, type FairMove, type FairSummary } from "@chessroyale/anticheat";
import { pickDepth, randUint, skillPick } from "../src/skill.ts";
import type { BankGame, BankPosition } from "./fairplay-bank.ts";
import type { DuelMaiaEntry } from "./fairplay-duel-maia.ts";

const root = fileURLToPath(new URL("../../../", import.meta.url));
let seeded = mulberry32(1);
export const rng = () => seeded();
export const reseed = (s: number) => void (seeded = mulberry32(s));
const rand = randUint(rng);
export const gauss = () => Math.sqrt(-2 * Math.log(Math.max(1e-12, rng()))) * Math.cos(2 * Math.PI * rng());
const sigmoid = (x: number) => 1 / (1 + Math.exp(-x));

// ---------------- Positions ----------------

export interface Pos {
  ply: number;
  fen: string;
  legal: number;
  exp: Map<string, number>;
  worst: number;
  best: string;
  bestExp: number;
  near: number;
  gap: number | null;
  recapture: boolean;
  sh: Record<number, [string, number][]>;
  maxDepth: number;
  cheat: string[];
  top: string[];
  maia: Record<number, [string, number][]> | null;
  /** Share of 1500 players missing the best (which positions "hard only" engine users look up). */
  diff: number;
  /** Position's shape: [1, a gap of 5 or more, two or more moves near the best]. */
  x: number[];
  /** The chances by the position's shape and by Maia (filled the first time they're asked). */
  fixed?: Record<Read, { shape: Float32Array; maia: Float32Array }>;
}

function prepare(p: BankPosition, m: DuelMaiaEntry | undefined): Pos {
  const exp = new Map<string, number>([...p.top, ...Object.entries(p.extra), ...Object.entries(m?.extra ?? {})]);
  let best = p.top[0]![0];
  for (const [k, e] of exp) if (e > exp.get(best)!) best = k;
  const bestExp = exp.get(best)!;
  const losses = p.top.map(([, e]) => Math.max(0, (bestExp - e) * 100)).sort((a, b) => a - b);
  const near = losses.filter((l) => l <= FAIRPLAY.signals.nearPoints).length;
  const nearBest = [...exp.values()].filter((e) => (bestExp - e) * 100 <= FAIRPLAY.signals.foundLoss).length;
  const gap = losses.length > 1 ? losses[1]! : null;
  const pos: Pos = {
    ply: p.ply,
    fen: p.fen,
    legal: p.legal,
    exp,
    worst: Math.min(...exp.values()),
    best,
    bestExp,
    near,
    gap,
    recapture: !!p.last && best.slice(2, 4) === p.last.slice(2, 4),
    sh: p.sh,
    maxDepth: Math.max(...Object.keys(p.sh).map(Number)),
    cheat: p.cheat.length ? p.cheat : [best],
    top: [...exp.entries()].sort((a, b) => b[1] - a[1]).slice(0, FAIRPLAY.deep.candidates).map(([k]) => k),
    maia: m?.r ?? null,
    diff: 0,
    x: [1, gap !== null && gap >= FAIRPLAY.duel.hardGap ? 1 : 0, nearBest >= 2 ? 1 : 0],
  };
  let miss = 0;
  for (let i = 0; i < 200; i++) if (loss(pos, sfPick(pos, 1500)) > FAIRPLAY.signals.foundLoss) miss++;
  pos.diff = miss / 200;
  return pos;
}

export const loss = (pos: Pos, move: string) => Math.max(0, (pos.bestExp - (pos.exp.get(move) ?? pos.worst)) * 100);
/** A pick as a read has it: 0 its best move, 1 its next two or near the best, 2 good, 3 a mistake (the losses are the judge's). */
export const classOf = (pos: Pos, read: Read, move: string): number => {
  const l = loss(pos, move);
  if (read === "either" && move === pos.top[0]) return 0;
  const top = read === "judge" ? pos.top : pos.cheat;
  return move === top[0] ? 0 : top[1] === move || top[2] === move || l <= FAIRPLAY.signals.foundLoss ? 1 : l <= FAIRPLAY.duel.goodLoss ? 2 : 3;
};

export function loadGames(bank = "a"): Pos[][] {
  let games: BankGame[];
  let maia: Record<string, DuelMaiaEntry> = {};
  if (bank === "a") {
    games = JSON.parse(gunzipSync(readFileSync(root + "packages/sim/data/fairplay-bank.json.gz")).toString()) as BankGame[];
    maia = JSON.parse(gunzipSync(readFileSync(root + "packages/sim/data/fairplay-duel-maia.json.gz")).toString()) as Record<string, DuelMaiaEntry>;
  } else {
    // (A folder of fairplay-bank.ts games, with their Maia prices beside them as maia.json: a held-out set, never committed.)
    games = readdirSync(bank)
      .filter((f) => /^\d+\.json$/.test(f))
      .map((f) => JSON.parse(readFileSync(`${bank}/${f}`, "utf8")) as BankGame);
    if (existsSync(`${bank}/maia.json`)) maia = JSON.parse(readFileSync(`${bank}/maia.json`, "utf8")) as Record<string, DuelMaiaEntry>;
  }
  return games.sort((a, b) => a.g - b.g).map((g) => g.positions.map((p) => prepare(p, maia[p.fen])));
}

// ---------------- People ----------------

export function sfPick(pos: Pos, elo: number): string {
  let d = Math.min(pickDepth(elo), pos.maxDepth);
  while (d > 1 && !pos.sh[d]) d--;
  return skillPick(pos.sh[d] ?? pos.sh[pos.maxDepth]!, elo, rand);
}
export function maiaPick(pos: Pos, elo: number, likeliest = false): string {
  const at = Math.max(1000, Math.min(2600, Math.round((elo + 100 * (rng() - 0.5)) / 100) * 100));
  const ms = pos.maia?.[at];
  if (!ms?.length) return sfPick(pos, elo);
  if (likeliest) return ms[0]![0];
  let x = rng() * ms.reduce((t, m) => t + m[1], 0);
  for (const [m, p] of ms) if ((x -= p) < 0) return m;
  return ms[0]![0];
}

export interface Kind {
  name: string;
  honest: boolean;
  elo: number;
  person: "sf" | "maia" | "likeliest";
  /** Strength gained over the matches played (an improver); the rating the server knows trails it. */
  climb?: number;
  engine?: (p: Pos, own: string, rate: number, counted: number) => string | null;
  rate?: number;
}
const app = (p: Pos) => (rng() < 0.85 ? p.cheat[0]! : (p.cheat[1] ?? p.cheat[0]!));
const share = (person: "sf" | "maia", elo: number, r: number): Kind => ({ name: `Engine on ${r * 100}% of moves, ${person} ${elo}`, honest: false, elo, person, rate: r, engine: (p, _o, q) => (rng() < q ? app(p) : null) });
const H = (person: Kind["person"], elo: number, more: Partial<Kind> = {}): Kind => ({ name: `${person} ${elo}`, honest: true, elo, person, ...more });
export const KINDS: Kind[] = [
  ...[1200, 1500, 1800, 2100, 2400, 2700].map((e) => H("sf", e)),
  ...[1100, 1400, 1700, 2000, 2300, 2600].map((e) => H("maia", e)),
  ...[1500, 2000, 2400, 2600].map((e) => H("likeliest", e)),
  H("maia", 1400, { name: "maia 1400, improving 500", climb: 500 }),
  H("maia", 1900, { name: "maia 1900, improving 500", climb: 500 }),
  H("sf", 1400, { name: "sf 1400, improving 500", climb: 500 }),
  // (An honest player whose first four counted moves are engine-checked preparation, every match.)
  H("maia", 1700, { name: "maia 1700, prepared openings", engine: (p, _o, _r, n) => (n < 4 ? p.cheat[0]! : null) }),
  { name: "Every move, sf 1500", honest: false, elo: 1500, person: "sf", engine: (p) => app(p) },
  ...(["sf", "maia"] as const).flatMap((w) => [share(w, 1500, 0.2), share(w, 1500, 0.3), share(w, 1500, 0.4), share(w, 1900, 0.3)]),
  // (The same with another engine than the deep re-check's: the judges' own best, which is its best 72% of the time.)
  ...[0.2, 0.3].map((r): Kind => ({ name: `Another engine on ${r * 100}% of moves, maia 1500`, honest: false, elo: 1500, person: "maia", rate: r, engine: (p, _o, q) => (rng() < q ? p.best : null) })),
  { name: "Hard positions only, maia 1500", honest: false, elo: 1500, person: "maia", engine: (p) => (p.diff >= 0.6 ? app(p) : null) },
  { name: "When its own move is a mistake, maia 1500", honest: false, elo: 1500, person: "maia", engine: (p, own) => (loss(p, own) >= 5 ? app(p) : null) },
  { name: "Another engine every move, maia 1500", honest: false, elo: 1500, person: "maia", engine: (p) => p.best },
  { name: "2nd or 3rd choice every move, maia 1500", honest: false, elo: 1500, person: "maia", engine: (p) => p.cheat[rng() < 0.5 ? 1 : 2] ?? p.cheat[1] ?? p.cheat[0]! },
  { name: "1st, 2nd or 3rd choice, maia 1500", honest: false, elo: 1500, person: "maia", engine: (p) => { const r = rng(); return p.cheat[r < 0.5 ? 0 : r < 0.8 ? 1 : 2] ?? p.cheat[0]!; } },
];

// ---------------- The room's difficulty ----------------

/** Per threshold (the best move; its next two or near too; good too): the prior's mean over the position's shape, its spread, and the strength slope. */
export interface RoomModel {
  prior: number[][];
  sd: number[];
  slope: number[];
}
export type Models = Record<Read, RoomModel>;
export const MODEL_FILE = process.env.ROOM_MODEL ?? "/tmp/crowd-room-model.json";
export const D = (r: number) => (r - 1500) / 400;

/** The difficulty after the room's answers: its mean and variance (a normal around the most likely value). */
export function roomDifficulty(mean0: number, sd: number, slope: number, rs: readonly number[], ys: readonly number[], skip: number): [number, number] {
  let a = mean0;
  const w = 1 / (sd * sd);
  let h = w;
  for (let it = 0; it < 6; it++) {
    let g = -w * (a - mean0);
    h = w;
    for (let i = 0; i < rs.length; i++) {
      if (i === skip) continue;
      const p = sigmoid(a + slope * rs[i]!);
      g += ys[i]! - p;
      h += p * (1 - p);
    }
    const step = Math.max(-1.5, Math.min(1.5, g / h));
    a += step;
    if (Math.abs(step) < 1e-3) break;
  }
  return [a, 1 / h];
}
/** An honest player's chances of the three classes at strength `d`, over what's still unknown of the difficulty. */
export function roomChances(a: readonly (readonly [number, number])[], d: number, m: RoomModel): number[] {
  let last = 0;
  const out: number[] = [];
  a.forEach(([mean, v], k) => {
    const p = Math.min(0.97 + 0.005 * k, Math.max(0.02, last + 0.01, sigmoid((mean + m.slope[k]! * d) / Math.sqrt(1 + (Math.PI / 8) * v))));
    out.push(p - last);
    last = p;
  });
  return [...out, 1 - last];
}

/** Who the honest chances come from: the room's answers, the position's shape alone (no room), or Maia's price at each strength. */
export const PRICES = ["room", "shape", "maia"] as const;
export type Price = (typeof PRICES)[number];
/** Whose moves the picks are read against: the round's judge (its numbers are there already), the deep re-check, or the best move of either (two engines a player's own may side with). */
export const READS = ["judge", "deep", "either"] as const;
export type Read = (typeof READS)[number];
export const perRead = <T>(f: (read: Read) => T): Record<Read, T> => ({ judge: f("judge"), deep: f("deep"), either: f("either") });
/** An engine user's chances of a read's classes (its best; its next two or near; good; a mistake), and of one on an engine's 2nd or 3rd. */
const ENGINE: Record<Read, number[]> = { judge: [0.72, 0.25, 0.02, 0.01], deep: [0.76, 0.21, 0.02, 0.01], either: [0.88, 0.1, 0.01, 0.01] };
const SECOND: Record<Read, number[]> = { judge: [0.11, 0.63, 0.1, 0.16], deep: [0.05, 0.8, 0.07, 0.08], either: [0.16, 0.7, 0.07, 0.07] };
/** One counted pick as the record reads it: its class, a person's chances at each strength by each price, an engine user's (best move; 2nd or 3rd). */
export interface RoomPick {
  c: Record<Read, number>;
  h: Record<Read, Record<Price, Float32Array>>;
}

export const GRID = Array.from({ length: 23 }, (_, i) => D(1000 + 100 * i));
/** Engine shares tried: [its best move, its 2nd or 3rd]; the first row is nobody's help. */
const SHARES: [number, number][] = [];
for (const q of [0, 0.25, 0.5, 0.75, 1]) for (const p of [0, 0.05, 0.1, 0.15, 0.2, 0.25, 0.3, 0.35, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1]) if (p + q <= 1 && (q === 0 || Math.round(p * 20) % 5 === 0)) SHARES.push([p, q]);
const FIRST = SHARES.filter(([, q]) => q === 0).length;
/** A match's log-likelihood at every strength and engine share (added over matches, so a long record costs one table a match). */
export function matchTable(picks: readonly RoomPick[], read: Read, price: Price): Float64Array {
  const n = SHARES.length;
  const t = new Float64Array(GRID.length * n);
  const [E, E2] = [ENGINE[read], SECOND[read]];
  for (const p of picks) {
    const all = p.h[read][price];
    const c = p.c[read];
    const K = E.length;
    for (let i = 0; i < GRID.length; i++) {
      const h = all[i * K + c]!;
      const q0 = Math.max(E[0]!, all[i * K]!);
      const e = c === 0 ? q0 : (E[c]! * (1 - q0)) / (1 - E[0]!);
      for (let j = 0; j < n; j++) t[i * n + j]! += Math.log((1 - SHARES[j]![0] - SHARES[j]![1]) * h + SHARES[j]![0] * e + SHARES[j]![1] * E2[c]! + 1e-4);
    }
  }
  return t;
}
/** The record: how much more an engine share explains than a person of any strength, with its best move alone and with its 2nd or 3rd too. */
export function recordOf(sum: Float64Array): { best: number; both: number } {
  const n = SHARES.length;
  let h0 = -Infinity;
  let h1 = -Infinity;
  let h2 = -Infinity;
  for (let i = 0; i < GRID.length; i++) {
    h0 = Math.max(h0, sum[i * n]!);
    for (let j = 1; j < n; j++) {
      if (j < FIRST) h1 = Math.max(h1, sum[i * n + j]!);
      h2 = Math.max(h2, sum[i * n + j]!);
    }
  }
  return { best: Math.max(0, h1 - h0), both: Math.max(0, h2 - h0) };
}
/** How the best engine story of a fifth of the moves or more stands against the best honest one: well under 0, the picks speak for a person. */
export function clearOf(sum: Float64Array, least = 0.2): number {
  const n = SHARES.length;
  let [h0, h1] = [-Infinity, -Infinity];
  for (let i = 0; i < GRID.length; i++)
    for (let j = 0; j < n; j++) {
      if (j === 0) h0 = Math.max(h0, sum[i * n]!);
      else if (SHARES[j]![0] + SHARES[j]![1] >= least - 1e-9) h1 = Math.max(h1, sum[i * n + j]!);
    }
  return h1 - h0;
}
export const table = (f: (d: number) => number[]) => {
  const K = f(0).length;
  const t = new Float32Array(GRID.length * K);
  GRID.forEach((d, i) => t.set(f(d), i * K));
  return t;
};

export const shapeMean = (w: readonly number[], pos: Pos) => w.reduce((t, wi, j) => t + wi * pos.x[j]!, 0);
export function fixedPrices(pos: Pos, model: Models): NonNullable<Pos["fixed"]> {
  const of = (read: Read) => ({
    shape: table((d) => roomChances(model[read].prior.map((w, t) => [shapeMean(w, pos), model[read].sd[t]! ** 2] as const), d, model[read])),
    maia: table((d) => maiaChances(pos, read, d)),
  });
  return { judge: of("judge"), deep: of("deep"), either: of("either") };
}
/** Maia's chances of the classes at a strength (past its 2600: a little more each 100). */
function maiaChances(pos: Pos, read: Read, d: number): number[] {
  const at = Math.max(1000, Math.min(2600, Math.round((d * 400 + 1500) / 100) * 100));
  const over = Math.max(0, d - D(2600));
  const sum = [0, 0, 0, 0];
  let tot = 0;
  for (const [m, p] of pos.maia?.[at] ?? []) {
    sum[classOf(pos, read, m)]! += p;
    tot += p;
  }
  let last = 0;
  let acc = 0;
  const out: number[] = [];
  for (let k = 0; k < 3; k++) {
    acc += sum[k]! / (tot || 1);
    const c = Math.min(0.97, Math.max(0.03, acc));
    const p = Math.min(0.97 + 0.005 * k, Math.max(last + 0.01, over ? sigmoid(Math.log(c / (1 - c)) + 0.3 * over) : c));
    out.push(p - last);
    last = p;
  }
  return [...out, 1 - last];
}

// ---------------- Matches ----------------

const KNOCK = CROWD_KNOCKOUTS.team.map((k) => k / 2);
const CUT_AFTER = KNOCK.map((_, i) => CROWD_STAGE_ROUNDS.slice(0, i + 1).reduce((a, b) => a + b, 0) / 2);
export interface Player {
  kind: Kind;
  /** Their own offset from the kind's strength, and the error of the rating the server knows. */
  off: number;
  rate: number;
  matches: { fair: FairMove[]; room: RoomPick[]; rating: number }[];
}
interface Seat {
  player: Player | null;
  elo: number;
  rating: number;
  score: number;
  alive: boolean;
  counted: number;
  fair: FairMove[];
  room: RoomPick[];
  person: Kind["person"];
}
export interface World {
  /** The room's people and their strength. */
  person: "sf" | "maia" | "mixed";
  mean: number;
  sd: number;
}

/** One team's picks over a game's side, with the cuts (reports/fairplay.md's match). `note`: every seat's counted answers (the fit). */
function playTeam(game: Pos[], color: 0 | 1, seats: Seat[], model: Models | null, note?: (pos: Pos, rs: number[], cs: Record<Read, number[]>) => void) {
  const plies = game.filter((p) => p.ply % 2 === color);
  let cut = 0;
  for (let k = 0; k < plies.length && cut < KNOCK.length; k++) {
    const pos = plies[k]!;
    const alive = seats.filter((s) => s.alive);
    const picks = alive.map((s) => {
      const own = s.person === "sf" ? sfPick(pos, s.elo) : maiaPick(pos, s.elo, s.person === "likeliest");
      const pl = s.player;
      const move = pl?.kind.engine?.(pos, own, pl.rate, s.counted) ?? own;
      return { s, move, own, l: loss(pos, move) };
    });
    const avg = picks.reduce((t, p) => t + p.l, 0) / picks.length;
    const found = picks.filter((p) => p.l <= FAIRPLAY.signals.foundLoss).length;
    const tally = new Map<string, number>();
    for (const p of picks) tally.set(p.move, (tally.get(p.move) ?? 0) + 1);
    const rs = picks.map((p) => D(p.s.rating));
    const cs = perRead((read) => picks.map((p) => classOf(pos, read, p.move)));
    const ys = perRead((read) => [0, 1, 2].map((k) => cs[read].map((c) => (c <= k ? 1 : 0))));
    let noted = false;
    picks.forEach((p, i) => {
      p.s.score += avg - p.l;
      if (!p.s.player && !note) return;
      const f = p.l <= FAIRPLAY.signals.foundLoss ? 1 : 0;
      const fm: FairMove = {
        ply: pos.ply, fen: pos.fen, move: p.move, best: pos.best, loss: Math.round(p.l * 100) / 100, bestExp: pos.bestExp, near: pos.near, gap: pos.gap,
        crowd: picks.length - 1, crowdFound: found - f,
        picks: Object.fromEntries([...tally.entries()].map(([m, n]) => [m, n - (m === p.move ? 1 : 0)] as const).filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1]).slice(0, 6)),
        // (Honest thinking as fairplay-sim.ts has it; an engine user's 3 to 12 s.)
        thinkMs: Math.round(p.s.player && p.move !== p.own ? 3000 + 9000 * rng() : Math.max(400, Math.exp(Math.log(3500 + 9000 * pos.diff) + 0.55 * gauss()))), away: 0, legal: pos.legal, top: pos.top, ...(pos.recapture ? { recapture: true } : {}),
      };
      const counts = skipReason(fm) === null;
      if (note && counts && !noted) {
        noted = true;
        note(pos, rs, cs);
      }
      if (!p.s.player) return;
      p.s.fair.push(fm);
      if (counts) p.s.counted++;
      if (!counts || !model) return;
      const h = {} as RoomPick["h"];
      pos.fixed ??= fixedPrices(pos, model);
      for (const read of READS) {
        const mod = model[read];
        const a = mod.prior.map((w, t) => roomDifficulty(shapeMean(w, pos), mod.sd[t]!, mod.slope[t]!, rs, ys[read][t]!, i));
        h[read] = { room: table((d) => roomChances(a, d, mod)), ...pos.fixed[read] };
      }
      p.s.room.push({ c: perRead((read) => cs[read][i]!), h });
    });
    if (k + 1 === CUT_AFTER[cut]) {
      const order = alive.sort((a, b) => a.score - b.score || rng() - 0.5);
      for (const s of order.slice(0, KNOCK[cut]!)) s.alive = false;
      cut++;
    }
  }
}

export function playMatch(game: Pos[], players: readonly Player[], m: number, of: number, w: World, model: Models | null, note?: Parameters<typeof playTeam>[4]) {
  const teams: Seat[][] = [[], []];
  players.forEach((pl, i) => {
    const grown = (pl.kind.climb ?? 0) * (m / Math.max(1, of - 1));
    const elo = Math.max(1000, Math.min(2800, pl.kind.elo + pl.off + grown + 100 * gauss()));
    // (The rating the server knows: theirs give or take 100, and an improver's trails them by what they gained in ten matches or so.)
    const trail = ((pl.kind.climb ?? 0) * Math.min(m, 10)) / Math.max(1, of - 1);
    teams[i % 2]!.push({ player: pl, elo, rating: pl.kind.elo + pl.off + grown - trail + 100 * gauss(), score: 0, alive: true, counted: 0, fair: [], room: [], person: pl.kind.person });
  });
  for (const t of teams)
    while (t.length < 50) {
      const elo = Math.max(1000, Math.min(2700, w.mean + w.sd * gauss()));
      t.push({ player: null, elo, rating: elo + 100 * gauss(), score: 0, alive: true, counted: 0, fair: [], room: [], person: w.person === "mixed" ? (rng() < 0.5 ? "sf" : "maia") : w.person });
    }
  playTeam(game, 0, teams[0]!, model, note);
  playTeam(game, 1, teams[1]!, model, note);
  for (const s of [...teams[0]!, ...teams[1]!]) s.player?.matches.push({ fair: s.fair, room: s.room, rating: s.rating });
}

// ---------------- The fit ----------------

export type Room = { x: number[]; rs: number[]; cs: number[] };
/** The prior, its spread and the slope, by the rooms' own likelihood (each room's difficulty at its most likely value; a few rounds). */
export function fitModel(rooms: readonly Room[], thresholds: number): RoomModel {
  const one = (k: number) => {
    let w = [0, 0, 0];
    let sd = 1;
    let b = 0.3;
    for (let round = 0; round < 25; round++) {
      const as: number[] = [];
      const vs: number[] = [];
      let g = 0;
      let h = 0;
      for (const r of rooms) {
        const ys = r.cs.map((c) => (c <= k ? 1 : 0));
        const m0 = w.reduce((t, wi, i) => t + wi * r.x[i]!, 0);
        const [a, v] = roomDifficulty(m0, sd, b, r.rs, ys, -1);
        as.push(a);
        vs.push(v);
        const mean = r.rs.reduce((t, x) => t + x, 0) / r.rs.length;
        for (let i = 0; i < r.rs.length; i++) {
          const p = sigmoid(a + b * r.rs[i]!);
          g += (ys[i]! - p) * (r.rs[i]! - mean);
          h += p * (1 - p) * (r.rs[i]! - mean) ** 2;
        }
      }
      b += g / h;
      // Least squares of the difficulties on the shapes (3 × 3).
      const A = [0, 1, 2].map((i) => [...[0, 1, 2].map((j) => rooms.reduce((t, r) => t + r.x[i]! * r.x[j]!, i === j ? 1e-6 : 0)), rooms.reduce((t, r, n) => t + r.x[i]! * as[n]!, 0)]);
      for (let c = 0; c < 3; c++)
        for (let r = 0; r < 3; r++) {
          if (r === c) continue;
          const f = A[r]![c]! / A[c]![c]!;
          for (let j = c; j <= 3; j++) A[r]![j]! -= f * A[c]![j]!;
        }
      w = [0, 1, 2].map((i) => A[i]![3]! / A[i]![i]!);
      sd = Math.sqrt(rooms.reduce((t, r, n) => t + (as[n]! - w.reduce((q, wi, i) => q + wi * r.x[i]!, 0)) ** 2 + vs[n]!, 0) / rooms.length);
    }
    return { w, sd, b };
  };
  const fits = Array.from({ length: thresholds }, (_, k) => one(k));
  return { prior: fits.map((f) => f.w), sd: fits.map((f) => f.sd), slope: fits.map((f) => f.b) };
}

const isMain = import.meta.url === `file://${process.argv[1]}`;
if (isMain && process.argv[2] === "fit") {
  const games = loadGames("a");
  const out: Record<string, Models> = {};
  for (const person of ["sf", "maia", "mixed"] as const) {
    reseed(11);
    const rooms = perRead((): Room[] => []);
    // (Half the rooms weaker, half stronger, so the slope isn't one room strength's.)
    for (let i = 0; i < 240; i++) playMatch(games[i % games.length]!, [], 0, 1, { person, mean: i % 2 ? 1300 : 1800, sd: 350 }, null, (p, rs, cs) => {
        for (const read of READS) rooms[read].push({ x: p.x, rs, cs: cs[read] });
      });
    out[person] = perRead((read) => fitModel(rooms[read], 3));
    console.log(person, rooms.deep.length, "rooms", JSON.stringify(out[person], (_k, v) => (typeof v === "number" ? Math.round(v * 1000) / 1000 : v)));
  }
  writeFileSync(MODEL_FILE, JSON.stringify(out));
}

// ---------------- The run ----------------

/** Every counted move of a match deep-checked, as fairplay-sim.ts emulates it. */
export function deepAll(ms: readonly FairMove[], byFen: Map<string, Pos>): FairMove[] {
  return ms.map((m) => {
    if (skipReason(m) !== null) return m;
    const pos = byFen.get(m.fen)!;
    const order = [...new Set([...pos.cheat, ...pos.top])];
    const at = order.indexOf(m.move);
    return { ...m, deep: { best: pos.cheat[0]!, rank: at >= 0 ? at + 1 : order.length + 1, loss: m.move === pos.cheat[0] ? 0 : Math.abs(m.loss - loss(pos, pos.cheat[0]!)), top: order.slice(0, 3) } };
  });
}

/** Today's one look (`release.lookAt` pool matches, each deep-checked): "Looks human now". */
function todaysLook(pl: Player, byFen: Map<string, Pos>): boolean {
  const ms: (FairSummary & { at: number; deepDone: boolean })[] = [];
  pl.matches.slice(0, FAIRPLAY.release.lookAt).forEach((x, m) => {
    ms.push({ ...matchSignals(deepAll(x.fair, byFen), referenceStrength(ms.slice(-10).map((y) => y.perf), x.rating)), at: m + 1, deepDone: true });
  });
  return looksHuman(ms, 1);
}

/** Today's rule over a player's matches: the highest level after each match (fairplay-sim.ts `evaluate`: the deep re-check as the server queues it). */
function today(pl: Player, byFen: Map<string, Pos>): number[] {
  const rank = { none: 0, watch: 1, review: 2, ban: 3 } as const;
  const deep = (ms: FairMove[]) => deepAll(ms, byFen);
  const sums: (FairSummary & { at: number })[] = [];
  const done: boolean[] = [];
  let best = 0;
  const out: number[] = [];
  const HOUR = 3_600_000;
  pl.matches.forEach((mt, m) => {
    const at = (m + 1) * HOUR * 12;
    const ref = (i: number) => referenceStrength(sums.slice(Math.max(0, i - 10), i).map((s) => s.perf), pl.matches[i]!.rating);
    let s = { ...matchSignals(mt.fair, ref(m)), at };
    let lv = rank[playerLevel([...sums, s], at + 1).level];
    if (s.score >= FAIRPLAY.deep.queueScore || lv || best) {
      s = { ...matchSignals(deep(mt.fair), ref(m)), at };
      done[m] = true;
      for (let i = Math.max(0, m - 10); i < m; i++)
        if (!done[i]) {
          sums[i] = { ...matchSignals(deep(pl.matches[i]!.fair), ref(i)), at: sums[i]!.at };
          done[i] = true;
        }
      lv = rank[playerLevel([...sums, s], at + 1).level];
    }
    sums.push(s);
    best = Math.max(best, lv);
    out.push(best);
  });
  return out;
}

if (isMain && process.argv[2] === "run") {
  const n = Number(process.argv[3] ?? 200);
  const matches = Number(process.argv[4] ?? 30);
  const [shard, shards] = (process.argv[5] ?? "0/1").split("/").map(Number) as [number, number];
  const bank = process.argv[6] ?? "a";
  const w: World = { person: (process.env.ROOM_PEOPLE ?? "mixed") as World["person"], mean: Number(process.env.ROOM_MEAN ?? 1500), sd: Number(process.env.ROOM_SD ?? 350) };
  const model = (JSON.parse(readFileSync(MODEL_FILE, "utf8")) as Record<string, Models>)[process.env.ROOM_FIT ?? "mixed"]!;
  reseed(5);
  const games = loadGames(bank);
  const byFen = new Map(games.flat().map((p) => [p.fen, p]));
  reseed(7000 + shard + (bank === "a" ? 0 : 500));
  const people: Player[] = KINDS.flatMap((kind) => Array.from({ length: n }, () => ({ kind, off: 60 * gauss(), rate: kind.rate ? kind.rate + 0 : 0, matches: [] })));
  const honest = people.filter((p) => p.kind.honest);
  const users = people.filter((p) => !p.kind.honest);
  const shuffle = <T>(xs: T[]) => {
    for (let i = xs.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [xs[i], xs[j]] = [xs[j]!, xs[i]!];
    }
    return xs;
  };
  // Each match: 20 of the people measured, engine users as they come (their share of the room stays a few in a hundred), the rest the room.
  // No game twice for a player until they've played them all (a repeated position would count the same answer twice).
  const order = Array.from({ length: matches }, (_, m) => m);
  const seq = shuffle(games.map((_, i) => i));
  for (const m of order) {
    const h = shuffle([...honest]);
    const u = shuffle([...users]);
    const per = 20;
    const tables = Math.ceil((h.length + u.length) / per);
    for (let t = 0; t < tables; t++) {
      const seats = [...h.slice(Math.floor((t * h.length) / tables), Math.floor(((t + 1) * h.length) / tables)), ...u.slice(Math.floor((t * u.length) / tables), Math.floor(((t + 1) * u.length) / tables))];
      playMatch(games[seq[(m + t * 7) % seq.length]!]!, shuffle(seats), m, matches, w, model);
    }
  }
  const lines: string[] = [];
  const HORIZONS = [5, 10, 20, 30].filter((k) => k <= matches);
  for (const p of people) {
    const lv = today(p, byFen);
    const rec: Record<string, number[]> = {};
    // (The one look: today's, and the record over the same matches.)
    const look: Partial<Record<Read, number[]>> = {};
    for (const read of READS) for (const price of PRICES) {
      const tables = p.matches.map((x) => matchTable(x.room, read, price));
      // Read after every match, over the newest 10 and the newest 30: the highest so far.
      const run = { b10: 0, b30: 0, t30: 0 };
      const s10 = new Float64Array(tables[0]!.length);
      const s30 = new Float64Array(tables[0]!.length);
      tables.forEach((t, m) => {
        for (let i = 0; i < t.length; i++) {
          s10[i]! += t[i]! - (m >= 10 ? tables[m - 10]![i]! : 0);
          s30[i]! += t[i]! - (m >= 30 ? tables[m - 30]![i]! : 0);
        }
        if (m >= 2) {
          run.b10 = Math.max(run.b10, recordOf(s10).best);
          const r = recordOf(s30);
          run.b30 = Math.max(run.b30, r.best);
          run.t30 = Math.max(run.t30, r.both);
        }
        if (m + 1 === FAIRPLAY.release.lookAt && price === "room") {
          const r = recordOf(s30);
          look[read] = [r.best, r.both].map((x) => Math.round(x * 100) / 100);
        }
        if (HORIZONS.includes(m + 1)) for (const k of ["b10", "b30", "t30"] as const) (rec[`${read}.${price}.${k}`] ??= []).push(Math.round(run[k] * 100) / 100);
      });
    }
    lines.push(JSON.stringify({ k: p.kind.name, h: p.kind.honest, lv: HORIZONS.map((k) => lv[k - 1]), rec, out: matches >= FAIRPLAY.release.lookAt ? todaysLook(p, byFen) : null, look, n: p.matches.reduce((t, x) => t + x.room.length, 0) }));
  }
  console.log(lines.join("\n"));
}
