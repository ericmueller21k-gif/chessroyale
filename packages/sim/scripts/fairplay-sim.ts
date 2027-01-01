/**
 * The fair-play simulation: cheater bots and honest players of many strengths in simulated Crowd 50 v 50 matches,
 * scored by the same code the server runs (core/fairplay.ts). Measures, for each threshold set, the catch rate within
 * 1, 2 and 5 matches per cheater type, and false flags and false bans per 1,000 honest players at each strength.
 * Writes reports/fairplay.md.
 *
 * No engine runs here: every position comes from the bank (fairplay-bank.ts), analyzed once. Honest players pick the
 * way Stockfish's own limited strength does (src/skill.ts, from the bank's MultiPV-4 lines at each depth); cheaters
 * copy the bank's strong engine (the full network at 1M nodes); every pick is scored with the judges' numbers.
 *
 *   npx tsx packages/sim/scripts/fairplay-sim.ts [players=2000] [matches=5]
 *
 * Other modes (environment variables): FAIRPLAY_SETS='name:levels.banEvidence=8,signals.strengthCap=2800;…' adds
 * threshold sets to compare; FAIRPLAY_GRID=1 prints one line per set instead of the report; FAIRPLAY_USE_FITTED=1 uses
 * the models fitted in this run instead of settings.ts's; FAIRPLAY_DIAG / DIAG2 / DIAG3 / DIAG4 print distributions
 * and the model's calibration; FAIRPLAY_BANNED=1 lists the honest players a set would ban, match by match.
 * FAIRPLAY_DEEP_BOTH='<files>' (deep-one-search.ts's, comma-separated) plays every match once and reads it twice, the deep re-check as
 * groups of 8 and as one search: each player whose level differs, and how far each match's score and evidence move.
 */
import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { fileURLToPath } from "node:url";
import { CROWD_KNOCKOUTS, CROWD_STAGE_ROUNDS, FAIRPLAY, RATING_CURVE, mulberry32 } from "@chessroyale/core";
import { deepResult, outside, looksHuman, honestChance, matchSignals, moveEvidence, nearBest, playerLevel, referenceStrength, skipReason, crowdRate, type FairLevel, type FairLevels, type FairMove, type FairScore, type FairSignals, type FairSummary } from "@chessroyale/anticheat";
import { bankCounted } from "../src/bank-counted.ts";
import { pickDepth, randUint, skillPick } from "../src/skill.ts";
import type { BothWays } from "./deep-one-search.ts";
import type { BankGame, BankPosition } from "./fairplay-bank.ts";
import { MAIA_FILE, MAIA_RATINGS, type MaiaEntry } from "./fairplay-maia.ts";

const root = fileURLToPath(new URL("../../../", import.meta.url));
const PLAYERS = Number(process.argv[2] ?? 2000);
const MATCHES = Number(process.argv[3] ?? 5);
let seeded = mulberry32(2026);
const rng = () => seeded();
const rand = randUint(rng);
/** Starts the draws again from `seed` (FAIRPLAY_RELEASE: each kind its own, so a shard plays a kind exactly as one box does). */
const reseed = (seed: number) => void (seeded = mulberry32(seed));

// ---------------- The bank ----------------

/** Every bank position by its FEN (the deep re-check looks moves up). */
const byFen = new Map<string, { cheat: string[]; top: string[]; exp: Map<string, number>; bestExp: number }>();

function loadBank(): BankGame[] {
  const packed = root + "packages/sim/data/fairplay-bank.json.gz";
  if (existsSync(packed)) return JSON.parse(gunzipSync(readFileSync(packed)).toString()) as BankGame[];
  const dir = root + "packages/sim/data/fairplay-bank/";
  return readdirSync(dir)
    .filter((f) => f.endsWith(".json"))
    .map((f) => JSON.parse(readFileSync(dir + f, "utf8")) as BankGame);
}

/** A bank position ready to play: every move's judged expected score, the best, complexity, difficulty. */
interface Pos {
  ply: number;
  fen: string;
  legal: number;
  exp: Map<string, number>;
  best: string;
  bestExp: number;
  near: number;
  gap: number | null;
  recapture: boolean;
  sh: Record<number, [string, number][]>;
  maxDepth: number;
  cheat: string[];
  /** Share of 1500-strength honest players who miss the best move (the time model's difficulty). */
  diff: number;
  /** The judges' best moves, best first (the deep re-check's candidates). */
  top: string[];
  /** Maia's likeliest moves at each rating (fairplay-maia.ts), when its file is there. */
  maia?: Record<number, [string, number][]>;
}

function prepare(p: BankPosition): Pos {
  const exp = new Map<string, number>([...p.top, ...Object.entries(p.extra)]);
  let best = p.top[0]![0];
  for (const [m, e] of exp) if (e > exp.get(best)!) best = m;
  const bestExp = exp.get(best)!;
  const losses = p.top.map(([, e]) => Math.max(0, (bestExp - e) * 100)).sort((a, b) => a - b);
  const depths = Object.keys(p.sh).map(Number);
  const pos: Pos = {
    ply: p.ply,
    fen: p.fen,
    legal: p.legal,
    exp,
    best,
    bestExp,
    near: losses.filter((l) => l <= FAIRPLAY.signals.nearPoints).length,
    gap: losses.length > 1 ? losses[1]! : null,
    recapture: !!p.last && best.slice(2, 4) === p.last.slice(2, 4),
    sh: p.sh,
    maxDepth: Math.max(...depths),
    cheat: p.cheat.length ? p.cheat : [best],
    diff: 0,
    top: [...exp.entries()].sort((a, b) => b[1] - a[1]).slice(0, FAIRPLAY.deep.candidates).map(([m]) => m),
  };
  let miss = 0;
  for (let i = 0; i < 200; i++) if (loss(pos, honestPick(pos, 1500)) > FAIRPLAY.signals.foundLoss) miss++;
  pos.diff = miss / 200;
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
  const lines = pos.sh[d] ?? pos.sh[pos.maxDepth]!;
  return skillPick(lines, elo, rand);
}

// ---------------- Players ----------------

const gauss = () => Math.sqrt(-2 * Math.log(Math.max(1e-12, rng()))) * Math.cos(2 * Math.PI * rng());
const clockMs = 20_000;
/** Honest thinking: longer on harder moves (lognormal around 3.5 s + 9 s × difficulty). */
const honestThink = (pos: Pos) => Math.max(800, Math.min(clockMs, Math.exp(Math.log(3500 + 9000 * pos.diff) + 0.5 * gauss())));
/** Copying an engine: 3-12 s whatever the position (the brief's "human-like delays"). */
const engineThink = () => 3000 + 9000 * rng();

/**
 * The cheater's engine (whatever app they run) against our deep re-check (Stockfish 17.1, the full network): two
 * strong engines don't always agree on the best move. Here the cheater's top move is ours this often, else our second
 * choice: a conservative stand-in for a different engine, depth or version.
 */
const ENGINE_AGREE = 0.85;
const engineMove = (p: Pos) => (rng() < ENGINE_AGREE ? p.cheat[0]! : (p.cheat[1] ?? p.cheat[0]!));

interface Kind {
  name: string;
  /** Honest strength (UCI_Elo), or the cheater's own strength for the moves it plays itself. */
  elo: number;
  cheat?: (pos: Pos, own: string, rate: number) => string | null;
  /** An honest player who picks otherwise than Stockfish's limited strength (Maia: a strong person). */
  pick?: (pos: Pos) => string;
  /** Cheaters on 20-40% of moves draw their rate per player. */
  rate?: () => number;
}

const HONEST: Kind[] = [1200, 1500, 1800, 2000, 2200, 2400, 2500, 2600, 2700].map((elo) => ({ name: `Honest ${elo}`, elo }));
const CHEATERS: Kind[] = [
  { name: "Full engine (top move, 3-12 s)", elo: 1500, cheat: (p) => engineMove(p) },
  { name: "Engine on 20-40% of moves (a 1500 player)", elo: 1500, rate: () => 0.2 + 0.2 * rng(), cheat: (p, _o, r) => (rng() < r ? engineMove(p) : null) },
  { name: "Engine on 20-40% of moves (a 1900 player)", elo: 1900, rate: () => 0.2 + 0.2 * rng(), cheat: (p, _o, r) => (rng() < r ? engineMove(p) : null) },
  { name: "Engine in hard positions only (a 1500 player)", elo: 1500, cheat: (p) => (p.diff >= 0.6 ? engineMove(p) : null) },
  { name: "Engine when its own move is a mistake (a 1500 player)", elo: 1500, cheat: (p, own) => (loss(p, own) >= 5 ? engineMove(p) : null) },
  {
    name: "Blended: the engine's 1st, 2nd or 3rd choice (50/30/20%)",
    elo: 1500,
    cheat: (p) => {
      const r = rng();
      return p.cheat[r < 0.5 ? 0 : r < 0.8 ? 1 : 2] ?? p.cheat[0]!;
    },
  },
  // Engine Eddie (the live demo, Nov 11): every pick another engine's top move, here the judges' own quick search (the browser engine,
  // 250k nodes), which is our deep re-check's exact best about as often as the live demo's Stockfish 19 was our 17.1's (74%).
  { name: "Another engine's top move every move (Eddie-like)", elo: 1500, cheat: (p) => p.best },
  // (Eric, Nov 11: "People easily get around that by playing the second or third best move.")
  { name: "The engine's 2nd or 3rd choice every move", elo: 1500, cheat: (p) => p.cheat[rng() < 0.5 ? 1 : 2] ?? p.cheat[1] ?? p.cheat[0]! },
];

