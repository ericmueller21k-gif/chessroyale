/**
 * Ranked 1 v 1's fair-play simulation (Eric, Dec 1: "1v1 is exactly where we need the biggest scrutiny"; FAIRPLAY.duel; core
 * duel-fairplay.ts): honest players and engine users play ranked careers, every game checked and scored by the server's own code, their
 * level read after each game. Writes reports/fairplay-duel.md: false flags per 1,000 honest players and how many games until an engine
 * user is flagged, per type; and the honest chances the evidence model uses, fitted here.
 *
 * No engine runs: positions come from the fair-play bank (fairplay-bank.ts: 30 games, every move judged by the browser engine's search,
 * the judge the devices run), honest picks from Stockfish's own limited strength (src/skill.ts) and Maia's people (fairplay-maia.ts),
 * an engine user's from the bank's strong engine (the full network at 1M nodes: another engine than the judge, as a real cheater's is).
 * A game is one side of a random bank game, every one of its moves (the bank stops at ply 48: about 20 moves a side, fewer than a real
 * game's, so evidence comes slower here than it will). Results: drawn from Elo's expected score between the player's strength that game
 * and the opponent's; the hidden rating moves by Glicko-1 as ranked's does (core's glickoUpdate); opponents are honest and paired near
 * the player's rating.
 *
 *   npx tsx packages/sim/scripts/fairplay-duel-sim.ts [players=1000] [games=30]
 *
 * DUEL_SETS='name:levels.review=12,score.accFrom=600;…' adds threshold sets to compare (DUEL_GRID=1 prints one line a set);
 * DUEL_FIT=1 prints the fitted models only.
 */
import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { fileURLToPath } from "node:url";
import { FAIRPLAY, RANKED_1V1, duelGameSignals, duelLevel, duelOutcome, duelSkip, duelStrengths, glickoUpdate, mulberry32, type DuelGameInput, type DuelLevel, type DuelMove, type DuelSettings } from "@chessroyale/core";
import { pickDepth, randUint, skillPick } from "../src/skill.ts";
import type { BankGame, BankPosition } from "./fairplay-bank.ts";
import { MAIA_FILE, type MaiaEntry } from "./fairplay-maia.ts";

const root = fileURLToPath(new URL("../../../", import.meta.url));
const PLAYERS = Number(process.argv[2] ?? 1000);
const GAMES = Number(process.argv[3] ?? 30);
const LONG = !!process.env.DUEL_LONG;
const rng = mulberry32(1201);
const rand = randUint(rng);
const gauss = () => Math.sqrt(-2 * Math.log(Math.max(1e-12, rng()))) * Math.cos(2 * Math.PI * rng());

// ---------------- The bank (as fairplay-sim.ts reads it) ----------------

interface Pos {
  ply: number;
  fen: string;
  legal: number;
  exp: Map<string, number>;
  best: string;
  bestExp: number;
  gap: number | null;
  near: number;
  recapture: boolean;
  sh: Record<number, [string, number][]>;
  maxDepth: number;
  cheat: string[];
  /** The judge's top moves (what a device's search scores), best first. */
  top: string[];
  diff: number;
  maia?: Record<number, [string, number][]>;
}

function loadBank(): BankGame[] {
  const packed = root + "packages/sim/data/fairplay-bank.json.gz";
  if (existsSync(packed)) return JSON.parse(gunzipSync(readFileSync(packed)).toString()) as BankGame[];
  const dir = root + "packages/sim/data/fairplay-bank/";
  return readdirSync(dir)
    .filter((f) => f.endsWith(".json"))
    .map((f) => JSON.parse(readFileSync(dir + f, "utf8")) as BankGame);
}

function prepare(p: BankPosition): Pos {
  const exp = new Map<string, number>([...p.top, ...Object.entries(p.extra)]);
  const top = p.top.map(([m]) => m);
  let best = top[0]!;
  for (const m of top) if (exp.get(m)! > exp.get(best)!) best = m;
  const bestExp = exp.get(best)!;
  const losses = top.map((m) => Math.max(0, (bestExp - exp.get(m)!) * 100)).sort((a, b) => a - b);
  const pos: Pos = {
    ply: p.ply,
    fen: p.fen,
    legal: p.legal,
    exp,
    best,
    bestExp,
    gap: losses.length > 1 ? losses[1]! : null,
    near: losses.filter((l) => l <= FAIRPLAY.deep.nearBestLoss).length,
    recapture: !!p.last && best.slice(2, 4) === p.last.slice(2, 4),
    sh: p.sh,
    maxDepth: Math.max(...Object.keys(p.sh).map(Number)),
    cheat: p.cheat.length ? p.cheat : [best],
    top,
    diff: 0,
  };
  let miss = 0;
  for (let i = 0; i < 100; i++) if (loss(pos, honestPick(pos, 1500)) > FAIRPLAY.signals.foundLoss) miss++;
  pos.diff = miss / 100;
  return pos;
}

