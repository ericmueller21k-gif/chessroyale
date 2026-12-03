/**
 * The slow total on real games (Fable's 1.1, Dec 2; the director's brief `notes/briefs/fable-anchor-fixes-and-slow-total.md`): the run
 * over the games going on past the newest ten, with results as evidence, so engine help on 20 to 40% of moves adds up. Real Lichess
 * players through the game's own judge, Maia's pricing and duelLevel (the pipeline of judge.ts and anchored.ts), read long enough to
 * see what a longer run costs an honest player:
 *   - R: clean players at random with 60+ games in their main clock, 32 a rating band under Maia's top, their first 60 games;
 *   - I: clean improvers (80+ games, a climb past the anchor's 150 within 50 games in their games 51 to 80: anchored.ts's players, in its
 *     order), and S: the steep ones among all of them (350 or more within 50 games: the #1157 review's S4), their games 41 to 80, an
 *     anchored game priced at the top of their rating too (#1157's review read);
 *   - N: clean accounts made that month, their first 40 games;
 *   - M: every player Lichess marked among 6,000 at random with 30+ games, their first 30.
 *
 * Privacy (the #1155 rules, docs/decisions/2026-12-02-anticheat-real-games-fixes.md): the passes on GitHub's runners go from a throwaway
 * branch, never a PR's, and seal what they upload under the run's key (seal.ts), whose private half stays in the cache here. The plan the
 * judging pass reads (on the throwaway branch only) holds an index, a game's time, clock and two ratings, the side, the level and an
 * anchored side's top: no names, ids, moves or labels. The cache is never committed.
 *
 *   npx tsx packages/sim/scripts/anticheat-real/anchored.ts keys           # the run's key pair (ANCHOR_PUB for the batch's env)
 *   (batch.yml) job=packages/sim/scripts/anticheat-real/anchored.ts args=scan env=ANCHOR_PUB=…    # pass 1: sampled players' games
 *   npx tsx packages/sim/scripts/anticheat-real/slow.ts plan <dir>         # pass 1's artifact → the sets, Lichess's labels, the plan
 *   (batch.yml) job=packages/sim/scripts/anticheat-real/slow.ts args=judge env=ANCHOR_PUB=…       # pass 2: the plan's sides judged
 *   npx tsx packages/sim/scripts/anticheat-real/slow.ts read <dir>         # pass 2's artifact → the numbers (reports/anticheat-slow.md's tables)
 */
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { gunzipSync, gzipSync } from "node:zlib";
import { DEFAULT_SETTINGS, FAIRPLAY, RANKED_1V1, glickoUpdate, mulberry32 } from "@chessroyale/core";
import { duelAnchor, duelGameAnchored, duelLevel, duelMixture, duelRatios, duelReviewRatios, duelReviewTop, duelSkip, type DuelGameInput, type DuelMove, type DuelRatio, type DuelSettings } from "@chessroyale/anticheat";
import { HumanUciEngine, type UciEngine } from "@chessroyale/chess";
import { createNodeEngine } from "@chessroyale/chess/node";
import { maiaProcess } from "../../src/maia-process.ts";
import { CACHE, MONTH, ROOT, fnv1a, groupOf, sampled, speedOf, type GameRec, type Group, type Speed } from "./common.ts";
import { judgeSide, toUci, type Judged, type Side } from "./judge.ts";
import type { Label } from "./labels.ts";
import { CHUNK, chunkGames, fileSize } from "./scan.ts";
import { KINDS, allMoves, duelMove, gameInput, ranked, replaced } from "./analyze.ts";
import { Sealed, sealedFiles, unseal } from "./seal.ts";
import { median, per1000, quantile } from "./stats.ts";

const D = FAIRPLAY.duel;
const A = D.human.anchor;
const R = RANKED_1V1.rating;
const DIR = process.env.SLOW_DIR ?? CACHE + "slow/";
/** The run's private key (anchored.ts keys). */
const KEY = process.env.SLOW_KEY ?? CACHE + "anchored/key.pem";
const PLAN = ROOT + "packages/sim/data/anticheat-real-batch/slow-plan.json.gz";
const OUT = ROOT + "reports/anticheat-slow/";
const num = (k: string, d: number) => Number(process.env[k] ?? d);
/** The sets' sizes and the games read. */
const R_PER_BAND = num("R_PER_BAND", 32);
const R_GAMES = num("R_GAMES", 60);
const R_BANDS = [0, 1200, 1500, 1800, 2100, 2400];
const I_MAX = num("I_MAX", 60);
const S_MAX = num("S_MAX", 60);
const I_NEED = 80;
const I_FROM = num("I_FROM", 40);
const STEEP = 350;
const N_MAX = num("N_MAX", 80);
const N_GAMES = num("N_GAMES", 40);
const M_LABEL = num("M_LABEL", 6000);
const M_GAMES = num("M_GAMES", 30);
const shardOf = (): [number, number] => (process.env.SHARD ?? "0/1").split("/").map(Number) as [number, number];
const sleep = (s: number) => new Promise((r) => setTimeout(r, s * 1000));

