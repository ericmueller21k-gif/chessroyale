/**
 * Verify after (notes/design-solo-pay-server-bosses.md, section 15): does replaying a recorded tower floor give the same boss moves?
 * Copy into packages/sim/scripts/ and run with `npx tsx`. Real engines: Stockfish 19 lite single (the file phones load) and the Maia box.
 *
 *   list                      the bosses of the cases below
 *   play <out.json>           plays each case's floor through the runner (seeded, as a recorded floor would be), and at every boss move
 *                             records the request a tower room would send (fen, strength, allowed, brain, a fresh seed) and the seeded
 *                             host's answer to it (bossMoveFrom as net.ts hostBoss runs it); keeps the climber's moves and the boards
 *   replay <in.json> <out.json> [load]
 *                             A) answers every recorded request again on fresh engine processes, in another order, with an unrelated
 *                                search between each (the engine's own history), and compares the move and its brain (`by`);
 *                             B) plays every floor again from its seed with the climber's recorded moves and compares every ply, every
 *                                base (a power's change) and the result.
 *                             `load` N: N busy processes beside it (a slow, busy device).
 */
import { readFileSync, writeFileSync } from "node:fs";
import { fork } from "node:child_process";
import { fileURLToPath } from "node:url";
import { BATTLE_TOWER, BOSS_ALONE_SCORING, BOSS_BRAIN, DEFAULT_SETTINGS, RAID_SETTINGS, finishFloor, mulberry32, newRun, startFloor, towerPool, type Settings } from "@chessroyale/core";
import { HumanUciEngine, KIT_TURN_STEPS, MatchRunner, answerStep, bossGuardFrom, bossMoveFrom, legalMoves, type BrainNote, type Opening } from "@chessroyale/chess";
import { createNodeEngine, STOCKFISH_BUILD } from "@chessroyale/chess/node";
import { maiaProcess } from "../src/maia-process.ts";

const root = fileURLToPath(new URL("../../../", import.meta.url));
const library = JSON.parse(readFileSync(root + "packages/chess/data/openings.json", "utf8")) as Opening[];
const CASES: { seed: number; floor: number }[] = JSON.parse(process.env.REPLAY_CASES ?? "null") ?? [
  { seed: 11, floor: 1 },
  { seed: 12, floor: 3 },
  { seed: 13, floor: 4 },
  { seed: 14, floor: 9 },
  { seed: 15, floor: 17 },
  { seed: 16, floor: 28 },
  { seed: 17, floor: 44 },
  { seed: 18, floor: 55 },
];
const CLIMBER = Number(process.env.REPLAY_CLIMBER ?? 1400);
const MAX_PLIES = Number(process.env.REPLAY_MAX ?? 200);

interface Req {
  floor: number;
  i: number;
  fen: string;
  elo: number;
  nodes: number;
  allowed: string[] | null;
  brain: { brain: string; rating: number; draw?: unknown } | null;
  draw: number;
  /** A step of his battle (answerStep): the boss, the kind due, the sheet's ask. */
  step?: { boss: string; kind: string; ask: unknown };
  move?: string;
  by?: string;
  ms?: number;
}
interface FloorRec {
  seed: number;
  floor: number;
  bosses: string[];
  climber: string[];
  history: string[];
  bases: unknown;
  result: string;
  sec: number;
}

function floorAt(seed: number, floor: number) {
  const pool = towerPool();
  let run = newRun(seed, pool, BATTLE_TOWER);
  for (;;) {
    const start = startFloor(run, pool, BATTLE_TOWER)!;
    if (start.run.floors.length === floor) return { settings: start.settings, bosses: [...start.run.floors[floor - 1]!] };
    run = finishFloor(start.run, "won", pool, BATTLE_TOWER);
  }
}

type Engine = Awaited<ReturnType<typeof createNodeEngine>>;