function loss(pos: Pos, move: string): number {
  const e = pos.exp.get(move);
  if (e === undefined) return Math.max(0, (pos.bestExp - Math.min(...pos.exp.values())) * 100);
  return Math.max(0, (pos.bestExp - e) * 100);
}

function honestPick(pos: Pos, elo: number): string {
  let d = Math.min(pickDepth(elo), pos.maxDepth);
  while (d > 1 && !pos.sh[d]) d--;
  return skillPick(pos.sh[d] ?? pos.sh[pos.maxDepth]!, elo, rand);
}

/** A move as the devices' check records it: the judge's best, the pick's loss and place among the moves scored (its top 8 and the pick). */
function checked(pos: Pos, move: string, thinkMs: number): DuelMove {
  const l = loss(pos, move);
  const scored = new Set([...pos.top, move]);
  const mine = pos.exp.get(move) ?? -1;
  const rank = 1 + [...scored].filter((m) => (pos.exp.get(m) ?? -1) > mine + 1e-9).length;
  return { ply: pos.ply, move, best: pos.best, loss: Math.round(l * 100) / 100, rank, bestExp: pos.bestExp, gap: pos.gap, near: pos.near, legal: pos.legal, ...(pos.recapture ? { recapture: true } : {}), thinkMs };
}

// ---------------- Players ----------------

/** The engine user's engine: the bank's strong engine, its top move 85% of the time, else its second (another engine, depth or version). */
const engineMove = (p: Pos) => (rng() < 0.85 ? p.cheat[0]! : (p.cheat[1] ?? p.cheat[0]!));
const ENGINE = 2900;

interface Kind {
  name: string;
  /** True strength (UCI_Elo), or a cheater's own for the moves it plays itself. */
  elo: number;
  /** Starting hidden rating and deviation: a new account (1500, 350) or an established one (its strength, 60). */
  start?: "new" | "settled";
  pick?: (pos: Pos) => string;
  cheat?: (pos: Pos, own: string, rate: number, engineGame: boolean) => string | null;
  rate?: () => number;
  /** The strength its results come from in a game (engine users: an assumption, stated in the report). */
  plays?: (rate: number, engineGame: boolean) => number;
  /** Uses the engine only in some games (this share of them), or from game `from` on (honest before: an account that starts cheating). */
  gameShare?: number;
  from?: number;
  honest?: boolean;
}

const maiaPick = (rating: number, drawn: boolean) => (p: Pos): string => {
  const ms = p.maia?.[rating];
  if (!ms?.length) return honestPick(p, rating);
  if (!drawn) return ms[0]![0];
  const kept: [string, number][] = [];
  let total = 0;
  for (const m of ms) {
    if (kept.length && total + m[1] > 0.95) break;
    kept.push(m);
    total += m[1];
  }
  let x = rng() * total;
  for (const [m, w] of kept) if ((x -= w) < 0) return m;
  return kept[kept.length - 1]![0];
};

