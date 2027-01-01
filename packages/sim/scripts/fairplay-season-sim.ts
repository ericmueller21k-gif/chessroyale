/**
 * A whole season of fair play (the director's anticheat-three-more brief, B): every rule at once over 90 days. Ranked 1 v 1 and 50 v 50,
 * honest people of every level and a small share of engine users of each kind, one case a player through watch, review, the silent pool,
 * a release, the lock and a person. What it answers: how many honest games an engine user spoils, days until each kind is out of honest
 * people's way, honest players pooled and for how long, how crowded the pool is, how many cases reach a person, and what the deep checks
 * are asked for against what they can read.
 *
 * The rules are the server's own (packages/anticheat: duelLevel, poolRead, duelDeepOrder; matchSignals, playerLevel, newAccountPool,
 * looksHuman). The database steps around them (server fairplay.ts recordFairPlay, actOn, crowdPoolAct, fairplay-deep.ts deepCheckRun,
 * fairplay-duel.ts duelRelevel, poolAct) are mirrored here, since a season through SQL would take days. 1 v 1 games are played as the pool
 * sim plays them (fairplay-pool-sim.ts), 50 v 50 as the crowd's sim does (fairplay-sim.ts), all on the fair-play bank: no engine runs.
 * It runs inside the 1 v 1 sim, which holds the bank, Maia's chances and the deep check's data:
 *
 *   SEASON=1 npx tsx packages/sim/scripts/fairplay-duel-sim.ts
 *
 * SEASON_PLAYERS (3000), SEASON_DAYS (90), SEASON_SHARES (engine users' shares: 0.01,0.03,0.1), SEASON_SEEDS (1), SEASON_HONEST (skill,maia:
 * how honest people pick, below), SEASON_RULES (today: see RULES), SEASON_DIR (each run's JSON), SHARD=i/N (every N-th run),
 * SEASON_LIST (rules@share pairs in place of the two), SEASON_STAYS (the way-out rules' file, or ref:<commit>). Tables: fairplay-season-report.ts.
 *
 * Honest people, two ways, since neither is a real person: "skill" picks as Stockfish's limited strength does and reads more like an
 * engine than people do (reports/anticheat-real.md), so it's the high end; "maia" picks as Maia-3 does at their level, the model that
 * prices the moves in 1 v 1, so it's the low end.
 */
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { CROWD_KNOCKOUTS, CROWD_STAGE_ROUNDS, FAIRPLAY, RANKED_1V1, glickoUpdate } from "@chessroyale/core";
import {
  duelAnchor,
  duelDeepOrder,
  duelDeepTier,
  duelLevel,
  duelSkip,
  looksHuman,
  matchSignals,
  newAccountPool,
  playerLevel,
  pooledAgain,
  poolRead,
  referenceStrength,
  skipReason,
  type DuelDeepCandidate,
  type DuelGameInput,
  type DuelMove,
  type FairMove,
  type FairSummary,
  type LevelVerdict,
  type ReleaseInput,
} from "@chessroyale/anticheat";

/** A bank position (the 1 v 1 sim's `Pos`). */
interface Pos {
  ply: number;
  fen: string;
  legal: number;
  exp: Map<string, number>;
  recapture: boolean;
  cheat: string[];
  top: string[];
}
interface Played {
  moves: { pos: Pos; move: string }[];
  input: Omit<DuelGameInput, "moves" | "source">;
}
export interface SeasonLib {
  bankGames: Pos[][];
  setSeed(seed: number): void;
  rng(): number;
  gauss(): number;
  skillMove(pos: Pos, elo: number): string;
  maiaPick(pos: Pos, level: number): string;
  engineMove(pos: Pos): string;
  humanMistake(pos: Pos, level: number): number;
  gameOf(p: Played): DuelGameInput;
  deepOf(p: Played): DuelMove[];
  root: string;
  /** Told everything that happens, in order (server scripts/season-parity.ts replays it through the real server). */
  trace?: (e: SeasonEvent) => void;
}
type DuelSide = { id: number; rating: number; rd: number; after: { rating: number; rd: number }; games: number; level: number; moves: readonly DuelMove[] };
export type SeasonEvent =
  | { t: "player"; id: number; rating: number; rd: number; settled: boolean }
  | { t: "duel"; at: number; game: string; w: DuelSide; b: DuelSide | null; score: number }
  | { t: "deep"; at: number; game: string; id: number; moves: DuelMove[] }
  | { t: "crowd"; at: number; id: number; lobby: string; moves: FairMove[] }
  | { t: "crowdRun"; at: number; searches: number }
  | { t: "decide"; at: number; id: number; ban: boolean }
  | { t: "day"; at: number }
  | { t: "check"; at: number; after: string; rows: { id: number; status: string; locked: boolean; rating: number }[] };

const D = FAIRPLAY.duel;
const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const SLOTS = 12; // rounds a day, one every 2 hours
/** The crowd's deep check's runs in a slot (the 15-minute cron). */
const RUNS = 8;
const ENGINE = 2900;
const NORMAL_GAP = 200;
const POOL_GAP = 300;
/** A pooled player's search takes a resident after this long (RESIDENTS.duel: a minute and up to 10 s more). */
const RESIDENT_AFTER_MIN = 65 / 60;
const KNOCKOUTS = CROWD_KNOCKOUTS.team.map((k) => k / 2);
const CUT_AFTER = KNOCKOUTS.map((_, i) => CROWD_STAGE_ROUNDS.slice(0, i + 1).reduce((a, b) => a + b, 0) / 2);

/** What one move's choice reads: their own level now, whether the engine is on this game, the move's number in it, this game's run. */
interface Ctx {
  level: number;
  on: boolean;
  i: number;
  run: [from: number, to: number];
}
type Cheat = (pos: Pos, c: Ctx) => string | null;
interface Kind {
  name: string;
  honest: boolean;
  share: number;
  base: () => number;
  level?: (base: number, n: number) => number;
  /** The rating a settled account starts at; none: a new account. */
  rated?: (base: number) => number;
  prep?: number;
  cheat?: Cheat;
  /** The strength their results come from with the engine on (an assumption, as the pool sim's). */
  plays?: (own: number) => number;
  gameShare?: number;
  /** Plays their own moves while pooled ("clean"), loses there on purpose ("throw"); both worst cases, since nobody tells them. */
  gamer?: "clean" | "throw";
}

