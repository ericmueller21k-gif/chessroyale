/**
 * Ranked 1 v 1's fair-play simulation (Eric, Dec 1: "1v1 is exactly where we need the biggest scrutiny"; "A cheater using every engine
 * move should be flagged in about 25 moves, not 10 games"; "what if somebody ... slowly cheats up to 2,000?"; FAIRPLAY.duel; core
 * duel-fairplay.ts): honest players and engine users play ranked careers, every game checked and scored by the server's own code, their
 * level read after each game. Writes reports/fairplay-duel.md: false flags per 1,000 honest players and how many games until an engine
 * user is flagged, per type and rating; for climbers the rating they gained first.
 *
 * No engine runs: positions come from the fair-play bank (fairplay-bank.ts: 30 games, every move judged by the browser engine's search,
 * the judge the devices run). People pick as Maia-3 does at their level (fairplay-duel-maia.ts: its chances at every 100 from 1000 to
 * 2600 in every bank position), and the human-move check prices every move against Maia at the level the server would read (who they
 * were going in: duelAnchorLevel), as our residents' program does. Held out: people who pick as Stockfish's own limited strength does
 * (src/skill.ts), another model of people than the one scoring them. An engine user's moves come from the bank's strong engine (the full
 * network at 1M nodes: another engine than the judge, as a real cheater's is). A game is one side of a bank game and the moves after the
 * book of another's (about 24 counted moves a side, a real blitz game's); `short` rows use one bank game (about 12). Results: drawn from
 * Elo's expected score between the player's strength that game and an honest opponent's near their rating; the hidden rating moves by
 * Glicko-1 as ranked's does (core's glickoUpdate). Past Maia's range the engine server checks a player's games once they're at watch (the
 * newest of them first, then every new one): its full-depth search is emulated on the bank (fairplay-duel-deep.ts), and those games are
 * read with `cheatServer` and the `above.server` bars.
 *
 *   npx tsx packages/sim/scripts/fairplay-duel-sim.ts [players=400] [games=30]
 *
 * DUEL_SETS='name:fast.one=10,levels.evidenceMin=14;…' adds threshold sets to compare; DUEL_GRID=1 prints one line a set (honest flags,
 * every-move users after game 1, part-timers within 5, climbers' gain) instead of the report. DUEL_HELD_X=3 plays three times as many
 * held-out people of each kind (the honest number the bars are set on; 10 per 1,000 is 2 people of 200). DUEL_GROUPS=held,cheat plays only
 * those groups (a quicker grid). DUEL_DIAG=1 prints each kind's one-game
 * evidence by quantile. DUEL_FIT=1 prints the engine user's fitted chances (`duel.cheat`) only.
 */
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { fileURLToPath } from "node:url";
import {
  FAIRPLAY,
  RANKED_1V1,
  duelAnchor,
  duelFastGame,
  duelRatios,
  duelGameLevel,
  duelHonest,
  duelHumanClasses,
  duelLevel,
  duelMixture,
  duelMoveEvidence,
  duelMoveRatio,
  duelOutcome,
  duelScoredClasses,
  duelSkip,
  duelStrengths,
  glickoUpdate,
  mulberry32,
  type DuelGameInput,
  type DuelLevel,
  type DuelMove,
  type DuelSettings,
} from "@chessroyale/core";
import { pickDepth, randUint, skillPick } from "../src/skill.ts";
import type { BankGame, BankPosition } from "./fairplay-bank.ts";
import { MAIA_FILE, type MaiaEntry } from "./fairplay-maia.ts";
import { DUEL_MAIA_GRID, loadDuelMaia } from "./fairplay-duel-maia.ts";
import { loadDuelDeep } from "./fairplay-duel-deep.ts";

const root = fileURLToPath(new URL("../../../", import.meta.url));
const PLAYERS = Number(process.argv[2] ?? 400);
const GAMES = Number(process.argv[3] ?? 30);
/** Climbers' and improvers' careers. */
const LONG_GAMES = 100;
/**
 * Every career draws from its own stream, seeded by its pool and place (`seedCareer`), so a shard of the careers (SHARD=i/N: the batch
 * workflow, .github/workflows/batch.yml) plays each exactly as one box does and the merge gives the same report.
 */
let rng = mulberry32(1201);
const rand = randUint(() => rng());
const POOLS = ["long", "short", "mix"] as const;
const seedCareer = (shape: string, idx: number) => {
  rng = mulberry32((Math.imul(1201 + POOLS.indexOf(shape as (typeof POOLS)[number]), 0x9e3779b1) ^ Math.imul(idx + 1, 0x85ebca6b)) >>> 0);
};
const gauss = () => Math.sqrt(-2 * Math.log(Math.max(1e-12, rng()))) * Math.cos(2 * Math.PI * rng());
const D = FAIRPLAY.duel;

// ---------------- The bank, with Maia's chances at every level ----------------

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
  /** Maia's chances by level (every 100 from 1000 to 2600). */
  mg: Record<number, [string, number][]>;
  /** The judge's classes of its scored moves (near the best, good). */
  cls: { near: Set<string>; good: Set<string> };
  game: number;
}

function loadBank(): BankGame[] {
  return JSON.parse(gunzipSync(readFileSync(root + "packages/sim/data/fairplay-bank.json.gz")).toString()) as BankGame[];
}

const maiaGrid = loadDuelMaia();
if (!maiaGrid) throw new Error("No Maia grid: run packages/sim/scripts/fairplay-duel-maia.ts first");
const deepBank = loadDuelDeep();
if (!deepBank) throw new Error("No deep check data: run packages/sim/scripts/fairplay-duel-deep.ts first");
const maiaOld: Record<string, MaiaEntry> | null = existsSync(MAIA_FILE) ? (JSON.parse(gunzipSync(readFileSync(MAIA_FILE)).toString()) as Record<string, MaiaEntry>) : null;

function prepare(p: BankPosition, game: number): Pos {
  const exp = new Map<string, number>([...p.top, ...Object.entries(p.extra)]);
  for (const [m, x] of Object.entries(maiaGrid![p.fen]?.extra ?? {})) if (!exp.has(m)) exp.set(m, x);
  for (const [m, x] of Object.entries(maiaOld?.[p.fen]?.extra ?? {})) if (!exp.has(m)) exp.set(m, x);
  const top = p.top.map(([m]) => m);
  let best = top[0]!;
  for (const m of top) if (exp.get(m)! > exp.get(best)!) best = m;
  const bestExp = exp.get(best)!;
  const losses = top.map((m) => Math.max(0, (bestExp - exp.get(m)!) * 100)).sort((a, b) => a - b);
  const c = duelScoredClasses(top.map((m) => ({ move: m, expected: exp.get(m)! })));
  return {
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
    mg: maiaGrid![p.fen]!.r,
    cls: { near: new Set(c.near), good: new Set(c.good) },
    game,
  };
}

function loss(pos: Pos, move: string): number {
  const e = pos.exp.get(move);
  if (e === undefined) return Math.max(0, (pos.bestExp - Math.min(...pos.exp.values())) * 100);
  return Math.max(0, (pos.bestExp - e) * 100);
}

const gridOf = (level: number) => Math.max(DUEL_MAIA_GRID[0]!, Math.min(DUEL_MAIA_GRID.at(-1)!, Math.round(level / 100) * 100));

/** Maia's chances at `level` (the nearest 100) summed over the judge's scored moves near the best and good, and its chance of `move`. */
function humanAt(pos: Pos, level: number, move: string): { human: [number, number]; played: number } {
  const ms = pos.mg[gridOf(level)]!;
  let near = 0;
  let good = 0;
  let played = 0;
  const pickScored = pos.top.includes(move);
  const pl = loss(pos, move);
  for (const [m, p] of ms) {
    if (pos.cls.near.has(m)) near += p;
    else if (pos.cls.good.has(m)) good += p;
    // (The pick is scored too: outside the top 8, it can still be good.)
    else if (m === move && !pickScored) {
      if (pl <= FAIRPLAY.deep.nearBestLoss) near += p;
      else if (pl <= D.goodLoss) good += p;
    }
    if (m === move) played = p;
  }
  return { human: [Math.round(near * 10_000) / 10_000, Math.round(good * 10_000) / 10_000], played: Math.round(played * 10_000) / 10_000 };
}

/** A move as the devices' check records it, priced at `level` (null: not priced: v1's chances stand in). */
function checked(pos: Pos, move: string, level: number | null): DuelMove {
  const l = loss(pos, move);
  const scored = new Set([...pos.top, move]);
  const mine = pos.exp.get(move) ?? -1;
  const rank = 1 + [...scored].filter((m) => (pos.exp.get(m) ?? -1) > mine + 1e-9).length;
  const h = level === null ? null : humanAt(pos, level, move);
  return {
    ply: pos.ply,
    move,
    best: pos.best,
    loss: Math.round(l * 100) / 100,
    rank,
    bestExp: pos.bestExp,
    gap: pos.gap,
    near: pos.near,
    legal: pos.legal,
    ...(pos.recapture ? { recapture: true } : {}),
    thinkMs: 0,
    ...(h ? { human: h.human, humanPlayed: h.played } : {}),
  };
}

/**
 * A move as the engine server's check records it (its full-depth search: fairplay-duel-deep.ts), priced at `level` over its own classes;
 * null where the server's search wasn't emulated (a position the judge doesn't count).
 */