const HONEST: Kind[] = [
  ...[1200, 1500, 1800, 2100, 2400, 2700].map((elo): Kind => ({ name: `Honest ${elo}, new account`, elo, start: "new", honest: true })),
  ...[1500, 2100, 2700].map((elo): Kind => ({ name: `Honest ${elo}, settled`, elo, start: "settled", honest: true })),
];
const MAIA: Kind[] = [2200, 2400, 2500, 2600].flatMap((elo): Kind[] => [
  { name: `Maia ${elo} (likeliest move), new account`, elo, start: "new", pick: maiaPick(elo, false), honest: true },
  { name: `Maia ${elo} (drawn), new account`, elo, start: "new", pick: maiaPick(elo, true), honest: true },
]);
const lerp = (base: number, share: number) => base + share * (ENGINE - base);
const CHEATERS: Kind[] = [
  ...[1200, 1500, 1800].map((elo): Kind => ({ name: `Engine every move (a ${elo} player)`, elo, start: "new", cheat: (p) => engineMove(p), plays: () => ENGINE })),
  { name: "Engine every move, settled account (a 1500 player)", elo: 1500, start: "settled", cheat: (p) => engineMove(p), plays: () => ENGINE },
  { name: "Another engine's top move every move (Eddie-like)", elo: 1500, start: "new", cheat: (p) => p.best, plays: () => ENGINE },
  { name: "Engine on 20-40% of moves (a 1500 player)", elo: 1500, start: "new", rate: () => 0.2 + 0.2 * rng(), cheat: (p, _o, r) => (rng() < r ? engineMove(p) : null), plays: (r) => lerp(1500, r) },
  { name: "Engine on 20-40% of moves (a 1900 player)", elo: 1900, start: "settled", rate: () => 0.2 + 0.2 * rng(), cheat: (p, _o, r) => (rng() < r ? engineMove(p) : null), plays: (r) => lerp(1900, r) },
  { name: "Engine on 50-70% of moves (a 1500 player)", elo: 1500, start: "new", rate: () => 0.5 + 0.2 * rng(), cheat: (p, _o, r) => (rng() < r ? engineMove(p) : null), plays: (r) => lerp(1500, r) },
  { name: "Engine only in bad positions: its own move a mistake (a 1500 player)", elo: 1500, start: "new", cheat: (p, own) => (loss(p, own) >= 5 ? engineMove(p) : null), plays: () => lerp(1500, 0.6) },
  { name: "Engine in hard positions only (a 1500 player)", elo: 1500, start: "new", cheat: (p) => (p.diff >= 0.6 ? engineMove(p) : null), plays: () => lerp(1500, 0.3) },
  { name: "Engine only in a few games (1 in 3, every move; a 1500 player)", elo: 1500, start: "new", gameShare: 1 / 3, cheat: (p, _o, _r, on) => (on ? engineMove(p) : null), plays: (_r, on) => (on ? ENGINE : 1500) },
  { name: "Honest for 10 games, then the engine every move (a 1500 player)", elo: 1500, start: "new", from: 10, cheat: (p, _o, _r, on) => (on ? engineMove(p) : null), plays: (_r, on) => (on ? ENGINE : 1500) },
  { name: "The engine's 2nd or 3rd choice every move (a 1500 player)", elo: 1500, start: "new", cheat: (p) => p.cheat[rng() < 0.5 ? 1 : 2] ?? p.cheat[1] ?? p.cheat[0]!, plays: () => 2300 },
];

// ---------------- Careers ----------------

interface Subject {
  kind: Kind;
  rate: number;
  games: DuelGameInput[];
  /** Their level after each game, the highest so far (index: games played − 1). */
  levels: DuelLevel[];
  ratings: number[];
}

const HOUR = 3_600_000;
const elo = (a: number, b: number) => 1 / (1 + 10 ** ((b - a) / 400));
const games = loadBank()
  .sort((a, b) => a.g - b.g)
  .map((g) => g.positions.map(prepare));
const positions = games.flat();
const maiaData: Record<string, MaiaEntry> | null = existsSync(MAIA_FILE) ? (JSON.parse(gunzipSync(readFileSync(MAIA_FILE)).toString()) as Record<string, MaiaEntry>) : null;
if (maiaData)
  for (const p of positions) {
    const e = maiaData[p.fen];
    if (!e) continue;
    p.maia = e.r;
    for (const [m, x] of Object.entries(e.extra)) if (!p.exp.has(m)) p.exp.set(m, x);
  }
console.log(`bank: ${games.length} games, ${positions.length} positions${maiaData ? ", Maia's picks loaded" : " (no Maia file)"}`);

/** One player's career: GAMES ranked games, each one side of a random bank game, rated by Glicko-1 as ranked does. */
function career(kind: Kind, long = LONG): Omit<Subject, "levels"> {
  const rate = kind.rate?.() ?? 0;
  let me = kind.start === "settled" ? { rating: kind.elo, rd: RANKED_1V1.rating.minRd } : { rating: RANKED_1V1.rating.start, rd: RANKED_1V1.rating.startRd };
  const out: DuelGameInput[] = [];
  const ratings: number[] = [];
  for (let n = 0; n < GAMES; n++) {
    const color = rng() < 0.5 ? 0 : 1;
    // (LONG: a longer game, one side of a bank game and then the moves after the book of another's, about as many counted moves as a
    // real blitz game's.)
    const first = games[Math.floor(rng() * games.length)]!;
    const game = long ? [...first, ...games[Math.floor(rng() * games.length)]!.filter((p) => p.ply >= FAIRPLAY.signals.bookPlies)] : first;
    const engineGame = (!kind.gameShare || rng() < kind.gameShare) && n >= (kind.from ?? 0);
    const moves: DuelMove[] = [];
    // An honest player's form varies from game to game (a good day): conservative for false flags.
    const form = kind.honest ? Math.max(900, Math.min(2850, kind.elo + 100 * gauss())) : kind.elo;
    for (const pos of game.filter((p) => p.ply % 2 === color)) {
      const own = kind.pick ? kind.pick(pos) : honestPick(pos, form);
      const engine = kind.cheat ? kind.cheat(pos, own, rate, engineGame) : null;
      moves.push(checked(pos, engine ?? own, 0));
    }
    // The opponent: honest, paired near the player's rating (ranked's range starts at ±100), their rating their strength.
    const opp = Math.max(800, me.rating + (rng() * 2 - 1) * 150);
    const strength = kind.plays ? kind.plays(rate, engineGame) : form;
    const e = elo(strength, opp);
    const draw = 0.1 * (1 - Math.abs(2 * e - 1));
    const r = rng();
    const score = r < e - draw / 2 ? 1 : r < e + draw / 2 ? 0.5 : 0;
    out.push({ at: n * HOUR, moves, source: "devices", score, rating: me.rating, opp });
    me = glickoUpdate(me, { rating: opp, rd: 80 }, score);
    ratings.push(me.rating);
  }
  return { kind, rate, games: out, ratings };
}

