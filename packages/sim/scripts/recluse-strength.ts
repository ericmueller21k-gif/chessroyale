/**
 * The Hidden Boss's phase 2 strength online (Dec 7; docs/decisions/2026-12-07-recluse-strength-cap.md). Eric, Dec 6: "I don't think it
 * should play over like 3,000 no matter what ... around 2,500 to 2,750 strength should be his average in these matches".
 *
 * His pick as the lobby makes it (server bosses/recluse.ts): every legal move scored the way the engine server scores it (groups of at
 * most 8, moveGroups; one restricted search a group at his nodes, each starting fresh, as engine/server.mjs), a mate in one marked
 * (withMates), then hisChoices at a window: he plays one of those, at random, so each setting's loss in a position is the average loss
 * of its choices. Against Stockfish's own UCI_Elo levels on the same positions (positions like his boards: Chess960 starts played on by
 * a mix of good moves, black to move, his side). Every pick is scored as the rating curve's are (packages/sim/scripts/calibrate-rating.ts:
 * loss in points, the expected score's drop times 100, against the best), here against a 2M-node search (the engine server's own
 * re-check depth: stronger than any setting measured, as 250k nodes is not against his 600k). The UCI_Elo levels' loss per move gives a
 * rating line on these positions (log loss against rating, as the curve's fit); each setting's rating is read from it, and, for
 * comparison, from the app's RATING_CURVE. Then each setting's search time per move (his groups one after another, as the engine
 * server runs them), on this machine, one search at a time. Writes reports/recluse-strength.md.
 *
 *   STOCKFISH_NATIVE=<stockfish 17.1 binary> npx tsx packages/sim/scripts/recluse-strength.ts [positions=300] [lanes=4] [seed=20261207]
 *
 * STOCKFISH_NATIVE: the container's own engine (engine/Dockerfile: the sf_17.1 release's stockfish-ubuntu-x86-64-avx2). Without it, the
 * full-network WebAssembly build (Stockfish 19, slower, and not the container's engine: the report says so).
 */
import { spawn } from "node:child_process";
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { RATING_CURVE, RECLUSE_ONLINE, cpFromExpected, mulberry32 } from "@chessroyale/core";
import { applyMove, gameEnd, legalMoves, randomChess960, stockfishRefuses, UciEngine, type MoveScore, type UciTransport } from "@chessroyale/chess";
import { STOCKFISH_FULL_BUILD, nodeTransport } from "@chessroyale/chess/node";
import { hisChoices, withMates } from "../../server/src/bosses/recluse-pick.ts";
import { moveGroups } from "../../server/src/judges.ts";

const root = fileURLToPath(new URL("../../../", import.meta.url));
const POSITIONS = Number(process.argv[2] ?? 300);
const LANES = Math.max(1, Number(process.argv[3] ?? 4));
const SEED = Number(process.argv[4] ?? 20261207);
const NATIVE = process.env.STOCKFISH_NATIVE;
/** His nodes per group to measure (120k: his strength until Dec 7, `full`). */
const NODES = [120_000, 30_000, 20_000, 15_000, 10_000];
/** His windows to measure (centipawns, hisChoices). */
const WINDOWS = [0, 30, 60];
/** Stockfish's own levels on the same positions (UCI_Elo, at the rating curve's 250k nodes a move). */
const LEVELS = [2000, 2300, 2500, 2650, 2800, 3000, 3190];
const LEVEL_NODES = 250_000;
const SCORER_NODES = 2_000_000;
/** The bots' fallback on the engine server (RECLUSE_ONLINE.botLoss), for comparison: at these nodes. */
const BOT_NODES = [120_000, 20_000].filter((n) => NODES.includes(n));

