/**
 * The actor (notes/briefs/anticheat-actor.md): real strong players' games to read an account that plays like one against. Detection research
 * on public games (database.lichess.org and Lichess's public game export, CC0) and our own simulated players; nothing here ships.
 *   - `players`: names from a few slices of the month's database, with each one's rating and main clock.
 *   - `games`: strong players (2100 to 2300 and 2350 to 2550) and fast improvers who reach 2050, with GAMES rated games or more in that clock
 *     that month; marked, closed and missing accounts left out (Lichess's public marks).
 *   - `run <slot> <slots>`: each side through the game's own judge and Maia's prices (anticheat-real/judge.ts judgeSide), then Maia's
 *     likeliest moves at other strengths in the same positions (`at`), a second engine's list (`menu`: picking from the judge's own 8 would
 *     hand the reading what it knows), and the judge's score for each listed or likely move it hadn't scored (`more`).
 *   - `keys`, `batch`, `open <dir>`: many more on GitHub's runners, sealed for the key `keys` leaves in the cache.
 * The cache is never committed (packages/sim/data/anticheat-real/ is gitignored); nothing here prints a name.
 *
 *   ANTICHEAT_MONTH=2026-09 npx tsx packages/sim/scripts/anticheat-actor/data.ts players | games | run 0 4 | keys | batch | open <dir>
 */