function serverChecked(pos: Pos, move: string, judged: DuelMove, level: number): DuelMove | null {
  const ds = deepBank![pos.fen];
  if (!ds || Object.keys(ds).length < 2) return null;
  const entries = Object.entries(ds);
  let best = entries[0]![0];
  for (const [m, e] of entries) if (e > ds[best]!) best = m;
  const bestExp = ds[best]!;
  const losses = entries.map(([, e]) => Math.max(0, (bestExp - e) * 100)).sort((a, b) => a - b);
  const mine = ds[move];
  // (A move the emulation didn't search: the server's search would read it a mistake, as the judge did.)
  const l = mine === undefined ? Math.max(D.goodLoss + 0.01, judged.loss) : Math.max(0, (bestExp - mine) * 100);
  const cls = duelScoredClasses(entries.map(([m, e]) => ({ move: m, expected: e })));
  const near = new Set(cls.near);
  const good = new Set(cls.good);
  let hn = 0;
  let hg = 0;
  let played = 0;
  for (const [m, p] of pos.mg[gridOf(level)]!) {
    if (near.has(m)) hn += p;
    else if (good.has(m)) hg += p;
    if (m === move) played = p;
  }
  return {
    ply: pos.ply,
    move,
    best,
    loss: Math.round(l * 100) / 100,
    rank: mine === undefined ? entries.length + 1 : 1 + entries.filter(([, e]) => e > mine + 1e-9).length,
    bestExp,
    gap: losses.length > 1 ? losses[1]! : null,
    near: losses.filter((x) => x <= FAIRPLAY.deep.nearBestLoss).length,
    legal: pos.legal,
    ...(judged.recapture ? { recapture: true } : {}),
    thinkMs: 0,
    human: [Math.round(hn * 10_000) / 10_000, Math.round(hg * 10_000) / 10_000],
    humanPlayed: Math.round(played * 10_000) / 10_000,
  };
}

/** A person's move at `level`: drawn from Maia's chances there (as people vary), or its likeliest move. */
function maiaPick(pos: Pos, level: number, likeliest = false): string {
  const ms = pos.mg[gridOf(level)]!;
  if (likeliest) return ms[0]![0];
  const total = ms.reduce((t, [, p]) => t + p, 0);
  let x = rng() * total;
  for (const [m, p] of ms) if ((x -= p) < 0) return m;
  return ms.at(-1)![0];
}

/** Stockfish's own limited strength (held out: another model of people). */
function skillMove(pos: Pos, elo: number): string {
  let d = Math.min(pickDepth(elo), pos.maxDepth);
  while (d > 1 && !pos.sh[d]) d--;
  return skillPick(pos.sh[d] ?? pos.sh[pos.maxDepth]!, elo, rand);
}

const bankGames = loadBank()
  .sort((a, b) => a.g - b.g)
  .map((g, i) => g.positions.map((p) => prepare(p, i)));
const positions = bankGames.flat();
console.log(`bank: ${bankGames.length} games, ${positions.length} positions, Maia at ${DUEL_MAIA_GRID.length} levels`);

// ---------------- Players ----------------

/** The engine user's engine: the bank's strong engine, its top move 85% of the time, else its second (another engine, depth or version). */
const engineMove = (p: Pos) => (rng() < 0.85 ? p.cheat[0]! : (p.cheat[1] ?? p.cheat[0]!));
const ENGINE = 2900;

interface Ctx {
  /** The game (0: the first), whether the engine is on this game, the share drawn for the career. */
  n: number;
  on: boolean;
  rate: number;
  /** Their own (human) level now. */
  level: number;
}

interface Kind {
  name: string;
  /**
   * "held": held-out people (Stockfish's limited strength) at a steady level, the honest number the bars are set on; "heldMore": held-out
   * people who improve or return stronger than their rating; "heldTop": held-out people past Maia's range (2400 to 2800, the `above` bars'
   * honest number); "cheatTop": engine users there; "honest": people drawn from Maia (circular:
   * Maia scoring its own picks reads them as people by construction); "stress": Maia's people far from their rating.
   */
  group: "honest" | "held" | "heldMore" | "heldTop" | "stress" | "cheat" | "cheatTop" | "climb";
  /** Their own level (as a person) at game n. */
  level: (n: number) => number;
  /** A settled account (rated at `rated`, deviation minRd, with a history at it), or a new one (1500 ± 350, or seeded at `rated` ± 350 from other modes). */
  start: "new" | "settled";
  rated?: number;
  games?: number;
  pick?: "maia" | "likeliest" | "skill";
  /** The engine's move instead of their own (null: their own). */
  cheat?: (pos: Pos, own: string, c: Ctx) => string | null;
  rate?: () => number;
  /** The strength their results come from (engine users: an assumption, stated in the report). */
  plays?: (c: Ctx) => number;
  gameShare?: number;
  from?: number;
}

const at = (base: number) => () => base;
const lerp = (base: number, share: number) => base + share * (ENGINE - base);
const HONEST_LEVELS = [1100, 1500, 1900, 2300, 2500];
const HELD_LEVELS = [1500, 1800, 2100];
const FAST_RATINGS = [1200, 1500, 1800, 2100];
/** Past Maia's range (Dec 1, top players): held-out people and engine users settled there. */
const TOP_HELD = [2400, 2500, 2600, 2700, 2800];
const TOP_RATINGS = [2400, 2500, 2600, 2700];
const PART_RATINGS = [1200, 1500, 1800, 2100];
/** New accounts seeded from other modes (an engine user's rating there). */
const SEEDED = [1900, 2100, 2300];
const NEW_ENGINE = "Engine every move, a brand-new account";

const KINDS: Kind[] = [
  ...HONEST_LEVELS.map((l): Kind => ({ name: `Person at ${l}, settled`, group: "honest", level: at(l), start: "settled", rated: l })),
  ...HONEST_LEVELS.map((l): Kind => ({ name: `Person at ${l}, new account`, group: "honest", level: at(l), start: "new" })),
  { name: "Person improving 1300 to 1450 over 50 games (then on), settled", group: "honest", level: (n) => 1300 + 3 * n, start: "settled", rated: 1300, games: LONG_GAMES },
  ...HELD_LEVELS.map((l): Kind => ({ name: `Stockfish's limited strength at ${l}, settled (held out)`, group: "held", level: at(l), start: "settled", rated: l, pick: "skill" })),
  ...[1500, 2100].map((l): Kind => ({ name: `Stockfish's limited strength at ${l}, new account (held out)`, group: "held", level: at(l), start: "new", pick: "skill" })),
  // (The v2 review's V1, V2 and the director's V3: held-out people improving, past Maia's range, returning stronger.)
  { name: "Stockfish's limited strength improving 1300 to 1800 over 50 games, then on (held out)", group: "heldMore", level: (n) => 1300 + 10 * Math.min(n, 50), start: "settled", rated: 1300, games: LONG_GAMES, pick: "skill" },
  { name: "Stockfish's limited strength improving 1500 to 1800 over 100 games (held out)", group: "heldMore", level: (n) => 1500 + 3 * n, start: "settled", rated: 1500, games: LONG_GAMES, pick: "skill" },
  { name: "Stockfish's limited strength at 1800 on an account settled at 1400 (held out: a returning player)", group: "heldMore", level: at(1800), start: "settled", rated: 1400, pick: "skill" },
  // (The delta review's N1: new accounts seeded high from other modes, playing above their seed.)
  { name: "Stockfish's limited strength at 2100 on a new account seeded at 2000 (held out)", group: "heldMore", level: at(2100), start: "new", rated: 2000, pick: "skill" },
  // (Past Maia's range: Dec 1, top players.)
  ...TOP_HELD.map((l): Kind => ({ name: `Stockfish's limited strength at ${l}, settled (held out)`, group: "heldTop", level: at(l), start: "settled", rated: l, pick: "skill" })),
  ...[
    [2200, 2400],
    [2400, 2700],
    [2500, 2800],
  ].map(([seed, l]): Kind => ({ name: `Stockfish's limited strength at ${l} on a new account seeded at ${seed} (held out)`, group: "heldTop", level: at(l!), start: "new", rated: seed, pick: "skill" })),
  ...[1500, 1900, 2300].map((l): Kind => ({ name: `Maia's likeliest move every time at ${l}, settled (stress)`, group: "stress", level: at(l), start: "settled", rated: l, pick: "likeliest" })),
  { name: "Maia's likeliest move every time at 2300, new account (stress)", group: "stress", level: at(2300), start: "new", pick: "likeliest" },
  { name: "Person at 1800 on an account settled at 1400 (stress: a returning player)", group: "stress", level: at(1800), start: "settled", rated: 1400 },
  { name: "Person improving fast, 1300 to 1800 over 50 games (stress)", group: "stress", level: (n) => 1300 + 10 * Math.min(n, 50), start: "settled", rated: 1300, games: LONG_GAMES },
  // Engine users.
  { name: NEW_ENGINE, group: "cheat", level: at(1500), start: "new", cheat: (p) => engineMove(p), plays: () => ENGINE },
  ...FAST_RATINGS.map((r): Kind => ({ name: `Engine every move, settled at ${r}`, group: "cheat", level: at(r), start: "settled", rated: r, cheat: (p) => engineMove(p), plays: () => ENGINE })),
  ...SEEDED.map((r): Kind => ({ name: `Engine every move, a new account seeded at ${r}`, group: r >= 2300 ? "cheatTop" : "cheat", level: at(r), start: "new", rated: r, cheat: (p) => engineMove(p), plays: () => ENGINE })),
  ...TOP_RATINGS.map((r): Kind => ({ name: `Engine every move, settled at ${r}`, group: "cheatTop", level: at(r), start: "settled", rated: r, cheat: (p) => engineMove(p), plays: () => ENGINE })),
  ...[0.3, 0.5].map((x): Kind => ({ name: `Engine on ${100 * x}% of moves, settled at 2400`, group: "cheatTop", level: at(2400), start: "settled", rated: 2400, cheat: (p) => (rng() < x ? engineMove(p) : null), plays: () => lerp(2400, x) })),
  {
    name: "Engine at critical moments only (where a person at their level goes wrong), settled at 2400",
    group: "cheatTop",
    level: at(2400),
    start: "settled",
    rated: 2400,
    cheat: (p, _o, c) => (humanMistake(p, Math.min(c.level, D.human.levelMax)) >= D.human.critMistake ? engineMove(p) : null),
    plays: () => lerp(2400, 0.35),
  },
  ...PART_RATINGS.map((r): Kind => ({ name: `Engine on 30% of moves, settled at ${r}`, group: "cheat", level: at(r), start: "settled", rated: r, cheat: (p) => (rng() < 0.3 ? engineMove(p) : null), plays: () => lerp(r, 0.3) })),
  { name: "Engine on 20% of moves, settled at 1500", group: "cheat", level: at(1500), start: "settled", rated: 1500, cheat: (p) => (rng() < 0.2 ? engineMove(p) : null), plays: () => lerp(1500, 0.2) },
  { name: "Engine on 40% of moves, settled at 1500", group: "cheat", level: at(1500), start: "settled", rated: 1500, cheat: (p) => (rng() < 0.4 ? engineMove(p) : null), plays: () => lerp(1500, 0.4) },
  ...[0.2, 0.4].map((x): Kind => ({ name: `Engine on ${100 * x}% of moves, settled at 2100`, group: "cheat", level: at(2100), start: "settled", rated: 2100, cheat: (p) => (rng() < x ? engineMove(p) : null), plays: () => lerp(2100, x) })),
  {
    name: "Engine at critical moments only (where a person at their level goes wrong), settled at 1500",
    group: "cheat",
    level: at(1500),
    start: "settled",
    rated: 1500,
    cheat: (p, _o, c) => (humanMistake(p, c.level) >= D.human.critMistake ? engineMove(p) : null),
    plays: () => lerp(1500, 0.35),
  },
  { name: "Engine when their own move is a mistake, settled at 1500", group: "cheat", level: at(1500), start: "settled", rated: 1500, cheat: (p, own) => (loss(p, own) >= 5 ? engineMove(p) : null), plays: () => lerp(1500, 0.6) },
  { name: "The engine's 2nd or 3rd choice every move, settled at 1500", group: "cheat", level: at(1500), start: "settled", rated: 1500, cheat: (p) => p.cheat[rng() < 0.5 ? 1 : 2] ?? p.cheat[1] ?? p.cheat[0]!, plays: () => 2300 },
  { name: "Engine every move in 1 game of 3, settled at 1500", group: "cheat", level: at(1500), start: "settled", rated: 1500, gameShare: 1 / 3, cheat: (p, _o, c) => (c.on ? engineMove(p) : null), plays: (c) => (c.on ? ENGINE : 1500) },
  { name: "Honest for 10 games, then the engine every move, settled at 1500", group: "cheat", level: at(1500), start: "settled", rated: 1500, from: 10, cheat: (p, _o, c) => (c.on ? engineMove(p) : null), plays: (c) => (c.on ? ENGINE : 1500) },
  // Climbers (Eric, Dec 1): their own play stays a 1200's; the engine share and their results rise.
  {
    name: "Slow climber: 1200 to about 2000 over 100 games, the engine on 20% of moves rising to 40%",
    group: "climb",
    level: at(1200),
    start: "settled",
    rated: 1200,
    games: LONG_GAMES,
    cheat: (p, _o, c) => (rng() < 0.2 + (0.2 * c.n) / LONG_GAMES ? engineMove(p) : null),
    plays: (c) => 1200 + 2000 * (0.2 + (0.2 * c.n) / LONG_GAMES),
  },
  { name: "Fast climber: from 1200, the engine on 60% of moves", group: "climb", level: at(1200), start: "settled", rated: 1200, games: LONG_GAMES, cheat: (p) => (rng() < 0.6 ? engineMove(p) : null), plays: () => lerp(1200, 0.6) },
];