/** A sampled player's game (anchored.ts's pass 1): its time (UTC s), clock, their rating before it, the opponent's, their score, their side (0 White). */
type Row = [number, string, number, number, number, 0 | 1];
type SetName = "R" | "I" | "S" | "N" | "M";

/** One planned side: what the plan file holds (no names), and what stays in the cache. */
interface Planned {
  i: number;
  /** The game: time, clock, White's rating, Black's. */
  k: string;
  side: "w" | "b";
  level: number;
  /** An anchored side's review level (the top of their rating). */
  top?: number;
}
interface PlannedFull extends Planned {
  set: SetName;
  group: Group;
  key: string;
  n: number;
  at: number;
  tc: string;
  rating: number;
  opp: number;
  score: number;
  then: number | null;
  above: boolean;
  rd: number;
  topAbove?: boolean;
}

// ---------------- Lichess's labels (as labels.ts and anchored.ts ask for them) ----------------

function ask(ids: string[]): { status: number; body: string } {
  const r = spawnSync(
    "curl",
    ["-sS", "-X", "POST", "-H", "Content-Type: text/plain", "-H", "Accept: application/json", "-A", "research-script", "--data-binary", "@-", "-w", "\n%{http_code}", "https://lichess.org/api/users?profile=false"],
    { input: ids.join(","), encoding: "utf8", maxBuffer: 64 * 1024 * 1024 },
  );
  const out = r.stdout ?? "";
  const i = out.lastIndexOf("\n");
  return { status: Number(out.slice(i + 1)) || 0, body: out.slice(0, i) };
}

/** Lichess's labels for these players, kept in the cache (anonymous, 300 a request, 45 s apart, a minute after a refusal). */
async function labelsFor(names: string[]): Promise<Record<string, Label>> {
  const file = DIR + "labels.json";
  const labels: Record<string, Label> = existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : {};
  const todo = [...new Set(names)].filter((k) => !labels[k]);
  for (let i = 0; i < todo.length; ) {
    const ids = todo.slice(i, i + 300);
    const r = ask(ids);
    if (r.status !== 200) {
      console.log(`status ${r.status}: waiting a minute`);
      await sleep(60);
      continue;
    }
    const got = JSON.parse(r.body) as { id: string; tosViolation?: boolean; disabled?: boolean; closed?: boolean; seenAt?: number; createdAt?: number; title?: string }[];
    const seen = new Set<string>();
    for (const u of got) {
      seen.add(u.id);
      labels[u.id] = { tos: !!u.tosViolation, disabled: !!(u.disabled || u.closed), seen: u.seenAt ?? null, created: u.createdAt ?? null, title: u.title ?? "", perfs: {} };
    }
    for (const id of ids) if (!seen.has(id)) labels[id] = { tos: false, disabled: false, seen: null, created: null, title: "", perfs: {}, missing: true };
    i += ids.length;
    writeFileSync(file, JSON.stringify(labels));
    console.log(`labels: ${i} of ${todo.length}`);
    if (i < todo.length) await sleep(45);
  }
  return labels;
}

// ---------------- The plan (local): the sets, each side at the level the game reads it ----------------

