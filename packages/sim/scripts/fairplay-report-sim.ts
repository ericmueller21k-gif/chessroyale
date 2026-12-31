/**
 * Whose games the deep check should read first when it can't read them all (Dec 31): a population plays ranked 1 v 1 for two weeks, every
 * game scored as the 1 v 1 sim does (fairplay-duel-sim.ts), and the same games are read again under each order: the newest waiting first
 * (what a watch and the verdict ask for), reported players' first, the players the check itself finds most suspicious first, at random.
 * A second table is one honest player reported by a group: the same games with every one of them read, against none read.
 *
 * It runs inside the 1 v 1 sim, which passes its pieces in:
 *   REPORTS=1 npx tsx packages/sim/scripts/fairplay-duel-sim.ts
 * REPORT_PLAYERS (honest, 600), REPORT_CHEATS (engine users, 200: weighted down to `REPORT_SHARE`, 0.02 of the players), REPORT_DAYS (14),
 * REPORT_SEED (3101), REPORT_READS (sides read a day for each 1,000 players, 150,570: one processor reads about 570), REPORT_OUT (a JSON of the counts, for merging).
 *
 * Reports are an assumption: `RATE` below, a loser's chance to report by the kind of opponent and by the loser's own rating.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { FAIRPLAY, RANKED_1V1, glickoUpdate } from "@chessroyale/core";
import { duelAnchor, duelLevel, duelMoveEvidence, duelExpected, duelGameAbove, duelSkip, type DuelGameInput, type DuelMove } from "@chessroyale/anticheat";
import type { PoolLib, PoolPlayed, PoolPos } from "./fairplay-pool-sim.ts";

const D = FAIRPLAY.duel;
type Settings = typeof FAIRPLAY.duel;
const DAY = 86_400_000;
const ENGINE = 2900;

interface Kind {
  name: string;
  honest: boolean;
  share: number;
  base: () => number;
  level: (b: number, n: number) => number;
  start: "settled" | "new";
  pick: "skill" | "maia";
  prep?: boolean;
  cheat?: (p: PoolPos, own: string, level: number, on: boolean) => string | null;
  gameShare?: number;
  plays?: (own: number, on: boolean) => number;
}
interface Game {
  day: number;
  input: DuelGameInput;
  played: PoolPlayed;
  deep?: DuelMove[];
  /** The other player's rating, whether this side won, and whether the other player reported it. */
  oppRating: number;
  won: boolean;
  reported: boolean;
  rating: number;
  after: number;
  on: boolean;
}
interface Player {
  kind: Kind;
  base: number;
  rate: number;
  me: { rating: number; rd: number };
  pre: { r: number; rd: number }[];
  settledAt: number | null;
  games: Game[];
}

/** A loser's chance to report the winner: an engine user's victim, an honest player's by the loser's own rating (assumed: weaker players accuse more). */
const RATE = { engine: 0.08, honest: (r: number) => (r < 1200 ? 0.03 : r < 1500 ? 0.015 : r < 1800 ? 0.008 : 0.004) };

