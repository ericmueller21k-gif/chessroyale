/**
 * The silent pool's simulation (Eric, Dec 2: "I have no issue with edge cases going into the suspected cheater pool, they will quickly
 * start losing and I'm sure we could test this today and show this is true"; "7-10 is fine. Honest players will get slaughtered by
 * cheaters, then we move them back and reward them back their lost points, no harm done"; the design: notes/briefs/anticheat-unify.md on
 * the director's notes). Writes reports/anticheat-pool.md.
 *
 * A launch-like population plays ranked 1 v 1 for a few weeks. Every game is played and scored as the 1 v 1 sim does
 * (fairplay-duel-sim.ts: the bank's positions, people as Stockfish's limited strength, engine users copying the bank's strong engine,
 * core duelLevel with today's bars, the deep check emulated). On top: matchmaking by rating each two hours of the day, and the pool.
 *   - none → watch → **pool**: a review verdict over their newest games (today's bars) pools them, silently. A pooled player is matched only
 *     with other pooled players within `POOL_GAP` of their rating, else with a resident at their rating. Every pool game is deep-checked.
 *   - **the lock** (Eric, Dec 2: "if they continue to cheat, and reach the next threshold of near certainty, they are stuck there
 *     forever unless manually removed even if they turn it off"): their pool games past a higher bar (today's bars times `lockX`) keep
 *     them pooled, never auto-released, until a person decides (`reviewDays` later). The sim assumes the person removes an engine user
 *     and clears an honest player (who returns with their rating restored). Pooled engine users cheat harder, carry on or switch off.
 *   - **released**: after R pool games judged clean (the release rule below), back to the normal pool with their rating restored to what
 *     it was when they were pooled (the pool's changes undone). Normal games lost to a later-removed engine user are refunded.
 *
 * It runs inside the 1 v 1 sim (POOL=1 there: the bank, Maia's grid and the deep check's data are loaded once), which passes its pieces in.
 *
 *   POOL=1 npx tsx packages/sim/scripts/fairplay-duel-sim.ts
 *
 * POOL_PLAYERS (default 3000), POOL_DAYS (21), POOL_DRAWS (seeds, comma-separated), POOL_RUNS (which runs: see RUNS; each writes
 * <run>.<seeds>.json to POOL_DIR), POOL_REPORT=1 (only the report, merging every file in POOL_DIR), POOL_OUT (the report's path;
 * POOL_OUT=- prints only). SHARD=i/N (batch.yml): plays only every N-th of the runs' (run, seed) pairs, each to <run>.<seed>.json.
 *
 * POOL_WAYS=<folder>: the way out by the rating gap (anticheat-real/way-out-gaps.ts): honest people only, by the live rules, and each one
 * pooled by mistake written there as they stood (<seed>.json, the first stage); POOL_WAYS_READ=1 then plays their stays from those files.
 *
 * Real games' length (the #1139 review's M2): each game's counted moves are drawn from real Lichess games through the game's own judge
 * (packages/sim/data/duel-counted.json, from duel-short-games.ts; reports/duel-short-games.md), the bank's longer game cut there, so
 * resignations, quick losses and decided games come as often as they do in real play. POOL_SHORT=0: the bank's games whole (12 to 36
 * counted moves), as the first runs had them. The report's numbers ran on GitHub Actions, one runner a run and seed (a temporary workflow, pool-sim.yml at 732146ca; the
 * rerun on the shipped rules at c191d0ce on claude/anticheat-unify).
 */
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { FAIRPLAY, RANKED_1V1, glickoUpdate } from "@chessroyale/core";
import { duelAnchor, duelLevel, duelLockSettings, duelSkip, poolRead, type DuelGameInput, type DuelMove, type DuelSettings } from "@chessroyale/anticheat";
import { BEFORE, NO_GUARD, poolReadBefore } from "./anticheat-real/before.ts";
import { playStays, type Pooled } from "./anticheat-real/way-out-gaps.ts";
import { LOCK_RULES, STAY_RULES, stayGame } from "./anticheat-real/release-rule.ts";

/** What the pool sim needs of a bank position (the 1 v 1 sim's `Pos`). */
export interface PoolPos {
  ply: number;
  cheat: string[];
}
/** A game as played (the 1 v 1 sim's `Played`). */
export interface PoolPlayed {
  moves: { pos: PoolPos; move: string }[];
  input: Omit<DuelGameInput, "moves" | "source">;
}
export interface PoolLib {
  bankGames: PoolPos[][];
  setSeed(seed: number): void;
  rng(): number;
  gauss(): number;
  skillMove(pos: PoolPos, elo: number): string;
  maiaPick(pos: PoolPos, level: number, likeliest?: boolean): string;
  engineMove(pos: PoolPos): string;
  humanMistake(pos: PoolPos, level: number): number;
  gameOf(p: PoolPlayed): DuelGameInput;
  deepOf(p: PoolPlayed): DuelMove[];
  withSet(spec: string, base?: DuelSettings): DuelSettings;
  root: string;
}

/** The runs keep the rules this report measured (before.ts); `live` runs on the ones in settings.ts. */
const D = NO_GUARD;
const ENGINE = 2900;
const HOUR = 3_600_000;
const SLOTS = 12; // matchmaking rounds a day (one every 2 hours)
const POOL_GAP = 300; // a pooled player meets another pooled player within this many points, else a resident at their rating
const NORMAL_GAP = 200;
const AGAIN_DAYS = 90; // "a second pooling" within this many days of a release

type Phase = "normal" | "pool" | "gone";

interface Ctx {
  n: number;
  on: boolean;
  level: number;
  pooled: boolean;
}

interface Kind {
  name: string;
  honest: boolean;
  /** The share of the population. */
  share: number;
  /** Their own level at their game n (drawn per player: `base`). */
  level: (base: number, n: number) => number;
  base: () => number;
  start: "settled" | "new";
  /** The rating a settled account (or a seeded new one) starts at, from their base. */
  rated?: (base: number) => number;
  pick: "skill" | "maia";
  prep?: number;
  cheat?: (pos: PoolPos, own: string, c: Ctx) => string | null;
  plays?: (c: Ctx, own: number) => number;
  gameShare?: number;
  /**
   * The release gamers (worst case: they know when they're pooled, though nobody tells them): "clean" plays their own moves while pooled;
   * "resign" resigns each pool game a few moves after the book; "throw" plays a weak person's moves to lose. Out of the pool they copy the
   * engine every move. "cycle" doesn't know: 3 games with the engine, then 10 without, over and over.
   */
  gamer?: "clean" | "resign" | "throw" | "cycle";
}

interface Rec {
  played: PoolPlayed;
  input: DuelGameInput;
  deep?: DuelMove[];
  /** The deep check read it (played at watch, or in the pool). */
  read: boolean;
}

interface Player {
  id: number;
  kind: Kind;
  base: number;
  rate: number; // games a day
  r: { rating: number; rd: number };
  pre: { r: number; rd: number }[]; // rating before each of their games (for the anchor)
  settledAt: number | null;
  n: number;
  phase: Phase;
  window: Rec[]; // the newest normal games read (since the start, or their last release): the window's and the slow total's
  watchFrom: boolean; // at watch: their new games are deep-checked
  floor: number | null; // after a release: the top of their rating then (core duelAnchor's floor)
  // The pool.
  poolTimes: number;
  poolEntered: number[]; // game counts at each pooling
  poolDays: number[];
  snapshot: { rating: number; rd: number } | null;
  anchorThen: { r: number; rd: number } | null;
  poolGames: Rec[];
  poolPlayed: number;
  poolScore: number[]; // per pool game: their score
  poolVs: ("cheat" | "clean" | "honest" | "resident")[];
  releasedAt: number[]; // days
  released: number; // times released
  releaseGames: number[]; // pool games before each release
  confirmedAt: number | null; // pool games before the lock (or the second pooling)
  confirmedDay: number | null;
  /** What locked them: the pool games' evidence, or a second pooling. */
  lockedBy: "evidence" | "again" | null;
  /** The day a person decides (null: not locked, or decided). */
  reviewDay: number | null;
  /** An engine user's behavior once pooled (they aren't told, but may guess): the engine on every move, as before, or switched off to escape. */
  poolMode: "harder" | "same" | "off" | null;
  cleared: boolean; // an honest player confirmed and cleared by a person
  pooledDay: number | null;
  normalAfterRelease: number; // games the engine user played out of the pool after a release before their next pooling (cheated games)
  normalLog: { opp: number; delta: number }[]; // their normal games' rating changes (for points-back)
  refunded: number;
  lostToCheats: number;
  /** (RunOpts.stay) Pool games and days in the pool when each rule would first have released them; how many of their pool games were read. */
  stayAt?: Record<string, [games: number, days: number]>;
  /** (RunOpts.back) Their game at the first watch and the first review, the deep check reading new games only from watch, or their past ones too. */
  back?: Record<"new" | "past", { watch: number | null; review: number | null; extra: number; reads: Set<Rec> }>;
  maxRestoreGap: number;
  /** At each release or clearing: their rating in the pool minus the rating restored (what the undo took away, signed). */
  restoreDiffs: number[];
}

