/**
 * For spikes-moves.ts, on GitHub's runners (batch.yml): what a few more engines and the deep check say of the positions past each game's first
 * 8 readable moves. The plan names a game by its place in the month's public file and a player by a random number; what comes back is sealed.
 *   plan     FILES=… KEY=… PLANS=<the two fill-ask.ts plans, comma-separated> SHARDS=64 … spikes-ask.ts plan     (on the box with the people)
 *   choices  SHARD=i/N PUB=… ANTICHEAT_MONTH=2026-06 … spikes-ask.ts choices     each engine's first choice, and our judge's score of it
 *   deep     the same … spikes-ask.ts deep     the deep check's search as it runs today, and at 6 million for 1 person in 8
 * LIMIT=<positions>: stop early; OF=64 with it: on one runner (a try-out before the whole batch). The logs hold counts alone.
 */
import { execFileSync, spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { createInterface } from "node:readline";
import { gunzipSync, gzipSync } from "node:zlib";
import { DEFAULT_SETTINGS, FAIRPLAY } from "@chessroyale/core";
import { duelDeepGroup } from "@chessroyale/anticheat";
import { HumanUciEngine } from "@chessroyale/chess";
import { duelPositions } from "@chessroyale/chess/duel";
import { STOCKFISH_FULL_BUILD, createNodeEngine } from "@chessroyale/chess/node";
import { maiaProcess } from "../../src/maia-process.ts";
import { ROOT, fnv1a, type GameRec } from "./common.ts";
import { toUci } from "./judge.ts";
import { CHUNK, chunkGames, fileSize } from "./scan.ts";
import { Sealed } from "./seal.ts";
import { people } from "./spikes-people.ts";

/** Shard, range of the month's file, place among its games, check of its moves, the player's number, game and level, and the plies to ask about. */
type Row = [shard: number, c: number, o: number, x: number, side: { p: number; n: number; level: number }, plies: number[]];
const PLAN = ROOT + "packages/sim/data/anticheat-real-batch/spikes-plan.json.gz";
const GAMES = 10;
export const MORE_NODES = 6_000_000;
const isMore = (p: number) => fnv1a(`more|${p}`) % 8 === 0;
const r4 = (x: number) => Math.round(x * 1e4) / 1e4;

function plan(): void {
  const shards = Number(process.env.SHARDS ?? 64);
  const where = new Map(process.env.PLANS!.split(",").flatMap((f) => (JSON.parse(gunzipSync(readFileSync(f)).toString("utf8")) as { rows: Row[] }).rows).map((r) => [`${r[4].p}|${r[4].n}`, r]));
  const rows: Row[] = [];
  for (const p of people().filter((x) => x.set === "300" || x.set === "246")) {
    const games = p.games.filter((g) => g.spots.length && g.spots.every((x) => x.best)).slice(0, GAMES);
    if (games.length < GAMES) continue;
    for (const g of games) {
      const r = where.get(`${p.id.split(":")[1]}|${g.n}`);
      if (!r) throw new Error("a game with no place in the plans");
      const plies = g.spots.slice(FAIRPLAY.duel.odds.late.after).map((x) => x.ply);
      if (plies.length) rows.push([0, r[1], r[2], r[3], { p: r[4].p, n: r[4].n, level: r[4].level }, plies]);
    }
  }
  // (A range is read once: its games go to one shard, the longest ranges first, each to the shard with the least to do; the longest are cut.)
  const size = new Array<number>(shards).fill(0);
  const even = rows.reduce((t, r) => t + r[5].length, 0) / shards;
  const parts: Row[][] = [];
  for (const c of new Set(rows.map((r) => r[1]))) {
    let part: Row[] = [];
    for (const r of rows.filter((y) => y[1] === c)) { part.push(r); if (part.reduce((t, y) => t + y[5].length, 0) > even / 3) { parts.push(part); part = []; } }
    if (part.length) parts.push(part);
  }
  const long = (v: Row[]) => v.reduce((t, r) => t + r[5].length, 0);
  for (const part of parts.sort((a, b) => long(b) - long(a))) { const k = size.indexOf(Math.min(...size)); size[k]! += long(part); for (const r of part) r[0] = k; }
  writeFileSync(PLAN, gzipSync(JSON.stringify({ shards, rows })));
  console.log(`${rows.length} games, ${rows.reduce((t, r) => t + r[5].length, 0)} positions, ${shards} shards of ${Math.min(...size)} to ${Math.max(...size)}; at ${MORE_NODES} for ${new Set(rows.filter((r) => isMore(r[4].p)).map((r) => r[4].p)).size} of ${new Set(rows.map((r) => r[4].p)).size} people`);
}

// --- the engines -----------------------------------------------------------------------------------------------------------------
const UBUNTU = "http://archive.ubuntu.com/ubuntu/pool/universe/";
const sums: [string, string][] = [
  ["usr/games/stockfish", "00628bd9c9855c1b7ff93d7f8d51b413586cdc6336fe637f9a14a61531a05aca"],
  ["usr/games/ethereal-chess", "e25efb002adb12914d1ec5401e3486e64ce9d2728da66d5cf7cc2c28dc39c468"],
  ["usr/lib/x86_64-linux-gnu/libfathom.so.1", "48f1d7d615bea432be2a83b3fc0e432ea15621b78ccc4208861327d4d3648c0a"],
  ["sf18/package/bin/stockfish-18-lite-single.js", "5243fd9b276cab7dfe3ad1d43ab9ead73568fac76468c614242977a210c4a391"],
  ["sf18/package/bin/stockfish-18-lite-single.wasm", "a8fbc05ec6920b56d7485826dcb02c5ffd2826bcbf751cf973046f237a9096f1"],
  ["sf17/package/src/stockfish-17.1-lite-single-03e3232.js", "1c8265e52fdaef797684b4979b42c5dcfe0350df3e11a87e48e4ec5f86e0ca5c"],
  ["sf17/package/src/stockfish-17.1-lite-single-03e3232.wasm", "7ca31bedd166148931a1cc84dbd8dd9cf001744e9994caf23a3c6ff4988d7086"],
];
/** The engines, got once a machine and checked: a runner's own package is whatever its Ubuntu has. */
function fetched(): string {
  const dir = tmpdir() + "/spikes-engines";
  let first = true;
  try { mkdirSync(dir); } catch { first = false; }
  if (first) {
    const sh = (c: string) => execFileSync("bash", ["-euo", "pipefail", "-c", c], { cwd: dir, stdio: ["ignore", "ignore", "inherit"] });
    sh(`curl -sSf --retry 5 --retry-all-errors -o s.deb ${UBUNTU}s/stockfish/stockfish_16-1build1_amd64.deb && dpkg-deb -x s.deb .`);
    sh(`curl -sSf --retry 5 --retry-all-errors -o e.deb '${UBUNTU}e/ethereal-chess/ethereal-chess_12.00+ds1-1_amd64.deb' && dpkg-deb -x e.deb .`);
    sh(`curl -sSf --retry 5 --retry-all-errors -o f.deb '${UBUNTU}f/fathom/libfathom1_1.0+git.20190811.97fb5c-1build1_amd64.deb' && dpkg-deb -x f.deb .`);
    for (const [d, v] of [["sf17", "17.1.0"], ["sf18", "18.0.8"]]) sh(`mkdir ${d} && cd ${d} && npm pack stockfish@${v} --silent && tar xzf stockfish-*.tgz --no-same-owner && rm stockfish-*.tgz`);
    // (No tablebases: Ubuntu's Ethereal was built against an older library whose names are gone. TB_LARGEST stays 0, so they're never asked.)
    writeFileSync(dir + "/stub.c", "unsigned TB_LARGEST = 0;\nint tb_init_impl(const char *p) { (void)p; return 1; }\nunsigned tb_probe_wdl_impl() { return 0xFFFFFFFFu; }\nunsigned tb_probe_root_impl() { return 0xFFFFFFFFu; }\n");
    sh("gcc -shared -fPIC -o stub.so stub.c");
    for (const [f, sum] of sums) if (createHash("sha256").update(readFileSync(`${dir}/${f}`)).digest("hex") !== sum) throw new Error(`not that engine: ${f}`);
    writeFileSync(dir + "/ready", "");
  }
  for (let i = 0; !existsSync(dir + "/ready"); i++) { if (i > 300) throw new Error("the engines never came"); execFileSync("sleep", ["1"]); }
  return dir;
}
/** An engine asked for one best move: its choice, and the one it had at each of `also` (positions searched), from the same search. */
async function one(cmd: string[], go: string, name: string, also: [string, number][] = [], lines = 1, env: Record<string, string> = {}) {
  const child = spawn(cmd[0]!, cmd.slice(1), { stdio: ["pipe", "pipe", "ignore"], env: { ...process.env, ...env } });
  let on: (l: string) => void = () => undefined;
  let dead: (e: Error) => void = () => undefined;
  for (const x of [child, child.stdin]) x.on("error", (e: Error) => dead(new Error(`${name}: ${e.message}`)));
  child.on("exit", () => dead(new Error(`${name}: it stopped`)));
  createInterface({ input: child.stdout }).on("line", (l) => on(l));
  const ask = (send: string[], last: RegExp) => new Promise<string[]>((done, fail) => {
    const got: string[] = [];
    const t = setTimeout(() => fail(new Error(`${name}: no answer`)), 300_000);
    dead = fail;
    on = (l) => { got.push(l); if (last.test(l)) { clearTimeout(t); done(got); } };
    for (const s of send) child.stdin.write(s + "\n");
  });
  await ask(["uci"], /^uciok/);
  await ask(["setoption name Hash value 32", `setoption name MultiPV value ${lines}`, "isready"], /^readyok/);
  return {
    async choices(fen: string): Promise<Record<string, string>> {
      const out = await ask(["ucinewgame", `position fen ${fen}`, `go ${go}`], /^bestmove/);
      const best = /^bestmove (\S+)/.exec(out.at(-1)!)![1]!;
      const so: Record<string, string> = { [name]: best };
      for (const [n, nodes] of also) {
        let at: string | null = null;
        for (const l of out) { const m = / nodes (\d+) .*? pv (\S+)/.exec(l); if (m && !/(lower|upper)bound/.test(l) && (at === null || Number(m[1]) <= nodes)) at = m[2]!; }
        so[n] = at ?? best;
      }
      return so;
    },
    close: () => child.kill(),
  };
}

// --- a shard ---------------------------------------------------------------------------------------------------------------------
async function gamesOf(mine: readonly Row[], k: number): Promise<Map<Row, GameRec>> {
  const size = fileSize();
  const recs = new Map<Row, GameRec>();
  for (const c of [...new Set(mine.map((r) => r[1]))].sort((a, b) => a - b)) {
    const want = mine.filter((r) => r[1] === c);
    await chunkGames(c, size, tmpdir() + `/spikes-${k}.zst`, (rec, _at, seen) => { for (const r of want) if (r[2] === seen && (fnv1a(rec[11]) & 0xffff) === r[3]) recs.set(r, rec); }, true, (_n, _t, seen) => want.some((r) => r[2] === seen));
  }
  return recs;
}
async function shard(step: "choices" | "deep"): Promise<void> {
  const [k, of] = process.env.SHARD!.split("/").map(Number) as [number, number];
  // (OF=64 with one runner: a try-out of the first shards of 64.)
  const n = Number(process.env.OF ?? of);
  const all = JSON.parse(gunzipSync(readFileSync(PLAN)).toString("utf8")) as { shards: number; rows: Row[] };
  if (all.shards !== n) throw new Error(`the plan is for ${all.shards} shards, this run has ${n}`);
  const out = ROOT + "reports/spikes/";
  mkdirSync(out, { recursive: true });
  const file = new Sealed(out + `spikes-${step === "deep" ? "deep" : "asked"}-${k}.sealed`, process.env.PUB!);
  const limit = Number(process.env.LIMIT ?? Infinity);
  // (A try-out reads one range.)
  const mine = all.rows.filter((r) => r[0] === k).filter((r, _, v) => limit === Infinity || r[1] === v[0]![1]);
  const dir = fetched();
  const s = DEFAULT_SETTINGS;
  const judge = await createNodeEngine({ nodes: s.engineNodes, hashMb: s.engineHashMb });
  const node = process.execPath;
  const old = [[node, STOCKFISH_FULL_BUILD], [dir + "/usr/games/stockfish"]] as const;
  const ethereal = await one([dir + "/usr/games/ethereal-chess"], "depth 13", "Ethereal 12", [], 1, { LD_PRELOAD: dir + "/stub.so", LD_LIBRARY_PATH: dir + "/usr/lib/x86_64-linux-gnu" });
  const engines = step === "choices"
    ? [
        await one([...old[0]], "nodes 1000000", "Stockfish 19 full, 1 million", [["Stockfish 19 full, 300,000", 300_000]]),
        await one([node, dir + "/sf18/package/bin/stockfish-18-lite-single.js"], "nodes 1000000", "Stockfish 18 phone build, 1 million", [["Stockfish 18 phone build, 250,000", 250_000]]),
        await one([node, dir + "/sf17/package/src/stockfish-17.1-lite-single-03e3232.js"], "nodes 1000000", "Stockfish 17.1 phone build, 1 million", [["Stockfish 17.1 phone build, 250,000", 250_000]]),
        await one([...old[1]], "nodes 1000000", "Stockfish 16, 1 million"),
        ethereal,
      ]
    : [await one([...old[0]], "nodes 60000", "Stockfish 19, full network", [], 3), await one([...old[1]], "nodes 250000", "Stockfish 16, phone", [], 5), ethereal];
  const maia = new HumanUciEngine(maiaProcess());
  if (step === "deep" && !(await maia.init(180_000))) throw new Error(`Maia didn't load: ${maia.error}`);
  const full = step === "deep" ? await createNodeEngine({ nodes: FAIRPLAY.deep.nodes, hashMb: 128 }, STOCKFISH_FULL_BUILD) : null;
  // (Every engine answers once before the lookup, which takes 20 minutes: a missing one shows at once.)
  const start = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
  for (const e of engines) await e.choices(start);
  console.log(`shard ${k}/${n}: every engine answers`);
  const recs = await gamesOf(mine, k);
  console.log(`shard ${k}/${n}: ${recs.size} of ${mine.length} games found, chunks of ${CHUNK}`);
  const took: Record<string, number> = {};
  const timed = async <T>(what: string, f: () => Promise<T>): Promise<T> => { const t = Date.now(); const v = await f(); took[what] = (took[what] ?? 0) + Date.now() - t; return v; };
  let [done, games, failed] = [0, 0, 0];
  for (const r of mine) {
    if (done >= limit) break;
    const { p, n: at, level } = r[4];
    const moves = recs.has(r) ? toUci(recs.get(r)![11].split(" ")) : null;
    if (!moves) { failed++; file.line(JSON.stringify({ p, n: at, error: "missing" })); continue; }
    const fens = duelPositions(moves);
    const line = { p, n: at, at: {} as Record<string, unknown>, more: {} as Record<string, [string, number][]> };
    for (const ply of r[5]) {
      const fen = fens[ply]!;
      const played = moves[ply]!;
      try {
        const choice: Record<string, string> = {};
        for (const [i, e] of engines.entries()) Object.assign(choice, await timed(`engine ${i}`, () => e.choices(fen)));
        const top = await timed("judge", () => judge.topMoves(fen, 8));
        const missing = [...new Set(Object.values(choice))].filter((m) => !top.some((x) => x.move === m));
        if (step === "choices") {
          const more = missing.length ? await timed("judge", () => judge.scoreMoves(fen, missing)) : [];
          line.at[ply] = choice;
          line.more[ply] = [...top, ...more].filter((x) => Object.values(choice).includes(x.move)).map((x) => [x.move, r4(x.expected)]);
        } else {
          const a = await timed("maia", () => maia.candidates(fen, level, null, { temperature: 0, topP: 1, multipv: 20 }));
          if (!a?.moves.length) throw new Error("Maia didn't answer");
          const best = top[0]!.move;
          const read = async (nodes: number, what: string) => {
            const by: Record<string, [string, number][]> = {};
            // (The group is the live one for the move played. An engine's choice outside it is searched as the live check would: as the move played.)
            for (const m of new Set([played, ...Object.values(choice)])) if (!Object.values(by).some((v) => v.some((x) => x[0] === m))) by[m] = (await timed(what, () => full!.scoreMovesAt(fen, duelDeepGroup(m, best, a.moves), nodes))).map((x) => [x.move, r4(x.expected)]);
            return by;
          };
          line.at[ply] = { choice, deep: await read(FAIRPLAY.deep.nodes, "deep"), ...(isMore(p) ? { more: await read(MORE_NODES, "more") } : {}) };
        }
        done++;
      } catch (e) {
        failed++;
        if (failed > 20) throw e;
        console.log(`shard ${k}/${n}: a position failed: ${(e as Error).message}`);
      }
    }
    file.line(JSON.stringify(line));
    if (++games % 5 === 0) console.log(`shard ${k}/${n}: ${games} of ${mine.length} games, ${done} positions; seconds a position: ${Object.entries(took).map(([w, t]) => `${w} ${(t / 1000 / done).toFixed(2)}`).join(", ")}`);
  }
  console.log(`shard ${k}/${n} done: ${games} games, ${done} positions, ${failed} failed; seconds a position: ${Object.entries(took).map(([w, t]) => `${w} ${(t / 1000 / Math.max(1, done)).toFixed(2)}`).join(", ")}`);
  process.exit(0);
}
if (process.argv[1]?.endsWith("spikes-ask.ts")) {
  const step = process.argv[2];
  if (step === "plan") plan();
  else if (step === "choices" || step === "deep") await shard(step);
  else throw new Error("plan, choices or deep");
}