async function plan(dir: string): Promise<void> {
  mkdirSync(DIR, { recursive: true });
  const by = new Map<string, Row[]>();
  const seenChunks = new Set<number>();
  let chunks = 0;
  for (const f of sealedFiles(dir, "scan-"))
    for (const l of unseal(f, KEY)) {
      const o = JSON.parse(l) as { c: number; chunks: number; rows: Record<string, Row[]> };
      chunks = o.chunks;
      if (seenChunks.has(o.c)) continue;
      seenChunks.add(o.c);
      for (const [k, rs] of Object.entries(o.rows)) {
        let a = by.get(k);
        if (!a) by.set(k, (a = []));
        a.push(...rs);
      }
    }
  if (seenChunks.size !== chunks) throw new Error(`pass 1 read ${seenChunks.size} of ${chunks} chunks`);
  // Each player's main speed (the most games: blitz, rapid, bullet on a tie), its games in order.
  const main = new Map<string, Row[]>();
  for (const [k, rs] of by) {
    const per: Record<Speed, Row[]> = { blitz: [], rapid: [], bullet: [] };
    for (const r of rs) {
      const s = speedOf(r[1]);
      if (s) per[s].push(r);
    }
    const sp = (["blitz", "rapid", "bullet"] as const).reduce((a, s) => (per[s].length > per[a].length ? s : a), "blitz" as Speed);
    if (per[sp].length >= Math.min(M_GAMES, N_GAMES)) main.set(k, per[sp].sort((a, b) => a[0] - b[0]));
  }
  const order = (tag: string, keys: string[]) => keys.sort((a, b) => fnv1a(a + tag) - fnv1a(b + tag) || (a < b ? -1 : 1));
  const has = (n: number) => [...main.keys()].filter((k) => main.get(k)!.length >= n);
  /** The most a player's rating rose within `anchor.games` games, over their games `from` + 1 to `to`. */
  const climb = (list: Row[], from: number, to: number) => Math.max(...list.slice(from, to).map((r, j) => r[2] - list[from + j - A.games]![2]));
  // R: at random by band (the median rating of the games read), under Maia's top.
  const bandOf = (list: Row[]) => {
    const m = median(list.slice(0, R_GAMES).map((r) => r[2]));
    return R_BANDS.findIndex((lo, i) => m >= lo && m < (R_BANDS[i + 1] ?? Infinity));
  };
  const rCands = order("#slow-r", has(R_GAMES)).filter((k) => bandOf(main.get(k)!) < R_BANDS.length - 1);
  const rAsk: string[] = [];
  const perBand = new Map<number, number>();
  for (const k of rCands) {
    const b = bandOf(main.get(k)!);
    if ((perBand.get(b) ?? 0) >= Math.ceil(R_PER_BAND * 1.4)) continue;
    perBand.set(b, (perBand.get(b) ?? 0) + 1);
    rAsk.push(k);
  }
  // I and S: anchored.ts's improvers in its order, and every steep one.
  const iCands = order("#anchored", has(I_NEED)).filter((k) => climb(main.get(k)!, I_NEED - 30, I_NEED) > A.growth);
  const sCands = iCands.filter((k) => climb(main.get(k)!, I_NEED - 30, I_NEED) >= STEEP);
  // N: their first game at Lichess's starting rating; the label says whether the account was made that month.
  const nCands = order("#slow-n", has(N_GAMES)).filter((k) => main.get(k)![0]![2] === 1500);
  // M: marked players among players at random.
  const mCands = order("#slow-m", has(M_GAMES)).slice(0, M_LABEL);
  console.log(`pass 1: ${by.size} sampled players, ${main.size} with ${Math.min(M_GAMES, N_GAMES)}+ games in their main speed; R candidates ${rCands.length}, improvers ${iCands.length} (steep ${sCands.length}), first game at 1500 ${nCands.length}`);
  const labels = await labelsFor([...rAsk, ...iCands.slice(0, I_MAX * 3), ...sCands.slice(0, S_MAX * 2), ...nCands.slice(0, N_MAX * 4), ...mCands]);
  const g = (k: string) => groupOf(labels[k]);
  const monthStart = Date.parse(`${MONTH}-01T00:00:00Z`);
  const isNew = (k: string) => (labels[k]?.created ?? 0) >= monthStart;
  const full: PlannedFull[] = [];
  const taken = new Set<string>();
  const counts: Record<string, number> = {};
  /** A player's games `from` to `to` planned, each at the level the game reads it (their rating 50 games before the anchor; a new account's deviation narrowing game by game). */
  const add = (set: SetName, key: string, from: number, to: number, need: (sides: PlannedFull[]) => boolean = () => true): boolean => {
    if (taken.has(key)) return false;
    const list = main.get(key)!.slice(0, to);
    if (list.length < to) return false;
    let rd: number = isNew(key) ? R.startRd : R.minRd;
    const mine: PlannedFull[] = [];
    list.forEach((r, n) => {
      if (n >= from) {
        const then = n >= A.games ? list[n - A.games]![2] : null;
        const a = duelAnchor({ r: r[2], rd }, then === null ? null : { r: then, rd: R.minRd });
        const top = a.above ? null : duelReviewTop({ level: a.level, rating: r[2], rd });
        mine.push({ i: 0, k: r[5] === 0 ? `${r[0]}|${r[1]}|${r[2]}|${r[3]}` : `${r[0]}|${r[1]}|${r[3]}|${r[2]}`, side: r[5] === 0 ? "w" : "b", level: a.level, ...(top ? { top: top.level, topAbove: top.above } : {}), set, group: g(key)!, key, n, at: r[0], tc: r[1], rating: r[2], opp: r[3], score: r[4], then, above: a.above, rd });
      }
      if (isNew(key)) rd = glickoUpdate({ rating: r[2], rd }, { rating: r[3], rd: R.minRd }, r[4]).rd;
    });
    if (!need(mine)) return false;
    taken.add(key);
    full.push(...mine);
    counts[set] = (counts[set] ?? 0) + 1;
    return true;
  };
  const anchoredSome = (sides: PlannedFull[]) => sides.some((s) => !s.above && duelGameAnchored({ level: s.level, rating: s.rating, rd: s.rd }, D));
  for (const k of sCands) if ((counts.S ?? 0) < S_MAX && g(k) === "clean") add("S", k, I_FROM, I_NEED, anchoredSome);
  for (const k of iCands) if ((counts.I ?? 0) < I_MAX && g(k) === "clean") add("I", k, I_FROM, I_NEED, anchoredSome);
  for (const k of nCands) if ((counts.N ?? 0) < N_MAX && g(k) === "clean" && isNew(k)) add("N", k, 0, N_GAMES);
  for (const k of mCands) if (g(k) === "gone" || g(k) === "marked") add("M", k, 0, M_GAMES);
  const rBand = new Map<number, number>();
  for (const k of rAsk) {
    const b = bandOf(main.get(k)!);
    if (g(k) !== "clean" || (rBand.get(b) ?? 0) >= R_PER_BAND) continue;
    if (add("R", k, 0, R_GAMES)) rBand.set(b, (rBand.get(b) ?? 0) + 1);
  }
  full.forEach((s, i) => (s.i = i));
  writeFileSync(DIR + "plan-full.json", JSON.stringify(full));
  mkdirSync(ROOT + "packages/sim/data/anticheat-real-batch/", { recursive: true });
  writeFileSync(PLAN, gzipSync(JSON.stringify(full.map(({ i, k, side, level, top }) => ({ i, k, side, level, ...(top !== undefined ? { top } : {}) })))));
  const marked = mCands.filter((k) => g(k) === "gone" || g(k) === "marked").length;
  console.log(`labeled ${Object.keys(labels).length}; marked among the ${mCands.length} at random: ${marked}`);
  console.log(`plan: ${Object.entries(counts).map(([s, n]) => `${s} ${n}`).join(", ")} players; ${full.length} sides (${full.filter((s) => s.top !== undefined).length} anchored, ${full.filter((s) => s.above).length} past Maia's range); R by band ${[...rBand.entries()].sort((a, b) => a[0] - b[0]).map(([b, n]) => `${R_BANDS[b]}+: ${n}`).join(", ")}`);
}

