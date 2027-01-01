/**
 * Fair play, engine users of every kind (notes/briefs/anticheat-surge.md, J5): the same counted positions of real people's games
 * (../anticheat-ideas/data.ts's cache) put to several open engines, so a simulated engine user can follow any of them. What each would
 * play is kept beside the judged game; a move our judge didn't score among its best is scored by the judge as a pick is.
 *   - `run <slot> <slots>`: every judged side so far, whole players, again and again as more are judged (stop it with STOP in the cache).
 *   - `speed`: each engine's seconds a position, and how often it plays our judge's best.
 * Engines: Ubuntu's stockfish (16), ethereal-chess (12; ETHEREAL_PRELOAD: stub.c built, as Ubuntu's own build misses its tablebase
 * library's old names), toga2 and glaurung, and npm's stockfish@10.0.2 at SF10. One that isn't there is left out and said so.
 * The cache is never committed; nothing here prints a name.
 *
 *   ANTICHEAT_MONTH=2026-09 npx tsx packages/sim/scripts/anticheat-engines/engines.ts speed | run 0 4
 */
import { spawn, type ChildProcessWithoutNullStreams } from "node:child_process";
import { appendFileSync, existsSync, readFileSync, readdirSync } from "node:fs";
import { createInterface } from "node:readline";
import { DEFAULT_SETTINGS } from "@chessroyale/core";
import { duelSkip } from "@chessroyale/anticheat";
import { duelPositions } from "@chessroyale/chess/duel";
import { createNodeEngine } from "@chessroyale/chess/node";
import { DIR } from "../anticheat-ideas/data.ts";
import { duelMove } from "../anticheat-real/analyze.ts";
import { fnv1a } from "../anticheat-real/common.ts";
import type { Judged, Side } from "../anticheat-real/judge.ts";

interface Kind {
  name: string;
  cmd: string[];
  env?: Record<string, string>;
  go: string;
  lines?: number;
  /** One game in this many (the slow ones). */
  every?: number;
}
const SF10 = process.env.SF10 ?? "";
export const ENGINES: Kind[] = [
  { name: "Stockfish 16, phone", cmd: ["/usr/games/stockfish"], go: "nodes 250000", lines: 5 },
  { name: "Stockfish 16, deep", cmd: ["/usr/games/stockfish"], go: "nodes 1500000", every: 3 },
  { name: "Stockfish 16, weak", cmd: ["/usr/games/stockfish"], go: "nodes 2000" },
  { name: "Stockfish 10", cmd: ["node", SF10], go: "nodes 250000" },
  { name: "Ethereal 12", cmd: ["/usr/games/ethereal-chess"], env: { LD_PRELOAD: process.env.ETHEREAL_PRELOAD ?? "" }, go: "depth 13" },
  { name: "Toga II 3", cmd: ["/usr/games/toga2"], go: "depth 10" },
  { name: "Glaurung 2.2", cmd: ["/usr/games/glaurung"], go: "nodes 250000" },
];

/** A plain UCI engine: its best moves in a position, best first. (UciEngine reads win/draw/loss lines, which the older ones don't give.) */
export class Plain {
  private child: ChildProcessWithoutNullStreams;
  private wait: ((l: string) => void) | null = null;
  dead = false;
  constructor(readonly kind: Kind) {
    this.child = spawn(kind.cmd[0]!, kind.cmd.slice(1), { env: { ...process.env, ...kind.env } });
    this.child.on("error", () => (this.dead = true));
    this.child.on("exit", () => (this.dead = true));
    this.child.stdin.on("error", () => (this.dead = true));
    createInterface({ input: this.child.stdout }).on("line", (l) => this.wait?.(l));
  }
  private ask(send: string, last: RegExp, ms: number): Promise<string[]> {
    return new Promise((done, fail) => {
      const got: string[] = [];
      const t = setTimeout(() => fail(new Error(`${this.kind.name}: no answer`)), ms);
      this.wait = (l) => {
        got.push(l);
        if (!last.test(l)) return;
        clearTimeout(t);
        this.wait = null;
        done(got);
      };
      // (A line at a time: npm's Stockfish 10 reads only the first of several that come together.)
      const l = send.split("\n").filter(Boolean);
      const next = (i: number): void => {
        this.child.stdin.write(l[i]! + "\n");
        if (i + 1 < l.length) setTimeout(next, this.kind.cmd[0] === "node" ? 40 : 0, i + 1);
      };
      next(0);
    });
  }
  async start(): Promise<void> {
    // (npm's Stockfish 10 drops what it's sent before it has loaded.)
    await new Promise((r) => setTimeout(r, 1000));
    await this.ask("uci\n", /^uciok/, 10_000);
    const set = (k: string, v: string | number) => `setoption name ${k} value ${v}\n`;
    await this.ask((this.kind.cmd[0] === "node" ? "" : set("OwnBook", "false") + set("Threads", 1)) + set("Hash", 32) + (this.kind.lines ? set("MultiPV", this.kind.lines) : "") + "isready\n", /^readyok/, 10_000);
  }
  async best(fen: string): Promise<string[]> {
    const out = await this.ask(`ucinewgame\nposition fen ${fen}\ngo ${this.kind.go}\n`, /^bestmove/, 60_000);
    const first = /^bestmove (\S+)/.exec(out[out.length - 1]!)![1]!;
    if (!this.kind.lines) return [first];
    const by = new Map<number, string>();
    for (const l of out) {
      const m = / multipv (\d+) .* pv (\S+)/.exec(l);
      if (m) by.set(Number(m[1]), m[2]!);
    }
    return [first, ...[...by].sort((a, b) => a[0] - b[0]).map((x) => x[1]).filter((x) => x !== first)].slice(0, this.kind.lines);
  }
  close(): void {
    this.child.kill();
  }
}