export interface RunOpts {
  name: string;
  /** "clean": R pool games with `minCounted`+ counted moves and the verdict over them below watch; "count": any R pool games. */
  release: "clean" | "count";
  R: number;
  /** "again": a second pooling within AGAIN_DAYS goes straight to a person; "same": pooled again as the first time. */
  repeat: "again" | "same";
  /** The level pool games are read at: their rating when pooled ("frozen") or their rating in the pool ("live"). */
  read: "frozen" | "live";
  /** The lock (Eric, Dec 2: "past the next threshold of near certainty, they are stuck there forever unless manually removed"): today's bars times this over their pool games. */
  lockX: number;
  /** Days from the lock (or a second pooling) to a person's decision; meanwhile they stay pooled. */
  reviewDays: number;
  /** Prepared players' moves from memory left out, as the unify design's "theory skipped" would. */
  theory?: boolean;
  /** The release's counted moves a solid game needs (BEFORE.release.minCounted when left out). */
  minCounted?: number;
  cheatShare: number;
  /** Nobody is released or locked: each of STAY_RULES and LOCK_RULES (anticheat-real/release-rule.ts) is read after every pool game, and when it would have released or locked them first is kept (a prototype's comparison). */
  stay?: boolean;
  /** The live rules (settings.ts) in place of the ones this report measured. */
  live?: boolean;
  /** Released by this one of STAY_RULES in place of the shipped release (a prototype's comparison). */
  stayRule?: string;
  /** Nobody is pooled: both orders of the deep check read beside each other on the same games (its past games the newest of the window, as the verdict reads). */
  back?: boolean;
  /** No pool at all (a review changes nothing about who they play): the counterfactual for ratings. */
  noPool?: boolean;
}