/** Native Stockfish over UCI (the container's binary), with the same line splitting as nodeTransport. */
function nativeTransport(bin: string): UciTransport {
  const child = spawn(bin, [], { stdio: ["pipe", "pipe", "inherit"] });
  let buffer = "";
  const listeners: ((line: string) => void)[] = [];
  child.stdout.on("data", (chunk: Buffer) => {
    buffer += chunk.toString();
    let i: number;
    while ((i = buffer.indexOf("\n")) >= 0) {
      const line = buffer.slice(0, i).trim();
      buffer = buffer.slice(i + 1);
      for (const l of listeners) l(line);
    }
  });
  return { send: (c) => child.stdin.write(c + "\n"), onLine: (l) => listeners.push(l), close: () => child.kill() };
}

async function engine(hashMb: number): Promise<UciEngine> {
  const e = new UciEngine(NATIVE ? nativeTransport(NATIVE) : nodeTransport(STOCKFISH_FULL_BUILD), { nodes: 250_000, hashMb });
  await e.init();
  return e;
}

/**
 * His numbers at `nodes`, as the engine server gives them (serverAllMovesAt: moveGroups of the legal moves, one search each), each
 * only `{ move, expected }` as the engine server sends (engine/server.mjs): Stockfish's own `mate N` dropped, so his only mates are
 * withMates' mates in one, as the lobby's (the review of #1322, m2: the runs in reports/recluse-strength.md kept `mate N`).
 */
async function hisScores(e: UciEngine, fen: string, nodes: number): Promise<MoveScore[]> {
  const legal = legalMoves(fen);
  const out: MoveScore[] = [];
  for (const group of moveGroups(legal, legal[0]!)) out.push(...(await e.scoreMovesAt(fen, group, nodes)).map(({ move, expected }) => ({ move, expected })));
  return withMates(fen, out);
}

// ---------------- Positions like his boards ----------------
const rng = mulberry32(SEED);
const helper = await engine(16);
const fens: string[] = [];
while (fens.length < POSITIONS) {
  const start = randomChess960(rng).fen;
  // (Black to move, his side: an odd number of plies, 1 to 39.)
  const plies = 1 + 2 * Math.floor(rng() * 20);
  let fen = start;
  const played: string[] = [];
  let ok = true;
  for (let i = 0; i < plies; i++) {
    const top = await helper.topMovesAt(fen, 3, 20_000);
    if (!top.length) {
      ok = false;
      break;
    }
    const m = top[Math.floor(rng() * top.length)]!.move;
    played.push(m);
    fen = applyMove(fen, m);
    if (gameEnd(start, played)) {
      ok = false;
      break;
    }
  }
  if (ok && !stockfishRefuses(fen) && legalMoves(fen).length > 1) fens.push(fen);
}
helper.close();
console.log(`${fens.length} positions (${NATIVE ? "native Stockfish 17.1" : "WebAssembly Stockfish 19, full network"}), ${LANES} lanes`);

