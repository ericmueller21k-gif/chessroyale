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
 * Glicko-1 as ranked's does (core's glickoUpdate). Once a player is at watch the deep check reads their new games (and, past Maia's range,
 * the newest game there): its full-network search is emulated on the bank (fairplay-duel-deep.ts) over the group of 8 production searches
 * (core duelDeepGroup). Within Maia's range its read replaces the devices' for that game; past the range the game is read both ways, the
 * higher level standing (`above.deep`'s bars; `deep.inRange`, the #1127 review's S2).
 * Careers keep only the positions and the moves played; each game's checked moves are built when it's scored (8 GB was not enough to keep
 * them all).
 *
 *   npx tsx packages/sim/scripts/fairplay-duel-sim.ts [players=400] [games=30]
 *
 * DUEL_SETS='name:fast.one=10,above.review.start=18;…' adds threshold sets to compare; DUEL_GRID=1 prints one line a set (honest flags,
 * every-move users after game 1, part-timers within 5, climbers' gain) instead of the report. DUEL_HELD_X=3 plays three times as many
 * held-out people of each kind (the honest number the bars are set on; 10 per 1,000 is 2 people of 200). DUEL_GROUPS=held,cheat plays only
 * those groups (a quicker grid). DUEL_DIAG=1 prints each kind's one-game
 * evidence by quantile. DUEL_FIT=1 prints the engine user's fitted chances (`duel.cheat`) only. DUEL_NODEEP=1 leaves the deep check out
 * (the devices' numbers only: the floor). DUEL_NOTOP=1 leaves an anchored game unpriced at the top of their rating, so a review never
 * reads it (before Fable's point 5, Dec 2: the paired "before"). DUEL_SLOW='{"games":10}' sets the slow total's settings (that one:
 * none, the paired "before" of Fable's 1.1). DUEL_EVERY=3 plays each player's games that many days apart: a game past
 * RANKED_1V1.gamesKeepDays is cleared and read from the summary kept of it (core duelKeep).
 * DUEL_UNSCORED=1 leaves Maia's moves the judge didn't score unscored. DUEL_DIAG2=<ply> prints,
 * past Maia's range, each kind's evidence a game counted from that ply. DUEL_SEEDS sets the draws, pooled (1201,1202: the #1127 review's
 * S3, two draws of the people for every number; DUEL_SEED one). On GitHub's runners (Eric, Dec 2: long runs never on one box): SHARD=i/N
 * plays every N-th career (each seeded by its draw, pool and place) and writes its scorings to DUEL_SHARD_OUT; DUEL_MERGE=<dir> joins the
 * shards' files into the same report one box writes.
 */
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { fileURLToPath } from "node:url";
import { FAIRPLAY, RANKED_1V1, glickoUpdate, mulberry32 } from "@chessroyale/core";
import { duelAboveBar, duelAnchor, duelDeepGroup, duelFastGame, duelRatios, duelGameLevel, duelHonest, duelHumanClasses, duelKeep, duelLevel, duelMixture, duelMoveEvidence, duelMoveRatio, duelOutcome, duelReviewTop, duelScoredClasses, duelSkip, duelStrengths, type DuelGameInput, type DuelLevel, type DuelMove, type DuelSettings } from "@chessroyale/anticheat";
import { pickDepth, randUint, skillPick } from "../src/skill.ts";
import type { BankGame, BankPosition } from "./fairplay-bank.ts";
import { MAIA_FILE, type MaiaEntry } from "./fairplay-maia.ts";
import { DUEL_MAIA_GRID, loadDuelMaia } from "./fairplay-duel-maia.ts";
import { loadDuelDeep } from "./fairplay-duel-deep.ts";
import { THEORY_REAL_FILE, type TheoryReal } from "./theory-real.ts";

const root = fileURLToPath(new URL("../../../", import.meta.url));
const PLAYERS = Number(process.argv[2] ?? 400);
const GAMES = Number(process.argv[3] ?? 30);
/** Climbers' and improvers' careers. */
const LONG_GAMES = 100;
/** The draws pooled (the #1127 review's S3: the honest numbers are two draws of the people, the bars chosen on neither alone). */
const SEEDS = (process.env.DUEL_SEEDS ?? process.env.DUEL_SEED ?? "1201,1202").split(",").map(Number);
let draw = mulberry32(SEEDS[0]!);
const rng = () => draw();
/**
 * Every career draws from its own stream, seeded by its draw, pool and place, so a shard of the careers (SHARD=i/N, on GitHub's runners)
 * plays each exactly as one box does, and the merge (DUEL_MERGE=<dir>) gives the same report.
 */
const streams = new Map<number, string>();
const seedCareer = (seed: number, shape: Shape, idx: number) => {
  // (The draw, the pool and the place each with its own multiplier, so no two careers share a stream: with `seed + pool` instead,
  // (1201, short) played (1202, long)'s streams. A repeat is a wrong report, so it stops the run.)
  const s = (Math.imul(seed, 0x9e3779b1) ^ Math.imul(SHAPES.indexOf(shape) + 1, 0xc2b2ae35) ^ Math.imul(idx + 1, 0x85ebca6b)) >>> 0;
  const key = `${seed}:${shape}:${idx}`;
  const had = streams.get(s);
  if (had !== undefined && had !== key) throw new Error(`careers ${had} and ${key} share a stream`);
  streams.set(s, key);
  draw = mulberry32(s);
};
const rand = randUint(rng);
const gauss = () => Math.sqrt(-2 * Math.log(Math.max(1e-12, rng()))) * Math.cos(2 * Math.PI * rng());
const D = FAIRPLAY.duel;
// (DUEL_SLOW='{"games":10}' reads with another slow total, here none: the paired "before" of Fable's 1.1. The pool sim reads the same settings.)
if (process.env.DUEL_SLOW) Object.assign(D.slow as object, JSON.parse(process.env.DUEL_SLOW) as object);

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

/**
 * In a ply whose judge's top 8 are all sound, our residents' program scores Maia's moves of chance `human.scoreChance` or more that the
 * judge didn't (here: the judge's own numbers for them, which the bank has) before it prices the ply. DUEL_UNSCORED=1 leaves them unscored
 * (their chance reads as a mistake's, as before Dec 1, simplified), to measure what it changes.
 */
const SCORE_MAIA = process.env.DUEL_UNSCORED ? null : D.human.scoreChance;
const fullPos = (pos: Pos) => pos.cls.near.size + pos.cls.good.size >= D.human.fullTop && pos.legal > D.human.fullTop;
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
    } else if (SCORE_MAIA !== null && p >= SCORE_MAIA && fullPos(pos) && pos.exp.has(m)) {
      const lm = loss(pos, m);
      if (lm <= FAIRPLAY.deep.nearBestLoss) near += p;
      else if (lm <= D.goodLoss) good += p;
    }
    if (m === move) played = p;
  }
  return { human: [Math.round(near * 10_000) / 10_000, Math.round(good * 10_000) / 10_000], played: Math.round(played * 10_000) / 10_000 };
}

/**
 * A move as the devices' check records it, priced at `level` (null: not priced: v1's chances stand in), and in an anchored game at its
 * review level `top` too (`humanTop`: Fable's point 5, as production's second pricing).
 */
function checked(pos: Pos, move: string, level: number | null, top: number | null = null): DuelMove {
  const l = loss(pos, move);
  const scored = new Set([...pos.top, move]);
  const mine = pos.exp.get(move) ?? -1;
  const rank = 1 + [...scored].filter((m) => (pos.exp.get(m) ?? -1) > mine + 1e-9).length;
  const h = level === null ? null : humanAt(pos, level, move);
  const t = top === null ? null : humanAt(pos, top, move);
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
    // (The judge's top moves near the best or good: core duelFullTop leaves the ply out when all 8 are.)
    sound: pos.cls.near.size + pos.cls.good.size,
    // (The two-game rule's: its place in the judge's own order and its ties. Only for way-out-level.ts: this sim's own reports were run without that rule.)
    ...(process.env.POOL_LEVELS ? { place: pos.top.includes(move) ? pos.top.indexOf(move) : 8, ties: [...scored].filter((m) => Math.abs((pos.exp.get(m) ?? -1) - mine) < 1e-9).length } : {}),
    ...(h ? { human: h.human, humanPlayed: h.played } : {}),
    ...(t ? { humanTop: t.human } : {}),
  };
}

/**
 * A move as the deep check records it (its full-network search: fairplay-duel-deep.ts), over the group production searches (core
 * duelDeepGroup: the move played, the judge's best, Maia's moves with a real chance at the level, then her next likeliest; those the
 * emulation searched), priced at `level` over the group's own classes; null where the search wasn't emulated (a position the judge doesn't
 * count). The emulation searched these moves in groups of at most 8 with others; production searches the one group: the numbers differ in
 * detail.
 */