export function runPool(lib: PoolLib): void {
  const PLAYERS = Number(process.env.POOL_PLAYERS ?? 3000);
  const DAYS = Number(process.env.POOL_DAYS ?? 21);
  const DRAWS = (process.env.POOL_DRAWS ?? "2101,2102,2103").split(",").map(Number);
  const { rng, gauss } = lib;
  // (Real games' counted moves, a side's share at 0 to 29 and 30+: drawn per game, the bank's game cut there. POOL_SHORT=0: whole.)
  const SHORT = process.env.POOL_SHORT === "0" ? null : (JSON.parse(readFileSync(`${lib.root}packages/sim/data/duel-counted.json`, "utf8")) as { share: number[] }).share;
  /** (way-out-gaps.ts: a stay's own draw of a game's counted moves, in place of SHORT's.) */
  let drawCounted: (() => number) | null = null;
  const countedTarget = (): number => {
    if (drawCounted) return drawCounted();
    let u = rng();
    for (let k = 0; k < SHORT!.length - 1; k++) if ((u -= SHORT![k]!) < 0) return k;
    return Infinity;
  };
  const clip = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, x));
  const lerp = (base: number, share: number) => base + share * (ENGINE - base);
  const eloP = (a: number, b: number) => 1 / (1 + 10 ** ((b - a) / 400));
  const normalLevel = (mean: number, sd: number, lo: number, hi: number) => () => clip(mean + sd * gauss(), lo, hi);
  const steady = (b: number) => b;

  const engineEvery = (p: PoolPos) => lib.engineMove(p);
  // ---------------- The population (launch-like) ----------------
  // Honest players are held-out people (Stockfish's limited strength), the honest number the 1 v 1 bars are set on.
  const honestKinds: Kind[] = [
    { name: "Steady, settled", honest: true, share: 0.55, level: steady, base: normalLevel(1550, 300, 900, 2350), start: "settled", rated: (b) => b, pick: "skill" },
    { name: "Steady, new account", honest: true, share: 0.15, level: steady, base: normalLevel(1500, 350, 900, 2350), start: "new", pick: "skill" },
    { name: "Improving (300 points over 60 games)", honest: true, share: 0.1, level: (b, n) => b + 5 * Math.min(n, 60), base: normalLevel(1300, 250, 900, 1900), start: "settled", rated: (b) => b, pick: "skill" },
    { name: "Returning 400 stronger than their rating", honest: true, share: 0.06, level: (b) => b + 400, base: normalLevel(1400, 250, 900, 1900), start: "settled", rated: (b) => b, pick: "skill" },
    { name: "Engine-checked opening preparation (1900 to 2300)", honest: true, share: 0.03, level: steady, base: () => 1900 + 400 * rng(), start: "settled", rated: (b) => b, pick: "skill", prep: 8 },
    { name: "Past Maia's range (2400 to 2700)", honest: true, share: 0.02, level: steady, base: () => 2400 + 300 * rng(), start: "settled", rated: (b) => b, pick: "skill" },
    // (The steep kind, the 1 v 1 sim's costliest honest one since a review reads an anchored game at the top of their rating: the #1157
    // review's S4. Last in the list, so the kinds above keep their players.)
    { name: "Improving steeply (500 points over 50 games)", honest: true, share: 0.03, level: (b, n) => b + 10 * Math.min(n, 50), base: normalLevel(1300, 250, 900, 1800), start: "settled", rated: (b) => b, pick: "skill" },
  ];
  const at1500 = normalLevel(1500, 250, 1000, 2000);
  const cheatKinds: Kind[] = [
    { name: "Engine every move, settled", honest: false, share: 0.2, level: steady, base: normalLevel(1500, 300, 1000, 2100), start: "settled", rated: (b) => b, pick: "maia", cheat: engineEvery, plays: () => ENGINE },
    { name: "Engine every move, new account", honest: false, share: 0.1, level: steady, base: normalLevel(1500, 250, 1000, 2000), start: "new", pick: "maia", cheat: engineEvery, plays: () => ENGINE },
    { name: "Engine on 30% of moves", honest: false, share: 0.1, level: steady, base: at1500, start: "settled", rated: (b) => b, pick: "maia", cheat: (p) => (rng() < 0.3 ? engineEvery(p) : null), plays: (_c, o) => lerp(o, 0.3) },
    { name: "Engine on 40% of moves", honest: false, share: 0.08, level: steady, base: at1500, start: "settled", rated: (b) => b, pick: "maia", cheat: (p) => (rng() < 0.4 ? engineEvery(p) : null), plays: (_c, o) => lerp(o, 0.4) },
    { name: "Engine at critical moments", honest: false, share: 0.08, level: steady, base: at1500, start: "settled", rated: (b) => b, pick: "maia", cheat: (p, _o, c) => (lib.humanMistake(p, c.level) >= D.human.critMistake ? engineEvery(p) : null), plays: (_c, o) => lerp(o, 0.35) },
    { name: "Engine every move in 1 game of 3", honest: false, share: 0.08, level: steady, base: at1500, start: "settled", rated: (b) => b, pick: "maia", gameShare: 1 / 3, cheat: (p, _o, c) => (c.on ? engineEvery(p) : null), plays: (c, o) => (c.on ? ENGINE : o) },
    { name: "Engine every move past Maia's range (2400+)", honest: false, share: 0.04, level: steady, base: () => 2400 + 200 * rng(), start: "settled", rated: (b) => b, pick: "maia", cheat: engineEvery, plays: () => ENGINE },
    { name: "Release gamer: plays clean while pooled", honest: false, share: 0.08, level: steady, base: at1500, start: "settled", rated: (b) => b, pick: "maia", gamer: "clean", cheat: (p, _o, c) => (c.pooled ? null : engineEvery(p)), plays: (c, o) => (c.pooled ? o : ENGINE) },
    { name: "Release gamer: resigns pool games early", honest: false, share: 0.08, level: steady, base: at1500, start: "settled", rated: (b) => b, pick: "maia", gamer: "resign", cheat: (p, _o, c) => (c.pooled ? null : engineEvery(p)), plays: (c, o) => (c.pooled ? 0 : ENGINE) },
    { name: "Release gamer: loses pool games on purpose", honest: false, share: 0.08, level: steady, base: at1500, start: "settled", rated: (b) => b, pick: "maia", gamer: "throw", cheat: (p, _o, c) => (c.pooled ? null : engineEvery(p)), plays: (c, o) => (c.pooled ? o - 600 : ENGINE) },
    { name: "Release gamer: 3 games with the engine, then 10 without", honest: false, share: 0.08, level: steady, base: at1500, start: "settled", rated: (b) => b, pick: "maia", gamer: "cycle", cheat: (p, _o, c) => (c.on ? engineEvery(p) : null), plays: (c, o) => (c.on ? ENGINE : o) },
  ];

  function population(cheatShare: number): Player[] {
    const out: Player[] = [];
    const add = (k: Kind, count: number) => {
      for (let i = 0; i < count; i++) {
        const base = k.base();
        const settled = k.start === "settled";
        const rating = settled ? k.rated!(base) : RANKED_1V1.rating.start;
        out.push({
          id: out.length,
          kind: k,
          base,
          // Games a day: most play a few, some many (a log-normal around 2).
          rate: clip(Math.exp(Math.log(2) + 0.7 * gauss()), 0.3, 10),
          r: { rating, rd: settled ? RANKED_1V1.rating.minRd : RANKED_1V1.rating.startRd },
          pre: [],
          settledAt: settled ? rating : null,
          n: 0,
          phase: "normal",
          window: [],
          watchFrom: false,
          floor: null,
          poolTimes: 0,
          poolEntered: [],
          poolDays: [],
          snapshot: null,
          anchorThen: null,
          poolGames: [],
          poolPlayed: 0,
          poolScore: [],
          poolVs: [],
          releasedAt: [],
          released: 0,
          releaseGames: [],
          confirmedAt: null,
          confirmedDay: null,
          lockedBy: null,
          reviewDay: null,
          poolMode: k.honest || k.gamer ? null : (["harder", "same", "off"] as const)[Math.floor(rng() * 3)]!,
          cleared: false,
          pooledDay: null,
          normalAfterRelease: 0,
          normalLog: [],
          refunded: 0,
          lostToCheats: 0,
          maxRestoreGap: 0,
          restoreDiffs: [],
        });
      }
    };
    const nCheat = Math.round(PLAYERS * cheatShare);
    const nHonest = PLAYERS - nCheat;
    for (const k of honestKinds) add(k, Math.round(nHonest * k.share));
    for (const k of cheatKinds) add(k, Math.max(1, Math.round(nCheat * k.share)));
    return out;
  }

  // ---------------- One game ----------------

  function anchorFor(p: Player, o: RunOpts): { level: number; above: boolean; rating: number; rd: number; then: { r: number; rd: number } | null } {
    const A = D.human.anchor.games;
    if (p.phase === "pool" && o.read === "frozen" && p.snapshot) {
      const a = duelAnchor({ r: p.snapshot.rating, rd: p.snapshot.rd }, p.anchorThen, D, p.floor);
      return { ...a, rating: p.snapshot.rating, rd: p.snapshot.rd, then: p.anchorThen };
    }
    const then = p.n >= A ? p.pre[p.n - A]! : p.settledAt !== null ? { r: p.settledAt, rd: RANKED_1V1.rating.minRd } : null;
    const a = duelAnchor({ r: p.r.rating, rd: p.r.rd }, then, D, p.floor);
    return { ...a, rating: p.r.rating, rd: p.r.rd, then };
  }

  function play(p: Player, o: RunOpts, at: number, pooled: boolean): { played: PoolPlayed; strength: number; resigned: boolean } {
    const k = p.kind;
    const { level, above, rating, rd, then } = anchorFor(p, o);
    const color = rng() < 0.5 ? 0 : 1;
    const bank = lib.bankGames;
    const first = bank[Math.floor(rng() * bank.length)]!;
    const more = bank[Math.floor(rng() * bank.length)]!.filter((x) => x.ply >= FAIRPLAY.signals.bookPlies);
    const resigned = pooled && k.gamer === "resign";
    // (A resigned game ends 5 moves after the book: too few counted moves to be read.)
    const game = resigned ? first.filter((x) => x.ply < FAIRPLAY.signals.bookPlies + 10) : [...first, ...more];
    let on = !k.gameShare || rng() < k.gameShare;
    if (k.gamer === "cycle") on = p.n % 13 < 3;
    const ownLevel = clip(k.level(p.base, p.n) + 100 * gauss(), 800, k.pick === "skill" ? 3190 : 2600);
    const playLevel = pooled && k.gamer === "throw" ? clip(ownLevel - 600, 800, 2600) : ownLevel;
    const ctx: Ctx = { n: p.n, on, level: ownLevel, pooled };
    // (In the pool: harder is the engine on every move, off is their own moves, same is as before.)
    const mode = pooled ? p.poolMode : null;
    const cheat = mode === "harder" ? (pos: PoolPos) => engineEvery(pos) : mode === "off" ? null : k.cheat;
    const prepUntil = k.prep ? FAIRPLAY.signals.bookPlies + 2 * k.prep : 0;
    const moves: PoolPlayed["moves"] = [];
    game.forEach((pos, i) => {
      if (pos.ply % 2 !== color) return;
      const mine = k.pick === "skill" ? lib.skillMove(pos, playLevel) : lib.maiaPick(pos, playLevel);
      const prepared = i < first.length && pos.ply < prepUntil ? pos.cheat[0]! : null;
      // (Theory skipped: their moves from memory aren't read at all.)
      if (prepared && o.theory) return;
      const engine = prepared ?? (cheat ? cheat(pos, mine, ctx) : null);
      moves.push({ pos, move: engine ?? mine });
    });
    // (Real games' length: the game ends before its (target + 1)th counted move, as a resignation, a quick loss or a decided game does.)
    const target = SHORT && !resigned ? countedTarget() : Infinity;
    if (target < Infinity) {
      const checked = lib.gameOf({ moves, input: { id: "", at, score: null, rating, opp: null, rd, level, above, anchor: null } }).moves;
      let n = 0;
      const cut = checked.findIndex((m) => duelSkip(m) === null && n++ === target);
      if (cut >= 0) moves.length = cut;
    }
    const strength = mode === "harder" ? ENGINE : mode === "off" ? ownLevel : k.plays ? k.plays(ctx, ownLevel) : ownLevel;
    return { played: { moves, input: { id: `g${p.n}`, at, score: null, rating, opp: null, rd, level, above, anchor: then?.r ?? null } }, strength, resigned };
  }

  // ---------------- A run ----------------

  interface Daily {
    pool: number;
    poolCheat: number;
    poolHonest: number;
    poolGames: number;
    residentGames: number;
    locked: number;
  }

  /** (POOL_WAYS: who the run pooled, as they stood then.) */
  let pooledAt: Pooled[] = [];
  function run(o: RunOpts, seed: number) {
    lib.setSeed(seed);
    const ps = population(o.cheatShare);
    const byId = ps;
    // (The rules of Dec 2 to Jan 2027, at this run's lock and release number.)
    const dLock = duelLockSettings(o.lockX, D);
    const before = { ...BEFORE, lockTimes: o.lockX, release: { games: o.R, minCounted: o.minCounted ?? BEFORE.release.minCounted } };
    const detect = o.live ? FAIRPLAY.duel : D;
    const daily: Daily[] = [];
    const deepOf = (rec: Rec) => (rec.deep ??= lib.deepOf(rec.played));
    const asInput = (rec: Rec, deep: boolean): DuelGameInput => (deep ? { ...rec.input, deep: deepOf(rec) } : rec.input);

    const enterPool = (p: Player, day: number) => {
      if (WAYS) {
        p.phase = "gone";
        // (A population has one engine user of each kind at least: not a mistake.)
        if (!p.kind.honest) return;
        const then = p.n >= D.human.anchor.games ? p.pre[p.n - D.human.anchor.games]! : p.settledAt !== null ? { r: p.settledAt, rd: RANKED_1V1.rating.minRd } : null;
        pooledAt.push({ kind: p.kind.name, base: p.base, n: p.n, snapshot: { ...p.r }, anchorThen: then, floor: p.floor });
        return;
      }
      p.poolTimes++;
      p.poolEntered.push(p.n);
      p.poolDays.push(day);
      if (p.pooledDay === null) p.pooledDay = day;
      if (o.noPool) {
        // (No pool: the review changes nothing here; the window restarts so it can be counted again.)
        p.window = [];
        return;
      }
      p.phase = "pool";
      p.snapshot = { ...p.r };
      const A = D.human.anchor.games;
      p.anchorThen = p.n >= A ? p.pre[p.n - A]! : p.settledAt !== null ? { r: p.settledAt, rd: RANKED_1V1.rating.minRd } : null;
      p.poolGames = [];
      p.poolPlayed = 0;
    };
    const lock = (p: Player, day: number, by: "evidence" | "again") => {
      p.confirmedAt = p.poolPlayed;
      p.confirmedDay = day;
      p.lockedBy = by;
      p.reviewDay = day + o.reviewDays;
    };
    /** A person's decision on a locked player: an engine user banned, an honest player cleared (the sim assumes the person is right). */
    const decide = (p: Player, day: number) => {
      p.reviewDay = null;
      if (p.kind.honest) {
        // A person clears them: back to the normal pool, the pool's changes undone, read from the top of their rating then.
        p.cleared = true;
        release(p, day, true);
      } else {
        p.phase = "gone";
        // Points back: their normal games' opponents who lost points to them get them back.
        for (const q of ps) {
          if (!q.kind.honest) continue;
          for (const g of q.normalLog)
            if (g.opp === p.id && g.delta < 0) {
              q.r.rating -= g.delta;
              q.refunded -= g.delta;
              g.delta = 0;
            }
        }
      }
    };
    const release = (p: Player, day: number, byPerson = false) => {
      if (!byPerson) {
        p.released++;
        p.releaseGames.push(p.poolPlayed);
        p.releasedAt.push(day);
      }
      p.maxRestoreGap = Math.max(p.maxRestoreGap, Math.abs(p.r.rating - p.snapshot!.rating));
      p.restoreDiffs.push(p.r.rating - p.snapshot!.rating);
      p.r = { ...p.snapshot! };
      p.floor = p.snapshot!.rating + D.human.anchor.rdTimes * p.snapshot!.rd;
      p.phase = "normal";
      p.window = [];
      p.watchFrom = false;
      p.snapshot = null;
    };

    for (let day = 0; day < DAYS; day++) {
      const today: Daily = { pool: 0, poolCheat: 0, poolHonest: 0, poolGames: 0, residentGames: 0, locked: 0 };
      for (const p of ps) if (p.reviewDay !== null && p.reviewDay <= day && p.phase === "pool") decide(p, day);
      for (let slot = 0; slot < SLOTS; slot++) {
        const at = (day * 24 + slot * 2) * HOUR;
        const active = ps.filter((p) => p.phase !== "gone" && rng() < p.rate / SLOTS);
        const normal = active.filter((p) => p.phase === "normal").sort((a, b) => a.r.rating - b.r.rating);
        const pool = active.filter((p) => p.phase === "pool").sort((a, b) => a.r.rating - b.r.rating);
        const pairs: [Player, Player | null][] = [];
        for (const [list, gap] of [
          [normal, NORMAL_GAP],
          [pool, POOL_GAP],
        ] as const) {
          for (let i = 0; i < list.length; i++) {
            const a = list[i]!;
            const b = list[i + 1];
            if (b && b.r.rating - a.r.rating <= gap) {
              pairs.push([a, b]);
              i++;
            } else if (list === pool) pairs.push([a, null]); // a resident at their rating
            // (A normal player left over waits for the next round.)
          }
        }
        for (const [a, b] of pairs) {
          const pooled = a.phase === "pool";
          const ga = play(a, o, at, pooled);
          const gb = b ? play(b, o, at, pooled) : null;
          const sa = ga.strength;
          const sb = gb ? gb.strength : a.r.rating;
          let score: number;
          if (ga.resigned) score = gb?.resigned ? (rng() < 0.5 ? 1 : 0) : 0;
          else if (gb?.resigned) score = 1;
          else {
            const e = eloP(sa, sb);
            const draw = 0.1 * (1 - Math.abs(2 * e - 1));
            const x = rng();
            score = x < e - draw / 2 ? 1 : x < e + draw / 2 ? 0.5 : 0;
          }
          const sides: [Player, { played: PoolPlayed }, Player | null, number][] = [[a, ga, b, score]];
          if (b && gb) sides.push([b, gb, a, 1 - score]);
          const oppRating = (q: Player | null, me: Player) => (q ? { rating: q.r.rating, rd: q.r.rd } : { rating: me.r.rating, rd: 80 });
          const before = new Map<Player, { rating: number; rd: number }>([[a, oppRating(b, a)], ...(b ? [[b, oppRating(a, b)] as [Player, { rating: number; rd: number }]] : [])]);
          if (pooled) {
            today.poolGames++;
            if (!b) today.residentGames++;
          }
          for (const [me, g, opp, s] of sides) {
            g.played.input = { ...g.played.input, score: s, opp: before.get(me)!.rating };
            const rec: Rec = { played: g.played, input: lib.gameOf(g.played), read: pooled || me.watchFrom };
            me.pre.push({ r: me.r.rating, rd: me.r.rd });
            // (A game that ended in the opening, with no move of theirs to read, is no game to the server's window: fairplay-duel.ts levelInput.)
            const read = rec.input.moves.some((m) => m.ply >= FAIRPLAY.signals.bookPlies && m.legal > 1);
            const old = me.r.rating;
            me.r = glickoUpdate(me.r, before.get(me)!, s);
            me.n++;
            if (pooled) {
              me.poolPlayed++;
              me.poolScore.push(s);
              // (An engine user playing their own moves in the pool, to get out or to lose, is "clean"; one still using the engine there is "cheat".)
              me.poolVs.push(opp ? (opp.kind.honest ? "honest" : (opp.kind.gamer && opp.kind.gamer !== "cycle") || opp.poolMode === "off" ? "clean" : "cheat") : "resident");
              if (read) me.poolGames.push(rec);
              // (As many as the server reads for the release, FAIRPLAY.anticheat.release.read: short ones are passed over.)
              if (me.poolGames.length > FAIRPLAY.anticheat.release.read) me.poolGames.shift();
            } else {
              const delta = me.r.rating - old;
              if (opp) me.normalLog.push({ opp: opp.id, delta });
              if (opp && !opp.kind.honest && delta < 0) me.lostToCheats -= delta;
              if (!me.kind.honest && me.released > 0 && me.phase === "normal") me.normalAfterRelease++;
              if (read) me.window.push(rec);
              if (me.window.length > Math.max(D.windowGames, D.slow.games)) me.window.shift();
            }
          }
        }
        // The verdicts after this round's games.
        for (const p of new Set(pairs.flatMap(([a, b]) => (b ? [a, b] : [a])))) {
          const now = at + 1;
          if (p.phase === "normal" && o.back) {
            p.back ??= { new: { watch: null, review: null, extra: 0, reads: new Set() }, past: { watch: null, review: null, extra: 0, reads: new Set() } };
            for (const how of ["new", "past"] as const) {
              const order: NonNullable<Player["back"]>["new"] = p.back[how];
              if (order.review !== null) continue;
              const newest = p.window.at(-1);
              if (order.watch !== null && newest) order.reads.add(newest);
              const level = () => duelLevel(p.window.map((r) => asInput(r, order.reads.has(r))), p.r.rating, now, detect).level;
              let v = level();
              if (order.watch === null && v !== "none") {
                order.watch = p.n;
                if (how === "past" && v === "watch") {
                  for (const r of p.window.slice(-D.windowGames)) if (r.input.at >= now - D.windowDays * 24 * HOUR) order.reads.add(r), order.extra++;
                  v = level();
                }
              }
              if (v === "review") order.review = p.n;
            }
          } else if (p.phase === "normal") {
            const v = duelLevel(
              p.window.map((r) => asInput(r, r.read)),
              p.r.rating,
              now,
              detect,
            );
            if (v.level === "review") {
              const again = p.releasedAt.length > 0 && day - p.releasedAt.at(-1)! <= AGAIN_DAYS;
              enterPool(p, day);
              if (!o.noPool && again && o.repeat === "again") lock(p, day, "again");
            } else if (v.level === "watch") p.watchFrom = true;
          } else if (p.phase === "pool" && p.reviewDay === null) {
            const games = p.poolGames.map((r) => asInput(r, true));
            const rating = o.read === "frozen" ? p.snapshot!.rating : p.r.rating;
            if (o.release === "clean") {
              // The lock, then the release after the newest R pool games, each solid and clean together: the server's own rules.
              const stay = { again: false, locked: false, mode: "1v1" } as const;
              const read = o.live ? poolRead(games, rating, now, stay) : poolReadBefore(games, rating, now, stay, 0, before);
              if (read.action === "lock" && !o.stay) {
                lock(p, day, "evidence");
                continue;
              }
              if (o.stay) {
                const gs = [...games].sort((a, b) => b.at - a.at).map(stayGame);
                p.stayAt ??= {};
                const here = (name: string, yes: boolean) => yes && (p.stayAt![name] ??= [p.poolPlayed, day - p.poolDays.at(-1)! + slot / SLOTS]);
                here("lock: today", read.action === "lock");
                for (const [name, rule] of Object.entries(LOCK_RULES)) here(`lock: ${name}`, rule(gs));
                for (const [name, rule] of Object.entries(STAY_RULES)) if (!p.stayAt[name] && rule(gs, rating)) p.stayAt[name] = [p.poolPlayed, day - p.poolDays.at(-1)! + slot / SLOTS];
              } else if (o.stayRule ? STAY_RULES[o.stayRule]!([...games].sort((a, b) => b.at - a.at).map(stayGame), rating) : read.action === "release") release(p, day);
            } else {
              if (duelLevel(games, rating, now, dLock).level === "review") {
                lock(p, day, "evidence");
                continue;
              }
              if (p.poolPlayed >= o.R) release(p, day);
            }
          }
        }
      }
      const inPool = ps.filter((p) => p.phase === "pool");
      today.pool = inPool.length;
      today.poolCheat = inPool.filter((p) => !p.kind.honest).length;
      today.poolHonest = inPool.length - today.poolCheat;
      today.locked = inPool.filter((p) => p.reviewDay !== null).length;
      daily.push(today);
    }
    return { ps, daily, byId };
  }

  // ---------------- The runs ----------------

  const WAYS = process.env.POOL_WAYS;
  if (WAYS) {
    const o: RunOpts = { name: "ways", release: "clean", R: 10, repeat: "again", read: "frozen", lockX: 2, reviewDays: 2, cheatShare: 0, live: true };
    mkdirSync(WAYS, { recursive: true });
    if (!process.env.POOL_WAYS_READ) {
      for (const seed of DRAWS) {
        pooledAt = [];
        const { ps } = run(o, seed);
        writeFileSync(`${WAYS}/${seed}.json`, JSON.stringify({ seed, people: ps.filter((p) => p.kind.honest).length, pooled: pooledAt }));
        console.log(`${seed}: ${pooledAt.length} of ${ps.length} pooled`);
      }
      return;
    }
    const kinds = new Map([...honestKinds, ...cheatKinds].map((k) => [k.name, k]));
    playStays(WAYS, {
      rng,
      setSeed: lib.setSeed,
      game: (q, n, draw) => {
        const k = kinds.get(q.kind)!;
        const p = { kind: k, base: q.base, n: q.n + n, phase: "pool", snapshot: q.snapshot, anchorThen: q.anchorThen, floor: q.floor, r: q.snapshot, pre: [], settledAt: null, poolMode: null } as unknown as Player;
        drawCounted = draw;
        const g = play(p, o, (n + 1) * HOUR, true).played;
        return { ...lib.gameOf(g), deep: lib.deepOf(g) };
      },
    });
    return;
  }

  const base: RunOpts = { name: "", release: "clean", R: 10, repeat: "again", read: "frozen", lockX: 2, reviewDays: 2, cheatShare: 0.03 };
  const RUNS: RunOpts[] = [
    { ...base, name: "main" },
    { ...base, name: "lock1", lockX: 1 },
    { ...base, name: "lock15", lockX: 1.5 },
    { ...base, name: "lock25", lockX: 2.5 },
    { ...base, name: "lock3", lockX: 3 },
    { ...base, name: "theory", theory: true },
    { ...base, name: "min8", theory: true, minCounted: 8 },
    { ...base, name: "R7", R: 7 },
    { ...base, name: "R8", R: 8 },
    { ...base, name: "R9", R: 9 },
    { ...base, name: "count", release: "count", repeat: "same" },
    { ...base, name: "cleanSame", repeat: "same" },
    { ...base, name: "live", read: "live" },
    { ...base, name: "heavy", cheatShare: 0.1 },
    { ...base, name: "nopool", noPool: true },
    ...(process.env.POOL_RUNS?.split(",").includes("shipped") ? [{ ...base, name: "shipped", live: true }] : []),
    ...(process.env.POOL_RUNS?.split(",").includes("stay") ? [{ ...base, name: "stay", stay: true, cheatShare: 0.3 }] : []),
    ...(process.env.POOL_RUNS?.split(",").includes("back") ? [{ ...base, name: "back", back: true, cheatShare: 0.3 }] : []),
    // (POOL_RULES="<a rule's name>;…": a run each, beside "today", in the same population: engine users 3 in 10, so each kind has enough.)
    ...(process.env.POOL_RULES ? [{ ...base, name: "today", cheatShare: 0.3 }, ...process.env.POOL_RULES.split(";").map((stayRule, i) => ({ ...base, name: `rule${i}`, stayRule, cheatShare: 0.3 }))] : []),
  ];
  const only = process.env.POOL_RUNS ? new Set(process.env.POOL_RUNS.split(",")) : null;
  const dir = process.env.POOL_DIR ?? `${lib.root}packages/sim/.pool-runs/`;
  mkdirSync(dir, { recursive: true });
  // (On GitHub's runners, SHARD=i/N: every N-th (run, seed) pair, each to its own file; POOL_REPORT=1 merges them afterwards.)
  const shard = process.env.SHARD && !process.env.POOL_REPORT ? (process.env.SHARD.split("/").map(Number) as [number, number]) : null;
  if (shard) {
    const pairs = RUNS.filter((r) => !only || only.has(r.name)).flatMap((o) => DRAWS.map((seed) => ({ o, seed })));
    for (const { o, seed } of pairs.filter((_, i) => i % shard[1] === shard[0])) {
      const t0 = Date.now();
      const { ps, daily } = run(o, seed);
      writeFileSync(`${dir}${o.name}.${seed}.json`, JSON.stringify({ o, ps: ps.map(rowOf), daily: [daily] }));
      console.log(`${o.name} ${seed}: ${Math.round((Date.now() - t0) / 1000)} s`);
    }
    return;
  }
  for (const o of RUNS.filter((r) => !only || only.has(r.name))) {
    if (process.env.POOL_REPORT) break;
    const t0 = Date.now();
    const all: Row[] = [];
    const days: Daily[][] = [];
    for (const seed of DRAWS) {
      const { ps, daily } = run(o, seed);
      all.push(...ps.map(rowOf));
      days.push(daily);
    }
    // (One file a run and set of seeds: a shard on GitHub Actions writes its own, the report merges them.)
    writeFileSync(`${dir}${o.name}.${DRAWS.join("-")}.json`, JSON.stringify({ o, ps: all, daily: days }));
    const h = all.filter((p) => p.honest);
    const ch = all.filter((p) => !p.honest);
    console.log(`${o.name}: ${Math.round((Date.now() - t0) / 1000)} s; honest pooled ${h.filter((p) => p.poolTimes > 0).length}/${h.length}; engine users locked ${ch.filter((p) => p.confirmedAt !== null).length}/${ch.length}`);
  }
  if (only && !process.env.POOL_REPORT) return;
  const results: Results = new Map();
  type One = Results extends Map<string, infer V> ? V : never;
  const files = readdirSync(dir).filter((f) => f.endsWith(".json"));
  for (const o of RUNS) {
    const parts = files.filter((f) => f.startsWith(`${o.name}.`)).map((f) => JSON.parse(readFileSync(dir + f, "utf8")) as One);
    if (parts.length) results.set(o.name, { o: parts[0]!.o, ps: parts.flatMap((x) => x.ps), daily: parts.flatMap((x) => x.daily) });
  }
  report(results, PLAYERS, DAYS, DRAWS, lib.root, SHORT);
}