const rankOf: Record<DuelLevel, number> = { none: 0, watch: 1, review: 2 };

/** Each subject's level after each game with a settings set (the highest reached so far). */
function levels(sub: Omit<Subject, "levels">, d: DuelSettings): DuelLevel[] {
  const out: DuelLevel[] = [];
  let top: DuelLevel = "none";
  for (let n = 0; n < sub.games.length; n++) {
    const v = duelLevel(sub.games.slice(0, n + 1), sub.ratings[n]!, n * HOUR + 1, d);
    if (rankOf[v.level] > rankOf[top]) top = v.level;
    out.push(top);
  }
  return out;
}

const byKindRaw = <T extends { kind: Kind }>(subs: T[]) => {
  const m = new Map<string, T[]>();
  for (const s of subs) m.set(s.kind.name, [...(m.get(s.kind.name) ?? []), s]);
  return m;
};
const t0 = Date.now();
const people = (kinds: Kind[], n: number, long = LONG) => kinds.flatMap((k) => Array.from({ length: n }, () => career(k, long)));
const honest = people(HONEST, PLAYERS);
const maia = maiaData ? people(MAIA, PLAYERS) : [];
const cheaters = people(CHEATERS, Math.round(PLAYERS / 2));
console.log(`careers played in ${Math.round((Date.now() - t0) / 1000)} s`);

// ---------------- The honest chances, fitted ----------------

function irls(data: { x: number[]; y: number }[]): number[] {
  const k = data[0]!.x.length;
  let w = new Array<number>(k).fill(0);
  for (let it = 0; it < 30; it++) {
    const g = new Array<number>(k).fill(0);
    const h = Array.from({ length: k }, () => new Array<number>(k).fill(0));
    for (const d of data) {
      const p = 1 / (1 + Math.exp(-d.x.reduce((t, xi, i) => t + xi * w[i]!, 0)));
      for (let i = 0; i < k; i++) {
        g[i]! += (d.y - p) * d.x[i]!;
        for (let j = 0; j < k; j++) h[i]![j]! += p * (1 - p) * d.x[i]! * d.x[j]!;
      }
    }
    const a = h.map((row, i) => [...row, g[i]!]);
    for (let c = 0; c < k; c++) {
      let piv = c;
      for (let r = c + 1; r < k; r++) if (Math.abs(a[r]![c]!) > Math.abs(a[piv]![c]!)) piv = r;
      [a[c], a[piv]] = [a[piv]!, a[c]!];
      for (let r = 0; r < k; r++) {
        if (r === c) continue;
        const f = a[r]![c]! / a[c]![c]!;
        for (let j = c; j <= k; j++) a[r]![j]! -= f * a[c]![j]!;
      }
    }
    w = w.map((wi, i) => wi + a[i]![k]! / a[i]![i]!);
  }
  return w.map((x) => Math.round(x * 100) / 100);
}

/** Honest counted moves with the strength each game's evidence measures against (duelGameSignals), for the fit and the table. */
function honestMoves(subs: Omit<Subject, "levels">[]) {
  const out: { s: number; hard: number; many: number; o: 0 | 1 | 2 }[] = [];
  // (Each game's strength as duelLevel reads it: from the other games of its block of `windowGames`.)
  for (const sub of subs)
    for (let b = 0; b < sub.games.length; b += FAIRPLAY.duel.windowGames) {
      const block = sub.games.slice(b, b + FAIRPLAY.duel.windowGames);
      const st = duelStrengths(block);
      block.forEach((g, i) => {
        for (const m of g.moves) if (duelSkip(m) === null) out.push({ s: st[i]!, hard: m.gap !== null && m.gap >= FAIRPLAY.duel.hardGap ? 1 : 0, many: m.near >= 2 ? 1 : 0, o: duelOutcome(m) });
      });
    }
  return out;
}
const fitData = honestMoves([...honest, ...maia.filter((s) => s.kind.name.includes("drawn"))]);
const xs = (d: (typeof fitData)[number]) => [1, (d.s - 1500) / 400, d.hard, d.many];
const fitBest = irls(fitData.map((d) => ({ x: xs(d), y: d.o === 0 ? 1 : 0 })));
const fitGood = irls(fitData.map((d) => ({ x: xs(d), y: d.o <= 1 ? 1 : 0 })));
// The engine user's profile against the judge (every move, its own engine): near its best / good / a mistake, overall and fitted by position.
const cheatOutcomes = [0, 0, 0];
const cheatData: { x: number[]; o: number }[] = [];
for (const sub of cheaters.filter((s) => s.kind.name.startsWith("Engine every move")))
  for (const g of sub.games)
    for (const m of g.moves)
      if (duelSkip(m) === null) {
        const o = duelOutcome(m);
        cheatOutcomes[o]!++;
        cheatData.push({ x: [1, m.gap !== null && m.gap >= FAIRPLAY.duel.hardGap ? 1 : 0, m.near >= 2 ? 1 : 0], o });
      }
