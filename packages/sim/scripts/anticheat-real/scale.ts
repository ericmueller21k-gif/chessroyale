/**
 * Fair play on real games at scale (Dec 2; the director's brief `notes/briefs/anticheat-real-games-scale.md`): 5,000+ clean players at
 * random over 30 games, 1,000+ improvers read anchored and at the top of their rating (both reads, #1157), 1,000 new accounts, 500+
 * players of HunChess's 1+1 bullet, and every marked player labeled, through the game's own judge, Maia's pricing and duelLevel, on
 * GitHub's 40 runners. The same pipeline as judge.ts and anchored.ts, at 20 times the size.
 *
 * Privacy (the #1155 rules, docs/decisions/2026-12-02-anticheat-real-games-fixes.md, made stricter here): nothing committed or uploaded
 * holds a name, a game id, a time or a label. Batches run from a throwaway branch, never a PR's. Everything a runner uploads is sealed
 * (seal.ts) under this run's public key (`SCALE_PUB` in the batch's env); the private key stays in the cache. The plan a judging run reads
 * (committed on the throwaway branch only) names each side by its place in the month's public file (the range and the game's place among
 * the range's kept games, a 16-bit check of its moves), its side, the level and an anchored side's top: no names, ids, times, moves or
 * labels. The cache (`packages/sim/data/anticheat-real/<month>/scale/`) is never committed.
 *
 *   npx tsx packages/sim/scripts/anticheat-real/scale.ts keys               # prints SCALE_PUB=… for the batch's env
 *   (batch.yml) job=packages/sim/scripts/anticheat-real/scale.ts args=scan env=SCALE_PUB=…, 40 runners × 4
 *   npx tsx packages/sim/scripts/anticheat-real/scale.ts index <dir>        # pass 1's report artifact, unzipped → the cache (rows.jsonl.gz)
 *   npx tsx packages/sim/scripts/anticheat-real/scale.ts cands              # each set's candidates (cands.json)
 *   npx tsx packages/sim/scripts/anticheat-real/scale.ts labels             # Lichess's labels: the sets' candidates first, then the rest
 *   npx tsx packages/sim/scripts/anticheat-real/scale.ts plan <run> [retry] # a run's plan (git add -f on the throwaway branch)
 *   (batch.yml) … args="judge <run>" env=SCALE_PUB=…, 40 runners × 4
 *   npx tsx packages/sim/scripts/anticheat-real/scale.ts collect <run> <dir> # pass 2's report artifact → the cache
 *   npx tsx packages/sim/scripts/anticheat-real/scale.ts read [tag]         # the numbers (tables-<tag>.md and read-<tag>.json in the cache)
 *   READ_PART=i/4 npx tsx …/scale.ts read <tag>, i = 0 to 3; then tables <tag>  # the same, one process a core (read-<tag>.p<i>of4.json)
 *   READ_BARS=7/11/14 … read <tag>                                       # the same at other bars (a proposal's catch)
 */