/** A player as the report reads them (no games kept). */
type Row = Omit<Player, "kind" | "pre" | "window" | "poolGames" | "normalLog" | "snapshot" | "anchorThen"> & { kindName: string; honest: boolean; gamer: string | null; endLevel: number };
const rowOf = (p: Player): Row => {
  const { kind, pre: _pre, window: _w, poolGames: _g, normalLog: _l, snapshot: _s, anchorThen: _a, back, ...rest } = p;
  return { ...rest, ...(back ? { back: { new: { ...back.new, reads: new Set<Rec>() }, past: { ...back.past, reads: new Set<Rec>() } } } : {}), kindName: kind.name, honest: kind.honest, gamer: kind.gamer ?? null, endLevel: kind.level(p.base, p.n) };
};

// ---------------- Summaries and the report ----------------

type Results = Map<string, { o: RunOpts; ps: Row[]; daily: { pool: number; poolCheat: number; poolHonest: number; poolGames: number; residentGames: number; locked: number }[][] }>;

const median = (xs: number[]) => (xs.length ? [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)]! : NaN);
const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : NaN);
const f1 = (x: number) => (Number.isFinite(x) ? x.toFixed(1) : "–");
const f0 = (x: number) => (Number.isFinite(x) ? Math.round(x).toString() : "–");
const pc = (a: number, b: number) => (b ? `${((100 * a) / b).toFixed(a && (100 * a) / b < 10 ? 1 : 0)}%` : "–");
const per1000 = (a: number, b: number) => (b ? ((1000 * a) / b).toFixed(1) : "–");
/** Wilson's 95% range per 1,000. */
function wilson(a: number, n: number): string {
  if (!n) return "–";
  const z = 1.96;
  const p = a / n;
  const c = (p + (z * z) / (2 * n)) / (1 + (z * z) / n);
  const h = (z * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n))) / (1 + (z * z) / n);
  return `${(1000 * Math.max(0, c - h)).toFixed(1)} to ${(1000 * (c + h)).toFixed(1)}`;
}