/** Maia's chance a person at `level` makes a mistake here (the critical-moment cheater's switch: they sense the danger, the engine finds the way). */
function humanMistake(p: Pos, level: number): number {
  const h = humanAt(p, level, p.best).human;
  return Math.max(0, 1 - h[0] - h[1]);
}

// ---------------- Careers ----------------

const HOUR = 3_600_000;
const KEEP_PLAYED = !!process.env.DUEL_COMPOSITE;
const eloP = (a: number, b: number) => 1 / (1 + 10 ** ((b - a) / 400));

/** One game as played: the positions and moves (to price again at another level for the look-back). */
interface Played {
  moves: { pos: Pos; move: string }[];
}

interface Career {
  kind: Kind;
  games: DuelGameInput[];
  /** Each game as the engine server's check would read it, for a game past Maia's range (null: within the range). */
  server: (DuelGameInput | null)[];
  played: Played[];
  /** Their rating after each game. */
  ratings: number[];
  /** The rating and deviation before each game. */
  pre: { r: number; rd: number }[];
}

/** Game lengths and what the devices sent: "long" (about 24 counted moves), "short" (one bank game, about 12), or "mix" (S6's). */
type Shape = "long" | "short" | "mix";

function career(kind: Kind, shape: Shape = "long", maxGames = kind.games ?? GAMES): Career {
  const rate = kind.rate?.() ?? 0;
  const settled = kind.start === "settled";
  let me = settled ? { rating: kind.rated!, rd: RANKED_1V1.rating.minRd } : { rating: kind.rated ?? RANKED_1V1.rating.start, rd: RANKED_1V1.rating.startRd };
  const out: DuelGameInput[] = [];
  const server: (DuelGameInput | null)[] = [];
  const played: Played[] = [];
  const ratings: number[] = [];
  const pre: { r: number; rd: number }[] = [];
  const A = D.human.anchor.games;
  for (let n = 0; n < maxGames; n++) {
    pre.push({ r: me.rating, rd: me.rd });
    // (A settled account has played at its rating before: its rating `A` games ago is that.)
    const then = n >= A ? pre[n - A]! : settled ? { r: kind.rated!, rd: RANKED_1V1.rating.minRd } : null;
    const { level, above } = duelAnchor({ r: me.rating, rd: me.rd }, then);
    const color = rng() < 0.5 ? 0 : 1;
    const first = bankGames[Math.floor(rng() * bankGames.length)]!;
    const more = () => bankGames[Math.floor(rng() * bankGames.length)]!.filter((p) => p.ply >= FAIRPLAY.signals.bookPlies);
    const len = shape === "mix" ? (rng() < 0.4 ? 1 : rng() < 2 / 3 ? 2 : 3) : shape === "long" ? 2 : 1;
    const game = len === 1 ? first : len === 2 ? [...first, ...more()] : [...first, ...more(), ...more()];
    const on = (!kind.gameShare || rng() < kind.gameShare) && n >= (kind.from ?? 0);
    // A person's form varies from game to game (a good day): conservative for false flags.
    const own = Math.max(800, Math.min(2600, kind.level(n) + 100 * gauss()));
    const ctx: Ctx = { n, on, rate, level: own };
    const moves: DuelMove[] = [];
    const pl: Played = { moves: [] };
    for (const pos of game.filter((p) => p.ply % 2 === color)) {
      const mine = kind.pick === "skill" ? skillMove(pos, own) : maiaPick(pos, own, kind.pick === "likeliest");
      const engine = kind.cheat ? kind.cheat(pos, mine, ctx) : null;
      const move = engine ?? mine;
      moves.push(checked(pos, move, level));
      pl.moves.push({ pos, move });
    }
    // (Past Maia's range, the same moves as the engine server's check reads them: every move, its own scores, priced again.)
    const serverMoves = above ? pl.moves.map(({ pos, move }, j) => serverChecked(pos, move, moves[j]!, level)).filter((m): m is DuelMove => m !== null) : null;
    // (The mix: the other device stopped partway, or their own never scored.)
    let missing = 0;
    const devices = shape === "mix" ? rng() : 1;
    if (devices < 0.15) missing = moves.splice(Math.floor(moves.length * 0.6)).length;
    else if (devices < 0.3) for (const m of moves) m.alone = true;
    // The opponent: honest, paired near the player's rating, their rating their strength.
    const opp = Math.max(800, me.rating + (rng() * 2 - 1) * 150);
    const strength = kind.plays ? kind.plays(ctx) : own;
    const e = eloP(strength, opp);
    const draw = 0.1 * (1 - Math.abs(2 * e - 1));
    const r = rng();
    const score = r < e - draw / 2 ? 1 : r < e + draw / 2 ? 0.5 : 0;
    out.push({ id: `g${n}`, at: n * HOUR, moves, source: "devices", score, rating: me.rating, opp, rd: me.rd, level, above, anchor: then?.r ?? null, ...(missing ? { missing } : {}) });
    server.push(serverMoves ? { ...out.at(-1)!, moves: serverMoves, source: "server", missing: undefined } : null);
    // (Kept only for DUEL_COMPOSITE's diagnostics: the report's careers would need gigabytes for it.)
    if (KEEP_PLAYED) played.push(pl);
    me = glickoUpdate(me, { rating: opp, rd: 80 }, score);
    ratings.push(me.rating);
  }
  return { kind, games: out, server, played, ratings, pre };
}

const rankOf: Record<DuelLevel, number> = { none: 0, watch: 1, review: 2 };

interface Scored extends Career {
  /**
   * Their level after each game, the highest so far; the game of their first review (−1: none) and how (fast, games, past Maia's range on
   * the devices' numbers or on the engine server's check); the games the server checked by then (or by the end).
   */
  levels: DuelLevel[];
  flagAt: number;
  how: "fast" | "games" | "above" | "server" | null;
  checked: number;
}

/**
 * Each career's level after each game with a settings set (the highest reached so far). The look-back isn't read here: it raises a watch
 * only (the v2 review's V1), and a career here never falls back from one, so it would change nothing.
 * Past Maia's range, the engine server: once a player there is at watch, the games the verdict names (`deepFirst`) and every later game
 * are read as its check reads them (as production sends them, at tier 0), assumed checked before their next game. Within the range the
 * server isn't modeled (its budget reaches few of those games: the devices' numbers stand, as in #1120's report).
 */
