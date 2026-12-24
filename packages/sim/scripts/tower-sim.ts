/**
 * The Battle Tower's climb sim (PR 14; docs/decisions/2026-11-18-battle-tower-design.md, section 3 and section 7's row 14):
 * a bot climber at one strength climbs from floor 1 with the real deal (core tower.ts: newRun, startFloor, finishFloor), each
 * floor a real battle through the match runner as solo plays one (the boss kit's driver, boss-kit-lib.ts runBattle, without its
 * invariants), every boss on the floor's brain and strength (Maia at the floor's rating), until the run is out (core's lives: the
 * third loss or draw, below) or floor 50 is played (Maia's floors; Stockfish's 51 to 99 are left for later).
 *
 * The climber: Maia-3 at the climber's rating (the human-like stand-in for a player of that rating), among the moves the bosses'
 * powers allow. It doesn't know the powers; it never calls the God King, votes Chandy's Dodge right, and has no clock (Dash's and
 * the timed powers run on the runner's own clock).
 *
 * CLIMBER picks the climber (Eric, Nov 20: "wouldn't these 700-800 ELO bots just be making terrible mistakes?"):
 * - `maia` (the default, the first run): Maia sampled the way the bosses are (BOSS_BRAIN's temperature and top-p), so even "2500"
 *   draws a human-like move at random, mistakes and all.
 * - `maia-best`: Maia's likeliest move at the rating, no sampling (a steadier player of that rating).
 * - `stockfish`: Stockfish at full strength among the allowed moves (`TOWER_NODES`, default 200k): the ceiling, what only the
 *   powers and the rules can beat.
 * Each floor also records how it ended (`how`: mate, the move cap, stalemate, a power's kill, …) and its last position.
 * The bosses draw as the floor does (Nov 26, core floorDraw: looser on the first floors, never a gift); `TOWER_DRAW=off` draws as
 * before (BOSS_BRAIN's, gifts and all), for a baseline.
 *
 *   CLIMBER=<climber> npx tsx packages/sim/scripts/tower-sim.ts run <rating> <runs> <seed>   appends to reports/tower-sim/<climber>-<rating>.jsonl
 *   (the first run's files, `<rating>.jsonl`, are `maia`)
 *   npx tsx packages/sim/scripts/tower-sim.ts win <rating> <case> <games> <seed>   one case's win rate (Dec 23, reports/easy-bosses.md):
 *   a floor ("1"), a floor with a boss ("1:bigboy"), or a boss at a difficulty ("very-easy:clown"); a line a game to stdout.
 *   `SIM_SET=before`: the numbers of before Dec 23. `SIM_BRAIN=stockfish`: the bosses on the stand-in of a device that can't run Maia.
 *   "santa": the dungeon's refereed match against Santa. `SIM_SERVER=<level>`: his moves as the engine server plays them (every move
 *   scored, then drawn as the lobby's hisSearched does by SANTA_MATCH.serverDraw), not Maia's. `<level>` is `draw` for that draw, or a
 *   Stockfish level behind the blunder guard, as he played before Dec 23. `SIM_LOOSE=<n>`: another draw to try.
 *   `SIM_NODES`: the boss's own search (250,000), which picks no move of a boss on Maia, so a small one is only quicker.
 *   npx tsx packages/sim/scripts/tower-sim.ts levels <ratings> <cases> <brains> <games> <seed>   every boss at each level, or a floor as
 *   dealt, with and without Maia (Dec 23, reports/easy-stand-in.md): lists with commas, `<games>` a boss (a floor, or one boss, `easy:stranger`: 14 times that). A brain:
 *   `maia`; `none` (no Maia, the settings' stand-in); `sf` (no Maia, Stockfish and no stand-in); `free` (no Maia, the settings' stand-in with no upper limit, a boss's own neither); `t<n>` (no Maia, a draw of `<n>`: a try); `hard=t2`, for that case alone. SHARD=i/N plays every N-th.
 *   `SIM_STAND_IN`: other stand-in settings to try, as JSON over BOSS_STAND_IN (`{"lost":{"to":0.05,"first":3}}`).
 *   `SIM_LOG=1`: each line also carries the game (`log`): who acted (`boss` and how he picked, `step`, `crowd`, `round`: the rest of a
 *   turn), the move, the position after it, and which of his powers' fields changed.
 *   npx tsx packages/sim/scripts/tower-sim.ts scores <dir>                   the score tables from those runs' logs, all under <dir>
 *   npx tsx packages/sim/scripts/tower-sim.ts summary                        prints the tables for reports/tower-sim.md
 */
