/**
 * For helper C's reading of answer times: how many plain recaptures can a program force in a game without playing worse or strangely?
 * Maia at LEVEL on both sides. `usual` draws its move. `trader` takes, among its moves of 3% or more that lose at most 1.5 points more than
 * its average, one that takes a piece (a knight or more, with a knight or more) and can be taken back soundly; `eager` the same from its
 * moves of 1% or more, up to 4 points. A plain recapture counts when the best reply, or one within 2 points of it, takes back there.
 * A game goes on until the program has been won or lost (98%) for OVER of its moves running: stopping at the first one cut games to half a
 * real one's length. `real` gives real games' length and recaptures played, to set beside `usual`.
 *
 *   npx tsx packages/sim/scripts/anticheat-beyond/trades.ts run <slot> <slots> <games> | read
 *   ANTICHEAT_MONTH=2026-08 npx tsx packages/sim/scripts/anticheat-beyond/trades.ts real
 */
import { appendFileSync, existsSync, mkdirSync, readFileSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { mulberry32 } from "@chessroyale/core";
import { HumanUciEngine, START_FEN, applyMove, gameEnd, legalMoves } from "@chessroyale/chess";
import { createNodeEngine } from "@chessroyale/chess/node";
import { maiaProcess } from "../../src/maia-process.ts";
import { fnv1a, speedOf } from "../anticheat-real/common.ts";
import { toUci } from "../anticheat-real/judge.ts";
import { chunkGames, fileSize } from "../anticheat-real/scan.ts";
import { mean, sd } from "../anticheat-real/stats.ts";
import { DIR } from "./examiner.ts";

const LEVEL = Number(process.env.LEVEL ?? 2200);
const OVER = Number(process.env.OVER ?? 8);
const KINDS = ["usual", "trader", "eager"] as const;
interface Row { id: string; opp: string; recaptures: number; taken: number; backs: number; score: number; plies: number; loss: number; chance: number }
const [mode, a, b, c] = process.argv.slice(2);
const piece = (fen: string, sq: string): string => {
  const row = fen.split(" ")[0]!.split("/")[8 - Number(sq[1])]!.replace(/\d/g, (d) => ".".repeat(Number(d)));
  return row[sq.charCodeAt(0) - 97]!;
};
const big = (p: string) => /[nbrq]/i.test(p);
const offers = (fen: string, x: string) => big(piece(fen, x.slice(0, 2))) && big(piece(fen, x.slice(2, 4)));

if (mode === "run") {
  mkdirSync(DIR, { recursive: true });
  const maia = new HumanUciEngine(maiaProcess());
  if (!(await maia.init(180_000))) throw new Error("Maia didn't load");
  const judge = await createNodeEngine({ nodes: 15_000, hashMb: 32 });
  const ask = async (fen: string) => (await maia.candidates(fen, LEVEL, null, { temperature: 0, topP: 1, multipv: 20 }))!.moves;
  /** Whether taking back on `sq` is the best reply, or within 2 points of it. */
  const takesBack = async (fen: string, sq: string): Promise<string | null> => {
    const back = legalMoves(fen).filter((m) => m.slice(2, 4) === sq);
    if (!back.length) return null;
    const best = (await judge.topMovesAt(fen, 1, 15_000))[0]!;
    if (best.move.slice(2, 4) === sq) return best.move;
    const s = (await judge.scoreMovesAt(fen, back, 15_000)).sort((x, y) => y.expected - x.expected)[0];
    return s && best.expected - s.expected <= 0.02 ? s.move : null;
  };
  for (let n = 0; n < Number(c); n++)
    for (const opp of KINDS) {
      const id = `${opp}|${n}`;
      if (fnv1a(id) % Number(b) !== Number(a)) continue;
      const rnd = mulberry32(fnv1a("trade" + n));
      const side = n % 2 ? "w" : "b";
      let fen = START_FEN;
      const moves: string[] = [];
      const row: Row = { id, opp, recaptures: 0, taken: 0, backs: 0, score: 0.5, plies: 0, loss: 0, chance: 0 };
      let offer: string | null = null;
      let swap: string | null = null;
      let over = 0;
      let mine = 0;
      let e = 0.5;
      while (moves.length < 160 && !gameEnd(START_FEN, moves) && over < OVER) {
        const m = await ask(fen);
        let u = rnd() * m.reduce((t, x) => t + x.p, 0);
        let move = m[0]!.move;
        for (const x of m) if ((u -= x.p) <= 0) { move = x.move; break; }
        if (fen.split(" ")[1] === side) {
          if (offer && move.slice(2, 4) === offer) row.taken++;
          if (swap && move.slice(2, 4) === swap) row.backs++;
          offer = swap = null;
        } else {
          const may = m.filter((x) => x.p >= (opp === "eager" ? 0.01 : 0.03) || x.move === move);
          const s = new Map((await judge.scoreMovesAt(fen, may.map((x) => x.move), 15_000)).map((x) => [x.move, x.expected]));
          const top = Math.max(...s.values());
          const usual = may.reduce((t, x) => t + x.p * (top - (s.get(x.move) ?? 0)), 0) / may.reduce((t, x) => t + x.p, 0);
          e = 1 - top;
          over = e > 0.98 || e < 0.02 ? over + 1 : 0;
          // (A drawn mistake is played as it is, so its strength stays its own.)
          if (opp !== "usual" && top - (s.get(move) ?? 0) <= usual + 0.015)
            for (const x of may.filter((y) => offers(fen, y.move) && top - (s.get(y.move) ?? 0) <= usual + (opp === "eager" ? 0.04 : 0.015)))
              if (await takesBack(applyMove(fen, x.move), x.move.slice(2, 4))) {
                move = x.move;
                break;
              }
          mine++;
          row.loss += (top - (s.get(move) ?? 0)) * 100;
          row.chance += m.find((x) => x.move === move)?.p ?? 0;
          if (offers(fen, move) && moves.length >= 11) swap = move.slice(2, 4);
          if (swap && (await takesBack(applyMove(fen, move), move.slice(2, 4)))) {
            row.recaptures++;
            offer = move.slice(2, 4);
          }
        }
        fen = applyMove(fen, move);
        moves.push(move);
      }
      row.plies = moves.length;
      row.score = e > 0.9 ? 1 : e < 0.1 ? 0 : 0.5;
      row.loss /= Math.max(1, mine);
      row.chance /= Math.max(1, mine);
      appendFileSync(DIR + `trades-${a}.jsonl`, JSON.stringify(row) + "\n");
    }
  process.exit(0);
} else if (mode === "real") {
  // (One side a person: its opponent's captures of a piece with a piece from the same ply on, and how many it took back at once.)
  const PEOPLE = Number(process.env.PEOPLE ?? 600);
  const ENOUGH = new Error("enough");
  const seen = new Set<string>();
  const by = new Map<string, { plies: number[]; backs: number[] }>();
  await chunkGames(Number(process.env.RANGE ?? 150), fileSize(), tmpdir() + "/beyond-trades.zst", (g) => {
    for (const side of [0, 1] as const) {
      const key = (g[3 + side] as string).toLowerCase();
      if (Math.abs((g[5 + side] as number) - LEVEL) > 100 || Math.abs((g[6 - side] as number) - LEVEL) > 150 || seen.has(key)) continue;
      if (seen.size >= PEOPLE) throw ENOUGH;
      const moves = toUci(g[11].split(" "));
      if (!moves || moves.length < 10) continue;
      seen.add(key);
      let fen = START_FEN;
      let backs = 0;
      moves.forEach((m, i) => {
        if (i >= 11 && i % 2 !== side && offers(fen, m) && moves[i + 1]?.slice(2, 4) === m.slice(2, 4)) backs++;
        fen = applyMove(fen, m);
      });
      const speed = speedOf(g[2]) ?? "other";
      const at = by.get(speed) ?? by.set(speed, { plies: [], backs: [] }).get(speed)!;
      at.plies.push(moves.length);
      at.backs.push(backs);
    }
  }).catch((x) => {
    if (x !== ENOUGH) throw x;
  });
  for (const [k, v] of by) console.log(`${k}: ${v.plies.length} people, plies ${mean(v.plies).toFixed(0)}, recaptures played a game ${mean(v.backs).toFixed(2)}, games with none ${Math.round((100 * v.backs.filter((x) => !x).length) / v.backs.length)}%`);
} else if (existsSync(DIR)) {
  const rows = readdirSync(DIR).filter((x) => x.startsWith("trades-")).flatMap((f) => readFileSync(DIR + f, "utf8").split("\n").filter((l) => l.endsWith("}")).map((l) => JSON.parse(l) as Row));
  const se = (v: number[]) => ((1.96 * sd(v)) / Math.sqrt(v.length)).toFixed(1);
  console.log("| Program | Games | Plain recaptures a game | Taken back | Recaptures played, sound or not | Games with none | The player's score | Plies | Its points lost a move | Its moves' chance |\n| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |");
  for (const k of KINDS) {
    const r = rows.filter((x) => x.opp === k);
    if (r.length) console.log(`| ${k} | ${r.length} | ${mean(r.map((x) => x.recaptures)).toFixed(1)} ± ${se(r.map((x) => x.recaptures))} | ${Math.round((100 * r.reduce((t, x) => t + x.taken, 0)) / Math.max(1, r.reduce((t, x) => t + x.recaptures, 0)))}% | ${mean(r.map((x) => x.backs)).toFixed(2)} | ${Math.round((100 * r.filter((x) => !x.recaptures).length) / r.length)}% | ${mean(r.map((x) => x.score)).toFixed(2)} | ${mean(r.map((x) => x.plies)).toFixed(0)} | ${mean(r.map((x) => x.loss)).toFixed(1)} | ${mean(r.map((x) => x.chance)).toFixed(2)} |`);
  }
}