function levels(c: Career, d: DuelSettings): Scored {
  const out: DuelLevel[] = [];
  let top: DuelLevel = "none";
  let flagAt = -1;
  let how: Scored["how"] = null;
  let serverFrom = Infinity;
  const asked = new Set<number>();
  const byServer = (i: number) => !!c.server[i] && (i >= serverFrom || asked.has(i));
  let checked = 0;
  for (let n = 0; n < c.games.length; n++) {
    // (Once flagged for review, the rest doesn't matter here: a person looks.)
    if (top === "review") {
      out.push(top);
      continue;
    }
    const from = Math.max(0, n + 1 - d.windowGames);
    const games = c.games.slice(from, n + 1).map((g, j) => (byServer(from + j) ? c.server[from + j]! : g));
    const v = duelLevel(games, c.ratings[n]!, n * HOUR + 1, d);
    if (v.level === "review") {
      flagAt = n;
      const run = v.signals.aboveRun;
      how = v.signals.fast && v.signals.fast.evidence >= v.signals.fast.bar ? "fast" : run && run.evidence >= run.bar ? (run.server ? "server" : "above") : "games";
    }
    if (rankOf[v.level] > rankOf[top]) top = v.level;
    out.push(top);
    if (v.level !== "none" && v.signals.above > 0) serverFrom = Math.min(serverFrom, n + 1);
    for (const id of v.deepFirst) asked.add(Number(id.slice(1)));
  }
  for (let i = 0; i < c.games.length; i++) if (byServer(i) && (flagAt < 0 || i <= flagAt)) checked++;
  return { ...c, levels: out, flagAt, how, checked };
}

const t0 = Date.now();
const N_HONEST = PLAYERS;
const N_CHEAT = Math.round(PLAYERS / 2);
const HELD_X = Number(process.env.DUEL_HELD_X ?? 1);
const GROUPS = process.env.DUEL_GROUPS ? new Set(process.env.DUEL_GROUPS.split(",")) : null;
const countOf = (k: Kind) => (k.group === "cheat" || k.group === "cheatTop" || k.group === "climb" ? N_CHEAT : k.group === "held" || k.group === "heldMore" || k.group === "heldTop" ? Math.round(N_HONEST * HELD_X) : N_HONEST);
// ---------------- Shards (the batch workflow): SHARD=i/N plays every N-th career and writes its scores; DUEL_MERGE=<dir> joins them ----------------

const SHARD = process.env.SHARD ? process.env.SHARD.split("/").map(Number) as [number, number] : null;
/** (pool:index -> each set's scores, from the shards' files; a career the shards scored isn't scored again.) */
type ScoreRow = Pick<Scored, "levels" | "flagAt" | "how" | "checked">;
const merged = new Map<string, ScoreRow[]>();
if (process.env.DUEL_MERGE) {
  const dir = process.env.DUEL_MERGE.replace(/\/?$/, "/");
  for (const f of readdirSync(dir).filter((x) => x.endsWith(".json")))
    for (const [key, rows] of Object.entries(JSON.parse(readFileSync(dir + f, "utf8")) as Record<string, ScoreRow[]>)) merged.set(key, rows);
  console.log(`merged ${merged.size} careers' scores from ${dir}`);
}
const careerKey = new WeakMap<Career, string>();
/** A pool's careers in order (only this shard's with SHARD; the merge regenerates all of them, which is cheap, and reads their scores). */
const careers = (kinds: Kind[], shape: Shape = "long") => {
  let idx = 0;
  const out: Career[] = [];
  for (const k of kinds)
    for (let j = 0; j < countOf(k); j++, idx++) {
      if (SHARD && idx % SHARD[1] !== SHARD[0]) continue;
      seedCareer(shape, idx);
      const c = career(k, shape);
      careerKey.set(c, `${shape}:${idx}`);
      out.push(c);
    }
  return out;
};
const all = careers(KINDS.filter((k) => !GROUPS || GROUPS.has(k.group)));
const shortKinds = KINDS.filter((k) => k.name === NEW_ENGINE || k.name === "Engine every move, settled at 1500" || k.name === "Engine on 30% of moves, settled at 1500" || (k.group === "held" && k.start === "settled"));
const mixKinds = KINDS.filter((k) => k.name === NEW_ENGINE || k.name.startsWith("Engine every move, settled") || k.group === "held");
console.log(`careers played in ${Math.round((Date.now() - t0) / 1000)} s`);

// ---------------- The engine user's chances against the judge, fitted (duel.cheat) ----------------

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
const cheatData: { x: number[]; o: number }[] = [];
for (const c of all.filter((s) => s.kind.name.startsWith("Engine every move")))
  for (const g of c.games)
    for (const m of g.moves)
      if (duelSkip(m) === null) cheatData.push({ x: [1, m.gap !== null && m.gap >= D.hardGap ? 1 : 0, m.near >= 2 ? 1 : 0], o: duelOutcome(m) });
// (No engine users played (DUEL_GROUPS): the settings' own.)
const cheatBest = cheatData.length ? irls(cheatData.map((d) => ({ x: d.x, y: d.o === 0 ? 1 : 0 }))) : [...D.cheat.best];
const cheatGood = cheatData.length ? irls(cheatData.map((d) => ({ x: d.x, y: d.o <= 1 ? 1 : 0 }))) : [...D.cheat.good];
const cheatProfile = [0, 1, 2].map((o) => cheatData.filter((d) => d.o === o).length / cheatData.length);
console.log(`fitted cheat: { best: ${JSON.stringify(cheatBest)}, good: ${JSON.stringify(cheatGood)} }; profile ${cheatProfile.map((x) => x.toFixed(3)).join(" / ")}`);
// (The same against the engine server's check: the engine users' games past Maia's range as it reads them; `duel.cheatServer`.)
const serverData: { x: number[]; o: number }[] = [];
for (const c of all.filter((s) => s.kind.name.startsWith("Engine every move")))
  for (const g of c.server)
    for (const m of g?.moves ?? []) if (duelSkip(m) === null) serverData.push({ x: [1, m.gap !== null && m.gap >= D.hardGap ? 1 : 0, m.near >= 2 ? 1 : 0], o: duelOutcome(m) });
const serverBest = serverData.length ? irls(serverData.map((d) => ({ x: d.x, y: d.o === 0 ? 1 : 0 }))) : [...D.cheatServer.best];
const serverGood = serverData.length ? irls(serverData.map((d) => ({ x: d.x, y: d.o <= 1 ? 1 : 0 }))) : [...D.cheatServer.good];
const serverProfile = [0, 1, 2].map((o) => serverData.filter((d) => d.o === o).length / Math.max(1, serverData.length));
console.log(`fitted cheatServer: { best: ${JSON.stringify(serverBest)}, good: ${JSON.stringify(serverGood)} }; profile ${serverProfile.map((x) => x.toFixed(3)).join(" / ")} (${serverData.length} moves)`);
if (process.env.DUEL_FIT) process.exit(0);

// ---------------- The information per move: v1 against v2 ----------------

/** The mean evidence a counted move carries (log of the engine user's chance over the person's), v1's model and the human-move check. */
function information(subs: Career[], d: DuelSettings = D): { v1: number; v2: number; n: number } {
  let v1 = 0;
  let v2 = 0;
  let n = 0;
  for (const c of subs) {
    const st = duelStrengths(c.games.slice(0, 10));
    c.games.slice(0, 10).forEach((g, i) => {
      for (const m of g.moves) {
        if (duelSkip(m) !== null) continue;
        v1 += duelMoveEvidence(m, st[i]!).evidence;
        v2 += Math.log(duelMoveRatio(m, duelGameLevel(g, d), d).ratio);
        n++;
      }
    });
  }
  return { v1: v1 / n, v2: v2 / n, n };
}

if (process.env.DUEL_DIAG) {
  const dd = process.env.DUEL_DIAG.includes("=") ? withSet(process.env.DUEL_DIAG) : D;
  const q = (xs: number[], f: number) => xs[Math.min(xs.length - 1, Math.floor(f * xs.length))]!;
  for (const k of KINDS) {
    const subs = all.filter((c) => c.kind === k);
    const ev = subs.flatMap((s) => s.games.map((g) => duelFastGame(g, dd).evidence)).sort((a, b) => a - b);
    const g1 = subs.map((s) => duelFastGame(s.games[0]!, dd).evidence).sort((a, b) => a - b);
    const run5 = subs.map((s) => duelLevel(s.games.slice(0, 5), s.ratings[4]!, 4 * HOUR + 1, dd).signals.verified).sort((a, b) => a - b);
    const inf = information(subs.slice(0, 50), dd);
    console.log(`${k.name.slice(0, 44).padEnd(44)} game ev med ${q(ev, 0.5).toFixed(1)} p99 ${q(ev, 0.99).toFixed(1)} p99.9 ${q(ev, 0.999).toFixed(1)} max ${ev.at(-1)!.toFixed(1)} | g1 p10 ${q(g1, 0.1).toFixed(1)} med ${q(g1, 0.5).toFixed(1)} | 5 games med ${q(run5, 0.5).toFixed(1)} p99 ${q(run5, 0.99).toFixed(1)} max ${run5.at(-1)!.toFixed(1)} | v1 ${inf.v1.toFixed(2)} v2 ${inf.v2.toFixed(2)}`);
  }
  process.exit(0);
}