import { appendFileSync, existsSync, mkdirSync, readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { BATTLE_TOWER, BOSS_ALONE_SCORING, BOSS_BRAIN, BOSS_DIFFICULTY, BOSS_STAND_IN, DEFAULT_SETTINGS, RAID_SETTINGS, finishFloor, floorSettings, floorStrength, levelForMaia, mulberry32, newRun, playableBosses, SANTA_MATCH, raidBossElo, santaMatchSettings, startFloor, towerPool, type Settings } from "@chessroyale/core";
import { Chess } from "chess.js";
import { HumanUciEngine, KIT_TURN_STEPS, MatchRunner, applyMove, bossGuardFrom, bossMoveFromScores, gameEnd, hatSteer, legalMoves, looseDraw, type Opening } from "@chessroyale/chess";
import { createNodeEngine } from "@chessroyale/chess/node";
import { maiaProcess } from "../src/maia-process.ts";

const root = fileURLToPath(new URL("../../../", import.meta.url));
const out = root + "reports/tower-sim/";
const LAST_FLOOR = Number(process.env.TOWER_LAST ?? 50);
/**
 * A try at another climb (Eric, Nov 20: "give it a couple tests"): the Maia floors' steps as JSON rows, [[from floor, + a floor], …]
 * (BATTLE_TOWER.maiaSteps' shape), and a short name for the files. Unset: the settings' own.
 */
const STEPS = process.env.TOWER_STEPS ? (JSON.parse(process.env.TOWER_STEPS) as [number, number][]) : null;
const CURVE = process.env.TOWER_CURVE ?? (STEPS ? "try" : "");
/**
 * Lives (Eric, Nov 20: "add 2 lives, but it doesn't make you replay. You just win the floor"): core's rule (finishFloor: a floor lost or
 * drawn costs one and the climb goes on; the run ends at a loss with none left), BATTLE_TOWER.lives unless TOWER_LIVES tries another
 * number (0: out at the first loss, the rule before Nov 20). The first loss is in the rows either way.
 */
const LIVES = process.env.TOWER_LIVES !== undefined ? Number(process.env.TOWER_LIVES) : BATTLE_TOWER.lives;
/** Whether the bosses' device runs Maia (SIM_BRAIN=stockfish: it can't); `levels` sets it for each game. */
let withMaia = process.env.SIM_BRAIN !== "stockfish";
type Climber = "maia" | "maia-best" | "stockfish";
const CLIMBER = (process.env.CLIMBER ?? "maia") as Climber;
const CLIMBER_NODES = Number(process.env.TOWER_NODES ?? 200_000);
const library = JSON.parse(readFileSync(root + "packages/chess/data/openings.json", "utf8")) as Opening[];

interface FloorRow {
  floor: number;
  bosses: string[];
  rating: number;
  result: "crowd" | "boss" | "draw" | "stuck";
  moves: number;
  sec: number;
  /** How the floor ended (the reruns of Nov 20 on): mate, cap (the move cap), stalemate, draw (another draw), other. */
  how?: string;
  fen?: string;
}

// (The runner reads a floor's strength from BATTLE_TOWER itself, so a try sets it there, in this process only.)
if (STEPS) (BATTLE_TOWER as { maiaSteps: readonly (readonly [number, number])[] }).maiaSteps = STEPS;
const rules = { ...BATTLE_TOWER, lives: LIVES };
const tag = `${CLIMBER}${CURVE ? `-${CURVE}` : ""}${LIVES ? `-lives${LIVES}` : ""}`;

async function climb(rating: number, runs: number, seed: number) {
  mkdirSync(out, { recursive: true });
  const engine = await createNodeEngine({ nodes: DEFAULT_SETTINGS.bossNodes, hashMb: 16 });
  const maia = new HumanUciEngine(maiaProcess());
  if (!(await maia.init())) throw new Error(`Maia didn't load: ${maia.error}`);
  const pool = towerPool();
  for (let k = 0; k < runs; k++) {
    const runSeed = seed * 1000 + k;
    let run = newRun(runSeed, pool, rules);
    const floors: FloorRow[] = [];
    while (run.status === "open" && run.floors.length <= LAST_FLOOR) {
      const start = startFloor(run, pool, rules)!;
      run = start.run;
      const floor = run.floors.length;
      const t0 = Date.now();
      const row = await battle(start.settings, runSeed * 100 + floor, rating, engine, maia);
      const bosses = [...run.floors[floor - 1]!];
      floors.push({ floor, bosses, rating: floorStrength(floor, bosses.length, rules).rating, ...row, sec: Math.round((Date.now() - t0) / 1000) });
      console.log(`${rating} run ${k} floor ${floor} ${bosses.join("+")}: ${row.result} in ${row.moves}`);
      // (Core's rule: a floor lost or drawn spends a life and the climb goes on, the bosses' strength still rising; with none, out.)
      run = finishFloor(run, row.result === "crowd" ? "won" : row.result === "draw" ? "drawn" : "lost", pool, rules);
      if (floor === LAST_FLOOR) break;
    }
    appendFileSync(out + `${tag}-${rating}.jsonl`, JSON.stringify({ rating, climber: tag, seed: runSeed, floors }) + "\n");
  }
  engine.close?.();
  process.exit(0);
}

/** A step of a logged game (SIM_LOG): who acted, the move, the position after it, his powers' fields that changed. */
type LogStep = [who: string, move: string, fen: string, powers: string[]];
/** His powers' state, a string a field. */
const powersNow = (r: MatchRunner): Record<string, string> => Object.fromEntries(Object.entries(r.boss?.powers ?? {}).map(([k, v]) => [k, JSON.stringify(v) ?? ""]));

/** One floor through the runner, as the kit's driver plays it; the climber's moves Maia's at `rating`. */
async function battle(floorSettings: Partial<Settings>, seed: number, rating: number, engine: Awaited<ReturnType<typeof createNodeEngine>>, maia: HumanUciEngine) {
  const settings = {
    ...DEFAULT_SETTINGS,
    ...RAID_SETTINGS,
    ...BOSS_ALONE_SCORING,
    bossNoStrikes: true,
    hollowBulbs: true,
    bossDifficulty: 0,
    bossAloneMaia: 0,
    bossHidden: false,
    bossUnfinished: false,
    ...floorSettings,
  } as Settings;
  const engines = [engine];
  const r = new MatchRunner({ settings, rng: mulberry32(seed), engines, library, entrants: [{ id: "h0", name: "H", isBot: false }], raidSide: "w" });
  const plan = r.bossBrainPlan("", withMaia)!;
  // (The floor's own draw (floorDraw: looser on the first floors, never a gift), unless TOWER_DRAW=off runs the draw before Nov 26.)
  const draw = process.env.TOWER_DRAW === "off" ? {} : plan.draw ? { draw: plan.draw } : {};
  if (plan.brain !== "stockfish" && plan.rating !== null) r.humanBrain = { brain: plan.brain, rating: plan.rating, engine: maia, ...draw };
  const opts = { temperature: BOSS_BRAIN.temperature, topP: BOSS_BRAIN.topP, multipv: 1 };
  const fen = () => r.boards.get(r.state.boards[0]!)!.fen;
  const log: LogStep[] | undefined = process.env.SIM_LOG ? [["start", "", fen(), []]] : undefined;
  let was = powersNow(r);
  const note = (who: string, move = "") => {
    if (!log) return;
    const now = powersNow(r);
    log.push([who, move, fen(), Object.keys({ ...was, ...now }).filter((k) => was[k] !== now[k]).map((k) => `${k}=${(now[k] ?? "").slice(0, 160)}`)]);
    was = now;
  };
  if (process.env.TOWER_DEBUG) console.log("start", fen(), r.state.bosses?.map((b) => b.elo) ?? r.boss?.elo, plan);
  for (let i = 0; i < 600 && !r.isOver(); i++) {
    if (r.stageComplete() && process.env.TOWER_DEBUG) console.log("end", fen(), r.boards.get(r.state.boards[0]!)!.history.length);
    if (r.stageComplete()) {
      const end = fen();
      const result = r.finishBossBattle() as "crowd" | "boss" | "draw";
      return { result, moves: r.boss!.crowdMoves, how: howItEnded(end, r.boss!.crowdMoves, settings), fen: end, log };
    }
    // (Every step (BossRules.steps): at the start of his turn one after another, then his move if they left it his; as the crowd's turn
    // begins one at a time; on these engines, a timed one with nobody at the screen.)
    if (r.bossToMove()) {
      for (let s = 0; s < KIT_TURN_STEPS && r.nextStep("hisTurn"); s++) {
        const step = r.nextStep("hisTurn")!.kind;
        await r.playStep(engines, "hisTurn");
        note(`step ${step}`);
      }
      const kind = r.bossToMove() ? r.bossMoveKind() : "";
      if (r.bossToMove() && process.env.SIM_SERVER) await serverMove(r, engine, process.env.SIM_SERVER);
      else if (r.bossToMove()) await r.playBoss(engines[0]);
      if (kind) note(`boss ${kind}`, r.boards.get(r.state.boards[0]!)!.history.at(-1));
      continue;
    }
    if (r.nextStep()) {
      const step = r.nextStep()!.kind;
      await r.playStep(engines);
      note(`step ${step}`);
      continue;
    }
    r.deal();
    note("round");
    const at = fen();
    const allowed = r.crowdAllowed() ?? legalMoves(at);
    let move: string;
    // (A step as the crowd picks (Hollow's dark): its pick is the crowd's move.)
    if (r.nextStep("crowdPick")) move = (await r.playStep(engines, "crowdPick"))!.result as string;
    else if (CLIMBER === "stockfish") move = (await engine.topMovesAt(at, 1, CLIMBER_NODES, allowed))[0]?.move ?? allowed[0]!;
    else {
      const pick = CLIMBER === "maia-best" ? { temperature: 0.01, topP: 0.01, multipv: 1 } : opts;
      const a = await maia.candidates(at, rating, allowed, { ...pick, seed: Math.floor(mulberry32(seed + i)() * 2 ** 31) + 1 });
      move = a?.best && allowed.includes(a.best) ? a.best : allowed[0]!;
    }
    await r.score(new Map([[r.alive()[0]!.id, { move, thinkMs: 5000 }]]));
    note("crowd", move);
    if (r.bossKillDue()) r.bossKill();
  }
  return { result: "stuck" as const, moves: r.boss?.crowdMoves ?? 0 };
}

/** How a floor ended, from its last position: mate, stalemate, the move cap, insufficient material, or other (a power's kill, …). */
function howItEnded(end: string, moves: number, settings: Settings): string {
  const c = new Chess(end);
  if (c.isCheckmate()) return c.turn() === "w" ? "mated" : "mate";
  if (c.isStalemate()) return "stalemate";
  if (c.isInsufficientMaterial()) return "material";
  const cap = (settings as Settings & { crowdMoveLimit?: number }).crowdMoveLimit;
  if (cap && moves >= cap) return "cap";
  return "other";
}

function summary() {
  const files = existsSync(out) ? readdirSync(out).filter((f) => f.endsWith(".jsonl")) : [];
  const runs = files.flatMap((f) => readFileSync(out + f, "utf8").trim().split("\n").filter(Boolean).map((l) => JSON.parse(l) as { rating: number; climber?: string; floors: FloorRow[] }))
    .map((r) => ({ ...r, key: `${r.climber ?? "maia"} ${r.rating}` }));
  const ratings = [...new Set(runs.map((r) => r.key))].sort();
  console.log("| Climber | Runs | Floors won: median (min to max) | Fell on |\n| --- | --- | --- | --- |");
  for (const rt of ratings) {
    const rs = runs.filter((r) => r.key === rt);
    const won = rs.map((r) => r.floors.filter((f) => f.result === "crowd").length).sort((a, b) => a - b);
    const fell = rs.map((r) => r.floors.at(-1)!).filter((f) => f.result !== "crowd").map((f) => `${f.floor} (${f.bosses.length}, ${f.result === "boss" ? "lost" : f.result})`);
    console.log(`| ${rt} | ${rs.length} | ${won[Math.floor(won.length / 2)]} (${won[0]} to ${won.at(-1)}) | ${fell.join(", ")} |`);
  }
  console.log("\n| Climber | 1 boss won | 2 bosses won | 3 bosses won | Moves a floor (median) |\n| --- | --- | --- | --- | --- |");
  for (const rt of ratings) {
    const fs = runs.filter((r) => r.key === rt).flatMap((r) => r.floors);
    const rate = (n: number) => {
      const x = fs.filter((f) => f.bosses.length === n);
      return x.length ? `${x.filter((f) => f.result === "crowd").length}/${x.length}` : "-";
    };
    const mv = fs.map((f) => f.moves).sort((a, b) => a - b);
    console.log(`| ${rt} | ${rate(1)} | ${rate(2)} | ${rate(3)} | ${mv[Math.floor(mv.length / 2)]} |`);
  }
  console.log("\nBy boss rating faced (all climbers): rating: won/played");
  const fs = runs.flatMap((r) => r.floors.map((f) => ({ ...f, climber: r.key })));
  for (const rt of ratings) {
    const by = new Map<number, [number, number]>();
    for (const f of fs.filter((x) => x.climber === rt)) {
      const e = by.get(f.rating) ?? [0, 0];
      by.set(f.rating, [e[0] + (f.result === "crowd" ? 1 : 0), e[1] + 1]);
    }
    console.log(`${rt}: ` + [...by].sort((a, b) => a[0] - b[0]).map(([k, [w, n]]) => `${k} ${w}/${n}`).join(", "));
  }
  const losses = new Map<string, [number, number]>();
  for (const f of fs) for (const b of f.bosses) {
    const e = losses.get(b) ?? [0, 0];
    losses.set(b, [e[0] + (f.result === "crowd" ? 0 : 1), e[1] + 1]);
  }
  console.log("\nHow floors not won ended (climber: how count):");
  for (const rt of ratings) {
    const by = new Map<string, number>();
    for (const f of fs.filter((x) => x.climber === rt && x.result !== "crowd")) by.set(`${f.result} ${f.how ?? "?"}`, (by.get(`${f.result} ${f.how ?? "?"}`) ?? 0) + 1);
    console.log(`${rt}: ` + [...by].map(([k, n]) => `${k} ${n}`).join(", "));
  }
  console.log("\nBy boss: floors lost/met: " + [...losses].sort((a, b) => b[1][0] / b[1][1] - a[1][0] / a[1][1]).map(([b, [l, n]]) => `${b} ${l}/${n}`).join(", "));
}

/** The numbers of before Dec 23, put on the settings for this process (SIM_SET=before). */
function before() {
  Object.assign(BATTLE_TOWER, { maiaSteps: [[2, 20], [6, 30], [11, 40], [31, 4]], loneBonusFrom: 1, carelessDraw: [[1, 1.6, 1], [10, 0.8, 0.9]] });
  const very = BOSS_DIFFICULTY[0] as { elo: number; maia: number; draw?: unknown };
  Object.assign(very, { elo: -500, maia: 700 });
  delete very.draw;
}

/** Santa's move as his refereed match plays it (server lobby.ts askHis, hisSearched): every move he may play scored, one drawn at `elo`. */
async function serverMove(r: MatchRunner, engine: Awaited<ReturnType<typeof createNodeEngine>>, level: string) {
  const at = r.boards.get(r.state.boards[0]!)!.fen;
  const kind = r.bossMoveKind();
  const allowed = r.bossAllowed();
  const ok = await engine.scoreMoves(at, legalMoves(at));
  const mate = ok.find((m) => (!allowed || allowed.includes(m.move)) && gameEnd(applyMove(at, m.move), []) === "checkmate")?.move;
  const mine = ok.filter((m) => !allowed || allowed.includes(m.move));
  const loose = level === "draw" && kind === "elo" && mine.length > 0;
  let move = mate ?? (loose ? looseDraw(at, mine, Number(process.env.SIM_LOOSE ?? SANTA_MATCH.serverDraw), simRng) : bossMoveFromScores(ok, kind, level === "draw" ? levelForMaia(SANTA_MATCH.maia) : Number(level), simRng, DEFAULT_SETTINGS.kingStrikeLoss, bossGuardFrom(DEFAULT_SETTINGS), allowed));
  if (move && !mate && kind === "elo") move = hatSteer(at, move, ok, r.bossHats(), allowed);
  r.applyBossMove(move ?? (allowed ?? legalMoves(at))[0]!);
}
let simRng = mulberry32(1);

/** A case's battle (`win`, `levels`): a boss at a difficulty, Santa's match, or a floor as a climb deals it. */
function caseSettings(at: string, boss: string | undefined, rating: number, seed: number, pool: string[]): Partial<Settings> {
  if (at === "santa") return santaMatchSettings();
  const level = BOSS_DIFFICULTY.find((d) => d.id === at);
  if (level) return { bossId: boss!, bossFixedElo: raidBossElo([rating]), bossDifficulty: level.elo, bossAloneMaia: level.maia };
  // (The floor's bosses as a climb deals them: every floor before it won.)
  let run = startFloor(newRun(seed, pool), pool)!.run;
  while (run.floors.length < Number(at)) run = startFloor(finishFloor(run, "won", pool), pool)!.run;
  return floorSettings(boss ? { floors: [...run.floors.slice(0, -1), boss.split("+")] } : run);
}

interface LevelRow {
  rating: number;
  at: string;
  brain: string;
  bosses: (string | undefined)[];
  result: FloorRow["result"];
  how?: string;
  moves: number;
  sec: number;
}

/** Every boss at each level, or a floor as dealt, on each brain: the same seeds for every brain, a line a game. */
async function levels(ratings: number[], ats: string[], brains: string[], games: number, seed: number) {
  const engine = await createNodeEngine({ nodes: DEFAULT_SETTINGS.bossNodes, hashMb: 16 });
  const maia = new HumanUciEngine(maiaProcess());
  if (!(await maia.init())) throw new Error(`Maia didn't load: ${maia.error}`);
  const pool = towerPool();
  const bosses = playableBosses().map((b) => b.id);
  const jobs = Array.from({ length: games }, (_, g) => bosses.flatMap((boss, b) => ats.flatMap((at) => ratings.flatMap((rating) => brains.map((brain) => ({ at, rating, brain, boss, s: seed * 1000 + g * bosses.length + b })))))).flat();
  // (`hard=t2`: that brain for that case alone.)
  const wanted = jobs.flatMap((j) => (j.brain.includes("=") ? (j.brain.split("=")[0] === j.at ? [{ ...j, brain: j.brain.split("=")[1]! }] : []) : [j]));
  const [shard, shards] = (process.env.SHARD ?? "0/1").split("/").map(Number) as [number, number];
  // (A step further each time round, so a shard gets a mix of the cases, not one long one.)
  Object.assign(BOSS_STAND_IN, JSON.parse(process.env.SIM_STAND_IN ?? "{}"));
  const own = { upTo: BOSS_STAND_IN.upTo as number, draw: BOSS_STAND_IN.draw, own: BOSS_STAND_IN.own };
  for (const j of wanted.filter((_, n) => (n + Math.floor(n / shards)) % shards === shard)) {
    // (`easy:stranger`: that boss alone at it.)
    const [at, who] = j.at.split(":") as [string, string?];
    const level = BOSS_DIFFICULTY.find((d) => d.id === at);
    const settings = caseSettings(at, who ?? (level && j.boss), j.rating, j.s, pool);
    withMaia = j.brain === "maia";
    const t = j.brain.startsWith("t") ? Number(j.brain.slice(1)) : null;
    Object.assign(BOSS_STAND_IN, j.brain === "sf" ? { ...own, upTo: 0 } : j.brain === "free" ? { ...own, upTo: 2500, own: {} } : t === null ? own : { upTo: level!.maia, draw: [[0, t], [1, t]] });
    const t0 = Date.now();
    const row = await battle(settings, j.s * 100 + 7, j.rating, engine, maia);
    const line: LevelRow = { rating: j.rating, at: j.at, brain: j.brain, bosses: settings.bossIds?.length ? [...settings.bossIds] : [settings.bossId], result: row.result, how: row.how, moves: row.moves, sec: Math.round((Date.now() - t0) / 1000), ...(row.log ? { log: row.log } : {}) };
    console.log(JSON.stringify(line));
  }
  engine.close?.();
  process.exit(0);
}

/** The player's score (a win 1, a draw a half) by case and brain, from every `levels` line in the logs under `dir`; ± is one standard error. */
function scores(dir: string) {
  const files = (readdirSync(dir, { recursive: true }) as string[]).filter((f) => f.endsWith(".log"));
  const rows = files.flatMap((f) => readFileSync(`${dir}/${f}`, "utf8").split("\n").filter((l) => l.startsWith('{"rating"')).map((l) => JSON.parse(l) as LevelRow));
  const points = (r: LevelRow) => (r.result === "crowd" ? 1 : r.result === "draw" ? 0.5 : 0);
  const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
  const cell = (rs: LevelRow[]) => {
    if (!rs.length) return "–";
    const xs = rs.map(points);
    const m = mean(xs);
    return `${(100 * m).toFixed(0)}% ±${(100 * Math.sqrt(mean(xs.map((x) => (x - m) ** 2)) / xs.length)).toFixed(0)} (${rs.length})`;
  };
  const ats = [...new Set(rows.map((r) => r.at))].sort((a, b) => order(a) - order(b));
  for (const rating of [...new Set(rows.map((r) => r.rating))].sort((a, b) => a - b)) {
    const mine = rows.filter((r) => r.rating === rating);
    const brains = [...new Set(mine.map((r) => r.brain))].sort();
    console.log(`\n| ${rating} player | ${brains.join(" | ")} |\n| --- |${" ---: |".repeat(brains.length)}`);
    for (const at of ats) console.log(`| ${at} | ${brains.map((b) => cell(mine.filter((r) => r.at === at && r.brain === b))).join(" | ")} |`);
  }
  console.log(`\n${rows.length} games, ${rows.filter((r) => r.result === "stuck").length} stuck, ${mean(rows.map((r) => r.sec)).toFixed(0)} s a game`);
}
const order = (at: string) => {
  const level = BOSS_DIFFICULTY.findIndex((d) => d.id === at.split(":")[0]);
  return level < 0 ? 10 + Number(at.split(":")[0]) : level;
};

/** One case's games: each its own deal (a floor) or battle, a line a game. */
async function win(rating: number, what: string, games: number, seed: number) {
  if (process.env.SIM_SET === "before") before();
  const [at, boss] = what.split(":") as [string, string?];
  const engine = await createNodeEngine({ nodes: Number(process.env.SIM_NODES ?? DEFAULT_SETTINGS.bossNodes), hashMb: 16 });
  const maia = new HumanUciEngine(maiaProcess());
  if (!(await maia.init())) throw new Error(`Maia didn't load: ${maia.error}`);
  const pool = towerPool();
  for (let k = 0; k < games; k++) {
    const s = seed * 1000 + k;
    const settings = caseSettings(at, boss, rating, s, pool);
    const t0 = Date.now();
    simRng = mulberry32(s);
    const row = await battle(settings, s * 100 + 7, rating, engine, maia);
    console.log(JSON.stringify({ set: process.env.SIM_SET ?? "now", brain: process.env.SIM_BRAIN ?? "maia", rating, what, bosses: settings.bossIds ?? [settings.bossId], result: row.result, how: row.how, moves: row.moves, sec: Math.round((Date.now() - t0) / 1000) }));
  }
  engine.close?.();
  process.exit(0);
}

const [cmd, ...args] = process.argv.slice(2);
if (cmd === "run") await climb(Number(args[0]), Number(args[1] ?? 10), Number(args[2] ?? 1));
else if (cmd === "win") await win(Number(args[0]), args[1]!, Number(args[2] ?? 10), Number(args[3] ?? 1));
else if (cmd === "levels") await levels(args[0]!.split(",").map(Number), args[1]!.split(","), args[2]!.split(","), Number(args[3] ?? 1), Number(args[4] ?? 1));
else if (cmd === "scores") scores(args[0]!);
else if (cmd === "summary") summary();
else console.log("usage: tower-sim.ts run <rating> <runs> <seed> | win <rating> <case> <games> <seed> | levels <ratings> <cases> <brains> <games> <seed> | scores <dir> | summary");