/** A tower room's request answered as the seeded host does (net.ts hostBoss: rng and Maia's Seed from `draw`, eloDraw). */
async function answer(r: Req, engine: Engine, maia: HumanUciEngine, s: Settings): Promise<{ move: string; by: string; ms: number }> {
  if (r.step) {
    const t = performance.now();
    const move = await answerStep(r.step, [engine], r.fen);
    return { move, by: "step", ms: Math.round(performance.now() - t) };
  }
  let by = "stockfish";
  const brain = r.brain && r.brain.brain !== "stockfish" ? { brain: r.brain.brain as never, rating: r.brain.rating, ...(r.brain.draw ? { draw: r.brain.draw as never } : {}), seed: r.draw, engine: maia, onNote: (n: BrainNote) => (by = n.by) } : undefined;
  const t = performance.now();
  const move = await bossMoveFrom(engine, r.fen, r.elo, r.nodes, "elo", mulberry32(r.draw), s.kingStrikeLoss, bossGuardFrom(s), r.allowed, brain, null, null, true, null);
  return { move, by, ms: Math.round(performance.now() - t) };
}

/** One floor through the runner, seeded; the climber's moves Maia's (or `forced`, a replay); every boss move's request recorded. */
async function runFloor(seed: number, floor: number, engine: Engine, maia: HumanUciEngine, forced: string[] | null, onReq?: (r: Req, s: Settings) => Promise<void>): Promise<{ rec: FloorRec; reqs: Req[] }> {
  const { settings: floorSettings, bosses } = floorAt(seed, floor);
  const settings = { ...DEFAULT_SETTINGS, ...RAID_SETTINGS, ...BOSS_ALONE_SCORING, bossNoStrikes: true, hollowBulbs: true, bossDifficulty: 0, bossAloneMaia: 0, bossHidden: false, bossUnfinished: false, ...floorSettings } as Settings;
  const r = new MatchRunner({ settings, rng: mulberry32(seed), engines: [engine], library, entrants: [{ id: "h0", name: "H", isBot: false }], raidSide: "w" });
  const plan = r.bossBrainPlan("", true)!;
  // (A recorded floor's Maia draws are seeded too (the room's seed), here one seed for the floor's.)
  if (plan.brain !== "stockfish" && plan.rating !== null) r.humanBrain = { brain: plan.brain, rating: plan.rating, engine: maia, ...(plan.draw ? { draw: plan.draw } : {}), seed: seed * 31 + floor } as never;
  const fen = () => r.boards.get(r.state.boards[0]!)!.fen;
  const climber: string[] = [];
  const reqs: Req[] = [];
  const t0 = Date.now();
  let result = "stuck";
  let c = 0;
  for (let i = 0; i < 2000 && !r.isOver(); i++) {
    if (r.stageComplete()) {
      result = r.finishBossBattle() as string;
      break;
    }
    if (r.boards.get(r.state.boards[0]!)!.history.length > MAX_PLIES) {
      result = "cut";
      break;
    }
    // (A step's request as a room sends it (boss-kit-parity's stepCheck): the boss, the kind due, the sheet's ask.)
    const stepReq = async (when?: "hisTurn") => {
      const due = r.nextStep(when);
      const ask = due ? r.stepAsk(when) : null;
      if (!due || ask === null || ask === undefined) return;
      const req: Req = { floor, i: reqs.length, fen: fen(), elo: 0, nodes: 0, allowed: null, brain: null, draw: 0, step: JSON.parse(JSON.stringify({ boss: due.boss, kind: due.kind, ask })) };
      reqs.push(req);
      if (onReq) await onReq(req, settings);
    };
    if (r.bossToMove()) {
      for (let k = 0; k < KIT_TURN_STEPS && r.nextStep("hisTurn"); k++) {
        await stepReq("hisTurn");
        await r.playStep([engine], "hisTurn");
      }
      if (r.bossToMove()) {
        // (The request a room would send: no draw from the match's random source, so the floor plays as it would without it.)
        const now = r.brainNow(r.humanBrain?.rating ?? null);
        const req: Req = { floor, i: reqs.length, fen: fen(), elo: now.elo, nodes: settings.bossNodes, allowed: r.bossAllowed(), brain: r.humanBrain && now.rating !== null ? { brain: plan.brain, rating: now.rating, ...(plan.draw ? { draw: plan.draw } : {}) } : null, draw: 1 + Math.floor(mulberry32(seed * 7919 + reqs.length)() * 2_147_483_646) };
        reqs.push(req);
        if (onReq) await onReq(req, settings);
        await r.playBoss(engine);
      }
      continue;
    }
    if (r.nextStep()) {
      await stepReq();
      await r.playStep([engine]);
      continue;
    }
    r.deal();
    const at = fen();
    const allowed = r.crowdAllowed() ?? legalMoves(at);
    let move: string;
    if (r.nextStep("crowdPick")) move = (await r.playStep([engine], "crowdPick"))!.result as string;
    else if (forced) move = forced[c] ?? allowed[0]!;
    else {
      const a = await maia.candidates(at, CLIMBER, allowed, { temperature: BOSS_BRAIN.temperature, topP: BOSS_BRAIN.topP, multipv: 1, seed: Math.floor(mulberry32(seed + i)() * 2 ** 31) + 1 });
      move = a?.best && allowed.includes(a.best) ? a.best : allowed[0]!;
    }
    if (forced && forced[c] !== undefined && !allowed.includes(forced[c]!)) {
      result = `diverged: climber move ${c} (${forced[c]}) not allowed at ${at}`;
      break;
    }
    climber.push(move);
    c++;
    await r.score(new Map([[r.alive()[0]!.id, { move, thinkMs: 5000 }]]));
    if (r.bossKillDue()) r.bossKill();
  }
  const b = r.boards.get(r.state.boards[0]!)!;
  return { rec: { seed, floor, bosses, climber, history: [...b.history], bases: (b as { bases?: unknown }).bases ?? null, result, sec: Math.round((Date.now() - t0) / 1000) }, reqs };
}