/** What this run changes from today's rules and capacity. */
export interface Rules {
  name: string;
  /** 1 v 1 sides the host reads deep a day (one vCPU: reports/fairplay-duel.md), and the crowd's searches a day. */
  hostSides: number;
  crowdSearches: number;
  /** Cases a person decides a day, always rightly (null: nobody does). */
  desk: number | null;
  /**
   * The 1 v 1 lane's way out and lock in place of the live ones: STAY_RULES' names for the first stay, the second… (a stay past the last
   * waits for a person), and LOCK_RULES' name. From claude/anticheat-duel's anticheat-real/release-rule.ts, not merged yet: SEASON_STAYS
   * names the file.
   */
  stays?: string[];
  lock?: string;
  /** 50 v 50 alone: nobody plays 1 v 1, and every engine user is one there (the crowd's deep check by itself). */
  crowdOnly?: boolean;
  /**
   * The order the crowd's deep check reads in when it's short. None: today's. "best2": at any hour, first each player's two highest unread
   * matches (a pooling needs two, or one far past the bars), the highest first, for everyone not pooled; then the rest as today. The
   * looks keep their share either way.
   */
  crowdOrder?: "best2";
  /** The crowd's review from the average of the newest matches (claude/fair-reviews, not merged yet: reviewAverage, reviewOver, reviewCounted). */
  fairReview?: boolean;
  /**
   * A position's answer kept for everyone else who faced it in the same match (the server searches it again for each: searchPosition).
   * Only within a match here, since the bank's games come back in other matches and real ones hardly do.
   */
  reuse?: boolean;
  /** One search a position in place of one for every 8 legal moves (its numbers taken to be as good, which this sim can't tell). */
  oneSearch?: boolean;
  /**
   * A cheaper watch: a player with no case or on watch has only the matches scoring this much read, or only their this many highest of the
   * newest 10. In review, in the pool or closely watched everything is read, as today.
   */
  watchMin?: number;
  watchTop?: number;
  /** Real people in one 50 v 50 match at most (100: everyone in the slot together, the most a saving from `reuse` can be). */
  lobby?: number;
  /** Players one of the server's runs reads at most (none: FAIRPLAY.deep.perRunPlayers, grown with the searches a day). */
  runPlayers?: number;
  /** Times as many crowd matches a player a day (1: about 1.3 on average). */
  busy?: number;
}
const TODAY: Rules = { name: "today", hostSides: 589, crowdSearches: FAIRPLAY.deep.dailySearches, desk: 10 };
const NEW_LOCK = "nearly 12, 3+ games, 2 after 8";
/** The crowd's deep check by itself, with nobody to decide a review: what the searches a day and their order do. */
const CROWD: Rules = { ...TODAY, name: "crowd500", crowdOnly: true, desk: null };
const RULES: Rules[] = [
  TODAY,
  CROWD,
  { ...CROWD, name: "crowd500best", crowdOrder: "best2" },
  ...[1000, 2000, 4000, 8000].flatMap((n): Rules[] => [
    { ...CROWD, name: `crowd${n}`, crowdSearches: n },
    { ...CROWD, name: `crowd${n}best`, crowdSearches: n, crowdOrder: "best2" },
  ]),
  { ...CROWD, name: "crowdall", crowdSearches: Infinity },
  { ...CROWD, name: "crowd500fair", fairReview: true },
  { ...CROWD, name: "crowd500fairbest", fairReview: true, crowdOrder: "best2" },
  { ...CROWD, name: "crowdallfair", crowdSearches: Infinity, fairReview: true },
  ...[500, 1000, 2000, 4000].flatMap((n): Rules[] => [
    { ...CROWD, name: `crowd${n}reuse`, crowdSearches: n, reuse: true },
    { ...CROWD, name: `crowd${n}all3`, crowdSearches: n, reuse: true, crowdOrder: "best2", fairReview: true },
    { ...CROWD, name: `crowd${n}all3room20`, crowdSearches: n, reuse: true, crowdOrder: "best2", fairReview: true, lobby: 20 },
  ]),
  { ...CROWD, name: "crowdallreuse", crowdSearches: Infinity, reuse: true },
  { ...CROWD, name: "crowdallroom20", crowdSearches: Infinity, lobby: 20 },
  { ...CROWD, name: "crowdallreuseroom20", crowdSearches: Infinity, reuse: true, lobby: 20 },
  { ...CROWD, name: "crowdallall3", crowdSearches: Infinity, reuse: true, fairReview: true },
  { ...CROWD, name: "crowdallall3room20", crowdSearches: Infinity, reuse: true, fairReview: true, lobby: 20 },
  // (Today with the first fix, with both, and with a cheaper watch: with no limit, for the number a day, then at today's limit.)
  ...[Infinity, 500].flatMap((n) =>
    [100, 20].flatMap((lobby): Rules[] => {
      const o = { ...CROWD, crowdSearches: n, lobby };
      const at = (x: string) => `crowd${n === Infinity ? "all" : n}.${x}.${lobby}`.replaceAll(".", "-");
      return [
        { ...o, name: at("today") },
        { ...o, name: at("reuse"), reuse: true },
        { ...o, name: at("one"), oneSearch: true },
        { ...o, name: at("both"), reuse: true, oneSearch: true },
        { ...o, name: at("both-min2"), reuse: true, oneSearch: true, watchMin: 2 },
        { ...o, name: at("both-min3"), reuse: true, oneSearch: true, watchMin: 3 },
        { ...o, name: at("both-top3"), reuse: true, oneSearch: true, watchTop: 3 },
        { ...o, name: at("min2"), watchMin: 2 },
        { ...o, name: at("top3"), watchTop: 3 },
        { ...o, name: at("both-min2-fair"), reuse: true, oneSearch: true, watchMin: 2, fairReview: true },
        { ...o, name: at("both-min2-fair-best2"), reuse: true, oneSearch: true, watchMin: 2, fairReview: true, crowdOrder: "best2" },
      ];
    }),
  ),
  // (Every fix but the order, which is today's.)
  ...[100, 20].map((lobby): Rules => ({ ...CROWD, lobby, runPlayers: 8, watchMin: 2, reuse: true, oneSearch: true, fairReview: true, name: `run8-watch2-oldorder-${lobby}` })),
  // (Every fix, with the cheaper watch or not, by players a run.)
  ...[100, 20, 4].flatMap((lobby) =>
    [8, 40, Infinity].flatMap((runPlayers) =>
      [0, 2].map((watchMin): Rules => ({ ...CROWD, lobby, runPlayers, watchMin, reuse: true, oneSearch: true, fairReview: true, crowdOrder: "best2", name: `run${runPlayers === Infinity ? "any" : runPlayers}-watch${watchMin}-${lobby}` })),
    ),
  ),
  // (The fixes in the order they'd land: answers kept and one search, the fairer review, the two highest matches first; by how busy the modes are.)
  ...[Infinity, 500].flatMap((n) =>
    [1, 2.3].flatMap((busy) => [100, 20, 4].map((lobby): Rules => ({ ...CROWD, crowdSearches: n, busy, lobby, reuse: true, oneSearch: true, fairReview: true, crowdOrder: "best2", name: `fixes${n === Infinity ? "all" : n}-x${busy}-${lobby}` }))),
  ),
  { ...CROWD, name: "crowd500person", desk: 10 },
  { ...CROWD, name: "crowdallperson", crowdSearches: Infinity, desk: 10 },
  { ...TODAY, name: "fair", fairReview: true },
  // Everything that's ready to try, together; with a person, and by itself.
  ...[10, null].map(
    (desk): Rules => ({
      ...TODAY,
      name: desk ? "all" : "allnobody",
      desk,
      stays: ["each 2, 30 moves, 4 games, or after 4"],
      lock: NEW_LOCK,
      fairReview: true,
      crowdOrder: "best2",
      reuse: true,
      oneSearch: true,
      watchMin: 2,
    }),
  ),
  { ...TODAY, name: "best", crowdOrder: "best2" },
  { ...TODAY, name: "nobody", desk: null },
  { ...TODAY, name: "nolimit", hostSides: Infinity, crowdSearches: Infinity },
  { ...TODAY, name: "stay3", stays: ["each 2, 20 moves, 3 games, or after 4"], lock: NEW_LOCK },
  { ...TODAY, name: "stay4", stays: ["each 2, 30 moves, 4 games, or after 4"], lock: NEW_LOCK },
  { ...TODAY, name: "stay6", stays: ["each 2, 40 moves, 6 games, or after 4"], lock: NEW_LOCK },
  { ...TODAY, name: "stay8", stays: ["each 2, 60 moves, 8 games, or after 4"], lock: NEW_LOCK },
  { ...TODAY, name: "stay4then8", stays: ["each 2, 30 moves, 4 games, or after 4", "each 2, 60 moves, 8 games, or after 4"], lock: NEW_LOCK },
];
/** What this sim uses of claude/anticheat-duel's release-rule.ts. */
interface StayLib {
  stayGame(g: DuelGameInput): unknown;
  STAY_RULES: Record<string, (newestFirst: readonly unknown[], rating: number | null) => boolean>;
  LOCK_RULES: Record<string, (newestFirst: readonly unknown[]) => boolean>;
}

/** The file, or `ref:<commit>`: that commit's own copy, fetched and put aside for this run (the lane's branch isn't merged). */
function staysFile(from: string, root: string): string {
  if (!from.startsWith("ref:")) return from;
  const sha = from.slice(4);
  const git = (...args: string[]) => execFileSync("git", ["-C", root, ...args], { encoding: "utf8" });
  const have = () => {
    try {
      git("cat-file", "-e", `${sha}^{tree}`);
      return true;
    } catch {
      return false;
    }
  };
  // (A runner's processes all fetch it at once, and git lets only one: the others try again.)
  for (let i = 0; !have() && i < 20; i++) {
    try {
      git("fetch", "--depth=1", "origin", sha);
    } catch {
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 1000 + 500 * i);
    }
  }
  const to = `${root}packages/sim/.season-runs/stays-${process.pid}/`;
  const dir = "packages/sim/scripts/anticheat-real/";
  for (const f of git("ls-tree", "--name-only", sha, dir).trim().split("\n")) {
    if (!f.endsWith(".ts")) continue;
    mkdirSync(to, { recursive: true });
    writeFileSync(to + f.slice(dir.length), git("show", `${sha}:${f}`));
  }
  return `${to}release-rule.ts`;
}