const cheatBest = irls(cheatData.map((d) => ({ x: d.x, y: d.o === 0 ? 1 : 0 })));
const cheatGood = irls(cheatData.map((d) => ({ x: d.x, y: d.o <= 1 ? 1 : 0 })));
const cheatTotal = cheatOutcomes.reduce((a, b) => a + b, 0);
const cheatProfile = cheatOutcomes.map((n) => Math.round((1000 * n) / cheatTotal) / 1000);
// How a game's strength follows true strength for honest players (the `expect` line).
const perfFit = (() => {
  const pts = honest.flatMap((s) => s.games.map((g) => ({ x: s.kind.elo, y: duelGameSignals(g, 1500).perf })).filter((p): p is { x: number; y: number } => p.y !== null));
  const mx = pts.reduce((t, p) => t + p.x, 0) / pts.length;
  const my = pts.reduce((t, p) => t + p.y, 0) / pts.length;
  const b = pts.reduce((t, p) => t + (p.x - mx) * (p.y - my), 0) / pts.reduce((t, p) => t + (p.x - mx) ** 2, 0);
  return { at1500: Math.round(my + b * (1500 - mx)), per100: Math.round(b * 100) };
})();
console.log(`fitted honest: { best: ${JSON.stringify(fitBest)}, good: ${JSON.stringify(fitGood)} }; cheat: { best: ${JSON.stringify(cheatBest)}, good: ${JSON.stringify(cheatGood)} }; engine profile ${JSON.stringify(cheatProfile)}; expect ${JSON.stringify(perfFit)}`);
if (process.env.DUEL_FIT) process.exit(0);


if (process.env.DUEL_LOSS) {
  for (const [name, subs] of [...byKindRaw([...honest, ...maia]), ...byKindRaw(cheaters)]) {
    const ls = subs.flatMap((s) => s.games.flatMap((g) => g.moves.filter((m) => duelSkip(m) === null).map((m) => m.loss)));
    const b = [1, 3, 5, 10, 15, 25, 1000];
    let prev = -1;
    console.log(name.slice(0, 44).padEnd(44), b.map((x) => { const n = ls.filter((l) => l > prev && l <= x).length; prev = x; return `<=${x}: ${(100 * n / ls.length).toFixed(1)}%`; }).join("  "));
  }
  process.exit(0);
}
if (process.env.DUEL_DIAG) {
  const q = (xs: number[], f: number) => (xs.length ? xs.sort((a, b) => a - b)[Math.min(xs.length - 1, Math.floor(f * xs.length))]! : NaN);
  for (const sub of [...byKindRaw([...honest, ...maia]), ...byKindRaw(cheaters)]) {
    const [name, subs] = sub;
    const per = subs.flatMap((s) => {
      const st = duelStrengths(s.games.slice(0, 10));
      return s.games.slice(0, 10).map((g, i) => duelGameSignals(g, st[i]!));
    });
    const ev = per.map((x) => x.evidence);
    const cnt = per.map((x) => x.counted);
    const near = per.reduce((t, x) => t + x.best, 0) / per.reduce((t, x) => t + x.counted, 0);
    const mis = per.reduce((t, x) => t + x.mistakes, 0) / per.reduce((t, x) => t + x.counted, 0);
    const v10 = subs.map((s) => duelLevel(s.games.slice(0, 10), s.ratings[9]!, 9 * HOUR + 1));
    const e10 = v10.map((v) => v.signals.evidence);
    const parts = (k: keyof (typeof v10)[number]["parts"]) => q(v10.map((v) => v.parts[k]), 0.5).toFixed(1) + "/" + q(v10.map((v) => v.parts[k]), 0.9).toFixed(1);
    console.log(`${name.slice(0, 44).padEnd(44)} counted ${q(cnt, 0.5)} near ${(100 * near).toFixed(0)}% mis ${(100 * mis).toFixed(0)}% | game ev med ${q(ev, 0.5).toFixed(1)} p90 ${q(ev, 0.9).toFixed(1)} | 10-game ev med ${q(e10, 0.5).toFixed(1)} p90 ${q(e10, 0.9).toFixed(1)} p99 ${q(e10, 0.99).toFixed(1)} | acc ${parts("accuracy")} res ${parts("results")} rise ${parts("rise")} perf ${q(v10.map((v) => v.signals.perf ?? 0), 0.5)}`);
  }
  process.exit(0);
}

