/**
 * For two-games-mixed.ts: what Stockfish 19 (full network, 60,000 nodes, 3 lines) and Stockfish 16 (as on a phone: 250,000 nodes, 5 lines)
 * show as their choices, with their own centipawns, in every position the two-game rule reads of J5's people's first six games. A choice
 * our judge has no score for gets one. One line a game in OUT/ask-<slot>.jsonl, so a stopped run carries on.
 *   DATA=<J5's files> OUT=<folder> npx tsx packages/sim/scripts/anticheat-real/two-games-mixed-ask.ts <slot> <slots>
 */
import { spawn } from "node:child_process";
import { appendFileSync, existsSync, readFileSync, readdirSync } from "node:fs";
import { createInterface } from "node:readline";
import { DEFAULT_SETTINGS } from "@chessroyale/core";
import { duelPositions } from "@chessroyale/chess/duel";
import { STOCKFISH_FULL_BUILD, createNodeEngine } from "@chessroyale/chess/node";

/** A choice as the engine shows it: the move, its centipawns (a mate past 100,000, sooner is more). */
export type Choice = [move: string, cp: number];
export type AskedGame = { p: number; n: number; at: Record<string, Record<string, Choice[]>>; more: Record<string, [string, number][]> };
export const askedGames = (dir: string): AskedGame[] => readdirSync(dir).filter((f) => /^ask-\d+\.jsonl$/.test(f)).flatMap((f) => readFileSync(`${dir}/${f}`, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l) as AskedGame));

async function screen(cmd: string[], lines: number, nodes: number) {
  const child = spawn(cmd[0]!, cmd.slice(1), { stdio: ["pipe", "pipe", "inherit"] });
  let on: (l: string) => void = () => undefined;
  createInterface({ input: child.stdout }).on("line", (l) => on(l));
  const ask = (send: string[], last: RegExp) => new Promise<string[]>((done, fail) => {
    const got: string[] = [];
    const t = setTimeout(() => fail(new Error(`${cmd.join(" ")}: no answer`)), 120_000);
    on = (l) => { got.push(l); if (last.test(l)) { clearTimeout(t); done(got); } };
    for (const s of send) child.stdin.write(s + "\n");
  });
  await ask(["uci"], /^uciok/);
  await ask(["setoption name Hash value 32", `setoption name MultiPV value ${lines}`, "isready"], /^readyok/);
  return {
    async choices(fen: string): Promise<Choice[]> {
      const out = await ask(["ucinewgame", `position fen ${fen}`, `go nodes ${nodes}`], /^bestmove/);
      const by = new Map<number, Choice>();
      for (const l of out) {
        const m = / multipv (\d+) score (cp|mate) (-?\d+) (?!lowerbound|upperbound).*? pv (\S+)/.exec(l);
        if (m) by.set(Number(m[1]), [m[4]!, m[2] === "cp" ? Number(m[3]) : Math.sign(Number(m[3]) || -1) * (200_000 - Math.abs(Number(m[3])))]);
      }
      const first = /^bestmove (\S+)/.exec(out.at(-1)!)![1]!;
      const v = [...by].sort((a, b) => a[0] - b[0]).map((x) => x[1]).filter((x, i, all) => all.findIndex((y) => y[0] === x[0]) === i);
      return [...v.filter((x) => x[0] === first), ...v.filter((x) => x[0] !== first)].slice(0, 3);
    },
    close: () => child.kill(),
  };
}

/** Both engines and our judge: a game's positions asked (each engine's choices, and our judge's score for a choice it has none for). */
export async function asker() {
  const s = DEFAULT_SETTINGS;
  const judge = await createNodeEngine({ nodes: s.engineNodes, hashMb: s.engineHashMb });
  const engines = { "Stockfish 19, full network": await screen([process.execPath, STOCKFISH_FULL_BUILD], 3, 60_000), "Stockfish 16, phone": await screen(["/usr/games/stockfish"], 5, 250_000) };
  return {
    async ask(plies: readonly { ply: number; fen: string; scored: readonly string[] }[]): Promise<Pick<AskedGame, "at" | "more">> {
      const asked: Pick<AskedGame, "at" | "more"> = { at: {}, more: {} };
      for (const x of plies) {
        const at: Record<string, Choice[]> = (asked.at[x.ply] = {});
        for (const [name, e] of Object.entries(engines)) at[name] = await e.choices(x.fen);
        const missing = [...new Set(Object.values(at).flat().map((y) => y[0]))].filter((m) => !x.scored.includes(m));
        if (missing.length) asked.more[x.ply] = (await judge.scoreMoves(x.fen, missing)).map((y) => [y.move, Math.round(y.expected * 1e4) / 1e4]);
      }
      return asked;
    },
    close() { judge.close(); for (const e of Object.values(engines)) e.close(); },
  };
}

if (process.argv[1]?.endsWith("two-games-mixed-ask.ts")) {
  const [slot, slots] = [Number(process.argv[2]), Number(process.argv[3])];
  type Ply = { ply: number; why?: string; scores?: [string, number][]; more?: [string, number][]; maia?: unknown; at?: unknown };
  type Game = { p: number; n: number; moves: string[]; plies: Ply[] };
  const rows = <T>(f: string) => readFileSync(`${process.env.DATA}/${f}.jsonl`, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l) as T);
  const won = new Map(["won", "won-3-6"].flatMap((f) => rows<Game>(f)).map((g) => [`${g.p}|${g.n}`, g.plies]));
  const out = process.env.OUT!;
  const done = new Set(askedGames(out).map((g) => `${g.p}|${g.n}`));
  const mine = rows<Game>("games").filter((g) => g.n < 6 && won.has(`${g.p}|${g.n}`)).filter((g, i) => i % slots === slot && !done.has(`${g.p}|${g.n}`));
  const both = await asker();
  for (const [i, g] of mine.entries()) {
    if (existsSync(`${out}/STOP`)) break;
    const fens = duelPositions(g.moves);
    const extra = won.get(`${g.p}|${g.n}`)!;
    const plies = [...g.plies.filter((y) => !extra.some((z) => z.ply === y.ply)), ...extra].filter((x) => x.scores && x.maia && x.why !== "lost" && x.at);
    const asked: AskedGame = { p: g.p, n: g.n, ...(await both.ask(plies.map((x) => ({ ply: x.ply, fen: fens[x.ply]!, scored: [...x.scores!, ...(x.more ?? [])].map((y) => y[0]) })))) };
    appendFileSync(`${out}/ask-${slot}.jsonl`, JSON.stringify(asked) + "\n");
    console.log(`${i + 1} of ${mine.length}`);
  }
  both.close();
}