interface Rec {
  played: Played;
  input: DuelGameInput;
  deep?: DuelMove[];
  wait: Waiting | null;
  game: string;
  /** The game as the 1 v 1 lane's way out reads it (stayGame), made once a read. */
  stay?: unknown;
}
interface Waiting extends DuelDeepCandidate {
  p: Player;
  rec: Rec;
}
interface Match {
  at: number;
  moves: FairMove[] | null;
  keep: number;
  ref: number | null;
  sum: FairSummary;
  queued: boolean;
  done: boolean;
  /** The match's positions the deep check has answers for, shared by everyone in it (Rules.reuse). */
  known: Set<string>;
}
type Status = "none" | "watch" | "review" | "pool" | "banned";
interface Player {
  id: number;
  kind: Kind;
  base: number;
  joins: number;
  duelRate: number;
  crowdRate: number;
  cheatsIn: { duel: boolean; crowd: boolean };
  /** An engine user once pooled: the engine on every move, as before, or switched off (the pool sim's three). */
  inPool: "harder" | "same" | "off";
  r: { rating: number; rd: number };
  pre: { r: number; rd: number }[];
  settledAt: number | null;
  n: number;
  // The case.
  status: Status;
  updated: number;
  decided: number;
  look: number;
  mode: "1v1" | "crowd" | null;
  again: boolean;
  locked: boolean;
  since: number;
  poolings: number;
  lastRelease: number | null;
  snapshot: { rating: number; rd: number } | null;
  anchorThen: { r: number; rd: number } | null;
  floor: number | null;
  window: Rec[];
  poolGames: Rec[];
  crowd: Match[];
  /** Waiting for a person since (null: not). */
  desk: number | null;
  // What's reported.
  poolDays: number[];
  outDays: number;
  firstOut: number | null;
  firstBan: number | null;
  poolBy: string[];
  locks: number;
  reviews: number;
  released: number;
  personCleared: number;
  /** Their 1 v 1 games and 50 v 50 matches with the engine's help against honest people outside the pool; an honest player's own inside it. */
  helped: number;
  helpedCrowd: number;
  inside: number;
  insideCrowd: number;
  /** Their 50 v 50 matches played when they were first pooled or banned. */
  matchesOut: number | null;
}

/** The emulated deep check of one crowd pick (fairplay-sim.ts deepCheck): the engine's best, the pick's rank and loss, its order of moves. */
export let deepOf: (fen: string, move: string) => { best: string; rank: number; loss: number; order: string[] } | null = () => null;

