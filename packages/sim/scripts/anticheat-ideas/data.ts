/**
 * Fair play ideas (notes/briefs/anticheat-stronger.md): fresh public games to measure ideas on, from a month no earlier run read.
 *   - `players`: names from a few slices of the month's open database (database.lichess.org, CC0), each with the clock it plays most.
 *   - `games`: some of them, evenly over the rating bands, in a fixed random order: their month's rated games in that clock, as sides
 *     (judge.ts's Side), the first GAMES of each. Improvers (a rise of 150 or more over their games read) are kept on purpose.
 *   - `run <slot> <slots>`: each side through the game's own judge and Maia's pricing (judge.ts judgeSide), and a second engine (the
 *     full network, OTHER_NODES) giving its three best moves in each judged position: what an engine other than the judge's would play.
 *   - `keys`, `batch`, `open <dir>`: many more on GitHub's runners (batch.yml). Each shard reads its own stretch of the month, picks
 *     players with GAMES games or more there (evenly over the rating bands and improvers, by a hash of the name), and judges whole
 *     players until MINUTES are up. No list of games goes up with the job, and what comes back is sealed (seal.ts) under IDEAS_PUB,
 *     whose private half stays in the cache; `open` adds an unzipped artifact's players to it.
 * The cache is never committed (packages/sim/data/anticheat-real/ is gitignored); nothing here prints a name.
 *
 *   ANTICHEAT_MONTH=2026-08 npx tsx packages/sim/scripts/anticheat-ideas/data.ts players | games | labels | run 0 4 | keys | batch | open <dir>
 */