import { spawnSync } from "node:child_process";
import { appendFileSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { zstdDecompressSync } from "node:zlib";
import { DEFAULT_SETTINGS, RANKED_1V1 } from "@chessroyale/core";
import { duelAnchor } from "@chessroyale/anticheat";
import { HumanUciEngine } from "@chessroyale/chess";
import { STOCKFISH_FULL_BUILD, createNodeEngine } from "@chessroyale/chess/node";
import { duelPositions } from "@chessroyale/chess/duel";
import { maiaProcess } from "../../src/maia-process.ts";
import { CACHE, MONTH, ROOT, fnv1a, speedOf, splitOf, type GameRec, type Speed } from "../anticheat-real/common.ts";
import { judgeSide, toUci, type Judged, type Side } from "../anticheat-real/judge.ts";
import { CHUNK, download, fileSize } from "../anticheat-real/scan.ts";
import { Sealed, makeKeys, sealedFiles, unseal } from "../anticheat-real/seal.ts";

const num = (k: string, d: number) => Number(process.env[k] ?? d);
export const DIR = process.env.ACTOR_DIR ?? CACHE + "actor/";
const GAMES = num("GAMES", 40);
const OTHER_NODES = num("OTHER_NODES", 40_000);
const OTHER_TOP = num("OTHER_TOP", 12);
/** The strengths a simulated cheater really has. */
export const TRUE = [1200, 1600, 2000] as const;
export type Set_ = "2200" | "2400" | "I";
const WANT: Record<Set_, number> = { "2200": num("WANT_2200", 60), "2400": num("WANT_2400", 40), I: num("WANT_I", 20) };
export interface ActorPly extends Judged {
  /** Maia's likeliest moves here at each of TRUE. */
  at?: [string, number][][];
  /** A second engine's list (the full network, OTHER_NODES): what a cheater's own engine would offer, with its scores. */
  menu?: [string, number][];
  /** The judge's scores for moves on that list, or likely ones, that its own search didn't score (the mover's expected score). */
  more?: [string, number][];
}
export type ActorSide = Side & { set: Set_ };
mkdirSync(DIR, { recursive: true });
const sleep = (s: number) => new Promise((r) => setTimeout(r, s * 1000));

async function players(): Promise<void> {
  const size = fileSize();
  const found: Record<string, { r: number; tc: Record<string, number> }> = {};
  const head = Buffer.from([0x50, 0x2a, 0x4d, 0x18, 4, 0, 0, 0]);
  const slices = num("SLICES", 10);
  for (let i = 0; i < slices; i++) {
    const from = Math.floor((size * (i + 0.5)) / slices);
    await download(from, from + 14 * 1024 * 1024, DIR + "slice.zst");
    const buf = readFileSync(DIR + "slice.zst");
    for (let at = buf.indexOf(head); at >= 0 && at + 12 <= buf.length; ) {
      const n = buf.readUInt32LE(at + 8);
      if (at + 12 + n > buf.length) break;
      for (const g of zstdDecompressSync(buf.subarray(at + 12, at + 12 + n)).toString("utf8").split("\n\n[Event ")) {
        const h = (k: string) => new RegExp(`\\[${k} "([^"]*)"\\]`).exec(g)?.[1] ?? "";
        const sp = speedOf(h("TimeControl"));
        if (!sp || h("WhiteTitle") === "BOT" || h("BlackTitle") === "BOT") continue;
        for (const s of ["White", "Black"]) {
          const r = Number(h(s + "Elo"));
          if (!(r >= 1850)) continue;
          const p = (found[h(s).toLowerCase()] ??= { r, tc: {} });
          p.tc[sp] = (p.tc[sp] ?? 0) + 1;
        }
      }
      at = buf.indexOf(head, at + 12 + n);
    }
    console.log(`slice ${i}: ${Object.keys(found).length} players of 1850 and up`);
  }
  writeFileSync(DIR + "players.json", JSON.stringify(found));
}

interface ApiGame {
  id: string;
  createdAt: number;
  status: string;
  winner?: "white" | "black";
  variant: string;
  moves?: string;
  clocks?: number[];
  clock?: { initial: number; increment: number };
  initialFen?: string;
  players: Record<"white" | "black", { user?: { id: string; title?: string }; rating?: number }>;
}
const curl = (args: string[], input?: string): { code: number; body: string } => {
  const r = spawnSync("curl", ["-sS", "-A", "research-script", "-w", "\n%{http_code}", ...args], { input, encoding: "utf8", maxBuffer: 256 * 1024 * 1024 });
  const i = (r.stdout ?? "").lastIndexOf("\n");
  return { code: Number(r.stdout.slice(i + 1)), body: r.stdout.slice(0, i) };
};

async function games(): Promise<void> {
  const all = JSON.parse(readFileSync(DIR + "players.json", "utf8")) as Record<string, { r: number; tc: Record<string, number> }>;
  const count: Record<Set_, number> = { "2200": 0, "2400": 0, I: 0 };
  const done = new Set(existsSync(DIR + "asked.txt") ? readFileSync(DIR + "asked.txt", "utf8").split("\n") : []);
  if (existsSync(DIR + "sides.jsonl"))
    for (const l of readFileSync(DIR + "sides.jsonl", "utf8").split("\n").filter(Boolean)) {
      const s = JSON.parse(l) as ActorSide;
      if (s.n === 0) count[s.set]++;
    }
  // (Whoever shows up more than once in the slices plays often: asked first, each in a fixed random order.)
  const often = (n: string) => (Object.values(all[n]!.tc).reduce((a, b) => a + b, 0) >= 2 ? 0 : 1);
  const order = Object.keys(all).filter((n) => all[n]!.r < 2600).sort((a, b) => often(a) - often(b) || fnv1a(a + "#actor") - fnv1a(b + "#actor"));
  const from = Date.parse(`${MONTH}-01T00:00:00Z`);
  for (let i = 0; i < order.length; i += 300) {
    const ask = order.slice(i, i + 300).filter((n) => !done.has(n));
    if (!ask.length) continue;
    const u = curl(["-X", "POST", "-H", "Content-Type: text/plain", "--data-binary", "@-", "https://lichess.org/api/users?profile=false"], ask.join(","));
    if (u.code !== 200) throw new Error(`users: ${u.code}`);
    const clean = new Set((JSON.parse(u.body) as { id: string; tosViolation?: boolean; disabled?: boolean }[]).filter((x) => !x.tosViolation && !x.disabled).map((x) => x.id));
    for (const name of ask) {
      if ((Object.keys(WANT) as Set_[]).every((k) => count[k] >= WANT[k])) return console.log("done", count);
      if (!clean.has(name)) continue;
      const p = all[name]!;
      const near = p.r >= 2080 && p.r < 2320 ? "2200" : p.r >= 2340 ? "2400" : null;
      if ((near === null || count[near] >= WANT[near]) && (count.I >= WANT.I || p.r > 2250)) continue;
      const sp = Object.entries(p.tc).sort((a, b) => b[1] - a[1])[0]![0] as Speed;
      if (sp === "bullet") continue;
      const url = `https://lichess.org/api/games/user/${encodeURIComponent(name)}?rated=true&perfType=${sp}&since=${from}&until=${from + 31 * 86400_000}&clocks=true&sort=dateAsc&max=${GAMES + 20}`;
      let r = curl(["-H", "Accept: application/x-ndjson", url]);
      if (r.code !== 200) {
        console.log(`refused (${r.code}): waiting a minute`);
        await sleep(61);
        r = curl(["-H", "Accept: application/x-ndjson", url]);
      }
      appendFileSync(DIR + "asked.txt", name + "\n");
      await sleep(0.5);
      const sides: ActorSide[] = [];
      for (const g of (r.code === 200 ? r.body : "").split("\n").filter(Boolean).map((l) => JSON.parse(l) as ApiGame)) {
        const side = g.players.white.user?.id === name ? "w" : "b";
        const me = g.players[side === "w" ? "white" : "black"];
        const op = g.players[side === "w" ? "black" : "white"];
        if (g.variant !== "standard" || g.initialFen || !g.moves || !g.clocks || !g.clock || !me.rating || !op.rating || op.user?.title === "BOT") continue;
        const tc = `${g.clock.initial}+${g.clock.increment}`;
        const moves = toUci(g.moves.split(" "));
        if (speedOf(tc) !== sp || !moves || moves.length < 24 || g.clocks.length < moves.length) continue;
        const clk = g.clocks.map((c) => c / 100);
        const clock = clk.map((_, k) => (k >= 2 ? clk[k - 2]! : g.clock!.initial));
        const think = clk.map((c, k) => Math.max(0, Math.round((clock[k]! - c + (k >= 2 ? g.clock!.increment : 0)) * 1000)));
        const rd = RANKED_1V1.rating.minRd;
        const a = duelAnchor({ r: me.rating, rd }, null);
        sides.push({ key: name, group: "clean", split: splitOf(name), title: me.user?.title ?? "", g: g.id, at: g.createdAt / 1000, tc, side, n: sides.length, rating: me.rating, opp: op.rating, score: !g.winner ? 0.5 : (g.winner === "white") === (side === "w") ? 1 : 0, then: null, level: a.level, above: a.above, rd, moves, think, clock, ev: null, term: g.status, set: "2200" });
      }
      if (sides.length < GAMES) continue;
      const rs = sides.map((s) => s.rating);
      const set = setOf(rs);
      if (set && count[set] >= WANT[set]) continue;
      if (!set) continue;
      count[set]++;
      appendFileSync(DIR + "sides.jsonl", sides.slice(0, GAMES).map((s) => JSON.stringify({ ...s, set })).join("\n") + "\n");
      if ((count["2200"] + count["2400"] + count.I) % 10 === 0) console.log(JSON.stringify(count));
    }
  }
  console.log("out of names", count);
}

/** The judge, the second engine and Maia, and one side through all three. */
async function judging(): Promise<(side: Side) => Promise<ActorPly[]>> {
  const s = DEFAULT_SETTINGS;
  const engine = await createNodeEngine({ nodes: s.engineNodes, hashMb: s.engineHashMb });
  const other = await createNodeEngine({ nodes: OTHER_NODES, hashMb: 32 }, STOCKFISH_FULL_BUILD);
  const maia = new HumanUciEngine(maiaProcess());
  if (!(await maia.init(180_000))) throw new Error(`Maia didn't load: ${maia.error}`);
  return async (side) => {
    const out = (await judgeSide(side, engine, async () => maia)) as ActorPly[];
    const fens = duelPositions(side.moves);
    for (const j of out) {
      if (!j.m) continue;
      j.at = [];
      for (const level of TRUE) j.at.push(((await maia.candidates(fens[j.ply]!, level, null, { temperature: 0, topP: 1, multipv: 20 }))?.moves ?? []).slice(0, 12).map((x) => [x.move, Math.round(x.p * 1e4) / 1e4]));
      j.menu = (await other.topMovesAt(fens[j.ply]!, OTHER_TOP, OTHER_NODES)).map((x) => [x.move, Math.round(x.expected * 1e4) / 1e4]);
      const have = new Set(j.scores!.map((x) => x[0]));
      const likely = [...new Set([...(j.maia ?? []).filter(([, p]) => p >= 0.02), ...j.menu].map(([m]) => m))].filter((m) => !have.has(m));
      if (likely.length) j.more = (await engine.scoreMovesAt(fens[j.ply]!, likely, 80_000)).map((x) => [x.move, Math.round(x.expected * 1e4) / 1e4]);
    }
    return out;
  };
}

async function run(slot: number, slots: number): Promise<void> {
  const judge = await judging();
  const done = new Set<string>();
  for (const f of readdirSync(DIR).filter((x) => /^judged-\d+\.jsonl$/.test(x)))
    for (const l of readFileSync(DIR + f, "utf8").split("\n"))
      try {
        if (l) (({ key, g }) => done.add(key + ":" + g))(JSON.parse(l) as { key: string; g: string });
      } catch {
        // (A line cut off by a stop: judged again.)
      }
  // (Everybody's first games first, so a stop leaves every player read equally far; the 2200s AHEAD blocks, 2 by default, ahead of the rest.)
  const block = (x: Side) => Math.floor(x.n / 5);
  const AHEAD = Number(process.env.AHEAD ?? 2);
  const t0 = Date.now();
  let n = 0;
  for (let idle = 0; idle < 10; ) {
    const mine = readFileSync(DIR + "sides.jsonl", "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l) as ActorSide)
      .filter((x) => (fnv1a(x.key + ":" + x.g) >>> 8) % slots === slot && !done.has(x.key + ":" + x.g));
    mine.sort((x, y) => (block(x) + (x.set === "2200" ? 0 : AHEAD)) - (block(y) + (y.set === "2200" ? 0 : AHEAD)) || fnv1a(x.key) - fnv1a(y.key) || x.n - y.n);
    if (!mine.length) {
      idle++;
      await sleep(30);
      continue;
    }
    idle = 0;
    for (const side of mine.slice(0, 6)) {
      const out = await judge(side);
      done.add(side.key + ":" + side.g);
      appendFileSync(DIR + `judged-${slot}.jsonl`, JSON.stringify({ key: side.key, g: side.g, plies: out }) + "\n");
      if (++n % 20 === 0) console.log(`slot ${slot}: ${n} sides, ${((Date.now() - t0) / 1000 / n).toFixed(1)} s a side`);
    }
  }
  process.exit(0);
}

/** What a set of games makes of a player: the middle of their ratings, or a climb of 120 or more that ends at 2050 or over. */
const setOf = (rs: number[]): Set_ | null => {
  const mid = [...rs].sort((x, y) => x - y)[rs.length >> 1]!;
  return rs[rs.length - 1]! - Math.min(...rs.slice(0, 10)) >= 120 && rs[rs.length - 1]! >= 2050 ? "I" : mid >= 2100 && mid < 2300 ? "2200" : mid >= 2350 && mid < 2550 ? "2400" : null;
};

/** The month file's whole frames inside these bytes, as text, one at a time (the games cut in two between frames are lost). */
function* framesOf(buf: Buffer): Generator<string> {
  const head = Buffer.from([0x50, 0x2a, 0x4d, 0x18, 4, 0, 0, 0]);
  for (let at = buf.indexOf(head); at >= 0 && at + 12 <= buf.length; ) {
    const n = buf.readUInt32LE(at + 8);
    if (at + 12 + n > buf.length) return;
    yield zstdDecompressSync(buf.subarray(at + 12, at + 12 + n)).toString("utf8");
    at = buf.indexOf(head, at + 12 + n);
  }
}
/** A blitz or rapid game with a player of 1900 or more in it, from its PGN (null: any other). */
function strongGame(g: string): GameRec | null {
  const h = (k: string) => new RegExp(`\\[${k} "([^"]*)"\\]`).exec(g)?.[1] ?? "";
  const [rw, rb] = [Number(h("WhiteElo")), Number(h("BlackElo"))];
  if (!(rw >= 1900 || rb >= 1900) || !rw || !rb) return null;
  const tc = h("TimeControl");
  const sp = speedOf(tc);
  if (!sp || sp === "bullet" || !/^"?Rated|^\[Event "Rated/.test(g) || h("WhiteTitle") === "BOT" || h("BlackTitle") === "BOT") return null;
  const body = g.slice(g.indexOf("\n\n") + 2);
  const clk = [...body.matchAll(/\[%clk (\d+):(\d+):(\d+(?:\.\d+)?)\]/g)].map((m) => Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]));
  const san = body.replace(/\{[^}]*\}/g, " ").split(/\s+/).filter((t) => t && !/^\d+\.+$/.test(t) && !/^(1-0|0-1|1\/2-1\/2|\*)$/.test(t)).map((t) => t.replace(/[?!]+$/, ""));
  if (san.length < 24 || clk.length < san.length) return null;
  const at = Date.parse(`${h("UTCDate").replaceAll(".", "-")}T${h("UTCTime")}Z`) / 1000;
  return [h("Site").split("/").pop()!, at, tc, h("White"), h("Black"), rw, rb, h("WhiteTitle"), h("BlackTitle"), h("Result") === "1-0" ? 1 : h("Result") === "0-1" ? 0 : 0.5, h("Termination"), san.join(" "), clk, null];
}

