/**
 * The judges' checks with a few moves of the server's own quick look added (JUDGES.checkExtra): what they change for honest devices.
 * Realistic jobs (judge-replay-parity.ts's builder; one in ten with a move barred, one in ten with only some moves allowed, as a boss
 * power has it), each answered by two honest devices (the app's one engine build, Stockfish 19 lite, at engineNodes; the second one has
 * just searched something else), then checked as the lobby checks an agreed job (verdictMoves in the container's groups: judgeGroups,
 * groupNodes), and the quick look's moves the devices didn't list searched beside the board's best, in a search of their own.
 * An added move changes a check only when it scores above the devices' best (no other can raise the board's best, and none is on the
 * devices' boards to be compared), so `run` searches the listed moves only for those jobs; `distance` does it for every job (the same
 * jobs, given the same seed), for how far honest devices are from a check. The checking engine here is the full-network Stockfish 19
 * WebAssembly build at the engine server's nodes (reports/judge-replay-parity.md: as far from an honest device as the server's native 17.1).
 *
 *   npx tsx packages/sim/scripts/judge-extra-moves.ts run <jobs> <seed> <out.jsonl>
 *   npx tsx packages/sim/scripts/judge-extra-moves.ts distance <jobs> <seed> <out.jsonl>    (about 10 s a job)
 *   STOCKFISH=<the engine server's native file> npx tsx packages/sim/scripts/judge-extra-moves.ts native <jobs> <seed> <out.jsonl>
 *                                                      (`distance`, checked by the engine server's own program, engine/server.mjs)
 *   npx tsx packages/sim/scripts/judge-extra-moves.ts summary <out.jsonl>...
 */