// ---------------- Pass 2 (Actions): the plan's sides found and judged ----------------

async function judge(): Promise<void> {
  const [k, n] = shardOf();
  mkdirSync(OUT, { recursive: true });
  const pub = process.env.ANCHOR_PUB;
  if (!pub) throw new Error("ANCHOR_PUB is not set");
  const want = new Map<string, Planned[]>();
  for (const p of JSON.parse(gunzipSync(readFileSync(PLAN)).toString("utf8")) as Planned[]) {
    const a = want.get(p.k);
    if (a) a.push(p);
    else want.set(p.k, [p]);
  }
  const size = fileSize();
  const chunks = Math.ceil(size / CHUNK);
  const out = new Sealed(OUT + `judge-${k}.sealed`, pub);
  const s = DEFAULT_SETTINGS;
  const engine: UciEngine = await createNodeEngine({ nodes: s.engineNodes, hashMb: s.engineHashMb });
  let maia: HumanUciEngine | null = null;
  const maiaReady = async () => {
    if (!maia?.ready()) {
      maia?.close();
      maia = new HumanUciEngine(maiaProcess());
      if (!(await maia.init(180_000))) throw new Error(`Maia didn't load: ${maia.error}`);
    }
    return maia;
  };
  let done = 0;
  for (let c = k; c < chunks; c += n) {
    const found: { p: Planned; moves: string[]; think: number[]; clock: number[]; term: string }[] = [];
    for (let attempt = 0; ; attempt++) {
      try {
        found.length = 0;
        await chunkGames(c, size, tmpdir() + `/slow-raw-${k}.zst`, (rec: GameRec) => {
          const ps = want.get(`${rec[1]}|${rec[2]}|${rec[5]}|${rec[6]}`);
          if (!ps) return;
          const uci = toUci(rec[11].split(" "));
          if (!uci) return;
          // (Think time and the clock before each ply, as judge.ts extract reads them.)
          const inc = Number(rec[2].split("+")[1]);
          const base = Number(rec[2].split("+")[0]);
          const clk = rec[12];
          const think: number[] = [];
          const clock: number[] = [];
          for (let i = 0; i < clk.length; i++) {
            const before = i >= 2 ? clk[i - 2]! : base;
            clock.push(before);
            think.push(Math.max(0, Math.round((before - clk[i]! + (i >= 2 ? inc : 0)) * 1000)));
          }
          for (const p of ps) found.push({ p, moves: uci, think, clock, term: rec[10] });
        });
        break;
      } catch (e) {
        console.error(`chunk ${c}: ${String(e)}`);
        if (attempt >= 2) throw e;
      }
    }
    out.line(JSON.stringify({ c, chunks, found: found.map((f) => f.p.i) }));
    for (const f of found) {
      const plies: Judged[] = await judgeSide({ side: f.p.side, level: f.p.level, moves: f.moves }, engine, maiaReady, { top: f.p.top });
      out.line(JSON.stringify({ i: f.p.i, moves: f.moves, think: f.think, clock: f.clock, term: f.term, plies }));
      if (++done % 5 === 0) console.log(`shard ${k}/${n}: ${done} sides`);
    }
  }
  engine.close();
  (maia as HumanUciEngine | null)?.close();
  console.log(`shard ${k}/${n} done: ${done} sides`);
  process.exit(0);
}

// ---------------- The read (local) ----------------

type Got = { moves: string[]; think: number[]; clock: number[]; term: string; plies: Judged[] };
interface Career {
  set: SetName;
  group: Group;
  /** The most their rating rose within `anchor.games` games over the games read. */
  climb: number;
  games: { side: Side; judged: Judged[] }[];
  inputs: DuelGameInput[];
}