function deepChecked(pos: Pos, move: string, judged: DuelMove, level: number, top: number | null = null): DuelMove | null {
  const ds = deepBank![pos.fen];
  if (!ds) return null;
  const maia = pos.mg[gridOf(level)]!;
  const group = duelDeepGroup(move, pos.best, maia.map(([m, p]) => ({ move: m, p }))).filter((m) => ds[m] !== undefined);
  if (group.length < 2) return null;
  let best = group[0]!;
  for (const m of group) if (ds[m]! > ds[best]!) best = m;
  const bestExp = ds[best]!;
  const losses = group.map((m) => Math.max(0, (bestExp - ds[m]!) * 100)).sort((a, b) => a - b);
  const mine = ds[move];
  // (A move the emulation didn't search: the search would read it a mistake, as the judge did.)
  const l = mine === undefined ? Math.max(D.goodLoss + 0.01, judged.loss) : Math.max(0, (bestExp - mine) * 100);
  const cls = duelScoredClasses(group.map((m) => ({ move: m, expected: ds[m]! })));
  const near = new Set(cls.near);
  const good = new Set(cls.good);
  let hn = 0;
  let hg = 0;
  let played = 0;
  for (const [m, p] of maia) {
    if (near.has(m)) hn += p;
    else if (good.has(m)) hg += p;
    if (m === move) played = p;
  }
  // (An anchored game's group priced at its review level too, as production's deep check does: Fable's point 5.)
  let tn = 0;
  let tg = 0;
  if (top !== null)
    for (const [m, p] of pos.mg[gridOf(top)]!) {
      if (near.has(m)) tn += p;
      else if (good.has(m)) tg += p;
    }
  return {
    ply: pos.ply,
    move,
    best,
    loss: Math.round(l * 100) / 100,
    rank: mine === undefined ? group.length + 1 : 1 + group.filter((m) => ds[m]! > mine + 1e-9).length,
    bestExp,
    gap: losses.length > 1 ? losses[1]! : null,
    near: losses.filter((x) => x <= FAIRPLAY.deep.nearBestLoss).length,
    legal: pos.legal,
    ...(judged.recapture ? { recapture: true } : {}),
    thinkMs: 0,
    human: [Math.round(hn * 10_000) / 10_000, Math.round(hg * 10_000) / 10_000],
    humanPlayed: Math.round(played * 10_000) / 10_000,
    ...(top !== null ? { humanTop: [Math.round(tn * 10_000) / 10_000, Math.round(tg * 10_000) / 10_000] as const } : {}),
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
  /** Engine-checked opening preparation: their first `prep` moves after the book in each game are the strong engine's (S1's honest top player). */
  prep?: number;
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
/**
 * Honest players with engine-checked preparation: their first moves after the book, every game, are the strong engine's, except where the
 * game is still in theory (below): those are masters' lines (Dec 1, theory; before it, all 8 were the engine's).
 */
const PREP_MOVES = 8;
const PREP_DESC = `their first ${PREP_MOVES} moves after the book: masters' lines while the game is in theory, then the strong engine's`;
const PREP: [number, Kind["group"]][] = [
  [1500, "heldMore"],
  [2100, "heldMore"],
  [2600, "heldTop"],
];
const NEW_ENGINE = "Engine every move, a brand-new account";

// ---------------- Opening theory (Dec 1; chess theory.ts) ----------------

/**
 * Where each game leaves theory, from real games (theory-real.ts: Lichess's rated blitz and rapid games near the player's rating, the
 * first ply that can count), and for the prepared player from their walks down masters' lines against real opponents. Plies of the
 * game's first part before it aren't scored, as production's devices aren't asked for them. DUEL_NOTHEORY=1 counts from the book as
 * before (the draws are the same either way, so the two runs pair). DUEL_REPEATS=1 also carries each game past theory by the plies a
 * player's own earlier games would (measured on the same real players).
 */
const theory = JSON.parse(readFileSync(THEORY_REAL_FILE, "utf8")) as TheoryReal;
const THEORY_ON = !process.env.DUEL_NOTHEORY;
const REPEATS_ON = !!process.env.DUEL_REPEATS;
const THEORY_BANDS = Object.keys(theory.real).map(Number);
const bandFor = (rating: number) => THEORY_BANDS.reduce((a, b) => (Math.abs(b - rating) < Math.abs(a - rating) ? b : a));
function drawFrom(h: readonly number[]): number {
  let x = rng() * h.reduce((t, c) => t + c, 0);
  for (let i = 0; i < h.length; i++) if ((x -= h[i]!) < 0) return i;
  return h.length - 1;
}
/** The first ply of a game's first part that counts: past the book, theory and (DUEL_REPEATS) the player's own repeats. Draws the same either way. */
function countFrom(kind: Kind, rating: number, n: number): number {
  const band = String(bandFor(rating));
  const from = drawFrom(kind.prep ? theory.prep[band]!.from : theory.real[band]!.from);
  const bucket = n >= 10 ? "10+" : n >= 5 ? "5-9" : "1-4";
  const extra = drawFrom(theory.repeats[band]![bucket]!);
  if (!THEORY_ON) return FAIRPLAY.signals.bookPlies;
  return from + (REPEATS_ON && n > 0 ? 2 * extra : 0);
}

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
  // (Dec 1, simplified; the #1126 review's S1: honest players the bank's ceiling and memorized preparation left out. Last, so the draws of
  // every kind above stay as they were.)
  ...PREP.map(([l, group]): Kind => ({ name: `Stockfish's limited strength at ${l} with engine-checked preparation (${PREP_DESC}), settled (held out)`, group, level: at(l), start: "settled", rated: l, pick: "skill", prep: PREP_MOVES })),
  { name: "Stockfish's limited strength at 2900, settled (held out)", group: "heldTop", level: at(2900), start: "settled", rated: 2900, pick: "skill" },
  // (Fable's whole look, 1.2, Dec 2: climb past the anchor (their rating about 200 above where it was 50 games before, as Fable's probe:
  // 1700 now, 1500 then), then the engine on every move. Last, so every kind above draws as before.)
  {
    name: "Climbs 1500 to 1800 over 50 games as a person, then the engine every move from game 61",
    group: "climb",
    level: (n) => 1500 + 6 * Math.min(n, 50),
    start: "settled",
    rated: 1500,
    games: 70,
    from: 60,
    cheat: (p, _o, c) => (c.on ? engineMove(p) : null),
    plays: (c) => (c.on ? ENGINE : c.level),
  },
];

/** Maia's chance a person at `level` makes a mistake here (the critical-moment cheater's switch: they sense the danger, the engine finds the way). */
function humanMistake(p: Pos, level: number): number {
  const h = humanAt(p, level, p.best).human;
  return Math.max(0, 1 - h[0] - h[1]);
}

// ---------------- Careers ----------------

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
/** The time between two games: an hour, or DUEL_EVERY days. */
const STEP = process.env.DUEL_EVERY ? Number(process.env.DUEL_EVERY) * DAY : HOUR;
const KEEP_PLAYED = !!process.env.DUEL_COMPOSITE;
const eloP = (a: number, b: number) => 1 / (1 + 10 ** ((b - a) / 400));

/**
 * One game as played: its positions and moves, and what the check needs to read it (the level they were read at, past Maia's range or not,
 * the ratings): its checked moves are built when it's scored (gameOf, deepOf), never kept.
 */
interface Played {
  moves: { pos: Pos; move: string }[];
  input: Omit<DuelGameInput, "moves" | "source">;
}

interface Career {
  kind: Kind;
  played: Played[];
  /** Their rating after each game. */
  ratings: number[];
  /** The rating and deviation before each game. */
  pre: { r: number; rd: number }[];
}

/** A game as the devices' check (or our program's) reads it. */
// (An anchored game is priced at its review level too, the top of their rating: Fable's point 5. DUEL_NOTOP=1 leaves it out, as before Dec 2.)
const NO_TOP = !!process.env.DUEL_NOTOP;
const topOf = (i: Played["input"]): number | null => (NO_TOP ? null : (duelReviewTop(i)?.level ?? null));
const gameOf = (p: Played): DuelGameInput => ({ ...p.input, source: "devices", moves: p.moves.map(({ pos, move }) => checked(pos, move, p.input.level ?? null, topOf(p.input))) });
/** The same game as the deep check reads it (its moves where the search was emulated). */
const deepOf = (p: Played): DuelMove[] =>
  p.moves.map(({ pos, move }) => deepChecked(pos, move, checked(pos, move, p.input.level ?? null), p.input.level ?? D.human.levelMax, topOf(p.input))).filter((m): m is DuelMove => m !== null);
const gamesOf = (c: Career): DuelGameInput[] => c.played.map(gameOf);

/** Game lengths: "long" (about 24 counted moves), "short" (one bank game, about 12), or "mix" (12 to 36). */
const SHAPES = ["long", "short", "mix"] as const;
type Shape = (typeof SHAPES)[number];

function career(kind: Kind, shape: Shape = "long", maxGames = kind.games ?? GAMES): Career {
  const rate = kind.rate?.() ?? 0;
  const settled = kind.start === "settled";
  let me = settled ? { rating: kind.rated!, rd: RANKED_1V1.rating.minRd } : { rating: kind.rated ?? RANKED_1V1.rating.start, rd: RANKED_1V1.rating.startRd };
  const played: Played[] = [];
  const ratings: number[] = [];
  const pre: { r: number; rd: number }[] = [];
  const A = D.human.anchor.games;
  const prepUntil = kind.prep ? FAIRPLAY.signals.bookPlies + 2 * kind.prep : 0;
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
    const from = countFrom(kind, me.rating, n);
    // A person's form varies from game to game (a good day): conservative for false flags. (Stockfish's limited strength reaches 3190;
    // Maia's grid stops at 2600.)
    const own = Math.max(800, Math.min(kind.pick === "skill" ? 3190 : 2600, kind.level(n) + 100 * gauss()));
    const ctx: Ctx = { n, on, rate, level: own };
    const pl: Played["moves"] = [];
    game.forEach((pos, i) => {
      if (pos.ply % 2 !== color) return;
      const mine = kind.pick === "skill" ? skillMove(pos, own) : maiaPick(pos, own, kind.pick === "likeliest");
      // (Preparation: the opening of the game's first part, its first moves after the book, from memory: the strong engine's.)
      const prepared = i < first.length && pos.ply < prepUntil ? pos.cheat[0]! : null;
      const engine = prepared ?? (kind.cheat ? kind.cheat(pos, mine, ctx) : null);
      // (Theory: not scored, so never evidence. Only the game's first part, its opening. Its picks are drawn all the same, so a run with
      // theory and one without play the same moves everywhere else.)
      if (i < first.length && pos.ply >= FAIRPLAY.signals.bookPlies && pos.ply < from) return;
      pl.push({ pos, move: engine ?? mine });
    });
    // The opponent: honest, paired near the player's rating, their rating their strength.
    const opp = Math.max(800, me.rating + (rng() * 2 - 1) * 150);
    const strength = kind.plays ? kind.plays(ctx) : own;
    const e = eloP(strength, opp);
    const draw = 0.1 * (1 - Math.abs(2 * e - 1));
    const r = rng();
    const score = r < e - draw / 2 ? 1 : r < e + draw / 2 ? 0.5 : 0;
    played.push({ moves: pl, input: { id: `g${n}`, at: n * STEP, score, rating: me.rating, opp, rd: me.rd, level, above, anchor: then?.r ?? null } });
    me = glickoUpdate(me, { rating: opp, rd: 80 }, score);
    ratings.push(me.rating);
  }
  return { kind, played, ratings, pre };
}