import { spawnSync } from "node:child_process";
import { appendFileSync, createReadStream, createWriteStream, existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { createInterface } from "node:readline";
import { tmpdir } from "node:os";
import { createGunzip, createGzip, gunzipSync, gzipSync } from "node:zlib";
import { DEFAULT_SETTINGS, FAIRPLAY, RANKED_1V1, glickoUpdate } from "@chessroyale/core";
import {
  DUEL_TIMING_PARTS,
  duelAnchor,
  duelFastGame,
  duelGameAnchored,
  duelLevel,
  duelMixture,
  duelRatios,
  duelSkip,
  duelTiming,
  type DuelGameInput,
  type DuelMove,
} from "@chessroyale/anticheat";
import { HumanUciEngine, type UciEngine } from "@chessroyale/chess";
import { createNodeEngine } from "@chessroyale/chess/node";
import { maiaProcess } from "../../src/maia-process.ts";
import { CACHE, MONTH, ROOT, fnv1a, groupOf, sampled, speedOf, splitOf, type GameRec, type Group, type Speed } from "./common.ts";
import { BANDS, bandOf, judgeSide, toUci, type Judged, type Side } from "./judge.ts";
import type { Label } from "./labels.ts";
import { BULLET_11, CHUNK, chunkGames, fileSize } from "./scan.ts";
import { KINDS, allMoves, gameInput, planted, ranked, replaced, replay, standout, type Player } from "./analyze.ts";
import { makeKeys, Sealed, sealedFiles, unseal } from "./seal.ts";
import { mean, median, per1000, quantile, sd } from "./stats.ts";

const D = FAIRPLAY.duel;
// READ_BARS=one/two/run reads at other bars (the fast path's one game and two in a row, the run's review), for this process only: what a
// proposed bar would catch. Every number the read writes is then at those bars.
if (process.env.READ_BARS) {
  const fields = process.env.READ_BARS.split("/");
  const bars = fields.map(Number);
  if (fields.length !== 3 || !fields.every((f) => /^\d+(\.\d+)?$/.test(f)) || !bars.every((b) => b > 0)) throw new Error(`READ_BARS is one/two/run, three numbers: ${process.env.READ_BARS}`);
  const [one, two, review] = bars as [number, number, number];
  Object.assign(D.fast as { one: number; two: number }, { one, two });
  Object.assign(D.levels as { review: number }, { review });
}
const A = D.human.anchor;
const R = RANKED_1V1.rating;
const DIR = process.env.SCALE_DIR ?? CACHE + "scale/";
const BATCH = ROOT + "packages/sim/data/anticheat-real-batch/";
const OUT = ROOT + "reports/anticheat-scale/";
const MONTH_START = Date.parse(`${MONTH}-01T00:00:00Z`);
const num = (k: string, d: number) => Number(process.env[k] ?? d);
/** The sets' sizes: clean players a rating band and titled (R), new accounts (N), improvers (I), 1+1 bullet players (B). */
const R_PER_BAND = num("R_PER_BAND", 850);
const R_TITLED = num("R_TITLED", 400);
const N_MAX = num("N_MAX", 1000);
const I_MAX = num("I_MAX", 1100);
const B_MAX = num("B_MAX", 600);
/** Games read: 30 a clean player (games 51 to 80 for an improver), a marked player's first 12. */
const GAMES = 30;
const I_NEED = 80;
const M_GAMES = 12;
const M_MIN = 10;

const pub = (): string => {
  const p = process.env.SCALE_PUB;
  if (!p) throw new Error("SCALE_PUB is not set");
  return p;
};
const shardOf = (): [number, number] => (process.env.SHARD ?? "0/1").split("/").map(Number) as [number, number];
const sleep = (s: number) => new Promise((r) => setTimeout(r, s * 1000));

// ---------------- Pass 1 (Actions): every sampled player's games, where they are in the file ----------------

/** A sampled player's game: time (UTC s), clock, their rating before it, the opponent's, their score, their side (0 White), the range, the place, a 16-bit check of the moves. */
type Row = [number, string, number, number, number, 0 | 1, number, number, number];
const checkOf = (san: string): number => fnv1a(san) & 0xffff;

async function scan(): Promise<void> {
  const [k, n] = shardOf();
  mkdirSync(OUT, { recursive: true });
  const size = fileSize();
  const chunks = Math.ceil(size / CHUNK);
  const out = new Sealed(OUT + `scan-${k}.sealed`, pub());
  for (let c = k; c < chunks; c += n) {
    for (let attempt = 0; ; attempt++) {
      const rows: Record<string, Row[]> = {};
      const titles: Record<string, string> = {};
      const add = (name: string, title: string, row: Row) => {
        if (!sampled(name) && !title) return;
        const key = name.toLowerCase();
        (rows[key] ??= []).push(row);
        if (title) titles[key] = title;
      };
      try {
        const reader = await chunkGames(
          c,
          size,
          tmpdir() + `/scale-raw-${k}.zst`,
          (r: GameRec, at: number) => {
            const x = checkOf(r[11]);
            add(r[3], r[7], [r[1], r[2], r[5], r[6], r[9], 0, c, at, x]);
            add(r[4], r[8], [r[1], r[2], r[6], r[5], 1 - r[9], 1, c, at, x]);
          },
          true,
        );
        out.line(JSON.stringify({ c, chunks, kept: reader.kept, rows, titles }));
        console.log(`shard ${k}/${n}: range ${c} of ${chunks}, ${reader.kept} kept, ${Object.keys(rows).length} players`);
        break;
      } catch (e) {
        console.error(`range ${c}: ${String(e)}`);
        if (attempt >= 2) throw e;
      }
    }
  }
  process.exit(0);
}

/** `index <dir>`: pass 1's sealed rows → rows.jsonl.gz, a line a player: [key, title, rows in time order]. Every range once. */
async function index(dir: string): Promise<void> {
  const by = new Map<string, Row[]>();
  const titles = new Map<string, string>();
  const seen = new Set<number>();
  let chunks = 0;
  let kept = 0;
  for (const f of sealedFiles(dir, "scan-"))
    for (const l of unseal(f, DIR + "key.pem")) {
      const o = JSON.parse(l) as { c: number; chunks: number; kept: number; rows: Record<string, Row[]>; titles: Record<string, string> };
      chunks = o.chunks;
      if (seen.has(o.c)) continue;
      seen.add(o.c);
      kept += o.kept;
      for (const [key, rs] of Object.entries(o.rows)) {
        const a = by.get(key);
        if (a) a.push(...rs);
        else by.set(key, rs);
      }
      for (const [key, t] of Object.entries(o.titles)) titles.set(key, t);
    }
  if (seen.size !== chunks && !process.env.SCALE_TEST) throw new Error(`pass 1 read ${seen.size} of ${chunks} ranges`);
  // (Written in pieces: the whole is past a string's limit.)
  const gz = createGzip({ level: 6 });
  const ws = createWriteStream(DIR + "rows.jsonl.gz");
  gz.pipe(ws);
  for (const [key, rs] of by) {
    rs.sort((a, b) => a[0] - b[0] || a[6] - b[6] || a[7] - b[7]);
    if (!gz.write(JSON.stringify([key, titles.get(key) ?? "", rs]) + "\n")) await new Promise((r) => gz.once("drain", r));
  }
  await new Promise<void>((r) => {
    ws.on("finish", () => r());
    gz.end();
  });
  console.log(`pass 1: ${chunks} ranges, ${kept} games kept, ${by.size} players (titled ${titles.size})`);
}

async function* players(): AsyncGenerator<{ key: string; title: string; rows: Row[] }> {
  const rl = createInterface({ input: createReadStream(DIR + "rows.jsonl.gz").pipe(createGunzip()), crlfDelay: Infinity });
  for await (const l of rl) {
    if (!l) continue;
    const [key, title, rows] = JSON.parse(l) as [string, string, Row[]];
    yield { key, title, rows };
  }
}

/** A player's games in their main speed (the most games: blitz, rapid, 2+1 bullet; as judge.ts) and their 1+1 games, each in time order. */
function seqs(rows: Row[]): { main: Row[]; speed: Speed; b11: Row[] } {
  const per: Record<Speed, Row[]> = { blitz: [], rapid: [], bullet: [] };
  const b11: Row[] = [];
  for (const r of rows) {
    if (r[1] === BULLET_11) b11.push(r);
    else {
      const s = speedOf(r[1]);
      if (s) per[s].push(r);
    }
  }
  const speed = (["blitz", "rapid", "bullet"] as const).reduce((a, s) => (per[s].length > per[a].length ? s : a), "blitz" as Speed);
  return { main: per[speed], speed, b11 };
}

/** The biggest climb past `A.growth` within `A.games` games over games 51 to 80 (an improver: the anchor holds them down). */
const climbOf = (main: Row[]): number =>
  main.length < I_NEED ? -Infinity : Math.max(...main.slice(I_NEED - GAMES, I_NEED).map((r, j) => r[2] - main[I_NEED - GAMES + j - A.games]![2]));
const titledOf = (t: string) => !!t && t !== "LM" && t !== "BOT";

// ---------------- Candidates and labels (local) ----------------

type SetName = "R" | "N" | "I" | "B" | "M" | "MB";
interface Cands {
  /** R by band (titled apart), in a fixed random order; N, I, B the same; `rest`: everyone else with 10+ games, for the marked. */
  R: string[][];
  T: string[];
  N: string[];
  I: string[];
  B: string[];
  rest: string[];
  /** Players with 30+ games in their main speed by band (the population the R sample stands for). */
  pop: number[];
}

async function cands(): Promise<void> {
  const c: Cands = { R: BANDS.slice(0, -1).map(() => []), T: [], N: [], I: [], B: [], rest: [], pop: BANDS.slice(0, -1).map(() => 0) };
  const order = (tag: string) => (a: string, b: string) => fnv1a(a + tag) - fnv1a(b + tag);
  let all = 0;
  for await (const p of players()) {
    all++;
    const { main, b11 } = seqs(p.rows);
    let any = false;
    if (main.length >= GAMES) {
      any = true;
      if (titledOf(p.title)) c.T.push(p.key);
      else {
        const b = bandOf(median(main.slice(0, GAMES).map((r) => r[2])));
        c.R[b]!.push(p.key);
        c.pop[b]!++;
      }
      // (A new account's first game in a speed is at Lichess's start, 1500: the candidates; the labels' creation date decides.)
      if (main[0]![2] === 1500) c.N.push(p.key);
      if (climbOf(main) > A.growth) c.I.push(p.key);
    }
    if (b11.length >= GAMES) {
      any = true;
      c.B.push(p.key);
    }
    if (!any && (main.length >= M_MIN || b11.length >= M_MIN)) c.rest.push(p.key);
  }
  for (const b of c.R) b.sort(order("#pick"));
  c.T.sort(order("#pick"));
  c.N.sort(order("#new"));
  c.I.sort(order("#anchored"));
  c.B.sort(order("#bullet"));
  c.rest.sort(order("#order"));
  writeFileSync(DIR + "cands.json", JSON.stringify(c));
  console.log(
    `${all} players; 30+ games in their main speed by band ${c.R.map((b) => b.length).join(" / ")}, titled ${c.T.length}; new-account candidates ${c.N.length}; improvers ${c.I.length}; 1+1 with 30+ ${c.B.length}; the rest with 10+ ${c.rest.length}`,
  );
}

/** The players asked about, in order: each set's candidates (a margin over its size for the marked and closed), then everyone else. */
function labelOrder(c: Cands): string[] {
  const m = (n: number) => Math.ceil(n * 1.08);
  const first = [
    ...c.R.flatMap((b) => b.slice(0, m(R_PER_BAND))),
    ...c.T.slice(0, m(R_TITLED)),
    ...c.I.slice(0, num("I_LABEL", 2600)),
    ...c.B.slice(0, m(B_MAX)),
    ...c.N.slice(0, num("N_LABEL", 2400)),
  ];
  const rest = [...c.R.flatMap((b) => b.slice(m(R_PER_BAND))), ...c.T.slice(m(R_TITLED)), ...c.N, ...c.I, ...c.B, ...c.rest].sort(
    (a, b) => fnv1a(a + "#order") - fnv1a(b + "#order"),
  );
  return [...new Set([...first, ...rest])].slice(0, num("LABEL_MAX", 1e9));
}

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

/**
 * `labels`: Lichess's public account data (marked, closed, last seen, created) within its API's terms: 300 ids a request, one request at a
 * time, `GAP_S` (45) seconds apart (about 4,000 players in 10 minutes, under the 10,000 it allows a signed-in user), a full minute's
 * wait after a 429 and the gap doubled. Resumable (labels.json).
 */
async function labels(): Promise<void> {
  const c = JSON.parse(readFileSync(DIR + "cands.json", "utf8")) as Cands;
  const file = DIR + "labels.json";
  const got: Record<string, Label> = existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : {};
  const todo = labelOrder(c).filter((k) => !got[k]);
  let gap = num("GAP_S", 45);
  console.log(`${Object.keys(got).length} labeled, ${todo.length} to ask about (${Math.ceil(todo.length / 300)} requests, one every ${gap} s)`);
  for (let i = 0; i < todo.length; ) {
    const ids = todo.slice(i, i + 300);
    const r = ask(ids);
    if (r.status === 429) {
      gap = Math.min(300, gap * 2);
      console.log(`429: a minute's wait, then one request every ${gap} s`);
      await sleep(60);
      continue;
    }
    if (r.status !== 200) {
      console.log(`status ${r.status}: waiting ${gap} s`);
      await sleep(gap);
      continue;
    }
    const us = JSON.parse(r.body) as { id: string; tosViolation?: boolean; disabled?: boolean; closed?: boolean; seenAt?: number; createdAt?: number; title?: string }[];
    const seen = new Set<string>();
    for (const u of us) {
      seen.add(u.id);
      got[u.id] = { tos: !!u.tosViolation, disabled: !!(u.disabled || u.closed), seen: u.seenAt ?? null, created: u.createdAt ?? null, title: u.title ?? "", perfs: {} };
    }
    for (const id of ids) if (!seen.has(id)) got[id] = { tos: false, disabled: false, seen: null, created: null, title: "", perfs: {}, missing: true };
    i += ids.length;
    writeFileSync(file + ".tmp", JSON.stringify(got));
    spawnSync("mv", [file + ".tmp", file]);
    const v = Object.values(got);
    console.log(`${new Date().toISOString().slice(11, 19)} ${v.length} labeled: marked ${v.filter((l) => l.tos).length}, closed ${v.filter((l) => l.disabled).length}, missing ${v.filter((l) => l.missing).length}`);
    if (i < todo.length) await sleep(gap);
  }
}

// ---------------- The plan (local) ----------------

/** A planned side as the cache keeps it (the plan file holds only i, the shard, the range, the place, the check, the side, the level and the top). */
interface Full {
  i: number;
  run: string;
  key: string;
  sets: SetName[];
  /** Its place in each set's sequence (games 0..29; an improver's 50..79). */
  n: Partial<Record<SetName, number>>;
  at: number;
  tc: string;
  side: "w" | "b";
  rating: number;
  opp: number;
  score: number;
  then: number | null;
  level: number;
  above: boolean;
  rd: number;
  top?: number;
  topAbove?: boolean;
  c: number;
  o: number;
  x: number;
}
type Want = Omit<Full, "i" | "run">;

/** A sequence's sides: games `from` to `to` − 1, the level as the game reads it (anchored: their rating 50 games before), a new account's deviation narrowing game by game. */
function sidesOf(key: string, list: Row[], isNew: boolean, from: number, to: number, anchored: boolean, set: SetName): Want[] {
  const out: Want[] = [];
  let rd: number = isNew ? R.startRd : R.minRd;
  for (let n = 0; n < Math.min(to, list.length); n++) {
    const r = list[n]!;
    if (n >= from) {
      const then = anchored && n >= A.games ? list[n - A.games]![2] : null;
      const a = duelAnchor({ r: r[2], rd }, then === null ? null : { r: then, rd: R.minRd });
      const anch = then !== null && !a.above && duelGameAnchored({ level: a.level, rating: r[2], rd }, D);
      const top = anch ? duelAnchor({ r: r[2], rd }, null) : null;
      out.push({
        key,
        sets: [set],
        n: { [set]: n },
        at: r[0],
        tc: r[1],
        side: r[5] === 0 ? "w" : "b",
        rating: r[2],
        opp: r[3],
        score: r[4],
        then,
        level: a.level,
        above: a.above,
        rd,
        ...(top ? { top: top.level, topAbove: top.above } : {}),
        c: r[6],
        o: r[7],
        x: r[8],
      });
    }
    if (isNew) rd = glickoUpdate({ rating: r[2], rd }, { rating: r[3], rd: R.minRd }, r[4]).rd;
  }
  return out;
}

/** Every set's sides from the labels so far, by player (R, N, I, B: clean; M, MB: marked), and what each set expects of each player. */
async function wanted(): Promise<{ by: Map<string, Want[]>; expect: Record<string, number>; counts: Record<string, number> }> {
  const c = JSON.parse(readFileSync(DIR + "cands.json", "utf8")) as Cands;
  const lab = JSON.parse(readFileSync(DIR + "labels.json", "utf8")) as Record<string, Label>;
  const g = (k: string): Group | null => groupOf(lab[k]);
  const take = (list: string[], n: number) => list.filter((k) => g(k) === "clean").slice(0, n);
  const pickR = new Set([...c.R.flatMap((b) => take(b, R_PER_BAND)), ...take(c.T, R_TITLED)]);
  const pickB = new Set(take(c.B, B_MAX));
  const candN = new Set(c.N.filter((k) => g(k) === "clean" && (lab[k]!.created ?? 0) >= MONTH_START));
  const candI = new Set(c.I.filter((k) => g(k) === "clean"));
  const marked = new Set(Object.keys(lab).filter((k) => g(k) === "gone" || g(k) === "marked"));
  const by = new Map<string, Want[]>();
  const expect: Record<string, number> = {};
  const counts: Record<string, number> = { R: 0, N: 0, I: 0, B: 0, M: 0, MB: 0 };
  const nOrder = [...candN].sort((a, b) => fnv1a(a + "#new") - fnv1a(b + "#new"));
  const pickN = new Set<string>();
  const iOrder = [...candI].sort((a, b) => fnv1a(a + "#anchored") - fnv1a(b + "#anchored"));
  const pickI = new Set<string>();
  const seqOf = new Map<string, ReturnType<typeof seqs>>();
  for await (const p of players())
    if (pickR.has(p.key) || pickB.has(p.key) || candN.has(p.key) || candI.has(p.key) || marked.has(p.key)) seqOf.set(p.key, seqs(p.rows));
  for (const k of nOrder) if (pickN.size < N_MAX && (seqOf.get(k)?.main.length ?? 0) >= GAMES) pickN.add(k);
  for (const k of iOrder) {
    if (pickI.size >= I_MAX) break;
    const s = seqOf.get(k);
    if (!s) continue;
    const isNew = (lab[k]?.created ?? 0) >= MONTH_START;
    if (sidesOf(k, s.main, isNew, I_NEED - GAMES, I_NEED, true, "I").some((x) => typeof x.top === "number")) pickI.add(k);
  }
  const add = (key: string, set: SetName, ws: Want[]) => {
    if (!ws.length) return;
    let a = by.get(key);
    if (!a) by.set(key, (a = []));
    for (const w of ws) {
      const same = a.find((x) => x.c === w.c && x.o === w.o && x.side === w.side);
      if (same) {
        // (The same game in two sets: its level is the same, as both read it from the rating alone.)
        if (same.level !== w.level) throw new Error(`a side in two sets at two levels (${set})`);
        same.sets.push(set);
        same.n[set] = w.n[set];
      } else a.push(w);
    }
    expect[`${key}|${set}`] = ws.length;
    counts[set]!++;
  };
  for (const [k, s] of seqOf) {
    const isNew = (lab[k]?.created ?? 0) >= MONTH_START;
    if (pickR.has(k)) add(k, "R", sidesOf(k, s.main, isNew, 0, GAMES, false, "R"));
    if (pickN.has(k)) add(k, "N", sidesOf(k, s.main, isNew, 0, GAMES, false, "N"));
    if (pickI.has(k)) add(k, "I", sidesOf(k, s.main, isNew, I_NEED - GAMES, I_NEED, true, "I"));
    if (pickB.has(k)) add(k, "B", sidesOf(k, s.b11, isNew, 0, GAMES, false, "B"));
    if (marked.has(k)) {
      if (s.main.length >= M_MIN) add(k, "M", sidesOf(k, s.main, isNew, 0, M_GAMES, false, "M"));
      if (s.b11.length >= M_MIN) add(k, "MB", sidesOf(k, s.b11, isNew, 0, M_GAMES, false, "MB"));
    }
  }
  return { by, expect, counts };
}

/**
 * `plan <run> [retry]`: the sides not planned before (retry: also those planned and never collected), players whole, the improvers, new
 * accounts, bullet and marked players first, then the random clean players in their fixed order, up to RUN_SIDES; cut into SHARDS
 * shards by the file's order (each shard reads one to three of the month's ranges). Writes the plan file (BATCH/scale-<run>.json.gz: no
 * names, ids, times, moves or labels) and the cache's full plan.
 */
async function plan(run: string, retry: boolean): Promise<void> {
  const shards = num("SHARDS", 160);
  const max = num("RUN_SIDES", 128_000);
  const { by, expect, counts } = await wanted();
  const plannedFile = DIR + "planned.json";
  const planned: Record<string, string> = existsSync(plannedFile) ? JSON.parse(readFileSync(plannedFile, "utf8")) : {};
  const collected = collectedIds();
  const idOf = (w: Want) => `${w.key}|${w.c}|${w.o}|${w.side}`;
  const open = (w: Want) => !planned[idOf(w)] || (retry && !collected.has(planned[idOf(w)]!));
  const rank = (ws: Want[]) => {
    const sets = new Set(ws.flatMap((w) => w.sets));
    return sets.has("I") ? 0 : sets.has("N") ? 1 : sets.has("B") ? 2 : sets.has("M") || sets.has("MB") ? 3 : 4;
  };
  const units = [...by.entries()]
    .map(([key, ws]) => ({ key, ws: ws.filter(open) }))
    .filter((u) => u.ws.length)
    .sort((a, b) => rank(a.ws) - rank(b.ws) || fnv1a(a.key + "#pick") - fnv1a(b.key + "#pick"));
  const take: Want[] = [];
  for (const u of units) {
    if (take.length + u.ws.length > max) break;
    take.push(...u.ws);
  }
  take.sort((a, b) => a.c - b.c || a.o - b.o || (a.side === "w" ? 0 : 1) - (b.side === "w" ? 0 : 1));
  const full: Full[] = take.map((w, i) => ({ ...w, i, run }));
  const per = Math.ceil(full.length / shards);
  const rows = full.map((f) => [f.i, Math.floor(f.i / per), f.c, f.o, f.x, f.side === "w" ? 0 : 1, f.level, f.top ?? null]);
  mkdirSync(BATCH, { recursive: true });
  writeFileSync(BATCH + `scale-${run}.json.gz`, gzipSync(JSON.stringify({ run, shards, sides: rows })));
  writeFileSync(DIR + `plan-${run}.json`, JSON.stringify(full));
  for (const f of full) planned[idOf(f)] = `${run}:${f.i}`;
  writeFileSync(plannedFile, JSON.stringify(planned));
  writeFileSync(DIR + "expect.json", JSON.stringify(expect));
  const tally: Record<string, number> = {};
  for (const f of full) for (const s of f.sets) tally[s] = (tally[s] ?? 0) + 1;
  const chunksPer = Array.from({ length: shards }, (_, s) => new Set(full.filter((f) => Math.floor(f.i / per) === s).map((f) => f.c)).size);
  console.log(`players by set (all labeled so far): ${JSON.stringify(counts)}`);
  console.log(`plan ${run}: ${full.length} sides (${full.filter((f) => typeof f.top === "number").length} anchored, priced twice), by set ${JSON.stringify(tally)}; ${shards} shards of up to ${per}, ranges a shard: max ${Math.max(...chunksPer)}, mean ${mean(chunksPer).toFixed(1)}; open sides left ${units.reduce((t, u) => t + u.ws.length, 0) - full.length}`);
}

// ---------------- Pass 2 (Actions): a shard's ranges read, its planned sides judged and priced ----------------

async function judge(run: string): Promise<void> {
  const [k, n] = shardOf();
  const t0 = Date.now();
  const stopAt = t0 + num("SCALE_STOP_MIN", 270) * 60_000;
  mkdirSync(OUT, { recursive: true });
  const p = JSON.parse(gunzipSync(readFileSync(BATCH + `scale-${run}.json.gz`)).toString("utf8")) as { shards: number; sides: [number, number, number, number, number, 0 | 1, number, number | null][] };
  if (p.shards !== n) throw new Error(`the plan is for ${p.shards} shards, this run has ${n}`);
  const mine = p.sides.filter((s) => s[1] === k);
  const byChunk = new Map<number, Map<number, typeof mine>>();
  for (const s of mine) {
    let m = byChunk.get(s[2]);
    if (!m) byChunk.set(s[2], (m = new Map()));
    const a = m.get(s[3]);
    if (a) a.push(s);
    else m.set(s[3], [s]);
  }
  const out = new Sealed(OUT + `judge-${run}-${k}.sealed`, pub());
  const size = fileSize();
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
  const left: number[] = [];
  for (const [c, want] of [...byChunk].sort((a, b) => a[0] - b[0])) {
    if (Date.now() > stopAt) {
      for (const ss of want.values()) left.push(...ss.map((x) => x[0]));
      continue;
    }
    const found: { s: (typeof mine)[number]; moves: string[]; think: number[]; clock: number[]; term: string }[] = [];
    for (let attempt = 0; ; attempt++) {
      found.length = 0;
      try {
        await chunkGames(
          c,
          size,
          tmpdir() + `/scale-judge-${k}.zst`,
          (rec: GameRec, at: number) => {
            const ss = want.get(at);
            if (!ss) return;
            for (const x of ss) {
              if (checkOf(rec[11]) !== x[4]) {
                out.line(JSON.stringify({ i: x[0], error: "check" }));
                continue;
              }
              const uci = toUci(rec[11].split(" "));
              if (!uci) {
                out.line(JSON.stringify({ i: x[0], error: "moves" }));
                continue;
              }
              // (Think time and the clock before each ply, as judge.ts extract reads them.)
              const [base, inc] = rec[2].split("+").map(Number) as [number, number];
              const clk = rec[12];
              const think: number[] = [];
              const clock: number[] = [];
              for (let i = 0; i < clk.length; i++) {
                const before = i >= 2 ? clk[i - 2]! : base;
                clock.push(before);
                think.push(Math.max(0, Math.round((before - clk[i]! + (i >= 2 ? inc : 0)) * 1000)));
              }
              found.push({ s: x, moves: uci, think, clock, term: rec[10] });
            }
          },
          true,
        );
        break;
      } catch (e) {
        console.error(`range ${c}: ${String(e)}`);
        if (attempt >= 2) throw e;
      }
    }
    const got = new Set(found.map((f) => f.s[0]));
    for (const ss of want.values()) for (const x of ss) if (!got.has(x[0])) out.line(JSON.stringify({ i: x[0], error: "missing" }));
    for (const f of found) {
      if (Date.now() > stopAt) {
        left.push(f.s[0]);
        continue;
      }
      const side = f.s[5] === 0 ? "w" : "b";
      const plies: Judged[] = await judgeSide({ side, level: f.s[6], moves: f.moves }, engine, maiaReady, { ...(f.s[7] !== null ? { top: f.s[7] } : {}), keepMaia: false });
      out.line(JSON.stringify({ i: f.s[0], moves: f.moves, think: f.think, clock: f.clock, term: f.term, plies }));
      if (++done % 25 === 0) console.log(`shard ${k}/${n}: ${done} of ${mine.length} sides, ${((Date.now() - t0) / 60_000).toFixed(0)} min`);
    }
  }
  if (left.length) out.line(JSON.stringify({ stopped: true, left }));
  engine.close();
  (maia as HumanUciEngine | null)?.close();
  console.log(`shard ${k}/${n} done: ${done} of ${mine.length} sides judged, ${left.length} left at the time limit, ${((Date.now() - t0) / 60_000).toFixed(0)} min`);
  process.exit(0);
}

// ---------------- Collect (local): pass 2's sealed sides into the cache, by player bucket ----------------

const BUCKETS = 64;
// (FNV-1a's low bits follow the sample's own hash, so the sampled players fill 8 of the 64 buckets and the titled players the rest: uneven,
// and harmless, as a player's sides always share one. Kept as it is so the sides already collected stay where they are.)
const bucketOf = (key: string) => fnv1a(key + "#bucket") % BUCKETS;

function collectedIds(): Set<string> {
  const f = DIR + "collected.json";
  return new Set(existsSync(f) ? (JSON.parse(readFileSync(f, "utf8")) as string[]) : []);
}

function collect(run: string, dir: string): void {
  const full = JSON.parse(readFileSync(DIR + `plan-${run}.json`, "utf8")) as Full[];
  const done = collectedIds();
  mkdirSync(DIR + "sides/", { recursive: true });
  const buf = new Map<number, string[]>();
  const errors: Record<string, number> = {};
  let added = 0;
  let left = 0;
  for (const f of sealedFiles(dir, `judge-${run}-`))
    for (const l of unseal(f, DIR + "key.pem")) {
      const o = JSON.parse(l) as { i?: number; error?: string; stopped?: boolean; left?: number[] } & Record<string, unknown>;
      if (o.stopped) {
        left += o.left!.length;
        continue;
      }
      if (o.error) {
        errors[o.error] = (errors[o.error] ?? 0) + 1;
        continue;
      }
      const id = `${run}:${o.i}`;
      if (done.has(id)) continue;
      const p = full[o.i!]!;
      const side: Side & { sets: SetName[]; seqN: Partial<Record<SetName, number>> } = {
        key: p.key,
        group: "clean",
        split: splitOf(p.key),
        title: "",
        g: id,
        at: p.at,
        tc: p.tc,
        side: p.side,
        n: 0,
        rating: p.rating,
        opp: p.opp,
        score: p.score,
        then: p.then,
        level: p.level,
        above: p.above,
        rd: p.rd,
        ...(typeof p.top === "number" ? { top: p.top, topAbove: !!p.topAbove } : {}),
        moves: o.moves as string[],
        think: o.think as number[],
        clock: o.clock as number[],
        ev: null,
        term: o.term as string,
        sets: p.sets,
        seqN: p.n,
      };
      const b = bucketOf(p.key);
      let a = buf.get(b);
      if (!a) buf.set(b, (a = []));
      a.push(JSON.stringify({ side, plies: o.plies }));
      done.add(id);
      added++;
    }
  for (const [b, lines] of buf) appendFileSync(DIR + `sides/${b}.jsonl`, lines.join("\n") + "\n");
  writeFileSync(DIR + "collected.json", JSON.stringify([...done]));
  console.log(`collect ${run}: ${added} sides added (${done.size} in all), errors ${JSON.stringify(errors)}, left at the time limit ${left}, planned ${full.length}`);
}

// ---------------- The read (local) ----------------

type Stored = { side: Side & { sets: SetName[]; seqN: Partial<Record<SetName, number>> }; plies: Judged[] };
type Lv = { review: number | null; watch: number | null };

/** One player in one set, read: what every table needs (no names). */
interface Rec {
  set: SetName;
  group: Group;
  split: 0 | 1;
  band: number;
  speed: Speed;
  titled: boolean;
  isNew: boolean;
  rise: number;
  rating: number;
  /** Any game read past Maia's range (the player's "past the range" row), and all of them. */
  above: boolean;
  allAbove: boolean;
  games: number;
  watch: number | null;
  review: number | null;
  watchBy: string | null;
  reviewBy: string | null;
  fastMax: number;
  runMax: number;
  aboveMax: number | null;
  secondMax: number | null;
  secondRevMax: number | null;
  findsMax: number | null;
  timingMax: number;
  /** The slow total's highest (the run past the window, less what it allows an honest player: #1190), null while no run went past it. */
  slowMax: number | null;
  /** Each game's one-game evidence as a review reads it (12+ counted moves, within the range), and two in a row. */
  gameEv: number[];
  pairsRev: number[];
  pairsAll: number[];
  /** Plies past the book and theory, decided, counted and priced: summed over the games. */
  past: number;
  decided: number;
  counted: number;
  /** Timing's parts over their first 10 games (bullet's own clean numbers). */
  t10: Record<string, number | null> | null;
  standout?: "up" | "down" | "level";
  planted?: Record<string, Lv>;
  free?: Lv;
  prep?: Record<string, { anchored: Lv; free: Lv }>;
}

function readOne(set: SetName, list: Stored[], lab: Record<string, Label>, planting: boolean): Rec {
  const key = list[0]!.side.key;
  const games = list.map((x) => ({ side: x.side, judged: x.plies }));
  const inputs = games.map((g) => gameInput(g.side, allMoves(g.side, g.judged)));
  const r = replay(inputs);
  let secondMax: number | null = null;
  let secondRevMax: number | null = null;
  let findsMax: number | null = null;
  let timingMax = 0;
  let slowMax: number | null = null;
  let watchBy: string | null = null;
  let reviewBy: string | null = null;
  for (let k = 0; k < inputs.length; k++) {
    const v = duelLevel(inputs.slice(0, k + 1), inputs[k]!.rating, inputs[k]!.at + 1000);
    const g = v.signals;
    if (g.solid >= D.minGames) {
      secondMax = Math.max(secondMax ?? 0, g.second.evidence);
      secondRevMax = Math.max(secondRevMax ?? 0, g.second.reviewEvidence);
      if (g.rareFinds.expected >= D.finds.minExpected && g.rareFinds.z !== null) findsMax = Math.max(findsMax ?? -Infinity, g.rareFinds.z);
    }
    timingMax = Math.max(timingMax, g.timing.score);
    if (g.slow) slowMax = Math.max(slowMax ?? -Infinity, g.slow.total);
    // (The slow total reads as "games", the run going on past the window: named here when the run went past it.)
    const strong = (g as { strongest?: { by: string } | null }).strongest?.by ?? "other";
    const by = strong === "games" && g.slow ? "the slow total" : strong;
    if (v.level !== "none" && watchBy === null) watchBy = by;
    if (v.level === "review" && reviewBy === null) reviewBy = by;
  }
  const gameEv: number[] = [];
  for (const gi of inputs) {
    const f = duelFastGame(gi);
    if (!f.above && f.counted >= D.fast.minCounted) gameEv.push(f.evidence);
  }
  const pairsRev: number[] = [];
  const pairsAll: number[] = [];
  for (let k = 0; k + 1 < inputs.length; k++) {
    const rs = [...duelRatios(inputs[k + 1]!), ...duelRatios(inputs[k]!)];
    const rev = rs.filter((x) => !x.above && !x.anchored);
    if (rev.length >= D.fast.minCounted) pairsRev.push(duelMixture(rev).evidence);
    const inR = rs.filter((x) => !x.above);
    if (inR.length >= D.fast.minCounted) pairsAll.push(duelMixture(inR).evidence);
  }
  let past = 0;
  let decided = 0;
  let counted = 0;
  for (let gi = 0; gi < games.length; gi++) {
    past += games[gi]!.judged.length;
    decided += games[gi]!.judged.filter((j) => j.decided || (j.m && (j.m.bestExp >= 1 - FAIRPLAY.signals.decided || j.m.bestExp <= FAIRPLAY.signals.decided))).length;
    counted += inputs[gi]!.moves.filter((m) => duelSkip(m) === null && m.human).length;
  }
  const t = duelTiming(inputs.slice(0, D.windowGames)) as unknown as Record<string, number | null>;
  const t10: Record<string, number | null> = {};
  for (const [k] of DUEL_TIMING_PARTS) t10[k] = typeof t[k] === "number" ? t[k] : null;
  const l = lab[key];
  const s0 = list[0]!.side;
  const rec: Rec = {
    set,
    group: groupOf(l) ?? "clean",
    split: splitOf(key),
    band: bandOf(median(list.map((x) => x.side.rating))),
    speed: inputs[0]!.speed as Speed,
    titled: titledOf(l?.title ?? ""),
    isNew: (l?.created ?? 0) >= MONTH_START,
    rise: list[list.length - 1]!.side.rating - (set === "I" ? (s0.then ?? s0.rating) : s0.rating),
    rating: median(list.map((x) => x.side.rating)),
    above: list.some((x) => x.side.above),
    allAbove: list.every((x) => x.side.above),
    games: list.length,
    watch: r.watch,
    review: r.review,
    watchBy,
    reviewBy,
    fastMax: r.fastMax,
    runMax: r.runMax,
    aboveMax: r.aboveMax,
    secondMax,
    secondRevMax,
    findsMax,
    timingMax,
    slowMax,
    gameEv,
    pairsRev,
    pairsAll,
    past,
    decided,
    counted,
    t10,
  };
  const player: Player = { key, group: rec.group, split: rec.split, title: "", band: rec.band, speed: rec.speed, rating: rec.rating, rise: rec.rise, isNew: rec.isNew, games };
  if (set === "M" || set === "MB") rec.standout = standout(player);
  // Engine users planted on the held-out random clean players' first 10 games (the judge's own best stands in for their engine).
  if (planting) {
    rec.planted = {};
    const head: Player = { ...player, games: games.slice(0, D.windowGames) };
    KINDS.forEach((kind, ki) => {
      const g = planted(head, kind, 1000 * ki + (fnv1a(key + "#plant") % 100_000) + 1);
      const rp = replay(g.map((x) => gameInput(x.side, x.moves)));
      rec.planted![kind.name] = { review: rp.review, watch: rp.watch };
    });
  }
  // Improvers: their own games with no anchor (the level from their rating alone), and engine preparation planted (their first 2, 4 or 8
  // counted moves of every game the judge's best), read anchored and not.
  if (set === "I") {
    const free = (gi: DuelGameInput): DuelGameInput => {
      const a = duelAnchor({ r: gi.rating!, rd: gi.rd ?? R.minRd }, null);
      const o = { ...gi, level: a.level, above: a.above, anchor: null } as DuelGameInput & { top?: unknown; topAbove?: unknown };
      delete o.top;
      delete o.topAbove;
      return o;
    };
    const fr = replay(inputs.map(free));
    rec.free = { review: fr.review, watch: fr.watch };
    rec.prep = {};
    for (const prep of [2, 4, 8]) {
      const prepped = games.map((g) => {
        let left = prep;
        const moves = allMoves(g.side, g.judged).map((m): DuelMove => {
          const j = g.judged.find((x) => x.ply === m.ply);
          if (!left || !j || duelSkip(m) !== null || !m.human) return m;
          left--;
          const best = ranked(j)[0]?.move;
          const rp = best ? replaced(g.side, j, best) : null;
          if (!rp) return m;
          return (m as { humanTop?: unknown }).humanTop ? ({ ...rp, humanTop: (m as { humanTop?: unknown }).humanTop } as DuelMove) : rp;
        });
        return gameInput(g.side, moves);
      });
      const a = replay(prepped);
      const f = replay(prepped.map(free));
      rec.prep[String(prep)] = { anchored: { review: a.review, watch: a.watch }, free: { review: f.review, watch: f.watch } };
    }
  }
  return rec;
}

/** `read <tag>`: every complete player-set read. READ_PART=i/n reads a fixed nth of the players (by a hash) into read-<tag>.p<i>of<n>.json, one process a core; `tables <tag>` joins the parts. */
function read(tag: string): void {
  const part = /^(\d+)\/(\d+)$/.exec(process.env.READ_PART ?? "0/1");
  const [pi, pn] = part ? [Number(part[1]), Number(part[2])] : [NaN, NaN];
  if (!(pn >= 1 && pi < pn)) throw new Error(`READ_PART is i/n, whole numbers with 0 ≤ i < n: ${process.env.READ_PART}`);
  const lab = JSON.parse(readFileSync(DIR + "labels.json", "utf8")) as Record<string, Label>;
  const expect = JSON.parse(readFileSync(DIR + "expect.json", "utf8")) as Record<string, number>;
  const recs: Rec[] = [];
  let incomplete = 0;
  const files = readdirSync(DIR + "sides/").filter((f) => f.endsWith(".jsonl"));
  for (const f of files) {
    const by = new Map<string, Stored[]>();
    for (const l of readFileSync(DIR + "sides/" + f, "utf8").split("\n")) {
      if (!l) continue;
      const s = JSON.parse(l) as Stored;
      for (const set of s.side.sets) {
        const k = `${s.side.key}|${set}`;
        let a = by.get(k);
        if (!a) by.set(k, (a = []));
        a.push(s);
      }
    }
    for (const [k, list] of by) {
      const set = k.slice(k.lastIndexOf("|") + 1) as SetName;
      if (pn > 1 && (fnv1a(k.slice(0, k.lastIndexOf("|")) + "#part") >>> 16) % pn !== pi) continue;
      if (list.length !== expect[k]) {
        incomplete++;
        continue;
      }
      list.sort((a, b) => a.side.seqN[set]! - b.side.seqN[set]!);
      const planting = set === "R" && splitOf(list[0]!.side.key) === 1;
      recs.push(readOne(set, list, lab, planting));
    }
    process.stdout.write(`\r${f}: ${recs.length} read`);
  }
  console.log(`\n${recs.length} player-sets read, ${incomplete} incomplete (not all sides collected)`);
  if (pn > 1) {
    writeFileSync(DIR + `read-${tag}.p${pi}of${pn}.json`, JSON.stringify(recs));
    return;
  }
  writeFileSync(DIR + `read-${tag}.json`, JSON.stringify(recs));
  tables(recs, tag);
}

/** A read's records: the newest of read-<tag>.json and a whole set of parts from one split (read-<tag>.p<i>of<n>.json, every i). */
function readRecs(tag: string): Rec[] {
  const at = (f: string) => statSync(DIR + f).mtimeMs;
  const whole = existsSync(DIR + `read-${tag}.json`) ? [`read-${tag}.json`] : [];
  // Each split's parts by index; a split is whole only with exactly the indices 0 to n−1 (a stray p5of3 or a missing p0 isn't).
  const bySplit = new Map<number, Map<number, string>>();
  for (const f of readdirSync(DIR)) {
    const m = new RegExp(`^read-${tag}\\.p(\\d+)of(\\d+)\\.json$`).exec(f);
    if (!m) continue;
    const n = Number(m[2]);
    if (!bySplit.has(n)) bySplit.set(n, new Map());
    bySplit.get(n)!.set(Number(m[1]), f);
  }
  const wholeSplit = ([n, parts]: [number, Map<number, string>]) =>
    parts.size === n && [...parts.keys()].every((i) => i < n);
  const sets = [whole, ...[...bySplit].filter(wholeSplit).map(([, parts]) => [...parts.values()])].filter((fs) => fs.length);
  if (!sets.length) throw new Error(`no read-${tag} (nor a whole set of its parts from one split)`);
  const newest = sets.sort((a, b) => Math.min(...b.map(at)) - Math.min(...a.map(at)))[0]!;
  return newest.flatMap((f) => JSON.parse(readFileSync(DIR + f, "utf8")) as Rec[]);
}

// ---------------- The tables ----------------

function tables(recs: Rec[], tag: string): void {
  const lines: string[] = [];
  const say = (s = "") => lines.push(s);
  const of = (set: SetName) => recs.filter((r) => r.set === set);
  const Rr = of("R");
  const rate = (rs: Rec[], f: (r: Rec) => boolean) => per1000(rs.filter(f).length, rs.length);
  const rev = (r: Rec) => r.review !== null;
  const wat = (r: Rec) => r.watch !== null;
  say(`# Scale read (${tag})`);
  say();
  say(`Sets: ${(["R", "N", "I", "B", "M", "MB"] as const).map((s) => `${s} ${of(s).length}`).join(", ")}.`);
  say();
  say("| Clean players over 30 games | Players | Reviewed per 1,000 (95% range) | At watch or review per 1,000 |");
  say("| --- | --- | --- | --- |");
  const row = (label: string, rs: Rec[]) => say(`| ${label} | ${rs.length} | ${rate(rs, rev)} | ${rate(rs, wat)} |`);
  row("Random clean, all", Rr);
  for (let b = 0; b < BANDS.length - 1; b++) row(`Random, ${BANDS[b]}–${BANDS[b + 1]}`, Rr.filter((r) => r.band === b && !r.titled));
  row("Random, titled", Rr.filter((r) => r.titled));
  for (const sp of ["bullet", "blitz", "rapid"] as const) row(`Random, ${sp === "bullet" ? "2+1 bullet" : sp}`, Rr.filter((r) => r.speed === sp));
  row("Random, within Maia's range (no game past it)", Rr.filter((r) => !r.above));
  row("Random, past Maia's range (some game past it)", Rr.filter((r) => r.above));
  row("Random, new accounts among them", Rr.filter((r) => r.isNew));
  row("Random, climbed 150+ over their 30 games", Rr.filter((r) => r.rise >= 150));
  row("New accounts (N)", of("N"));
  for (const sp of ["bullet", "blitz", "rapid"] as const) row(`New accounts, ${sp === "bullet" ? "2+1 bullet" : sp}`, of("N").filter((r) => r.speed === sp));
  row("New accounts, past Maia's range (some game past it)", of("N").filter((r) => r.above));
  const freeOf = (r: Rec): Rec => ({ ...r, review: r.free?.review ?? null, watch: r.free?.watch ?? null });
  row("Improvers, games 51 to 80 (I): as read here", of("I"));
  for (const sp of ["bullet", "blitz", "rapid"] as const) row(`Improvers, ${sp === "bullet" ? "2+1 bullet" : sp}`, of("I").filter((r) => r.speed === sp));
  for (let b = 0; b < BANDS.length - 1; b++) row(`Improvers, ${BANDS[b]}–${BANDS[b + 1]}`, of("I").filter((r) => r.band === b));
  row("Improvers, new accounts among them", of("I").filter((r) => r.isNew));
  row("Improvers, read from their rating alone", of("I").map(freeOf));
  row("1+1 bullet (B)", of("B"));
  for (let b = 0; b < BANDS.length - 1; b++) row(`1+1 bullet, ${BANDS[b]}–${BANDS[b + 1]}`, of("B").filter((r) => r.band === b));
  // Population weights: the R sample is stratified by band; reweighted to the sampled month's players with 30+ games.
  const c = JSON.parse(readFileSync(DIR + "cands.json", "utf8")) as Cands;
  const tot = c.pop.reduce((a, b) => a + b, 0);
  let wr = 0;
  let ww = 0;
  for (let b = 0; b < BANDS.length - 1; b++) {
    const rs = Rr.filter((r) => r.band === b && !r.titled);
    if (!rs.length) continue;
    wr += (c.pop[b]! / tot) * (rs.filter(rev).length / rs.length);
    ww += (c.pop[b]! / tot) * (rs.filter(wat).length / rs.length);
  }
  say();
  say(`Reweighted by band to the month's players with 30+ games (${c.pop.join(" / ")}): reviewed ${(1000 * wr).toFixed(2)} per 1,000, at watch ${(1000 * ww).toFixed(2)}.`);
  say();
  // Why the flagged clean players were flagged.
  const flagged = recs.filter((r) => r.group === "clean" && r.watch !== null);
  say(`Clean players flagged: ${flagged.length}: ${flagged.map((r) => `${r.set} ${r.review !== null ? "review" : "watch"} by ${r.review !== null ? r.reviewBy : r.watchBy} (band ${r.band}, ${r.speed}${r.titled ? ", titled" : ""}${r.isNew ? ", new" : ""}, games ${r.watch}/${r.review})`).join("; ") || "none"}.`);
  say();
  // Their highest evidence against each bar.
  say("| Clean players' highest | Players | Median | 90th | 99th | 99.9th | Highest | Bar |");
  say("| --- | --- | --- | --- | --- | --- | --- | --- |");
  const hi = (label: string, x: number[], bar: number | string) =>
    x.length && say(`| ${label} | ${x.length} | ${quantile(x, 0.5).toFixed(1)} | ${quantile(x, 0.9).toFixed(1)} | ${quantile(x, 0.99).toFixed(1)} | ${quantile(x, 0.999).toFixed(1)} | ${Math.max(...x).toFixed(2)} | ${bar} |`);
  for (const [name, rs] of [["random", Rr], ["new accounts", of("N")], ["improvers", of("I")], ["1+1 bullet", of("B")]] as const) {
    const inR = rs.filter((r) => !r.allAbove);
    hi(`One game, ${name}`, inR.map((r) => r.fastMax), D.fast.one);
    hi(`The run, ${name}`, inR.map((r) => r.runMax), D.levels.review);
    hi(`2nd/3rd over the window (its watch), ${name}`, rs.map((r) => r.secondMax).filter((v): v is number => v !== null), D.second.watch);
    hi(`2nd/3rd as a review reads it, ${name}`, rs.map((r) => r.secondRevMax).filter((v): v is number => v !== null), D.second.review);
    hi(`Past Maia's range, the run less its bar, ${name}`, rs.map((r) => r.aboveMax).filter((v): v is number => v !== null), 0);
    hi(`Two in a row (a review's moves), ${name}`, rs.flatMap((r) => r.pairsRev), D.fast.two);
    hi(`Hard finds z, ${name}`, rs.map((r) => r.findsMax).filter((v): v is number => v !== null), "never");
    hi(`Timing score, ${name}`, rs.map((r) => r.timingMax), "never");
    hi(`The slow total (the run past the window), ${name}`, rs.map((r) => r.slowMax).filter((v): v is number => v !== null), D.levels.review);
  }
  say();
  // The tail past what was seen: an exponential past the 90th percentile (the mean excess), as the first run fitted it; and the fit half's
  // fit checked against the held-out half's counts. (`q` 0.99: the same past the 99th percentile, picked after the run's tail was seen to
  // be heavier than the 90th's fit: a pessimistic bound.)
  const tailFit = (x: number[], q = 0.9) => {
    const x0 = quantile(x, q);
    const over = x.filter((v) => v > x0);
    const theta = over.length ? mean(over.map((v) => v - x0)) : 1;
    return { x0, theta, at: (b: number) => (b <= x0 ? x.filter((v) => v >= b).length / x.length : (1 - q) * Math.exp(-(b - x0) / Math.max(0.01, theta))) };
  };
  const ev = Rr.filter((r) => !r.allAbove).flatMap((r) => r.gameEv);
  const allGames = Rr.filter((r) => !r.allAbove).reduce((t, r) => t + r.games, 0);
  const eligible = ev.length / Math.max(1, allGames);
  const runs = Rr.filter((r) => !r.allAbove).map((r) => r.runMax);
  const pairs = Rr.flatMap((r) => r.pairsRev);
  const tg = tailFit(ev);
  const tr = tailFit(runs);
  const tp = tailFit(pairs);
  say(`Tail fits (random clean within the range): one game ${ev.length} games (${(100 * eligible).toFixed(0)}% of games long enough), past ${tg.x0.toFixed(2)} mean excess ${tg.theta.toFixed(2)}; runs ${runs.length} players, past ${tr.x0.toFixed(2)} mean excess ${tr.theta.toFixed(2)}; two in a row ${pairs.length} pairs, past ${tp.x0.toFixed(2)} mean excess ${tp.theta.toFixed(2)}.`);
  say();
  say("| Bars (one game / two / the run) | A clean game over the one-game bar (fitted) | Measured | A pair over the two-game bar (fitted) | Measured | A player's run over the run bar (fitted) | Measured | Reviewed over 30 games (fitted, per 1,000) |");
  say("| --- | --- | --- | --- | --- | --- | --- | --- |");
  const pairsPer = pairs.length / Math.max(1, Rr.filter((r) => !r.allAbove).length);
  for (const [one, two, run] of [
    [D.fast.one, D.fast.two, D.levels.review],
    [9, 12, 16],
    [7, 10, 12],
    [6, 9, 10],
    [5, 8, 9],
  ] as const) {
    const pg = tg.at(one);
    const pp = tp.at(two);
    const pr = tr.at(run);
    const per = 1 - (1 - pg) ** (30 * eligible) * (1 - pp) ** pairsPer * (1 - pr);
    say(`| ${one} / ${two} / ${run} | ${(1e6 * pg).toFixed(1)} per million | ${ev.filter((v) => v >= one).length} of ${ev.length} | ${(1e6 * pp).toFixed(1)} per million | ${pairs.filter((v) => v >= two).length} of ${pairs.length} | ${(1000 * pr).toFixed(2)} per 1,000 | ${runs.filter((v) => v >= run).length} of ${runs.length} | ${(1000 * per).toFixed(2)} |`);
  }
  // Past the 99th percentile (the review's S4: the report's 0.76 and 0.91 and its run table come from here).
  const [tg99, tp99, tr99] = [tailFit(ev, 0.99), tailFit(pairs, 0.99), tailFit(runs, 0.99)];
  say();
  say(`Past the 99th percentile: one game past ${tg99.x0.toFixed(2)} mean excess ${tg99.theta.toFixed(2)}; runs past ${tr99.x0.toFixed(2)} mean excess ${tr99.theta.toFixed(2)}; two in a row past ${tp99.x0.toFixed(2)} mean excess ${tp99.theta.toFixed(2)}.`);
  say();
  say("| A clean player's run at | " + [9, 10, 12, 14, 16].join(" | ") + " |");
  say("| --- | --- | --- | --- | --- | --- |");
  say(`| Measured, of ${runs.length} | ${[9, 10, 12, 14, 16].map((b) => runs.filter((v) => v >= b).length).join(" | ")} |`);
  for (const [label, t] of [["Fitted past the 90th percentile", tr], ["Fitted past the 99th percentile", tr99]] as const)
    say(`| ${label} | ${[9, 10, 12, 14, 16].map((b) => (t.at(b) * runs.length).toFixed(1)).join(" | ")} |`);
  say();
  say(`Pairs past the 99th: ${[8, 9, 10].map((b) => `at ${b}+ measured ${pairs.filter((v) => v >= b).length}, fitted ${(tp.at(b) * pairs.length).toFixed(1)} (90th) and ${(tp99.at(b) * pairs.length).toFixed(1)} (99th)`).join("; ")}.`);
  say();
  say("| Bars (one game / two / the run) | Reviewed over 30 games per 1,000: all three past the 90th | The run past the 99th | All three past the 99th |");
  say("| --- | --- | --- | --- |");
  for (const [one, two, run] of [[D.fast.one, D.fast.two, D.levels.review], [D.fast.one, D.fast.two, 12], [7, 10, 12]] as const) {
    const per30 = (g: typeof tg, p: typeof tp, r: typeof tr) => (1000 * (1 - (1 - g.at(one)) ** (30 * eligible) * (1 - p.at(two)) ** pairsPer * (1 - r.at(run)))).toFixed(2);
    say(`| ${one} / ${two} / ${run} | ${per30(tg, tp, tr)} | ${per30(tg, tp, tr99)} | ${per30(tg99, tp99, tr99)} |`);
  }
  // The fit half's tail against the held-out half's counts (does the fit hold out?).
  const evFit = Rr.filter((r) => r.split === 0 && !r.allAbove).flatMap((r) => r.gameEv);
  const evHeld = Rr.filter((r) => r.split === 1 && !r.allAbove).flatMap((r) => r.gameEv);
  const tf = tailFit(evFit);
  say();
  say(`Held out: the fit half's one-game tail (${evFit.length} games) predicts of the held-out ${evHeld.length} games: ${[4, 5, 6, 7].map((b) => `at ${b}+ ${(tf.at(b) * evHeld.length).toFixed(1)} (measured ${evHeld.filter((v) => v >= b).length})`).join(", ")}.`);
  say();
  // The decision note's rule 2 on its own terms: the fit half's fitted rate at each set of bars, and the held-out half's counts past each
  // bar against the fit's Poisson 95% range. (The first three rows lower one bar alone: shown, and read as proposals only.)
  const halfOf = (h: 0 | 1) => {
    const rs = Rr.filter((r) => r.split === h && !r.allAbove);
    const g = rs.flatMap((r) => r.gameEv);
    const p = rs.flatMap((r) => r.pairsRev);
    return { rs, g, p, runs: rs.map((r) => r.runMax), elig: g.length / Math.max(1, rs.reduce((t, r) => t + r.games, 0)), pairsPer: p.length / Math.max(1, rs.length) };
  };
  const fh = halfOf(0);
  const hh = halfOf(1);
  const [fg, fp, fr] = [tailFit(fh.g), tailFit(fh.p), tailFit(fh.runs)];
  const poisson = (lambda: number): [number, number] => {
    // The central 95% of a Poisson count with this mean.
    let k = 0;
    let p = Math.exp(-lambda);
    let cdf = p;
    let lo = -1;
    while (cdf < 0.975 && k < 10_000) {
      if (lo < 0 && cdf >= 0.025) lo = k;
      k++;
      p *= lambda / k;
      cdf += p;
    }
    return [lo < 0 ? k : lo, k];
  };
  const cell = (pred: number, measured: number) => {
    const [lo, hi] = poisson(pred);
    return `${pred.toFixed(1)} (${lo}–${hi}): ${measured}${measured < lo || measured > hi ? " (outside)" : ""}`;
  };
  say(`Fit half: ${fh.rs.length} random clean players within the range (${fh.g.length} games, ${fh.p.length} pairs); held out: ${hh.rs.length} (${hh.g.length} games, ${hh.p.length} pairs).`);
  say();
  say("| Bars (one game / two / the run) | Fit half: reviewed over 30 games (fitted, per 1,000) | Held out: games over the one-game bar, predicted (95% range): measured | Pairs over the two-game bar | Runs over the run bar | Random clean within the range reaching any of them |");
  say("| --- | --- | --- | --- | --- | --- |");
  for (const [one, two, run] of [
    [7, D.fast.two, D.levels.review],
    [D.fast.one, 10, D.levels.review],
    [D.fast.one, D.fast.two, 12],
    [D.fast.one, D.fast.two, D.levels.review],
    [7, 10, 12],
    [6, 9, 10],
  ] as const) {
    const per = 1 - (1 - fg.at(one)) ** (30 * fh.elig) * (1 - fp.at(two)) ** fh.pairsPer * (1 - fr.at(run));
    const reach = Rr.filter((r) => !r.allAbove && (r.gameEv.some((v) => v >= one) || r.pairsRev.some((v) => v >= two) || r.runMax >= run)).length;
    say(`| ${one} / ${two} / ${run} | ${(1000 * per).toFixed(2)} | ${cell(fg.at(one) * hh.g.length, hh.g.filter((v) => v >= one).length)} | ${cell(fp.at(two) * hh.p.length, hh.p.filter((v) => v >= two).length)} | ${cell(fr.at(run) * hh.runs.length, hh.runs.filter((v) => v >= run).length)} | ${reach} |`);
  }
  say();
  // Moves a game gives the check.
  say("| A player's own moves a game | Random clean | 1+1 bullet | Marked |");
  say("| --- | --- | --- | --- |");
  const per = (rs: Rec[], f: (r: Rec) => number) => (rs.length ? (rs.reduce((t, r) => t + f(r), 0) / rs.reduce((t, r) => t + r.games, 0)).toFixed(1) : "–");
  for (const [label, f] of [["Past the book and theory", (r: Rec) => r.past], ["Of them decided", (r: Rec) => r.decided], ["Counted and priced", (r: Rec) => r.counted]] as const)
    say(`| ${label} | ${per(Rr, f)} | ${per(of("B"), f)} | ${per(of("M"), f)} |`);
  say();
  // Marked players: catch.
  say("| Marked players (10+ games) | Players | Reviewed within 1 game | 3 | 5 | 10 | All 12 | At watch or review within 10 |");
  say("| --- | --- | --- | --- | --- | --- | --- | --- |");
  const catchRow = (label: string, rs: Rec[]) => {
    const w = (k: number) => `${((100 * rs.filter((r) => r.review !== null && r.review < k).length) / Math.max(1, rs.length)).toFixed(0)}%`;
    say(`| ${label} | ${rs.length} | ${w(1)} | ${w(3)} | ${w(5)} | ${w(10)} | ${w(99)} | ${((100 * rs.filter((r) => r.watch !== null && r.watch < 10).length) / Math.max(1, rs.length)).toFixed(0)}% |`);
  };
  for (const [set, name] of [["M", "main speed"], ["MB", "1+1 bullet"]] as const) {
    const M = of(set).filter((r) => r.games >= 10);
    for (const g of ["gone", "marked"] as const) {
      const G = M.filter((r) => r.group === g);
      const gn = g === "gone" ? "Marked and gone" : "Marked, still seen";
      catchRow(`${gn}, ${name}`, G);
      catchRow(`${gn}, ${name}: results far above or a climb of 200+`, G.filter((r) => r.standout === "up"));
      catchRow(`${gn}, ${name}: results far below or a fall of 200+`, G.filter((r) => r.standout === "down"));
      if (set === "M") for (const sp of ["bullet", "blitz", "rapid"] as const) catchRow(`${gn}, ${sp}`, G.filter((r) => r.speed === sp));
    }
  }
  say();
  // Planted engine users on the held-out random clean players.
  const held = Rr.filter((r) => r.planted);
  say(`Engine users planted on ${held.length} held-out random clean players' first 10 games (${held.filter((r) => !r.above).length} within Maia's range):`);
  say();
  say("| Kind | Reviewed within 1 game | 3 | 5 | 10 | Within the range, within 10 | At watch within 10 |");
  say("| --- | --- | --- | --- | --- | --- | --- |");
  for (const kind of KINDS) {
    const x = held.map((r) => ({ r, v: r.planted![kind.name]! }));
    const w = (k: number, xs = x) => `${((100 * xs.filter((q) => q.v.review !== null && q.v.review < k).length) / Math.max(1, xs.length)).toFixed(0)}%`;
    const inR = x.filter((q) => !q.r.above);
    say(`| ${kind.name} | ${w(1)} | ${w(3)} | ${w(5)} | ${w(10)} | ${w(10, inR)} | ${((100 * x.filter((q) => q.v.watch !== null && q.v.watch < 10).length) / Math.max(1, x.length)).toFixed(0)}% |`);
  }
  say();
  // Improvers: engine preparation.
  const I = of("I");
  const rises = I.map((r) => r.rise);
  say(`Improvers (${I.length}; rise from 50 games before their first read game to their last: median ${median(rises).toFixed(0)}, 90th ${rises.length ? quantile(rises, 0.9).toFixed(0) : "–"}, highest ${rises.length ? Math.max(...rises).toFixed(0) : "–"}): engine preparation planted, reviewed per 1,000 (at watch or review):`);
  say();
  say("| Prepared moves a game | As read here | From their rating alone |");
  say("| --- | --- | --- |");
  for (const p of ["2", "4", "8"]) {
    const a = I.map((r) => r.prep![p]!);
    say(`| ${p} | ${per1000(a.filter((x) => x.anchored.review !== null).length, a.length)} (${a.filter((x) => x.anchored.watch !== null).length}) | ${per1000(a.filter((x) => x.free.review !== null).length, a.length)} (${a.filter((x) => x.free.watch !== null).length}) |`);
  }
  say();
  // Bullet's own timing numbers: the fit half's 1+1 players' first 10 games, against the setting. Each part's mean and spread is over the
  // players who have it (duelTiming leaves a part null below its minMoves, minScored, minRecaptures or minSlow). Rule 4 counts the players
  // with all seven (`all`); `each` is each part's own count, in DUEL_TIMING_PARTS' order (the review's M2).
  const has = (r: Rec, k: string) => typeof r.t10?.[k] === "number";
  const tim = (rs: Rec[]) => {
    const meanv: number[] = [];
    const sdv: number[] = [];
    for (const [k] of DUEL_TIMING_PARTS) {
      const x = rs.map((r) => r.t10?.[k]).filter((v): v is number => typeof v === "number");
      meanv.push(Math.round(1000 * (x.length ? mean(x) : 0)) / 1000);
      sdv.push(Math.round(1000 * (x.length > 1 ? sd(x) : 0)) / 1000);
    }
    const all = rs.filter((r) => DUEL_TIMING_PARTS.every(([k]) => has(r, k))).length;
    return { mean: meanv, sd: sdv, n: rs.length, all, each: DUEL_TIMING_PARTS.map(([k]) => rs.filter((r) => has(r, k)).length) };
  };
  const B0 = tim(of("B").filter((r) => r.split === 0));
  say(`Timing's clean parts (${DUEL_TIMING_PARTS.map(([k]) => k).join(", ")}), first 10 games, fit half: 1+1 bullet ${JSON.stringify(B0)}; random blitz ${JSON.stringify(tim(Rr.filter((r) => r.split === 0 && r.speed === "blitz")))}; random rapid ${JSON.stringify(tim(Rr.filter((r) => r.split === 0 && r.speed === "rapid")))}; the setting's bullet ${JSON.stringify(D.timing.clean.bullet)}.`);
  say(`Rule 4: ${B0.all} of the 1+1 fit half's ${B0.n} have all seven parts (300 or more replaces bullet's numbers).`);
  // A player's timing score over their first 10 games against given clean numbers (duelTiming's sum), to compare readings: 1+1's held-out
  // half and the random clean 2+1 players (whom duelSpeedOf reads as bullet too), against the setting's bullet and the 1+1 fit half's.
  const score10 = (r: Rec, c: { mean: readonly number[]; sd: readonly number[] }) =>
    DUEL_TIMING_PARTS.reduce((t, [k, sign], i) => (has(r, k) && c.sd[i]! > 0 ? t + (sign * (r.t10![k]! - c.mean[i]!)) / c.sd[i]! : t), 0);
  say();
  say("| Timing score over the first 10 games | Players | Median, the setting's bullet | 99th | Highest | Median, the 1+1 fit half's | 99th | Highest |");
  say("| --- | --- | --- | --- | --- | --- | --- | --- |");
  for (const [label, rs] of [["1+1, held-out half", of("B").filter((r) => r.split === 1)], ["1+1, fit half", of("B").filter((r) => r.split === 0)], ["Random clean, 2+1", Rr.filter((r) => r.speed === "bullet")]] as const) {
    const cols = [D.timing.clean.bullet, B0].map((c) => {
      const x = rs.map((r) => score10(r, c));
      return x.length ? `${quantile(x, 0.5).toFixed(1)} | ${quantile(x, 0.99).toFixed(1)} | ${Math.max(...x).toFixed(1)}` : "– | – | –";
    });
    say(`| ${label} | ${rs.length} | ${cols.join(" | ")} |`);
  }
  writeFileSync(DIR + `tables-${tag}.md`, lines.join("\n") + "\n");
  console.log(lines.join("\n"));
}

if (process.argv[1]?.endsWith("scale.ts")) {
  mkdirSync(DIR, { recursive: true });
  const cmd = process.argv[2];
  if (cmd === "keys") console.log("SCALE_PUB=" + makeKeys(DIR));
  else if (cmd === "scan") await scan();
  else if (cmd === "index") await index(process.argv[3] ?? ".");
  else if (cmd === "cands") await cands();
  else if (cmd === "labels") await labels();
  else if (cmd === "plan") await plan(process.argv[3] ?? "a", process.argv[4] === "retry");
  else if (cmd === "judge") await judge(process.argv[3] ?? "a");
  else if (cmd === "collect") collect(process.argv[3] ?? "a", process.argv[4] ?? ".");
  else if (cmd === "read") read(process.argv[3] ?? "main");
  else if (cmd === "tables") tables(readRecs(process.argv[3] ?? "main"), process.argv[3] ?? "main");
  else console.log("keys | scan | index <dir> | cands | labels | plan <run> [retry] | judge <run> | collect <run> <dir> | read [tag] | tables [tag]");
}
