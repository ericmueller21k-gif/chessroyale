/**
 * The decided positions judge.ts passes over, for honest people's own moves (the July sample): our judge's top 8 and the move played, with
 * centipawns and mates (its winning chance is flat there), and Maia's 20 likeliest moves at the game's level. Everybody's first two games
 * first, so a stop leaves all read about equally far. `first-won-<slot>.jsonl` in the cache, a side a line (the form of J5's won.jsonl).
 *   ANTICHEAT_MONTH=2026-07 npx tsx packages/sim/scripts/anticheat-real/first-won.ts <slot> <slots> <games a person>
 */
import { spawn } from "node:child_process";
import { appendFileSync, existsSync, readFileSync, readdirSync } from "node:fs";
import { createInterface } from "node:readline";
import { DEFAULT_SETTINGS } from "@chessroyale/core";
import { duelSkip } from "@chessroyale/anticheat";
import { HumanUciEngine, legalMoves, searchLines } from "@chessroyale/chess";
import { duelPositions } from "@chessroyale/chess/duel";
import { STOCKFISH_BUILD } from "@chessroyale/chess/node";
import { maiaProcess } from "../../src/maia-process.ts";
import { duelMove } from "./analyze.ts";
import { CACHE, fnv1a } from "./common.ts";
import { load } from "./choice-read.ts";

type Scored = [move: string, expected: number, cp: number | null, mate: number | null];
/** Our judge's engine asked plainly (UciEngine keeps the winning chance only). */
class Plain {
  private child = spawn(process.execPath, [STOCKFISH_BUILD], { stdio: ["pipe", "pipe", "ignore"] });
  private wait: ((l: string) => void) | null = null;
  constructor() {
    createInterface({ input: this.child.stdout }).on("line", (l) => this.wait?.(l));
  }
  ask(send: string, last: RegExp): Promise<string[]> {
    return new Promise((done) => {
      const got: string[] = [];
      this.wait = (l) => {
        got.push(l);
        if (!last.test(l)) return;
        this.wait = null;
        done(got);
      };
      this.child.stdin.write(send);
    });
  }
  async score(fen: string, n: number, only: readonly string[] = []): Promise<Scored[]> {
    const out = await this.ask(`setoption name MultiPV value ${n}\nucinewgame\nposition fen ${fen}\ngo nodes ${DEFAULT_SETTINGS.engineNodes}${only.length ? ` searchmoves ${only.join(" ")}` : ""}\n`, /^bestmove/);
    const cp = new Map<string, number>();
    for (const l of out) {
      const m = / score cp (-?\d+) (?!.*bound).* pv (\S+)/.exec(l);
      if (m) cp.set(m[2]!, Number(m[1]));
    }
    return searchLines(out).map((x) => [x.move, Math.round(x.expected * 1e4) / 1e4, x.mate === undefined ? (cp.get(x.move) ?? null) : null, x.mate ?? null]);
  }
}
if (process.argv[1]?.endsWith("first-won.ts")) {
  const [slot, slots, games] = process.argv.slice(2).map(Number) as [number, number, number];
  const done = new Set(readdirSync(CACHE).filter((f) => /^first-won-\d+\.jsonl$/.test(f)).flatMap((f) => readFileSync(CACHE + f, "utf8").split("\n").filter(Boolean)).map((l) => (JSON.parse(l) as { id: string }).id));
  const file = CACHE + `first-won-${slot}.jsonl`;
  const mine = load().filter((p) => p.group === "clean" && fnv1a(p.key + "#won") % slots === slot).flatMap((p) => p.games.slice(0, games).map((g, i) => ({ p, g, i, id: `${p.key}:${g.side.g}` }))).filter((x) => !done.has(x.id)).sort((a, b) => Math.floor(a.i / 2) - Math.floor(b.i / 2) || fnv1a(a.p.key) - fnv1a(b.p.key) || a.i - b.i);
  const judge = new Plain();
  await judge.ask(`uci\nsetoption name UCI_ShowWDL value true\nsetoption name Hash value ${DEFAULT_SETTINGS.engineHashMb}\nisready\n`, /^readyok/);
  const maia = new HumanUciEngine(maiaProcess());
  if (!(await maia.init(180_000))) throw new Error(`Maia didn't load: ${maia.error}`);
  const t0 = Date.now();
  let n = 0;
  for (const [i, { g, id }] of mine.entries()) {
    if (existsSync(CACHE + "STOP")) break;
    const fens = duelPositions(g.side.moves);
    const plies = [];
    for (const j of g.judged) {
      const real = duelMove(g.side, j);
      if (!j.decided && !(real && duelSkip(real) === "decided")) continue;
      const fen = fens[j.ply]!;
      const played = g.side.moves[j.ply]!;
      const legal = legalMoves(fen).length;
      if (legal <= 1) continue;
      const top = await judge.score(fen, 8);
      if (!top.length) continue;
      if (!top.some((x) => x[0] === played)) top.push(...(await judge.score(fen, 1, [played])));
      const likely = (await maia.candidates(fen, g.side.level, null, { temperature: 0, topP: 1, multipv: 20 }))?.moves ?? [];
      plies.push({ ply: j.ply, why: top[0]![1] <= 0.03 ? "lost" : top[0]![1] >= 0.97 ? "won" : "open", played, legal, scores: top, maia: likely.map((c) => [c.move, Math.round(c.p * 1e4) / 1e4]), at: {} });
      n++;
    }
    appendFileSync(file, JSON.stringify({ id, plies }) + "\n");
    if (i % 20 === 0) console.log(`${i + 1} of ${mine.length} sides, ${n} moves, ${((Date.now() - t0) / 1000 / Math.max(1, n)).toFixed(2)} s a move`);
  }
  process.exit(0);
}