// ---------------- Threshold sets ----------------

function withSet(spec: string): DuelSettings {
  const d = JSON.parse(JSON.stringify(FAIRPLAY.duel)) as Record<string, unknown>;
  for (const kv of spec.split(",").filter(Boolean)) {
    const [path, value] = kv.split("=");
    const keys = path!.split(".");
    let o = d as Record<string, unknown>;
    for (const k of keys.slice(0, -1)) o = o[k] as Record<string, unknown>;
    o[keys.at(-1)!] = value!.startsWith("[") ? JSON.parse(value!) : Number(value);
  }
  return d as unknown as DuelSettings;
}
const SETS: { name: string; d: DuelSettings }[] = [{ name: "settings.ts", d: FAIRPLAY.duel }];
for (const s of (process.env.DUEL_SETS ?? "").split(";").filter(Boolean)) {
  const [name, spec] = s.split(":");
  SETS.push({ name: name!, d: withSet(spec ?? "") });
}

type Scored = Subject;
const score = (subs: Omit<Subject, "levels">[], d: DuelSettings): Scored[] => subs.map((s) => ({ ...s, levels: levels(s, d) }));
const reached = (subs: Scored[], level: DuelLevel, k: number) => subs.filter((s) => rankOf[s.levels[Math.min(k, s.levels.length) - 1]!] >= rankOf[level]).length / subs.length;
const per1000 = (x: number) => (x === 0 ? "0" : (1000 * x).toFixed(1));
const pct = (x: number) => `${(100 * x).toFixed(x < 0.1 && x > 0 ? 1 : 0)}%`;
/** The median game a group reaches `level` by (those that do), and how many do. */
function gamesTo(subs: Scored[], level: DuelLevel): string {
  const at = subs.map((s) => s.levels.findIndex((l) => rankOf[l] >= rankOf[level])).filter((i) => i >= 0).map((i) => i + 1).sort((a, b) => a - b);
  return at.length ? `${at[Math.floor(at.length / 2)]}` : "–";
}
const byKind = (subs: Scored[]) => {
  const m = new Map<string, Scored[]>();
  for (const s of subs) m.set(s.kind.name, [...(m.get(s.kind.name) ?? []), s]);
  return m;
};
const honestAll = (d: DuelSettings, long = false) => score(long ? [...honestLong, ...maiaLong] : [...honest, ...maia], d);

if (process.env.DUEL_GRID) {
  for (const set of SETS) {
    const h = honestAll(set.d);
    const c = byKind(score(cheaters, set.d));
    const full = c.get("Engine every move (a 1500 player)")!;
    const worst = Math.max(...[...byKind(h).values()].map((g) => reached(g, "review", GAMES)));
    console.log(
      `${set.name}: honest review /1000 by ${GAMES}: all ${per1000(reached(h, "review", GAMES))}, worst kind ${per1000(worst)}; watch ${per1000(reached(h, "watch", GAMES))} | engine every move review by 5 / 10: ${pct(reached(full, "review", 5))} / ${pct(reached(full, "review", 10))} (median ${gamesTo(full, "review")}) | ` +
        [...c.entries()].map(([n, g]) => `${n.slice(0, 28)} ${pct(reached(g, "review", GAMES))}`).join(" | "),
    );
  }
  process.exit(0);
}

// ---------------- The report ----------------