import { spawnSync } from "node:child_process";
import { appendFileSync, existsSync, mkdirSync, openSync, readFileSync, readSync, readdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { zstdDecompressSync } from "node:zlib";
import { DEFAULT_SETTINGS, RANKED_1V1 } from "@chessroyale/core";
import { duelAnchor } from "@chessroyale/anticheat";
import { HumanUciEngine, type UciEngine } from "@chessroyale/chess";
import { STOCKFISH_FULL_BUILD, createNodeEngine } from "@chessroyale/chess/node";
import { duelPositions } from "@chessroyale/chess/duel";
import { maiaProcess } from "../../src/maia-process.ts";
import { CACHE, MONTH, ROOT, fnv1a, speedOf, splitOf, type GameRec, type Speed } from "../anticheat-real/common.ts";
import { judgeSide, toUci, type Judged, type Side } from "../anticheat-real/judge.ts";
import { CHUNK, chunkGames, download, fileSize } from "../anticheat-real/scan.ts";

import { Sealed, makeKeys, sealedFiles, unseal } from "../anticheat-real/seal.ts";

const num = (k: string, d: number) => Number(process.env[k] ?? d);
/** IDEAS_SET=<name>: another sample beside the first, in its own folder. BETWEEN=2100-2300: only players rated there, seen twice in the slices. */
export const DIR = CACHE + (process.env.IDEAS_SET ? `ideas-${process.env.IDEAS_SET}/` : "ideas/");
const BETWEEN = process.env.BETWEEN?.split("-").map(Number) as [number, number] | undefined;
const GAMES = num("GAMES", 24);
const PER_BAND = num("PER_BAND", 30);
const IMPROVERS = num("IMPROVERS", 40);
export const OTHER_NODES = num("OTHER_NODES", 60_000);
/** More than 3: the second engine's best this many, kept with their scores (`menu`). */
const OTHER_TOP = num("OTHER_TOP", 3);
const BANDS = [800, 1200, 1500, 1800, 2100, 2400];
const sleep = (s: number) => new Promise((r) => setTimeout(r, s * 1000));
mkdirSync(DIR, { recursive: true });

async function players(): Promise<void> {
  const size = fileSize();
  const found: Record<string, { r: number; tc: Record<string, number> }> = {};
  for (let i = 0; i < 6; i++) {
    const from = Math.floor((size * (i + 0.5)) / 6);
    const file = DIR + "slice.zst";
    await download(from, from + 14 * 1024 * 1024, file);
    const buf = readFileSync(file);
    const head = Buffer.from([0x50, 0x2a, 0x4d, 0x18, 4, 0, 0, 0]);
    let at = buf.indexOf(head);
    while (at >= 0 && at + 12 <= buf.length) {
      const n = buf.readUInt32LE(at + 8);
      if (at + 12 + n > buf.length) break;
      const text = zstdDecompressSync(buf.subarray(at + 12, at + 12 + n)).toString("utf8");
      for (const g of text.split("\n\n[Event ")) {
        const h = (k: string) => new RegExp(`\\[${k} "([^"]*)"\\]`).exec(g)?.[1] ?? "";
        const sp = speedOf(h("TimeControl"));
        if (!sp || h("WhiteTitle") === "BOT" || h("BlackTitle") === "BOT") continue;
        for (const s of ["White", "Black"]) {
          const name = h(s).toLowerCase();
          const p = (found[name] ??= { r: Number(h(s + "Elo")), tc: {} });
          p.tc[sp] = (p.tc[sp] ?? 0) + 1;
        }
      }
      at = buf.indexOf(head, at + 12 + n);
    }
    console.log(`slice ${i}: ${Object.keys(found).length} players`);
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
  players: Record<"white" | "black", { user?: { id: string; title?: string }; rating?: number; provisional?: boolean }>;
}

/** A player's rated games of the month in one clock family, oldest first. */
function gamesOf(name: string, sp: Speed): ApiGame[] | null {
  const from = Date.parse(`${MONTH}-01T00:00:00Z`);
  const url = `https://lichess.org/api/games/user/${encodeURIComponent(name)}?rated=true&perfType=${sp}&since=${from}&until=${from + 31 * 86400_000}&clocks=true&sort=dateAsc&max=${num("MAX", 90)}`;
  const r = spawnSync("curl", ["-sS", "-H", "Accept: application/x-ndjson", "-A", "research-script", "-w", "\n%{http_code}", url], { encoding: "utf8", maxBuffer: 256 * 1024 * 1024 });
  const i = (r.stdout ?? "").lastIndexOf("\n");
  if (Number(r.stdout.slice(i + 1)) !== 200) return null;
  return r.stdout.slice(0, i).split("\n").filter(Boolean).map((l) => JSON.parse(l) as ApiGame);
}

async function games(): Promise<void> {
  const all = JSON.parse(readFileSync(DIR + "players.json", "utf8")) as Record<string, { r: number; tc: Record<string, number> }>;
  const order = Object.keys(all).sort((a, b) => fnv1a(a + "#ideas") - fnv1a(b + "#ideas"));
  const count = BANDS.map(() => 0);
  let improvers = 0;
  let asked = 0;
  const done = new Set<string>(existsSync(DIR + "asked.txt") ? readFileSync(DIR + "asked.txt", "utf8").split("\n") : []);
  if (existsSync(DIR + "sides.jsonl"))
    for (const l of readFileSync(DIR + "sides.jsonl", "utf8").split("\n")) {
      if (!l) continue;
      const s = JSON.parse(l) as Side & { set: string; band: number };
      if (s.n === 0) s.set === "I" ? improvers++ : count[s.band]!++;
    }
  for (const name of order) {
    if (count.every((c) => c >= PER_BAND) && improvers >= IMPROVERS) break;
    if (done.has(name)) continue;
    const p = all[name]!;
    if (BETWEEN && (p.r < BETWEEN[0] || p.r >= BETWEEN[1] || Math.max(...Object.values(p.tc)) < 2)) continue;
    const band = BANDS.filter((b) => p.r >= b).length - 1;
    if (band < 0 || p.r >= 2700) continue;
    // (Once a band is full only improvers are looked for, among players well inside Maia's range.)
    if (count[band]! >= PER_BAND && (improvers >= IMPROVERS || p.r > 2200)) continue;
    const sp = (Object.entries(p.tc).sort((a, b) => b[1] - a[1])[0]![0] as Speed) ?? "blitz";
    let gs = gamesOf(name, sp);
    if (gs === null) {
      console.log("refused: waiting a minute");
      await sleep(60);
      gs = gamesOf(name, sp) ?? [];
    }
    asked++;
    appendFileSync(DIR + "asked.txt", name + "\n");
    await sleep(0.5);
    const sides: Side[] = [];
    for (const g of gs) {
      const side = g.players.white.user?.id === name ? "w" : "b";
      const me = g.players[side === "w" ? "white" : "black"];
      const op = g.players[side === "w" ? "black" : "white"];
      if (g.variant !== "standard" || g.initialFen || !g.moves || !g.clocks || !g.clock || !me.rating || !op.rating || op.user?.title === "BOT") continue;
      const tc = `${g.clock.initial}+${g.clock.increment}`;
      if (speedOf(tc) !== sp) continue;
      const moves = toUci(g.moves.split(" "));
      if (!moves || moves.length < 24) continue;
      const clk = g.clocks.map((c) => c / 100);
      const think = clk.map((c, i) => Math.max(0, Math.round(((i >= 2 ? clk[i - 2]! : g.clock!.initial) - c + (i >= 2 ? g.clock!.increment : 0)) * 1000)));
      const clock = clk.map((_, i) => (i >= 2 ? clk[i - 2]! : g.clock!.initial));
      const n = sides.length;
      const then = n >= 50 ? sides[n - 50]!.rating : null;
      const rd = RANKED_1V1.rating.minRd;
      const a = duelAnchor({ r: me.rating, rd }, then === null ? null : { r: then, rd });
      sides.push({ key: name, group: "clean", split: splitOf(name), title: me.user?.title ?? "", g: g.id, at: g.createdAt / 1000, tc, side, n, rating: me.rating, opp: op.rating, score: !g.winner ? 0.5 : (g.winner === "white") === (side === "w") ? 1 : 0, then, level: a.level, above: a.above, rd, moves, think, clock, ev: null, term: g.status });
    }
    if (sides.length < GAMES) continue;
    // An improver: some run of GAMES games ending 150 or more above where it began. Read there; anyone else from their first game.
    const { start, rise } = steepest(sides.map((x) => x.rating));
    const set = count[band]! < PER_BAND ? "R" : rise >= 150 ? "I" : null;
    if (!set || (set === "I" && improvers >= IMPROVERS)) continue;
    set === "R" ? count[band]!++ : improvers++;
    const kept = sides.slice(set === "I" ? start : 0, (set === "I" ? start : 0) + GAMES);
    appendFileSync(DIR + "sides.jsonl", kept.map((s, n) => JSON.stringify({ ...s, n, set, band })).join("\n") + "\n");
    if (asked % 10 === 0) console.log(`asked ${asked}: ${count.join("/")} at random, ${improvers} improvers`);
  }
  console.log(`done, asked ${asked}: ${count.join("/")} at random, ${improvers} improvers`);
}

/** Lichess's public marks for the kept players: a marked, closed or missing account is left out of the clean ones when they're read. */
async function labels(): Promise<void> {
  const keys = [...new Set(readFileSync(DIR + "sides.jsonl", "utf8").split("\n").filter(Boolean).map((l) => (JSON.parse(l) as Side).key))];
  const out: Record<string, { tos: boolean; closed: boolean }> = {};
  for (let i = 0; i < keys.length; i += 300) {
    const r = spawnSync("curl", ["-sS", "-X", "POST", "-H", "Content-Type: text/plain", "-A", "research-script", "--data-binary", "@-", "https://lichess.org/api/users?profile=false"], { input: keys.slice(i, i + 300).join(","), encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
    for (const u of JSON.parse(r.stdout) as { id: string; tosViolation?: boolean; disabled?: boolean }[]) out[u.id] = { tos: !!u.tosViolation, closed: !!u.disabled };
  }
  writeFileSync(DIR + "labels.json", JSON.stringify(out));
  const v = keys.map((k) => out[k]);
  console.log(`${keys.length} players: ${v.filter((x) => x?.tos).length} marked, ${v.filter((x) => x?.closed && !x.tos).length} closed, ${v.filter((x) => !x).length} missing`);
}

async function engines() {
  const s = DEFAULT_SETTINGS;
  const engine = await createNodeEngine({ nodes: s.engineNodes, hashMb: s.engineHashMb });
  const other = await createNodeEngine({ nodes: OTHER_NODES, hashMb: 32 }, STOCKFISH_FULL_BUILD);
  const maia = new HumanUciEngine(maiaProcess());
  if (!(await maia.init(180_000))) throw new Error(`Maia didn't load: ${maia.error}`);
  return { engine, other, maia };
}

/** judge.ts's judgeSide, and the second engine's three best moves in each judged position (`other`). */
async function judgeWith(side: Side, engine: UciEngine, other: UciEngine, maia: HumanUciEngine): Promise<Judged[]> {
  const out = await judgeSide(side, engine, async () => maia);
  const fens = duelPositions(side.moves);
  for (const j of out as (Judged & { other?: string[]; menu?: [string, number][] })[]) if (j.m) {
      const top = await other.topMovesAt(fens[j.ply]!, OTHER_TOP, OTHER_NODES);
      j.other = top.slice(0, 3).map((x) => x.move);
      if (OTHER_TOP > 3) j.menu = top.map((x) => [x.move, Math.round(x.expected * 1e4) / 1e4]);
    }
  return out;
}

async function run(slot: number, slots: number): Promise<void> {
  const done = new Set<string>();
  for (const f of readdirSync(DIR).filter((x) => /^judged-\d+\.jsonl$/.test(x)))
    for (const l of readFileSync(DIR + f, "utf8").split("\n"))
      try {
        if (l) (({ key, g }) => done.add(key + ":" + g))(JSON.parse(l) as { key: string; g: string });
      } catch {
        // (A line cut off by a stop: judged again.)
      }
  const { engine, other, maia } = await engines();
  const t0 = Date.now();
  let sides = 0;
  // (Everybody's first games first, so a stop leaves every player read equally far. The list is read again as `games` adds to it.)
  const block = (x: Side) => Math.floor(x.n / 6);
  for (let idle = 0; idle < 10; ) {
    const lines = readFileSync(DIR + "sides.jsonl", "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l) as Side);
    const mine = lines.filter((x) => (fnv1a(x.key + ":" + x.g) >>> 8) % slots === slot && !done.has(x.key + ":" + x.g) && !x.above);
    mine.sort((x, y) => block(x) - block(y) || fnv1a(x.key) - fnv1a(y.key) || x.n - y.n);
    if (!mine.length) {
      idle++;
      await sleep(30);
      continue;
    }
    idle = 0;
    for (const side of mine.slice(0, 6)) {
      done.add(side.key + ":" + side.g);
      const out = await judgeWith(side, engine, other, maia);
      appendFileSync(DIR + `judged-${slot}.jsonl`, JSON.stringify({ key: side.key, g: side.g, plies: out }) + "\n");
      if (++sides % 20 === 0) console.log(`slot ${slot}: ${sides} sides, ${((Date.now() - t0) / 1000 / sides).toFixed(1)} s a side`);
    }
  }
  console.log(`slot ${slot} done`);
  process.exit(0);
}

/** The run of GAMES games that rises most, and by how much. */
function steepest(ratings: number[]): { start: number; rise: number } {
  let best = { start: 0, rise: 0 };
  for (let i = 0; i + GAMES <= ratings.length; i++) {
    const rise = ratings[i + GAMES - 1]! - ratings[i]!;
    if (rise > best.rise) best = { start: i, rise };
  }
  return best;
}

async function batch(): Promise<void> {
  const [k, n] = (process.env.SHARD ?? "0/1").split("/").map(Number) as [number, number];
  const size = fileSize();
  const chunks = Math.floor(size / CHUNK);
  const first = Math.floor(((k + 0.5) / n) * chunks);
  // (The games wait on disk: three stretches of a month in memory were more than a runner's process may hold.)
  const by = new Map<string, { at: number; rating: number; side: "w" | "b"; pos: number; len: number }[]>();
  const file = tmpdir() + `/ideas-${k}.jsonl`;
  const fd = openSync(file, "w+");
  let pos = 0;
  let wait: Buffer[] = [];
  const put = () => {
    if (wait.length) appendFileSync(fd, Buffer.concat(wait));
    wait = [];
  };
  for (let c = first; c < Math.min(chunks, first + num("STRETCH", 3)); c++)
    await chunkGames(c, size, tmpdir() + `/ideas-${k}.zst`, (rec) => {
      const b = Buffer.from(JSON.stringify(rec));
      wait.push(b);
      if (wait.length >= 2000) put();
      for (const side of ["w", "b"] as const) {
        const key = `${(side === "w" ? rec[3] : rec[4]).toLowerCase()}|${speedOf(rec[2])}`;
        const x = { at: rec[1], rating: side === "w" ? rec[5] : rec[6], side, pos, len: b.length };
        const g = by.get(key);
        if (g) g.push(x);
        else by.set(key, [x]);
      }
      pos += b.length;
    });
  put();
  const load = (x: { pos: number; len: number }): GameRec => {
    const b = Buffer.alloc(x.len);
    readSync(fd, b, 0, x.len, x.pos);
    return JSON.parse(b.toString("utf8")) as GameRec;
  };
  const rated = (x: { rating: number }) => x.rating;
  const groups: { key: string; set: "R" | "I"; band: number; start: number }[][] = [...BANDS, 0].map(() => []);
  for (const [key, g] of by) {
    if (g.length < GAMES) continue;
    g.sort((x, y) => x.at - y.at);
    const up = steepest(g.map(rated));
    const band = BANDS.filter((x) => rated(g[0]!) >= x).length - 1;
    if (band < 0) continue;
    // (HALF=1: only the half of the names a frozen fit never saw.)
    if (process.env.HALF && splitOf(key.split("|")[0]!) !== Number(process.env.HALF)) continue;
    if (up.rise >= num("RISE", 100)) groups[BANDS.length]!.push({ key, set: "I", band, start: up.start });
    else groups[band]!.push({ key, set: "R", band, start: 0 });
  }
  // (SALT=<word>: another order, so another run takes other players first.)
  const salt = process.env.SALT ?? "#ideas";
  for (const g of groups) g.sort((x, y) => fnv1a(x.key + salt) - fnv1a(y.key + salt));
  console.log(`shard ${k}/${n}: players by band, then improvers: ${groups.map((g) => g.length).join("/")}; ${(process.resourceUsage().maxRSS / 1e6).toFixed(1)} GB at most`);
  mkdirSync(ROOT + "reports/anticheat-ideas", { recursive: true });
  const out = new Sealed(ROOT + `reports/anticheat-ideas/part-${k}.sealed`, process.env.IDEAS_PUB ?? "");
  const { engine, other, maia } = await engines();
  // (MANY=1: the same positions put to more engines, ../anticheat-engines.)
  const more = process.env.MANY ? await (await import("../anticheat-engines/engines.ts")).asker() : null;
  const rd = RANKED_1V1.rating.minRd;
  const until = Date.now() + num("MINUTES", 70) * 60_000;
  let done = 0;
  for (let i = 0; Date.now() < until && groups.some((g) => i < g.length); i++)
    for (const g of groups) {
      const p = g[i];
      if (!p || Date.now() >= until) continue;
      const key = p.key.split("|")[0]!;
      const sides: (Side & { set: string; band: number; plies: Judged[]; asked?: unknown })[] = [];
      for (const [j, x] of by.get(p.key)!.slice(p.start, p.start + GAMES).entries()) {
        const { side } = x;
        const rec = load(x);
        const moves = toUci(rec[11].split(" "));
        const [base, inc] = rec[2].split("+").map(Number) as [number, number];
        const lv = duelAnchor({ r: rated(x), rd }, null);
        // (Past Maia's range the game reads its own bars, which these ideas don't change.)
        if (!moves || lv.above) continue;
        const clock = rec[12].map((_, t) => (t >= 2 ? rec[12][t - 2]! : base));
        const think = rec[12].map((c, t) => Math.max(0, Math.round((clock[t]! - c + (t >= 2 ? inc : 0)) * 1000)));
        const s: Side = { key, group: "clean", split: splitOf(key), title: "", g: rec[0], at: rec[1], tc: rec[2], side, n: j, rating: rated(x), opp: side === "w" ? rec[6] : rec[5], score: side === "w" ? rec[9] : 1 - rec[9], then: null, level: lv.level, above: false, rd, moves, think, clock, ev: null, term: rec[10] };
        const plies = await judgeWith(s, engine, other, maia);
        sides.push({ ...s, set: p.set, band: p.band, plies, ...(more ? { asked: await more.ask(s, plies) } : {}) });
      }
      if (sides.length) out.line(JSON.stringify(sides));
      if (++done % 5 === 0) console.log(`shard ${k}/${n}: ${done} players`);
    }
  for (const [name, [ms, at, same]] of more?.time ?? []) console.log(`${name}: ${(ms / at / 1000).toFixed(2)} s a position, our judge's best ${Math.round((100 * same) / at)}% of ${at}`);
  console.log(`shard ${k}/${n} done: ${done} players`);
  process.exit(0);
}

/**
 * An unzipped artifact's players, into the cache as `games` and `run` leave theirs. Every shard takes the same players first (one order by
 * name), so a busy player comes from several, at different times of the month: their games are put together, oldest first, at the speed
 * they have most of.
 */
function open(dir: string): void {
  const have = new Set((existsSync(DIR + "sides.jsonl") ? readFileSync(DIR + "sides.jsonl", "utf8") : "").split("\n").filter(Boolean).map((l) => (JSON.parse(l) as Side).key));
  type Got = Side & { set: string; plies: Judged[]; asked?: unknown };
  const by = new Map<string, Map<string, Got>>();
  for (const f of sealedFiles(dir, "part-"))
    for (const l of unseal(f, DIR + "key.pem"))
      for (const x of JSON.parse(l) as Got[]) {
        if (have.has(x.key)) continue;
        const m = by.get(x.key) ?? new Map<string, Got>();
        by.set(x.key, m.set(x.g, x));
      }
  let sides = 0;
  for (const m of by.values()) {
    const all = [...m.values()];
    const of = (sp: string | null) => all.filter((x) => speedOf(x.tc) === sp);
    const most = all.map((x) => speedOf(x.tc)).sort((a, b) => of(b).length - of(a).length)[0]!;
    const g = of(most).sort((a, b) => a.at - b.at);
    const set = g.some((x) => x.set === "I") ? "I" : "R";
    sides += g.length;
    appendFileSync(DIR + "sides.jsonl", g.map(({ plies: _p, asked: _a, ...x }, n) => JSON.stringify({ ...x, n, set })).join("\n") + "\n");
    appendFileSync(DIR + "judged-99.jsonl", g.map((x) => JSON.stringify({ key: x.key, g: x.g, plies: x.plies })).join("\n") + "\n");
    const put = g.filter((x) => x.asked).map((x) => JSON.stringify(x.asked) + "\n");
    if (put.length) appendFileSync(DIR + "engines-99.jsonl", put.join(""));
  }
  console.log(`${by.size} players and ${sides} sides added`);
}

const [mode, a, b] = process.argv.slice(2);
if (process.argv[1]?.endsWith("anticheat-ideas/data.ts")) {
  if (mode === "players") await players();
  else if (mode === "games") await games();
  else if (mode === "labels") await labels();
  else if (mode === "keys") console.log(makeKeys(DIR));
  else if (mode === "batch") void batch(); // (Not awaited here: MANY's import needs this module finished first.)
  else if (mode === "open") open(a!);
  else if (mode === "run") await run(Number(a), Number(b));
  else throw new Error("players | games | run <slot> <slots>");
}
