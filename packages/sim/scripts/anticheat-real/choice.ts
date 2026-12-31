/**
 * Fair play on real games, the move-choice read: the 1 v 1 check counts each move as near the engine's best, good or a mistake. This
 * measures reading the move itself instead: how likely each legal move is for a person at the level, against how likely it is for an
 * engine's reader. Fresh players (a month no earlier run read), in a fit half and a held-out half (common.ts splitOf).
 *   - `plan`: the sample from the month's first ranges (scan.ts), as the cache's sides.jsonl, a few games of everybody at a time, so a
 *     partial judging run holds every player's first games. `judge.ts run <slot> <slots>` then judges them.
 *   - `marked`: sides-marked.jsonl, players Lichess marked among others at random; `labels`: who among the sample is clean.
 *   - `keys`, `batch`, `collect <dir>`: the same on GitHub's runners (batch.yml), each drawing its own share; choice-read.ts reads it all.
 *
 *   ANTICHEAT_MONTH=2026-07 npx tsx packages/sim/scripts/anticheat-real/choice.ts plan
 */
import { spawn, spawnSync } from "node:child_process";
import { createReadStream, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { createInterface } from "node:readline";
import { createGunzip } from "node:zlib";
import { FAIRPLAY, RANKED_1V1, glickoUpdate } from "@chessroyale/core";
import { duelAnchor } from "@chessroyale/anticheat";
import { CACHE, ROOT, fnv1a, groupOf, sampled, speedOf, splitOf, type GameRec } from "./common.ts";
import { toUci, type Side } from "./judge.ts";
import type { Label } from "./labels.ts";
import { Sealed, makeKeys, sealedFiles, unseal } from "./seal.ts";

const GAMES = Number(process.env.CHOICE_GAMES ?? 20);
const PER_BAND = Number(process.env.CHOICE_BAND ?? 90);
/** Rating bands by the median rating of the games read. */
export const CHOICE_BANDS = [0, 1200, 1500, 1800, 2100, 2400, 4000];
const sleep = (s: number) => new Promise((r) => setTimeout(r, s * 1000));

function ask(ids: string[]): { status: number; body: string } {
  const r = spawnSync("curl", ["-sS", "-X", "POST", "-H", "Content-Type: text/plain", "-H", "Accept: application/json", "-A", "research-script", "--data-binary", "@-", "-w", "\n%{http_code}", "https://lichess.org/api/users?profile=false"], { input: ids.join(","), encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
  const out = r.stdout ?? "";
  const i = out.lastIndexOf("\n");
  return { status: Number(out.slice(i + 1)) || 0, body: out.slice(0, i) };
}

/** Lichess's public labels (slow.ts's way: 300 a request, one at a time, a minute after a refusal), kept in the cache. */
async function labelsFor(names: string[]): Promise<Record<string, Label>> {
  const file = CACHE + "labels.json";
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
    const seen = new Set<string>();
    for (const u of JSON.parse(r.body) as { id: string; tosViolation?: boolean; disabled?: boolean; closed?: boolean; seenAt?: number; createdAt?: number; title?: string }[]) {
      seen.add(u.id);
      labels[u.id] = { tos: !!u.tosViolation, disabled: !!(u.disabled || u.closed), seen: u.seenAt ?? null, created: u.createdAt ?? null, title: u.title ?? "", perfs: {} };
    }
    for (const id of ids) if (!seen.has(id)) labels[id] = { tos: false, disabled: false, seen: null, created: null, title: "", perfs: {}, missing: true };
    i += ids.length;
    writeFileSync(file, JSON.stringify(labels));
    if (i < todo.length) await sleep(20);
  }
  return labels;
}

const median = (x: number[]) => [...x].sort((a, b) => a - b)[Math.floor(x.length / 2)]!;

async function* games(): AsyncGenerator<GameRec> {
  const done = readdirSync(CACHE).flatMap((f) => (/^done-\d+$/.test(f) && Number(f.slice(5)) < RANGES ? [Number(f.slice(5))] : [])).sort((a, b) => a - b);
  console.log(`${done.length} ranges read`);
  for (const c of done) for await (const l of createInterface({ input: createReadStream(CACHE + `games-${c}.jsonl.gz`).pipe(createGunzip()) })) if (l) yield JSON.parse(l) as GameRec;
}

type SetName = "R" | "I" | "N" | "M";
/** The month's first ranges the sample is drawn from (the same wherever it's worked out). */
const RANGES = Number(process.env.CHOICE_RANGES ?? 40);
const IMPROVERS = Number(process.env.CHOICE_I ?? 100);
const NEW = Number(process.env.CHOICE_N ?? 80);

/**
 * The sample, worked out from the first ranges alone, so a runner and this box draw the same one and nothing about it is written down:
 *   R: at random by band (twice as many at 2400 and over), their first games; I: players who climbed past the anchor's growth within its
 *   games, from there on, read at the top of their rating as a review reads them; N: a first game at the starting rating, the deviation
 *   narrowing game by game. M (this box only, `marked`): players Lichess marked among others at random. Labels are read afterwards.
 */
async function plan(mode: "sample" | "marked", shard: [number, number] = [0, 1]): Promise<void> {
  const A = FAIRPLAY.duel.human.anchor;
  const R = RANKED_1V1.rating;
  const by = new Map<string, Record<string, [number, number][]>>();
  for await (const r of games()) {
    const sp = speedOf(r[2])!;
    for (const [name, rating, title] of [[r[3], r[5], r[7]], [r[4], r[6], r[8]]] as const) {
      if (!sampled(name) && !title) continue;
      const k = name.toLowerCase();
      let a = by.get(k);
      if (!a) by.set(k, (a = {}));
      (a[sp] ??= []).push([r[1], rating]);
    }
  }
  const main = new Map<string, { speed: string; list: [number, number][] }>();
  for (const [k, per] of by) {
    const [speed, list] = Object.entries(per).sort((a, b) => b[1].length - a[1].length || (a[0] < b[0] ? -1 : 1))[0]!;
    if (list.length >= GAMES) main.set(k, { speed, list: list.sort((a, b) => a[0] - b[0]) });
  }
  const order = [...main.keys()].sort((a, b) => fnv1a(a + "#choice") - fnv1a(b + "#choice") || (a < b ? -1 : 1));
  const picked = new Map<string, { set: SetName; from: number }>();
  let group = (_: string): string => "clean";
  if (mode === "marked") {
    // (Past the sample's own players: the order from its far end.)
    const some = [...order].reverse().slice(0, Number(process.env.CHOICE_LABEL ?? 9000));
    const labels = await labelsFor(some);
    group = (k) => groupOf(labels[k]) ?? "none";
    for (const k of some) if (group(k) === "gone" || group(k) === "marked") picked.set(k, { set: "M", from: 0 });
  } else {
    const climbAt = (k: string) => main.get(k)!.list.findIndex((x, n, l) => n >= A.games && n + GAMES <= l.length && x[1] - l[n - A.games]![1] > A.growth);
    for (const k of order) {
      if ([...picked.values()].filter((p) => p.set === "I").length >= IMPROVERS) break;
      const n = climbAt(k);
      if (n >= 0) picked.set(k, { set: "I", from: n });
    }
    let fresh = 0;
    for (const k of order) if (fresh < NEW && !picked.has(k) && main.get(k)!.list[0]![1] === R.start) picked.set(k, { set: "N", from: 0 }), fresh++;
    const per = CHOICE_BANDS.map(() => 0);
    for (const k of order) {
      if (picked.has(k)) continue;
      const m = median(main.get(k)!.list.slice(0, GAMES).map((x) => x[1]));
      const b = CHOICE_BANDS.findIndex((lo, i) => m >= lo && m < CHOICE_BANDS[i + 1]!);
      if (per[b]! >= PER_BAND * (b === 5 ? 2 : 1)) continue;
      per[b]!++;
      picked.set(k, { set: "R", from: 0 });
    }
  }
  const rank = new Map([...picked.keys()].sort((a, b) => fnv1a(a + "#run") - fnv1a(b + "#run") || (a < b ? -1 : 1)).map((k, i) => [k, i]));
  const at = new Map<string, Map<number, number>>();
  for (const [k, p] of picked) if (rank.get(k)! % shard[1] === shard[0]) at.set(k, new Map(main.get(k)!.list.flatMap(([t], n) => (n >= p.from && n < p.from + GAMES ? [[t, n - p.from] as const] : []))));
  const out: (Side & { set: SetName })[] = [];
  for await (const r of games()) {
    for (const side of ["w", "b"] as const) {
      const key = r[side === "w" ? 3 : 4].toLowerCase();
      const n = at.get(key)?.get(r[1]);
      if (n === undefined || speedOf(r[2]) !== main.get(key)!.speed) continue;
      const moves = toUci(r[11].split(" "));
      if (!moves) continue;
      const [base, inc] = r[2].split("+").map(Number) as [number, number];
      const clock = r[12].map((_, i) => (i >= 2 ? r[12][i - 2]! : base));
      const think = r[12].map((c, i) => Math.max(0, Math.round((clock[i]! - c + (i >= 2 ? inc : 0)) * 1000)));
      const rating = side === "w" ? r[5] : r[6];
      out.push({ set: picked.get(key)!.set, key, group: group(key) as Side["group"], split: splitOf(key), title: "", g: r[0], at: r[1], tc: r[2], side, n, rating, opp: side === "w" ? r[6] : r[5], score: side === "w" ? r[9] : 1 - r[9], then: null, level: 0, above: false, rd: R.minRd, moves, think, clock, ev: null, term: r[10] });
    }
  }
  // (Each side's level; a new account's deviation narrows game by game.)
  out.sort((a, b) => rank.get(a.key)! - rank.get(b.key)! || a.n - b.n);
  let rd: number = R.minRd;
  for (const s of out) {
    if (s.n === 0) rd = s.set === "N" ? R.startRd : R.minRd;
    s.rd = rd;
    Object.assign(s, duelAnchor({ r: s.rating, rd }, null));
    if (s.set === "N") rd = glickoUpdate({ rating: s.rating, rd }, { rating: s.opp, rd: R.minRd }, s.score).rd;
  }
  const block = (s: Side) => Math.floor(s.n / 5);
  out.sort((a, b) => block(a) - block(b) || rank.get(a.key)! - rank.get(b.key)! || a.n - b.n);
  writeFileSync(CACHE + `sides${mode === "marked" ? "-marked" : ""}.jsonl`, out.map((s) => JSON.stringify(s)).join("\n") + "\n");
  const count = (g: SetName) => [...picked.values()].filter((x) => x.set === g).length;
  console.log(`${main.size} players with ${GAMES}+ games; at random ${count("R")}, improvers ${count("I")}, new ${count("N")}, marked ${count("M")}; ${out.length} sides in this share`);
}

/** Lichess's labels for the sample's players (this box, afterwards): who among them is clean. */
async function labelSample(): Promise<void> {
  await labelsFor([...new Set(readFileSync(CACHE + "sides.jsonl", "utf8").split("\n").filter(Boolean).map((l) => (JSON.parse(l) as Side).key))]);
}

/**
 * `batch` (GitHub's runners, one shard each): the first ranges scanned, this shard's share of the sample drawn and judged by 4 processes
 * until CHOICE_MINUTES are up, then the other engine's read; the numbers sealed under the run's public key (seal.ts), nothing else kept.
 */
async function batch(): Promise<void> {
  const [k, n] = (process.env.SHARD ?? "0/1").split("/").map(Number) as [number, number];
  const pub = process.env.ANCHOR_PUB;
  if (!pub) throw new Error("ANCHOR_PUB is not set");
  const here = (f: string) => ROOT + "packages/sim/scripts/anticheat-real/" + f;
  const run = (args: string[], until = Infinity) =>
    new Promise<void>((done) => {
      const c = spawn("npx", ["tsx", ...args], { stdio: "inherit", detached: true, env: { ...process.env, SCAN_RANGES: String(RANGES) } });
      const t = Number.isFinite(until) ? setTimeout(() => process.kill(-c.pid!, "SIGTERM"), Math.max(1000, until - Date.now())) : null;
      c.on("exit", () => {
        if (t) clearTimeout(t);
        done();
      });
    });
  const t0 = Date.now();
  await run([here("scan.ts"), "4"]);
  await plan("sample", [k, n]);
  const minutes = Number(process.env.CHOICE_MINUTES ?? 120);
  const four = (f: string, cmd: string, end: number) => Promise.all([0, 1, 2, 3].map((i) => run([here(f), cmd, String(i), "4"], t0 + end * 60_000)));
  await four("judge.ts", "run", minutes * 0.82);
  await four("choice.ts", "alt", minutes);
  mkdirSync(ROOT + "batch-out/", { recursive: true });
  const out = new Sealed(ROOT + `batch-out/choice-${k}.sealed`, pub);
  let lines = 0;
  for (const kind of ["judged", "alt"]) {
    for (const f of readdirSync(CACHE).filter((x) => new RegExp(`^${kind}-\\d+\\.jsonl$`).test(x)))
      for (const l of readFileSync(CACHE + f, "utf8").split("\n")) if (l) out.line(kind + " " + l), lines++;
  }
  console.log(`shard ${k}/${n}: ${lines} lines sealed after ${Math.round((Date.now() - t0) / 60_000)} minutes`);
}

/** `collect <dir>`: a run's sealed shards opened into the cache, beside what this box judged. */
function collect(dir: string): void {
  sealedFiles(dir, "choice-").forEach((f, i) => {
    const by: Record<string, string[]> = { judged: [], alt: [] };
    for (const l of unseal(f, CACHE + "key.pem")) by[l.slice(0, l.indexOf(" "))]!.push(l.slice(l.indexOf(" ") + 1));
    for (const [kind, ls] of Object.entries(by)) writeFileSync(CACHE + `${kind}-${100 + i}.jsonl`, ls.join("\n") + "\n");
    console.log(`${by.judged!.length} sides, ${by.alt!.length} read by the other engine`);
  });
}

/**
 * `alt <slot> <slots>`: the top 3 of another engine than the judge's (the full network, CHOICE_ALT_NODES) at the counted plies of the
 * held-out half's random sides (and two games each of the fit half's), for the engine users planted on them: their engine isn't the judge's, as a real one's isn't.
 */
const ALT = Number(process.env.CHOICE_ALT_NODES ?? 300_000);
async function alt(slot: number, slots: number): Promise<void> {
  const { createNodeEngine, STOCKFISH_FULL_BUILD } = await import("@chessroyale/chess/node");
  const { duelPositions } = await import("@chessroyale/chess/duel");
  const { duelSkip } = await import("@chessroyale/anticheat");
  const { appendFileSync } = await import("node:fs");
  const engine = await createNodeEngine({ nodes: ALT, hashMb: 64 }, STOCKFISH_FULL_BUILD);
  const file = CACHE + `alt-${slot}.jsonl`;
  const lines = (re: RegExp) => readdirSync(CACHE).filter((f) => re.test(f)).flatMap((f) => readFileSync(CACHE + f, "utf8").split("\n").filter(Boolean));
  const done = new Set(lines(/^alt-\d+\.jsonl$/).map((l) => (JSON.parse(l) as { id: string }).id));
  const sides = new Map(readFileSync(CACHE + "sides.jsonl", "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l) as Side).filter((s) => (s as Side & { set?: string }).set === "R" && (s.split === 1 || s.n < 2)).map((s) => [s.key + ":" + s.g, s]));
  for (;;) {
    let did = 0;
    const judged = lines(/^judged-\d+\.jsonl$/);
    for (let i = slot; i < judged.length; i += slots) {
      let o: { key: string; g: string; plies: { ply: number; m?: Parameters<typeof duelSkip>[0] }[] };
      try {
        o = JSON.parse(judged[i]!) as typeof o;
      } catch {
        continue;
      }
      const id = o.key + ":" + o.g;
      const s = sides.get(id);
      if (!s || done.has(id)) continue;
      const fens = duelPositions(s.moves);
      const top: Record<number, string[]> = {};
      for (const j of o.plies) if (j.m && duelSkip(j.m) === null) top[j.ply] = (await engine.topMovesAt(fens[j.ply]!, 3, ALT)).map((x) => x.move);
      appendFileSync(file, JSON.stringify({ id, top }) + "\n");
      done.add(id);
      did++;
    }
    if (!did) break;
  }
  engine.close();
  process.exit(0);
}
if (process.argv[2] === "alt") await alt(Number(process.argv[3]), Number(process.argv[4]));
else if (process.argv[2] === "plan") await plan("sample");
else if (process.argv[2] === "marked") await plan("marked");
else if (process.argv[2] === "labels") await labelSample();
else if (process.argv[2] === "keys") console.log("ANCHOR_PUB=" + makeKeys(CACHE));
else if (process.argv[2] === "batch") await batch();
else if (process.argv[2] === "collect") collect(process.argv[3]!);