const lines: string[] = [];
const out = (s = "") => lines.push(s);
const set = SETS[0]!;
const h = byKind(honestAll(set.d));
const c = byKind(score(cheaters, set.d));
// (The same people and engine users in longer games: one side of a bank game, then the moves after the book of another's.)
const honestLong = people(HONEST, PLAYERS, true);
const maiaLong = maiaData ? people(MAIA, PLAYERS, true) : [];
const cheatersLong = people(CHEATERS, Math.round(PLAYERS / 2), true);
out("# Fair play in ranked 1 v 1: simulated engine users and honest players");
out();
out(`Generated by \`packages/sim/scripts/fairplay-duel-sim.ts\` (${PLAYERS.toLocaleString("en-US")} honest players of each kind, ${Math.round(PLAYERS / 2).toLocaleString("en-US")} engine users of each type, ${GAMES} ranked games each). Every game is checked and scored by the server's own code (core \`duel-fairplay.ts\`, \`FAIRPLAY.duel\` in settings.ts). The decision: \`docs/decisions/2026-12-01-duel-detection.md\`.`);
out();
out("## How it's simulated");
out();
out(`- **Positions:** the fair-play bank (\`fairplay-bank.ts\`, ${positions.length.toLocaleString("en-US")} positions in ${games.length} games), each judged by the browser engine's search at the game's budget (250k nodes, top 8 and any other move picked): exactly what both players' devices run on a finished game. A game is one side of a random bank game, every move of it; the bank stops at ply 48, so about 24 moves a side, 12 of them counted. A real blitz game has more: the "longer games" tables join one side of a bank game to the moves after the book of another's, about 44 moves a side, 24 counted. Real games fall between, so both are shown.`);
out("- **Honest players** pick as Stockfish's own limited strength does (UCI_Elo, `src/skill.ts`), their form ±100 from game to game, or as Maia-3's people do at 2200 to 2600 (`fairplay-maia.ts`: its likeliest move every time, or drawn as people vary). A new account starts at 1500 (deviation 350), a settled one at its strength (60).");
out(`- **Engine users** copy a stronger engine than the judge (the bank's full-network engine at 1M nodes, its top move 85% of the time, else its second), as a real cheater's app is never our judge. Against the judge's search that engine's moves are near its best ${pct(cheatProfile[0]!)} of the time, good ${pct(cheatProfile[1]!)}, a mistake ${pct(cheatProfile[2]!)}; by position (\`duel.cheat\`, fitted here: best ${JSON.stringify(cheatBest)}, good ${JSON.stringify(cheatGood)}; in settings ${JSON.stringify(FAIRPLAY.duel.cheat.best)}, ${JSON.stringify(FAIRPLAY.duel.cheat.good)}).`);
out(`- **Results and ratings:** each game's result is drawn from Elo's expected score between the player's strength that game and an honest opponent paired within 150 of their rating (10% draws between equals); the hidden rating moves by Glicko-1 (core's \`glickoUpdate\`). An engine user's strength is an assumption: ${ENGINE} with the engine on every move, its own plus that share of the way to ${ENGINE} on some moves (60% when it fixes its mistakes, 30% in hard positions), 2,300 for the 2nd or 3rd choice.`);
out(`- **The level** is read after every game from the player's newest ${FAIRPLAY.duel.windowGames} games (core \`duelLevel\`); "flagged" below is review (a person decides; their rank held), which is all detection does in 1 v 1.`);
out("- **Clock use** isn't simulated or scored: 1 v 1's think times include premoves the server can't tell apart (nothing marks them, ranked.md), and there are no real honest 1 v 1 times to measure it on. Never a signal it can't show separates (the brief): the case page shows each move's time for a person instead.");
out();
/** The two results tables (engine users, honest players) for one game length. */
function tables(title: string, hk: Map<string, Scored[]>, ck: Map<string, Scored[]>) {
  out(`## Engine users: flagged for review within N games (${title})`);
  out();
  out("| Engine user | Within 3 | 5 | 10 | 20 | 30 | Median games to review | Watch within 10 |");
  out("| --- | --- | --- | --- | --- | --- | --- | --- |");
  for (const [name, g] of ck) out(`| ${name} | ${pct(reached(g, "review", 3))} | ${pct(reached(g, "review", 5))} | ${pct(reached(g, "review", 10))} | ${pct(reached(g, "review", 20))} | ${pct(reached(g, "review", 30))} | ${gamesTo(g, "review")} | ${pct(reached(g, "watch", 10))} |`);
  out();
  out(`## Honest players: false flags per 1,000 players (${title})`);
  out();
  out(`| Honest player | Review within 10 games | Within ${GAMES} | Watch within ${GAMES} | Rating after ${GAMES} (median) |`);
  out("| --- | --- | --- | --- | --- |");
  let worst = 0;
  let worstPeople = 0;
  for (const [name, g] of hk) {
    worst = Math.max(worst, reached(g, "review", GAMES));
    if (!name.includes("likeliest")) worstPeople = Math.max(worstPeople, reached(g, "review", GAMES));
    const r = g.map((s) => s.ratings.at(-1)!).sort((a, b) => a - b);
    out(`| ${name} | ${per1000(reached(g, "review", 10))} | ${per1000(reached(g, "review", GAMES))} | ${per1000(reached(g, "watch", GAMES))} | ${Math.round(r[Math.floor(r.length / 2)]!)} |`);
  }
  const all = [...hk.values()].flat();
  const persons = [...hk.entries()].filter(([n]) => !n.includes("likeliest")).flatMap(([, g]) => g);
  out();
  out(`Every honest player together: **${per1000(reached(all, "review", GAMES))} per 1,000 flagged for review within ${GAMES} games** (the worst kind ${per1000(worst)}), ${per1000(reached(all, "watch", GAMES))} at watch. Without Maia's likeliest move every time (a stress case: no person picks their likeliest move every time): ${per1000(reached(persons, "review", GAMES))} per 1,000 (the worst kind ${per1000(worstPeople)}).`);
  out();
  return { honest: reached(all, "review", GAMES), persons: reached(persons, "review", GAMES), worst, worstPeople, full: ck.get("Engine every move (a 1500 player)")! };
}
const at = lines.length;
const bankT = tables("the bank's games: about 12 counted moves a side", h, c);
const longH = byKind(honestAll(set.d, true));
const longC = byKind(score(cheatersLong, set.d));
const longT = tables("longer games: about 24 counted moves a side, as a real blitz game", longH, longC);
const inShort = (t: typeof bankT) =>
  `honest players ${per1000(t.honest)} per 1,000 flagged for review within ${GAMES} games (people without Maia's likeliest move ${per1000(t.persons)}, the worst kind ${per1000(t.worst)}); an engine user on every move reviewed within 5 games ${pct(reached(t.full, "review", 5))}, within 10 ${pct(reached(t.full, "review", 10))} (median ${gamesTo(t.full, "review")} games)`;