// ---------------- Each position: his settings, the levels, the scorer ----------------
interface Row {
  his: Map<number, Map<number, { loss: number; choices: number }>>;
  bot: Map<number, number>;
  level: Map<number, number>;
}
const rows: Row[] = [];
let done = 0;
async function lane(k: number) {
  const his = await engine(128);
  const ref = await engine(128);
  const scorer = await engine(256);
  for (let i = k; i < fens.length; i += LANES) {
    const fen = fens[i]!;
    const sets = new Map<number, Map<number, MoveScore[]>>();
    const bots = new Map<number, MoveScore[]>();
    for (const nodes of NODES) {
      const scores = await hisScores(his, fen, nodes);
      sets.set(nodes, new Map(WINDOWS.map((w) => [w, hisChoices(scores, w)])));
      if (BOT_NODES.includes(nodes)) {
        const best = Math.max(...scores.map((s) => s.expected));
        const mates = scores.filter((s) => (s.mate ?? 0) > 0);
        bots.set(nodes, mates.length ? [mates.reduce((a, b) => (b.mate! < a.mate! ? b : a))] : scores.filter((s) => s.expected >= best - RECLUSE_ONLINE.botLoss));
      }
    }
    const picks = new Map<number, string>();
    for (const elo of LEVELS) picks.set(elo, await ref.playAtElo(fen, elo, LEVEL_NODES));
    // (The scorer: its own top 4, then every candidate it didn't list, restricted, both at 2M nodes: the best is the higher.)
    const top = await scorer.topMovesAt(fen, 4, SCORER_NODES);
    const known = new Map(top.map((m) => [m.move, m.expected]));
    const want = new Set<string>([...picks.values()]);
    for (const m of sets.values()) for (const c of m.values()) for (const s of c) want.add(s.move);
    for (const c of bots.values()) for (const s of c) want.add(s.move);
    const missing = [...want].filter((m) => !known.has(m));
    if (missing.length) for (const s of await scorer.scoreMovesAt(fen, missing, SCORER_NODES)) known.set(s.move, s.expected);
    const best = Math.max(...known.values());
    const lossOf = (m: string) => Math.max(0, (best - (known.get(m) ?? best)) * 100);
    const avg = (c: readonly MoveScore[]) => c.reduce((s, x) => s + lossOf(x.move), 0) / c.length;
    rows[i] = {
      his: new Map([...sets].map(([n, m]) => [n, new Map([...m].map(([w, c]) => [w, { loss: avg(c), choices: c.length }]))])),
      bot: new Map([...bots].map(([n, c]) => [n, avg(c)])),
      level: new Map([...picks].map(([elo, m]) => [elo, lossOf(m)])),
    };
    process.stdout.write(`position ${++done}/${fens.length}\r`);
  }
  his.close();
  ref.close();
  scorer.close();
}
await Promise.all(Array.from({ length: LANES }, (_, k) => lane(k)));

// ---------------- Ratings ----------------
const mean = (xs: number[]) => xs.reduce((s, x) => s + x, 0) / xs.length;
const levelLoss = LEVELS.map((elo) => ({ elo, loss: mean(rows.map((r) => r.level.get(elo)!)), all: rows.map((r) => r.level.get(elo)!) }));
const share = (xs: number[], over: number) => `${((100 * xs.filter((x) => x > over).length) / xs.length).toFixed(1)}%`;
// (A line through log(loss) against rating, as the rating curve's fit, over these positions' levels.)
const xm = mean(levelLoss.map((l) => l.elo));
const ym = mean(levelLoss.map((l) => Math.log(l.loss)));
const slope = levelLoss.reduce((s, l) => s + (l.elo - xm) * (Math.log(l.loss) - ym), 0) / levelLoss.reduce((s, l) => s + (l.elo - xm) ** 2, 0);
const ratingHere = (loss: number) => Math.round(xm + (Math.log(Math.max(0.01, loss)) - ym) / slope);
// (The app's curve, log-linear between its points and beyond them.)
const curveRating = (loss: number) => {
  const c = RATING_CURVE;
  const at = (a: (typeof c)[number], b: (typeof c)[number]) => a.elo + ((Math.log(loss) - Math.log(a.meanLoss)) / (Math.log(b.meanLoss) - Math.log(a.meanLoss))) * (b.elo - a.elo);
  for (let i = 0; i < c.length - 1; i++) if (loss >= c[i + 1]!.meanLoss) return Math.round(at(c[i]!, c[i + 1]!));
  return Math.round(at(c.at(-2)!, c.at(-1)!));
};
const pct = (xs: number[], p: number) => [...xs].sort((a, b) => a - b)[Math.min(xs.length - 1, Math.floor(xs.length * p))]!;

// ---------------- Search time per move (one search at a time, his groups one after another) ----------------
const timing = new Map<number, number[]>();
{
  const e = await engine(128);
  for (const nodes of NODES) {
    const ms: number[] = [];
    for (const fen of fens.slice(0, 40)) {
      const t = performance.now();
      await hisScores(e, fen, nodes);
      ms.push(performance.now() - t);
    }
    timing.set(nodes, ms);
  }
  e.close();
}