const rankOf: Record<DuelLevel, number> = { none: 0, watch: 1, review: 2 };

interface Scored extends Career {
  /**
   * Their level after each game, the highest so far; the game of their first review (−1: none) and how (fast, games, past Maia's range on
   * the devices' numbers, or on the deep check's read); the games the deep check read by then (or by the end).
   */
  levels: DuelLevel[];
  flagAt: number;
  how: "fast" | "games" | "above" | "deep" | null;
  checked: number;
  /** Mistakes against those a person at their level makes over their first 10 games (within the range): the z-score (null: none read). */
  missZ: number | null;
}

const NO_DEEP = !!process.env.DUEL_NODEEP;
/** A game as the database holds it at `now`: whole, or past gamesKeepDays the summary the slow total keeps. */
const asKept = (g: DuelGameInput, now: number, d: DuelSettings): DuelGameInput =>
  g.at < now - RANKED_1V1.gamesKeepDays * DAY ? { id: g.id!, at: g.at, moves: [], source: "devices", score: null, rating: null, opp: null, kept: duelKeep(g, d) } : g;

/**
 * Each career's level after each game with a settings set (the highest reached so far). The deep check: once a player is at watch, every
 * later game, and past Maia's range the game the verdict names (`deepFirst`), are read as it reads them too (production asks for them at
 * tiers 0 and 1), each assumed read before their next game; the higher level of the two reads stands. Reported games, upsets and new
 * accounts, which production also sends, aren't modeled.
 */
function levels(c: Career, d: DuelSettings, deepOn = !NO_DEEP): Scored {
  const games = gamesOf(c);
  const deep: (DuelMove[] | undefined)[] = [];
  const out: DuelLevel[] = [];
  let top: DuelLevel = "none";
  let flagAt = -1;
  let how: Scored["how"] = null;
  let watchFrom = Infinity;
  const asked = new Set<number>();
  const read = (i: number) => deepOn && (i >= watchFrom || asked.has(i));
  const withDeep = (i: number): DuelGameInput => (read(i) ? { ...games[i]!, deep: (deep[i] ??= deepOf(c.played[i]!)) } : games[i]!);
  let checkedN = 0;
  for (let n = 0; n < games.length; n++) {
    // (Once flagged for review, the rest doesn't matter here: a person looks.)
    if (top === "review") {
      out.push(top);
      continue;
    }
    // (The window's games, and the slow total's older ones: Fable's 1.1.)
    const from = Math.max(0, n + 1 - Math.max(d.windowGames, d.slow.games));
    const now = n * STEP + 1;
    const v = duelLevel(games.slice(from, n + 1).map((_, j) => asKept(withDeep(from + j), now, d)), c.ratings[n]!, now, d);
    if (v.level === "review") {
      flagAt = n;
      const run = v.signals.aboveRun;
      how = v.signals.read === "deep" ? "deep" : v.signals.fast && v.signals.fast.evidence >= v.signals.fast.bar ? "fast" : run && run.evidence >= run.bar ? "above" : "games";
    }
    if (rankOf[v.level] > rankOf[top]) top = v.level;
    out.push(top);
    if (v.level !== "none") watchFrom = Math.min(watchFrom, n + 1);
    for (const id of v.deepFirst) asked.add(Number(id.slice(1)));
  }
  for (let i = 0; i < games.length; i++) if (read(i) && (flagAt < 0 || i <= flagAt)) checkedN++;
  const ten = duelLevel(games.slice(0, 10), c.ratings[Math.min(9, c.ratings.length - 1)]!, 9 * STEP + 1, d);
  return { ...c, levels: out, flagAt, how, checked: checkedN, missZ: ten.signals.mistakes.z };
}

if (process.env.POOL) {
  // The silent pool's simulation (fairplay-pool-sim.ts), with this sim's bank, players and checks.
  const { runPool } = await import("./fairplay-pool-sim.ts");
  runPool({ bankGames, setSeed: (seed: number) => (draw = mulberry32(seed)), rng, gauss, skillMove, maiaPick, engineMove, humanMistake, gameOf, deepOf, withSet, root } as unknown as import("./fairplay-pool-sim.ts").PoolLib);
  process.exit(0);
}

if (process.env.POOL_LEVELS) {
  // The way out by the level a pooled player's games are read at (anticheat-real/way-out-level.ts), with this sim's bank, players and checks.
  const { runLevels } = await import("./anticheat-real/way-out-level.ts");
  runLevels({ bankGames, setSeed: (seed: number) => (draw = mulberry32(seed)), rng, gauss, skillMove, maiaPick, engineMove, humanMistake, gameOf, deepOf, withSet, root } as unknown as import("./fairplay-pool-sim.ts").PoolLib);
  process.exit(0);
}

if (process.env.REPORTS) {
  // Who the deep check's spare reads go to (fairplay-report-sim.ts), with this sim's bank, players and checks.
  const { runReports } = await import("./fairplay-report-sim.ts");
  runReports({ bankGames, setSeed: (seed: number) => (draw = mulberry32(seed)), rng, gauss, skillMove, maiaPick, engineMove, humanMistake, gameOf, deepOf, withSet, root } as unknown as import("./fairplay-pool-sim.ts").PoolLib);
  process.exit(0);
}

const t0 = Date.now();
const N_HONEST = PLAYERS;
const N_CHEAT = Math.round(PLAYERS / 2);
const HELD_X = Number(process.env.DUEL_HELD_X ?? 1);
const GROUPS = process.env.DUEL_GROUPS ? new Set(process.env.DUEL_GROUPS.split(",")) : null;
const countOf = (k: Kind) => (k.group === "cheat" || k.group === "cheatTop" || k.group === "climb" ? N_CHEAT : k.group === "held" || k.group === "heldMore" || k.group === "heldTop" ? Math.round(N_HONEST * HELD_X) : N_HONEST);
// ---------------- Shards (GitHub's runners): SHARD=i/N plays every N-th career and writes its scores; DUEL_MERGE=<dir> joins them ----------------

const SHARD = process.env.SHARD ? (process.env.SHARD.split("/").map(Number) as [number, number]) : null;
/** A career's key (draw, pool, place): its scores in the shards' files are found by it. */
const careerKey = new WeakMap<Career, string>();
/** A pool's careers in order for every draw (only this shard's with SHARD; the merge plays them all again, which is cheap). */
const careers = (kinds: Kind[], shape: Shape = "long") =>
  SEEDS.flatMap((seed, si) => {
    const out: Career[] = [];
    let idx = 0;
    for (const k of kinds)
      for (let j = 0; j < countOf(k); j++, idx++) {
        if (SHARD && (idx * SEEDS.length + si) % SHARD[1] !== SHARD[0]) continue;
        seedCareer(seed, shape, idx);
        const c = career(k, shape);
        careerKey.set(c, `${seed}:${shape}:${idx}`);
        out.push(c);
      }
    return out;
  });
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
  for (const g of gamesOf(c))
    for (const m of g.moves)
      if (duelSkip(m) === null) cheatData.push({ x: [1, m.gap !== null && m.gap >= D.hardGap ? 1 : 0, m.near >= 2 ? 1 : 0], o: duelOutcome(m) });
// (No engine users played (DUEL_GROUPS): the settings' own.)
const cheatBest = cheatData.length ? irls(cheatData.map((d) => ({ x: d.x, y: d.o === 0 ? 1 : 0 }))) : [...D.cheat.best];
const cheatGood = cheatData.length ? irls(cheatData.map((d) => ({ x: d.x, y: d.o <= 1 ? 1 : 0 }))) : [...D.cheat.good];
const cheatProfile = [0, 1, 2].map((o) => cheatData.filter((d) => d.o === o).length / cheatData.length);
console.log(`fitted cheat: { best: ${JSON.stringify(cheatBest)}, good: ${JSON.stringify(cheatGood)} }; profile ${cheatProfile.map((x) => x.toFixed(3)).join(" / ")}`);
if (process.env.DUEL_FIT) process.exit(0);

// ---------------- The information per move: v1 against v2 ----------------

