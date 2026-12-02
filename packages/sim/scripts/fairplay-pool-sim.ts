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
 *   - **confirmed**: their pool games past a higher bar (today's bars times `CONFIRM_X`) send them to a person. The sim assumes the person
 *     bans an engine user and clears an honest player (who returns with their rating restored).
 *   - **released**: after R pool games judged clean (the release rule below), back to the normal pool with their rating restored to what
 *     it was when they were pooled (the pool's changes undone). Normal games lost to a later-confirmed engine user are refunded.
 *
 * It runs inside the 1 v 1 sim (POOL=1 there: the bank, Maia's grid and the deep check's data are loaded once), which passes its pieces in.
 *
 *   POOL=1 npx tsx packages/sim/scripts/fairplay-duel-sim.ts
 *
 * POOL_PLAYERS (default 3000), POOL_DAYS (21), POOL_DRAWS (seeds, comma-separated), POOL_RUNS (which runs: see RUNS), POOL_OUT (the
 * report's path; POOL_OUT=- prints only).
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { FAIRPLAY, RANKED_1V1, duelAnchor, duelLevel, duelSkip, glickoUpdate, mulberry32, type DuelGameInput, type DuelMove, type DuelSettings } from "@chessroyale/core";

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

const D = FAIRPLAY.duel;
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
  window: Rec[]; // the newest normal games read (since the start, or their last release)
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
  poolVs: ("cheat" | "honest" | "resident")[];
  releasedAt: number[]; // days
  released: number; // times released
  releaseGames: number[]; // pool games before each release
  confirmedAt: number | null; // pool games before confirmation
  confirmedDay: number | null;
  cleared: boolean; // an honest player confirmed and cleared by a person
  pooledDay: number | null;
  normalAfterRelease: number; // games the engine user played out of the pool after a release before their next pooling (cheated games)
  normalLog: { opp: number; delta: number }[]; // their normal games' rating changes (for points-back)
  refunded: number;
  lostToCheats: number;
  maxRestoreGap: number;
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
  confirmX: number;
  cheatShare: number;
  /** No pool at all (a review changes nothing about who they play): the counterfactual for ratings. */
  noPool?: boolean;
}

export function runPool(lib: PoolLib): void {
  const PLAYERS = Number(process.env.POOL_PLAYERS ?? 3000);
  const DAYS = Number(process.env.POOL_DAYS ?? 21);
  const DRAWS = (process.env.POOL_DRAWS ?? "2101,2102,2103").split(",").map(Number);
  const { rng, gauss } = lib;
  const clip = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, x));
  const lerp = (base: number, share: number) => base + share * (ENGINE - base);
  const eloP = (a: number, b: number) => 1 / (1 + 10 ** ((b - a) / 400));
  const normalLevel = (mean: number, sd: number, lo: number, hi: number) => () => clip(mean + sd * gauss(), lo, hi);
  const flat = (b: number) => () => b;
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
          cleared: false,
          pooledDay: null,
          normalAfterRelease: 0,
          normalLog: [],
          refunded: 0,
          lostToCheats: 0,
          maxRestoreGap: 0,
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
    const prepUntil = k.prep ? FAIRPLAY.signals.bookPlies + 2 * k.prep : 0;
    const moves: PoolPlayed["moves"] = [];
    game.forEach((pos, i) => {
      if (pos.ply % 2 !== color) return;
      const mine = k.pick === "skill" ? lib.skillMove(pos, playLevel) : lib.maiaPick(pos, playLevel);
      const prepared = i < first.length && pos.ply < prepUntil ? pos.cheat[0]! : null;
      const engine = prepared ?? (k.cheat ? k.cheat(pos, mine, ctx) : null);
      moves.push({ pos, move: engine ?? mine });
    });
    const strength = k.plays ? k.plays(ctx, ownLevel) : ownLevel;
    return { played: { moves, input: { id: `g${p.n}`, at, score: null, rating, opp: null, rd, level, above, anchor: then?.r ?? null } }, strength, resigned };
  }

  // ---------------- A run ----------------

  interface Daily {
    pool: number;
    poolCheat: number;
    poolHonest: number;
    poolGames: number;
    residentGames: number;
  }

  function run(o: RunOpts, seed: number) {
    lib.setSeed(seed);
    const ps = population(o.cheatShare);
    const byId = ps;
    const dConfirm = lib.withSet(
      `fast.one=${D.fast.one * o.confirmX},fast.two=${D.fast.two * o.confirmX},levels.review=${D.levels.review * o.confirmX},above.review.start=${D.above.review.start * o.confirmX},above.deep.start=${D.above.deep.start * o.confirmX}`,
    );
    const daily: Daily[] = [];
    const deepOf = (rec: Rec) => (rec.deep ??= lib.deepOf(rec.played));
    const asInput = (rec: Rec, deep: boolean): DuelGameInput => (deep ? { ...rec.input, deep: deepOf(rec) } : rec.input);

    const enterPool = (p: Player, day: number) => {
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
    const confirm = (p: Player, day: number) => {
      p.confirmedAt = p.poolPlayed;
      p.confirmedDay = day;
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
      p.r = { ...p.snapshot! };
      p.floor = p.snapshot!.rating + D.human.anchor.rdTimes * p.snapshot!.rd;
      p.phase = "normal";
      p.window = [];
      p.watchFrom = false;
      p.snapshot = null;
    };

    for (let day = 0; day < DAYS; day++) {
      const today: Daily = { pool: 0, poolCheat: 0, poolHonest: 0, poolGames: 0, residentGames: 0 };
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
            const old = me.r.rating;
            me.r = glickoUpdate(me.r, before.get(me)!, s);
            me.n++;
            if (pooled) {
              me.poolPlayed++;
              me.poolScore.push(s);
              me.poolVs.push(opp ? (opp.kind.honest ? "honest" : "cheat") : "resident");
              me.poolGames.push(rec);
              if (me.poolGames.length > D.windowGames) me.poolGames.shift();
            } else {
              const delta = me.r.rating - old;
              if (opp) me.normalLog.push({ opp: opp.id, delta });
              if (opp && !opp.kind.honest && delta < 0) me.lostToCheats -= delta;
              if (!me.kind.honest && me.released > 0 && me.phase === "normal") me.normalAfterRelease++;
              me.window.push(rec);
              if (me.window.length > D.windowGames) me.window.shift();
            }
          }
        }
        // The verdicts after this round's games.
        for (const p of new Set(pairs.flatMap(([a, b]) => (b ? [a, b] : [a])))) {
          const now = at + 1;
          if (p.phase === "normal") {
            const v = duelLevel(
              p.window.map((r) => asInput(r, r.read)),
              p.r.rating,
              now,
              D,
            );
            if (v.level === "review") {
              const again = p.releasedAt.length > 0 && day - p.releasedAt.at(-1)! <= AGAIN_DAYS;
              enterPool(p, day);
              if (!o.noPool && again && o.repeat === "again") confirm(p, day);
            } else if (v.level === "watch") p.watchFrom = true;
          } else if (p.phase === "pool") {
            const games = p.poolGames.map((r) => asInput(r, true));
            const rating = o.read === "frozen" ? p.snapshot!.rating : p.r.rating;
            const vc = duelLevel(games, rating, now, dConfirm);
            if (vc.level === "review") {
              confirm(p, day);
              continue;
            }
            if (p.poolPlayed >= o.R) {
              if (o.release === "count") release(p, day);
              else {
                const counted = p.poolGames.filter((r) => r.input.moves.filter((m) => duelSkip(m) === null).length >= D.fast.minCounted).length;
                const clean = counted >= Math.min(o.R, D.windowGames) && duelLevel(games, rating, now, D).level === "none";
                if (clean) release(p, day);
              }
            }
          }
        }
      }
      const inPool = ps.filter((p) => p.phase === "pool");
      today.pool = inPool.length;
      today.poolCheat = inPool.filter((p) => !p.kind.honest).length;
      today.poolHonest = inPool.length - today.poolCheat;
      daily.push(today);
    }
    return { ps, daily, byId };
  }

  // ---------------- The runs ----------------

  const base: RunOpts = { name: "", release: "clean", R: 10, repeat: "again", read: "frozen", confirmX: 1.5, cheatShare: 0.03 };
  const RUNS: RunOpts[] = [
    { ...base, name: "main" },
    { ...base, name: "R7", R: 7 },
    { ...base, name: "R8", R: 8 },
    { ...base, name: "R9", R: 9 },
    { ...base, name: "count", release: "count", repeat: "same" },
    { ...base, name: "cleanSame", repeat: "same" },
    { ...base, name: "live", read: "live" },
    { ...base, name: "confirm2", confirmX: 2 },
    { ...base, name: "confirm1", confirmX: 1 },
    { ...base, name: "heavy", cheatShare: 0.1 },
    { ...base, name: "nopool", noPool: true },
  ];
  const only = process.env.POOL_RUNS ? new Set(process.env.POOL_RUNS.split(",")) : null;
  const dir = process.env.POOL_DIR ?? `${lib.root}packages/sim/.pool-runs/`;
  mkdirSync(dir, { recursive: true });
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
    writeFileSync(`${dir}${o.name}.json`, JSON.stringify({ o, ps: all, daily: days }));
    const h = all.filter((p) => p.honest);
    const ch = all.filter((p) => !p.honest);
    console.log(`${o.name}: ${Math.round((Date.now() - t0) / 1000)} s; honest pooled ${h.filter((p) => p.poolTimes > 0).length}/${h.length}; engine users confirmed ${ch.filter((p) => p.confirmedAt !== null).length}/${ch.length}`);
  }
  if (only && !process.env.POOL_REPORT) return;
  const results: Results = new Map();
  for (const o of RUNS) {
    const f = `${dir}${o.name}.json`;
    if (existsSync(f)) results.set(o.name, JSON.parse(readFileSync(f, "utf8")) as Results extends Map<string, infer V> ? V : never);
  }
  report(results, PLAYERS, DAYS, DRAWS, lib.root);
}