function report(results: Results, players: number, days: number, draws: number[], root: string, short: number[] | null): void {
  const L: string[] = [];
  const main = results.get("main");
  if (!main) {
    console.log("(no main run: no report)");
    return;
  }
  const honestOf = (ps: Row[]) => ps.filter((p) => p.honest);
  const cheatOf = (ps: Row[]) => ps.filter((p) => !p.honest);
  const PREP = "Engine-checked opening preparation";
  const isPrep = (p: Row) => p.kindName.startsWith(PREP);
  const H = honestOf(main.ps);
  const C = cheatOf(main.ps);
  const Hn = H.filter((p) => !isPrep(p));
  const hn = Hn.filter((p) => p.poolTimes > 0);
  const Hprep = H.filter(isPrep);
  const draw = draws.length;
  const endGap = (ps: Row[]) => ps.map((p) => p.r.rating - p.endLevel);
  const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
  const lockedEv = (ps: Row[]) => ps.filter((p) => p.lockedBy === "evidence");
  const lockedAgain = (ps: Row[]) => ps.filter((p) => p.lockedBy === "again");
  /** Released at least once before any lock (or never locked): they got out. */
  const escaped = (ps: Row[]) => ps.filter((p) => p.released > 0 && (p.confirmedAt === null || p.lockedBy === "again"));
  const daysToLock = (ps: Row[]) => ps.filter((p) => p.confirmedDay !== null).map((p) => p.confirmedDay! - p.poolDays.at(-1)!);
  const label: Record<string, string> = {
    main: "Proposed: release after 10 clean pool games, a second pooling goes to a person, the lock at 2 times today's bars",
    lock1: "The same, the lock at today's bars",
    lock15: "The same, the lock at 1.5 times today's bars",
    lock25: "The same, the lock at 2.5 times today's bars",
    lock3: "The same, the lock at 3 times today's bars",
    theory: "As proposed, with prepared players' moves from memory left out (theory skipped)",
    min8: "Theory skipped, a solid game 8+ counted moves (the crowd's own bar) instead of 12",
    R7: "As proposed, released after 7 clean games",
    R8: "As proposed, released after 8 clean games",
    R9: "As proposed, released after 9 clean games",
    count: "Released after any 10 pool games; a second pooling the same as the first",
    cleanSame: "Released after 10 clean games; a second pooling the same as the first",
    live: "As proposed, pool games read at the rating in the pool (it falls as they lose)",
    heavy: "As proposed, 10% engine users",
    nopool: "No pool (a review changes nothing about who they meet)",
  };

  L.push("# The silent pool and the lock: a simulated launch population (HunChess AntiCheat)");
  L.push("");
  L.push(
    `Generated by \`packages/sim/scripts/fairplay-pool-sim.ts\` (run inside the 1 v 1 sim: \`POOL=1 npx tsx packages/sim/scripts/fairplay-duel-sim.ts\`; on GitHub's runners through batch.yml, a shard a run and seed). ${players.toLocaleString("en-US")} players, ${(100 * main.o.cheatShare).toFixed(0)}% of them engine users, play ranked 1 v 1 for ${days} days; ${draw} populations drawn (seeds ${draws.join(", ")}) and pooled, ${(players * draw).toLocaleString("en-US")} players and ${sum(main.ps.map((p) => p.n)).toLocaleString("en-US")} games in the proposed run. Every game is played and scored as \`reports/fairplay-duel.md\` describes, with today's bars (\`FAIRPLAY.duel\`). The design is the director's \`notes/briefs/anticheat-unify.md\`; the lock is Eric's (Dec 2).`,
  );
  L.push("");
  L.push("## In short");
  L.push("");

  // Honest players.
  const hnVs = hn.flatMap((p) => p.poolVs.map((v, i) => [v, p.poolScore[i]!] as const));
  const hnShare = (v: string) => pc(hnVs.filter(([x]) => x === v).length, hnVs.length);
  const hnScore = (v: string) => f0(100 * mean(hnVs.filter(([x]) => x === v).map(([, s]) => s)));
  const hnRel = hn.filter((p) => p.released > 0);
  const restored = hn.flatMap((p) => p.restoreDiffs ?? []);
  const npRun = results.get("nopool");
  const nopoolGap = npRun ? median(endGap(honestOf(npRun.ps).filter((p) => p.poolTimes > 0 && !isPrep(p)))) : NaN;
  L.push(
    `- **Honest players pooled** (all but those with engine-checked preparation): ${per1000(hn.length, Hn.length)} per 1,000 (${wilson(hn.length, Hn.length)}) in ${days} days, more of those who play more (below). In the pool they scored ${pc(sum(hn.flatMap((p) => p.poolScore)), hn.flatMap((p) => p.poolScore).length)} (wins plus half the draws), or ${f0(100 * mean(hnVs.filter(([x]) => x !== "clean").map(([, s]) => s)))}% leaving out engine users who had switched the engine off or were losing on purpose to get released. An engine user still cheating in the pool does beat them (they scored ${hnScore("cheat")}% in those games), but those games were only ${hnShare("cheat")} of their pool games, because those engine users are locked and removed within days. The rest were against other pooled honest players (${hnShare("honest")}, scoring ${hnScore("honest")}%), engine users playing their own moves to get out (${hnShare("clean")}, ${hnScore("clean")}%) and residents at their rating (${hnShare("resident")}, ${hnScore("resident")}%). ${pc(hnRel.length, hn.length)} were released, after a median ${f0(median(hnRel.flatMap((p) => p.releaseGames)))} pool games (${f1(median(hnRel.flatMap((p) => p.releasedAt.map((d, i) => d - p.poolDays[i]!))))} days); the rest were still pooled when the ${days} days ended. ${lockedEv(hn).length} of ${hn.length} reached the lock and ${lockedAgain(hn).length} went to a person on a second pooling. Each release put their rating back where it was when they were pooled (a median ${f0(median(restored.map(Math.abs)))} points; ${pc(restored.filter((x) => x > 0).length, restored.length)} of releases took away a gain, mostly won from players losing on purpose). At the end their ratings sat a median ${f0(-median(endGap(hn)))} points below their real level, against ${f0(-nopoolGap)} for the players the same bars flag when there's no pool and ${f0(-median(endGap(Hn.filter((p) => p.poolTimes === 0))))} for honest players never flagged, so being pooled left them no lower than being flagged would have.`,
  );

  // The lock.
  const nonGamers = C.filter((p) => p.poolMode !== null);
  const byMode = (m: string) => nonGamers.filter((p) => p.poolMode === m && p.poolTimes > 0);
  const modeLine = (m: string, name: string) => {
    const ps = byMode(m);
    const ev = lockedEv(ps);
    return `${name} ${pc(ev.length, ps.length)} (median ${f0(median(ev.map((p) => p.confirmedAt!)))} pool games, ${f1(median(daysToLock(ev)))} days)`;
  };
  const off = byMode("off");
  const offEsc = escaped(off);
  L.push(
    `- **The lock** (Eric, Dec 2): pool games keep being scored, and past a near-certainty bar the player stays pooled until a person removes them, clean games or not. Of the engine users pooled, the lock (at ${main.o.lockX} times today's bars) held: ${modeLine("harder", "those who cheat harder there")}, ${modeLine("same", "those who carry on the same")}, ${modeLine("off", "those who switch the engine off to escape")}. Switching off works at first: ${pc(offEsc.length, off.length)} of those got released before any lock, but cheating again outside put them straight back in, and a second pooling goes to a person (${pc(lockedAgain(offEsc).length, offEsc.length)} of them within the ${days} days; ${pc(offEsc.filter((p) => p.phase === "normal").length, off.length)} were free at the end). Engine users whom detection never pools (part-timers on 30% or 40% of moves, mostly) never reach the lock either.`,
  );
  const lockRuns = ["lock1", "lock15", "main", "lock25", "lock3"].filter((n) => results.has(n));
  const lockAt = (n: string) => {
    const r = results.get(n)!;
    const h = honestOf(r.ps);
    const cp = cheatOf(r.ps).filter((p) => p.poolTimes > 0 && p.poolMode !== "off" && !p.gamer);
    return { x: r.o.lockX, honest: lockedEv(h.filter((p) => !isPrep(p))).length, prep: lockedEv(h.filter(isPrep)).length, cheats: lockedEv(cp).length / Math.max(1, cp.length), games: median(lockedEv(cp).map((p) => p.confirmedAt!)) };
  };
  const sweep = lockRuns.map(lockAt).sort((a, b) => a.x - b.x);
  const zeroOrdinary = sweep.find((x) => x.honest === 0);
  const zeroAll = sweep.find((x) => x.honest === 0 && x.prep === 0);
  const th = results.get("theory");
  L.push(
    `- **Honest players at the lock**, and the share of pooled engine users still cheating there whom it locked: ${sweep.map((x) => `at ${x.x === 1 ? "today's bars" : `${x.x} times today's bars`} ${x.honest} of ${Hn.length.toLocaleString("en-US")} honest players, ${x.prep} of ${Hprep.length} prepared players, ${f0(100 * x.cheats)}% of engine users (median ${f0(x.games)} pool games)`).join("; ")}. ${zeroAll ? `**The bar that keeps honest players out is ${zeroAll.x} times today's bars:** the lowest here at which no honest player at all was locked, prepared players included${zeroOrdinary && zeroOrdinary.x < zeroAll.x ? ` (from ${zeroOrdinary.x === 1 ? "today's bars" : `${zeroOrdinary.x} times`}, only prepared players were)` : ""}.` : "No bar tried here kept every honest player out."}${th ? ` With prepared players' moves from memory left out (theory skipped, as the unify design plans), ${main.o.lockX} times locked ${lockedEv(honestOf(th.ps)).length} honest players, prepared ones included, and only ${per1000(honestOf(th.ps).filter((p) => isPrep(p) && p.poolTimes > 0).length, Hprep.length)} per 1,000 prepared players were pooled at all (against ${per1000(Hprep.filter((p) => p.poolTimes > 0).length, Hprep.length)}).` : ""}`,
  );

  // Gaming the release.
  const gm = (run: string) => {
    const r = results.get(run);
    if (!r) return null;
    const g = cheatOf(r.ps).filter((p) => p.gamer);
    const gr = g.filter((p) => p.released > 0);
    return { conf: pc(g.filter((p) => p.confirmedAt !== null).length, g.length), free: pc(g.filter((p) => p.phase === "normal" && p.released > 0).length, g.length), after: f1(mean(gr.map((p) => p.normalAfterRelease))), times: f1(mean(g.map((p) => p.poolTimes))) };
  };
  const gc = gm("count");
  const gs = gm("cleanSame");
  const gp = gm("main")!;
  const rc = results.get("count") && cheatOf(results.get("count")!.ps).filter((p) => p.gamer === "resign");
  L.push(
    `- **A cheater can game a release that counts games.** Released after any 10 pool games and pooled again as the first time, the release gamers (below) reached a person ${gc?.conf ?? "–"} of the time, were pooled ${gc?.times ?? "–"} times each and cheated in ${gc?.after ?? "–"} normal games after each release; resigning every pool game gets out in 10 quick games (${rc ? pc(rc.filter((p) => p.released > 0).length, rc.length) : "–"} released). Judging the release on clean moves alone still let them cycle (${gs?.conf ?? "–"} reached a person). **The simplest rule that stops it:** release only after ${main.o.R} pool games that each have ${D.fast.minCounted} or more counted moves and read clean together (below watch on the deep check), so losing or resigning never counts; and a second pooling within ${AGAIN_DAYS} days goes to a person, as the 50 v 50 pool already does. With it the gamers reached a person ${gp.conf} of the time, after ${gp.after} cheated normal games following their one release, and ${gp.free} were free at the end; the rest resign every pool game and stay pooled.`,
  );

  // Pool size.
  const dm = main.daily;
  const poolAt = (d: number) => f0(mean(dm.map((x) => x[Math.min(d, x.length - 1)]!.pool)));
  const pgm = sum(dm.flat().map((x) => x.poolGames));
  const rgm = sum(dm.flat().map((x) => x.residentGames));
  const hv = results.get("heavy");
  L.push(
    `- **Pool size:** with ${players.toLocaleString("en-US")} players and 3% engine users, about ${poolAt(6)} are pooled at any time (day 7; ${poolAt(days - 1)} on the last day, ${f0(mean(dm.map((x) => x.at(-1)!.locked)))} of them locked and waiting for a person), ${f0(mean(dm.map((x) => x.at(-1)!.poolHonest)))} of them honest, mostly prepared players${th ? ` (with theory skipped the pool is ${f0(mean(th.daily.map((x) => x.at(-1)!.pool)))} on the last day, ${f0(mean(th.daily.map((x) => x.at(-1)!.poolHonest)))} of them honest)` : ""}; engine users are locked and removed within days. ${pc(rgm, pgm)} of pool games were against a resident, when no pooled player was within ${POOL_GAP} points. With 10% engine users the pool starts at ${hv ? f0(mean(hv.daily.map((x) => x[2]!.pool))) : "–"} on day 3 and falls to ${hv ? f0(mean(hv.daily.map((x) => x.at(-1)!.pool))) : "–"}.`,
  );

  // The release number.
  const rr = (n: string) => {
    const r = results.get(n);
    if (!r) return "–";
    const h = honestOf(r.ps).filter((p) => p.poolTimes > 0);
    const rel = h.filter((p) => p.released > 0);
    return `${f0(median(rel.flatMap((p) => p.releaseGames)))} pool games (${f1(median(rel.flatMap((p) => p.releasedAt.map((d, i) => d - p.poolDays[i]!))))} days) to a release and ${h.filter((p) => p.lockedBy !== null).length} honest players sent to a person`;
  };
  const conf = (n: string) => {
    const r = results.get(n);
    if (!r) return NaN;
    const c = cheatOf(r.ps);
    return (100 * c.filter((p) => p.confirmedAt !== null).length) / c.length;
  };
  const relRuns = ["R7", "R8", "R9", "main"].filter((n) => results.has(n));
  const relDaysOf = (n: string) => {
    const h = results.get(n) ? honestOf(results.get(n)!.ps).filter((p) => p.released > 0) : [];
    return median(h.flatMap((p) => p.releasedAt.map((d, i) => d - p.poolDays[i]!)));
  };
  L.push(
    `- **The release number:** 7 gives ${rr("R7")}; 8 gives ${rr("R8")}; 9 gives ${rr("R9")}; 10 gives ${rr("main")}. Engine users reaching the lock or a person differ by a few points (${f0(Math.min(...relRuns.map(conf)))}% to ${f0(Math.max(...relRuns.map(conf)))}%). 10 sends the fewest honest players to a person (mostly prepared players pooled twice), for about ${f0(relDaysOf("main") - relDaysOf("R7"))} more day in the pool than 7, where their results don't count. The numbers favor 10.`,
  );
  const lv = results.get("live");
  if (lv) {
    const lh = honestOf(lv.ps).filter((p) => p.poolTimes > 0 && !isPrep(p));
    L.push(
      `- **Which rating pool games are read at made no real difference.** Read at the rating in the pool, which falls as they lose, instead of the rating they had when pooled, ${lockedEv(lh).length} honest players reached the lock (against ${lockedEv(hn).length}) and ${lh.filter((p) => p.phase === "pool").length} were still pooled at the end (against ${hn.filter((p) => p.phase === "pool").length}). The rating they had when pooled is the simpler one to keep, since it's the one a release restores.`,
    );
  }
  L.push("");

  // ---------------- Honest players ----------------
  L.push("## Honest players in the pool");
  L.push("");
  L.push("| Honest player | Players | Pooled per 1,000 (95% range) | Pooled twice | Score in the pool | Released (median pool games) | Locked | Sent to a person on a second pooling | Still pooled at the end |");
  L.push("| --- | --- | --- | --- | --- | --- | --- | --- | --- |");
  for (const k of [...new Set(H.map((p) => p.kindName))]) {
    const ks = H.filter((p) => p.kindName === k);
    const kp = ks.filter((p) => p.poolTimes > 0);
    const sc = kp.flatMap((p) => p.poolScore);
    L.push(
      `| ${k} | ${ks.length} | ${per1000(kp.length, ks.length)} (${wilson(kp.length, ks.length)}) | ${kp.filter((p) => p.poolTimes > 1).length} | ${sc.length ? pc(sum(sc), sc.length) : "–"} | ${kp.filter((p) => p.released > 0).length} (${f0(median(kp.flatMap((p) => p.releaseGames)))}) | ${lockedEv(kp).length} | ${lockedAgain(kp).length} | ${kp.filter((p) => p.phase === "pool").length} |`,
    );
  }
  L.push("");
  const steadyH = H.filter((p) => p.kindName.startsWith("Steady"));
  const band = (lo: number, hi: number) => {
    const b = steadyH.filter((p) => p.n >= lo && p.n < hi);
    return `${per1000(b.filter((p) => p.poolTimes > 0).length, b.length)} of those who played ${hi > 999 ? `${lo} or more` : `${lo} to ${hi - 1}`} games (${b.length})`;
  };
  L.push(`Steady players pooled per 1,000 by how much they played in the ${days} days: ${band(0, 20)}, ${band(20, 40)}, ${band(40, 70)}, ${band(70, 9999)}. Every window of 10 games read is another chance, so the busiest players carry most of it.`);
  L.push("");
  const lost = H.map((p) => p.lostToCheats);
  const ref = H.map((p) => p.refunded);
  L.push(
    `**Points back.** In each population of ${players.toLocaleString("en-US")}, honest players lost ${Math.round(sum(lost) / draw).toLocaleString("en-US")} rating points to engine users in normal games (${f1(mean(lost.filter((x) => x > 0)))} on average for the ${f0(H.filter((p) => p.lostToCheats > 0).length / draw)} who lost any); ${pc(sum(ref), sum(lost))} came back when a person removed the engine user within the run. The rest were lost to engine users not yet removed, part-timers mostly, whom detection rarely pools.`,
  );
  L.push("");

  // ---------------- Engine users ----------------
  L.push("## Engine users");
  L.push("");
  L.push("| Engine user | Players | Pooled | Locked | Pool games to the lock (median) | Sent to a person on a second pooling | Released before any lock | Free at the end | Normal games after a release (mean) | Pool score |");
  L.push("| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |");
  for (const k of [...new Set(C.map((p) => p.kindName))]) {
    const ks = C.filter((p) => p.kindName === k);
    const sc = ks.flatMap((p) => p.poolScore);
    const rel = ks.filter((p) => p.released > 0);
    L.push(
      `| ${k} | ${ks.length} | ${pc(ks.filter((p) => p.poolTimes > 0).length, ks.length)} | ${pc(lockedEv(ks).length, ks.length)} | ${f0(median(lockedEv(ks).map((p) => p.confirmedAt!)))} | ${pc(lockedAgain(ks).length, ks.length)} | ${pc(escaped(ks).length, ks.length)} | ${pc(ks.filter((p) => p.phase === "normal").length, ks.length)} | ${rel.length ? f1(mean(rel.map((p) => p.normalAfterRelease))) : "–"} | ${sc.length ? pc(sum(sc), sc.length) : "–"} |`,
    );
  }
  L.push("");
  L.push("By what they do once pooled (every engine user above but the release gamers, each given one of the three at random; the switch-off is the worst case, knowing the moment they're pooled):");
  L.push("");
  L.push("| In the pool | Pooled | Locked | Pool games to the lock (median) | Days pooled to the lock (median) | Released before any lock | Then sent to a person on a second pooling | Free at the end |");
  L.push("| --- | --- | --- | --- | --- | --- | --- | --- |");
  for (const [m, name] of [
    ["harder", "Cheats harder (the engine every move)"],
    ["same", "Carries on the same"],
    ["off", "Switches the engine off to escape"],
  ] as const) {
    const ps = byMode(m);
    const ev = lockedEv(ps);
    const esc = escaped(ps);
    L.push(`| ${name} | ${ps.length} | ${pc(ev.length, ps.length)} | ${f0(median(ev.map((p) => p.confirmedAt!)))} | ${f1(median(daysToLock(ev)))} | ${pc(esc.length, ps.length)} | ${pc(lockedAgain(esc).length, esc.length)} | ${pc(ps.filter((p) => p.phase === "normal").length, ps.length)} |`);
  }
  L.push("");
  L.push("## The lock's bar");
  L.push("");
  L.push("| Run | Honest players locked (prepared players aside) | Prepared players locked | Pooled engine users still cheating there who were locked | Pool games to the lock (median) | Switch-off engine users locked |");
  L.push("| --- | --- | --- | --- | --- | --- |");
  for (const n of [...lockRuns, "theory"].filter((x) => results.has(x))) {
    const r = results.get(n)!;
    const h = honestOf(r.ps);
    const cp = cheatOf(r.ps).filter((p) => p.poolTimes > 0);
    const still = cp.filter((p) => p.poolMode !== "off" && !p.gamer);
    const offs = cp.filter((p) => p.poolMode === "off");
    L.push(`| ${label[n]} | ${lockedEv(h.filter((p) => !isPrep(p))).length} of ${h.filter((p) => !isPrep(p)).length.toLocaleString("en-US")} | ${lockedEv(h.filter(isPrep)).length} of ${h.filter(isPrep).length} | ${pc(lockedEv(still).length, still.length)} | ${f0(median(lockedEv(still).map((p) => p.confirmedAt!)))} | ${pc(lockedEv(offs).length, offs.length)} |`);
  }
  L.push("");

  // ---------------- Rules compared ----------------
  L.push("## Release rules compared");
  L.push("");
  L.push("| Run | Honest pooled per 1,000 (prepared players included) | Honest pooled twice | Honest released (median pool games, days) | Honest sent to a person | Engine users locked or sent to a person | Release gamers locked or sent to a person | Release gamers free at the end | Release gamers' normal games after a release (mean) |");
  L.push("| --- | --- | --- | --- | --- | --- | --- | --- | --- |");
  for (const n of ["main", "theory", "min8", "R7", "R8", "R9", "count", "cleanSame", "live", "heavy", "nopool"]) {
    const r = results.get(n);
    if (!r) continue;
    const h = honestOf(r.ps);
    const c = cheatOf(r.ps);
    const g = c.filter((p) => p.gamer);
    const hpx = h.filter((p) => p.poolTimes > 0);
    const gr = g.filter((p) => p.released > 0);
    L.push(
      `| ${label[n]} | ${per1000(hpx.length, h.length)} | ${hpx.filter((p) => p.poolTimes > 1).length} | ${hpx.filter((p) => p.released > 0).length} (${f0(median(hpx.flatMap((p) => p.releaseGames)))}, ${f1(median(hpx.flatMap((p) => p.releasedAt.map((d, i) => d - p.poolDays[i]!))))}) | ${hpx.filter((p) => p.lockedBy !== null).length} | ${pc(c.filter((p) => p.confirmedAt !== null).length, c.length)} | ${pc(g.filter((p) => p.confirmedAt !== null).length, g.length)} | ${pc(g.filter((p) => p.phase === "normal" && p.released > 0).length, g.length)} | ${gr.length ? f1(mean(gr.map((p) => p.normalAfterRelease))) : "–"} |`,
    );
  }
  L.push("");

  // ---------------- Pool size ----------------
  L.push("## Pool size and residents");
  L.push("");
  L.push("| Run | Day 3 | Day 7 | Day 14 | Last day | Of them honest (last day) | Of them locked (last day) | Pool games against a resident |");
  L.push("| --- | --- | --- | --- | --- | --- | --- | --- |");
  for (const [name, { daily }] of results) {
    if (name === "nopool") continue;
    const at = (d: number) => mean(daily.map((x) => x[Math.min(d, x.length - 1)]!.pool));
    const last = daily[0]!.length - 1;
    const pg = sum(daily.flat().map((x) => x.poolGames));
    const rg = sum(daily.flat().map((x) => x.residentGames));
    L.push(`| ${label[name] ?? name} | ${f0(at(2))} | ${f0(at(6))} | ${f0(at(13))} | ${f0(at(last))} | ${f0(mean(daily.map((x) => x[last]!.poolHonest)))} | ${f0(mean(daily.map((x) => x[last]!.locked ?? 0)))} | ${pc(rg, pg)} |`);
  }
  L.push("");
  L.push("## How it's simulated");
  L.push("");
  L.push(
    `- **The population** (each draw): honest players are held-out people (Stockfish's limited strength), the model the 1 v 1 bars are set on: steady settled players (55%, around 1550), steady new accounts (15%), improvers gaining 300 points over 60 games (10%), returning players 400 stronger than their rating (6%), players with engine-checked opening preparation at 1900 to 2300 (3%), players past Maia's range at 2400 to 2700 (2%) and steep improvers gaining 500 points over 50 games (3%, added for the #1157 review: the 1 v 1 sim's costliest honest kind). Engine users copy the bank's strong engine as the 1 v 1 sim's do: on every move, on 30% or 40% of moves, at critical moments, in 1 game of 3, or past Maia's range. Once pooled, each of those cheats harder, carries on the same or switches the engine off (a third each). Four more kinds game the release (below).`,
  );
  L.push(
    `- **Play:** each player plays about 2 games a day on average (from 0.3 to 10, log-normal). Every two hours the players online are paired by rating (within ${NORMAL_GAP}); a pooled player meets another pooled player within ${POOL_GAP} of their rating, or else a resident at their rating that plays as strong as that rating. Results come from Elo's expected score between the two players' strengths that game (an engine user on every move plays at ${ENGINE}); ratings move by Glicko-1 as ranked's do.`,
  );
  L.push(
    `- **Detection** is today's: \`duelLevel\` over the newest 10 games after every game, the deep check reading every game once a player is at watch. A review verdict pools them. In the pool every game is deep-checked and read at the rating they had when pooled. **The lock** is a review verdict over their newest 10 pool games at ${main.o.lockX} times today's bars (the fast path, the games and past Maia's range alike); a locked player stays pooled until a person decides ${main.o.reviewDays} days later, and the sim assumes the person removes an engine user and clears an honest player. **Released** (proposed): once the newest ${main.o.R} solid pool games (each with ${BEFORE.release.minCounted} or more counted moves; shorter ones passed over) read below watch together. A second pooling within ${AGAIN_DAYS} days goes to a person, as a lock does. A release restores their rating and starts their normal reading afresh, from the top of their rating then.`,
  );
  L.push(
    `- **Game length:** ${short ? `each game's counted moves are drawn from real Lichess games through the game's own judge (\`reports/duel-short-games.md\`: ${(100 * short.slice(0, BEFORE.release.minCounted).reduce((a, b) => a + b, 0)).toFixed(0)}% of sides have fewer than ${BEFORE.release.minCounted}), the bank's longer game cut there` : "the bank's games whole (12 to 36 counted moves): no short games"}. The release reads the newest ${main.o.R} solid pool games (${BEFORE.release.minCounted}+ counted moves each), passing short ones over.`,
  );
  L.push(
    `- **The release gamers** know the moment they're pooled (the worst case: nobody tells them, though they might guess from their opponents) and copy the engine on every move otherwise: one plays its own moves while pooled, one resigns each pool game five moves after the book, one plays as a person 600 points weaker to lose. A fourth doesn't know and cycles: three games with the engine, then ten without.`,
  );
  L.push("");
  L.push("## What this can't tell");
  L.push("");
  L.push("- The people are Stockfish's limited strength and the engine users copy one strong engine, as in the 1 v 1 report. Real people and real cheaters differ.");
  L.push("- The release gamers are a third of the engine users here, far more than there will be, so that each kind has enough players to measure. They make the pool friendlier for honest players than it will be, since an honest player beats someone losing on purpose.");
  L.push("- A person's decision is assumed right, and to come two days after the lock.");
  L.push("- Residents play exactly at the pooled player's rating, and nobody waits in the pool's queue: with no pooled opponent near their rating, a pooled player meets a resident at once.");
  L.push("- Results follow Elo's expected score with an assumed engine strength. Clocks and tilt aren't modeled.");
  L.push("");
  const text = L.join("\n");
  const out = process.env.POOL_OUT ?? `${root}reports/anticheat-pool.md`;
  if (out !== "-") writeFileSync(out, text);
  console.log(text);
}