function load(dir: string): Career[] {
  const full = JSON.parse(readFileSync(DIR + "plan-full.json", "utf8")) as PlannedFull[];
  const got = new Map<number, Got>();
  const seenChunks = new Set<number>();
  let chunks = 0;
  for (const f of sealedFiles(dir, "judge-"))
    for (const l of unseal(f, KEY)) {
      const o = JSON.parse(l) as { c?: number; chunks?: number; i?: number } & Record<string, unknown>;
      if (o.c !== undefined) {
        seenChunks.add(o.c);
        chunks = o.chunks!;
      } else got.set(o.i!, o as never);
    }
  console.log(`pass 2: ${seenChunks.size} of ${chunks} chunks, ${got.size} of ${full.length} sides judged`);
  const by = new Map<string, PlannedFull[]>();
  for (const s of full) {
    let a = by.get(s.key);
    if (!a) by.set(s.key, (a = []));
    a.push(s);
  }
  const out: Career[] = [];
  let short = 0;
  for (const [, list] of by) {
    list.sort((a, b) => a.n - b.n);
    const games: Career["games"] = [];
    for (const p of list) {
      const g = got.get(p.i);
      if (!g) continue;
      const side: Side = { key: "", group: p.group, split: 0, title: "", g: String(p.i), at: p.at, tc: p.tc, side: p.side, n: p.n, rating: p.rating, opp: p.opp, score: p.score, then: p.then, level: p.level, above: p.above, rd: p.rd, ...(p.top !== undefined ? { top: p.top, topAbove: !!p.topAbove } : {}), moves: g.moves, think: g.think, clock: g.clock, ev: null, term: g.term };
      games.push({ side, judged: g.plies });
    }
    // (A player with more than two games unread is left out: a gap would read as games not played.)
    if (games.length < list.length - 2) {
      short++;
      continue;
    }
    const first = list[0]!;
    const climb = Math.max(...list.map((s) => (s.then === null ? 0 : s.rating - s.then)));
    out.push({ set: first.set, group: first.group, climb, games, inputs: games.map((g) => gameInput(g.side, allMoves(g.side, g.judged))) });
  }
  if (short) console.log(`${short} players left out (more than two games unread)`);
  return out;
}

/** A variant of the slow total: its settings and a label. */
interface Variant {
  name: string;
  games: number;
  step: number;
  /** The results' share of the moves' evidence (0: results aren't read). */
  share: number;
}
const settingsOf = (v: Variant): DuelSettings => ({ ...D, slow: { games: v.games, days: 9999, step: v.step } }) as DuelSettings;
const GAINS = [100, 200, 300, 400] as const;
const elo = (me: number, opp: number) => 1 / (1 + 10 ** ((opp - me) / 400));
/**
 * Results as evidence, as measured here (Fable's "results as evidence"; not in the shipped rule: reports/anticheat-slow.md): how much
 * likelier some games' results are from someone playing one of GAINS points above their rating than from the player their rating says
 * (Elo's chances from the two ratings before each game; a draw half a win and half a loss), the most over the gains, never below 0.
 */
function resultsEvidence(games: readonly Pick<DuelGameInput, "score" | "rating" | "opp">[]): number {
  let best = 0;
  for (const gain of GAINS) {
    let t = 0;
    for (const g of games) {
      if (g.score === null || g.rating === null || g.opp === null) continue;
      const e = elo(g.rating, g.opp);
      const e2 = elo(g.rating + gain, g.opp);
      t += g.score * Math.log(e2 / e) + (1 - g.score) * Math.log((1 - e2) / (1 - e));
    }
    best = Math.max(best, t);
  }
  return best;
}
/** A variant's total over the newest k games: the moves' evidence, plus the results' up to their share of the moves', less the allowance past the window. */
const totalOf = (moves: number, results: number, k: number, v: Variant): number => (k <= D.windowGames ? moves : moves + Math.min(results, v.share * moves) - v.step * (k - D.windowGames));
const OFF: Variant = { name: "today (no slow total)", games: D.windowGames, step: 0, share: 0 };

/**
 * A career read once for every variant (the lean read; `check` proves it against duelLevel): after each game, the newest k games' moves
 * as a review reads them within Maia's range, their mixture's evidence for every k past the window, and the results' evidence there.
 * `base[t]`: duelLevel's level after game t with no slow total.
 */
