/**
 * The anchored re-read (the #1155 review's must 2, Dec 2): real improvers read as the game reads them, held down by the anchor. The first
 * run (judge.ts) extracted at most 30 games a player, so every side's rating 50 games before (`then`) was null and no real game was read
 * anchored. Here: every sampled player's month in their main speed, those with 80+ games whose rating climbed past `human.anchor.growth`
 * within 50 games over their games 51 to 80, labeled clean by Lichess, their games 51 to 80 judged and priced at the anchored level (as
 * judge.ts does), then read through today's duelLevel (the anchored games toward a watch only).
 *
 * Privacy (the review's should 5): the heavy passes run on GitHub's runners from a throwaway branch, never this PR's. Nothing they upload
 * is readable: each runner seals its output with a fresh AES key under this run's RSA public key (`ANCHOR_PUB`, the batch's env), and the
 * private key stays in the cache on the box that started the run. The plan the second pass reads (committed on the throwaway branch only)
 * holds an index, a game's time, clock and the two ratings, the side and the level: no names, ids or moves.
 *
 *   npx tsx packages/sim/scripts/anticheat-real/anchored.ts keys          # a key pair: prints ANCHOR_PUB for the batch's env
 *   (batch.yml) job=packages/sim/scripts/anticheat-real/anchored.ts args=scan  env=ANCHOR_PUB=…   # pass 1: sampled players' games
 *   npx tsx packages/sim/scripts/anticheat-real/anchored.ts plan <dir>    # pass 1's report artifact → labels → the plan (anchored-plan.json.gz)
 *   (batch.yml) … args=judge env=ANCHOR_PUB=…                             # pass 2: the plan's games found and judged
 *   npx tsx packages/sim/scripts/anticheat-real/anchored.ts read <dir>    # pass 2's artifact → each improver's games 51 to 80 through duelLevel
 */