if (process.env.DUEL_COMPOSITE) {
  // The composite null: a person at the level, or `delta` stronger, whichever explains the moves better (sim diagnostics only).
  const [deltaS, blendS] = process.env.DUEL_COMPOSITE.split(",");
  const delta = Number(deltaS);
  const dd = withSet(`human.blend=${blendS ?? D.human.blend}`);
  const q = (xs: number[], f: number) => [...xs].sort((a, b) => a - b)[Math.min(xs.length - 1, Math.floor(f * xs.length))]!;
  const gameEv = (c: Career, i: number) => {
    const g = c.games[i]!;
    const level = duelGameLevel(g, dd);
    const counted = g.moves.filter((m) => duelSkip(m) === null);
    const rs = counted.map((m) => duelMoveRatio(m, level, dd));
    let lift = 0;
    for (const m of counted) {
      const pl = c.played[i]!.moves.find((x) => x.pos.ply === m.ply && x.move === m.move)!;
      const hi = humanAt(pl.pos, level + delta, m.move);
      const o = duelOutcome(m);
      const lo = duelHumanClasses(m, level, dd);
      const up = duelHumanClasses({ ...m, human: hi.human }, level + delta, dd);
      lift += Math.log(up[o]! / lo[o]!);
    }
    return { rs, lift };
  };
  for (const k of KINDS) {
    const subs = all.filter((c) => c.kind === k).slice(0, 80);
    const one: number[] = [];
    const five: number[] = [];
    for (const c of subs) {
      const per = c.games.slice(0, 10).map((_, i) => gameEv(c, i));
      for (const x of per) one.push(Math.max(0, duelMixture(x.rs).evidence - Math.max(0, x.lift)));
      const f = per.slice(0, 5);
      five.push(Math.max(0, duelMixture(f.flatMap((x) => x.rs)).evidence - Math.max(0, f.reduce((t, x) => t + x.lift, 0))));
    }
    console.log(`${k.name.slice(0, 44).padEnd(44)} game med ${q(one, 0.5).toFixed(1)} p99 ${q(one, 0.99).toFixed(1)} max ${q(one, 1).toFixed(1)} | 5 games med ${q(five, 0.5).toFixed(1)} p90 ${q(five, 0.9).toFixed(1)} max ${q(five, 1).toFixed(1)}`);
  }
  process.exit(0);
}

// ---------------- Threshold sets ----------------

function withSet(spec: string, base: DuelSettings = D): DuelSettings {
  const d = JSON.parse(JSON.stringify(base)) as Record<string, unknown>;
  // (Split on commas outside brackets: a value can be a table, `above.watch=[[1,15],[2,17]]`.)
  const kvs: string[] = [""];
  let depth = 0;
  for (const ch of spec) {
    depth += ch === "[" ? 1 : ch === "]" ? -1 : 0;
    if (ch === "," && depth === 0) kvs.push("");
    else kvs[kvs.length - 1] += ch;
  }
  for (const kv of kvs.filter(Boolean)) {
    const [path, value] = kv.split("=");
    const keys = path!.split(".");
    let o = d as Record<string, unknown>;
    for (const k of keys.slice(0, -1)) o = o[k] as Record<string, unknown>;
    o[keys.at(-1)!] = value!.startsWith("[") ? JSON.parse(value!) : Number(value);
  }
  return d as unknown as DuelSettings;
}
const SETS: { name: string; d: DuelSettings }[] = process.env.DUEL_ONLY ? [] : [{ name: "settings.ts", d: D }];
for (const s of (process.env.DUEL_SETS ?? "").split(";").filter(Boolean)) {
  const [name, spec] = s.split(":");
  SETS.push({ name: name!, d: withSet(spec ?? "") });
}

const per1000 = (x: number) => (x === 0 ? "0" : (1000 * x).toFixed(1));
const pct = (x: number) => `${(100 * x).toFixed(x < 0.1 && x > 0 ? 1 : 0)}%`;
/** The share of a group flagged for review within their first `k` games. */
const within = (subs: Scored[], k: number) => subs.filter((s) => s.flagAt >= 0 && s.flagAt < k).length / subs.length;
const watchWithin = (subs: Scored[], k: number) => subs.filter((s) => rankOf[s.levels[Math.min(k, s.levels.length) - 1]!] >= 1).length / subs.length;
const median = (xs: number[]) => (xs.length ? [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)]! : NaN);
const quant = (xs: number[], f: number) => (xs.length ? [...xs].sort((a, b) => a - b)[Math.min(xs.length - 1, Math.floor(f * xs.length))]! : NaN);
function gamesTo(subs: Scored[]): string {
  const at = subs.filter((s) => s.flagAt >= 0).map((s) => s.flagAt + 1);
  return at.length ? `${median(at)}` : "–";
}
/** The rating a climber gained before their review (from their rating before game 1). */
const gained = (s: Scored) => (s.flagAt >= 0 ? s.pre[s.flagAt]!.r - s.pre[0]!.r : NaN);

const byKind = (subs: Scored[]) => {
  const m = new Map<Kind, Scored[]>();
  for (const s of subs) m.set(s.kind, [...(m.get(s.kind) ?? []), s]);
  return m;
};
const score = (subs: Career[], d: DuelSettings) => {
  const si = SETS.findIndex((s) => s.d === d);
  return subs.map((c): Scored => {
    const row = si >= 0 ? merged.get(careerKey.get(c) ?? "")?.[si] : undefined;
    return row ? { ...c, ...row } : levels(c, d);
  });
};

// (A shard: score its careers in every pool with every set, write them, stop. The merge reads them back above.)
if (SHARD) {
  const rows: Record<string, ScoreRow[]> = {};
  const short = process.env.DUEL_GRID ? [] : careers(shortKinds, "short");
  const mix = process.env.DUEL_GRID ? [] : careers(mixKinds, "mix");
  for (const c of [...all, ...short, ...mix]) {
    const key = careerKey.get(c)!;
    // (The short games and the mix are read with the first set only.)
    rows[key] = (key.startsWith("long:") ? SETS : SETS.slice(0, 1)).map((s) => {
      const { levels: lv, flagAt, how, checked } = levels(c, s.d);
      return { levels: lv, flagAt, how, checked };
    });
  }
  const file = process.env.DUEL_SHARD_OUT ?? `${root}reports/fairplay-duel-shard-${SHARD[0]}.json`;
  writeFileSync(file, JSON.stringify(rows));
  console.log(`shard ${SHARD[0]}/${SHARD[1]}: ${Object.keys(rows).length} careers scored in ${Math.round((Date.now() - t0) / 1000)} s -> ${file}`);
  process.exit(0);
}
/** Honest flags per 1,000 within their career (30 games, an improver's 100), for a group. */
function honestRate(scored: Scored[], group: Kind["group"]): { rate: number; worst: number; worstName: string; fast: number } {
  const g = scored.filter((s) => s.kind.group === group);
  let worst = 0;
  let worstName = "";
  for (const [k, subs] of byKind(g)) {
    const r = within(subs, subs[0]!.games.length);
    if (r > worst) {
      worst = r;
      worstName = k.name;
    }
  }
  return { rate: g.filter((s) => s.flagAt >= 0).length / g.length, worst, worstName, fast: g.filter((s) => s.how === "fast").length / g.length };
}

if (process.env.DUEL_GRID) {
  for (const set of SETS) {
    const sc = score(all, set.d);
    const bk = byKind(sc);
    const get = (name: string) => [...bk.entries()].find(([k]) => k.name === name)?.[1];
    const has = (g: Kind["group"]) => sc.some((x) => x.kind.group === g);
    const parts: string[] = [];
    if (has("held")) {
      const held = honestRate(sc, "held");
      const n = sc.filter((x) => x.kind.group === "held").length;
      const how = (["fast", "games"] as const).map((w) => `${w} ${per1000(sc.filter((x) => x.kind.group === "held" && x.how === w).length / n)}`).join("/");
      parts.push(`held ${per1000(held.rate)} of ${n} (worst ${per1000(held.worst)}; ${how}; watch ${per1000(sc.filter((x) => x.kind.group === "held" && x.levels.at(-1) !== "none").length / n)})`);
    }
    for (const [k, g] of bk) if (k.group === "heldMore" || k.group === "heldTop") parts.push(`${k.name.replace("Stockfish's limited strength ", "").replace(" (held out)", "").slice(0, 40)} ${per1000(within(g, g[0]!.games.length))} (w ${per1000(watchWithin(g, g[0]!.games.length))}, srv ${(g.reduce((t, x) => t + x.checked, 0) / g.length).toFixed(2)})`);
    if (has("honest")) parts.push(`people ${per1000(honestRate(sc, "honest").rate)}`);
    if (has("stress")) parts.push(`stress ${per1000(honestRate(sc, "stress").rate)}`);
    const rate = (name: string, n: number) => {
      const g = get(name);
      return g ? pct(within(g, n)) : "–";
    };
    if (has("cheat")) {
      parts.push(`every move after 1: new ${rate(NEW_ENGINE, 1)} ${FAST_RATINGS.map((r) => `${r} ${rate(`Engine every move, settled at ${r}`, 1)}`).join(" ")}`);
      parts.push(`within 5: ${FAST_RATINGS.map((r) => `${r} ${rate(`Engine every move, settled at ${r}`, 5)}`).join(" ")}`);
      parts.push(`30% within 5/30: ${PART_RATINGS.map((r) => `${r} ${rate(`Engine on 30% of moves, settled at ${r}`, 5)}/${rate(`Engine on 30% of moves, settled at ${r}`, 30)}`).join(" ")}; 40% ${rate("Engine on 40% of moves, settled at 1500", 5)}/${rate("Engine on 40% of moves, settled at 1500", 30)}; crit ${rate("Engine at critical moments only (where a person at their level goes wrong), settled at 1500", 5)}`);
    }
    if (has("cheatTop"))
      for (const k of KINDS.filter((x) => x.group === "cheatTop")) {
        const g = get(k.name)!;
        parts.push(`${k.name.replace("Engine every move, ", "").replace("settled at ", "").replace(" (where a person at their level goes wrong)", "")} ${[1, 2, 3, 5, 10, 30].map((n) => pct(within(g, n))).join("/")} (w5 ${pct(watchWithin(g, 5))}, srv ${pct(g.filter((x) => x.how === "server").length / g.length)})`);
      }
    for (const k of KINDS.filter((x) => x.group === "climb")) {
      const g = get(k.name);
      if (g) parts.push(`${k.name.split(":")[0]} ${pct(within(g, LONG_GAMES))} +${Math.round(median(g.map(gained).filter((x) => !Number.isNaN(x))))} (w ${pct(watchWithin(g, LONG_GAMES))})`);
    }
    console.log(`${set.name}: ${parts.join(" | ")}`);
  }
  process.exit(0);
}