interface Lean {
  base: string[];
  /** ev[t][k]: after game t (0-based), the review's evidence over the newest k games (k > windowGames), and the results'. */
  ev: Map<number, { moves: number; results: number }>[];
  solid: number[];
}
function lean(inputs: DuelGameInput[], maxGames: number): Lean {
  const rev = inputs.map((g) => (duelGameAnchored(g, D) ? duelReviewRatios(g, D) : duelRatios(g, D)).filter((r) => !r.above));
  const base: string[] = [];
  const ev: Lean["ev"] = [];
  const solid: number[] = [];
  const off = settingsOf(OFF);
  for (let t = 0; t < inputs.length; t++) {
    base.push(duelLevel(inputs.slice(0, t + 1), inputs[t]!.rating, inputs[t]!.at + 1000, off).level);
    const m = new Map<number, { moves: number; results: number }>();
    const newest: DuelRatio[][] = [];
    for (let k = 1; k <= Math.min(t + 1, maxGames); k++) {
      newest.push(rev[t + 1 - k]!);
      if (k <= D.windowGames) continue;
      m.set(k, { moves: duelMixture(newest.flat()).evidence, results: resultsEvidence(inputs.slice(t + 1 - k, t + 1)) });
    }
    ev.push(m);
    solid.push(rev.slice(Math.max(0, t + 1 - D.windowGames), t + 1).filter((rs) => rs.length >= D.minCounted).length);
  }
  return { base, ev, solid };
}
/** The first game (0-based) at review under a variant, from the lean read (null: never). */
function firstReview(l: Lean, v: Variant): number | null {
  for (let t = 0; t < l.base.length; t++) {
    if (l.base[t] === "review") return t;
    if (l.solid[t]! < D.minGames) continue;
    for (const [k, e] of l.ev[t]!) if (k <= v.games && totalOf(e.moves, e.results, k, v) >= D.levels.review) return t;
  }
  return null;
}
/** The same from duelLevel itself (slow: the proof of the lean read; the shipped rule reads no results, so only for a variant without them). */
function firstReviewFull(inputs: DuelGameInput[], v: Variant): number | null {
  const d = settingsOf(v);
  for (let t = 0; t < inputs.length; t++) if (duelLevel(inputs.slice(0, t + 1), inputs[t]!.rating, inputs[t]!.at + 1000, d).level === "review") return t;
  return null;
}

/** A career with an engine user's moves planted on a share of its counted moves (analyze.ts `planted`, over a career's games). */
function plantedInputs(c: Career, kind: (typeof KINDS)[number], seed: number): DuelGameInput[] {
  const rnd = mulberry32(seed);
  return c.games.map(({ side, judged }) => {
    const moves = allMoves(side, judged).map((m) => {
      const j = judged.find((x) => x.ply === m.ply);
      if (!j || j.decided || !duelMove(side, j) || duelSkip(m) !== null || rnd() >= kind.share) return m;
      const mv = kind.pick(side, j, rnd);
      const r = mv ? replaced(side, j, mv) : null;
      // (The position is the same, so the prices at the top of their rating are too.)
      return r ? { ...r, ...(m.humanTop ? { humanTop: m.humanTop } : {}) } : m;
    });
    return gameInput(side, moves);
  });
}
/** Engine preparation planted: the judge's best on their first `prep` counted moves of every game (anchored.ts's read). */
function preparedInputs(c: Career, prep: number): DuelGameInput[] {
  return c.games.map(({ side, judged }) => {
    let left = prep;
    const moves = allMoves(side, judged).map((m): DuelMove => {
      const j = judged.find((x) => x.ply === m.ply);
      if (!left || !j || duelSkip(m) !== null || !m.human) return m;
      left--;
      const best = ranked(j)[0]?.move;
      const r = best ? replaced(side, j, best) : null;
      return r ? { ...r, ...(m.humanTop ? { humanTop: m.humanTop } : {}) } : m;
    });
    return gameInput(side, moves);
  });
}
/**
 * A planted engine user's results, simulated (their real results are an honest player's): they play `gain` points above the rating
 * they started at, against opponents as far from their rating as the real ones were, and their rating follows by Glicko as ranked's
 * does. The assumption is the gain; it is said wherever these numbers are shown.
 */
function withResults(inputs: DuelGameInput[], gain: number, seed: number): DuelGameInput[] {
  const rnd = mulberry32(seed);
  if (!inputs.length || inputs[0]!.rating === null) return inputs;
  const strength = inputs[0]!.rating + gain;
  let r = { rating: inputs[0]!.rating, rd: R.minRd };
  return inputs.map((g) => {
    if (g.rating === null || g.opp === null) return g;
    const opp = r.rating + (g.opp - g.rating);
    const e = 1 / (1 + 10 ** ((opp - strength) / 400));
    const score = rnd() < e ? 1 : 0;
    // (The game stays read from the record it was priced at, `record`: only the results and the ratings they're read against change.)
    const out = { ...g, rating: r.rating, opp, score, record: { r: g.rating, rd: g.rd ?? R.minRd } };
    r = { rating: glickoUpdate(r, { rating: opp, rd: R.minRd }, score).rating, rd: R.minRd };
    return out;
  });
}

const within = (first: (number | null)[], n: number) => first.filter((x) => x !== null && x < n).length;