async function engines(clock?: number) {
  const engine = await createNodeEngine({ nodes: DEFAULT_SETTINGS.bossNodes, hashMb: 16 }, STOCKFISH_BUILD, clock);
  const maia = new HumanUciEngine(maiaProcess());
  if (!(await maia.init(120_000))) throw new Error(`Maia didn't load: ${maia.error}`);
  return { engine, maia };
}

const [cmd, a1, a2, a3] = process.argv.slice(2);
if (cmd === "burn") {
  for (;;) Math.sqrt(Math.random());
}
if (cmd === "list") {
  for (const k of CASES) console.log(k.seed, k.floor, floorAt(k.seed, k.floor).bosses.join("+"));
  process.exit(0);
}
if (cmd === "play") {
  // (REPLAY_LOAD=N: N busy processes beside it, so the recorded floor is a slow, busy device's.)
  const burners = Array.from({ length: Number(process.env.REPLAY_LOAD ?? 0) }, () => fork(fileURLToPath(import.meta.url), ["burn"], { execArgv: ["--import", "tsx"] }));
  const floors: FloorRec[] = [];
  const reqs: Req[] = [];
  for (const k of CASES) {
    const { engine, maia } = await engines(k.seed);
    const side = await engines();
    const out = await runFloor(k.seed, k.floor, engine, maia, null, async (r, s) => void Object.assign(r, await answer(r, side.engine, side.maia, s)));
    floors.push(out.rec);
    reqs.push(...out.reqs);
    console.log(`floor ${k.floor} (${out.rec.bosses.join("+")}): ${out.rec.result}, ${out.rec.history.length} plies, ${out.reqs.length} boss moves, ${out.rec.sec} s`);
    engine.close?.();
    maia.close?.();
    side.engine.close?.();
    side.maia.close?.();
  }
  for (const b of burners) b.kill();
  writeFileSync(a1!, JSON.stringify({ floors, reqs }));
  process.exit(0);
}
if (cmd === "replay") {
  const load = Number(a3 ?? 0);
  const burners = Array.from({ length: load }, () => fork(fileURLToPath(import.meta.url), ["burn"], { execArgv: ["--import", "tsx"] }));
  const { floors, reqs } = JSON.parse(readFileSync(a1!, "utf8")) as { floors: FloorRec[]; reqs: Req[] };
  const s = { ...DEFAULT_SETTINGS } as Settings;
  // A) every request again, fresh processes, another order, an unrelated search before each.
  const { engine, maia } = await engines();
  const order = [...reqs].sort((x, y) => mulberry32(x.draw ^ 0x9e37)() - mulberry32(y.draw ^ 0x9e37)());
  const rows: { floor: number; i: number; same: boolean; sameBy: boolean; by: string; was: string; ms: number; step?: string }[] = [];
  for (const r of order) {
    await engine.topMovesAt("r1bqkb1r/pppp1ppp/2n2n2/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4", 3, 40_000);
    const got = await answer({ ...r }, engine, maia, s);
    rows.push({ floor: r.floor, i: r.i, same: got.move === r.move, sameBy: got.by === r.by, by: got.by, was: r.by!, ms: got.ms, ...(r.step ? { step: r.step.kind } : {}) });
    if (got.move !== r.move) console.log(`  differs: floor ${r.floor} #${r.i} ${r.step ? `step ${r.step.boss} ${r.step.kind}` : "move"} ${r.by} ${r.move} / ${got.by} ${got.move} (${r.ms} ms then, ${got.ms} now)`);
  }
  engine.close?.();
  maia.close?.();
  // B) every floor again from its seed, the climber's moves as recorded.
  const replays: { floor: number; bosses: string[]; same: boolean; firstDiff: number | null; result: string; was: string; sec: number }[] = [];
  for (const f of floors) {
    const e = await engines(f.seed);
    const out = await runFloor(f.seed, f.floor, e.engine, e.maia, f.climber);
    const h = out.rec.history;
    let firstDiff: number | null = null;
    for (let p = 0; p < Math.max(h.length, f.history.length); p++) if (h[p] !== f.history[p]) {
      firstDiff = p;
      break;
    }
    const same = firstDiff === null && JSON.stringify(out.rec.bases) === JSON.stringify(f.bases) && out.rec.result === f.result;
    replays.push({ floor: f.floor, bosses: f.bosses, same, firstDiff, result: out.rec.result, was: f.result, sec: out.rec.sec });
    console.log(`floor ${f.floor} (${f.bosses.join("+")}): ${same ? "same" : `DIFFERS at ply ${firstDiff} (${out.rec.result} / ${f.result})`} in ${out.rec.sec} s`);
    e.engine.close?.();
    e.maia.close?.();
  }
  for (const b of burners) b.kill();
  writeFileSync(a2!, JSON.stringify({ load, rows, replays }, null, 1));
  const byFloor = new Map<number, typeof rows>();
  for (const r of rows) byFloor.set(r.floor, [...(byFloor.get(r.floor) ?? []), r]);
  console.log(`A) ${rows.filter((r) => r.same).length}/${rows.length} requests answered alike (brain alike ${rows.filter((r) => r.sameBy).length}); maia moves ${rows.filter((r) => r.was === "maia").length}`);
  for (const [fl, rs] of byFloor) {
    const ms = rs.map((r) => r.ms).sort((x, y) => x - y);
    console.log(`  floor ${fl}: ${rs.filter((r) => r.same).length}/${rs.length} alike, ${rs.filter((r) => r.by === "maia").length} by maia now (${rs.filter((r) => r.was === "maia").length} then), median ${ms[Math.floor(ms.length / 2)]} ms, total ${(ms.reduce((x, y) => x + y, 0) / 1000).toFixed(1)} s`);
  }
  const steps = rows.filter((r) => r.step);
  console.log(`  steps: ${steps.filter((r) => r.same).length}/${steps.length} alike (${[...new Set(steps.map((r) => r.step))].join(", ")}), ${(steps.reduce((x, r) => x + r.ms, 0) / 1000).toFixed(1)} s`);
  console.log(`B) ${replays.filter((r) => r.same).length}/${replays.length} floors replayed alike`);
  process.exit(0);
}