/** A player as the report reads them (no games kept). */
type Row = Omit<Player, "kind" | "pre" | "window" | "poolGames" | "normalLog" | "snapshot" | "anchorThen"> & { kindName: string; honest: boolean; gamer: string | null; endLevel: number };
const rowOf = (p: Player): Row => {
  const { kind, pre: _pre, window: _w, poolGames: _g, normalLog: _l, snapshot: _s, anchorThen: _a, ...rest } = p;
  return { ...rest, kindName: kind.name, honest: kind.honest, gamer: kind.gamer ?? null, endLevel: kind.level(p.base, p.n) };
};

// ---------------- Summaries and the report ----------------

type Results = Map<string, { o: RunOpts; ps: Row[]; daily: { pool: number; poolCheat: number; poolHonest: number; poolGames: number; residentGames: number }[][] }>;

const median = (xs: number[]) => (xs.length ? [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)]! : NaN);
const quant = (xs: number[], f: number) => (xs.length ? [...xs].sort((a, b) => a - b)[Math.min(xs.length - 1, Math.floor(f * xs.length))]! : NaN);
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

function report(results: Results, players: number, days: number, draws: number[], root: string): void {
  const L: string[] = [];
  const main = results.get("main");
  if (!main) {
    console.log("(no main run: no report)");
    return;
  }
  const honestOf = (ps: Row[]) => ps.filter((p) => p.honest);
  const cheatOf = (ps: Row[]) => ps.filter((p) => !p.honest);
  const H = honestOf(main.ps);
  const C = cheatOf(main.ps);
  const hp = H.filter((p) => p.poolTimes > 0);
    const games = (ps: Row[]) => ps.reduce((t, p) => t + p.n, 0);
  const draw = draws.length;

  // Honest pooled: results there, release time.
  const hpScores = hp.flatMap((p) => p.poolScore);
  const hpVs = hp.flatMap((p) => p.poolVs.map((v, i) => [v, p.poolScore[i]!] as const));
  const vsShare = (v: string) => hpVs.filter(([x]) => x === v).length;
  const vsScore = (v: string) => mean(hpVs.filter(([x]) => x === v).map(([, s]) => s));
  const relG = hp.flatMap((p) => p.releaseGames);
  const stuck = hp.filter((p) => p.phase === "pool");
  const cleared = hp.filter((p) => p.cleared);
  const relDays = hp.flatMap((p) => p.releasedAt.map((d, i) => d - p.poolDays[i]!));
  // Rating: the pooled honest players' ratings against their own level at the end, beside the never-pooled and the no-pool run.
  const endGap = (ps: Row[]) => ps.map((p) => p.r.rating - p.endLevel);
  const nopool = results.get("nopool");
  const hpNo = nopool ? honestOf(nopool.ps).filter((p) => p.poolTimes > 0) : [];

  L.push("# The silent pool: simulated launch population (HunChess AntiCheat)");
  L.push("");
  L.push(
    `Generated by \`packages/sim/scripts/fairplay-pool-sim.ts\` (run inside the 1 v 1 sim: \`POOL=1 npx tsx packages/sim/scripts/fairplay-duel-sim.ts\`). ${players.toLocaleString("en-US")} players, ${(100 * main.o.cheatShare).toFixed(0)}% of them engine users, play ranked 1 v 1 for ${days} days, ${draw} draws pooled (${(players * draw).toLocaleString("en-US")} players, ${games(main.ps).toLocaleString("en-US")} games in the main run). Every game is played and scored as \`reports/fairplay-duel.md\` describes, with today's bars (\`FAIRPLAY.duel\`). The design is the director's \`notes/briefs/anticheat-unify.md\`.`,
  );
  L.push("");
  L.push("## In short");
  L.push("");
  const hpN = hp.length;
  L.push(
    `- **Honest players pooled:** ${per1000(hpN, H.length)} per 1,000 (${wilson(hpN, H.length)}) over ${days} days, ${hpN} of ${H.length.toLocaleString("en-US")}. In the pool they score ${pc(hpScores.reduce((a, b) => a + b, 0), hpScores.length)} (wins plus half the draws): ${f1(vsScore("cheat") * 100)}% against pooled engine users, ${f1(vsScore("resident") * 100)}% against residents. ${pc(hp.filter((p) => p.released > 0).length, hpN)} were released after a median ${f0(median(relG))} pool games (${f0(median(relDays))} days); ${pc(cleared.length, hpN)} reached a person (a confirmed case, cleared here); ${pc(stuck.length, hpN)} were still pooled when the run ended. Every release put their rating back exactly where it was when they were pooled.`,
  );
  const cp = C.filter((p) => p.poolTimes > 0);
  const cc = C.filter((p) => p.confirmedAt !== null);
  L.push(
    `- **Engine users:** ${pc(cp.length, C.length)} pooled and ${pc(cc.length, C.length)} confirmed within ${days} days, after a median ${f0(median(cc.map((p) => p.confirmedAt!)))} pool games once pooled. Released and never caught again: ${pc(C.filter((p) => p.released > 0 && p.confirmedAt === null).length, C.length)}.`,
  );
  L.push("");

  // ---------------- Honest players ----------------
  L.push("## Honest players in the pool");
  L.push("");
  L.push("| Honest player | Players | Pooled per 1,000 (95% range) | Pooled twice | Score in the pool | Released (median pool games) | Reached a person | Still pooled at the end |");
  L.push("| --- | --- | --- | --- | --- | --- | --- | --- |");
  const kindsH = [...new Set(H.map((p) => p.kindName))];
  for (const k of kindsH) {
    const ks = H.filter((p) => p.kindName === k);
    const kp = ks.filter((p) => p.poolTimes > 0);
    const sc = kp.flatMap((p) => p.poolScore);
    L.push(
      `| ${k} | ${ks.length} | ${per1000(kp.length, ks.length)} (${wilson(kp.length, ks.length)}) | ${kp.filter((p) => p.poolTimes > 1).length} | ${sc.length ? pc(sc.reduce((a, b) => a + b, 0), sc.length) : "–"} | ${kp.filter((p) => p.released > 0).length} (${f0(median(kp.flatMap((p) => p.releaseGames)))}) | ${kp.filter((p) => p.cleared).length} | ${kp.filter((p) => p.phase === "pool").length} |`,
    );
  }
  L.push("");
  L.push(
    `Who they met in the pool: pooled engine users in ${pc(vsShare("cheat"), hpVs.length)} of their pool games (score ${f1(100 * vsScore("cheat"))}%), other pooled honest players in ${pc(vsShare("honest"), hpVs.length)} (${f1(100 * vsScore("honest"))}%), residents at their rating in ${pc(vsShare("resident"), hpVs.length)} (${f1(100 * vsScore("resident"))}%).`,
  );
  L.push("");
  const gapH = endGap(hp);
  const gapNever = endGap(H.filter((p) => p.poolTimes === 0));
  const gapNo = endGap(hpNo);
  L.push(
    `**Their rating.** On release the rating goes back to what it was when they were pooled, so the pool's wins and losses leave no mark (the largest swing undone was ${f0(Math.max(0, ...hp.map((p) => p.maxRestoreGap)))} points, the median ${f0(median(hp.filter((p) => p.released > 0 || p.cleared).map((p) => p.maxRestoreGap)))}). At the end, their rating minus their real level: pooled honest players median ${f0(median(gapH))} (middle half ${f0(quant(gapH, 0.25))} to ${f0(quant(gapH, 0.75))}), honest players never pooled ${f0(median(gapNever))} (${f0(quant(gapNever, 0.25))} to ${f0(quant(gapNever, 0.75))})${hpNo.length ? `, and the players the same bars flag with no pool at all ${f0(median(gapNo))} (${f0(quant(gapNo, 0.25))} to ${f0(quant(gapNo, 0.75))})` : ""}. The pooled are mostly improvers and returning players, whose rating trails them anyway; the pool games they played don't count toward catching up.`,
  );
  const lost = H.map((p) => p.lostToCheats);
  const ref = H.map((p) => p.refunded);
  L.push("");
  L.push(
    `**Points back.** Honest players lost ${f0(lost.reduce((a, b) => a + b, 0) / draw)} rating points a draw to engine users in normal games (${f1(mean(lost.filter((x) => x > 0)))} each for the ${H.filter((p) => p.lostToCheats > 0).length / draw} a draw who lost any); ${pc(ref.reduce((a, b) => a + b, 0), lost.reduce((a, b) => a + b, 0))} of those points came back when the engine user was confirmed within the run. The rest were lost to engine users not yet confirmed (part-timers mostly, who are rarely pooled at all).`,
  );
  L.push("");

  // ---------------- Engine users ----------------
  L.push("## Engine users in the pool");
  L.push("");
  L.push("| Engine user | Players | Pooled | Confirmed | Pool games to confirm (median) | Days pooled to confirmed (median) | Released | Released and never confirmed | Normal games with the engine after a release (mean) | Pool score |");
  L.push("| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |");
  for (const k of [...new Set(C.map((p) => p.kindName))]) {
    const ks = C.filter((p) => p.kindName === k);
    const kc = ks.filter((p) => p.confirmedAt !== null);
    const sc = ks.flatMap((p) => p.poolScore);
    const rel = ks.filter((p) => p.released > 0);
    L.push(
      `| ${k} | ${ks.length} | ${pc(ks.filter((p) => p.poolTimes > 0).length, ks.length)} | ${pc(kc.length, ks.length)} | ${f0(median(kc.map((p) => p.confirmedAt!)))} | ${f0(median(kc.map((p) => p.confirmedDay! - p.poolDays[0]!)))} | ${pc(rel.length, ks.length)} | ${pc(rel.filter((p) => p.confirmedAt === null).length, ks.length)} | ${rel.length ? f1(mean(rel.map((p) => p.normalAfterRelease))) : "–"} | ${sc.length ? pc(sc.reduce((a, b) => a + b, 0), sc.length) : "–"} |`,
    );
  }
  L.push("");

  // ---------------- Rules compared ----------------
  L.push("## Release rules compared");
  L.push("");
  L.push("| Run | Honest pooled per 1,000 | Honest pooled twice | Honest released (median pool games) | Honest reaching a person | Engine users confirmed | Gamers confirmed | Gamers released and free at the end | Gamers' normal games with the engine after a release (mean) |");
  L.push("| --- | --- | --- | --- | --- | --- | --- | --- | --- |");
  const label: Record<string, string> = {
    main: "Release after 10 clean pool games; a second pooling goes to a person (proposed)",
    R7: "The same, 7 clean games",
    R8: "The same, 8 clean games",
    R9: "The same, 9 clean games",
    count: "Release after any 10 pool games; pooled again as the first time",
    cleanSame: "Release after 10 clean games; pooled again as the first time",
    live: "As proposed, pool games read at the rating in the pool (it falls as they lose)",
    confirm2: "As proposed, confirmation at twice today's bars",
    confirm1: "As proposed, confirmation at today's bars",
    heavy: "As proposed, 10% engine users",
    nopool: "No pool (a review changes nothing about who they meet)",
  };
  for (const [name, { ps }] of results) {
    const h = honestOf(ps);
    const c = cheatOf(ps);
    const g = c.filter((p) => p.gamer);
    const hpx = h.filter((p) => p.poolTimes > 0);
    const gr = g.filter((p) => p.released > 0);
    L.push(
      `| ${label[name] ?? name} | ${per1000(hpx.length, h.length)} | ${hpx.filter((p) => p.poolTimes > 1).length} | ${hpx.filter((p) => p.released > 0).length} (${f0(median(hpx.flatMap((p) => p.releaseGames)))}) | ${hpx.filter((p) => p.cleared).length} | ${pc(c.filter((p) => p.confirmedAt !== null).length, c.length)} | ${pc(g.filter((p) => p.confirmedAt !== null).length, g.length)} | ${pc(g.filter((p) => p.phase === "normal" && p.released > 0).length, g.length)} | ${gr.length ? f1(mean(gr.map((p) => p.normalAfterRelease))) : "–"} |`,
    );
  }
  L.push("");

  // ---------------- Pool size ----------------
  L.push("## Pool size and residents");
  L.push("");
  L.push("| Run | Day 3 | Day 7 | Day 14 | Last day | Of them honest (last day) | Pool games against a resident |");
  L.push("| --- | --- | --- | --- | --- | --- | --- |");
  for (const [name, { daily }] of results) {
    if (name === "nopool") continue;
    const at = (d: number) => mean(daily.map((x) => x[Math.min(d, x.length - 1)]!.pool));
    const last = daily[0]!.length - 1;
    const pg = daily.flat().reduce((t, x) => t + x.poolGames, 0);
    const rg = daily.flat().reduce((t, x) => t + x.residentGames, 0);
    L.push(`| ${label[name] ?? name} | ${f0(at(2))} | ${f0(at(6))} | ${f0(at(13))} | ${f0(at(last))} | ${f0(mean(daily.map((x) => x[last]!.poolHonest)))} | ${pc(rg, pg)} |`);
  }
  L.push("");
  L.push("## How it's simulated");
  L.push("");
  L.push(
    `- **The population** (per draw): honest players are held-out people (Stockfish's limited strength), the model the 1 v 1 bars are set on: steady settled players (55%, around 1550), steady new accounts (15%), improvers gaining 300 points over 60 games (10%), returning players 400 stronger than their rating (6%), players with engine-checked opening preparation at 1900 to 2300 (3%) and players past Maia's range at 2400 to 2700 (2%). Engine users copy the bank's strong engine as the 1 v 1 sim's do, on every move, on 30% or 40% of moves, at critical moments, in 1 game of 3, or past Maia's range, and four kinds try to game the release (below).`,
  );
  L.push(
    `- **Play:** each player plays about 2 games a day on average (from 0.3 to 10, log-normal). Every two hours the players online are paired by rating (within ${NORMAL_GAP}); a pooled player meets another pooled player within ${POOL_GAP} of their rating, or else a resident at their rating that plays as strong as that rating. Results come from Elo's expected score between the two players' strengths that game (an engine user on every move plays at ${ENGINE}); ratings move by Glicko-1 as ranked's do.`,
  );
  L.push(
    `- **Detection** is today's: \`duelLevel\` over the newest 10 games after every game, the deep check reading every game once a player is at watch. A review verdict pools them. In the pool every game is deep-checked, and the games are read at the rating they had when pooled. **Confirmed** is a review verdict over their pool games at ${main.o.confirmX} times today's bars (fast path, games and past Maia's range); the sim assumes the person bans an engine user and clears an honest player at once. **Released** (proposed) after ${main.o.R} pool games, each with ${D.fast.minCounted} or more counted moves, whose verdict over the newest 10 is below watch; a second pooling within ${AGAIN_DAYS} days goes to a person instead (the 50 v 50 pool already never auto-releases a second pooling). A release restores their rating and starts their normal reading afresh, from the top of their rating then.`,
  );
  L.push(
    `- **The release gamers** know the moment they're pooled (the worst case: nobody tells them, but they might guess from their opponents) and copy the engine every move otherwise: one plays its own moves while pooled, one resigns each pool game five moves after the book, one plays as a person 600 points weaker to lose. A fourth doesn't know and cycles: three games with the engine, then ten without.`,
  );
  L.push("");
  L.push("## What this can't tell");
  L.push("");
  L.push("- The people are Stockfish's limited strength and the engine users copy one strong engine, as in the 1 v 1 report: real people and real cheaters differ.");
  L.push("- A person's review is assumed instant and right. In production it takes a day or more, and the player stays pooled meanwhile.");
  L.push("- Residents play exactly at the pooled player's rating. The pool's matchmaking waits nobody out: a pooled player with no pooled opponent near their rating meets a resident at once.");
  L.push("- Results follow Elo's expected score with an assumed engine strength; clocks and tilt aren't modeled.");
  L.push("");
  const text = L.join("\n");
  const out = process.env.POOL_OUT ?? `${root}reports/anticheat-pool.md`;
  if (out !== "-") writeFileSync(out, text);
  console.log(text);
}