/** Many more on GitHub's runners (batch.yml): each shard reads its own stretch of the month; what comes back is sealed under ACTOR_PUB. */
async function batch(): Promise<void> {
  const [k, n] = (process.env.SHARD ?? "0/1").split("/").map(Number) as [number, number];
  const size = fileSize();
  const chunks = Math.floor(size / CHUNK);
  const first = Math.floor(((k + 0.5) / n) * chunks);
  // (Each game kept as its own bytes: a game's strings are slices of the whole stretch's text, which would stay in memory with them.)
  const by = new Map<string, { raw: Buffer; at: number; r: number; side: "w" | "b" }[]>();
  for (let c = first; c < Math.min(chunks, first + num("STRETCH", 2)); c++) {
    const file = tmpdir() + `/actor-${k}.zst`;
    await download(c * CHUNK, (c + 1) * CHUNK, file);
    for (const text of framesOf(readFileSync(file)))
      for (const g of text.split("\n\n[Event ")) {
        const rec = strongGame(g);
        if (!rec) continue;
        const raw = Buffer.from(JSON.stringify(rec));
        for (const side of ["w", "b"] as const) {
          const r = side === "w" ? rec[5] : rec[6];
          if (r < 1900 || r >= 2600) continue;
          const key = Buffer.from(`${(side === "w" ? rec[3] : rec[4]).toLowerCase()}|${speedOf(rec[2])}`).toString();
          const x = { raw, at: rec[1], r, side };
          const have = by.get(key);
          if (have) have.push(x);
          else by.set(key, [x]);
        }
      }
    console.log(`shard ${k}/${n}: stretch ${c} read, ${by.size} players`);
  }
  const groups: Record<Set_, string[]> = { "2200": [], "2400": [], I: [] };
  for (const [key, g] of by) {
    if (g.length < GAMES) continue;
    g.sort((x, y) => x.at - y.at);
    const set = setOf(g.slice(0, GAMES).map((x) => x.r));
    if (set) groups[set].push(key);
  }
  for (const g of Object.values(groups)) g.sort((x, y) => fnv1a(x + "#actor") - fnv1a(y + "#actor"));
  console.log(`shard ${k}/${n}: 2200 ${groups["2200"].length}, 2400 ${groups["2400"].length}, improvers ${groups.I.length}; ${(process.resourceUsage().maxRSS / 1e6).toFixed(1)} GB at most`);
  mkdirSync(ROOT + "reports/anticheat-actor", { recursive: true });
  const out = new Sealed(ROOT + `reports/anticheat-actor/part-${k}.sealed`, process.env.ACTOR_PUB ?? "");
  const judge = await judging();
  const rd = RANKED_1V1.rating.minRd;
  const until = Date.now() + num("MINUTES", 75) * 60_000;
  let done = 0;
  for (let i = 0; Date.now() < until && Object.values(groups).some((g) => i < g.length); i++)
    for (const set of ["2200", "2400", "2200", "I"] as const) {
      const id = groups[set].shift();
      if (!id || Date.now() >= until) continue;
      const key = id.split("|")[0]!;
      const sides: (ActorSide & { plies: ActorPly[] })[] = [];
      for (const [j, { raw, side }] of by.get(id)!.slice(0, num("TAKE", GAMES)).entries()) {
        const rec = JSON.parse(raw.toString("utf8")) as GameRec;
        const moves = toUci(rec[11].split(" "));
        if (!moves || moves.length < 24) continue;
        const [base, inc] = rec[2].split("+").map(Number) as [number, number];
        const rating = side === "w" ? rec[5] : rec[6];
        const a = duelAnchor({ r: rating, rd }, null);
        const clock = rec[12].map((_, t) => (t >= 2 ? rec[12][t - 2]! : base));
        const think = rec[12].map((c, t) => Math.max(0, Math.round((clock[t]! - c + (t >= 2 ? inc : 0)) * 1000)));
        const s: ActorSide = { key, group: "clean", split: splitOf(key), title: side === "w" ? rec[7] : rec[8], g: rec[0], at: rec[1], tc: rec[2], side, n: j, rating, opp: side === "w" ? rec[6] : rec[5], score: side === "w" ? rec[9] : 1 - rec[9], then: null, level: a.level, above: a.above, rd, moves, think, clock, ev: null, term: rec[10], set };
        sides.push({ ...s, plies: await judge(s) });
      }
      if (sides.length) out.line(JSON.stringify(sides));
      if (++done % 3 === 0) console.log(`shard ${k}/${n}: ${done} players`);
    }
  console.log(`shard ${k}/${n} done: ${done} players`);
  process.exit(0);
}