function mulberry(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function runReports(lib: PoolLib): void {
  const { rng, gauss } = lib;
  const N_HONEST = Number(process.env.REPORT_PLAYERS ?? 600);
  const N_CHEAT = Number(process.env.REPORT_CHEATS ?? 200);
  const SHARE = Number(process.env.REPORT_SHARE ?? 0.02);
  const DAYS = Number(process.env.REPORT_DAYS ?? 14);
  const SEED = Number(process.env.REPORT_SEED ?? 3101);
  const READS = (process.env.REPORT_READS ?? "150,570").split(",").map(Number);
  const t0 = Date.now();
  lib.setSeed(SEED);
  const short = (JSON.parse(readFileSync(`${lib.root}packages/sim/data/duel-counted.json`, "utf8")) as { share: number[] }).share;
  const target = () => {
    let u = rng();
    for (let k = 0; k < short.length - 1; k++) if ((u -= short[k]!) < 0) return k;
    return Infinity;
  };
  const clip = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, x));
  const norm = (mean: number, sd: number, lo: number, hi: number) => () => clip(mean + sd * gauss(), lo, hi);
  const steady = (b: number) => b;
  const every = (p: PoolPos) => lib.engineMove(p);
  const elo = (a: number, b: number) => 1 / (1 + 10 ** ((b - a) / 400));
  const part = (x: number) => (own: number) => own + x * (ENGINE - own);

  const KINDS: Kind[] = [
    { name: "Steady, settled", honest: true, share: 0.5, base: norm(1500, 320, 850, 2350), level: steady, start: "settled", pick: "skill" },
    { name: "Steady, new account", honest: true, share: 0.17, base: norm(1450, 350, 850, 2350), level: steady, start: "new", pick: "skill" },
    { name: "Improving (300 over 60 games)", honest: true, share: 0.09, base: norm(1300, 250, 850, 1900), level: (b, n) => b + 5 * Math.min(n, 60), start: "settled", pick: "skill" },
    { name: "Improving steeply (500 over 50 games)", honest: true, share: 0.05, base: norm(1300, 250, 850, 1800), level: (b, n) => b + 10 * Math.min(n, 50), start: "settled", pick: "skill" },
    { name: "Back after a break, 400 stronger", honest: true, share: 0.06, base: norm(1400, 250, 850, 1900), level: (b) => b + 400, start: "settled", pick: "skill" },
    { name: "Engine-checked opening preparation", honest: true, share: 0.05, base: () => 1900 + 400 * rng(), level: steady, start: "settled", pick: "skill", prep: true },
    { name: "Past Maia's range (2400 to 2700)", honest: true, share: 0.08, base: () => 2400 + 300 * rng(), level: steady, start: "settled", pick: "skill" },
    { name: "Engine every move", honest: false, share: 0.25, base: norm(1500, 300, 900, 2100), level: steady, start: "settled", pick: "maia", cheat: every, plays: () => ENGINE },
    { name: "Engine every move, new account", honest: false, share: 0.15, base: norm(1450, 250, 900, 2000), level: steady, start: "new", pick: "maia", cheat: every, plays: () => ENGINE },
    { name: "Engine on 30% of moves", honest: false, share: 0.2, base: norm(1500, 250, 900, 2100), level: steady, start: "settled", pick: "maia", cheat: (p) => (rng() < 0.3 ? every(p) : null), plays: part(0.3) },
    { name: "Engine at critical moments", honest: false, share: 0.15, base: norm(1500, 250, 900, 2100), level: steady, start: "settled", pick: "maia", cheat: (p, _o, l) => (lib.humanMistake(p, l) >= D.human.critMistake ? every(p) : null), plays: part(0.35) },
    { name: "Engine every move in 1 game of 3", honest: false, share: 0.1, base: norm(1500, 250, 900, 2100), level: steady, start: "settled", pick: "maia", gameShare: 1 / 3, cheat: (p, _o, _l, on) => (on ? every(p) : null), plays: (own, on) => (on ? ENGINE : own) },
    { name: "Engine every move, past Maia's range", honest: false, share: 0.15, base: () => 2400 + 250 * rng(), level: steady, start: "settled", pick: "maia", cheat: every, plays: () => ENGINE },
  ];

  // (REPORT_KINDS=6,12: only those kinds, their shares filling the numbers asked for.)
  const only = process.env.REPORT_KINDS?.split(",").map(Number);
  if (only) {
    const kept = KINDS.filter((_, i) => only.includes(i));
    for (const k of kept) k.share /= kept.filter((x) => x.honest === k.honest).reduce((t, x) => t + (x === k ? 0 : x.share), 0) + k.share;
    KINDS.splice(0, KINDS.length, ...kept);
  }
  const players: Player[] = KINDS.flatMap((kind) =>
    Array.from({ length: Math.round((kind.honest ? N_HONEST : N_CHEAT) * kind.share) }, () => {
      const base = kind.base();
      const settled = kind.start === "settled";
      return { kind, base, rate: clip(Math.exp(Math.log(3) + 0.6 * gauss()), 0.5, 12), me: settled ? { rating: base, rd: RANKED_1V1.rating.minRd } : { rating: RANKED_1V1.rating.start, rd: RANKED_1V1.rating.startRd }, pre: [], settledAt: settled ? base : null, games: [] };
    }),
  );

  // ---------------- The games, played once: every way of spending the reads sees the same ones ----------------
  const A = D.human.anchor.games;
  for (const p of players) {
    for (let day = 0; day < DAYS; day++) {
      let n = Math.floor(p.rate) + (rng() < p.rate % 1 ? 1 : 0);
      for (let k = 0; n > 0; n--, k++) {
        const i = p.games.length;
        p.pre.push({ r: p.me.rating, rd: p.me.rd });
        const then = i >= A ? p.pre[i - A]! : p.settledAt !== null ? { r: p.settledAt, rd: RANKED_1V1.rating.minRd } : null;
        const { level, above } = duelAnchor({ r: p.me.rating, rd: p.me.rd }, then);
        const color = rng() < 0.5 ? 0 : 1;
        const bank = lib.bankGames;
        const first = bank[Math.floor(rng() * bank.length)]!;
        const more = bank[Math.floor(rng() * bank.length)]!.filter((x) => x.ply >= FAIRPLAY.signals.bookPlies);
        const own = clip(p.kind.level(p.base, i) + 100 * gauss(), 800, p.kind.pick === "skill" ? 3190 : 2600);
        const on = !p.kind.gameShare || rng() < p.kind.gameShare;
        const moves: PoolPlayed["moves"] = [];
        [...first, ...more].forEach((pos, j) => {
          if (pos.ply % 2 !== color) return;
          const mine = p.kind.pick === "skill" ? lib.skillMove(pos, own) : lib.maiaPick(pos, own);
          const prepared = p.kind.prep && j < first.length && pos.ply < FAIRPLAY.signals.bookPlies + 8 ? pos.cheat[0]! : null;
          moves.push({ pos, move: prepared ?? p.kind.cheat?.(pos, mine, own, on) ?? mine });
        });
        const opp = Math.max(700, p.me.rating + (rng() * 2 - 1) * 150);
        const e = elo(p.kind.plays ? p.kind.plays(own, on) : own, opp);
        const draw = 0.1 * (1 - Math.abs(2 * e - 1));
        const x = rng();
        const score = x < e - draw / 2 ? 1 : x < e + draw / 2 ? 0.5 : 0;
        const at = day * DAY + (k + 1) * 3_600_000;
        const played: PoolPlayed = { moves, input: { id: `g${i}`, at, score, rating: p.me.rating, opp, rd: p.me.rd, level, above, anchor: then?.r ?? null } };
        // (Real games' length: cut before its (target + 1)th counted move.)
        const t = target();
        let c = 0;
        const cut = lib.gameOf(played).moves.findIndex((m) => duelSkip(m) === null && c++ === t);
        if (cut >= 0) moves.length = cut;
        const rating = p.me.rating;
        p.me = glickoUpdate(p.me, { rating: opp, rd: 80 }, score);
        const engine = !p.kind.honest && on;
        p.games.push({ day, input: lib.gameOf(played), played, oppRating: opp, won: score === 1, reported: score === 1 && rng() < (engine ? RATE.engine : RATE.honest(opp)), rating, after: p.me.rating, on });
      }
    }
  }

  // ---------------- Reading them ----------------
  const deepOf = (g: Game) => (g.deep ??= lib.deepOf(g.played));
  const RANK = { none: 0, watch: 1, review: 2 } as const;
  /** The same games with the same reads give the same verdict, whoever paid for them: each is worked out once. */
  const seen = new Map<string, { level: keyof typeof RANK; over: number; first: number[] }>();
  type Mode = "none" | "waiting" | "range" | "rangeOnly" | "rangeTop" | "reported" | "suspicious" | "random" | "all";
  interface State {
    read: Set<number>;
    /** The games the verdict itself names for the deep check, and those from the first watch on (today's rules). */
    asked: Set<number>;
    watchFrom: number;
    /** Up to this day, a report's games wait first. */
    named: number;
    pooledAt: number | null;
    over: number;
  }
  /** `d`: other settings than today's. `clear`: inside Maia's range a read may clear a player, never be what reviews them. */
  interface Rule {
    d?: Settings;
    name?: string;
    clear?: boolean;
  }
  const isAbove = (g: Game) => duelGameAbove(g.input);
  /** Their level after game `n`, with the games `s.read` read by the deep check. */
  function level(p: Player, i: number, s: State, n: number, o: Rule): void {
    const from = Math.max(0, n + 1 - Math.max(D.windowGames, D.slow.games));
    const verdict = (isRead: (k: number) => boolean) => {
      let key = `${o.name ?? ""}:${i}:${n}:`;
      for (let k = from; k <= n; k++) key += isRead(k) ? "1" : "0";
      let v = seen.get(key);
      if (!v) {
        const games = p.games.slice(from, n + 1).map((g, j) => (isRead(from + j) ? { ...g.input, deep: deepOf(g) } : g.input));
        const w = duelLevel(games, p.games[n]!.after, p.games[n]!.input.at + 1, o.d ?? D);
        const over = Math.max(w.signals.evidence / D.levels.watch, (w.signals.fast?.evidence ?? 0) / D.fast.one, w.signals.aboveRun ? w.signals.aboveRun.evidence / w.signals.aboveRun.watch : 0);
        seen.set(key, (v = { level: w.level, over, first: w.deepFirst.map((id) => Number(id.slice(1))) }));
      }
      return v;
    };
    let v = verdict((k) => s.read.has(k));
    if (o.clear && v.level === "review" && verdict((k) => s.read.has(k) && isAbove(p.games[k]!)).level !== "review") v = { ...v, level: "watch" };
    s.over = v.over;
    for (const k of v.first) s.asked.add(k);
    if (RANK[v.level] >= 1) s.watchFrom = Math.min(s.watchFrom, n + 1);
    if (v.level === "review" && s.pooledAt === null) s.pooledAt = n;
  }
  interface Result {
    states: State[];
    reads: number;
    onEngine: number;
    asked: number;
  }
  const wCheat = (SHARE * N_HONEST) / ((1 - SHARE) * N_CHEAT);
  const weight = (p: Player) => (p.kind.honest ? 1 : wCheat);
  const people = players.reduce((t, p) => t + weight(p), 0);
  /**
   * The two weeks again with `perThousand` sides read a day, in `mode`'s order, each read in before the next day's games. Reported: the
   * `depth` newest games of a player the day's reports name (rated `x` or more), then the rest as "waiting". An engine user counts for
   * SHARE's part, so the day's reads go round as they would. A side waits `deep.waitDays` at most, as in production.
   */
  function replay(mode: Mode, perThousand: number, o: { x?: number; depth?: number; only?: boolean } & Rule = {}): Result {
    const depth = o.depth ?? 5;
    const st: State[] = players.map(() => ({ read: new Set(), asked: new Set(), watchFrom: Infinity, named: -1, pooledAt: null, over: 0 }));
    const next = players.map(() => 0);
    const pick = mulberry(SEED + 1);
    let reads = 0;
    let onEngine = 0;
    let asked = 0;
    for (let day = 0; day < DAYS; day++) {
      players.forEach((p, i) => {
        const s = st[i]!;
        while (next[i]! < p.games.length && p.games[next[i]!]!.day === day) {
          const n = next[i]!++;
          if (s.pooledAt !== null) continue;
          if (mode === "all") s.read.add(n);
          level(p, i, s, n, o);
          if (n >= s.watchFrom || s.asked.has(n)) asked += weight(p);
          if (p.games[n]!.reported && p.games[n]!.rating >= (o.x ?? 0)) s.named = day;
        }
      });
      if (mode === "none" || mode === "all") continue;
      const jobs: { i: number; n: number; first: number }[] = [];
      players.forEach((p, i) => {
        const s = st[i]!;
        if (s.pooledAt !== null) return;
        for (let n = next[i]! - 1; n >= 0 && p.games[n]!.day > day - D.deep.waitDays; n--) {
          if (s.read.has(n)) continue;
          const wants = n >= s.watchFrom || s.asked.has(n);
          const fromTop = next[i]! - 1 - n;
          const named = mode === "reported" && s.named === day && fromTop < depth;
          const above = isAbove(p.games[n]!);
          if (mode === "rangeOnly" || (mode === "rangeTop" && o.only) ? !above : !wants && !named && mode !== "suspicious" && !((mode === "range" || mode === "rangeTop") && above)) continue;
          jobs.push({ i, n, first: mode === "suspicious" ? s.over - 0.001 * fromTop : mode === "rangeTop" ? (above ? 1e6 + s.over : p.games[n]!.input.at / DAY) : mode === "random" ? pick() : (named || (mode !== "waiting" && mode !== "reported" && above) ? 1e6 : 0) + p.games[n]!.input.at / DAY });
        }
      });
      jobs.sort((a, b) => b.first - a.first);
      let left = (perThousand * people) / 1000;
      const touched = new Set<number>();
      for (const j of jobs) {
        if (left <= 0) break;
        const w = weight(players[j.i]!);
        st[j.i]!.read.add(j.n);
        left -= w;
        reads += w;
        if (!players[j.i]!.kind.honest) onEngine += w;
        touched.add(j.i);
      }
      for (const i of touched) level(players[i]!, i, st[i]!, next[i]! - 1, o);
    }
    return { states: st, reads: (1000 * reads) / people / DAYS, onEngine: reads ? onEngine / reads : 0, asked: (1000 * asked) / people / DAYS };
  }

  const kinds = KINDS.map((k) => k.name);
  const row = (r: Result) => Object.fromEntries(KINDS.map((k) => {
    const mine = players.map((p, i) => [p, r.states[i]!] as const).filter(([p]) => p.kind === k);
    const got = mine.filter(([, s]) => s.pooledAt !== null);
    return [k.name, { n: mine.length, pooled: got.length, games: mine.reduce((t, [p, s]) => t + (s.pooledAt === null ? p.games.length : s.pooledAt + 1), 0) }];
  }));
  const rows: { name: string; reads: number; onEngine: number; asked: number; by: ReturnType<typeof row> }[] = [];
  const put = (name: string, r: Result) => rows.push({ name, reads: r.reads, onEngine: r.onEngine, asked: r.asked, by: row(r) });
  const none = replay("none", 0);
  put("None read", none);
  const ROUND = process.env.REPORT_ROUND ?? "order";
  if (ROUND === "final")
    for (const n of READS) {
      put(`${n} a day: the newest waiting first`, replay("waiting", n));
      put(`${n} a day: past the range first, most suspicious of them first`, replay("rangeTop", n));
      put(`${n} a day: the same, inside the range it may only clear`, replay("rangeTop", n, { clear: true }));
      put(`${n} a day: past the range only, most suspicious first`, replay("rangeTop", n, { only: true }));
    }
  else if (ROUND === "order")
    for (const n of READS) {
      put(`${n} a day: the newest waiting first`, replay("waiting", n));
      for (const x of [0, 1400, 1800]) put(`${n} a day: reported first, rated ${x || "any"}`, replay("reported", n, { x }));
      put(`${n} a day: the most suspicious first`, replay("suspicious", n));
      put(`${n} a day: at random`, replay("random", n));
    }
  else {
    for (const n of READS) {
      put(`${n} a day: the newest waiting first`, replay("waiting", n));
      put(`${n} a day: past the range first`, replay("range", n));
      put(`${n} a day: past the range only`, replay("rangeOnly", n));
      put(`${n} a day: reported first, rated 2300`, replay("reported", n, { x: 2300 }));
      put(`${n} a day: suspicious first, may only clear`, replay("suspicious", n, { clear: true, name: "" }));
    }
    put("Every game read, may only clear", replay("all", 0, { clear: true }));
    for (const set of (process.env.REPORT_SETS ?? "").split(";").filter(Boolean)) put(`Every game read, ${set}`, replay("all", 0, { d: lib.withSet(set.replaceAll("/", ",")) as Settings, name: set }));
  }
  const all = replay("all", 0);
  put("Every game read", all);

  // ---------------- One honest player reported by a group: every game read, or the newest `depth` once a day, against no report ----------------
  const flips = (r: Result) => {
    const h = players.map((p, i) => [p, none.states[i]!, r.states[i]!] as const).filter(([p]) => p.kind.honest);
    return KINDS.filter((k) => k.honest).map((k) => {
      const m = h.filter(([p]) => p.kind === k);
      return { name: k.name, n: m.length, before: m.filter(([, a]) => a.pooledAt !== null).length, after: m.filter(([, , b]) => b.pooledAt !== null).length, more: m.filter(([, a, b]) => a.pooledAt === null && b.pooledAt !== null).length, fewer: m.filter(([, a, b]) => a.pooledAt !== null && b.pooledAt === null).length };
    });
  };

  // ---------------- The quick read (the devices' numbers with the fitted chances, before Maia prices them), one game each ----------------
  const quick = (g: Game) => {
    const at = duelExpected(g.input.level ?? g.rating);
    return g.input.moves.filter((m) => duelSkip(m) === null).reduce((t, m) => t + duelMoveEvidence(m, at).evidence, 0);
  };
  const marks = [0, 1, 2, 3, 4, 6];
  const spread = KINDS.map((k) => {
    const qs = players.filter((p) => p.kind === k).flatMap((p) => p.games.slice(0, 15).filter((g) => p.kind.name !== "Engine every move in 1 game of 3" || g.on).map(quick));
    return { name: k.name, games: qs.length, past: marks.map((m) => qs.filter((q) => q >= m).length) };
  });
  const reports = { sides: players.reduce((t, p) => t + (p.kind.honest ? p.games.length : 0), 0), honest: [0, 1400, 1800].map((x) => players.reduce((t, p) => t + (p.kind.honest ? p.games.filter((g) => g.reported && g.rating >= x).length : 0), 0)), cheats: [0, 1400, 1800].map((x) => players.filter((p) => !p.kind.honest && p.games.some((g) => g.reported && g.rating >= x)).length) };
  const out = { seed: SEED, days: DAYS, kinds, rows, group: flips(all), spread, marks, reports };
  if (process.env.REPORT_OUT) writeFileSync(process.env.REPORT_OUT, JSON.stringify(out));
  console.log(JSON.stringify(out, null, 1).slice(0, 200), `\n${Math.round((Date.now() - t0) / 1000)} s`);
}