const lines: string[] = [
  "# The Hidden Boss's phase 2 strength online",
  "",
  `Generated by \`packages/sim/scripts/recluse-strength.ts\` (Dec 7, 2026; ${NATIVE ? "native Stockfish 17.1, the engine server's own" : "WebAssembly Stockfish 19, full network: not the engine server's 17.1"}). ` +
    `Seed ${SEED}: ${fens.length} positions like his boards (Chess960 starts played on 1 to 39 plies by a mix of good moves, black to move: his side). ` +
    `Each pick scored as the rating curve's are (loss in points against the best), here against a ${SCORER_NODES / 1e6}M-node search. ` +
    `Stockfish's own UCI_Elo levels (${LEVEL_NODES / 1000}k nodes a move, as the curve's) on the same positions give the rating line: ` +
    `rating = ${Math.round(xm)} + (ln loss - ${ym.toFixed(3)}) / ${slope.toExponential(3)}.`,
  "",
  "| UCI_Elo level | Loss per move | Over 5 | Over 10 | Worst | Rating line | App's curve |",
  "| --- | --- | --- | --- | --- | --- | --- |",
  ...levelLoss.map((l) => `| ${l.elo} | ${l.loss.toFixed(2)} | ${share(l.all, 5)} | ${share(l.all, 10)} | ${Math.max(...l.all).toFixed(1)} | ${ratingHere(l.loss)} | ${curveRating(l.loss)} |`),
  "",
  "His settings: nodes per group of 8 moves, and his window (he plays one of the moves within that many centipawns of the best, at",
  "random; 0: the best). Loss per move (the average of his choices'), the share of his moves losing more than 5 and 10 points, the",
  "worst, how many moves he chooses from (average), and his rating (the line above; the app's curve beside it).",
  "",
  "| Nodes | Window (cp) | Loss per move | Over 5 | Over 10 | Worst | Choices | Rating | App's curve |",
  "| --- | --- | --- | --- | --- | --- | --- | --- | --- |",
];
for (const nodes of NODES)
  for (const w of WINDOWS) {
    const ls = rows.map((r) => r.his.get(nodes)!.get(w)!.loss);
    const ch = rows.map((r) => r.his.get(nodes)!.get(w)!.choices);
    const loss = mean(ls);
    const tag = nodes === RECLUSE_ONLINE.strengths.full.nodes && w === RECLUSE_ONLINE.strengths.full.windowCp ? " (full)" : nodes === RECLUSE_ONLINE.strengths.capped.nodes && w === RECLUSE_ONLINE.strengths.capped.windowCp ? " (capped)" : "";
    lines.push(
      `| ${nodes / 1000}k${tag} | ${w} | ${loss.toFixed(2)} | ${((100 * ls.filter((x) => x > 5).length) / ls.length).toFixed(1)}% | ${((100 * ls.filter((x) => x > 10).length) / ls.length).toFixed(1)}% | ${Math.max(...ls).toFixed(1)} | ${mean(ch).toFixed(1)} | ${ratingHere(loss)} | ${curveRating(loss)} |`,
    );
  }
lines.push(
  "",
  `The bots' move on the engine server (a device didn't play it: one within botLoss ${RECLUSE_ONLINE.botLoss} of the best, at random), for comparison:`,
  "",
  "| Nodes | Loss per move | Rating | App's curve |",
  "| --- | --- | --- | --- |",
  ...BOT_NODES.map((n) => {
    const loss = mean(rows.map((r) => r.bot.get(n)!));
    return `| ${n / 1000}k | ${loss.toFixed(2)} | ${ratingHere(loss)} | ${curveRating(loss)} |`;
  }),
  "",
  `His search time per move on this machine (all his groups one after another, as the engine server runs them; ${timing.get(NODES[0]!)!.length} positions, one search at a time):`,
  "",
  "| Nodes | Median | 90th | Worst |",
  "| --- | --- | --- | --- |",
  ...NODES.map((n) => {
    const ms = timing.get(n)!;
    return `| ${n / 1000}k | ${Math.round(pct(ms, 0.5))} ms | ${Math.round(pct(ms, 0.9))} ms | ${Math.round(Math.max(...ms))} ms |`;
  }),
  "",
);
writeFileSync(root + "reports/recluse-strength.md", lines.join("\n"));
console.log("\n" + lines.join("\n"));