lines.splice(at, 0, "## In short", "", `- **Real-length games** (about 24 counted moves a side): ${inShort(longT)}.`, `- **The bank's short games** (about 12): ${inShort(bankT)}.`, "- Engine users who copy it on a fifth to two fifths of their moves, or play its 2nd or 3rd choice, are rarely flagged: they play like a stronger honest player (below). Reports and the engine server's checks of upsets and fast risers are for them.", "");
const counted = honestMoves(honest);
out("## The evidence model, fitted on honest players");
out();
out(`An honest player's chance of a pick near the engine's best, and near it or good (within ${FAIRPLAY.duel.goodLoss} points), by the strength the game is measured against (core \`duelHonest\`): logistic in [1, (strength − 1500) / 400, a hard position (the best move's nearest rival ${FAIRPLAY.duel.hardGap}+ points behind), two or more moves near the best]. Fitted here on ${counted.length.toLocaleString("en-US")} counted honest moves (Stockfish's strength and Maia drawn): best ${JSON.stringify(fitBest)}, good ${JSON.stringify(fitGood)}; in settings: best ${JSON.stringify(FAIRPLAY.duel.honest.best)}, good ${JSON.stringify(FAIRPLAY.duel.honest.good)}. A game's strength follows true strength at ${perfFit.at1500} for 1,500 and ${perfFit.per100} per 100 (settings \`duel.expect\`: ${FAIRPLAY.duel.expect.at1500}, ${FAIRPLAY.duel.expect.per100}).`);
out();
out("| Strength measured against | Moves | Near the best: actual (model) | Near or good: actual (model) |");
out("| --- | --- | --- | --- |");
for (const [lo, hi] of [[0, 1700], [1700, 2000], [2000, 2300], [2300, 2600], [2600, 4000]] as const) {
  const ms = counted.filter((m) => m.s >= lo && m.s < hi);
  if (!ms.length) continue;
  const model = (w: readonly number[]) => ms.reduce((t, m) => t + 1 / (1 + Math.exp(-[1, (m.s - 1500) / 400, m.hard, m.many].reduce((a, x, i) => a + x * w[i]!, 0))), 0) / ms.length;
  out(`| ${lo || "under"}${hi < 4000 ? `-${hi}` : "+"} | ${ms.length.toLocaleString("en-US")} | ${pct(ms.filter((m) => m.o === 0).length / ms.length)} (${pct(model(FAIRPLAY.duel.honest.best))}) | ${pct(ms.filter((m) => m.o <= 1).length / ms.length)} (${pct(model(FAIRPLAY.duel.honest.good))}) |`);
}
out();
out("## What this can't tell");
out();
out("- Real players aren't Stockfish's limited strength or Maia; the honest chances and `duel.expect` are refit from real cleared players once there are enough (as the crowd's `honestChance`), and this report run again.");
out("- An engine user who copies the engine on a fifth to two fifths of moves plays like a stronger honest player, and mostly isn't flagged here: the crowd's simulation finds the same (`reports/fairplay.md`). Reports and the engine server's checks of upsets and fast risers are what reach them.");
out("- The results model is Elo's with an assumed engine strength; real results follow clocks too.");
if (SETS.length > 1) {
  out();
  out("## Other threshold sets");
  out();
  for (const s of SETS.slice(1)) {
    const hh = honestAll(s.d);
    const cc = byKind(score(cheaters, s.d));
    out(`- **${s.name}:** honest ${per1000(reached(hh, "review", GAMES))} per 1,000 within ${GAMES}; ` + [...cc.entries()].map(([n, g]) => `${n}: ${pct(reached(g, "review", 10))} within 10`).join("; "));
  }
}
writeFileSync(root + "reports/fairplay-duel.md", lines.join("\n") + "\n");
console.log(`reports/fairplay-duel.md written in ${Math.round((Date.now() - t0) / 1000)} s`);