// ---------------- The report ----------------

const set = SETS[0]!;
const sc = score(all, set.d);
const bk = byKind(sc);
const lines: string[] = [];
const out = (s = "") => lines.push(s);
const H = D.human;
const HELD_1500 = "Stockfish's limited strength at 1500, settled (held out)";
const inf1500 = information(all.filter((c) => c.kind.name === "Engine every move, settled at 1500").slice(0, 100));
const infHonest = information(all.filter((c) => c.kind.name === HELD_1500).slice(0, 100));
const hIn = honestRate(sc, "honest");
const hHeld = honestRate(sc, "held");
const hStress = honestRate(sc, "stress");
const nHeld = sc.filter((s) => s.kind.group === "held").length;
const g = (name: string) => [...bk.entries()].find(([k]) => k.name === name)![1];
const careerOf = (x: Scored[]) => x[0]!.games.length;
/** A held-out row's reviews and watches per 1,000 over its career. */
const heldRow = (name: string) => {
  const x = g(name);
  return `${per1000(within(x, careerOf(x)))} reviewed (${per1000(watchWithin(x, careerOf(x)))} at watch)`;
};
const IMPROVE_FAST = "Stockfish's limited strength improving 1300 to 1800 over 50 games, then on (held out)";
const IMPROVE_SLOW = "Stockfish's limited strength improving 1500 to 1800 over 100 games (held out)";
const RETURNING = "Stockfish's limited strength at 1800 on an account settled at 1400 (held out: a returning player)";
const SEEDED_HELD = [[2000, 2100]].map(([seed, l]) => ({ seed: seed!, l: l!, name: `Stockfish's limited strength at ${l} on a new account seeded at ${seed} (held out)` }));
const CRIT = "Engine at critical moments only (where a person at their level goes wrong), settled at 1500";
const SECOND = "The engine's 2nd or 3rd choice every move, settled at 1500";

out("# Fair play in ranked 1 v 1: simulated engine users and honest players (v3: past Maia's range, and part-timers)");
out();
out(`Generated by \`packages/sim/scripts/fairplay-duel-sim.ts\` (${Math.round(N_HONEST * HELD_X).toLocaleString("en-US")} held-out people of each kind, ${N_HONEST.toLocaleString("en-US")} of each other honest kind, ${N_CHEAT.toLocaleString("en-US")} engine users of each type; ${GAMES} ranked games each, ${LONG_GAMES} for climbers and improvers). Every game is checked and scored by the server's own code (core \`duel-fairplay.ts\`, \`FAIRPLAY.duel\` in settings.ts). The decisions: \`docs/decisions/2026-12-01-duel-detection-v2.md\`, \`docs/decisions/2026-12-01-duel-detection-top.md\`.`);
out();
const at0 = lines.length;
out("## How it's simulated");
out();
out(`- **Positions:** the fair-play bank (\`fairplay-bank.ts\`, ${positions.length.toLocaleString("en-US")} positions in ${bankGames.length} games), each judged by the browser engine's search at the game's budget (top 8 and any other move picked): what both players' devices run on a finished game. A game joins one side of a bank game to the moves after the book of another's: about 24 counted moves a side, a real blitz game's.`);
out(`- **The honest number** is the **held-out** one: people who pick as Stockfish's own limited strength does (\`src/skill.ts\`, v1's honest players), another model of people than Maia, the one that scores them, so it measures how the check behaves when people don't play like Maia (real people don't, each in their own way). The bars are set on the held-out people at a steady level, settled and new. The other held-out rows are people improving, returning stronger than their rating, and playing past Maia's range (2400 to 2800, settled or new accounts seeded high: the honest number for the \`above\` bars). **People drawn from Maia** are listed last and never as the honest number: Maia scoring its own picks reads them as people by construction (a model's own samples read as its own), so their 0 is circular. **Stress cases:** Maia's likeliest move every time, Maia's people far from their rating.`);
out(`- **The human-move check** prices every counted move as our residents' program will: Maia's chances for a person at the game's level, summed over the judge's scored moves near the engine's best and good (the sim reads Maia at the nearest 100; the program reads it at the exact level). The level is who they were going in (core \`duelAnchor\`): the lower of their rating now plus ${H.anchor.rdTimes} deviations and their rating ${H.anchor.games} games before (plus its ${H.anchor.rdTimes} deviations then) plus ${H.anchor.growth}; a new account's 1500 ± 350 reads as a 2200. Past ${H.levelMax} (Maia's range, decided with a settled deviation: from about 2380, a new account seeded high from other modes too) the game is read at ${H.levelMax} and only its own bars read it (below, "Past Maia's range"). A game read below the top of their rating, held down by their rating ${H.anchor.games} games before (an improver's, or a returning player's), counts toward a watch only.`);
out(`- **Engine users** copy a stronger engine than the judge (the bank's full-network engine at 1M nodes, its top move 85% of the time, else its second), as a real cheater's app is never our judge: near the judge's best ${pct(cheatProfile[0]!)} of the time, good ${pct(cheatProfile[1]!)}, a mistake ${pct(cheatProfile[2]!)} (fitted here: \`duel.cheat\` best ${JSON.stringify(cheatBest)}, good ${JSON.stringify(cheatGood)}; in settings ${JSON.stringify(D.cheat.best)}, ${JSON.stringify(D.cheat.good)}). Their own moves are Maia's at their level.`);
out(`- **The engine server past Maia's range:** its check (the full network at ${FAIRPLAY.deep.nodes.toLocaleString("en-US")} nodes over every legal move) is emulated on the bank's counted positions (\`fairplay-duel-deep.ts\`: Stockfish 19's WebAssembly build at the same nodes over the moves anyone here plays or Maia prices; the server runs 17.1 natively, so its numbers differ in detail). Engine users are near its best ${pct(serverProfile[0]!)} of the time, good ${pct(serverProfile[1]!)}, a mistake ${pct(serverProfile[2]!)} (fitted: \`duel.cheatServer\` best ${JSON.stringify(serverBest)}, good ${JSON.stringify(serverGood)}; in settings ${JSON.stringify(D.cheatServer.best)}, ${JSON.stringify(D.cheatServer.good)}). Their engine is the same family as the emulated server (Stockfish's full network), so a real cheater's engine agrees with ours less than this: the catch past the range is the optimistic side; held-out people's numbers don't depend on it. Once a player past the range is at watch, the games the verdict names (\`deepFirst\`, the newest ${D.above.serverGames}) and every later game are read as its check reads them, each assumed checked before their next game (production sends them at tier 0; the schedule takes a side in about 45 minutes, and 1 v 1's ${D.server.daily} searches a day are about ${(D.server.daily / 100).toFixed(1)} sides). Within the range the server isn't modeled: the devices' numbers stand, as in the reports before.`);
out(`- **Results and ratings:** each game's result is drawn from Elo's expected score between the player's strength that game and an honest opponent paired within 150 of their rating (10% draws between equals); the hidden rating moves by Glicko-1. An engine user's strength is an assumption: ${ENGINE} on every move; their own plus that share of the way to ${ENGINE} on part of them; a climber's 1200 + 2000 × its share.`);
out(`- **Flagged** below is review (a person decides; their rank held), all detection does in 1 v 1. Three ways there: **the fast path** (one game's evidence ${D.fast.one}+ over ${D.fast.minCounted}+ agreed counted moves, or the newest two in a row ${D.fast.two}+); **past Maia's range**, their own bars (below); **over the games** (the strongest run of the newest ${D.windowGames}: evidence ${D.levels.evidenceMin} and ${D.levels.review} of the evidence's points, ${D.minGames}+ games). Accuracy, results, the climb's points and the look-back raise a watch only (a person weighs them on the case page), so the look-back isn't read here: a career here never falls back from a watch. **Watch** is from ${D.levels.watch} points with ${D.levels.watchEvidence} evidence.`);
out("- **Clock use** isn't simulated: there are no real 1 v 1 times here, honest or not, to show it separates (below).");
out();

out("## Honest players: reviews per 1,000");
out();
out(`| Person | Group | Review within 10 games | Within their career | Of them by the fast path | Of them past Maia's range | Watch within their career | Rating at the end (median) |`);
out("| --- | --- | --- | --- | --- | --- | --- | --- |");
const groupName: Record<string, string> = { held: "held out, steady", heldMore: "held out", heldTop: "held out, past Maia's range", honest: "Maia's own (circular)", stress: "stress" };
for (const grp of ["held", "heldMore", "heldTop", "stress", "honest"] as const)
  for (const [k, x] of bk) {
    if (k.group !== grp) continue;
    const n = careerOf(x);
    out(`| ${k.name}${n !== GAMES ? ` (${n} games)` : ""} | ${groupName[grp]} | ${per1000(within(x, 10))} | ${per1000(within(x, n))} | ${per1000(x.filter((s) => s.how === "fast").length / x.length)} | ${per1000(x.filter((s) => s.how === "above" || s.how === "server").length / x.length)} | ${per1000(watchWithin(x, n))} | ${Math.round(median(x.map((s) => s.ratings.at(-1)!)))} |`);
  }
out();
out(`Held out, steady (Stockfish's limited strength at 1500 to 2100, settled and new): **${per1000(hHeld.rate)} per 1,000** reviewed within ${GAMES} games (${nHeld.toLocaleString("en-US")} people; the worst kind ${per1000(hHeld.worst)}). Stress cases: ${per1000(hStress.rate)} (the worst ${per1000(hStress.worst)}: ${hStress.worstName}). People drawn from Maia: ${per1000(hIn.rate)}, circular as said above.`);
out();