function read(dir: string): void {
  const careers = load(dir);
  const sets: SetName[] = ["R", "I", "S", "N", "M"];
  const names: Record<SetName, string> = { R: "At random", I: "Improvers (150+ in 50)", S: `Steep improvers (${STEEP}+ in 50)`, N: "New accounts", M: "Marked by Lichess" };
  const L: string[] = [];
  const say = (s = "") => {
    L.push(s);
    console.log(s);
  };
  const maxGames = num("SLOW_MAX", 40);
  const variants: Variant[] = [OFF];
  for (const games of [20, 30, 40]) for (const step of [0, 0.15, 0.3, 0.5]) for (const share of [0, 0.5, 1]) variants.push({ name: `${games} games, step ${step}${share ? `, results up to ${share} × moves` : ""}`, games, step, share });
  const only = process.env.SLOW_ONLY ? new Set(process.env.SLOW_ONLY.split(";")) : null;
  const vs = variants.filter((v) => !only || v === OFF || only.has(`${v.games},${v.step},${v.share}`));
  say(`Players: ${sets.map((s) => `${names[s]} ${careers.filter((c) => c.set === s).length}`).join("; ")}. Games read: ${careers.reduce((t, c) => t + c.inputs.length, 0)}.`);
  say();
  // ---- Honest players: reviewed per 1,000 within their games, by variant ----
  const honest: { name: string; list: DuelGameInput[][]; n: number }[] = [
    ...(["R", "I", "S", "N"] as const).map((s) => ({ name: names[s], list: careers.filter((c) => c.set === s && c.group === "clean").map((c) => c.inputs), n: 0 })),
    ...[4, 8].map((prep) => ({ name: `At random, ${prep} prepared engine moves a game`, list: careers.filter((c) => c.set === "R").map((c) => preparedInputs(c, prep)), n: 0 })),
  ];
  const leanOf = new Map<DuelGameInput[], Lean>();
  const L1 = (inputs: DuelGameInput[]) => {
    let l = leanOf.get(inputs);
    if (!l) leanOf.set(inputs, (l = lean(inputs, maxGames)));
    return l;
  };
  const t0 = Date.now();
  for (const h of honest) for (const c of h.list) L1(c);
  console.log(`honest careers read in ${Math.round((Date.now() - t0) / 1000)} s`);
  // (The anchored review as #1157 reads it, and the evidence an honest player's newest k games hold: where a longer run's bar can sit.)
  say("## Honest players' evidence over their newest k games (the moves a review reads; the highest any time in their games)");
  say();
  say("| Players | k = 11: median, 90th, 99th, highest | k = 20 | k = 30 | k = 40 (players read that long) | Results' evidence at k = 30: median, 90th, highest |");
  say("| --- | --- | --- | --- | --- | --- |");
  for (const h of honest) {
    const cell = (k: number) => {
      const xs = h.list.map((c) => Math.max(0, ...L1(c).ev.map((m) => m.get(k)?.moves ?? 0)));
      return `${quantile(xs, 0.5).toFixed(1)}, ${quantile(xs, 0.9).toFixed(1)}, ${quantile(xs, 0.99).toFixed(1)}, ${Math.max(0, ...xs).toFixed(1)}`;
    };
    const at11 = h.list.map((c) => Math.max(0, ...L1(c).ev.map((m) => m.get(D.windowGames + 1)?.moves ?? 0)));
    const res = h.list.map((c) => Math.max(0, ...L1(c).ev.map((m) => m.get(30)?.results ?? 0)));
    say(`| ${h.name} (${h.list.length}) | ${quantile(at11, 0.5).toFixed(1)}, ${quantile(at11, 0.9).toFixed(1)}, ${quantile(at11, 0.99).toFixed(1)}, ${Math.max(0, ...at11).toFixed(1)} | ${cell(20)} | ${cell(30)} | ${cell(40)} | ${quantile(res, 0.5).toFixed(1)}, ${quantile(res, 0.9).toFixed(1)}, ${Math.max(0, ...res).toFixed(1)} |`);
  }
  say();
  say("## Honest players reviewed per 1,000 (95% range), within all their games read");
  say();
  say(`| The slow total | ${honest.map((h) => `${h.name} (${h.list.length})`).join(" | ")} |`);
  say(`| --- | ${honest.map(() => "---").join(" | ")} |`);
  for (const v of vs) {
    say(`| ${v.name} | ${honest.map((h) => {
      const k = h.list.filter((c) => firstReview(L1(c), v) !== null).length;
      return per1000(k, h.list.length);
    }).join(" | ")} |`);
  }
  say();
  // ---- Engine users planted on the players at random: reviewed within 10, 20, 30 games ----
  const base = careers.filter((c) => c.set === "R");
  const kinds = KINDS.filter((k) => /engine on (20|30|40)% of moves$/.test(k.name) || k.name === "another engine on 30% of moves" || k.name === "engine on every move");
  const horizons = [10, 20, 30];
  for (const gain of [0, 200, 400]) {
    say(`## Engine users planted on the players at random: reviewed within ${horizons.join(" / ")} games${gain ? ` (results simulated: they play ${gain} points above the rating they started at)` : " (their results the honest player's own: the moves alone)"}`);
    say();
    say(`| The slow total | ${kinds.map((k) => k.name).join(" | ")} |`);
    say(`| --- | ${kinds.map(() => "---").join(" | ")} |`);
    const reads = kinds.map((kind, ki) => base.map((c, ci) => {
      // (The first 30 games: the horizons read.)
      const games = plantedInputs(c, kind, 7000 + 31 * ci + ki).slice(0, horizons.at(-1)!);
      return L1(gain ? withResults(games, gain, 9000 + 17 * ci + ki) : games);
    }));
    for (const v of vs) {
      if (gain && !v.share && v !== OFF) continue;
      say(`| ${v.name} | ${reads.map((ls) => {
        const first = ls.map((l) => firstReview(l, v));
        return horizons.map((h) => `${Math.round((100 * within(first, h)) / ls.length)}%`).join(" / ");
      }).join(" | ")} |`);
    }
    say();
  }
  // ---- Lichess's marked players: their real moves and results ----
  const marked = careers.filter((c) => c.set === "M");
  if (marked.length) {
    const up = (c: Career) => {
      let pts = 0;
      let e = 0;
      let va = 0;
      for (const g of c.inputs) {
        if (g.score === null || g.rating === null || g.opp === null) continue;
        const x = 1 / (1 + 10 ** ((g.opp - g.rating) / 400));
        pts += g.score;
        e += x;
        va += x * (1 - x);
      }
      return va > 0 && (pts - e) / Math.sqrt(va) >= 2;
    };
    const groups = [
      { name: `all (${marked.length})`, list: marked },
      { name: `results far above their rating (${marked.filter(up).length})`, list: marked.filter(up) },
    ];
    say("## Players Lichess marked: reviewed within 10 / 20 / 30 games (their real moves and results)");
    say();
    say(`| The slow total | ${groups.map((g) => g.name).join(" | ")} |`);
    say(`| --- | ${groups.map(() => "---").join(" | ")} |`);
    for (const v of vs)
      say(`| ${v.name} | ${groups.map((g) => {
        const first = g.list.map((c) => firstReview(L1(c.inputs), v));
        return horizons.map((h) => `${within(first, h)}`).join(" / ");
      }).join(" | ")} |`);
    say();
  }
  // ---- The #1157 review's S4: improvers by climb, as #1157 reads them (no slow total) ----
  say("## Improvers as #1157 reads them (an anchored game at the top of their rating for a review), by climb");
  say();
  for (const [name, list] of [
    [`climbed ${STEEP} or more within 50 games`, careers.filter((c) => (c.set === "I" || c.set === "S") && c.climb >= STEEP)],
    [`climbed past ${A.growth} and under ${STEEP}`, careers.filter((c) => (c.set === "I" || c.set === "S") && c.climb < STEEP)],
  ] as const) {
    const first = list.map((c) => firstReview(L1(c.inputs), OFF));
    const anchored = list.reduce((t, c) => t + c.inputs.filter((g) => duelGameAnchored(g, D)).length, 0);
    const runMax = list.map((c) => Math.max(0, ...c.inputs.map((_, t) => duelLevel(c.inputs.slice(0, t + 1), c.inputs[t]!.rating, c.inputs[t]!.at + 1000, settingsOf(OFF)).signals.reviewEvidence)));
    say(`- ${list.length} players who ${name} (${list.reduce((t, c) => t + c.inputs.length, 0)} games, ${anchored} anchored; their climb's median ${median(list.map((c) => c.climb))}, highest ${Math.max(0, ...list.map((c) => c.climb))}): reviewed ${within(first, 999)} (per 1,000 and its 95% range: ${per1000(within(first, 999), list.length)}); their highest run over the games a review reads ${Math.max(0, ...runMax).toFixed(1)}, median ${median(runMax).toFixed(1)}.`);
  }
  say();
  // ---- The proof of the lean read: duelLevel itself on a sample, for the variants asked ----
  const proof = process.env.SLOW_PROVE ? vs.filter((v) => v !== OFF && !v.share) : [];
  for (const v of proof) {
    const sample = [...honest.flatMap((h) => h.list)].filter((_, i) => i % 3 === 0);
    const bad = sample.filter((c) => firstReviewFull(c, v) !== firstReview(L1(c), v)).length;
    say(`Proof (${v.name}): duelLevel itself agrees with this read on ${sample.length - bad} of ${sample.length} careers.`);
    // (At watch or review, by duelLevel itself: a watch only sends their new games to the deep check first.)
    const watched = (list: DuelGameInput[][], d: DuelSettings) => list.filter((c) => c.some((_, t) => duelLevel(c.slice(0, t + 1), c[t]!.rating, c[t]!.at + 1000, d).level !== "none")).length;
    say(`At watch or review any time in their games, today → ${v.name}: ${honest.slice(0, 4).map((h) => `${h.name} ${watched(h.list, settingsOf(OFF))} → ${watched(h.list, settingsOf(v))} of ${h.list.length}`).join("; ")}.`);
  }
  mkdirSync(DIR, { recursive: true });
  writeFileSync(DIR + "read.md", L.join("\n") + "\n");
}

if (process.argv[1]?.endsWith("slow.ts")) {
  const cmd = process.argv[2];
  if (cmd === "plan") await plan(process.argv[3] ?? ".");
  else if (cmd === "judge") await judge();
  else if (cmd === "read") read(process.argv[3] ?? ".");
  else console.log("plan <dir> | judge | read <dir>");
}