import { DEFAULT_SETTINGS, JUDGES, mulberry32, shuffle } from "@chessroyale/core";
import { applyMove, distanceFrom, fenAfter, gameEnd, judgedBoard, legalMoves, quickPart, runQuickJob, verdictBoard, verdictMoves, type JudgeJob, type MoveScore, type Opening } from "@chessroyale/chess";
import { STOCKFISH_FULL_BUILD, createNodeEngine } from "@chessroyale/chess/node";
import { groupNodes, judgeGroups, mergeGroups, serveNodes } from "../../server/src/judges.ts";
import { engineServer } from "../../../scripts/residents/replay.ts";
import { fallbackTop } from "../../server/src/squads-bots.ts";
import { appendFileSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../../../", import.meta.url));
/** The quick look's moves added, and the nodes of their search. */
const EXTRA = 3;
const EXTRA_NODES = 500_000;
const DEEP = 8_000_000;

interface Row {
  id: string;
  kind: "plain" | "barred" | "allowed";
  /** The two devices' answers were the same, byte for byte. */
  same: boolean;
  listed: number;
  groups: number;
  extras: number;
  /** How far the best added move scored above the devices' best in the added search (points; 0: none did, so the check's result is today's). */
  lead: number;
  /** Where one did: the check's distance from the devices' board without and with the added moves, and how far they raised the best. */
  before?: number;
  after?: number;
  gain?: number;
  /** An added move best of all: its lead over the listed best at DEEP nodes, the two searched alone. */
  deep?: number;
  /** The added search's time on this machine. */
  ms: number;
}

/** `distance`'s row: how far the devices' board is from the check of its listed moves, the number blame reads. */
interface Distance {
  id: string;
  distance: number;
}

/** `distances`: only each job's listed moves' distance (Distance); `native`: checked by the engine server's program on this file. */
async function run(count: number, seed: number, file: string, distances = false, native?: string) {
  const rng = mulberry32(seed);
  const library = JSON.parse(readFileSync(root + "packages/chess/data/openings.json", "utf8")) as Opening[];
  const lite = { nodes: DEFAULT_SETTINGS.engineNodes, hashMb: DEFAULT_SETTINGS.engineHashMb };
  const gen = await createNodeEngine({ nodes: 60_000, hashMb: 16 });
  const first = await createNodeEngine(lite);
  const second = await createNodeEngine(lite);
  const server = await createNodeEngine({ nodes: serveNodes(1), hashMb: 128 }, STOCKFISH_FULL_BUILD);
  const own = native ? await engineServer(native) : null;
  let done = 0;
  while (done < count) {
    const o = library[Math.floor(rng() * library.length)]!;
    if (o.moves.length < 6) continue;
    let fen = fenAfter(o.moves.slice(0, 4 + Math.floor(rng() * Math.min(10, o.moves.length - 3))));
    const plies = Math.floor(rng() * 51);
    for (let i = 0; i < plies && !gameEnd(fen, []); i++) {
      const top = await gen.topMoves(fen, 3);
      if (!top.length) break;
      fen = applyMove(fen, top[Math.floor(rng() * top.length)]!.move);
    }
    const legal = legalMoves(fen);
    if (gameEnd(fen, []) || legal.length < 3) continue;
    const good = (await gen.topMoves(fen, 6)).map((m) => m.move);
    const roll = rng();
    const kind: Row["kind"] = roll < 0.1 ? "barred" : roll < 0.2 ? "allowed" : "plain";
    const barred = kind === "barred" ? good[Math.floor(rng() * good.length)]! : undefined;
    const allowed = kind === "allowed" ? shuffle(rng, legal).slice(0, Math.max(2, Math.ceil(legal.length * 0.6))) : undefined;
    const may = (m: string) => m !== barred && (!allowed || allowed.includes(m));
    const pool = [...good, ...good, ...shuffle(rng, legal).slice(0, 3), ...(allowed ?? []).slice(0, 3)].filter(may);
    if (!pool.length) continue;
    const job: JudgeJob = {
      id: `s${seed}-${done}`,
      fen,
      picks: Array.from({ length: 3 + Math.floor(rng() * 8) }, () => pool[Math.floor(rng() * pool.length)]!).sort(),
      bots: Array.from({ length: 6 }, () => ({ skill: 1 + Math.floor(rng() * 12), powerUps: rng() < 0.3 ? 1 : 0 })),
      seed: Math.floor(rng() * 2 ** 31),
      rules: { botCandidateMoves: DEFAULT_SETTINGS.botCandidateMoves, botRandomMoveChance: DEFAULT_SETTINGS.botRandomMoveChance, botPowerUpLoss: DEFAULT_SETTINGS.botPowerUpLoss },
      ...(barred ? { barred } : {}),
      ...(allowed ? { allowed } : {}),
    };
    const report = await runQuickJob(first, quickPart(job));
    if (!distances) await second.topMoves(applyMove(fen, legal[0]!), 3).catch(() => []);
    const again = distances ? report : await runQuickJob(second, quickPart(job));
    const board = judgedBoard(quickPart(job), report);
    if (!board) throw new Error("an honest report didn't hold together");
    const listed = verdictMoves(job, [report, again], [board, board]);
    const moves = [board.bestMove, ...listed.filter((m) => m !== board.bestMove)];
    const groups = judgeGroups(moves);
    const check = async () => {
      const answers: MoveScore[][] = [];
      for (const g of groups) answers.push(await (own ? own.score(fen, g, groupNodes(serveNodes(1), groups.length)) : server.scoreMovesAt(fen, g, groupNodes(serveNodes(1), groups.length))));
      return mergeGroups(board.bestMove, answers)!;
    };
    if (distances) {
      appendFileSync(file, JSON.stringify({ id: job.id, distance: distanceFrom(verdictBoard(job, await check(), board)!, board) } satisfies Distance) + "\n");
      done++;
      continue;
    }
    const extra = fallbackTop(fen, legal.length).map((m) => m.move).filter((m) => may(m) && !moves.includes(m)).slice(0, EXTRA);
    const row: Row = { id: job.id, kind, same: JSON.stringify(report) === JSON.stringify(again), listed: moves.length, groups: groups.length, extras: extra.length, lead: 0, ms: 0 };
    if (extra.length) {
      const at = performance.now();
      const got = await server.scoreMovesAt(fen, [board.bestMove, ...extra], EXTRA_NODES);
      row.ms = Math.round(performance.now() - at);
      const anchor = got.find((m) => m.move === board.bestMove)!.expected;
      row.lead = Math.max(0, ...got.map((m) => (m.expected - anchor) * 100));
      if (row.lead > 0) {
        const plain = await check();
        const today = verdictBoard(job, plain, board)!;
        const verdict = verdictBoard(job, mergeGroups(board.bestMove, [plain, got])!, board)!;
        row.before = distanceFrom(today, board);
        row.after = distanceFrom(verdict, board);
        row.gain = Math.max(0, (verdict.bestExpected - today.bestExpected) * 100);
        if (row.gain > 0) {
          const two = await server.scoreMovesAt(fen, [today.bestMove, verdict.bestMove], DEEP);
          const e = (m: string) => two.find((x) => x.move === m)?.expected ?? 0;
          row.deep = (e(verdict.bestMove) - e(today.bestMove)) * 100;
        }
      }
    }
    appendFileSync(file, JSON.stringify(row) + "\n");
    done++;
  }
  for (const e of [gen, first, second, server]) e.close();
  own?.stop();
}

function summary(files: string[]) {
  const all = files.flatMap((f) => readFileSync(f, "utf8").trim().split("\n").filter(Boolean).map((l) => JSON.parse(l) as Row | Distance));
  const rows = all.filter((r): r is Row => "kind" in r);
  const pct = (xs: number[], p: number) => [...xs].sort((a, b) => a - b)[Math.min(xs.length - 1, Math.floor(p * xs.length))]!.toFixed(1);
  const line = (name: string, xs: number[]) => console.log(`${name}: median ${pct(xs, 0.5)}, 90th ${pct(xs, 0.9)}, 99th ${pct(xs, 0.99)}, max ${Math.max(...xs).toFixed(1)}, ${JUDGES.soloBlame} or more: ${xs.filter((x) => x >= JUDGES.soloBlame).length}`);
  const far = all.filter((r): r is Distance => "distance" in r).map((r) => r.distance);
  if (far.length) line(`${far.length} honest jobs' distance from the check of their listed moves`, far);
  if (!rows.length) return;
  const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / Math.max(1, xs.length);
  const count = (xs: number[], over: number) => xs.filter((x) => x > over).length;
  console.log(`${rows.length} jobs (${["plain", "barred", "allowed"].map((k) => `${rows.filter((r) => r.kind === k).length} ${k}`).join(", ")}), both devices alike: ${rows.filter((r) => r.same).length}`);
  console.log(`listed moves ${mean(rows.map((r) => r.listed)).toFixed(1)}, in one search: ${rows.filter((r) => r.groups === 1).length}, added moves ${mean(rows.map((r) => r.extras)).toFixed(2)}, none to add: ${rows.filter((r) => !r.extras).length}, added search ${mean(rows.map((r) => r.ms)).toFixed(0)} ms`);
  // (Those jobs alone: every job's distance is `distance`'s.)
  const led = rows.filter((r) => r.before !== undefined);
  const gains = led.map((r) => r.gain!);
  console.log(`an added move above the devices' best: ${led.length}; above every listed move: ${count(gains, 0)} (over 1 point ${count(gains, 1)}, over 5 ${count(gains, 5)}, over 10 ${count(gains, 10)}, most ${Math.max(0, ...gains).toFixed(1)})`);
  if (led.length) {
    line(`  those ${led.length} jobs' distance, listed moves`, led.map((r) => r.before!));
    line(`  those ${led.length} jobs' distance, added moves counted`, led.map((r) => r.after!));
  }
  const d = rows.filter((r) => r.deep !== undefined);
  console.log(`added move best, searched deeper: ${d.length}, still ahead ${d.filter((r) => r.deep! > 0).length}, behind by over 5 points ${d.filter((r) => r.deep! < -5).length}`);
}

const [cmd, ...args] = process.argv.slice(2);
if (cmd === "run") await run(Number(args[0]), Number(args[1]), args[2]!);
else if (cmd === "distance") await run(Number(args[0]), Number(args[1]), args[2]!, true);
else if (cmd === "native" && process.env.STOCKFISH) await run(Number(args[0]), Number(args[1]), args[2]!, true, process.env.STOCKFISH);
else if (cmd === "summary") summary(args);
else console.log("run|distance|native <jobs> <seed> <out.jsonl> | summary <out.jsonl>...");