out("## Engine users: flagged for review within N games");
out();
out("| Engine user | After 1 | 2 | 3 | 5 | 10 | 30 | Median games | Watch within 5 | By the fast path | By the engine server's check |");
out("| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |");
for (const [k, x] of bk) {
  if (k.group !== "cheat" && k.group !== "cheatTop") continue;
  out(`| ${k.name} | ${[1, 2, 3, 5, 10, 30].map((n) => pct(within(x, n))).join(" | ")} | ${gamesTo(x)} | ${pct(watchWithin(x, 5))} | ${pct(x.filter((s) => s.how === "fast").length / x.length)} | ${pct(x.filter((s) => s.how === "server").length / x.length)} |`);
}
out();
// Past Maia's range (Dec 1, top players).
const tops = [...bk.entries()].filter(([k]) => k.group === "heldTop");
const topNames = TOP_RATINGS.map((r) => `Engine every move, settled at ${r}`);
const topCheats = [...bk.entries()].filter(([k]) => k.group === "cheatTop");
const tbl = (t: readonly (readonly [number, number])[]) => t.map(([k, b]) => `${b} over ${k === 1 ? "one game" : `${k} in a row`}`).join(", ");
out("## Past Maia's range");
out();
out(`A player whose rating plus 2 settled deviations is past ${H.levelMax} (about 2380) is measured against a weaker person than they are, so an honest player's evidence grows with their games there (held-out people at 2700 read about ${Math.round(median(g("Stockfish's limited strength at 2700, settled (held out)").map((s) => s.games.reduce((t, x) => t + duelFastGame(x).agreed, 0) / s.games.length)) * 10) / 10} a game on the devices' numbers). Their games count only toward their own bars, the newest of them in a row, their agreed moves together: a review from ${tbl(D.above.review)} on the devices' numbers; from ${tbl(D.above.server)} when the engine server checked every game of the run; a watch from ${tbl(D.above.watch)}, and at watch the newest ${D.above.serverGames} of those games go to the engine server first. #1120 had one game's bars only (a review from 16): engine users on every move settled at 2400 were reviewed 3% after game 1, 6% within 5 games and 13% within 30.`);
out();
out("| Held-out person | Reviewed within 30 games (per 1,000) | Of them on the engine server's check | At watch (per 1,000) | Games the engine server checked a person (mean) | People it checked any (per 1,000) |");
out("| --- | --- | --- | --- | --- | --- |");
for (const [k, x] of tops) out(`| ${k.name.replace(" (held out)", "")} | ${per1000(within(x, careerOf(x)))} | ${per1000(x.filter((s) => s.how === "server").length / x.length)} | ${per1000(watchWithin(x, careerOf(x)))} | ${(x.reduce((t, s) => t + s.checked, 0) / x.length).toFixed(2)} | ${per1000(x.filter((s) => s.checked > 0).length / x.length)} |`);
out();
out("| Engine user | After 1 | 2 | 3 | 5 | 10 | 30 | Watch within 2 | Games the engine server checked before the review (median) |");
out("| --- | --- | --- | --- | --- | --- | --- | --- | --- |");
for (const [k, x] of topCheats) {
  const before = x.filter((s) => s.flagAt >= 0).map((s) => s.checked);
  out(`| ${k.name} | ${[1, 2, 3, 5, 10, 30].map((n) => pct(within(x, n))).join(" | ")} | ${pct(watchWithin(x, 2))} | ${before.length ? median(before) : "–"} |`);
}
out();
const topHonest = tops.flatMap(([, x]) => x);
out(`Held out past the range: **${per1000(topHonest.filter((s) => s.flagAt >= 0).length / topHonest.length)} per 1,000** reviewed within 30 games (${topHonest.length.toLocaleString("en-US")} people; the worst kind ${per1000(Math.max(...tops.map(([, x]) => within(x, careerOf(x)))))}), ${per1000(topHonest.filter((s) => watchWithin([s], careerOf([s])) > 0).length / topHonest.length)} at watch; the engine server checked ${(topHonest.reduce((t, s) => t + s.checked, 0) / topHonest.length).toFixed(2)} of each one's games on average. Engine users on every move settled at 2400 to 2700: ${topNames.map((n) => `${n.replace("Engine every move, settled at ", "")} ${pct(within(g(n), 5))}`).join(", ")} reviewed within 5 games. A cheater playing faster than the engine server checks (1 v 1's ${D.server.daily} searches a day are about ${(D.server.daily / 100).toFixed(1)} sides, shared with disputes and reports) waits for it: the review comes in days, not games.`);
out();
out("## Climbers: flagged, and the rating they gained first");
out();
out(`| Climber | Flagged within 10 | 30 | ${LONG_GAMES} | Median games | Rating gained before the flag: median (90th percentile) | Watch within ${LONG_GAMES} | Rating after ${LONG_GAMES} unflagged (median) |`);
out("| --- | --- | --- | --- | --- | --- | --- | --- |");
for (const [k, x] of bk) {
  if (k.group !== "climb") continue;
  const gains = x.map(gained).filter((v) => !Number.isNaN(v));
  const free = x.filter((s) => s.flagAt < 0).map((s) => s.ratings.at(-1)!);
  out(`| ${k.name} | ${pct(within(x, 10))} | ${pct(within(x, 30))} | ${pct(within(x, LONG_GAMES))} | ${gamesTo(x)} | ${gains.length ? `+${Math.round(median(gains))} (+${Math.round(quant(gains, 0.9))})` : "–"} | ${pct(watchWithin(x, LONG_GAMES))} | ${free.length ? Math.round(median(free)) : "–"} |`);
}
out();

// Short games and the mix (held-out people as the honest ones).
const shortSc = score(careers(shortKinds, "short"), set.d);
const mixSc = score(careers(mixKinds, "mix"), set.d);
out("## Short games, and the mix (missing plies, one device alone)");
out();
out("Short: one bank game (about 12 counted moves a side, a quick win or a resignation). The mix (the review of #1120, S6): lengths vary (12 to 36 counted moves), in 15% of games the other device stopped partway (their last 40% never scored: the fast path reads what's left, and asks the engine server first when the rest could cross its bar), in 15% their own device never scored (every move from the other device alone: toward a watch only). Nothing here is checked by the engine server afterwards. The honest people are the held-out ones.");
out();
out("| Kind | Short: after 1 | 3 | 10 | Mix: after 1 | 3 | 10 |");
out("| --- | --- | --- | --- | --- | --- | --- |");
const sk = byKind(shortSc);
const mk = byKind(mixSc);
for (const k of KINDS) {
  const a = sk.get(k);
  const m = mk.get(k);
  if (!a && !m) continue;
  const honest = k.group === "held";
  const f = (x: Scored[] | undefined, n: number) => (x ? (honest ? `${per1000(within(x, n))}‰` : pct(within(x, n))) : "–");
  out(`| ${k.name} | ${f(a, 1)} | ${f(a, 3)} | ${f(a, 10)} | ${f(m, 1)} | ${f(m, 3)} | ${f(m, 10)} |`);
}
const shortH = honestRate(shortSc, "held");
const mixH = honestRate(mixSc, "held");
out();
out(`Held-out people: short games ${per1000(shortH.rate)} per 1,000 within ${GAMES} (settled); the mix ${per1000(mixH.rate)} (the worst kind ${per1000(mixH.worst)}). ‰: per 1,000.`);
out();
// Part-timers: what their 30 games read as, beside held-out people's (the brief's question: what separates them over many games?).
const PART_KINDS = [HELD_1500, "Stockfish's limited strength at 1800, settled (held out)", "Stockfish's limited strength at 2100, settled (held out)", ...[0.2, 0.3, 0.4].map((x) => `Engine on ${100 * x}% of moves, settled at 1500`), "Engine on 30% of moves, settled at 1800", ...[0.2, 0.3, 0.4].map((x) => `Engine on ${100 * x}% of moves, settled at 2100`)];
out("## Part-timers: what their games read as, beside honest people's");
out();
out(`Over their ${GAMES} games together (agreed moves, within the range, not anchored): the engine share the mixture reads, its evidence, the share read game by game (each game's own p) and how much it varies, against held-out people. A part-timer at 30% reads as an engine's on about as many moves as a held-out person a few hundred points stronger does: the held-out model is Stockfish with a random push away from its best, which is what a part-timer's moves look like too. Median, with the 90th percentile in brackets.`);
out();
out("| Kind | Engine share over the 30 games | Evidence over the 30 games | Each game's share (median of their games) | Its spread (each game's evidence, standard deviation) | Reviewed within 30 |");
out("| --- | --- | --- | --- | --- | --- |");
for (const name of PART_KINDS) {
  const x = g(name);
  const rows = x.map((c) => {
    const rs = c.games.slice(0, GAMES).map((gm) => duelRatios(gm).filter((r) => !r.alone && !r.above && !r.anchored));
    const all = duelMixture(rs.flat());
    const ps = rs.map((r) => duelMixture(r).p).sort((a, b) => a - b);
    const ev = rs.map((r) => duelMixture(r).evidence);
    const mean = ev.reduce((a, b) => a + b, 0) / ev.length;
    return { p: all.p, e: all.evidence, gp: ps[Math.floor(ps.length / 2)]!, sd: Math.sqrt(ev.reduce((a, b) => a + (b - mean) ** 2, 0) / ev.length) };
  });
  const mq = (f: (r: (typeof rows)[number]) => number, digits: number) => `${median(rows.map(f)).toFixed(digits)} [${quant(rows.map(f), 0.9).toFixed(digits)}]`;
  out(`| ${name} | ${mq((r) => r.p, 2)} | ${mq((r) => r.e, 1)} | ${mq((r) => r.gp, 2)} | ${mq((r) => r.sd, 1)} | ${x[0]!.kind.group === "held" ? `${per1000(within(x, GAMES))}‰` : pct(within(x, GAMES))} |`);
}
out();
out("Also measured, with probe runs on careers drawn the same way (not in this script): a longer window (the newest 20, 30 or 50 games together) reviews 30% part-timers at most 5% of the time within 30 games at a bar where held-out people at 1800 and 2100 are reviewed 20 to 30 per 1,000; a stronger person as the honest explanation (the moves read against a person 100 to 600 above their level, whichever fits best) separates 30% at 1500 from held-out people at 1500 but reads held-out people at 2100 as part-timers more often than 30% part-timers at 2100; critical-moment selectivity is no higher for a random part-timer than for a held-out person. The engine server's check, if it checked every game, would review 40% at 1500 about half the time within 30 games with held-out people at about 3 per 1,000, and 30% about 5%: its budget reaches a few sides a day, so only a watch can send a player's games there.");
out();
out("## What one move tells: v1 against the human-move check");
out();
out(`The mean evidence one counted move carries (the log of an engine user's chance of it over a person's), over the first 10 games: an engine user on every move settled at 1500, **v1 ${inf1500.v1.toFixed(2)} nats a move, v2 ${inf1500.v2.toFixed(2)}** (${(inf1500.v2 / Math.max(0.01, inf1500.v1)).toFixed(1)} times; ${inf1500.n.toLocaleString("en-US")} moves). A held-out person at 1500: v1 ${infHonest.v1.toFixed(2)}, v2 ${infHonest.v2.toFixed(2)} (negative: their moves point away from an engine). v1 read each move as near the best, good or a mistake against a fitted honest player; v2 asks how likely a person at that level is to play a move like it in this very position.`);
out();
out("## Clock use");
out();
out("Not scored. The brief: add it only if time against critical moments is shown to separate in the data we have. The sim has no clock, and the data we have of real 1 v 1 games (each move's time on the game's row) has no known engine users to compare with; 1 v 1 doesn't mark premoves either (ranked.md). So the case page shows it for a person instead: each move's time beside whether it was a critical moment, and the median time on critical moments against the rest. Revisit once cleared and confirmed cases give both kinds.");
out();
out("## What this can't tell");
out();
out("- Real people aren't Maia, and they aren't Stockfish's limited strength either. The held-out rows say how the check behaves when people play unlike the model that scores them; real people's misfit could be larger or smaller. Refit the bars from real cleared players before launch, and run this again.");
out("- People who improve, and players returning stronger than their rating, are reviewed more often than steady players (the held-out rows above). A review holds their rank until a person looks; the reviewer's brief says what an honest improver's games look like.");
out("- The level is our hidden rating read as Maia's rating scale. Our residents play Maia at their rating in the same pool, which ties the two scales together; `human.levelMin`/`levelMax` keep it in Maia's range.");
out("- Engine users here copy a single strong engine. One that plays a weaker engine (a rating-limited bot) looks more like a stronger person.");
out("- The results model is Elo's with an assumed engine strength; real results follow clocks too.");