/** A judged side's moves as the other engines see them: `at[ply][engine]` its best moves, `more[ply]` the judge's score of those outside its best. */
export interface Asked {
  key: string;
  g: string;
  at: Record<string, Record<string, string[]>>;
  more: Record<string, [string, number][]>;
}
const lines = <T>(f: string): T[] =>
  readFileSync(f, "utf8").split("\n").filter(Boolean).flatMap((l) => {
    try {
      return [JSON.parse(l) as T];
    } catch {
      return []; // (A line still being written.)
    }
  });
const files = (re: RegExp) => readdirSync(DIR).filter((f) => re.test(f)).map((f) => DIR + f);
export const askedSides = (): Asked[] => files(/^engines-\d+\.jsonl$/).flatMap((f) => lines<Asked>(f));

async function engines(): Promise<Plain[]> {
  const all: Plain[] = [];
  for (const k of ENGINES) {
    const e = new Plain(k);
    try {
      await e.start();
      all.push(e);
    } catch (x) {
      console.log(`left out: ${(x as Error).message}`);
      e.close();
    }
  }
  return all;
}

/** Puts a judged side's counted positions to every engine. `time`: each one's seconds, answers and how often it gave our judge's best. */
export async function asker(): Promise<{ ask: (side: Side, plies: Judged[]) => Promise<Asked>; time: Map<string, [number, number, number]> }> {
  const all = await engines();
  const s = DEFAULT_SETTINGS;
  const judge = await createNodeEngine({ nodes: s.engineNodes, hashMb: s.engineHashMb });
  const time = new Map<string, [number, number, number]>();
  const ask = async (side: Side, plies: Judged[]): Promise<Asked> => {
    const id = side.key + ":" + side.g;
    const fens = duelPositions(side.moves);
    const out: Asked = { key: side.key, g: side.g, at: {}, more: {} };
    for (const j of plies) {
      const real = duelMove(side, j);
      if (!real || duelSkip(real) !== null) continue;
      const at: Record<string, string[]> = (out.at[j.ply] = {});
      for (const e of all) {
        if (e.dead || (e.kind.every && fnv1a(id + "#deep") % e.kind.every)) continue;
        const t = Date.now();
        at[e.kind.name] = await e.best(fens[j.ply]!);
        const v = time.get(e.kind.name) ?? [0, 0, 0];
        const top = [...j.scores!].sort((a, b) => b[1] - a[1])[0]![0];
        time.set(e.kind.name, [v[0] + Date.now() - t, v[1] + 1, v[2] + (at[e.kind.name]![0] === top ? 1 : 0)]);
      }
      const have = new Set(j.scores!.map((x) => x[0]));
      const missing = [...new Set(Object.values(at).flat())].filter((m) => !have.has(m)).sort();
      if (missing.length) out.more[j.ply] = (await judge.scoreMoves(fens[j.ply]!, missing)).map((x) => [x.move, Math.round(x.expected * 1e4) / 1e4]);
    }
    return out;
  };
  return { ask, time };
}

async function main(mode: string, slot: number, slots: number): Promise<void> {
  const { ask, time } = await asker();
  const done = new Set(askedSides().map((x) => x.key + ":" + x.g));
  let sides = 0;
  const t0 = Date.now();
  for (;;) {
    const judged = new Map(files(/^judged-\d+\.jsonl$/).flatMap((f) => lines<{ key: string; g: string; plies: Judged[] }>(f)).map((x) => [x.key + ":" + x.g, x.plies]));
    const mine = lines<Side>(DIR + "sides.jsonl").filter((x) => judged.has(x.key + ":" + x.g) && !done.has(x.key + ":" + x.g) && (fnv1a(x.key) >>> 8) % slots === slot);
    for (const side of mode === "speed" ? mine.slice(0, 4) : mine) {
      const id = side.key + ":" + side.g;
      const out = await ask(side, judged.get(id)!);
      done.add(id);
      if (mode === "run") appendFileSync(DIR + `engines-${slot}.jsonl`, JSON.stringify(out) + "\n");
      if (++sides % 10 === 0) console.log(`slot ${slot}: ${sides} sides, ${((Date.now() - t0) / 1000 / sides).toFixed(1)} s a side`);
    }
    if (mode === "speed" || existsSync(DIR + "STOP")) break;
    if (!mine.length) await new Promise((r) => setTimeout(r, 20_000));
  }
  for (const [k, [ms, n, same]] of time) console.log(`${k}: ${(ms / n / 1000).toFixed(2)} s a position, our judge's best ${Math.round((100 * same) / n)}% of ${n}`);
  process.exit(0);
}
if (process.argv[1]?.endsWith("anticheat-engines/engines.ts")) await main(process.argv[2] ?? "speed", Number(process.argv[3] ?? 0), Number(process.argv[4] ?? 1));