/** Strong people (Maia-3, fairplay-maia.ts): its likeliest move ("raw", as the demo's Strong Sam), or drawn as people vary. */
const maiaPick = (rating: number, drawn: boolean) => (p: Pos): string => {
  const ms = p.maia?.[rating];
  if (!ms?.length) return honestPick(p, rating);
  if (!drawn) return ms[0]![0];
  // Temperature 1, top-p 0.95 (the demo's everyday players' draw).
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
const MAIA: Kind[] = MAIA_RATINGS.flatMap((elo) => [
  { name: `Maia ${elo} (likeliest move)`, elo, pick: maiaPick(elo, false) },
  { name: `Maia ${elo} (drawn)`, elo, pick: maiaPick(elo, true) },
]);

interface Subject {
  kind: Kind;
  rate: number;
  /** Same phone (switches apps to the engine: a look-away on each engine move) or a second device. */
  samePhone: boolean;
  summaries: (FairSummary & { at: number })[];
  /** The highest level reached after each match (index: match number - 1). */
  levels: FairLevel[];
  movesByMatch: FairMove[][];
}

// ---------------- A match ----------------

const KNOCKOUTS = CROWD_KNOCKOUTS.team.map((k) => k / 2); // per team
// A team's picks before each cut: CROWD_STAGE_ROUNDS' plies added up, one pick a team in every two (10, 15, 19, …).
const CUT_AFTER = KNOCKOUTS.map((_, i) => CROWD_STAGE_ROUNDS.slice(0, i + 1).reduce((a, b) => a + b, 0) / 2);

interface Seat {
  subject: Subject | null;
  elo: number;
  score: number;
  think: number;
  alive: boolean;
  moves: FairMove[];
}

/**
 * One team's side of a 50 v 50: its seats pick on its plies, a cut after each stage's picks (CUT_AFTER). `whole`: no cuts, every ply
 * of its side to the bank game's end (a long game played alone: the review of #629, m4).
 */
function playTeam(game: Pos[], color: 0 | 1, seats: Seat[], crowdInfo: boolean, whole = false) {
  const plies = game.filter((p) => p.ply % 2 === color);
  let cut = 0;
  for (let k = 0; k < plies.length && (whole || cut < KNOCKOUTS.length); k++) {
    const pos = plies[k]!;
    const alive = seats.filter((s) => s.alive);
    const picks = alive.map((s) => {
      const sub = s.subject;
      const own = sub?.kind.pick ? sub.kind.pick(pos) : honestPick(pos, s.elo);
      const engine = sub?.kind.cheat ? sub.kind.cheat(pos, own, sub.rate) : null;
      const move = engine ?? own;
      const think = engine ? engineThink() : honestThink(pos);
      const away = engine && sub!.samePhone ? (rng() < 0.9 ? 1 : 0) : rng() < 0.02 ? 1 : 0;
      return { s, move, l: loss(pos, move), think, away };
    });
    const avg = picks.reduce((a, p) => a + p.l, 0) / picks.length;
    const foundAll = picks.filter((p) => p.l <= FAIRPLAY.signals.foundLoss).length;
    const tally = new Map<string, number>();
    for (const p of picks) tally.set(p.move, (tally.get(p.move) ?? 0) + 1);
    for (const p of picks) {
      p.s.score += avg - p.l;
      p.s.think += p.think;
      if (!p.s.subject) continue;
      const f = p.l <= FAIRPLAY.signals.foundLoss ? 1 : 0;
      p.s.moves.push({
        ply: pos.ply,
        fen: pos.fen,
        move: p.move,
        best: pos.best,
        loss: Math.round(p.l * 100) / 100,
        bestExp: pos.bestExp,
        near: pos.near,
        gap: pos.gap,
        crowd: crowdInfo ? picks.length - 1 : 0,
        crowdFound: crowdInfo ? foundAll - f : 0,

        ...(crowdInfo
          ? {
              picks: Object.fromEntries(
                [...tally.entries()]
                  .map(([m, n]) => [m, n - (m === p.move ? 1 : 0)] as const)
                  .filter(([, n]) => n > 0)
                  .sort((a, b) => b[1] - a[1])
                  .slice(0, 6),
              ),
            }
          : {}),
        thinkMs: Math.round(p.think),
        away: p.away,
        legal: pos.legal,
        top: pos.top,
        ...(pos.recapture ? { recapture: true } : {}),
      });
    }
    // The cuts: after each stage's picks, the lowest scores go (less thinking wins a tie).
    if (!whole && k + 1 === CUT_AFTER[cut]) {
      const order = alive.sort((a, b) => a.score - b.score || b.think - a.think);
      for (const s of order.slice(0, KNOCKOUTS[cut]!)) s.alive = false;
      cut++;
    }
  }
}

/** A crowd player's strength: the population, UCI_Elo ~ N(1500, 350). */
const crowdElo = () => Math.max(900, Math.min(2700, 1500 + 350 * gauss()));

function playMatch(games: Pos[][], subjects: Subject[], at: number, crowdInfo: boolean, whole = false) {
  const game = games[Math.floor(rng() * games.length)]!;
  // Subjects spread over both teams; the rest of each team of 50 is the crowd.
  const teams: Seat[][] = [[], []];
  subjects.forEach((sub, i) => {
    // An honest player's form varies from match to match (a good day): conservative for false flags.
    const elo = sub.kind.cheat ? sub.kind.elo : Math.max(900, Math.min(2850, sub.kind.elo + 100 * gauss()));
    teams[i % 2]!.push({ subject: sub, elo, score: 0, think: 0, alive: true, moves: [] });
  });
  for (const t of teams) while (t.length < 50) t.push({ subject: null, elo: crowdElo(), score: 0, think: 0, alive: true, moves: [] });
  playTeam(game, 0, teams[0]!, crowdInfo, whole);
  playTeam(game, 1, teams[1]!, crowdInfo, whole);
  for (const seat of [...teams[0]!, ...teams[1]!]) {
    const sub = seat.subject;
    if (!sub) continue;
    sub.movesByMatch.push(seat.moves);
  }
}

// ---------------- Running everything ----------------

/** The positions deep-one-search.ts read both ways; with them, only the games they cover whole are played. */
const both = new Map((process.env.FAIRPLAY_DEEP_BOTH ?? "").split(",").filter(Boolean).flatMap((f) => JSON.parse(readFileSync(f, "utf8")) as BothWays[]).map((x) => [x.fen, x]));
const games = loadBank()
  .filter((g) => !both.size || g.positions.every((p) => both.has(p.fen) || !bankCounted(p)))
  .sort((a, b) => a.g - b.g)
  .map((g) => g.positions.map(prepare));
const positions = games.flat();
for (const p of positions) byFen.set(p.fen, p);
console.log(`bank: ${games.length} games, ${positions.length} positions`);
const maiaData: Record<string, MaiaEntry> | null = existsSync(MAIA_FILE) ? (JSON.parse(gunzipSync(readFileSync(MAIA_FILE)).toString()) as Record<string, MaiaEntry>) : null;
if (maiaData)
  for (const p of positions) {
    const e = maiaData[p.fen];
    if (!e) continue;
    p.maia = e.r;
    // (Moves only Maia would play, scored by the same judge search; the judged best stays as the bank has it.)
    for (const [m, x] of Object.entries(e.extra)) if (!p.exp.has(m)) p.exp.set(m, x);
  }
console.log(maiaData ? "Maia's picks loaded (fairplay-maia.ts)" : "no Maia file: run fairplay-maia.ts for the strong-people rows");

/** Plays every subject through `MATCHES` matches, 12 subjects to a match (6 per team). */
function run(kinds: Kind[], n: number, crowdInfo = true, samePhone = false, whole = false): Subject[] {
  const subjects: Subject[] = [];
  for (const kind of kinds) for (let i = 0; i < n; i++) subjects.push({ kind, rate: kind.rate?.() ?? 0, samePhone, summaries: [], levels: [], movesByMatch: [] });
  // Shuffle so each match mixes kinds.
  for (let i = subjects.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [subjects[i], subjects[j]] = [subjects[j]!, subjects[i]!];
  }
  for (let m = 0; m < MATCHES; m++) for (let i = 0; i < subjects.length; i += 12) playMatch(games, subjects.slice(i, i + 12), m, crowdInfo, whole);
  return subjects;
}

/** A threshold set: the signals, score and levels groups, the deep re-check's queue score and its near-best loss (FAIRPLAY.deep). */
type Settings = { signals: FairSignals; score: FairScore; levels: FairLevels; queueScore: number; near: number };
const rank: Record<FairLevel, number> = { none: 0, watch: 1, review: 2, ban: 3 };

/** Scores every subject's matches with a settings set: the level after each match. */
/**
 * The deep re-check of one match's counted moves, as the server does it afterwards: our deep engine's best (the bank's
 * full-network engine) among the judges' top moves and the pick, the pick's rank and loss. The bank has no deep engine scores, so a
 * pick other than its best loses what the judges see between the two either way round (Nov 11): where the judges prefer the pick,
 * the two engines disagree by about that much (before, such a pick lost nothing: every other engine's top move "near the best").
 */
/** Which of the two a match is read with (FAIRPLAY_DEEP_BOTH), and the one search's picks outside its 8. */
let way: "groups" | "one" | null = null;
/** A pick by the real engine's search of its position, in groups or in one (null: a position nobody searched). */
function read(m: FairMove, how: "groups" | "one"): FairMove["deep"] | null {
  const x = both.get(m.fen);
  if (!x) return null;
  if (how === "groups") return deepResult(m.move, x.groups);
  if (x.top.some((t) => t.move === m.move)) return deepResult(m.move, x.top);
  const two = x.more.find((y) => y.move === m.move)?.two;
  // (Not searched again: far from the best by the groups, so its loss there stands.)
  const best = Math.max(...x.top.map((t) => t.expected));
  const expected = two ? outside(m.move, x.top, two)! : best - deepResult(m.move, x.groups)!.loss / 100;
  return deepResult(m.move, [...x.top, { move: m.move, expected }]);
}
function deepCheck(moves: FairMove[], st: Settings): FairMove[] {
  return moves.map((m) => {
    if (skipReason(m, st.signals) !== null) return m;
    if (way) {
      const deep = read(m, way);
      return deep ? { ...m, deep } : m;
    }
    const pos = byFen.get(m.fen)! as Pos;
    const order = [...new Set([pos.cheat[0]!, ...pos.cheat.slice(1), ...pos.top])];
    const at = order.indexOf(m.move);
    const rank = at >= 0 ? at + 1 : order.length + 1;
    const lost = m.move === pos.cheat[0] ? 0 : Math.round(Math.abs(m.loss - loss(pos, pos.cheat[0]!)) * 100) / 100;
    return { ...m, deep: { best: pos.cheat[0]!, rank, loss: lost, top: order.slice(0, 3) } };
  });
}

function evaluate(subjects: Subject[], st: Settings) {
  const HOUR = 3_600_000;
  for (const sub of subjects) {
    sub.summaries = [];
    sub.levels = [];
    let best: FairLevel = "none";
    const checked: boolean[] = [];
    sub.movesByMatch.forEach((raw, m) => {
      const at = (m + 1) * HOUR;
      const refAt = (i: number) => referenceStrength(sub.summaries.slice(0, i).map((s) => s.perf), null);
      let summary = { ...matchSignals(raw, refAt(m), st.signals, st.score, st.near), at };
      let lv = playerLevel([...sub.summaries, summary], at + 1, st.levels).level;
      // Queued for the deep re-check (a flagged match, or a player already watched), done before their next match.
      // As on the server, once a player is flagged every earlier match still kept is checked too (it can clear them).
      if (summary.score >= st.queueScore || lv !== "none" || best !== "none") {
        summary = { ...matchSignals(deepCheck(raw, st), refAt(m), st.signals, st.score, st.near), at };
        checked[m] = true;
        for (let i = 0; i < m; i++) {
          if (checked[i]) continue;
          sub.summaries[i] = { ...matchSignals(deepCheck(sub.movesByMatch[i]!, st), refAt(i), st.signals, st.score, st.near), at: sub.summaries[i]!.at };
          checked[i] = true;
        }
        lv = playerLevel([...sub.summaries, summary], at + 1, st.levels).level;
      }
      sub.summaries.push(summary);
      if (rank[lv] > rank[best]) best = lv;
      sub.levels.push(best);
    });
  }
}

/** Share of subjects of a kind at `level` or above within `k` matches. */
const reached = (subs: Subject[], level: FairLevel, k: number) => subs.filter((s) => rank[s.levels[Math.min(k, s.levels.length) - 1]!] >= rank[level]).length / subs.length;
const pct = (x: number) => `${(100 * x).toFixed(x < 0.1 && x > 0 ? 1 : 0)}%`;
const per1000 = (x: number) => (x === 0 ? "0" : (1000 * x).toFixed(1));
const quant = (xs: number[], q: number) => {
  const s = [...xs].sort((a, b) => a - b);
  return s.length ? s[Math.min(s.length - 1, Math.floor(q * s.length))]! : NaN;
};

const t0 = Date.now();

// FAIRPLAY_RELEASE=1 (the way out of the engine pool, Nov 30; FAIRPLAY.release; core looksHuman; the crowd's automatic release since Dec 2,
// server fairplay.ts crowdPoolAct): each kind pooled at its first match and played through MATCHES matches, every one deep-checked in full
// as a pooled player's are. After each, as the server does: the lock (playerLevel over the newest 20 pool matches at the ban level), then
// the release. Two releases side by side (the #1139 delta review's D2): "every match", a look after each of the first LOOKS matches (the
// server's rule before D2), and "one look", looksHuman over the first `release.lookAt` pool matches only (once those are deep-checked: the
// rule since D2). The first release counts (a second pooling goes to a person). Each kind is seeded by its place, so SHARD=i/N (one kind
// in every N) plays a kind as one box does; a shard writes its kinds' rows only. Writes reports/fairplay-release.md and stops.
if (process.env.FAIRPLAY_RELEASE) {
  const st: Settings = { signals: FAIRPLAY.signals, score: FAIRPLAY.score, levels: FAIRPLAY.levels, queueScore: FAIRPLAY.deep.queueScore, near: FAIRPLAY.deep.nearBestLoss };
  const LOOKS = Number(process.env.FAIRPLAY_RELEASE_LOOKS ?? Math.max(1, MATCHES - 5));
  const once = FAIRPLAY.release.lookAt;
  const [shard, shards] = (process.env.SHARD ?? "0/1").split("/").map(Number) as [number, number];
  const rows = [
    "# The way out of the engine pool: the simulation",
    "",
    `\`FAIRPLAY_RELEASE=1 npx tsx packages/sim/scripts/fairplay-sim.ts ${PLAYERS} ${MATCHES}\` (fairplay-sim.ts's players and bank; on GitHub's runners, one kind a runner: \`SHARD\`). Each player pooled before their first match and played through ${MATCHES} matches, every one deep-checked in full (as a pooled player's are). After each match, as the server does (\`crowdPoolAct\`): **the lock** (the newest 20 pool matches at the crowd's ban level: pooled until a person decides), then **the release** ("Looks human now", \`FAIRPLAY.release\`: the newest ${FAIRPLAY.release.matches} with ${FAIRPLAY.score.minCounted}+ counted moves, each deep-checked, at strength ${FAIRPLAY.release.maxPerf} or under and evidence ${FAIRPLAY.release.maxEvidence} or under, no more top-3 picks and no more engine-like ones than honest players that strong (\`top3\`, \`like\`), none since the pooling at the one-match bar). The first release counts: a second pooling goes to a person.`,
    "",
    `- **Every match** (the server's rule before the #1139 delta review's D2): a look after each of the first ${LOOKS} matches, each a new window of the newest ${FAIRPLAY.release.matches}.`,
    `- **One look** (the rule since D2, \`release.lookAt\`): looksHuman over the first ${once} pool matches only, a fixed set, so it reads them once (when they're all deep-checked); the lock still after every match.`,
    `- **Again within 5:** of those released by "every match", the share pooled again within 5 matches after it (the closer watch: their matches since the release at the ban level).`,
    "",
    `| Who | Players | Every match: out within ${once} / 40 / ${LOOKS} matches (per 1,000) | Every match: locked first (per 1,000) | Every match: out, then pooled again within 5 | One look: out (per 1,000) | One look: locked within ${LOOKS} (per 1,000) | Matches with ${FAIRPLAY.score.minCounted}+ counted moves in the first ${once} (median) |`,
    "| --- | --- | --- | --- | --- | --- | --- | --- |",
  ];
  const head = rows.length;
  const H = 3_600_000;
  const kinds = [...CHEATERS, ...HONEST.filter((k) => k.elo >= 1800), ...(maiaData ? MAIA : [])];
  kinds.forEach((kind, ki) => {
    if (ki % shards !== shard) return;
    reseed(2026 + ki);
    const subs = run([kind], Math.round(PLAYERS / 4));
    const out = [0, 0, 0];
    let locked = 0;
    let again = 0;
    let onceOut = 0;
    let onceLocked = 0;
    const enough: number[] = [];
    for (const sub of subs) {
      // (Each match measured against the strength before it, as the server does: the reference from the 10 matches before, the review
      // of #1088, N7.)
      const ms: (FairSummary & { at: number; deepDone: boolean })[] = [];
      let lockAt = 0;
      let outAt = 0;
      let lookOut = false;
      let repooled = false;
      sub.movesByMatch.forEach((raw, m) => {
        const at = (m + 1) * H;
        const ref = referenceStrength(ms.slice(-10).map((x) => x.perf), null);
        ms.push({ ...matchSignals(deepCheck(raw, st), ref, st.signals, st.score, st.near), at, deepDone: true });
        if (m >= LOOKS) {
          // (After a release by every match: the closer watch, their matches since it alone.)
          if (outAt && m < outAt + 5 && playerLevel(ms.slice(outAt), at + 1, st.levels).level === "ban") repooled = true;
          return;
        }
        const inPool = [...ms].reverse();
        if (!lockAt && playerLevel(inPool.slice(0, 20), at + 1, st.levels).level === "ban") lockAt = m + 1;
        if (outAt && m < outAt + 5 && playerLevel(ms.slice(outAt), at + 1, st.levels).level === "ban") repooled = true;
        if (!lockAt && !outAt && looksHuman(inPool, 1)) outAt = m + 1;
        if (m + 1 === once && !lockAt) lookOut = looksHuman(ms, 1);
      });
      [once, 40, LOOKS].forEach((k, i) => outAt && outAt <= k && out[i]!++);
      if (lockAt && !outAt) locked++;
      if (outAt && repooled) again++;
      if (lookOut) onceOut++;
      // (One look: locked before it, or after it when it didn't release them.)
      if (lockAt && !lookOut) onceLocked++;
      enough.push(ms.slice(0, once).filter((m) => m.counted >= FAIRPLAY.score.minCounted).length);
    }
    const n = subs.length;
    rows.push(
      `| ${kind.name} | ${n} | ${out.map((x) => per1000(x / n)).join(" / ")} | ${per1000(locked / n)} | ${out[2] ? pct(again / out[2]) : "–"} | ${per1000(onceOut / n)} | ${per1000(onceLocked / n)} | ${quant(enough, 0.5)} |`,
    );
    console.log(rows.at(-1));
  });
  const text = (shards > 1 ? rows.slice(head) : rows).join("\n") + "\n";
  writeFileSync(root + "reports/fairplay-release.md", text);
  console.log(text);
  process.exit(0);
}

const honest = run(HONEST, PLAYERS);
const cheaters = run(CHEATERS, Math.round(PLAYERS / 4));
const cheatersSame = run(CHEATERS, Math.round(PLAYERS / 8), true, true);
const honestFew = run(HONEST.filter((k) => k.elo >= 2200), Math.round(PLAYERS / 2), false);
const cheatersFew = run(CHEATERS, Math.round(PLAYERS / 8), false);
const maiaHonest = maiaData ? run(MAIA, PLAYERS) : [];
// (A whole game alone: no crowd, no cuts, every move of one side; strong people only, for sustained strength. The review of #629, m4.
// Played in the report's near-best section, after every other draw, so the rest of the report's numbers stay as they were.)
const STRONG = [...HONEST.filter((k) => k.elo >= 2200), ...(maiaData ? MAIA : [])];
console.log(`played in ${Math.round((Date.now() - t0) / 1000)} s`);

// ---------------- The hard-find model's slope, fitted on honest players ----------------

function fitSlope(): number {
  // found ~ sigmoid(logit(c') + b * (R - 1500) / 400), over honest subjects' counted moves with a crowd; Newton on b.
  const data: { off: number; x: number; y: number }[] = [];
  for (const sub of honest)
    for (const moves of sub.movesByMatch)
      for (const m of moves) {
        if (skipReason(m) !== null || crowdRate(m) === null) continue;
        const c = (m.crowdFound + 0.5) / (m.crowd + 1);
        data.push({ off: Math.log(c / (1 - c)), x: (sub.kind.elo - FAIRPLAY.signals.crowdRating) / 400, y: m.loss <= FAIRPLAY.signals.foundLoss ? 1 : 0 });
      }
  let b = 1;
  for (let it = 0; it < 30; it++) {
    let g = 0;
    let h = 0;
    for (const d of data) {
      const p = 1 / (1 + Math.exp(-(d.off + b * d.x)));
      g += (d.y - p) * d.x;
      h += p * (1 - p) * d.x * d.x;
    }
    b += g / h;
  }
  return Math.round(b * 100) / 100;
}
const slope = fitSlope();
console.log(`fitted hard-find slope: ${slope} (settings: ${FAIRPLAY.signals.hardSlope})`);

/** Logistic regression by Newton's method: y ~ sigmoid(w · x). */
function irls(data: { x: number[]; y: number }[]): number[] {
  const k = data[0]!.x.length;
  let w = new Array<number>(k).fill(0);
  for (let it = 0; it < 40; it++) {
    const g = new Array<number>(k).fill(0);
    const h = Array.from({ length: k }, () => new Array<number>(k).fill(0));
    for (const d of data) {
      const p = 1 / (1 + Math.exp(-d.x.reduce((t, xi, i) => t + xi * w[i]!, 0)));
      for (let i = 0; i < k; i++) {
        g[i]! += (d.y - p) * d.x[i]!;
        for (let j = 0; j < k; j++) h[i]![j]! += p * (1 - p) * d.x[i]! * d.x[j]!;
      }
    }
    // Solve h · step = g (Gaussian elimination).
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
/** The honest-chance models (core/fairplay.ts, honestChance), fitted on honest players' counted moves. */
function fitModels(how: "groups" | "one" | null = null) {
  type D = { x: number[]; y: number }[];
  const withCrowd = { judge: [] as D, deep: [] as D, deep3: [] as D };
  const hardest = { judge: [] as D, deep: [] as D, deep3: [] as D };
  const solo = { judge: [] as D, deep: [] as D, deep3: [] as D };
  for (const sub of honest)
    for (const moves of sub.movesByMatch)
      for (const m of moves) {
        if (skipReason(m) !== null) continue;
        const d = (sub.kind.elo - 1500) / 400;
        const pos = byFen.get(m.fen)!;
        // (By a real reading of the position, FAIRPLAY_DEEP_BOTH: its own best and first 3, as moveEvidence asks for the crowd's share of them.)
        const got = how && read(m, how);
        if (how && !got) continue;
        const top3 = got ? got.top! : [...new Set([pos.cheat[0]!, ...pos.cheat.slice(1), ...(pos as Pos).top])].slice(0, 3);
        for (const which of ["judge", "deep", "deep3"] as const) {
          const y = which === "deep" ? (m.move === top3[0] ? 1 : 0) : which === "deep3" ? (top3.includes(m.move) ? 1 : 0) : m.loss <= FAIRPLAY.signals.foundLoss ? 1 : 0;
          solo[which].push({ x: [1, d], y });
          if (m.crowd < FAIRPLAY.signals.minCrowd) continue;
          const found =
            which === "deep" ? (m.picks?.[top3[0]!] ?? 0) : which === "deep3" ? top3.reduce((t, x) => t + (m.picks?.[x] ?? 0), 0) : m.crowdFound;
          const c = (found + 0.5) / (m.crowd + 1);
          const lc = Math.log(c / (1 - c));
          withCrowd[which].push({ x: [lc, d * lc, 1, d], y });
          if (found / m.crowd < 0.05) hardest[which].push({ x: [1, d], y });
        }
      }
  return {
    findJudge: [...irls(withCrowd.judge), ...irls(hardest.judge)],
    findDeep: [...irls(withCrowd.deep), ...irls(hardest.deep)],
    findDeep3: irls(withCrowd.deep3),
    soloFound: irls(solo.judge),
    soloDeep: irls(solo.deep),
    soloDeep3: irls(solo.deep3),
  };
}
const fitted = fitModels();
console.log(`fitted models: ${JSON.stringify(fitted)}`);
console.log(`settings: ${JSON.stringify({ findJudge: FAIRPLAY.signals.findJudge, findDeep: FAIRPLAY.signals.findDeep, findDeep3: FAIRPLAY.signals.findDeep3, soloFound: FAIRPLAY.signals.soloFound, soloDeep: FAIRPLAY.signals.soloDeep, soloDeep3: FAIRPLAY.signals.soloDeep3 })}`);

// ---------------- Threshold sets ----------------

const base: Settings = { signals: FAIRPLAY.signals, score: FAIRPLAY.score, levels: FAIRPLAY.levels, queueScore: FAIRPLAY.deep.queueScore, near: FAIRPLAY.deep.nearBestLoss };
// (FAIRPLAY_USE_FITTED=1: every set uses the models fitted above, to try them before they go in settings.ts.)
if (process.env.FAIRPLAY_USE_FITTED) base.signals = { ...base.signals, ...fitted };
const SETS: { name: string; st: Settings }[] = [{ name: "settings.ts", st: base }];
for (const extra of (process.env.FAIRPLAY_SETS ?? "").split(";").filter(Boolean)) {
  // FAIRPLAY_SETS='name:levels.banPerf=2800,score.evidencePer=1,signals.soloDeep=-0.5|0.3;…'
  const [name, spec] = extra.split(":");
  const st: Settings = JSON.parse(JSON.stringify(base));
  for (const kv of spec!.split(",")) {
    const [path, v] = kv.split("=");
    const [a, b] = path!.split(".");
    const value = v!.includes("|") ? v!.split("|").map(Number) : Number(v);
    if (b === undefined) (st as unknown as Record<string, unknown>)[a!] = value;
    else (st as unknown as Record<string, Record<string, unknown>>)[a!]![b] = value;
  }
  SETS.push({ name: name!, st });
}

if (both.size) {
  const all = [...honest, ...maiaHonest, ...honestFew, ...cheaters, ...cheatersSame, ...cheatersFew];
  const read2 = (w: "groups" | "one", st: Settings = base) => {
    way = w;
    evaluate(all, st);
    return all.map((x) => ({ levels: [...x.levels], sums: x.summaries.map((m) => ({ score: m.score, evidence: m.evidence, checked: m.deepChecked, match: m.deepMatch })) }));
  };
  const a = read2("groups");
  // FAIRPLAY_DEEP_REFIT=1: the one search with the honest models moved by what a fit on it differs from a fit on the groups.
  let st = base;
  if (process.env.FAIRPLAY_DEEP_REFIT) {
    const [f, g] = [fitModels("groups"), fitModels("one")];
    const moved = (k: "findDeep" | "findDeep3" | "soloDeep" | "soloDeep3") => FAIRPLAY.signals[k].map((v, i) => Math.round((v + g[k][i]! - f[k][i]!) * 100) / 100);
    const used = { findDeep: moved("findDeep"), findDeep3: moved("findDeep3"), soloDeep: moved("soloDeep"), soloDeep3: moved("soloDeep3") };
    st = { ...base, signals: { ...base.signals, ...used } };
    console.log(`refit: ${JSON.stringify(used)}; on the groups ${JSON.stringify(f)}; on the one ${JSON.stringify(g)}`);
  }
  const b = read2("one", st);
  const unread = all.reduce((t, x) => t + x.movesByMatch.flat().filter((m) => skipReason(m) === null && !both.has(m.fen)).length, 0);
  console.log(`${both.size} positions; ${all.length} players of ${MATCHES} matches; ${unread} counted moves with no search`);
  console.log("kind | players | at review or more, in the pool's place: groups, one (only groups / only one) | matches read deep: moves near the best, groups, one | score moved: middle, 99th, most | evidence moved: mean, 99th");
  for (const kind of new Set(all.map((x) => x.kind))) {
    const ix = all.flatMap((x, i) => (x.kind === kind ? [i] : []));
    const over = (l: FairLevel[]) => rank[l.at(-1)!] >= rank.review;
    const A = ix.filter((i) => over(a[i]!.levels));
    const B = ix.filter((i) => over(b[i]!.levels));
    const pairs = ix.flatMap((i) => a[i]!.sums.map((x, m) => [x, b[i]!.sums[m]!] as const)).filter(([x, y]) => x.checked && y.checked);
    const ds = pairs.map(([x, y]) => Math.abs(x.score - y.score));
    const de = pairs.map(([x, y]) => y.evidence - x.evidence);
    const near = (k: 0 | 1) => (100 * pairs.reduce((t, x) => t + x[k].match, 0)) / Math.max(1, pairs.reduce((t, x) => t + x[k].checked, 0));
    console.log(`${kind.name} | ${ix.length} | ${A.length}, ${B.length} (${A.filter((i) => !B.includes(i)).length} / ${B.filter((i) => !A.includes(i)).length}) | ${pairs.length}: ${near(0).toFixed(1)}%, ${near(1).toFixed(1)}% | ${quant(ds, 0.5).toFixed(2)}, ${quant(ds, 0.99).toFixed(2)}, ${Math.max(0, ...ds).toFixed(2)} | ${(de.reduce((t, x) => t + x, 0) / Math.max(1, de.length)).toFixed(2)}, ${quant(de.map(Math.abs), 0.99).toFixed(2)}`);
  }
  // (A game's positions are shared by every player who met it, so the games are what's independent: the shift in each.)
  console.log("honest players of 2400 or more, by game: matches | evidence moved, mean | matches scoring a review by itself: groups, one");
  const gameOf = new Map(games.flatMap((g, n) => g.map((p) => [p.fen, n] as const)));
  const shift = new Map<number, { e: number[]; a: number; b: number }>();
  all.forEach((x, i) => {
    if (!x.kind.name.startsWith("Honest") || x.kind.elo < 2400) return;
    a[i]!.sums.forEach((y, m) => {
      const z = b[i]!.sums[m]!;
      if (!y.checked || !z.checked) return;
      const n = gameOf.get(x.movesByMatch[m]!.filter((v) => both.has(v.fen)).at(-1)!.fen) ?? -1;
      const g = shift.get(n) ?? shift.set(n, { e: [], a: 0, b: 0 }).get(n)!;
      g.e.push(z.evidence - y.evidence);
      g.a += Number(y.score >= FAIRPLAY.levels.reviewOne);
      g.b += Number(z.score >= FAIRPLAY.levels.reviewOne);
    });
  });
  for (const [n, g] of [...shift].sort((x, y) => x[0] - y[0])) console.log(`game ${n} | ${g.e.length} | ${(g.e.reduce((t, x) => t + x, 0) / g.e.length).toFixed(2)} | ${g.a}, ${g.b}`);
  const picks = all.flatMap((x) => x.movesByMatch.flat()).filter((m) => skipReason(m) === null && both.has(m.fen)).map((m) => [read(m, "groups")!, read(m, "one")!] as const);
  const differ = (f: (d: NonNullable<FairMove["deep"]>) => boolean) => `${((100 * picks.filter(([x, y]) => f(x) !== f(y)).length) / picks.length).toFixed(2)}%`;
  console.log(`picks read differently: the best ${differ((d) => d.rank === 1)}, among the first 3 ${differ((d) => d.rank <= 3)}, near the best ${differ((d) => nearBest(d))}; of ${picks.length}`);
  const pos = [...both.values()];
  console.log(`searches a position: groups ${(pos.reduce((t, x) => t + x.searches, 0) / pos.length).toFixed(2)}; one, for each pick ${(1 + picks.length ** -1 * all.flatMap((x) => x.movesByMatch.flat()).filter((m) => skipReason(m) === null && both.has(m.fen) && !both.get(m.fen)!.top.some((t) => t.move === m.move)).length).toFixed(3)}`);
  process.exit(0);
}

if (process.env.FAIRPLAY_DIAG) {
  // Per kind, per match over counted moves: found (judge's best within 1 point), deep match (the strong engine's top
  // move), mean loss.
  const deepTop = new Map<string, string>();
  for (const p of positions) deepTop.set(p.fen, p.cheat[0]!);
  console.log("kind | counted | found share p10/p50/p90 | deep-match share p10/p50/p90 | mean loss p10/p50/p90");
  for (const kind of [...HONEST, ...CHEATERS]) {
    const subs = [...honest, ...cheaters].filter((s) => s.kind === kind);
    const f: number[] = [];
    const d: number[] = [];
    const l: number[] = [];
    const c: number[] = [];
    for (const sub of subs)
      for (const moves of sub.movesByMatch) {
        const cm = moves.filter((m) => skipReason(m) === null);
        if (cm.length < 6) continue;
        c.push(cm.length);
        f.push(cm.filter((m) => m.loss <= 1).length / cm.length);
        d.push(cm.filter((m) => m.move === deepTop.get(m.fen)).length / cm.length);
        l.push(cm.reduce((a, m) => a + m.loss, 0) / cm.length);
      }
    const q3 = (xs: number[]) => [0.1, 0.5, 0.9].map((q) => quant(xs, q).toFixed(2)).join("/");
    console.log(`${kind.name} | ${quant(c, 0.5)} | ${q3(f)} | ${q3(d)} | ${q3(l)}`);
  }
  process.exit(0);
}

if (process.env.FAIRPLAY_DIAG2) {
  // Per kind, per match: counted, perf, evidence without and with the deep re-check, score with deep (the last set's settings).
  const q3 = (xs: number[]) => [0.1, 0.5, 0.9, 0.99].map((q) => quant(xs, q).toFixed(1)).join("/");
  console.log("kind | counted | perf | evidence (judges) | evidence (deep) | deep share | score (deep) p10/p50/p90/p99");
  for (const kind of [...HONEST, ...MAIA, ...CHEATERS]) {
    const subs = [...honest, ...maiaHonest, ...cheaters].filter((s) => s.kind === kind);
    const c: number[] = [], pf: number[] = [], e1: number[] = [], e2: number[] = [], ds: number[] = [], sc: number[] = [];
    for (const sub of subs)
      for (const raw of sub.movesByMatch) {
        const st = SETS[SETS.length - 1]!.st;
        const a = matchSignals(raw, null, st.signals, st.score, st.near);
        const b = matchSignals(deepCheck(raw, st), null, st.signals, st.score, st.near);
        c.push(a.counted);
        pf.push(a.perf ?? 0);
        e1.push(a.evidence);
        e2.push(b.evidence);
        ds.push(b.deepChecked ? b.deepMatch / b.deepChecked : 0);
        sc.push(b.score);
      }
    console.log(`${kind.name} | ${q3(c)} | ${q3(pf)} | ${q3(e1)} | ${q3(e2)} | ${q3(ds)} | ${q3(sc)}`);
  }
  process.exit(0);
}

if (process.env.FAIRPLAY_DIAG3) {
  // Per subject, the evidence summed over its first k matches (all deep-checked), and deep-checked moves.
  const st = SETS[SETS.length - 1]!.st;
  console.log(`set ${SETS[SETS.length - 1]!.name}: kind | sum after 1 / 2 / 5 matches: p10, p50 (cheaters) or p99, p99.9, max (honest) | deep-checked after 2`);
  for (const kind of [...HONEST, ...CHEATERS]) {
    const subs = [...honest, ...cheaters].filter((s) => s.kind === kind);
    const sums = [1, 2, 5].map(() => [] as number[]);
    const checked: number[] = [];
    for (const sub of subs) {
      let total = 0;
      let n = 0;
      sub.movesByMatch.forEach((raw, m) => {
        const x = matchSignals(deepCheck(raw, st), null, st.signals, st.score);
        if (Number.isNaN(x.evidence) && process.env.FAIRPLAY_DEBUG) {
          for (const mv of deepCheck(raw, st)) {
            const e = moveEvidence(mv, 2000, st.signals);
            if (Number.isNaN(e.evidence)) {
              console.log(JSON.stringify(mv), JSON.stringify(e));
              process.exit(1);
            }
          }
        }
        total += x.evidence;
        if (m < 2) n += x.deepChecked;
        [1, 2, 5].forEach((k, i) => m + 1 === k && sums[i]!.push(total));
      });
      checked.push(n);
    }
    const cheat = !!kind.cheat;
    const f = (xs: number[]) => (cheat ? [0.1, 0.5].map((q) => quant(xs, q).toFixed(1)).join(", ") : `${quant(xs, 0.99).toFixed(1)}, ${quant(xs, 0.999).toFixed(1)}, ${Math.max(...xs).toFixed(1)}`);
    console.log(`${kind.name} | ${sums.map(f).join(" / ")} | ${quant(checked, 0.5)}`);
  }
  process.exit(0);
}

if (process.env.FAIRPLAY_DIAG4) {
  // Calibration: honest players' actual chance of picking the deep re-check's best and the judges' best, by the crowd's
  // rate for that move, against the model at their strength.
  const bins = [0, 0.05, 0.1, 0.2, 0.35, 0.5, 0.7, 1.01];
  for (const which of ["deep", "judge"] as const) {
    console.log(`${which}: strength | crowd rate bins ${bins.slice(0, -1).join(" ")} → actual (model) [n]`);
    for (const kind of HONEST.filter((k) => k.elo >= 1500)) {
      const acc = bins.slice(0, -1).map(() => ({ n: 0, hit: 0, model: 0 }));
      for (const sub of honest.filter((x) => x.kind === kind))
        for (const raw of sub.movesByMatch)
          for (const m of deepCheck(raw, base)) {
            if (skipReason(m) !== null || m.crowd < 8) continue;
            const pos = byFen.get(m.fen)!;
            const hit = which === "deep" ? m.move === pos.cheat[0] : m.loss <= 1;
            const found = which === "deep" ? (m.picks?.[pos.cheat[0]!] ?? 0) : m.crowdFound;
            const c = found / m.crowd;
            const i = bins.findIndex((b, j) => c >= b && c < bins[j + 1]!);
            acc[i]!.n++;
            if (hit) acc[i]!.hit++;
            const sg = base.signals;
            acc[i]!.model += honestChance(m.crowd, found, kind.elo, which === "deep" ? sg.findDeep : sg.findJudge, which === "deep" ? sg.soloDeep : sg.soloFound, sg);
          }
      console.log(`${kind.elo} | ${acc.map((a) => (a.n ? `${(a.hit / a.n).toFixed(2)} (${(a.model / a.n).toFixed(2)}) [${a.n}]` : "-")).join(" | ")}`);
    }
  }
  process.exit(0);
}

if (process.env.FAIRPLAY_STRENGTH) {
  // Per kind: the average match strength over the matches with poolStrengthCounted counted moves or more (the newest
  // poolStrengthMatches, as sustainedStrength reads them), for every subject with that many: quantiles, and the share past poolStrength.
  const lv = SETS[SETS.length - 1]!.st.levels;
  console.log(`kind | players with ${lv.poolStrengthMatches} matches of ${lv.poolStrengthCounted}+ counted | average strength p50 / p90 / p99 / p99.9 / max | at ${lv.poolStrength}+`);
  for (const kind of [...HONEST, ...MAIA, ...CHEATERS]) {
    const subs = [...honest, ...maiaHonest, ...cheaters].filter((x) => x.kind === kind);
    const avgs: number[] = [];
    for (const sub of subs) {
      const ms = sub.movesByMatch.map((raw) => matchSignals(raw, null)).filter((x) => x.counted >= lv.poolStrengthCounted && x.perf !== null);
      if (ms.length >= lv.poolStrengthMatches) avgs.push(ms.slice(0, lv.poolStrengthMatches).reduce((t, x) => t + x.perf!, 0) / lv.poolStrengthMatches);
    }
    const q = [0.5, 0.9, 0.99, 0.999].map((f) => Math.round(quant(avgs, f))).join(" / ");
    console.log(`${kind.name} | ${avgs.length} of ${subs.length} | ${q} / ${Math.round(Math.max(...avgs))} | ${pct(avgs.filter((a) => a >= lv.poolStrength).length / Math.max(1, avgs.length))}`);
  }
  process.exit(0);
}

if (process.env.FAIRPLAY_PROFILE) {
  // The engine users' picks against the deep re-check, over counted moves: its best, one of its next two or near its best, neither
  // (moveEvidence's outcomes: the evidence's cheatDeep), and near its best (nearBest).
  for (const kind of [CHEATERS[0]!, CHEATERS[6]!]) {
    const n = [0, 0, 0];
    let nb = 0;
    for (const sub of cheaters.filter((x) => x.kind === kind))
      for (const raw of sub.movesByMatch)
        for (const m of deepCheck(raw, base)) {
          if (!m.deep || skipReason(m) !== null) continue;
          n[m.deep.rank === 1 ? 0 : m.deep.rank <= 3 || m.deep.loss <= base.near ? 1 : 2]!++;
          if (m.deep.rank === 1 || m.deep.loss <= base.near) nb++;
        }
    const t = n[0]! + n[1]! + n[2]!;
    console.log(`${kind.name}: ${n.map((x) => (x / t).toFixed(3)).join(" / ")} (near the best ${(nb / t).toFixed(3)}, ${t} moves)`);
  }
  process.exit(0);
}

if (process.env.FAIRPLAY_WHY) {
  // Per set: which path pools honest players and Eddie-like cheaters (one match past every banOne* bar, or the two-match path).
  for (const set of SETS) {
    for (const subs of [honest, maiaHonest, cheaters]) evaluate(subs, set.st);
    const tally = (subs: Subject[]) => {
      const t = { one: 0, two: 0, n: subs.length };
      for (const sub of subs) {
        if (sub.levels[MATCHES - 1] !== "ban") continue;
        const i = sub.levels.indexOf("ban");
        const why = playerLevel(sub.summaries.slice(0, i + 1), (i + 1) * 3_600_000 + 1, set.st.levels).reasons[0] ?? "";
        if (why.startsWith("one match")) t.one++;
        else t.two++;
      }
      return `${t.one}+${t.two}/${t.n}`;
    };
    const strong = [...honest.filter((x) => x.kind.elo >= 2200), ...maiaHonest];
    console.log(`${set.name}: honest 2200+ (SF and Maia) one+two ${tally(strong)} | Eddie ${tally(cheaters.filter((x) => x.kind === CHEATERS[6]))} | full ${tally(cheaters.filter((x) => x.kind === CHEATERS[0]))}`);
    const show = (sub: Subject) => sub.summaries.map((x) => `${x.perf}/${x.counted}/${x.evidence}/${x.deepMatch}-${x.deepExact}of${x.deepChecked}`).join("  ");
    if (process.env.FAIRPLAY_WHY === "2") {
      for (const sub of maiaHonest.filter((x) => x.levels[MATCHES - 1] === "ban").slice(0, 6)) console.log(`  ${sub.kind.name}: ${sub.levels.join(",")} :: ${show(sub)}`);
      for (const sub of cheaters.filter((x) => x.kind === CHEATERS[6]).slice(0, 6)) console.log(`  Eddie: ${sub.levels.join(",")} :: ${show(sub)}`);
    }
  }
  process.exit(0);
}

if (process.env.FAIRPLAY_BANNED) {
  // The honest players a set bans, match by match (what made them look like engines).
  const st = SETS[SETS.length - 1]!.st;
  evaluate(honest, st);
  evaluate(cheaters, st);
  const show = (sub: Subject) =>
    sub.summaries
      .map((x) => `perf ${x.perf} n ${x.counted} ev ${x.evidence} deep ${x.deepMatch}/${x.deepChecked} corr ${x.timeCorr} fast ${x.fastHard} score ${x.score}`)
      .join(" || ");
  for (const sub of honest.filter((x) => x.levels[MATCHES - 1] === "ban")) console.log(`HONEST ${sub.kind.elo}: ${sub.levels.join(",")} :: ${show(sub)}`);
  for (const sub of cheaters.filter((x) => x.kind === CHEATERS[0]).slice(0, 6)) console.log(`ENGINE: ${sub.levels.join(",")} :: ${show(sub)}`);
  process.exit(0);
}

if (process.env.FAIRPLAY_GRID) {
  // A compact line per threshold set, to compare them (FAIRPLAY_SETS); no report written.
  const head = ["set", "full: rev 1/2", "full: ban 1/2/5", "Eddie: ban 1/2/5", "2nd/3rd: ban 2/5", "20-40% (1500): rev/ban 5", "20-40% (1900): rev/ban 5", "hard only: rev/ban 5", "mistakes: rev/ban 5", "blended: rev/ban 5", "honest review /1000 (1500, 2000, 2400, 2700)", "honest bans (count@strength)", "Maia bans (count@kind)", "few people: full ban 5"];
  console.log(head.join(" | "));
  for (const set of SETS) {
    for (const subs of [honest, cheaters, honestFew, cheatersFew, maiaHonest]) evaluate(subs, set.st);
    const of = (subs: Subject[], i: number) => subs.filter((s) => s.kind === CHEATERS[i]);
    const h = (elo: number) => honest.filter((s) => s.kind.elo === elo);
    const rb = (i: number) => `${pct(reached(of(cheaters, i), "review", 5))}/${pct(reached(of(cheaters, i), "ban", 5))}`;
    console.log(
      [
        set.name,
        `${pct(reached(of(cheaters, 0), "review", 1))}/${pct(reached(of(cheaters, 0), "review", 2))}`,
        [1, 2, 5].map((k) => pct(reached(of(cheaters, 0), "ban", k))).join("/"),
        [1, 2, 5].map((k) => pct(reached(of(cheaters, 6), "ban", k))).join("/"),
        [2, 5].map((k) => pct(reached(of(cheaters, 7), "ban", k))).join("/"),
        rb(1),
        rb(2),
        rb(3),
        rb(4),
        rb(5),
        [1500, 2000, 2400, 2700].map((e) => per1000(reached(h(e), "review", MATCHES))).join(", "),
        HONEST.map((k) => [k.elo, h(k.elo).filter((x) => x.levels[MATCHES - 1] === "ban").length] as const)
          .filter(([, n]) => n)
          .map(([e, n]) => `${n}@${e}`)
          .join(" ") || "0",
        MAIA.map((k) => [k.name.replace("Maia ", "").replace(" (likeliest move)", "r").replace(" (drawn)", "d"), maiaHonest.filter((x) => x.kind === k && x.levels[MATCHES - 1] === "ban").length] as const)
          .filter(([, n]) => n)
          .map(([e, n]) => `${n}@${e}`)
          .join(" ") || "0",
        pct(reached(of(cheatersFew, 0), "ban", 5)),
      ].join(" | "),
    );
  }
  process.exit(0);
}

const lines: string[] = [];
const out = (s = "") => lines.push(s);
const nHonest = PLAYERS;
const nCheat = Math.round(PLAYERS / 4);
out("# Fair play: simulated cheaters and honest players");
out("");
out(`Generated by \`packages/sim/scripts/fairplay-sim.ts\` (${nHonest.toLocaleString("en-US")} honest players per strength, ${nCheat.toLocaleString("en-US")} cheaters per type, ${MATCHES} Crowd 50 v 50 matches each). Every pick is summarized and scored by the server's own code (\`core/fairplay.ts\`) with the thresholds in \`settings.ts\` (\`FAIRPLAY\`). DECISIONS.md, "Fair play", has the summary.`);
out("");
out("## How it's simulated");
out("");
out(`- **Positions:** \`fairplay-bank.ts\` played ${games.length} Crowd games from the starting position the way a crowd does (50 honest players pick, the most popular move is played), ${positions.length} positions in all. Each was analyzed once: the judges' search (the browser engine, 250k nodes, top 8, plus every other move anyone might pick), Stockfish's own MultiPV-4 lines at depths 1-11, and a strong engine (the full network, 1M nodes, top 3), which stands in for both a cheater's engine app and our deep re-check.`);
out(`- **Honest players** pick the way Stockfish's limited strength (UCI_Elo) does, emulated exactly from those lines (\`src/skill.ts\`), at 1200 to 2700, with ±100 of form from match to match. The crowd around them is honest players of N(1500, 350). Think time: lognormal, longer on harder moves (3.5 s + 9 s × the share of 1500 players who'd miss the move). A look-away on 2% of moves.`);
out(`- **Cheaters** copy the engine with 3-12 s delays whatever the move. Their engine agrees with our deep re-check's best ${Math.round(ENGINE_AGREE * 100)}% of the time (else they play our second choice): two strong engines, depths or versions don't always agree, so this is deliberately not 100%. Types: every move; 20-40% of moves (per player) at 1500 and 1900; only in hard positions; only when their own move would lose 5+ points; and a blend of the engine's 1st, 2nd and 3rd choices (50/30/20%). "Same phone": a look-away on 90% of engine moves.`);
out(`- **Eddie-like** (Nov 11, after the live demo): every pick another engine's top move, here the judges' own search's (250k nodes), which is the strong engine's exact best about as often as the live demo's Stockfish 19 was our 17.1's (74%).`);
out(`- **Strong people** (Nov 11): Maia-3 at 2200, 2400, 2500 and 2600 (\`fairplay-maia.ts\`: its moves in every bank position, any it would play that the judges hadn't scored scored the same way), either its likeliest move every time ("likeliest", as the demo's Strong Sam) or drawn as people vary (temperature 1, top-p 0.95). The likeliest move is the same every time in the same position, and the bank has ${games.length} games, so its rows move in clusters.`);
out(`- **A match:** each player is on a team of 50 and picks on its team's plies: a cut after picks ${CUT_AFTER.join(", ")} (the team-final schedule, half of each cut per team), to the final eight. The final's few moves aren't simulated (fewer counted moves than real finalists get: conservative).`);
out(`- **The deep re-check** runs on any match that scored ${FAIRPLAY.deep.queueScore}+ or of a player already flagged, before their next match. The bank has no deep scores, so a pick other than the strong engine's best loses what the judges see between the two, either way round (Nov 11; before, a pick the judges preferred lost nothing).`);
out(`- **"Few people":** the same matches with fewer than ${FAIRPLAY.signals.minCrowd} other people picking (bots fill the lobby), so there are no crowd rates and only strength-based chances apply.`);
out("");
out("## Honest players: does the emulation play at its strength?");
out("");
out("Average loss per move over every bank position, against the calibration curve the app's engine rating uses (`reports/rating-calibration.md`, the real engine on other positions):");
out("");
out("| UCI_Elo | Emulated loss per move | Calibration curve |");
out("| --- | --- | --- |");
for (const c of RATING_CURVE.filter((c) => c.elo <= 2800)) {
  let total = 0;
  for (const p of positions) total += loss(p, honestPick(p, c.elo));
  out(`| ${c.elo} | ${(total / positions.length).toFixed(2)} | ${c.meanLoss.toFixed(2)} |`);
}
out("");
const counted = honest.flatMap((s) => s.movesByMatch.flat()).filter((m) => skipReason(m) === null);
const allHonestMoves = honest.flatMap((s) => s.movesByMatch.flat());
const hardShare = counted.filter((m) => (crowdRate(m) ?? 1) < FAIRPLAY.signals.hardShare).length / counted.length;
out(`Of the honest players' picks, ${pct(counted.length / allHonestMoves.length)} count (the rest: the opening, forced moves, only moves and recaptures most of the crowd found, positions already won or lost); ${pct(hardShare)} of counted positions are hard (fewer than ${pct(FAIRPLAY.signals.hardShare)} of the crowd found the best move).`);
out("");
out("## The evidence model, fitted on honest players");
out("");
out(`An honest player's chance of picking the best move, from the crowd's rate for it and their strength (\`honestChance\`): fitted ${JSON.stringify(fitted)}; in settings: ${JSON.stringify({ findJudge: FAIRPLAY.signals.findJudge, findDeep: FAIRPLAY.signals.findDeep, findDeep3: FAIRPLAY.signals.findDeep3, soloFound: FAIRPLAY.signals.soloFound, soloDeep: FAIRPLAY.signals.soloDeep, soloDeep3: FAIRPLAY.signals.soloDeep3 })}.`);
out("");
out("How well it fits: honest players' actual chance of picking the deep re-check's best, by the crowd's rate for that move (the model's chance in brackets):");
out("");
{
  const bins = [0, 0.05, 0.1, 0.2, 0.35, 0.5, 1.01];
  out(`| Strength | ${bins.slice(0, -1).map((b, i) => `crowd ${Math.round(b * 100)}-${Math.min(100, Math.round(bins[i + 1]! * 100))}%`).join(" | ")} |`);
  out(`| --- | ${bins.slice(0, -1).map(() => "---").join(" | ")} |`);
  for (const kind of HONEST.filter((k) => k.elo >= 1500)) {
    const acc = bins.slice(0, -1).map(() => ({ n: 0, hit: 0, model: 0 }));
    for (const sub of honest.filter((x) => x.kind === kind))
      for (const raw of sub.movesByMatch)
        for (const m of raw) {
          if (skipReason(m) !== null || m.crowd < FAIRPLAY.signals.minCrowd) continue;
          const pos = byFen.get(m.fen)!;
          const found = m.picks?.[pos.cheat[0]!] ?? 0;
          const c = found / m.crowd;
          const i = bins.findIndex((b, j) => c >= b && c < bins[j + 1]!);
          acc[i]!.n++;
          if (m.move === pos.cheat[0]) acc[i]!.hit++;
          acc[i]!.model += honestChance(m.crowd, found, kind.elo, base.signals.findDeep, base.signals.soloDeep, base.signals);
        }
    out(`| ${kind.elo} | ${acc.map((a) => (a.n ? `${(a.hit / a.n).toFixed(2)} (${(a.model / a.n).toFixed(2)})` : "–")).join(" | ")} |`);
  }
}
out("");

// Every threshold set, compared in one table; then the full tables for the one in settings.ts.
out("## Threshold sets compared");
out("");
out("Full engine user: review and ban within 1 / 2 / 5 matches. Others: review / ban within 5. Honest players: per 1,000 within 5 matches.");
out("");
out("| Set | Full engine: review | Full engine: ban | 20-40% (1500) | 20-40% (1900) | Hard positions only | When its move is a mistake | Blended | Honest review /1000 (1500 / 2000 / 2400 / 2700) | Honest bans /1000 (any strength) |");
out("| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |");
for (const set of SETS) {
  for (const subs of [honest, cheaters]) evaluate(subs, set.st);
  const of = (i: number) => cheaters.filter((s) => s.kind === CHEATERS[i]);
  const h = (elo: number) => honest.filter((s) => s.kind.elo === elo);
  const rb = (i: number) => `${pct(reached(of(i), "review", 5))} / ${pct(reached(of(i), "ban", 5))}`;
  const bans = HONEST.reduce((t, k) => t + h(k.elo).filter((x) => x.levels[MATCHES - 1] === "ban").length, 0);
  out(
    `| ${set.name} | ${[1, 2, 5].map((k) => pct(reached(of(0), "review", k))).join(" / ")} | ${[1, 2, 5].map((k) => pct(reached(of(0), "ban", k))).join(" / ")} | ${rb(1)} | ${rb(2)} | ${rb(3)} | ${rb(4)} | ${rb(5)} | ${[1500, 2000, 2400, 2700].map((e) => per1000(reached(h(e), "review", MATCHES))).join(" / ")} | ${bans} of ${(HONEST.length * nHonest).toLocaleString("en-US")} |`,
  );
}
out("");

// Near the engine's best (Nov 11): before and after, on the engine users and the strong people.
{
  // (Before Nov 11: the exact match, the old engine-user profile, no sustained-strength path.)
  const before: Settings = { ...base, near: 0, signals: { ...base.signals, cheatDeep: [0.85, 0.13, 0.02] }, levels: { ...base.levels, poolStrengthMatches: 0 } };
  out("## Near the engine's best (Nov 11)");
  out("");
  out(
    `A deep-checked pick counts as the engine's best when it's the search's best or within \`deep.nearBestLoss\` (${FAIRPLAY.deep.nearBestLoss} point) of it (\`nearBest\`): the share bars (\`banDeep\`, \`banOneDeep\`) read that. The evidence keeps the search's best as its best (its honest chances are fitted on that) but never counts a near-best pick as "neither", and the engine user's profile (\`signals.cheatDeep\`) is the live demo's. "Pool" is the level that pools (any ban-level verdict since Nov 11: one match past every one-match bar, or the two-match path). Within 1, 2 and 5 matches.`,
  );
  out("");
  const profile = (kind: Kind) => {
    const n = [0, 0, 0];
    for (const sub of cheaters.filter((x) => x.kind === kind))
      for (const raw of sub.movesByMatch)
        for (const m of deepCheck(raw, base)) if (m.deep && skipReason(m) === null) n[m.deep.rank === 1 ? 0 : m.deep.rank <= 3 || m.deep.loss <= base.near ? 1 : 2]!++;
    const t = n[0]! + n[1]! + n[2]!;
    return n.map((x) => pct(x / t)).join(" / ");
  };
  out(`Against the deep re-check (its best / its next two or near its best / neither): Eddie-like ${profile(CHEATERS[6]!)}; full engine ${profile(CHEATERS[0]!)}; in settings, \`cheatDeep\` ${FAIRPLAY.signals.cheatDeep.map((x) => pct(x)).join(" / ")}.`);
  out("");
  const share = (subs: Subject[]) => {
    const xs = subs.flatMap((sub) => sub.summaries.filter((x) => x.deepChecked >= FAIRPLAY.levels.banMatchChecked).map((x) => x.deepMatch / x.deepChecked));
    return xs.length ? `${pct(quant(xs, 0.5))} / ${pct(quant(xs, 0.9))}` : "–";
  };
  out("| Who | Before (exact match, no strength path): pool 1 / 2 / 5 | Now: pool 1 / 2 / 5 | Review within 5: before / now | Now: near-best share (median / 90th pct, matches checked) |");
  out("| --- | --- | --- | --- | --- |");
  const rows: { name: string; subs: Subject[]; per1000: boolean }[] = [
    { name: CHEATERS[6]!.name, subs: cheaters.filter((x) => x.kind === CHEATERS[6]), per1000: false },
    { name: CHEATERS[0]!.name, subs: cheaters.filter((x) => x.kind === CHEATERS[0]), per1000: false },
    { name: CHEATERS[7]!.name, subs: cheaters.filter((x) => x.kind === CHEATERS[7]), per1000: false },
    ...HONEST.filter((k) => k.elo >= 2200).map((k) => ({ name: `Honest ${k.elo} (per 1,000)`, subs: honest.filter((x) => x.kind === k), per1000: true })),
    ...MAIA.map((k) => ({ name: `${k.name} (per 1,000)`, subs: maiaHonest.filter((x) => x.kind === k), per1000: true })),
  ];
  const cells = new Map<string, string>();
  for (const [key, st] of [["before", before], ["now", base]] as const) {
    for (const subs of [honest, cheaters, maiaHonest]) evaluate(subs, st);
    for (const row of rows) {
      const f = row.per1000 ? per1000 : pct;
      cells.set(`${key}:${row.name}`, [1, 2, 5].map((k) => f(reached(row.subs, "ban", k))).join(" / "));
      cells.set(`${key}-review:${row.name}`, f(reached(row.subs, "review", 5)));
      if (key === "now") cells.set(`share:${row.name}`, share(row.subs));
    }
  }
  for (const row of rows)
    out(`| ${row.name} | ${cells.get(`before:${row.name}`)} | ${cells.get(`now:${row.name}`)} | ${cells.get(`before-review:${row.name}`)} / ${cells.get(`now-review:${row.name}`)} | ${cells.get(`share:${row.name}`)} |`);
  out("");
  const strong = [...honest.filter((x) => x.kind.elo >= 2200), ...maiaHonest];
  evaluate(strong, base);
  const pooled = strong.filter((x) => x.levels[MATCHES - 1] === "ban").length;
  const lv = base.levels;
  const avgOf = (sub: Subject) => {
    const ms = sub.summaries.filter((x) => x.counted >= lv.poolStrengthCounted && x.perf !== null);
    return ms.length >= lv.poolStrengthMatches ? ms.slice(0, lv.poolStrengthMatches).reduce((t, x) => t + x.perf!, 0) / lv.poolStrengthMatches : null;
  };
  out(`Strong people (Stockfish's strength 2200-2700 and Maia 2200-2600) in the pool within ${MATCHES} matches: ${pooled} of ${strong.length.toLocaleString("en-US")} (${per1000(pooled / strong.length)} per 1,000), every path (sustained strength below included). Matches here are short (counted moves above); the live demo's had 9 to 32 deep-checked, and with more moves a match tells more. Review ("a person looks", results held) comes from the match scores, which the engine user's profile raises a little for strong players too: rank-2 and rank-3 picks, which an engine user now makes as often as the demo's did, clear less.`);
  out("");
  out("## Sustained strength (Nov 11)");
  out("");
  out(
    `Eric: "People easily get around that by playing the second or third best move ... by 4 or 5 games, if their Elo is just ridiculous like that, put them in the cheater queue." The ${lv.poolStrengthMatches} newest matches with ${lv.poolStrengthCounted}+ counted moves averaging a match strength of ${lv.poolStrength.toLocaleString("en-US")} or more pool the player (\`sustainedStrength\`, \`levels.poolStrength*\`), whatever their top-move share. Below: everyone with ${lv.poolStrengthMatches} such matches in their ${MATCHES} (matches here are short, so many have fewer), and their average.`,
  );
  out("");
  out(`| Who | With ${lv.poolStrengthMatches} such matches | Average strength: median / 99th pct / max | At ${lv.poolStrength.toLocaleString("en-US")}+ |`);
  out("| --- | --- | --- | --- |");
  for (const kind of [CHEATERS[6]!, CHEATERS[0]!, CHEATERS[7]!, CHEATERS[4]!, ...HONEST.filter((k) => k.elo >= 2200), ...MAIA]) {
    const subs = [...cheaters, ...honest, ...maiaHonest].filter((x) => x.kind === kind);
    const avgs = subs.map(avgOf).filter((x): x is number => x !== null);
    const at = avgs.filter((a) => a >= lv.poolStrength).length;
    out(`| ${kind.name} | ${avgs.length.toLocaleString("en-US")} of ${subs.length.toLocaleString("en-US")} | ${avgs.length ? `${Math.round(quant(avgs, 0.5))} / ${Math.round(quant(avgs, 0.99))} / ${Math.round(Math.max(...avgs))}` : "–"} | ${avgs.length ? `${at} (${pct(at / avgs.length)})` : "–"} |`);
  }
  out("");
  out(
    `A cheater who always plays the engine's 2nd or 3rd choice plays like an ordinary strong player here: those moves give away real points (the strength measure is the points lost), and the crowd's cuts send them out early, with few counted moves. No strength bar catches them without catching strong people; where the 2nd or 3rd choice is practically equal to the best, the near-best count does.`,
  );
  out("");
  // A whole game alone (the review of #629, m4): no crowd rates, no cuts, every move of one side of a bank game.
  const strongWhole = run([...STRONG, CHEATERS[6]!, CHEATERS[7]!], Math.round(PLAYERS / 5), false, false, true);
  evaluate(strongWhole, base);
  // Which path pooled them (the first match at the ban level): one match, the two-match path or sustained strength.
  const paths = (subs: Subject[]) => {
    const t = { one: 0, two: 0, strength: 0 };
    for (const sub of subs) {
      const i = sub.levels.indexOf("ban");
      if (i < 0) continue;
      const v = playerLevel(sub.summaries.slice(0, i + 1), (i + 1) * 3_600_000 + 1, base.levels);
      if (v.path === "strength") t.strength++;
      else if (v.reasons[0]?.startsWith("one match")) t.one++;
      else t.two++;
    }
    return t;
  };
  out(
    `**A whole game alone** (no crowd, no cuts: every move of one side of a bank game, as a boss raid played alone; ${Math.round(PLAYERS / 5).toLocaleString("en-US")} players each). Ranked 1 v 1 records no judged picks, so this path never reads it. The bank's positions don't follow the player's moves, so a game a strong player is winning, where most moves lose little, isn't here: unmeasured.`,
  );
  out("");
  out(`| Who | Counted moves (median) | With ${lv.poolStrengthMatches} such matches | Average strength: median / 99th pct / max | At ${lv.poolStrength.toLocaleString("en-US")}+ | Pool within ${MATCHES} (every path) | By one match / two / strength (players) |`);
  out("| --- | --- | --- | --- | --- | --- | --- |");
  for (const kind of [CHEATERS[6]!, CHEATERS[7]!, ...STRONG]) {
    const subs = strongWhole.filter((x) => x.kind === kind);
    const avgs = subs.map(avgOf).filter((x): x is number => x !== null);
    const at = avgs.filter((a) => a >= lv.poolStrength).length;
    const f = kind.cheat ? pct : per1000;
    out(
      `| ${kind.name}${kind.cheat ? "" : " (per 1,000)"} | ${quant(subs.flatMap((x) => x.summaries.map((y) => y.counted)), 0.5)} | ${avgs.length.toLocaleString("en-US")} of ${subs.length.toLocaleString("en-US")} | ${avgs.length ? `${Math.round(quant(avgs, 0.5))} / ${Math.round(quant(avgs, 0.99))} / ${Math.round(Math.max(...avgs))}` : "–"} | ${avgs.length ? `${at} (${pct(at / avgs.length)})` : "–"} | ${f(reached(subs, "ban", MATCHES))} | ${Object.values(paths(subs)).join(" / ")} |`,
    );
  }
  out("");
}

const chosen = SETS[0]!;
for (const subs of [honest, cheaters, cheatersSame, honestFew, cheatersFew]) evaluate(subs, chosen.st);
out(`## The thresholds in settings.ts, in full`);
out("");
out("### Catch rate per cheater type (a second device: no look-aways)");
out("");
out("Review: a person looks and results are held. Ban: the ban level, which pools (`enforcement` \"pool\": never a ban since Nov 10). Within 1, 2 and 5 matches.");
out("");
out("| Cheater | Counted moves (median) | Match strength (median) | Deep matches (median) | Review 1 / 2 / 5 | Ban 1 / 2 / 5 | Same phone: ban 2 / 5 |");
out("| --- | --- | --- | --- | --- | --- | --- |");
for (const kind of CHEATERS) {
  const subs = cheaters.filter((s) => s.kind === kind);
  const same = cheatersSame.filter((s) => s.kind === kind);
  const perfs = subs.flatMap((s) => s.summaries.map((x) => x.perf ?? 0));
  const cnt = subs.flatMap((s) => s.summaries.map((x) => x.counted));
  const deep = subs.flatMap((s) => s.summaries.filter((x) => x.deepChecked).map((x) => x.deepMatch / x.deepChecked));
  out(
    `| ${kind.name} | ${quant(cnt, 0.5)} | ${quant(perfs, 0.5)} | ${deep.length ? pct(quant(deep, 0.5)) : "–"} | ${[1, 2, 5].map((k) => pct(reached(subs, "review", k))).join(" / ")} | ${[1, 2, 5].map((k) => pct(reached(subs, "ban", k))).join(" / ")} | ${[2, 5].map((k) => pct(reached(same, "ban", k))).join(" / ")} |`,
  );
}
out("");
out(`### Honest players: false flags per 1,000 players within ${MATCHES} matches (${nHonest.toLocaleString("en-US")} players each)`);
out("");
out("| Strength (UCI_Elo) | Counted moves (median) | Match strength (median / 99th pct) | Watch | Review | Ban |");
out("| --- | --- | --- | --- | --- | --- |");
for (const kind of HONEST) {
  const subs = honest.filter((s) => s.kind === kind);
  const perfs = subs.flatMap((s) => s.summaries.map((x) => x.perf ?? 0));
  const cnt = subs.flatMap((s) => s.summaries.map((x) => x.counted));
  out(
    `| ${kind.elo} | ${quant(cnt, 0.5)} | ${quant(perfs, 0.5)} / ${quant(perfs, 0.99)} | ${per1000(reached(subs, "watch", MATCHES))} | ${per1000(reached(subs, "review", MATCHES))} | ${per1000(reached(subs, "ban", MATCHES))} |`,
  );
}
out("");
out("### Few people in the match (no crowd rates: mostly bots)");
out("");
out(`| Who | Review within 5 | Ban within 2 / 5 |`);
out("| --- | --- | --- |");
for (const kind of CHEATERS) {
  const subs = cheatersFew.filter((s) => s.kind === kind);
  out(`| ${kind.name} | ${pct(reached(subs, "review", 5))} | ${[2, 5].map((k) => pct(reached(subs, "ban", k))).join(" / ")} |`);
}
for (const kind of HONEST.filter((k) => k.elo >= 2200)) {
  const subs = honestFew.filter((s) => s.kind === kind);
  out(`| Honest ${kind.elo} (per 1,000; ${subs.length.toLocaleString("en-US")} players) | ${per1000(reached(subs, "review", 5))} | ${per1000(reached(subs, "ban", 2))} / ${per1000(reached(subs, "ban", 5))} |`);
}
out("");
out("### Match scores and evidence (median / 90th / 99th / max)");
out("");
out("| Who | Score | Evidence | Strength points | Time points |");
out("| --- | --- | --- | --- | --- |");
const dist = (subs: Subject[], f: (x: FairSummary) => number) => {
  const xs = subs.flatMap((s) => s.summaries.map(f));
  return `${quant(xs, 0.5).toFixed(1)} / ${quant(xs, 0.9).toFixed(1)} / ${quant(xs, 0.99).toFixed(1)} / ${Math.max(...xs).toFixed(1)}`;
};
for (const kind of [...HONEST.filter((k) => k.elo >= 2000), ...CHEATERS]) {
  const subs = [...honest, ...cheaters].filter((s) => s.kind === kind);
  out(`| ${kind.name} | ${dist(subs, (x) => x.score)} | ${dist(subs, (x) => x.evidence)} | ${dist(subs, (x) => x.parts.perf)} | ${dist(subs, (x) => x.parts.time)} |`);
}
out("");
out("## What this can't tell");
out("");
out("- Real people aren't Stockfish at a lower strength: their mistakes are more human (missed tactics), and how often a strong person matches the engine may differ. The evidence model is fitted on the emulated players; refit it from real games (`honestChance`) once there are enough flagged-and-cleared matches, and keep auto-bans conservative until then.");
out(`- How often a real cheater's engine agrees with our deep re-check is assumed (${Math.round(ENGINE_AGREE * 100)}% for the copy-the-engine types; the live demo's 74% for Eddie-like). Lower agreement means slower bans, never more false ones.`);
out("- The deep re-check's loss for a pick other than its best is the judges' gap between the two (the bank has no deep scores), so who counts as near the best is an estimate: two engines as close as the demo's (Stockfish 19 and 17.1, both at about 2M nodes) disagree on closer moves than the judges' quick search and the strong engine here.");
out("- Timing and look-aways are modeled, not measured; they add few points and never ban on their own.");
out("- A cheater using the engine on a fifth to two fifths of moves plays like a stronger honest player: no move-by-move statistic can tell them apart without far more matches. Reports and a strength far above their own history are what catch them.");
out("");

writeFileSync(root + "reports/fairplay.md", lines.join("\n"));
console.log(lines.join("\n"));