/** One line of catch rates for a threshold set (the director's other choice). */
function catchLine(ss: Scored[]): string {
  const b = byKind(ss);
  const get = (name: string) => [...b.entries()].find(([k]) => k.name === name)![1];
  const climbs = KINDS.filter((k) => k.group === "climb").map((k) => {
    const x = get(k.name);
    const gains = x.map(gained).filter((v) => !Number.isNaN(v));
    return `${k.name.split(":")[0]!.toLowerCase()} ${pct(within(x, LONG_GAMES))}${gains.length ? ` (after +${Math.round(median(gains))})` : ""}`;
  });
  return `every move after game 1 ${FAST_RATINGS.map((r) => `${r} ${pct(within(get(`Engine every move, settled at ${r}`), 1))}`).join(", ")}, new ${pct(within(get(NEW_ENGINE), 1))}; within 5 ${FAST_RATINGS.slice(0, 4).map((r) => `${r} ${pct(within(get(`Engine every move, settled at ${r}`), 5))}`).join(", ")}, new ${pct(within(get(NEW_ENGINE), 5))}; 30% of moves within 5 ${PART_RATINGS.map((r) => `${r} ${pct(within(get(`Engine on 30% of moves, settled at ${r}`), 5))}`).join(", ")}, within 30 at 1500 ${pct(within(get("Engine on 30% of moves, settled at 1500"), 30))}; 40% within 30 ${pct(within(get("Engine on 40% of moves, settled at 1500"), 30))}; critical moments within 5 ${pct(within(get(CRIT), 5))}; ${climbs.join(", ")}`;
}
const others = SETS.slice(1).map((st) => ({ st, ss: score(all, st.d) }));
if (others.length) {
  out();
  out("## Other threshold sets");
  out();
  for (const { st, ss } of others) out(`- **${st.name}** (${Object.entries({ fast: st.d.fast, levels: st.d.levels }).map(([k, v]) => `${k} ${JSON.stringify(v)}`).join(", ")}): held out, steady ${per1000(honestRate(ss, "held").rate)} per 1,000 (improving 1300 to 1800 ${per1000(within(byKind(ss).get(KINDS.find((k) => k.name === IMPROVE_FAST)!)!, LONG_GAMES))}); ${catchLine(ss)}.`);
}

// The summary at the top.
const climbLine = KINDS.filter((k) => k.group === "climb").map((k) => {
  const x = g(k.name);
  const gains = x.map(gained).filter((v) => !Number.isNaN(v));
  return `${k.name.split(":")[0]!.toLowerCase()} ${pct(within(x, LONG_GAMES))} reviewed within ${LONG_GAMES} games${gains.length ? `, after +${Math.round(median(gains))} (median)` : ""}, ${pct(watchWithin(x, LONG_GAMES))} at watch`;
});
lines.splice(
  at0,
  0,
  "## In short",
  "",
  `- **Honest players (held out, the number the bars are set on):** **${per1000(hHeld.rate)} per 1,000** steady players are reviewed within ${GAMES} games (Stockfish's limited strength at 1500 to 2100, settled and new; ${nHeld.toLocaleString("en-US")} people; the worst kind ${per1000(hHeld.worst)}). People improving 1300 to 1800 in 50 games: ${heldRow(IMPROVE_FAST)} over ${LONG_GAMES} games; 1500 to 1800 in 100: ${heldRow(IMPROVE_SLOW)}. Returning at 1800 to an account settled at 1400: ${heldRow(RETURNING)}. New accounts seeded at 2000 playing at 2100: ${heldRow(SEEDED_HELD[0]!.name)}. A review is a person's look with the rank held, never a ban.`,
  `- **Past Maia's range (honest):** held-out people at ${TOP_HELD[0]} to ${TOP_HELD.at(-1)} and new accounts seeded high: ${tops.map(([k, x]) => `${k.name.replace("Stockfish's limited strength at ", "").replace(", settled (held out)", "").replace(" (held out)", "")} ${per1000(within(x, careerOf(x)))}`).join(", ")} per 1,000 reviewed within 30 games; ${per1000(topHonest.filter((s) => watchWithin([s], careerOf([s])) > 0).length / topHonest.length)} at watch, the engine server checking ${(topHonest.reduce((t, s) => t + s.checked, 0) / topHonest.length).toFixed(2)} games a person on average.`,
  `- **Past Maia's range (engine users on every move)**, reviewed after 1 / 2 / 3 / 5 / 10 games: ${topCheats.filter(([k]) => k.name.startsWith("Engine every move")).map(([k, x]) => `${k.name.replace("Engine every move, ", "").replace("settled at ", "")} ${[1, 2, 3, 5, 10].map((n) => pct(within(x, n))).join(" / ")}`).join("; ")} (#1120: 2400 3% / 3% / 3% / 6% / 7%). Most reviews come from the engine server's check of the games that raised the watch.`,
  `- **An engine user on every move** within the range is flagged for review after game 1: ${FAST_RATINGS.map((r) => `settled at ${r} ${pct(within(g(`Engine every move, settled at ${r}`), 1))}`).join(", ")}; a brand-new account ${pct(within(g(NEW_ENGINE), 1))}. Within 5 games: ${FAST_RATINGS.map((r) => `${r} ${pct(within(g(`Engine every move, settled at ${r}`), 5))}`).join(", ")}, new ${pct(within(g(NEW_ENGINE), 5))}, new accounts seeded at ${SEEDED.map((r) => `${r} ${pct(within(g(`Engine every move, a new account seeded at ${r}`), 5))}`).join(", ")}.`,
  `- **Part-time:** the engine on 30% of moves, flagged within 5 games: ${PART_RATINGS.map((r) => `at ${r} ${pct(within(g(`Engine on 30% of moves, settled at ${r}`), 5))}`).join(", ")}; within 30 at 1500 ${pct(within(g("Engine on 30% of moves, settled at 1500"), 30))}. On 20%: ${pct(within(g("Engine on 20% of moves, settled at 1500"), 30))} within 30; on 40%: ${pct(within(g("Engine on 40% of moves, settled at 1500"), 5))} within 5, ${pct(within(g("Engine on 40% of moves, settled at 1500"), 30))} within 30 (at 2100: 20% ${pct(within(g("Engine on 20% of moves, settled at 2100"), 30))}, 40% ${pct(within(g("Engine on 40% of moves, settled at 2100"), 30))}). At critical moments only: ${pct(within(g(CRIT), 5))} within 5. Its 2nd or 3rd choice: ${pct(within(g(SECOND), 30))} within 30. Nothing measured separates a 20-30% part-timer from held-out people on the devices' numbers (below, "Part-timers").`,
  `- **Climbers:** ${climbLine.join("; ")}.`,
  ...others.map(({ st, ss }) => `- **At ${st.name}:** held out, steady ${per1000(honestRate(ss, "held").rate)} per 1,000; ${catchLine(ss)}.`),
  `- **One move tells ${(inf1500.v2 / Math.max(0.01, inf1500.v1)).toFixed(1)} times what v1's did** (${inf1500.v2.toFixed(2)} nats against ${inf1500.v1.toFixed(2)} for an engine user at 1500).`,
  "",
);
writeFileSync(process.env.DUEL_OUT ?? root + "reports/fairplay-duel.md", lines.join("\n") + "\n");
console.log(`reports/fairplay-duel.md written in ${Math.round((Date.now() - t0) / 1000)} s`);
void duelHonest;