import { spawnSync } from "node:child_process";
import {
  constants,
  createCipheriv,
  createDecipheriv,
  createPrivateKey,
  createPublicKey,
  generateKeyPairSync,
  privateDecrypt,
  publicEncrypt,
  randomBytes,
} from "node:crypto";
import { appendFileSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { gunzipSync, gzipSync } from "node:zlib";
import { DEFAULT_SETTINGS, FAIRPLAY, RANKED_1V1, glickoUpdate } from "@chessroyale/core";
import { duelAnchor, duelGameAnchored, duelLevel, duelMixture, duelRatios, duelSkip, type DuelGameInput } from "@chessroyale/anticheat";
import { HumanUciEngine, type UciEngine } from "@chessroyale/chess";
import { createNodeEngine } from "@chessroyale/chess/node";
import { maiaProcess } from "../../src/maia-process.ts";
import { CACHE, MONTH, ROOT, fnv1a, groupOf, sampled, speedOf, type GameRec, type Speed } from "./common.ts";
import { judgeSide, toUci, type Judged, type Side } from "./judge.ts";
import type { Label } from "./labels.ts";
import { CHUNK, chunkGames, fileSize } from "./scan.ts";
import { allMoves, gameInput, ranked, replaced, replay } from "./analyze.ts";
import { median, per1000, quantile } from "./stats.ts";

const D = FAIRPLAY.duel;
const A = D.human.anchor;
/** Games a player needs in their main speed, and the games read (the last READ of the first NEED: each with its rating 50 games before). */
const NEED = 80;
const READ = 30;
/** Players judged at most (the clean improvers, in a fixed random order). */
const MAX_PLAYERS = Number(process.env.ANCHOR_PLAYERS ?? 110);
const DIR = CACHE + "anchored/";
const PLAN = ROOT + "packages/sim/data/anticheat-real-batch/anchored-plan.json.gz";
const OUT = ROOT + "reports/anticheat-anchored/";

// ---------------- Sealing: AES-256-GCM lines under an RSA-OAEP key ----------------

/** A file of sealed lines: the first line the AES key under the public key, then each line its IV, tag and gzipped text. */
class Sealed {
  private key = randomBytes(32);
  constructor(private file: string) {
    const pub = process.env.ANCHOR_PUB;
    if (!pub) throw new Error("ANCHOR_PUB is not set");
    const k = createPublicKey({ key: Buffer.from(pub, "base64"), format: "der", type: "spki" });
    writeFileSync(file, publicEncrypt({ key: k, padding: constants.RSA_PKCS1_OAEP_PADDING, oaepHash: "sha256" }, this.key).toString("base64") + "\n");
  }
  line(text: string): void {
    const iv = randomBytes(12);
    const c = createCipheriv("aes-256-gcm", this.key, iv);
    const ct = Buffer.concat([c.update(gzipSync(text)), c.final()]);
    appendFileSync(this.file, Buffer.concat([iv, c.getAuthTag(), ct]).toString("base64") + "\n");
  }
}

function unseal(file: string): string[] {
  const priv = createPrivateKey(readFileSync(DIR + "key.pem", "utf8"));
  const [head, ...rest] = readFileSync(file, "utf8").split("\n").filter(Boolean);
  const key = privateDecrypt({ key: priv, padding: constants.RSA_PKCS1_OAEP_PADDING, oaepHash: "sha256" }, Buffer.from(head!, "base64"));
  return rest.map((l) => {
    const b = Buffer.from(l, "base64");
    const d = createDecipheriv("aes-256-gcm", key, b.subarray(0, 12));
    d.setAuthTag(b.subarray(12, 28));
    return gunzipSync(Buffer.concat([d.update(b.subarray(28)), d.final()])).toString("utf8");
  });
}

/** Every sealed file under `dir` whose name starts with `prefix`. */
function sealedFiles(dir: string, prefix: string): string[] {
  const out: string[] = [];
  const walk = (d: string) => {
    for (const e of readdirSync(d, { withFileTypes: true })) {
      if (e.isDirectory()) walk(d + "/" + e.name);
      else if (e.name.startsWith(prefix) && e.name.endsWith(".sealed")) out.push(d + "/" + e.name);
    }
  };
  walk(dir);
  return out;
}

function keys(): void {
  mkdirSync(DIR, { recursive: true });
  const { publicKey, privateKey } = generateKeyPairSync("rsa", { modulusLength: 3072 });
  writeFileSync(DIR + "key.pem", privateKey.export({ type: "pkcs8", format: "pem" }));
  console.log("ANCHOR_PUB=" + publicKey.export({ type: "spki", format: "der" }).toString("base64"));
}

const shardOf = (): [number, number] => (process.env.SHARD ?? "0/1").split("/").map(Number) as [number, number];

// ---------------- Pass 1 (Actions): every sampled player's games ----------------

/** A sampled player's game: its time (UTC s), clock, their rating before it, the opponent's, their score, and their side (0 White). */
type Row = [number, string, number, number, number, 0 | 1];

async function scan(): Promise<void> {
  const [k, n] = shardOf();
  mkdirSync(OUT, { recursive: true });
  const size = fileSize();
  const chunks = Math.ceil(size / CHUNK);
  const out = new Sealed(OUT + `scan-${k}.sealed`);
  for (let c = k; c < chunks; c += n) {
    const rows: Record<string, Row[]> = {};
    const add = (name: string, row: Row) => {
      if (!sampled(name)) return;
      (rows[name.toLowerCase()] ??= []).push(row);
    };
    for (let attempt = 0; ; attempt++) {
      try {
        await chunkGames(c, size, tmpdir() + `/anchored-raw-${k}.zst`, (r: GameRec) => {
          add(r[3], [r[1], r[2], r[5], r[6], r[9], 0]);
          add(r[4], [r[1], r[2], r[6], r[5], 1 - r[9], 1]);
        });
        break;
      } catch (e) {
        for (const key of Object.keys(rows)) delete rows[key];
        console.error(`chunk ${c}: ${String(e)}`);
        if (attempt >= 2) throw e;
      }
    }
    out.line(JSON.stringify({ c, chunks, rows }));
    console.log(`shard ${k}/${n}: chunk ${c} of ${chunks}, ${Object.keys(rows).length} players`);
  }
  process.exit(0);
}

// ---------------- The plan (local): clean improvers, their games 51 to 80 at the anchored level ----------------

/** One planned side: what the plan file holds (no names), and what stays in the cache. */
interface Planned {
  i: number;
  /** The game: time, clock, White's rating, Black's. */
  k: string;
  side: "w" | "b";
  level: number;
}
interface PlannedFull extends Planned {
  key: string;
  n: number;
  at: number;
  tc: string;
  rating: number;
  opp: number;
  score: number;
  then: number;
  above: boolean;
  rd: number;
  anchored: boolean;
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
const sleep = (s: number) => new Promise((r) => setTimeout(r, s * 1000));

/** Lichess's labels for these players (as labels.ts keeps them; anonymous, 300 a request, 45 s apart, a minute after a 429). */
async function labelsFor(names: string[]): Promise<Record<string, Label>> {
  const file = DIR + "labels.json";
  const labels: Record<string, Label> = existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : {};
  const todo = names.filter((k) => !labels[k]);
  for (let i = 0; i < todo.length; ) {
    const ids = todo.slice(i, i + 300);
    const r = ask(ids);
    if (r.status === 429 || r.status !== 200) {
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

async function plan(dir: string): Promise<void> {
  mkdirSync(DIR, { recursive: true });
  // Pass 1's rows by player, every chunk once.
  const by = new Map<string, Row[]>();
  const seenChunks = new Set<number>();
  let chunks = 0;
  for (const f of sealedFiles(dir, "scan-"))
    for (const l of unseal(f)) {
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
  // Each player's main speed (the most games: blitz, rapid, bullet on a tie), its games in order; 80+ and a climb past the anchor's growth
  // within 50 games over the games read.
  const main = new Map<string, Row[]>();
  for (const [k, rs] of by) {
    const per: Record<Speed, Row[]> = { blitz: [], rapid: [], bullet: [] };
    for (const r of rs) {
      const s = speedOf(r[1]);
      if (s) per[s].push(r);
    }
    const sp = (["blitz", "rapid", "bullet"] as const).reduce((a, s) => (per[s].length > per[a].length ? s : a), "blitz" as Speed);
    if (per[sp].length < NEED) continue;
    const list = per[sp].sort((a, b) => a[0] - b[0]);
    const climb = Math.max(...list.slice(NEED - READ, NEED).map((r, j) => r[2] - list[NEED - READ + j - A.games]![2]));
    if (climb > A.growth) main.set(k, list);
  }
  console.log(`pass 1: ${by.size} sampled players; ${[...by.values()].filter((rs) => rs.length >= NEED).length} with ${NEED}+ games; ${main.size} with ${NEED}+ in their main speed and a climb past ${A.growth} within ${A.games} games over games ${NEED - READ + 1} to ${NEED}`);
  const order = [...main.keys()].sort((a, b) => fnv1a(a + "#anchored") - fnv1a(b + "#anchored"));
  const labels = await labelsFor(order.slice(0, MAX_PLAYERS * 3));
  const clean = order.filter((k) => groupOf(labels[k]) === "clean");
  const marked = order.filter((k) => labels[k] && groupOf(labels[k]) !== "clean" && groupOf(labels[k]) !== null);
  console.log(`labeled ${Object.keys(labels).length}: clean ${clean.length}, marked ${marked.length}`);
  const R = RANKED_1V1.rating;
  const monthStart = Date.parse(`${MONTH}-01T00:00:00Z`);
  const full: PlannedFull[] = [];
  let players = 0;
  for (const key of clean) {
    if (players >= MAX_PLAYERS) break;
    const list = main.get(key)!.slice(0, NEED);
    // (As judge.ts extract: a new account's deviation narrows game by game from the start; everyone else's settled.)
    const isNew = (labels[key]?.created ?? 0) >= monthStart;
    let rd: number = isNew ? R.startRd : R.minRd;
    const mine: PlannedFull[] = [];
    list.forEach((r, n) => {
      if (n >= NEED - READ) {
        const then = list[n - A.games]![2];
        const a = duelAnchor({ r: r[2], rd }, { r: then, rd: R.minRd });
        const anchored = !a.above && duelGameAnchored({ level: a.level, rating: r[2], rd }, D);
        mine.push({ i: 0, k: r[5] === 0 ? `${r[0]}|${r[1]}|${r[2]}|${r[3]}` : `${r[0]}|${r[1]}|${r[3]}|${r[2]}`, side: r[5] === 0 ? "w" : "b", level: a.level, key, n, at: r[0], tc: r[1], rating: r[2], opp: r[3], score: r[4], then, above: a.above, rd, anchored });
      }
      if (isNew) rd = glickoUpdate({ rating: r[2], rd }, { rating: r[3], rd: R.minRd }, r[4]).rd;
    });
    if (!mine.some((s) => s.anchored)) continue;
    players++;
    full.push(...mine);
  }
  full.forEach((s, i) => (s.i = i));
  writeFileSync(DIR + "plan-full.json", JSON.stringify(full));
  mkdirSync(ROOT + "packages/sim/data/anticheat-real-batch/", { recursive: true });
  writeFileSync(PLAN, gzipSync(JSON.stringify(full.map(({ i, k, side, level }) => ({ i, k, side, level })))));
  console.log(`plan: ${players} clean improvers, ${full.length} sides (${full.filter((s) => s.anchored).length} anchored, ${full.filter((s) => s.above).length} past Maia's range)`);
}

// ---------------- Pass 2 (Actions): the plan's games found and judged ----------------

async function judge(): Promise<void> {
  const [k, n] = shardOf();
  mkdirSync(OUT, { recursive: true });
  const want = new Map<string, Planned[]>();
  for (const p of JSON.parse(gunzipSync(readFileSync(PLAN)).toString("utf8")) as Planned[]) {
    const a = want.get(p.k);
    if (a) a.push(p);
    else want.set(p.k, [p]);
  }
  const size = fileSize();
  const chunks = Math.ceil(size / CHUNK);
  const out = new Sealed(OUT + `judge-${k}.sealed`);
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
    const found: { p: Planned; moves: string[]; think: number[]; clock: number[]; ev: (number | null)[] | null; term: string }[] = [];
    for (let attempt = 0; ; attempt++) {
      try {
        found.length = 0;
        await chunkGames(c, size, tmpdir() + `/anchored-raw-${k}.zst`, (rec: GameRec) => {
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
          for (const p of ps) found.push({ p, moves: uci, think, clock, ev: rec[13], term: rec[10] });
        });
        break;
      } catch (e) {
        console.error(`chunk ${c}: ${String(e)}`);
        if (attempt >= 2) throw e;
      }
    }
    out.line(JSON.stringify({ c, chunks, found: found.map((f) => f.p.i) }));
    for (const f of found) {
      const plies: Judged[] = await judgeSide({ side: f.p.side, level: f.p.level, moves: f.moves }, engine, maiaReady);
      out.line(JSON.stringify({ i: f.p.i, moves: f.moves, think: f.think, clock: f.clock, ev: f.ev, term: f.term, plies }));
      if (++done % 5 === 0) console.log(`shard ${k}/${n}: ${done} sides`);
    }
  }
  engine.close();
  (maia as HumanUciEngine | null)?.close();
  console.log(`shard ${k}/${n} done: ${done} sides`);
  process.exit(0);
}

// ---------------- The read (local) ----------------

function read(dir: string): void {
  const full = JSON.parse(readFileSync(DIR + "plan-full.json", "utf8")) as PlannedFull[];
  const got = new Map<number, { moves: string[]; think: number[]; clock: number[]; ev: (number | null)[] | null; term: string; plies: Judged[] }>();
  const seenChunks = new Set<number>();
  let chunks = 0;
  for (const f of sealedFiles(dir, "judge-"))
    for (const l of unseal(f)) {
      const o = JSON.parse(l) as { c?: number; chunks?: number; i?: number } & Record<string, unknown>;
      if (o.c !== undefined) {
        seenChunks.add(o.c);
        chunks = o.chunks!;
      } else got.set(o.i!, o as never);
    }
  const missing = full.filter((s) => !got.has(s.i)).length;
  console.log(`pass 2: ${seenChunks.size} of ${chunks} chunks, ${got.size} of ${full.length} sides judged (${missing} missing)`);
  const by = new Map<string, PlannedFull[]>();
  for (const s of full) {
    let a = by.get(s.key);
    if (!a) by.set(s.key, (a = []));
    a.push(s);
  }
  type Lv = { review: number | null; watch: number | null };
  type Read = { rise: number; prep: Lv; prepFree: Lv; ownFree: Lv; anchored: number; games: number; levels: string[]; watch: number | null; review: number | null; fastMax: number; runMax: number; secondMax: number | null; secondReviewMax: number | null; why: string[] };
  const rows: Read[] = [];
  const pairsReview: number[] = [];
  const pairsAll: number[] = [];
  const R = RANKED_1V1.rating;
  const PREP = Number(process.env.ANCHOR_PREP ?? 8);
  for (const [, list] of by) {
    list.sort((a, b) => a.n - b.n);
    const games: { side: Side; judged: Judged[] }[] = [];
    for (const p of list) {
      const g = got.get(p.i);
      if (!g) break;
      const side: Side = { key: "", group: "clean", split: 0, title: "", g: String(p.i), at: p.at, tc: p.tc, side: p.side, n: p.n, rating: p.rating, opp: p.opp, score: p.score, then: p.then, level: p.level, above: p.above, rd: p.rd, moves: g.moves, think: g.think, clock: g.clock, ev: g.ev, term: g.term };
      games.push({ side, judged: g.plies });
    }
    if (games.length < READ) continue;
    const inputs = games.map((g) => gameInput(g.side, allMoves(g.side, g.judged)));
    const r = replay(inputs);
    // (Each step's verdict again: which check put them at watch or review, and the 2nd/3rd check's two reads.)
    const why = new Set<string>();
    let secondMax: number | null = null;
    let secondReviewMax: number | null = null;
    for (let k = 0; k < inputs.length; k++) {
      const v = duelLevel(inputs.slice(0, k + 1), inputs[k]!.rating, inputs[k]!.at + 1000);
      const g = v.signals;
      const solid = g.solid >= D.minGames;
      if (solid) {
        secondMax = Math.max(secondMax ?? 0, g.second.evidence);
        secondReviewMax = Math.max(secondReviewMax ?? 0, g.second.reviewEvidence);
      }
      if (v.level === "none") continue;
      const before = why.size;
      if (solid && g.evidence >= D.levels.watch) why.add("the run");
      if (g.fast && g.fast.evidence >= g.fast.bar) why.add("one game");
      if (solid && g.second.evidence >= D.second.watch) why.add("2nd/3rd");
      if (g.aboveRun && g.aboveRun.evidence >= g.aboveRun.watch) why.add("past Maia's range");
      if (why.size === before) why.add("an anchored game or two");
    }
    // (Two games in a row, the fast path's second path: every pair with fast.minCounted counted moves, over the moves a review reads and
    // over all of them (an anchored game's watch). The fitted tail left it out: the #1155 review's should 4.)
    for (let k = 0; k + 1 < inputs.length; k++) {
      const rs = [...duelRatios(inputs[k + 1]!), ...duelRatios(inputs[k]!)];
      const rev = rs.filter((x) => !x.above && !x.anchored);
      if (rev.length >= D.fast.minCounted) pairsReview.push(duelMixture(rev).evidence);
      if (rs.filter((x) => !x.above).length >= D.fast.minCounted) pairsAll.push(duelMixture(rs.filter((x) => !x.above)).evidence);
    }
    // (Engine preparation planted on a real person (the review's should 4: the sim's prepared players rose from 415 to 907 per 1,000 at
    // 2100): their first PREP counted moves of every game the judge's best, the rest their own. Read as the game reads them (anchored), and
    // with no anchor (the level from their rating alone; Maia's prices stay those at the anchored level, a lower person, so this reads them
    // no lower than it would).)
    const prepped = games.map((g) => {
      let left = PREP;
      const moves = allMoves(g.side, g.judged).map((m) => {
        const j = g.judged.find((x) => x.ply === m.ply);
        if (!left || !j || duelSkip(m) !== null || !m.human) return m;
        left--;
        const best = ranked(j)[0]?.move;
        return (best ? replaced(g.side, j, best) : null) ?? m;
      });
      return gameInput(g.side, moves);
    });
    const free = (gi: DuelGameInput): DuelGameInput => {
      const a = duelAnchor({ r: gi.rating!, rd: gi.rd ?? R.minRd }, null);
      return { ...gi, level: a.level, above: a.above, anchor: null };
    };
    const prepRead = replay(prepped);
    const prepFree = replay(prepped.map(free));
    const ownFree = replay(inputs.map(free));
    rows.push({ rise: list[list.length - 1]!.rating - list[0]!.then, prep: { review: prepRead.review, watch: prepRead.watch }, prepFree: { review: prepFree.review, watch: prepFree.watch }, ownFree: { review: ownFree.review, watch: ownFree.watch }, anchored: list.filter((s) => s.anchored).length, games: games.length, levels: r.levels, watch: r.watch, review: r.review, fastMax: r.fastMax, runMax: r.runMax, secondMax, secondReviewMax, why: [...why] });
  }
  const n = rows.length;
  const reviewed = rows.filter((r) => r.review !== null).length;
  const watched = rows.filter((r) => r.watch !== null).length;
  const sec = rows.map((r) => r.secondMax).filter((x): x is number => x !== null);
  const secR = rows.map((r) => r.secondReviewMax).filter((x): x is number => x !== null);
  const q = (xs: number[], p: number) => (xs.length ? [...xs].sort((a, b) => a - b)[Math.min(xs.length - 1, Math.floor(p * xs.length))]! : NaN);
  const lines = [
    `Clean improvers read anchored: ${n} players, ${rows.reduce((t, r) => t + r.games, 0)} games (${rows.reduce((t, r) => t + r.anchored, 0)} anchored), their rise from 50 games before their first read game to their last: median ${median(rows.map((r) => r.rise))}, highest ${Math.max(...rows.map((r) => r.rise))}.`,
    `Reviewed ${reviewed} (${per1000(reviewed, n)} per 1,000); at watch or review ${watched} (${per1000(watched, n)} per 1,000).`,
    `Highest one game (fast path, one-game scale) ${Math.max(0, ...rows.map((r) => r.fastMax)).toFixed(2)}, median ${median(rows.map((r) => r.fastMax)).toFixed(2)}; highest run over the games a review reads ${Math.max(0, ...rows.map((r) => r.runMax)).toFixed(2)}.`,
    `2nd/3rd choice over the window, anchored games included (its watch): highest ${sec.length ? Math.max(...sec).toFixed(2) : "–"}, 90th percentile ${q(sec, 0.9).toFixed(2)}, median ${q(sec, 0.5).toFixed(2)} (the watch ${D.second.watch}); over the games a review reads: highest ${secR.length ? Math.max(...secR).toFixed(2) : "–"} (the review ${D.second.review}).`,
    `Two games in a row (the fast path's ${D.fast.two}): ${pairsReview.length} pairs over the moves a review reads: median ${quantile(pairsReview, 0.5).toFixed(2)}, 99th ${quantile(pairsReview, 0.99).toFixed(2)}, highest ${Math.max(0, ...pairsReview).toFixed(2)}, at or over the bar ${pairsReview.filter((x) => x >= D.fast.two).length}; ${pairsAll.length} pairs over all their moves (an anchored pair's watch): 99th ${quantile(pairsAll, 0.99).toFixed(2)}, highest ${Math.max(0, ...pairsAll).toFixed(2)}, at or over ${pairsAll.filter((x) => x >= D.fast.two).length}.`,
    `Their own games with no anchor (the level from their rating alone, as the first run read everyone): reviewed ${rows.filter((r) => r.ownFree.review !== null).length}, at watch or review ${rows.filter((r) => r.ownFree.watch !== null).length}.`,
    `Engine preparation planted (their first ${PREP} counted moves of every game the judge's best): as the game reads them (anchored), reviewed ${rows.filter((r) => r.prep.review !== null).length} (${per1000(rows.filter((r) => r.prep.review !== null).length, n)} per 1,000), at watch or review ${rows.filter((r) => r.prep.watch !== null).length}; with no anchor, reviewed ${rows.filter((r) => r.prepFree.review !== null).length} (${per1000(rows.filter((r) => r.prepFree.review !== null).length, n)} per 1,000), at watch or review ${rows.filter((r) => r.prepFree.watch !== null).length}.`,
    `At watch or review by reason: ${["one game", "the run", "2nd/3rd", "past Maia's range", "an anchored game or two"].map((w) => `${w} ${rows.filter((r) => r.why.includes(w)).length}`).join(", ")}.`,
  ];
  for (const l of lines) console.log(l);
  writeFileSync(DIR + "read.txt", lines.join("\n") + "\n");
}

if (process.argv[1]?.endsWith("anchored.ts")) {
  const cmd = process.argv[2];
  if (cmd === "keys") keys();
  else if (cmd === "scan") await scan();
  else if (cmd === "plan") await plan(process.argv[3] ?? ".");
  else if (cmd === "judge") await judge();
  else if (cmd === "read") read(process.argv[3] ?? ".");
  else console.log("keys | scan | plan <dir> | judge | read <dir>");
}