export async function runSeason(lib: SeasonLib): Promise<void> {
  const { rng, gauss } = lib;
  const PLAYERS = Number(process.env.SEASON_PLAYERS ?? 3000);
  const DAYS = Number(process.env.SEASON_DAYS ?? 90);
  const list = (name: string, or: string) => (process.env[name] ?? or).split(",");
  const dir = process.env.SEASON_DIR ?? `${lib.root}packages/sim/.season-runs/`;
  mkdirSync(dir, { recursive: true });
  const stays = process.env.SEASON_STAYS ? ((await import(staysFile(process.env.SEASON_STAYS, lib.root))) as StayLib) : null;
  const SHORT = (JSON.parse(readFileSync(`${lib.root}packages/sim/data/duel-counted.json`, "utf8")) as { share: number[] }).share;
  const clip = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, x));
  const eloP = (a: number, b: number) => 1 / (1 + 10 ** ((b - a) / 400));
  const around = (mean: number, sd: number, lo: number, hi: number) => () => clip(mean + sd * gauss(), lo, hi);
  const same = (b: number) => b;
  const lerp = (share: number) => (own: number) => own + share * (ENGINE - own);
  const every = (p: Pos) => lib.engineMove(p);
  const some = (share: number): Cheat => (p) => (rng() < share ? every(p) : null);

  // ---------------- The population ----------------
  // Honest people: the pool sim's kinds and shares (fairplay-pool-sim.ts).
  const honest: Kind[] = [
    { name: "Steady, settled", honest: true, share: 0.55, base: around(1550, 300, 900, 2350), rated: same },
    { name: "Steady, new account", honest: true, share: 0.15, base: around(1500, 350, 900, 2350) },
    { name: "Improving (300 points over 60 games)", honest: true, share: 0.1, base: around(1300, 250, 900, 1900), rated: same, level: (b, n) => b + 5 * Math.min(n, 60) },
    { name: "Returning 400 stronger than their rating", honest: true, share: 0.06, base: around(1400, 250, 900, 1900), rated: same, level: (b) => b + 400 },
    { name: "Prepared openings (1900 to 2300)", honest: true, share: 0.06, base: () => 1900 + 400 * rng(), rated: same, prep: 8 },
    { name: "Strong (2400 to 2700)", honest: true, share: 0.05, base: () => 2400 + 300 * rng(), rated: same },
    { name: "Improving steeply (500 points over 50 games)", honest: true, share: 0.03, base: around(1300, 250, 900, 1800), rated: same, level: (b, n) => b + 10 * Math.min(n, 50) },
  ];
  const at1500 = around(1500, 250, 1000, 2000);
  const cheats: Kind[] = [
    { name: "Every move, settled account", honest: false, share: 0.18, base: around(1500, 300, 1000, 2100), rated: same, cheat: every, plays: () => ENGINE },
    { name: "Every move, new account", honest: false, share: 0.1, base: at1500, cheat: every, plays: () => ENGINE },
    { name: "2nd or 3rd choice, every move", honest: false, share: 0.08, base: at1500, rated: same, cheat: (p) => p.cheat[rng() < 0.5 ? 1 : 2] ?? p.cheat[1] ?? p.cheat[0]!, plays: () => 2700 },
    { name: "40% of moves", honest: false, share: 0.08, base: at1500, rated: same, cheat: some(0.4), plays: lerp(0.4) },
    { name: "30% of moves", honest: false, share: 0.08, base: at1500, rated: same, cheat: some(0.3), plays: lerp(0.3) },
    { name: "20% of moves", honest: false, share: 0.06, base: at1500, rated: same, cheat: some(0.2), plays: lerp(0.2) },
    { name: "A run of 2 to 8 moves in most games", honest: false, share: 0.14, base: at1500, rated: same, gameShare: 0.8, cheat: (p, c) => (c.i >= c.run[0] && c.i < c.run[1] ? every(p) : null), plays: lerp(0.3) },
    { name: "Hard moments only", honest: false, share: 0.08, base: at1500, rated: same, cheat: (p, c) => (lib.humanMistake(p, c.level) >= D.human.critMistake ? every(p) : null), plays: lerp(0.35) },
    { name: "Every move in 1 game of 3", honest: false, share: 0.08, base: at1500, rated: same, gameShare: 1 / 3, cheat: every, plays: () => ENGINE },
    { name: "Every move, a 2400+ player", honest: false, share: 0.04, base: () => 2400 + 200 * rng(), rated: same, cheat: every, plays: () => ENGINE },
    { name: "Every move, stops while pooled, starts again", honest: false, share: 0.05, base: at1500, rated: same, gamer: "clean", cheat: every, plays: () => ENGINE },
    { name: "Every move, loses on purpose while pooled", honest: false, share: 0.03, base: at1500, rated: same, gamer: "throw", cheat: every, plays: () => ENGINE },
  ];

  function population(cheatShare: number, crowdOnly = false): Player[] {
    const out: Player[] = [];
    const add = (kind: Kind, count: number) => {
      for (let i = 0; i < count; i++) {
        const base = kind.base();
        const u = rng();
        const rating = kind.rated ? kind.rated(base) : RANKED_1V1.rating.start;
        out.push({
          id: out.length,
          kind,
          base,
          // (Six in ten are here on day 0, the rest join over the season.)
          joins: rng() < 0.6 ? 0 : Math.floor(rng() * DAYS),
          duelRate: clip(Math.exp(Math.log(2) + 0.7 * gauss()), 0.3, 10) * (crowdOnly ? 0 : 1),
          crowdRate: clip(Math.exp(Math.log(1) + 0.7 * gauss()), 0.1, 6),
          // (Half use the engine in both modes, a quarter in each alone.)
          cheatsIn: kind.honest ? { duel: false, crowd: false } : crowdOnly ? { duel: false, crowd: true } : { duel: u < 0.75, crowd: u < 0.5 || u >= 0.75 },
          inPool: (["harder", "same", "off"] as const)[Math.floor(rng() * 3)]!,
          r: { rating, rd: kind.rated ? RANKED_1V1.rating.minRd : RANKED_1V1.rating.startRd },
          pre: [],
          settledAt: kind.rated ? rating : null,
          n: 0,
          status: "none",
          updated: 0,
          decided: -1,
          look: -1,
          mode: null,
          again: false,
          locked: false,
          since: 0,
          poolings: 0,
          lastRelease: null,
          snapshot: null,
          anchorThen: null,
          floor: null,
          window: [],
          poolGames: [],
          crowd: [],
          desk: null,
          poolDays: [],
          outDays: 0,
          firstOut: null,
          firstBan: null,
          poolBy: [],
          locks: 0,
          reviews: 0,
          released: 0,
          personCleared: 0,
          helped: 0,
          helpedCrowd: 0,
          inside: 0,
          insideCrowd: 0,
          matchesOut: null,
        });
      }
    };
    const nCheat = Math.round(PLAYERS * cheatShare);
    for (const k of honest) add(k, Math.round((PLAYERS - nCheat) * k.share));
    // (Whole players by largest remainder, so a small share still has the right number.)
    const want = cheats.map((k) => ({ k, x: nCheat * k.share }));
    const left = nCheat - want.reduce((t, w) => t + Math.floor(w.x), 0);
    const extra = new Set([...want].sort((a, b) => (b.x % 1) - (a.x % 1)).slice(0, left).map((w) => w.k));
    for (const { k, x } of want) add(k, Math.floor(x) + (extra.has(k) ? 1 : 0));
    return out;
  }

  // ---------------- The crowd's positions (fairplay-sim.ts prepare) ----------------
  const S = FAIRPLAY.signals;
  interface CrowdPos {
    pos: Pos;
    best: string;
    bestExp: number;
    worst: number;
    near: number;
    gap: number | null;
    top: string[];
    order: string[];
    diff: number;
    groups: number;
  }
  const lossOf = (c: CrowdPos, move: string) => Math.max(0, (c.bestExp - (c.pos.exp.get(move) ?? c.worst)) * 100);
  const byFen = new Map<string, CrowdPos>();
  const crowdGames = lib.bankGames.map((g) =>
    g.map((pos) => {
      const by = [...pos.exp.entries()].sort((a, b) => b[1] - a[1]);
      const [best, bestExp] = by[0]!;
      const losses = pos.top.map((m) => Math.max(0, (bestExp - pos.exp.get(m)!) * 100)).sort((a, b) => a - b);
      const top = by.slice(0, FAIRPLAY.deep.candidates).map(([m]) => m);
      const c: CrowdPos = {
        pos,
        best,
        bestExp,
        worst: by.at(-1)![1],
        near: losses.filter((l) => l <= S.nearPoints).length,
        gap: losses.length > 1 ? losses[1]! : null,
        top,
        order: [...new Set([...pos.cheat, ...top])],
        diff: 0,
        groups: Math.ceil(pos.legal / 8),
      };
      lib.setSeed(7 + pos.ply);
      for (let i = 0; i < 200; i++) if (lossOf(c, lib.skillMove(pos, 1500)) > S.foundLoss) c.diff += 1 / 200;
      byFen.set(pos.fen, c);
      return c;
    }),
  );

  deepOf = (fen, move) => {
    const c = byFen.get(fen);
    if (!c) return null;
    const best = c.pos.cheat[0]!;
    const at = c.order.indexOf(move);
    // (The bank has no deep scores: a pick other than the engine's best loses what the judge sees between the two, either way round.)
    const lost = move === best ? 0 : Math.round(Math.abs(lossOf(c, move) - lossOf(c, best)) * 100) / 100;
    return { best, rank: at >= 0 ? at + 1 : c.order.length + 1, loss: lost, order: c.order };
  };

  // ---------------- One run ----------------
  function run(o: Rules, cheatShare: number, model: "skill" | "maia", seed: number) {
    lib.setSeed(seed);
    const ps = population(cheatShare, o.crowdOnly);
    const daily = Array.from({ length: DAYS }, () => ({
      duel: 0, // honest sides played outside the pool, those against an engine in use, those against one on half the moves or more
      duelMet: 0,
      duelHeavy: 0,
      crowd: 0, // honest players' matches outside the pool, engines in use there, matches with one among the last 8, those finishing ahead
      crowdEngines: 0,
      crowdFinal: 0,
      crowdAhead: 0,
      pool: 0,
      poolHonest: 0,
      poolLocked: 0,
      watch: 0,
      review: 0,
      poolGames: 0,
      residentGames: 0,
      waitMin: 0,
      waited: 0,
      deskNew: 0,
      deskNewHonest: 0,
      deskOpen: 0,
      hostAsked: 0,
      hostRead: 0,
      hostQueue: 0,
      crowdAsked: 0,
      crowdSearched: 0,
      // (The crowd's searches by whose match: in review or closely watched, a look, a pooled player's other ones, watch, no case; an honest player's; and players here.)
      byReview: 0,
      byLook: 0,
      byPool: 0,
      byWatch: 0,
      byNone: 0,
      onHonest: 0,
      here: 0,
      crowdQueue: 0,
    }));
    let today = daily[0]!;
    let dayNow = 0;
    let waiting: Waiting[] = [];
    const queue = new Set<Player>();

    // ---- The case ----
    const toDesk = (p: Player) => {
      if (p.desk !== null) return;
      p.desk = dayNow;
      today.deskNew++;
      if (p.kind.honest) today.deskNewHonest++;
    };
    const keepAll = (p: Player, now: number) => {
      for (const m of p.crowd) if (m.moves) m.keep = Math.max(m.keep, now + FAIRPLAY.evidenceDays * DAY);
      queueAll(p);
    };
    /** Moves of a match read at most (outside a review and the pool only as far as a ban could need; fair reviews: a match scoring 8 in full). */
    const capOf = (p: Player, m: Match, close: boolean) => (p.status === "review" || p.status === "pool" || close || (o.fairReview && m.sum.score >= FAIRPLAY.levels.reviewOne) ? Infinity : FAIRPLAY.levels.banMatchChecked);
    const queueAll = (p: Player) => {
      if (p.locked) return;
      const cheap = (o.watchMin || o.watchTop) && p.status !== "review" && p.status !== "pool" && !(p.lastRelease !== null && p.crowd.at(-1) && p.crowd.at(-1)!.at - p.lastRelease < FAIRPLAY.release.watchDays * DAY);
      const top = cheap && o.watchTop ? new Set(p.crowd.slice(-10).sort((a, b) => b.sum.score - a.sum.score).slice(0, o.watchTop)) : null;
      const passed = (m: Match) => cheap && (m.sum.score < (o.watchMin ?? 0) || (top !== null && !top.has(m)));
      for (const m of p.crowd)
        if (passed(m)) m.queued = false;
        else if (m.moves && !m.done && !m.queued) {
          m.queued = true;
          const full = capOf(p, m, false);
          for (const x of m.moves.filter((y) => skipReason(y) === null).slice(0, full)) if (!x.deep) today.crowdAsked += o.oneSearch ? 1 : byFen.get(x.fen)!.groups;
          queue.add(p);
        }
    };
    const raise = (p: Player, to: "watch" | "review", now: number) => {
      p.updated = now;
      if (p.status === "banned" || p.status === "pool" || p.status === "review" || p.status === to) return;
      p.status = to;
      keepAll(p, now);
      if (to === "review") {
        p.reviews++;
        toDesk(p);
      }
    };
    const pool = (p: Player, mode: "1v1" | "crowd" | null, by: string, now: number) => {
      p.status = "pool";
      p.updated = p.since = now;
      p.mode = mode;
      p.poolings++;
      // (A ladder of stays: the second within the 90 days has its own way out, one past the last a person.)
      p.again = pooledAgain(p.lastRelease, now) && !(o.stays && p.poolings <= o.stays.length);
      p.locked = false;
      p.poolBy.push(by);
      p.poolDays.push(dayNow);
      p.firstOut ??= dayNow;
      p.matchesOut ??= p.crowd.length;
      p.snapshot = { ...p.r };
      const A = D.human.anchor.games;
      p.anchorThen = p.n >= A ? p.pre[p.n - A]! : p.settledAt !== null ? { r: p.settledAt, rd: RANKED_1V1.rating.minRd } : null;
      p.poolGames = [];
      keepAll(p, now);
      if (p.again || mode === null) toDesk(p);
      else p.desk = null;
    };
    const lock = (p: Player) => {
      p.locked = true;
      p.locks++;
      for (const m of p.crowd) m.queued = false;
      queue.delete(p);
      toDesk(p);
    };
    /** Out of the pool, by a rule or a person: the pool's rating changes undone, watched for a while. */
    const release = (p: Player, now: number, look: number) => {
      p.r = { ...p.snapshot! };
      p.floor = p.snapshot!.rating + D.human.anchor.rdTimes * p.snapshot!.rd;
      p.snapshot = null;
      p.status = "watch";
      p.updated = p.decided = p.lastRelease = now;
      p.look = look;
      p.locked = false;
      p.window = [];
      p.desk = null;
    };
    /** A person decides, rightly (an assumption): an engine user out for good, an honest player cleared. */
    const decide = (p: Player, now: number) => {
      lib.trace?.({ t: "decide", at: now, id: p.id, ban: !p.kind.honest });
      p.desk = null;
      if (!p.kind.honest) {
        p.status = "banned";
        p.firstOut ??= dayNow;
        p.matchesOut ??= p.crowd.length;
        p.firstBan = dayNow;
        for (const m of p.crowd) m.moves = null;
        queue.delete(p);
        return;
      }
      p.personCleared++;
      if (p.status === "pool") return release(p, now, now);
      p.status = "none";
      p.updated = p.decided = p.look = now;
      p.window = [];
    };

    // ---- 1 v 1 ----
    const inputOf = (r: Rec): DuelGameInput => (r.deep ? { ...r.input, deep: r.deep } : r.wait ? { ...r.input, deepWait: true } : r.input);
    const want = (p: Player, rec: Rec, c: Omit<DuelDeepCandidate, "reported" | "watch">) => {
      const w: Waiting = { ...c, reported: p.status === "review" || p.status === "pool", watch: p.status === "watch", p, rec };
      if (duelDeepTier(w) === 3 || p.locked) return;
      rec.wait = w;
      waiting.push(w);
      today.hostAsked++;
    };
    const relevel = (p: Player, now: number): "none" | "watch" | "review" => {
      if (p.status === "banned") return "none";
      if (p.status === "pool") {
        if (p.locked) return "none";
        let action = "none" as string;
        if (o.stays) {
          const newest = [...p.poolGames].sort((a, b) => b.input.at - a.input.at);
          const gs = newest.map((r) => (r.stay ??= stays!.stayGame(inputOf(r))));
          if (stays!.LOCK_RULES[o.lock!]!(gs)) action = "lock";
          else if (p.mode === "1v1" && !p.again && !newest.some((r) => r.wait) && stays!.STAY_RULES[o.stays[Math.min(p.poolings, o.stays.length) - 1]!]!(gs, p.snapshot!.rating)) action = "release";
        } else action = poolRead(p.poolGames.map(inputOf), p.snapshot!.rating, now, { again: p.again, locked: false, mode: p.mode }, 0).action;
        if (action === "lock") lock(p);
        else if (action === "release") {
          p.released++;
          release(p, now, now);
        }
        return "none";
      }
      const v = duelLevel(p.window.map(inputOf), p.r.rating, now, D);
      for (const id of v.deepFirst) {
        const rec = p.window.find((r) => r.input.id === id);
        if (rec && !rec.deep && !rec.wait) want(p, rec, { asked: 1, won: false, rating: null, opp: null, games: null, rise: null, endedAt: rec.input.at });
      }
      if (v.level === "review" && p.status !== "review") pool(p, "1v1", "1v1", now);
      else if (v.level !== "none") raise(p, "watch", now);
      return v.level;
    };
    const countedTarget = (): number => {
      let u = rng();
      for (let k = 0; k < SHORT.length - 1; k++) if ((u -= SHORT[k]!) < 0) return k;
      return Infinity;
    };
    const levelNow = (p: Player) => (p.kind.level ? p.kind.level(p.base, p.n) : p.base);
    const own = (p: Player, pos: Pos, level: number) => (p.kind.honest && model === "skill" ? lib.skillMove(pos, clip(level, 800, 3190)) : lib.maiaPick(pos, clip(level, 800, 2600)));
    /** The engine this game: what picks its moves (null: their own), whichever mode, pooled or not. */
    const engineIn = (p: Player, mode: "duel" | "crowd"): Cheat | null => {
      const k = p.kind;
      if (!k.cheat || !p.cheatsIn[mode]) return null;
      if (p.status === "pool") {
        if (k.gamer || p.inPool === "off") return null;
        if (p.inPool === "harder") return every;
      }
      return k.gameShare && rng() >= k.gameShare ? null : k.cheat;
    };
    const runOf = (): [number, number] => {
      const from = 5 + Math.floor(rng() * 10);
      return [from, from + 2 + Math.floor(rng() * 7)];
    };
    function play(p: Player, at: number) {
      const pooled = p.status === "pool";
      const A = D.human.anchor.games;
      const then = pooled ? p.anchorThen : p.n >= A ? p.pre[p.n - A]! : p.settledAt !== null ? { r: p.settledAt, rd: RANKED_1V1.rating.minRd } : null;
      const { rating, rd } = pooled ? p.snapshot! : p.r;
      const { level, above } = duelAnchor({ r: rating, rd }, then, D, p.floor);
      const color = rng() < 0.5 ? 0 : 1;
      const first = lib.bankGames[Math.floor(rng() * lib.bankGames.length)]!;
      const more = lib.bankGames[Math.floor(rng() * lib.bankGames.length)]!.filter((x) => x.ply >= S.bookPlies);
      const throws = pooled && p.kind.gamer === "throw";
      const mine = levelNow(p) + 100 * gauss() - (throws ? 600 : 0);
      const cheat = engineIn(p, "duel");
      const ctx: Ctx = { level: mine, on: !!cheat, i: 0, run: runOf() };
      const moves: Played["moves"] = [];
      const used: boolean[] = [];
      [...first, ...more].forEach((pos, i) => {
        if (pos.ply % 2 !== color) return;
        ctx.i++;
        // (Prepared moves are theory's, which the shipped check leaves out: the pool sim's "theory" run.)
        if (p.kind.prep && i < first.length && pos.ply < S.bookPlies + 2 * p.kind.prep) return;
        const engine = cheat?.(pos, ctx) ?? null;
        used.push(engine !== null);
        moves.push({ pos, move: engine ?? own(p, pos, mine) });
      });
      const input = { id: `g${p.n}`, at, score: null, rating, opp: null, rd, level, above, anchor: then?.r ?? null } as Played["input"];
      const target = countedTarget();
      if (target < Infinity) {
        let n = 0;
        const cut = lib.gameOf({ moves, input }).moves.findIndex((m) => duelSkip(m) === null && n++ === target);
        if (cut >= 0) moves.length = used.length = cut;
      }
      const engines = used.filter(Boolean).length;
      const strength = !cheat ? mine : cheat === every ? ENGINE : p.kind.plays!(mine);
      return { played: { moves, input }, strength, engines, heavy: engines >= moves.length / 2 && engines > 0 };
    }
    function duels(active: Player[], at: number) {
      const by = (pooled: boolean) => active.filter((p) => (p.status === "pool") === pooled).sort((a, b) => a.r.rating - b.r.rating);
      const pairs: [Player, Player | null][] = [];
      const pooledNow = by(true);
      for (const [ps2, gap] of [
        [by(false), NORMAL_GAP],
        [pooledNow, POOL_GAP],
      ] as const)
        for (let i = 0; i < ps2.length; i++) {
          const a = ps2[i]!;
          const b = ps2[i + 1];
          if (b && b.r.rating - a.r.rating <= gap) {
            pairs.push([a, b]);
            i++;
          } else if (ps2 === pooledNow) pairs.push([a, null]);
        }
      // (A pooled search's wait: others of the pool in range come at this slot's pace over its two hours; a resident ends it.)
      for (const p of pooledNow) {
        const pace = (pooledNow.filter((q) => Math.abs(q.r.rating - p.r.rating) <= POOL_GAP).length - 1) / 120;
        today.waitMin += pace > 0 ? (1 - Math.exp(-pace * RESIDENT_AFTER_MIN)) / pace : RESIDENT_AFTER_MIN;
        today.waited++;
      }
      const touched: [Player, Rec, number][] = [];
      for (const [a, b] of pairs) {
        const pooled = a.status === "pool";
        const ga = play(a, at);
        const gb = b ? play(b, at) : null;
        const e = eloP(ga.strength, gb ? gb.strength : a.r.rating);
        const draw = 0.1 * (1 - Math.abs(2 * e - 1));
        const x = rng();
        const score = x < e - draw / 2 ? 1 : x < e + draw / 2 ? 0.5 : 0;
        if (pooled) {
          today.poolGames++;
          if (!b) today.residentGames++;
        }
        const game = `${at}-${a.id}`;
        const sides: DuelSide[] = [];
        const before = [{ ...a.r }, b ? { ...b.r } : { rating: a.r.rating, rd: 80 }] as const;
        for (const [me, g, s, opp, og, opp1] of [
          [a, ga, score, before[1], gb, b],
          [b, gb, 1 - score, before[0], ga, a],
        ] as const) {
          if (!me || !g) continue;
          if (pooled) me.inside++;
          if (!pooled && me.kind.honest) {
            today.duel++;
            if (og?.engines) {
              today.duelMet++;
              opp1!.helped++;
            }
            if (og?.heavy) today.duelHeavy++;
          }
          const was = { ...me.r };
          g.played.input = { ...g.played.input, score: s, opp: opp.rating };
          const rec: Rec = { played: g.played, input: lib.gameOf(g.played), wait: null, game };
          me.pre.push({ r: was.rating, rd: was.rd });
          me.r = glickoUpdate(me.r, opp, s);
          me.n++;
          if (lib.trace) sides.push({ id: me.id, rating: was.rating, rd: was.rd, after: { ...me.r }, games: me.n - 1 + (me.kind.rated ? 100 : 0), level: rec.input.level!, moves: rec.input.moves });
          // (A game with no move past the book is no game to the server's window either: fairplay-duel.ts levelInput. The parity run's find.)
          if (!rec.input.moves.some((m) => m.ply >= S.bookPlies && m.legal > 1)) continue;
          const into = pooled ? me.poolGames : me.window;
          into.push(rec);
          if (into.length > (pooled ? FAIRPLAY.anticheat.release.read : Math.max(D.windowGames, D.slow.games))) into.shift()!.wait = null;
          touched.push([me, rec, opp.rating]);
        }
        lib.trace?.({ t: "duel", at, game, w: sides[0]!, b: sides[1] ?? null, score });
      }
      for (const [p, rec, opp] of touched) {
        if (p.locked) continue;
        const wasPool = p.status === "pool";
        const level = relevel(p, at + 1);
        // (Pooled by this very game: it was a normal one, read already.)
        if (rec.wait || (p.status === "pool" && !wasPool)) continue;
        const g = p.pre.length - 1;
        const back = p.pre[p.pre.length - D.deep.riseGames];
        want(p, rec, {
          asked: level !== "none" ? 0 : null,
          won: rec.input.score === 1,
          rating: p.pre[g]!.r,
          opp,
          games: g + (p.kind.rated ? 100 : 0),
          rise: back ? p.r.rating - back.r : null,
          endedAt: at,
        });
      }
    }
    /** The host's deep checks of this slot, in the server's order. */
    function hostRun(now: number) {
      waiting = waiting.filter((w) => {
        // (Out of every window: nothing reads it any more, and the newest first order would come to it last. It only shortens the list.)
        if (w.rec.wait !== w) return false;
        const p = w.p;
        w.reported = p.status === "review" || p.status === "pool";
        w.watch = p.status === "watch";
        const out = p.status === "banned" || p.locked || (duelDeepTier(w) >= 2 && now - w.endedAt > D.deep.waitDays * DAY);
        if (out) w.rec.wait = null;
        return !out;
      });
      const n = o.hostSides / SLOTS;
      const ordered = waiting.length > n ? duelDeepOrder(waiting) : waiting;
      const now2 = ordered.slice(0, n === Infinity ? undefined : Math.round(n));
      waiting = n === Infinity ? [] : ordered.slice(Math.round(n));
      today.hostRead += now2.length;
      const read = new Set<Player>();
      for (const w of now2) {
        w.rec.wait = null;
        w.rec.deep = lib.deepOf(w.rec.played);
        delete w.rec.stay;
        lib.trace?.({ t: "deep", at: now, game: w.rec.game, id: w.p.id, moves: w.rec.deep });
        read.add(w.p);
      }
      for (const p of read) relevel(p, now);
    }

    // ---- 50 v 50 ----
    const levelOf = (ms: readonly ReleaseInput[], now: number): LevelVerdict => {
      if (!o.fairReview) return playerLevel(ms, now);
      // (As claude/fair-reviews' playerLevel: the ban's bars and the watch as they were, a review from the average.)
      const v = playerLevel(ms, now, { ...FAIRPLAY.levels, reviewOne: Infinity, reviewTwo: Infinity });
      if (v.level === "ban") return v;
      const read = ms
        .filter((m) => m.at > now - FAIRPLAY.levels.windowDays * DAY && m.counted >= 4)
        .sort((a, b) => b.at - a.at)
        .slice(0, 10);
      return read.reduce((t, m) => t + m.score, 0) / Math.max(5, read.length) >= 3.5 ? { level: "review", reasons: [] } : v;
    };
    const asRelease = (m: Match): ReleaseInput => ({ ...m.sum, at: m.at, deepDone: m.done });
    const inputs = (p: Player) => p.crowd.slice(-20).filter((m) => m.at > p.decided || (m.at > p.look && m.done)).map(asRelease);
    const watched = (p: Player, now: number) => p.status !== "pool" && p.lastRelease !== null && now - p.lastRelease < FAIRPLAY.release.watchDays * DAY;
    function crowdPoolAct(p: Player, now: number) {
      if (p.locked) return;
      const since = p.crowd.filter((m) => m.at > p.since);
      if (playerLevel(since.slice(-20).map(asRelease), now).level === "ban") return lock(p);
      if (p.mode !== "crowd" || p.again) return;
      const look = FAIRPLAY.release.lookAt;
      const first = since.slice(0, look);
      if (first.length < look || first.some((m) => !m.done)) return;
      const ins = first.map(asRelease);
      for (let m = 1; m <= look; m++) if (playerLevel(ins.slice(0, m), ins[m - 1]!.at + 1).level === "ban") return lock(p);
      if (!looksHuman(ins, p.poolings)) return;
      p.released++;
      release(p, now, ins[look - 1]!.at);
    }
    function actCrowd(p: Player, v: LevelVerdict, now: number) {
      if (p.status === "banned") return;
      if (p.status === "pool") return crowdPoolAct(p, now);
      if (v.level === "ban") pool(p, p.status === "review" ? null : "crowd", "crowd", now);
      else if (v.level !== "none") raise(p, v.level, now);
      if ((p.status as Status) === "pool") return;
      const first = p.crowd.slice(0, FAIRPLAY.pool.newGames).map((m) => ({ ...asRelease(m), counts: m.at > p.decided }));
      if (newAccountPool(first)) pool(p, p.status === "review" ? null : "crowd", "crowd", now);
    }
    interface Seat {
      p: Player | null;
      level: number;
      cheat: Cheat | null;
      ctx: Ctx;
      score: number;
      think: number;
      out: number;
      engines: number;
      moves: FairMove[];
    }
    function team(game: CrowdPos[], color: 0 | 1, seats: Seat[]) {
      const plies = game.filter((c) => c.pos.ply % 2 === color);
      let cut = 0;
      for (let k = 0; k < plies.length && cut < KNOCKOUTS.length; k++) {
        const c = plies[k]!;
        const alive = seats.filter((s) => s.out === Infinity);
        const tally = new Map<string, number>();
        const picks = alive.map((s) => {
          s.ctx.i++;
          const engine = s.cheat?.(c.pos, s.ctx) ?? null;
          const move = engine ?? (s.p ? own(s.p, c.pos, s.level) : lib.skillMove(c.pos, s.level));
          if (engine) s.engines++;
          tally.set(move, (tally.get(move) ?? 0) + 1);
          const think = engine ? 3000 + 9000 * rng() : clip(Math.exp(Math.log(3500 + 9000 * c.diff) + 0.5 * gauss()), 800, 20_000);
          // (Half the engine users look at a second device, so nothing shows; the others switch apps.)
          const away = engine && s.p!.id % 2 ? (rng() < 0.9 ? 1 : 0) : rng() < 0.02 ? 1 : 0;
          return { s, move, l: lossOf(c, move), think, away };
        });
        const avg = picks.reduce((t, x) => t + x.l, 0) / picks.length;
        const found = picks.filter((x) => x.l <= S.foundLoss).length;
        const common = [...tally.entries()].sort((a, b) => b[1] - a[1]).slice(0, 7);
        for (const x of picks) {
          x.s.score += avg - x.l;
          x.s.think += x.think;
          if (!x.s.p || x.s.p.locked) continue;
          x.s.moves.push({
            ply: c.pos.ply,
            fen: c.pos.fen,
            move: x.move,
            best: c.best,
            loss: Math.round(x.l * 100) / 100,
            bestExp: c.bestExp,
            near: c.near,
            gap: c.gap,
            crowd: picks.length - 1,
            crowdFound: found - (x.l <= S.foundLoss ? 1 : 0),
            picks: Object.fromEntries(
              common
                .map(([m, n]) => [m, n - (m === x.move ? 1 : 0)] as const)
                .filter(([, n]) => n > 0)
                .slice(0, 6),
            ),
            thinkMs: Math.round(x.think),
            away: x.away,
            legal: c.pos.legal,
            top: c.top,
            ...(c.pos.recapture ? { recapture: true } : {}),
          } as FairMove);
        }
        if (k + 1 === CUT_AFTER[cut]) {
          for (const s of alive.sort((a, b) => a.score - b.score || b.think - a.think).slice(0, KNOCKOUTS[cut]!)) s.out = cut;
          cut++;
        }
      }
    }
    function crowdMatch(players: Player[], at: number) {
      const seats: Seat[] = players.map((p) => {
        const level = levelNow(p) + 100 * gauss();
        const cheat = engineIn(p, "crowd");
        return { p, level: clip(level, 900, 2850), cheat, ctx: { level, on: !!cheat, i: 0, run: runOf() }, score: 0, think: 0, out: Infinity, engines: 0, moves: [] };
      });
      while (seats.length < 100) seats.push({ p: null, level: clip(1500 + 350 * gauss(), 900, 2700), cheat: null, ctx: { level: 0, on: false, i: 0, run: [0, 0] }, score: 0, think: 0, out: Infinity, engines: 0, moves: [] });
      for (let i = seats.length - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));
        [seats[i], seats[j]] = [seats[j]!, seats[i]!];
      }
      const game = crowdGames[Math.floor(rng() * crowdGames.length)]!;
      team(game, 0, seats.slice(0, 50));
      team(game, 1, seats.slice(50));
      const known = new Set<string>();
      const engines = seats.filter((s) => s.engines > 0);
      for (const s of engines) if (s.p!.status !== "pool") s.p!.helpedCrowd++;
      for (const s of seats) {
        const p = s.p;
        if (!p) continue;
        if (p.status === "pool") p.insideCrowd++;
        if (p.kind.honest && p.status !== "pool") {
          today.crowd++;
          today.crowdEngines += engines.length;
          if (engines.some((e) => e.out === Infinity)) today.crowdFinal++;
          today.crowdAhead += engines.filter((e) => e.out > s.out).length;
        }
        if (p.locked) continue;
        lib.trace?.({ t: "crowd", at, id: p.id, lobby: `${at}-${players[0]!.id}`, moves: structuredClone(s.moves) });
        const ref = referenceStrength(p.crowd.slice(-10).map((m) => m.sum.perf), null);
        const sum = matchSignals(s.moves, ref);
        const v = levelOf([...inputs(p), { ...sum, at, deepDone: false }], at);
        const close = watched(p, at);
        const flagged = sum.score >= FAIRPLAY.levels.watch || v.level !== "none" || p.status !== "none" || close;
        p.crowd.push({ at, moves: s.moves, keep: at + (flagged ? FAIRPLAY.evidenceDays : FAIRPLAY.evidenceDaysUnflagged) * DAY, ref, sum, queued: false, done: false, known });
        if (sum.score >= FAIRPLAY.deep.queueScore || v.level !== "none" || close || p.status === "pool") queueAll(p);
        actCrowd(p, v, at);
      }
    }
    /** The crowd's deep re-check of this slot (fairplay-deep.ts deepCheckRun): its order, its day's searches, the look's share. */
    let left = 0;
    let lookLeft = 0;
    function crowdRun(now: number) {
      const hadLeft = left;
      // (In the server's small runs, each player's level worked out after each: a case the first one opens has its match read on in the
      // next, before everyone else's. The parity run's find. A bigger allowance makes bigger runs, as the server's would have to be.)
      const size = Math.max(1, o.crowdSearches / FAIRPLAY.deep.dailySearches);
      // (One run every 15 minutes, as the server's schedule: 8 a slot.)
      for (let i = 0; (size === Infinity || i < RUNS) && left > 0; i++) if (!crowdPass(now, FAIRPLAY.deep.perRun * size, o.runPlayers ?? FAIRPLAY.deep.perRunPlayers * size)) break;
      lib.trace?.({ t: "crowdRun", at: now, searches: hadLeft - left });
    }
    /** One run: whether it read anything. */
    function crowdPass(now: number, perRun: number, perRunPlayers: number): boolean {
      const hour = new Date(now).getUTCHours();
      const quiet = hour >= FAIRPLAY.deep.offPeakUtc[0] && hour < FAIRPLAY.deep.offPeakUtc[1];
      const jobs: { p: Player; m: Match; rank: number; look: boolean }[] = [];
      for (const p of queue) {
        const close = watched(p, now);
        const looks = p.status === "pool" && p.mode === "crowd" && !p.again ? new Set(p.crowd.filter((m) => m.at > p.since).slice(0, FAIRPLAY.release.lookAt)) : null;
        let any = false;
        // (Their two highest matches waiting; nothing for the pooled.)
        const best = new Set(o.crowdOrder && p.status !== "pool" ? p.crowd.filter((m) => m.queued && m.moves).sort((a, b) => b.sum.score - a.sum.score).slice(0, 2) : []);
        for (const m of p.crowd) {
          if (!m.queued) continue;
          if (!m.moves) {
            m.queued = false;
            continue;
          }
          any = true;
          const first = p.status === "review" || close;
          if (!quiet && !first && !best.has(m) && o.crowdSearches !== Infinity) continue;
          const look = !!looks?.has(m);
          jobs.push({ p, m, look, rank: best.has(m) ? -1 : first ? 0 : look ? 1 : p.status === "watch" || p.status === "pool" ? 2 : 3 });
        }
        if (!any) queue.delete(p);
      }
      const looking = quiet && jobs.some((j) => j.look);
      jobs.sort((a, b) => (looking ? Number(b.look) - Number(a.look) : 0) || a.rank - b.rank || (a.rank === -1 ? b.m.sum.score - a.m.sum.score : 0) || (a.look && b.look ? a.m.at - b.m.at : b.m.at - a.m.at));
      const read = new Set<Player>();
      let any = false;
      let run = perRun;
      for (const { p, m, look } of jobs) {
        if (run <= 0 || (read.size >= perRunPlayers && !read.has(p))) break;
        // (Past the look's share its matches wait with the pool's; the others leave it what's kept.)
        const can = look ? left : left - (looking ? lookLeft : 0);
        if (can <= 0) {
          if (!looking) break;
          continue;
        }
        const cap = capOf(p, m, watched(p, now));
        let had = 0;
        let spent = 0;
        let whole = true;
        let capped = false;
        for (const x of m.moves!) {
          if (skipReason(x) !== null) continue;
          if (x.deep) {
            had++;
            continue;
          }
          if (had >= cap) {
            capped = true;
            break;
          }
          const c = byFen.get(x.fen)!;
          const cost = o.reuse && m.known.has(x.fen) ? 0 : o.oneSearch ? 1 : c.groups;
          if (spent + cost > Math.min(can, run)) {
            whole = false;
            break;
          }
          spent += cost;
          m.known.add(x.fen);
          const d = deepOf(x.fen, x.move)!;
          x.deep = { best: d.best, rank: d.rank, loss: d.loss, top: d.order.slice(0, 3) };
          had++;
        }
        left -= spent;
        run -= spent;
        any ||= spent > 0 || whole;
        if (look) lookLeft = Math.max(0, lookLeft - spent);
        today.crowdSearched += spent;
        today[p.status === "review" || watched(p, now) ? "byReview" : look ? "byLook" : p.status === "pool" ? "byPool" : p.status === "watch" ? "byWatch" : "byNone"] += spent;
        if (p.kind.honest) today.onHonest += spent;
        if (whole) {
          m.queued = false;
          m.done = !capped;
        }
        if (spent || whole) {
          m.sum = matchSignals(m.moves!, m.ref);
          read.add(p);
        }
        // (A match that doesn't fit ends the run, as the server's does.)
        if (!whole) break;
      }
      for (const p of read) actCrowd(p, levelOf(inputs(p), now), now);
      return any;
    }

    // ---- The season ----
    const check = (at: number, after: string) => lib.trace?.({ t: "check", at, after, rows: ps.map((p) => ({ id: p.id, status: p.status, locked: p.locked, rating: p.r.rating })) });
    for (const p of ps) lib.trace?.({ t: "player", id: p.id, rating: p.r.rating, rd: p.r.rd, settled: p.settledAt !== null });
    for (let day = 0; day < DAYS; day++) {
      dayNow = day;
      today = daily[day]!;
      left = o.crowdSearches;
      lookLeft = Math.floor(o.crowdSearches * FAIRPLAY.deep.lookShare);
      const dawn = day * DAY;
      const here = ps.filter((p) => p.joins <= day);
      lib.trace?.({ t: "day", at: dawn });
      for (const p of here) {
        if (p.status === "watch" && dawn - p.updated > FAIRPLAY.evidenceDays * DAY) p.status = "none";
        if (p.status === "pool" && !p.locked && dawn - p.since >= FAIRPLAY.anticheat.personAfterDays * DAY) toDesk(p);
        for (const m of p.crowd) if (m.moves && m.keep < dawn && p.status !== "review" && p.status !== "pool") m.moves = null;
      }
      if (o.desk !== null) {
        const open = here.filter((p) => p.desk !== null && p.desk < day).sort((a, b) => a.desk! - b.desk! || a.id - b.id);
        for (const p of open.slice(0, o.desk)) decide(p, dawn);
      }
      check(dawn, "the desk");
      for (let slot = 0; slot < SLOTS; slot++) {
        const at = dawn + slot * 2 * HOUR + 1;
        const on = here.filter((p) => p.status !== "banned");
        duels(on.filter((p) => rng() < p.duelRate / SLOTS), at);
        check(at, "1 v 1");
        hostRun(at + HOUR);
        check(at, "the host");
        const crowd = on.filter((p) => rng() < (p.crowdRate * (o.busy ?? 1)) / SLOTS);
        for (let i = crowd.length - 1; i > 0; i--) {
          const j = Math.floor(rng() * (i + 1));
          [crowd[i], crowd[j]] = [crowd[j]!, crowd[i]!];
        }
        for (const some2 of [crowd.filter((p) => p.status !== "pool"), crowd.filter((p) => p.status === "pool")])
          for (let i = 0; i < some2.length; i += o.lobby ?? 100) crowdMatch(some2.slice(i, i + (o.lobby ?? 100)), at + 2);
        check(at, "50 v 50");
        crowdRun(at + HOUR);
        check(at, "the crowd's deep check");
      }
      today.here = here.filter((p) => p.status !== "banned").length;
      for (const p of here) {
        if (p.status === "pool" || p.status === "banned") p.outDays++;
        if (p.status === "pool") {
          today.pool++;
          if (p.kind.honest) today.poolHonest++;
          if (p.locked) today.poolLocked++;
        }
        if (p.status === "watch") today.watch++;
        if (p.status === "review") today.review++;
        if (p.desk !== null) today.deskOpen++;
      }
      today.hostQueue = waiting.length;
      today.crowdQueue = [...queue].reduce((t, p) => t + p.crowd.filter((m) => m.queued).length, 0);
    }
    return { ps, daily };
  }

  // ---------------- The runs ----------------
  // (SEASON_LIST: rules@share pairs, each with every model and seed; else SEASON_RULES by SEASON_SHARES.)
  const pairs = process.env.SEASON_LIST ? list("SEASON_LIST", "").map((x) => x.split("@") as [string, string]) : list("SEASON_RULES", "today").flatMap((name) => list("SEASON_SHARES", "0.01,0.03,0.1").map((share): [string, string] => [name, share]));
  const jobs = pairs.flatMap(([name, share]) => {
    const o = RULES.find((r) => r.name === name);
    if (!o) throw new Error(`no rules called ${name}: ${RULES.map((r) => r.name).join(", ")}`);
    return list("SEASON_HONEST", "skill,maia").flatMap((model) => list("SEASON_SEEDS", "1").map((seed) => ({ o, share: Number(share), model: model as "skill" | "maia", seed: Number(seed) })));
  });
  const [i, n] = (process.env.SHARD ?? "0/1").split("/").map(Number) as [number, number];
  for (const j of jobs.filter((_, k) => k % n === i)) {
    const t0 = Date.now();
    const { ps, daily } = run(j.o, j.share, j.model, j.seed);
    const rows = ps.map((p) => ({
      kind: p.kind.name,
      honest: p.kind.honest,
      base: Math.round(p.base),
      joins: p.joins,
      cheatsIn: p.cheatsIn,
      inPool: p.inPool,
      games: p.n,
      matches: p.crowd.length,
      status: p.status,
      locked: p.locked,
      poolDays: p.poolDays,
      poolBy: p.poolBy,
      outDays: p.outDays,
      firstOut: p.firstOut,
      firstBan: p.firstBan,
      locks: p.locks,
      reviews: p.reviews,
      released: p.released,
      personCleared: p.personCleared,
      helped: p.helped,
      helpedCrowd: p.helpedCrowd,
      inside: p.inside,
      insideCrowd: p.insideCrowd,
      matchesOut: p.matchesOut,
    }));
    writeFileSync(`${dir}/${j.o.name}.${j.share}.${j.model}.${j.seed}.json`, JSON.stringify({ rules: j.o, share: j.share, model: j.model, seed: j.seed, players: PLAYERS, days: DAYS, rows, daily }));
    const h = rows.filter((r) => r.honest);
    const c = rows.filter((r) => !r.honest);
    const sum = (f: (d: (typeof daily)[number]) => number) => daily.reduce((t, d) => t + f(d), 0);
    console.log(
      `${j.o.name} ${j.share} ${j.model} ${j.seed}: ${Math.round((Date.now() - t0) / 1000)} s; honest pooled ${h.filter((r) => r.poolDays.length).length}/${h.length}, locked ${h.filter((r) => r.locks).length}, reviewed ${h.filter((r) => r.reviews).length}; engine users out ${c.filter((r) => r.firstOut !== null).length}/${c.length}; spoiled 1v1 ${((100 * sum((d) => d.duelMet)) / sum((d) => d.duel)).toFixed(2)}% crowd final ${((100 * sum((d) => d.crowdFinal)) / sum((d) => d.crowd)).toFixed(1)}%; desk ${sum((d) => d.deskNew)}; host asked ${sum((d) => d.hostAsked)} read ${sum((d) => d.hostRead)}; crowd searches asked ${sum((d) => d.crowdAsked)} made ${sum((d) => d.crowdSearched)}, matches waiting ${daily.at(-1)!.crowdQueue}`,
    );
  }
}