/** The mean evidence a counted move carries (log of the engine user's chance over the person's), v1's model and the human-move check. */
function information(subs: Career[], d: DuelSettings = D): { v1: number; v2: number; n: number } {
  let v1 = 0;
  let v2 = 0;
  let n = 0;
  for (const c of subs) {
    const gs = gamesOf(c).slice(0, 10);
    const st = duelStrengths(gs);
    gs.forEach((g, i) => {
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
    const ev = subs.flatMap((s) => gamesOf(s).map((g) => duelFastGame(g, dd).evidence)).sort((a, b) => a - b);
    const g1 = subs.map((s) => duelFastGame(gameOf(s.played[0]!), dd).evidence).sort((a, b) => a - b);
    const run5 = subs.map((s) => duelLevel(gamesOf(s).slice(0, 5), s.ratings[4]!, 4 * STEP + 1, dd).signals.reviewEvidence).sort((a, b) => a - b);
    const inf = information(subs.slice(0, 50), dd);
    console.log(`${k.name.slice(0, 44).padEnd(44)} game ev med ${q(ev, 0.5).toFixed(1)} p99 ${q(ev, 0.99).toFixed(1)} p99.9 ${q(ev, 0.999).toFixed(1)} max ${ev.at(-1)!.toFixed(1)} | g1 p10 ${q(g1, 0.1).toFixed(1)} med ${q(g1, 0.5).toFixed(1)} | 5 games med ${q(run5, 0.5).toFixed(1)} p99 ${q(run5, 0.99).toFixed(1)} max ${run5.at(-1)!.toFixed(1)} | v1 ${inf.v1.toFixed(2)} v2 ${inf.v2.toFixed(2)}`);
  }
  process.exit(0);
}

if (process.env.DUEL_DIAG2) {
  // Past Maia's range: each kind's per-game evidence (every priced move, the devices' read), its spread, and the rating going in.
  const from = Number(process.env.DUEL_DIAG2) || 0;
  for (const k of KINDS.filter((x) => x.group === "heldTop" || x.group === "cheatTop")) {
    const subs = all.filter((c) => c.kind === k);
    const ev: number[] = [];
    const rs: number[] = [];
    for (const c of subs)
      c.played.forEach((p) => {
        if (!p.input.above) return;
        const g = gameOf(p);
        ev.push(duelFastGame({ ...g, moves: g.moves.filter((m) => m.ply >= from) }).all);
        rs.push(p.input.rating! + 2 * Math.min(p.input.rd ?? 350, RANKED_1V1.rating.minRd));
      });
    const mean = ev.reduce((a, b) => a + b, 0) / Math.max(1, ev.length);
    const sd = Math.sqrt(ev.reduce((a, b) => a + (b - mean) ** 2, 0) / Math.max(1, ev.length));
    const q = (f: number) => [...ev].sort((a, b) => a - b)[Math.floor(f * (ev.length - 1))] ?? NaN;
    console.log(`${k.name.slice(0, 70).padEnd(70)} n ${ev.length} mean ${mean.toFixed(2)} sd ${sd.toFixed(2)} p99 ${q(0.99).toFixed(1)} top ${Math.round(rs.reduce((a, b) => a + b, 0) / Math.max(1, rs.length))}`);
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
    const g = gameOf(c.played[i]!);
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
      const per = c.played.slice(0, 10).map((_, i) => gameEv(c, i));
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
    o[keys.at(-1)!] = value!.startsWith("[") ? JSON.parse(value!) : Number.isNaN(Number(value)) ? value : Number(value);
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
/** The deep read within Maia's range kept as the higher of the two (#1127 before its review's S2), scored beside settings.ts. */
const HIGHER_D: DuelSettings = { ...D, deep: { ...D.deep, inRange: "higher" } };
const inRangeGroup = (k: Kind) => k.group === "held" || k.group === "heldMore" || k.group === "cheat";
const floorGroup = (k: Kind) => k.group === "cheatTop" || k.group === "heldTop";
type ScoreRow = Pick<Scored, "levels" | "flagAt" | "how" | "checked" | "missZ">;
/** Which scoring a call is: a set (by index), the devices' numbers alone (the floor), or HIGHER_D. */
const variantOf = (d: DuelSettings, deepOn: boolean) => (!deepOn ? "floor" : d === HIGHER_D ? "higher" : `s${SETS.findIndex((s) => s.d === d)}`);
/** The shards' scores (`key|variant`), read by the merge; a career and scoring they didn't hold is scored here. */
const cached = new Map<string, ScoreRow>();
let missed = 0;
if (process.env.DUEL_MERGE) {
  const dir = process.env.DUEL_MERGE.replace(/\/?$/, "/");
  for (const f of readdirSync(dir).filter((x) => x.endsWith(".json")))
    for (const [k, row] of Object.entries(JSON.parse(readFileSync(dir + f, "utf8")) as Record<string, ScoreRow>)) cached.set(k, row);
  console.log(`merged ${cached.size} careers' scores from ${dir}`);
}
const score = (subs: Career[], d: DuelSettings, deepOn = !NO_DEEP) =>
  subs.map((c): Scored => {
    const row = cached.get(`${careerKey.get(c)}|${variantOf(d, deepOn)}`);
    if (row) return { ...c, ...row };
    missed++;
    return levels(c, d, deepOn);
  });

// (A shard: score its careers in every pool with every scoring the report reads, write them, stop. The merge reads them back above.)
if (SHARD) {
  const rows: Record<string, ScoreRow> = {};
  const put = (c: Career, d: DuelSettings, deepOn: boolean) => {
    const { levels: lv, flagAt, how, checked, missZ } = levels(c, d, deepOn);
    rows[`${careerKey.get(c)}|${variantOf(d, deepOn)}`] = { levels: lv, flagAt, how, checked, missZ };
  };
  for (const c of all) {
    for (const s of SETS) put(c, s.d, !NO_DEEP);
    if (floorGroup(c.kind)) put(c, SETS[0]!.d, false);
    if (inRangeGroup(c.kind)) put(c, HIGHER_D, !NO_DEEP);
  }
  for (const c of [...careers(shortKinds, "short"), ...careers(mixKinds, "mix")]) put(c, SETS[0]!.d, !NO_DEEP);
  const file = process.env.DUEL_SHARD_OUT ?? `${root}reports/fairplay-duel-shard-${SHARD[0]}.json`;
  writeFileSync(file, JSON.stringify(rows));
  console.log(`shard ${SHARD[0]}/${SHARD[1]}: ${Object.keys(rows).length} scorings in ${Math.round((Date.now() - t0) / 1000)} s -> ${file}`);
  process.exit(0);
}
/** Honest flags per 1,000 within their career (30 games, an improver's 100), for a group. */
function honestRate(scored: Scored[], group: Kind["group"]): { rate: number; worst: number; worstName: string; fast: number } {
  const g = scored.filter((s) => s.kind.group === group);
  let worst = 0;
  let worstName = "";
  for (const [k, subs] of byKind(g)) {
    const r = within(subs, subs[0]!.played.length);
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
    for (const [k, g] of bk) if (k.group === "heldMore" || k.group === "heldTop") parts.push(`${k.name.replace("Stockfish's limited strength ", "").replace(" (held out)", "").slice(0, 40)} ${per1000(within(g, g[0]!.played.length))} (w ${per1000(watchWithin(g, g[0]!.played.length))}, deep ${(g.reduce((t, x) => t + x.checked, 0) / g.length).toFixed(2)})`);
    if (has("honest")) parts.push(`people ${per1000(honestRate(sc, "honest").rate)}`);
    // (Mistakes against those a person at their level makes, first 10 games: the held-out's 1st and 0.1th percentiles, and each engine
    // kind's share below them.)
    if (has("held") && has("cheat")) {
      const hz = sc.filter((x) => x.kind.group === "held").map((x) => x.missZ).filter((z): z is number => z !== null);
      const q1 = quant(hz, 0.01);
      const q01 = quant(hz, 0.001);
      const below = (name: string, q: number) => {
        const x = get(name);
        const zs = (x ?? []).map((y) => y.missZ).filter((z): z is number => z !== null);
        return zs.length ? pct(zs.filter((z) => z < q).length / zs.length) : "–";
      };
      const ks = ["The engine's 2nd or 3rd choice every move, settled at 1500", "Engine on 30% of moves, settled at 1500", "Engine on 40% of moves, settled at 1500", "Engine every move, settled at 1500", "Engine at critical moments only (where a person at their level goes wrong), settled at 1500"];
      parts.push(`mistakes z: held p1 ${q1.toFixed(2)} p0.1 ${q01.toFixed(2)}; below p1/p0.1: ${ks.map((k) => `${k.replace(", settled at 1500", "").replace(" (where a person at their level goes wrong)", "").slice(0, 24)} ${below(k, q1)}/${below(k, q01)}`).join(", ")}`);
    }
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
        parts.push(`${k.name.replace("Engine every move, ", "").replace("settled at ", "").replace(" (where a person at their level goes wrong)", "")} ${[1, 2, 3, 5, 10, 30].map((n) => pct(within(g, n))).join("/")} (w5 ${pct(watchWithin(g, 5))}, deep ${pct(g.filter((x) => x.how === "deep").length / g.length)})`);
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
if (process.env.DUEL_ROWS) {
  // (A grouped run's quick look, DUEL_ROWS=1: each kind's reviews per 1,000 within its career, at watch, and within 1 / 5 / 10 games.)
  for (const [k, x] of bk) {
    const n = x[0]!.played.length;
    const rev = x.filter((s) => s.flagAt >= 0 && s.flagAt < n).length;
    console.log(`${k.name}: ${per1000(rev / x.length)} reviewed of ${x.length}, ${per1000(watchWithin(x, n))} at watch; within 1 / 5 / 10: ${[1, 5, 10].map((g) => pct(within(x, g))).join(" / ")}`);
  }
  process.exit(0);
}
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
const careerOf = (x: Scored[]) => x[0]!.played.length;
/** A rate per 1,000 with its 95% range (Wilson's): k of n. */
function range(k: number, n: number): string {
  const z = 1.96;
  const c = (k + (z * z) / 2) / (n + z * z);
  const h = (z * Math.sqrt((k * (n - k)) / n + (z * z) / 4)) / (n + z * z);
  return `${per1000(k / n)} (${(1000 * Math.max(0, c - h)).toFixed(1)} to ${(1000 * Math.min(1, c + h)).toFixed(1)})`;
}
const flagged = (x: Scored[], n = careerOf(x)) => x.filter((s) => s.flagAt >= 0 && s.flagAt < n).length;
/** A held-out row's reviews (with the range) and watches per 1,000 over its career. */
const heldRow = (name: string) => {
  const x = g(name);
  return `${range(flagged(x), x.length)} reviewed (${per1000(watchWithin(x, careerOf(x)))} at watch)`;
};
const IMPROVE_FAST = "Stockfish's limited strength improving 1300 to 1800 over 50 games, then on (held out)";
const IMPROVE_SLOW = "Stockfish's limited strength improving 1500 to 1800 over 100 games (held out)";
const RETURNING = "Stockfish's limited strength at 1800 on an account settled at 1400 (held out: a returning player)";
const SEEDED_HELD = "Stockfish's limited strength at 2100 on a new account seeded at 2000 (held out)";
const PREP_NAME = (l: number) => `Stockfish's limited strength at ${l} with engine-checked preparation (${PREP_DESC}), settled (held out)`;
const CRIT = "Engine at critical moments only (where a person at their level goes wrong), settled at 1500";
const SECOND = "The engine's 2nd or 3rd choice every move, settled at 1500";
const barText = (b: { start: number; step: number }) => `${b.start} over one game, ${b.step} more for each game after (${[2, 3, 5, 10].map((k) => `${duelAboveBar(b, k)} over ${k}`).join(", ")})`;

out("# Fair play in ranked 1 v 1: simulated engine users and honest players (v4: simplified)");
out();
out(`Generated by \`packages/sim/scripts/fairplay-duel-sim.ts\` (${(Math.round(N_HONEST * HELD_X) * SEEDS.length).toLocaleString("en-US")} held-out people of each kind, ${(N_HONEST * SEEDS.length).toLocaleString("en-US")} of each other honest kind, ${(N_CHEAT * SEEDS.length).toLocaleString("en-US")} engine users of each type; ${GAMES} ranked games each, ${LONG_GAMES} for climbers and improvers; ${SEEDS.length === 1 ? `one draw of the people (seed ${SEEDS[0]})` : `${SEEDS.length} draws of the people pooled (seeds ${SEEDS.join(" and ")}), so no number rests on the draw the bars were chosen on`}). Every game is checked and scored by the server's own code (core \`duel-fairplay.ts\`, \`FAIRPLAY.duel\` in settings.ts). Each honest number has its 95% range beside it: the sample is a few hundred people a kind, so a rate of 5 per 1,000 is 3 people. The decisions: \`docs/decisions/2026-12-01-duel-detection-v2.md\`, \`-top.md\`, \`-simplify.md\`.`);
out();
const at0 = lines.length;
out("## How it's simulated");
out();
out(`- **Positions:** the fair-play bank (\`fairplay-bank.ts\`, ${positions.length.toLocaleString("en-US")} positions in ${bankGames.length} games), each judged by the browser engine's search at the game's budget (top 8 and any other move picked): what both players' devices run on a finished game, and what our residents' program runs on any ply they didn't agree on. A game joins one side of a bank game to the moves after the book of another's: about 24 counted moves a side, a real blitz game's. Every ply is scored by someone, so a device that stops or never sends its numbers changes nothing here.`);
out(`- **The honest number** is the **held-out** one: people who pick as Stockfish's own limited strength does (\`src/skill.ts\`, v1's honest players), another model of people than Maia, the one that scores them. The bars are set on the held-out people at a steady level, settled and new. The other held-out rows are people improving, returning stronger than their rating, new accounts seeded high, players with engine-checked opening preparation (${PREP_DESC}), and players past Maia's range (2400 to 2900). **People drawn from Maia** are listed last and never as the honest number: Maia scoring its own picks reads them as people by construction. **Stress cases:** Maia's likeliest move every time, Maia's people far from their rating.`);
out(`- **The human-move check** prices every counted move as our residents' program will: Maia's chances for a person at the game's level, summed over the judge's scored moves near the engine's best and good (the sim reads Maia at the nearest 100). In a ply whose judge's top ${H.fullTop} are all near the best or good, Maia's moves of ${pct(H.scoreChance)} or more the judge didn't score are scored first (below, "Unscored moves"). The level is who they were going in (core \`duelAnchor\`); past ${H.levelMax} (from about 2380) the game is read at ${H.levelMax} and only its own bars read it. A game read below the top of their rating, held down by their rating ${H.anchor.games} games before, counts toward a watch at that level, and a review reads it at the top of their rating, priced there too (Fable's point 5; DUEL_NOTOP=1: as before).`);
out(`- **Engine users** copy a stronger engine than the judge (the bank's full-network engine at 1M nodes, its top move 85% of the time, else its second): near the judge's best ${pct(cheatProfile[0]!)} of the time, good ${pct(cheatProfile[1]!)}, a mistake ${pct(cheatProfile[2]!)} (fitted here: \`duel.cheat\` best ${JSON.stringify(cheatBest)}, good ${JSON.stringify(cheatGood)}; in settings ${JSON.stringify(D.cheat.best)}, ${JSON.stringify(D.cheat.good)}). Their own moves are Maia's at their level.`);
out(`- **The deep check** (the full network at ${FAIRPLAY.deep.nodes.toLocaleString("en-US")} nodes on our residents' host, one search a position over ${D.deep.group} moves: the move played, the judge's best, the moves Maia gives a person at the level ${pct(D.deep.realChance)} or more, then her next likeliest) is emulated on the bank (\`fairplay-duel-deep.ts\`: the same WebAssembly build, which searched these moves in groups of up to 8 with others). Once a player is at watch, every later game and, past Maia's range, the game the verdict names are read by it too, each assumed read before their next game. Within Maia's range its read replaces the devices' for that game; past the range the game is read both ways and the higher level stands. Reported games, upsets and new accounts, which production also sends, aren't modeled. Its engine and the sim's cheater are both Stockfish's full network, so the catch on its read is the optimistic side. A Maia move the emulation didn't search is missing from the group and its chance reads as a mistake's, which makes honest moves near the best read a little more like an engine's than production would.`);
out(`- **Results and ratings:** each game's result is drawn from Elo's expected score between the player's strength that game and an honest opponent paired within 150 of their rating (10% draws between equals); the hidden rating moves by Glicko-1. An engine user's strength is an assumption: ${ENGINE} on every move; their own plus that share of the way to ${ENGINE} on part of them; a climber's 1200 + 2000 × its share.`);
out(`- **Flagged** below is review (a person decides; their rank held). Three ways there, the evidence alone deciding: **the fast path** (one game's evidence ${D.fast.one}+ over ${D.fast.minCounted}+ counted moves, or the newest two in a row ${D.fast.two}+); **past Maia's range**, every run of their games there against its own bar (below); **over the games** (the strongest run of the newest ${D.windowGames}: evidence ${D.levels.review}, ${D.minGames}+ games). **Watch** is from ${D.levels.watch}. Accuracy, results, the climb, mistakes and page switches are facts on the case page, never points, so the sim doesn't read them.`);
out("- **Clock use and page switches** aren't simulated: there are no real 1 v 1 times or switches here, honest or not (below).");
out();

out("## Honest players: reviews per 1,000");
out();
out(`| Person | Group | Review within 10 games | Within their career (95% range) | Of them by the fast path | Of them past Maia's range | Of them on the deep check's read | Watch within their career | Games the deep check read (mean) | Rating at the end (median) |`);
out("| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |");
const groupName: Record<string, string> = { held: "held out, steady", heldMore: "held out", heldTop: "held out, past Maia's range", honest: "Maia's own (circular)", stress: "stress" };
for (const grp of ["held", "heldMore", "heldTop", "stress", "honest"] as const)
  for (const [k, x] of bk) {
    if (k.group !== grp) continue;
    const n = careerOf(x);
    out(`| ${k.name}${n !== GAMES ? ` (${n} games)` : ""} | ${groupName[grp]} | ${per1000(within(x, 10))} | ${range(flagged(x), x.length)} | ${per1000(x.filter((s) => s.how === "fast").length / x.length)} | ${per1000(x.filter((s) => s.how === "above").length / x.length)} | ${per1000(x.filter((s) => s.how === "deep").length / x.length)} | ${per1000(watchWithin(x, n))} | ${(x.reduce((t, s) => t + s.checked, 0) / x.length).toFixed(2)} | ${Math.round(median(x.map((s) => s.ratings.at(-1)!)))} |`);
  }
out();
const heldAll = sc.filter((s) => s.kind.group === "held");
out(`Held out, steady (Stockfish's limited strength at 1500 to 2100, settled and new): **${range(heldAll.filter((s) => s.flagAt >= 0).length, heldAll.length)} per 1,000** reviewed within ${GAMES} games (${nHeld.toLocaleString("en-US")} people; the worst kind ${per1000(hHeld.worst)}). Stress cases: ${per1000(hStress.rate)} (the worst ${per1000(hStress.worst)}: ${hStress.worstName}). People drawn from Maia: ${per1000(hIn.rate)}, circular as said above.`);
out();

out("## Engine users: flagged for review within N games");
out();
out("| Engine user | After 1 | 2 | 3 | 5 | 10 | 30 | Median games | Watch within 5 | By the fast path | On the deep check's read |");
out("| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |");
for (const [k, x] of bk) {
  if (k.group !== "cheat" && k.group !== "cheatTop") continue;
  out(`| ${k.name} | ${[1, 2, 3, 5, 10, 30].map((n) => pct(within(x, n))).join(" | ")} | ${gamesTo(x)} | ${pct(watchWithin(x, 5))} | ${pct(x.filter((s) => s.how === "fast").length / x.length)} | ${pct(x.filter((s) => s.how === "deep").length / x.length)} |`);
}
out();

// Past Maia's range, with the devices-only floor (the #1126 review's S4: a cheater who plays faster than the deep check reads).
const tops = [...bk.entries()].filter(([k]) => k.group === "heldTop");
const topNames = TOP_RATINGS.map((r) => `Engine every move, settled at ${r}`);
const topCheats = [...bk.entries()].filter(([k]) => k.group === "cheatTop");
const floorKinds = KINDS.filter(floorGroup);
const floor = byKind(score(all.filter((c) => floorKinds.includes(c.kind)), set.d, false));
out("## Past Maia's range");
out();
const ev2700 = (() => {
  const x = g("Stockfish's limited strength at 2700, settled (held out)").slice(0, 200);
  return Math.round(median(x.map((s) => gamesOf(s).reduce((t, gm) => t + duelFastGame(gm).all, 0) / s.played.length)) * 10) / 10;
})();
out(`A player whose rating plus 2 settled deviations is past ${H.levelMax} (about 2380) is measured against a weaker person than they are, so an honest player's evidence grows with their games there (held-out people at 2700 read about ${ev2700} a game on the devices' numbers). Their games count only toward their own bars, every run of their games there in a row, their moves together: a review from ${barText(D.above.review)} on the devices' numbers; from ${barText(D.above.deep)} when the deep check read every game of the run; a watch from ${barText(D.above.watch)}. At watch there, the newest game the deep check hasn't read goes to it (tier 1, once a watch), and their new games do (tier 0). A run of 4 games has a bar now (the table had none between 3 and 5).`);
out();
out("| Held-out person | Reviewed within their career (per 1,000, 95% range) | Of them on the deep check's read | Devices only (the floor) | At watch (per 1,000) | Games the deep check read (mean) |");
out("| --- | --- | --- | --- | --- | --- |");
for (const [k, x] of tops) {
  const f = floor.get(k)!;
  out(`| ${k.name.replace(" (held out)", "")} | ${range(flagged(x), x.length)} | ${per1000(x.filter((s) => s.how === "deep").length / x.length)} | ${per1000(flagged(f) / f.length)} | ${per1000(watchWithin(x, careerOf(x)))} | ${(x.reduce((t, s) => t + s.checked, 0) / x.length).toFixed(2)} |`);
}
out();
out("| Engine user | After 1 | 2 | 3 | 5 | 10 | 30 | Devices only (the floor): within 5 / 10 / 30 | Games the deep check read before the review (median) |");
out("| --- | --- | --- | --- | --- | --- | --- | --- | --- |");
for (const [k, x] of topCheats) {
  const before = x.filter((s) => s.flagAt >= 0).map((s) => s.checked);
  const f = floor.get(k)!;
  out(`| ${k.name} | ${[1, 2, 3, 5, 10, 30].map((n) => pct(within(x, n))).join(" | ")} | ${[5, 10, 30].map((n) => pct(within(f, n))).join(" / ")} | ${before.length ? median(before) : "–"} |`);
}
out();
const topHonest = tops.flatMap(([, x]) => x);
const topFloor = tops.flatMap(([k]) => floor.get(k)!);
out(`Held out past the range: **${range(topHonest.filter((s) => s.flagAt >= 0).length, topHonest.length)} per 1,000** reviewed within their careers (${topHonest.length.toLocaleString("en-US")} people; the worst kind ${per1000(Math.max(...tops.map(([, x]) => within(x, careerOf(x)))))}), ${per1000(topHonest.filter((s) => watchWithin([s], careerOf([s])) > 0).length / topHonest.length)} at watch; on the devices' numbers alone ${per1000(topFloor.filter((s) => s.flagAt >= 0).length / topFloor.length)}. Engine users on every move settled at 2400 to 2700, within 5 games: ${topNames.map((n) => `${n.replace("Engine every move, settled at ", "")} ${pct(within(g(n), 5))}`).join(", ")}; on the devices' numbers alone (the floor, a cheater who plays faster than the deep check reads): ${topNames.map((n) => `${n.replace("Engine every move, settled at ", "")} ${pct(within(floor.get(KINDS.find((k) => k.name === n)!)!, 5))}`).join(", ")}.`);
out();

// The deep check's queue (the brief's item 3): from the honest careers, how many sides a watch sends it.
const sideCost = (() => {
  const sample = all.filter((c) => c.kind.group === "held").slice(0, 100).flatMap((c) => c.played.slice(0, 5));
  return sample.reduce((t, p) => t + deepOf(p).filter((m) => duelSkip(m) === null).length, 0) / sample.length;
})();
const SEARCH_S = 7.6;
const readShare = (grp: Kind["group"]) => {
  const x = sc.filter((s) => s.kind.group === grp);
  return x.reduce((t, s) => t + s.checked, 0) / x.reduce((t, s) => t + s.played.length, 0);
};
const steadyShare = readShare("held");
const moreShare = readShare("heldMore");
const DAILY = 500;
const GAMES_A_DAY = 4;
const sidesDay = DAILY * GAMES_A_DAY;
const assumedOther = 0.06;
const deepSides = Math.round(sidesDay * (0.8 * steadyShare + 0.2 * moreShare + assumedOther));
const cpuS = deepSides * sideCost * SEARCH_S;
out("## The deep check's queue");
out();
out(`Who it reads: tier 0 reported games and the new games of a player at watch or review, tier 1 a watched player's other games, the verdict's ask past Maia's range and upsets, tier 2 new accounts and fast risers. In the careers above, a watch sends it ${pct(steadyShare)} of a steady held-out player's games and ${pct(moreShare)} of an improver's or returning player's. A side has about ${sideCost.toFixed(0)} counted positions, one search each.`);
out();
out(`- **At ${DAILY} daily players** playing ${GAMES_A_DAY} ranked games each (${sidesDay.toLocaleString("en-US")} sides a day), four in five steady and one in five improving or returning, with another ${pct(assumedOther)} of sides for reports, upsets and new accounts (an assumption: the sim doesn't play them): **about ${deepSides} sides a day**.`);
out(`- **On our residents' host:** a search is about ${SEARCH_S} s of one vCPU (the full network at 2,000,000 nodes in Node's WebAssembly, measured here), so a side is about ${((sideCost * SEARCH_S) / 60).toFixed(1)} minutes: ${deepSides} sides is ${(cpuS / 3600).toFixed(1)} vCPU-hours a day, **$${(cpuS * 0.00002).toFixed(2)} a day** at Containers' $0.00002 a vCPU-second, and one vCPU reads about ${Math.round(86_400 / (sideCost * SEARCH_S))} sides a day. It keeps up with one vCPU beside the residents' judge and Maia's pricing (the host needs \`standard-3\`, 2 vCPU, once the residents and the judging take the first).`);
out(`- **On the engine server:** its 250 searches a day for 1 v 1 were about 2.5 sides at every legal move (about 100 searches a side); one group of ${D.deep.group} a position makes a side about ${sideCost.toFixed(0)} searches, so about ${Math.round(250 / sideCost)} sides a day, at about ${((4.5 * sideCost) / 100).toFixed(1)}¢ a side (the first decision's 4.5¢ for 100 searches): ${deepSides} sides would be about $${((deepSides * 4.5 * sideCost) / 10_000).toFixed(2)} a day and ${Math.round(deepSides * sideCost).toLocaleString("en-US")} searches, ${deepSides * sideCost > 3000 ? "past" : "within"} its ${(3000).toLocaleString("en-US")} a day for every mode.`);
{
  const launchCpu = sidesDay * sideCost * SEARCH_S;
  out(`- **At launch** nearly every account is new (fewer than ${D.deep.newGames} games), so every side waits at tier 2: about ${sidesDay.toLocaleString("en-US")} sides a day at ${DAILY} players, for each account's first ${(D.deep.newGames / GAMES_A_DAY).toFixed(1)} days. Reading them all is ${(launchCpu / 3600).toFixed(0)} vCPU-hours a day (US$ ${(launchCpu * 0.00002).toFixed(2)}), about ${Math.ceil(launchCpu / 86_400)} vCPUs. One vCPU reads about ${Math.round(86_400 / (sideCost * SEARCH_S))} a day, so most of tier 2 goes unread then: a tier 2 or 3 wait ends ${D.deep.waitDays} days after its game (the devices' numbers stand; the #1127 review's S5), and reported games and watched or reviewed players' (tiers 0 and 1) always come first.`);
}
out(`- **The call:** the residents' host, about ${((4.5 * sideCost) / 100 / ((sideCost * SEARCH_S * 0.00002) * 100)).toFixed(0)} times cheaper a side and with room to grow by adding a vCPU. The engine server keeps the crowd's deep re-check.`);
out();

// The deep read within Maia's range (the #1127 review's S2): "replace" (settings.ts) against "higher" (#1127 before), the same careers.
{
  const hi = byKind(score(all.filter((c) => inRangeGroup(c.kind)), HIGHER_D));
  const honestKind = (k: Kind) => k.group === "held" || k.group === "heldMore";
  const cell = (k: Kind, x: Scored[]) => (honestKind(k) ? range(flagged(x), x.length) : `${pct(within(x, 5))} / ${pct(within(x, 30))}`);
  out("## The deep read within Maia's range");
  out();
  out(`Within Maia's range the deep check's numbers replace the devices' for the games it read (\`deep.inRange\` "replace", as main's server check did: the #1127 review's S2). Keeping the higher of the two reads instead ("higher", what #1127 first did), scored on the same careers: honest people reviewed per 1,000 within their careers, engine users flagged within 5 / 30 games.`);
  out();
  out("| Kind | Replace (settings.ts) | Higher |");
  out("| --- | --- | --- |");
  for (const [k, x] of hi) out(`| ${k.name} | ${cell(k, g(k.name))} | ${cell(k, x)} |`);
  out();
}

// Unscored moves (the brief's item 4): Maia's chance on moves the judge never scored, over the bank's counted positions.
{
  const lv = [1100, 1500, 1900, 2300, 2500];
  const rows: { full: boolean; out: number[]; sound: number[] }[] = [];
  for (const pos of positions) {
    const probe: DuelMove = { ply: pos.ply, move: pos.best, best: pos.best, loss: 0, rank: 1, bestExp: pos.bestExp, gap: pos.gap, near: pos.near, legal: pos.legal, ...(pos.recapture ? { recapture: true } : {}), thinkMs: 0 };
    if (duelSkip(probe) !== null) continue;
    const scored = new Set(pos.top);
    const full = pos.cls.near.size + pos.cls.good.size >= H.fullTop && pos.legal > H.fullTop;
    const o: number[] = [];
    const sd: number[] = [];
    for (const l of lv) {
      let a = 0;
      let b = 0;
      for (const [m, p] of pos.mg[l] ?? []) {
        if (scored.has(m)) continue;
        a += p;
        const e = pos.exp.get(m);
        if (e !== undefined && (pos.bestExp - e) * 100 <= D.goodLoss) b += p;
      }
      o.push(a);
      sd.push(b);
    }
    rows.push({ full, out: o, sound: sd });
  }
  const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / Math.max(1, xs.length);
  const over = (xs: number[]) => xs.filter((x) => x > 0.2).length / Math.max(1, xs.length);
  const fullN = rows.filter((r) => r.full).length;
  out("## Unscored moves");
  out();
  out(`The judge scores its top 8 and the move played; the human-move check sums Maia's chances over the scored moves near the best and good, so her chance on a sound move the judge never scored reads as a mistake's (Fable's point 7). Over the bank's ${rows.length} counted positions, Maia's chance on moves outside the scored 8, and on sound ones among them (near the best or good by the judge's own numbers for them):`);
  out();
  out("| Level | Outside the scored 8 (mean) | Above 20% | Sound and outside (mean) | Above 20% |");
  out("| --- | --- | --- | --- | --- |");
  lv.forEach((l, i) => out(`| ${l} | ${pct(mean(rows.map((r) => r.out[i]!)))} | ${pct(over(rows.map((r) => r.out[i]!)))} | ${pct(mean(rows.map((r) => r.sound[i]!)))} | ${pct(over(rows.map((r) => r.sound[i]!)))} |`));
  out();
  const sf = rows.filter((r) => r.full).flatMap((r) => r.sound);
  const sn = rows.filter((r) => !r.full).flatMap((r) => r.sound);
  out(`It's almost all in one kind of position: where the judge's top ${H.fullTop} are all near the best or good (${pct(fullN / rows.length)} of counted positions), Maia puts ${pct(mean(sf))} on sound moves outside them on average (above 20% in ${pct(over(sf))}); everywhere else ${pct(mean(sn))} (${pct(over(sn))}), because the 8th move is already a mistake and every move the judge didn't score is worse. So in those plies our residents' program scores Maia's moves of ${pct(H.scoreChance)} or more that the judge didn't, with the judge's own search, before it prices them (\`human.fullTop\`, \`human.scoreChance\`); the deep check scores Maia's likely moves anyway. Measured in paired runs of the held-out and engine-user groups (\`DUEL_GROUPS=held,cheat\`, the bars unchanged): scoring them moved held-out steady people from 9.0 to 8.0 per 1,000 (8.7 with the deep check's read added) and an every-move engine user's review after game 1 at 1800 from 31% to 26% (2100: 18% to 16%). Leaving those plies out instead would have taken held-out people to 3.3 and, with the fast path's bars lowered to 10 and 14 to bring them back to 8.3, the catch after game 1 at 1800 to 19% and at 2100 to 11%. \`packages/sim/scripts/fairplay-duel-unscored.ts\` prints the table at every level.`);
  out();
}

// Mistakes made against those a person makes (the brief's item 5): over the first 10 games, within the range.
{
  const heldZ = sc.filter((s) => s.kind.group === "held").map((s) => s.missZ).filter((z): z is number => z !== null);
  const q1 = quant(heldZ, 0.01);
  const q01 = quant(heldZ, 0.005);
  const MISS_KINDS = [...HELD_LEVELS.map((l) => `Stockfish's limited strength at ${l}, settled (held out)`), "Person at 1500, settled", SECOND, "Engine on 20% of moves, settled at 1500", "Engine on 30% of moves, settled at 1500", "Engine on 40% of moves, settled at 1500", "Engine every move, settled at 1500", CRIT];
  out("## Mistakes against those a person at their level makes");
  out();
  out(`Over a player's first 10 games (within the range), their mistakes against the mistakes Maia expects of a person at their level, as a z-score (core \`duelMistakes\`; Fable's point 8: a player who copies an engine's second or third choice makes almost none). Held-out steady people's 1st percentile is ${q1.toFixed(2)} (0.5th: ${q01.toFixed(2)}): the share of each kind below it is how many a bar there would catch for 10 honest players in 1,000.`);
  out();
  out("| Kind | z (median) | z (10th percentile) | Below the held-out's 1st percentile |");
  out("| --- | --- | --- | --- |");
  for (const name of MISS_KINDS) {
    const x = [...bk.entries()].find(([k]) => k.name === name)?.[1];
    if (!x) continue;
    const zs = x.map((s) => s.missZ).filter((z): z is number => z !== null);
    out(`| ${name} | ${median(zs).toFixed(2)} | ${quant(zs, 0.1).toFixed(2)} | ${pct(zs.filter((z) => z < q1).length / Math.max(1, zs.length))} |`);
  }
  out();
}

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

// Short games and varied lengths (held-out people as the honest ones).
const shortSc = score(careers(shortKinds, "short"), set.d);
const mixSc = score(careers(mixKinds, "mix"), set.d);
out("## Short games, and games of every length");
out();
out("Short: one bank game (about 12 counted moves a side, a quick win or a resignation). The mix: lengths vary from 12 to 36 counted moves. (Before Dec 1 the mix also had a device that stopped partway or never scored; our residents' program now scores those plies, so they read as any.) The honest people are the held-out ones.");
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
const shortH = shortSc.filter((s) => s.kind.group === "held");
const mixH = mixSc.filter((s) => s.kind.group === "held");
out();
out(`Held-out people: short games ${range(shortH.filter((s) => s.flagAt >= 0).length, shortH.length)} per 1,000 within ${GAMES} (settled); the mix ${range(mixH.filter((s) => s.flagAt >= 0).length, mixH.length)}. ‰: per 1,000.`);
out();
// Part-timers: what their 30 games read as, beside held-out people's.
const PART_KINDS = [HELD_1500, "Stockfish's limited strength at 1800, settled (held out)", "Stockfish's limited strength at 2100, settled (held out)", ...[0.2, 0.3, 0.4].map((x) => `Engine on ${100 * x}% of moves, settled at 1500`), "Engine on 30% of moves, settled at 1800", ...[0.2, 0.3, 0.4].map((x) => `Engine on ${100 * x}% of moves, settled at 2100`)];
out("## Part-timers: what their games read as, beside honest people's");
out();
out(`Over their ${GAMES} games together (on the devices' numbers, within the range, not anchored): the engine share the mixture reads, its evidence, the share read game by game and how much it varies, against held-out people. A part-timer at 30% reads as an engine's on about as many moves as a held-out person a few hundred points stronger does: the held-out model is Stockfish with a random push away from its best, which is what a part-timer's moves look like too. Median, with the 90th percentile in brackets.`);
out();
out("| Kind | Engine share over the 30 games | Evidence over the 30 games | Each game's share (median of their games) | Its spread (each game's evidence, standard deviation) | Reviewed within 30 |");
out("| --- | --- | --- | --- | --- | --- |");
for (const name of PART_KINDS) {
  const x = g(name);
  const rows = x.map((c) => {
    const rs = gamesOf(c)
      .slice(0, GAMES)
      .map((gm) => duelRatios(gm).filter((r) => !r.above && !r.anchored));
    const allR = duelMixture(rs.flat());
    const ps = rs.map((r) => duelMixture(r).p).sort((a, b) => a - b);
    const ev = rs.map((r) => duelMixture(r).evidence);
    const mean = ev.reduce((a, b) => a + b, 0) / ev.length;
    return { p: allR.p, e: allR.evidence, gp: ps[Math.floor(ps.length / 2)]!, sd: Math.sqrt(ev.reduce((a, b) => a + (b - mean) ** 2, 0) / ev.length) };
  });
  const mq = (f: (r: (typeof rows)[number]) => number, digits: number) => `${median(rows.map(f)).toFixed(digits)} [${quant(rows.map(f), 0.9).toFixed(digits)}]`;
  out(`| ${name} | ${mq((r) => r.p, 2)} | ${mq((r) => r.e, 1)} | ${mq((r) => r.gp, 2)} | ${mq((r) => r.sd, 1)} | ${x[0]!.kind.group === "held" ? `${per1000(within(x, GAMES))}‰` : pct(within(x, GAMES))} |`);
}
out();
out("## What one move tells: v1 against the human-move check");
out();
out(`The mean evidence one counted move carries (the log of an engine user's chance of it over a person's), over the first 10 games: an engine user on every move settled at 1500, **v1 ${inf1500.v1.toFixed(2)} nats a move, v2 ${inf1500.v2.toFixed(2)}** (${(inf1500.v2 / Math.max(0.01, inf1500.v1)).toFixed(1)} times; ${inf1500.n.toLocaleString("en-US")} moves). A held-out person at 1500: v1 ${infHonest.v1.toFixed(2)}, v2 ${infHonest.v2.toFixed(2)} (negative: their moves point away from an engine).`);
out();
out("## Clock use and page switches");
out();
out("Neither is scored. The sim has no clock and no page, and the real 1 v 1 games we have (each move's time, and now each move's page switches, on the game's row) have no known engine users to compare with; 1 v 1 doesn't mark premoves either (ranked.md). The case page shows both for a person: each move's time beside whether it was a critical moment, the median time on critical moments against the rest, and how many times the player switched away from the page while it was their move. Revisit once cleared and confirmed cases give both kinds.");
out();
out("## Opening theory");
out();
{
  const T = theory;
  const tot = (h: readonly number[]) => h.reduce((a, b) => a + b, 0);
  const still = (h: readonly number[], k: number) => pct(tot(h.slice(k)) / tot(h));
  const own = (h: readonly number[]) => (h.reduce((a, c, i) => a + c * (i - FAIRPLAY.signals.bookPlies), 0) / tot(h) / 2).toFixed(1);
  out(`Moves into well-known positions aren't scored (chess \`theory.ts\`): the set holds ${T.set.size.toLocaleString("en-US")} positions: those of the Lichess masters database reached by moves of ${T.bar}+ games (${T.set.masters.toLocaleString("en-US")}) and those along our named openings (${T.set.named.toLocaleString("en-US")}), some of them both. How far real games stay in it (\`theory-real.ts\`: Lichess's rated blitz and rapid games of Jan 1, 2024, whose two players average within 100 of the rating), and how far a prepared player's do (masters' lines, each move as often as masters play it, against a real opponent at the rating):`);
  out();
  out("| Rating | Real games | In theory past the book (9+ plies) | 12+ plies | 16+ plies | Own moves past the book it removes (mean) | Prepared: 9+ plies | 12+ | 16+ | removes |");
  out("| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |");
  for (const b of Object.keys(T.real)) {
    const r = T.real[b]!.from;
    const p = T.prep[b]!.from;
    out(`| ${b} | ${T.real[b]!.games.toLocaleString("en-US")} | ${still(r, 9)} | ${still(r, 12)} | ${still(r, 16)} | ${own(r)} | ${still(p, 9)} | ${still(p, 12)} | ${still(p, 16)} | ${own(p)} |`);
  }
  out();
  const w = (b: string, k: string) => T.window[b]![k]!;
  const rep = (b: string, k: string) => (T.repeats[b]![k]!.reduce((a, c, i) => a + c * i, 0) / tot(T.repeats[b]![k]!)).toFixed(2);
  out(`Each game draws its first counting ply from these (a prepared player's from the walks); before it the sim scores nothing, as production asks no device for it. The prepared player's first ${PREP_MOVES} moves after the book are masters' lines until the game leaves theory, then the strong engine's. **Repeats** (a player's own earlier games carrying a game further, measured on the same real players): a game's path past public theory repeats one of theirs for ${Object.keys(T.real).map((b) => `${rep(b, "10+")} at ${b}`).join(", ")} of their own moves a game, with 10 or more earlier games; in the ${PREP_MOVES} moves after the book, the share of their moves played in a position they'd had before with the same move, path or not: ${Object.keys(T.real).map((b) => `${pct(w(b, "10+")[3] / Math.max(1, w(b, "10+")[1]))} at ${b}`).join(", ")}.${REPEATS_ON ? " This run carries each game past theory by the path's repeats (DUEL_REPEATS=1)." : ""}${THEORY_ON ? "" : " This run counts from the book (DUEL_NOTHEORY=1)."}`);
}
out();
out("## What this can't tell");
out();
out("- Real people aren't Maia, and they aren't Stockfish's limited strength either. The held-out rows say how the check behaves when people play unlike the model that scores them; real people's misfit could be larger or smaller. Calibrating on real games is the next job (`notes/briefs/duel-detection-real-games.md` on the director's notes).");
out("- People who improve, and players returning stronger than their rating, are reviewed more often than steady players. A review holds their rank until a person looks; the reviewer's brief says what an honest improver's games look like.");
out("- The deep check is emulated with the same family of engine as the sim's cheater, and its group's Maia moves outside the emulation read as mistakes: its catch is the optimistic side, its honest rows the cautious side.");
out("- Engine users here copy a single strong engine. One that plays a weaker engine (a rating-limited bot) looks more like a stronger person.");
out("- The results model is Elo's with an assumed engine strength; real results follow clocks too.");
out("- Theory here is where real games near the rating leave it, applied to the bank's own positions, which aren't theory positions. An engine user loses the evidence of those plies, which a real theory move wouldn't carry, so the small loss of catch past Maia's range against counting from the book (DUEL_NOTHEORY=1, paired) is likely smaller in real games.");

/** One line of catch rates for a threshold set (the director's other choice). */
function catchLine(ss: Scored[]): string {
  const b = byKind(ss);
  const get = (name: string) => [...b.entries()].find(([k]) => k.name === name)?.[1];
  const r = (name: string, n: number) => {
    const x = get(name);
    return x ? pct(within(x, n)) : "–";
  };
  return `every move after game 1 ${FAST_RATINGS.map((x) => `${x} ${r(`Engine every move, settled at ${x}`, 1)}`).join(", ")}; within 5 past the range ${TOP_RATINGS.map((x) => `${x} ${r(`Engine every move, settled at ${x}`, 5)}`).join(", ")}`;
}
const others = SETS.slice(1).map((st) => ({ st, ss: score(all, st.d) }));
if (others.length) {
  out();
  out("## Other threshold sets");
  out();
  for (const { st, ss } of others) {
    const th = ss.filter((x) => x.kind.group === "heldTop");
    out(`- **${st.name}** (above ${JSON.stringify(st.d.above)}): held out, steady ${per1000(honestRate(ss, "held").rate)} per 1,000; past the range ${range(th.filter((x) => x.flagAt >= 0).length, Math.max(1, th.length))}; ${catchLine(ss)}.`);
  }
}

// The summary at the top.
const climbLine = KINDS.filter((k) => k.group === "climb").map((k) => {
  const x = g(k.name);
  const gains = x.map(gained).filter((v) => !Number.isNaN(v));
  // (A climb first, then the engine from game `from`: reviewed within so many of its engine games.)
  if (k.from) return `${k.name.toLowerCase()}: reviewed within 1 / 3 / 10 engine games ${[1, 3, 10].map((n) => pct(within(x, k.from! + n))).join(" / ")}${gains.length ? `, after +${Math.round(median(gains))} (median)` : ""}, ${pct(watchWithin(x, k.games ?? LONG_GAMES))} at watch`;
  return `${k.name.split(":")[0]!.toLowerCase()} ${pct(within(x, LONG_GAMES))} reviewed within ${LONG_GAMES} games${gains.length ? `, after +${Math.round(median(gains))} (median)` : ""}, ${pct(watchWithin(x, LONG_GAMES))} at watch`;
});
lines.splice(
  at0,
  0,
  "## In short",
  "",
  `- **Honest players (held out, the number the bars are set on):** **${range(heldAll.filter((s) => s.flagAt >= 0).length, heldAll.length)} per 1,000** steady players are reviewed within ${GAMES} games (Stockfish's limited strength at 1500 to 2100, settled and new; ${nHeld.toLocaleString("en-US")} people). Improving 1300 to 1800 in 50 games: ${heldRow(IMPROVE_FAST)} over ${LONG_GAMES} games; 1500 to 1800 in 100: ${heldRow(IMPROVE_SLOW)}. Returning at 1800 to an account settled at 1400: ${heldRow(RETURNING)}. Seeded at 2000 playing at 2100: ${heldRow(SEEDED_HELD)}. With engine-checked preparation at 2100: ${heldRow(PREP_NAME(2100))}. A review is a person's look with the rank held, never a ban.`,
  `- **Past Maia's range (honest):** ${tops.map(([k, x]) => `${k.name.replace("Stockfish's limited strength at ", "").replace(", settled (held out)", "").replace(" (held out)", "").replace(` with engine-checked preparation (${PREP_DESC}), settled`, " with preparation")} ${range(flagged(x), x.length)}`).join("; ")} per 1,000 reviewed within their careers.`,
  `- **Past Maia's range (engine users on every move)**, reviewed after 1 / 2 / 3 / 5 / 10 games: ${topCheats.filter(([k]) => k.name.startsWith("Engine every move")).map(([k, x]) => `${k.name.replace("Engine every move, ", "").replace("settled at ", "")} ${[1, 2, 3, 5, 10].map((n) => pct(within(x, n))).join(" / ")}`).join("; ")}. On the devices' numbers alone (the floor), within 5: ${topNames.map((n) => `${n.replace("Engine every move, settled at ", "")} ${pct(within(floor.get(KINDS.find((k) => k.name === n)!)!, 5))}`).join(", ")}.`,
  `- **An engine user on every move** within the range is flagged for review after game 1: ${FAST_RATINGS.map((r) => `settled at ${r} ${pct(within(g(`Engine every move, settled at ${r}`), 1))}`).join(", ")}; a brand-new account ${pct(within(g(NEW_ENGINE), 1))}. Within 5 games: ${FAST_RATINGS.map((r) => `${r} ${pct(within(g(`Engine every move, settled at ${r}`), 5))}`).join(", ")}, new ${pct(within(g(NEW_ENGINE), 5))}, new accounts seeded at ${SEEDED.map((r) => `${r} ${pct(within(g(`Engine every move, a new account seeded at ${r}`), 5))}`).join(", ")}.`,
  `- **Part-time:** the engine on 30% of moves, flagged within 30 games: ${PART_RATINGS.map((r) => `at ${r} ${pct(within(g(`Engine on 30% of moves, settled at ${r}`), 30))}`).join(", ")}. On 40% at 1500: ${pct(within(g("Engine on 40% of moves, settled at 1500"), 30))} within 30. At critical moments only: ${pct(within(g(CRIT), 5))} within 5. Its 2nd or 3rd choice: ${pct(within(g(SECOND), 30))} within 30.`,
  `- **Climbers:** ${climbLine.join("; ")}.`,
  `- **The deep check's queue** at ${DAILY} daily players: about ${deepSides} sides a day, ${(cpuS / 3600).toFixed(1)} vCPU-hours on our residents' host ($${(cpuS * 0.00002).toFixed(2)} a day).`,
  ...others.map(({ st, ss }) => `- **At ${st.name}:** held out, steady ${per1000(honestRate(ss, "held").rate)} per 1,000; ${catchLine(ss)}.`),
  "",
);
writeFileSync(process.env.DUEL_OUT ?? root + "reports/fairplay-duel.md", lines.join("\n") + "\n");
console.log(`reports/fairplay-duel.md written in ${Math.round((Date.now() - t0) / 1000)} s${process.env.DUEL_MERGE ? `; ${missed} scorings weren't in the shards' files (scored here)` : ""}`);
void duelHonest;