/** An unzipped artifact's players into the cache: Lichess's marks looked up, the marked, closed and missing left out, names made hashes. */
function open(dir: string): void {
  const got = sealedFiles(dir, "part-").flatMap((f) => unseal(f, DIR + "key.pem")).map((l) => JSON.parse(l) as (ActorSide & { plies: ActorPly[] })[]);
  const names = [...new Set(got.map((g) => g[0]!.key))];
  const clean = new Set<string>();
  for (let i = 0; i < names.length; i += 300) {
    const u = curl(["-X", "POST", "-H", "Content-Type: text/plain", "--data-binary", "@-", "https://lichess.org/api/users?profile=false"], names.slice(i, i + 300).join(","));
    if (u.code !== 200) throw new Error(`users: ${u.code}`);
    for (const x of JSON.parse(u.body) as { id: string; tosViolation?: boolean; disabled?: boolean }[]) if (!x.tosViolation && !x.disabled) clean.add(x.id);
  }
  const have = new Set(existsSync(DIR + "sides.jsonl") ? readFileSync(DIR + "sides.jsonl", "utf8").split("\n").filter(Boolean).map((l) => (JSON.parse(l) as Side).key) : []);
  let kept = 0;
  for (const g of got) {
    const name = g[0]!.key;
    const key = "b" + fnv1a(name + "#actor").toString(36);
    if (!clean.has(name) || have.has(name) || have.has(key)) continue;
    have.add(key);
    kept++;
    appendFileSync(DIR + "sides.jsonl", g.map(({ plies: _p, ...x }) => JSON.stringify({ ...x, key })).join("\n") + "\n");
    appendFileSync(DIR + "judged-99.jsonl", g.map((x) => JSON.stringify({ key, g: x.g, plies: x.plies })).join("\n") + "\n");
  }
  console.log(`${got.length} players back, ${clean.size} of ${names.length} clean, ${kept} added`);
}

const [mode, a, b] = process.argv.slice(2);
if (process.argv[1]?.endsWith("anticheat-actor/data.ts")) {
  if (mode === "players") await players();
  else if (mode === "games") await games();
  else if (mode === "keys") console.log(makeKeys(DIR));
  else if (mode === "batch") await batch();
  else if (mode === "open") open(a!);
  else if (mode === "run") await run(Number(a), Number(b));
  else throw new Error("players | games | run <slot> <slots> | keys | batch | open <dir>");
}
