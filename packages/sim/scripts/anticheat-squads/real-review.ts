/**
 * Who today's check sends to review in Squads, and what the Squads reading (squads-read.ts) says of the same people (nothing here ships).
 * People and picks: real-watch.ts's prepared files, 20 picks in a row a match, in the order they were played. Engine users are the same
 * people with another engine's first choice put in.
 *
 *   npx tsx …/real-review.ts deep <people.json> <out.jsonl> <worker> <workers> <prepared.jsonl>...   # a stronger engine's scores (STOCKFISH=<path>, NODES)
 *   npx tsx …/real-review.ts read <deep.jsonl | none> <prepared.jsonl>...   # GAMES: games a person; OUT: writes who was at review (people.json)
 */
import { spawn } from "node:child_process";
import { appendFileSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import { createInterface } from "node:readline";
import { FAIRPLAY, mulberry32 } from "@chessroyale/core";
import { SQUADS_LATER, matchSignals, playerLevel, referenceStrength, skipReason, squadsEvidence, squadsReading, squadsTally, type FairMove, type LevelInput, type SquadsMatchTally } from "@chessroyale/anticheat";
import { UciEngine, type UciTransport } from "@chessroyale/chess";
import { asMove, type Game, type Pick } from "./real-watch.ts";

const MATCH = 20;
/** Today's bars without Squads' hold, and with it. */
const [OFF, ON] = [{ ...FAIRPLAY.levels, squadsHold: false }, { ...FAIRPLAY.levels, squadsHold: true }];
const key = (g: { p: number; n: number }, ply: number) => `${g.p}:${g.n}:${ply}`;
const jsonl = <T>(f: string) => readFileSync(f, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l) as T);
/** Everybody's first `GAMES` games, in order. */
function peopleOf(files: string[]): Game[][] {
  const games = Number(process.env.GAMES ?? 29);
  const by = new Map<number, Game[]>();
  for (const g of files.flatMap((f) => jsonl<Game>(f))) by.set(g.p, [...(by.get(g.p) ?? []), g]);
  return [...by.values()].filter((gs) => gs.length >= games).map((gs) => gs.sort((a, b) => a.n - b.n).slice(0, games));
}

/** A Stockfish on this machine (STOCKFISH), spoken to as the engine server's is. */
function native(path: string): UciTransport {
  const child = spawn(path, [], { stdio: ["pipe", "pipe", "inherit"] });
  const on: ((l: string) => void)[] = [];
  createInterface({ input: child.stdout }).on("line", (l) => on.forEach((f) => f(l.trim())));
  return { send: (c) => void child.stdin.write(c + "\n"), onLine: (l) => void on.push(l), close: () => void child.kill() };
}

async function deep(who: string, out: string, w: number, n: number, files: string[]): Promise<void> {
  const { fens, want } = JSON.parse(readFileSync(who, "utf8")) as { fens: string; want: [p: number, picks: number][] };
  const moves = new Map(jsonl<{ p: number; n: number; moves?: string[] }>(fens).flatMap((l) => (l.moves ? [[`${l.p}:${l.n}`, l.moves] as const] : [])));
  const { duelPositions } = await import("@chessroyale/chess/duel");
  const people = new Map(peopleOf(files).map((gs) => [gs[0]!.p, gs]));
  const done = new Set(existsSync(out) ? jsonl<{ k: string }>(out).map((x) => x.k) : []);
  const engine = new UciEngine(native(process.env.STOCKFISH ?? "/usr/games/stockfish"), { nodes: Number(process.env.NODES ?? 500_000), hashMb: 64 });
  await engine.init();
  const todo = want.flatMap(([p, picks]) => people.get(p)!.flatMap((g) => g.picks.map((q) => ({ g, q }))).slice(0, picks)).filter((_, i) => i % n === w);
  const t0 = Date.now();
  let count = 0;
  for (const { g, q } of todo) {
    const k = key(g, q.ply);
    if (done.has(k) || skipReason(asMove(q, q.move, 0)) !== null) continue;
    const scores = await engine.scoreMovesAt(duelPositions(moves.get(`${g.p}:${g.n}`)!)[q.ply]!, [...new Set([...q.s.map((x) => x[0]), q.e])], engine.options.nodes);
    appendFileSync(out, JSON.stringify({ k, s: scores.map((x) => [x.move, Math.round(x.expected * 1e4) / 1e4]) }) + "\n");
    if (++count % 200 === 0) console.log(`${count} of ${todo.length}, ${Math.round((Date.now() - t0) / 1000)} s`);
  }
  engine.close();
}

/** `k`: the pick's place in its game; `i`: how many picks they made before it. */
type Plan = (k: number, rng: () => number, i: number, ply: number) => boolean;
const WHO: [string, Plan][] = [
  ["Honest", () => false],
  ["Honest, 4 moves of every game prepared", (k) => k < 4],
  ["Engine on every pick", () => true],
  ["Engine on 50%", (_, rng) => rng() < 0.5],
  ["Engine on 30%", (_, rng) => rng() < 0.3],
  ["Engine on 20%", (_, rng) => rng() < 0.2],
  ["A run of 6 a game", (k) => k >= 4 && k < 10],
  ["Honest for 10 matches, then an engine on every pick", (_, _r, i) => i >= 10 * MATCH],
  ["Honest for 10 matches, then on 50%", (_, rng, i) => i >= 10 * MATCH && rng() < 0.5],
  ["An engine only before move 15, every pick", (_k, _r, _i, ply) => ply < SQUADS_LATER],
];
/**
 * After each of a person's matches: at review on the judge's numbers alone (`light`), and with the deep check as the server runs it: each match
 * first read on the judge's numbers beside earlier ones already deep-checked (`opens`: a review opened there waits for a person), then deep-checked
 * itself (`stays`: still at review). `pool`: at the level that pools, at either moment. The reading, and the reading with their rating's top known.
 */
interface After {
  light: boolean;
  opens: boolean;
  stays: boolean;
  pool: boolean;
  /** `light`, `opens` and `stays` with Squads' hold (fairplay.ts squadsHold). */
  lightHeld: boolean;
  opensHeld: boolean;
  staysHeld: boolean;
  read: number;
  known: number;
}

function read(deepFile: string, files: string[]): void {
  const deepOf = new Map(deepFile === "none" ? [] : deepFile.split(",").flatMap((f) => jsonl<{ k: string; s: [string, number][] }>(f)).map((x) => [x.k, x.s] as const));
  /** The deep check's read of a pick (server fairplay-deep.ts deepResult). */
  const deeper = (g: Game, q: Pick, m: FairMove): FairMove => {
    const s = deepOf.get(key(g, q.ply));
    if (!s) return m;
    const order = [...s].sort((a, b) => b[1] - a[1]);
    const mine = order.findIndex((x) => x[0] === m.move);
    return mine < 0 ? m : { ...m, deep: { best: order[0]![0], rank: mine + 1, loss: Math.round((order[0]![1] - order[mine]![1]) * 1e4) / 100, top: order.slice(0, 3).map((x) => x[0]) } };
  };
  const people = peopleOf(files);
  const counted: number[] = [];
  const follow = (gs: Game[], plan: Plan, seed: number): After[] => {
    const rng = mulberry32(seed);
    let n = 0;
    const picks = gs.flatMap((g) => g.picks.map((q, k) => ({ g, q, m: asMove(q, plan(k, rng, n++, q.ply) ? q.e : q.move, 0) })));
    const [light, full, kept]: [LevelInput[], LevelInput[], SquadsMatchTally[]] = [[], [], []];
    const out: After[] = [];
    for (let i = 0; (i + 1) * MATCH <= picks.length; i++) {
      const now = picks.slice(i * MATCH, (i + 1) * MATCH);
      const ref = (past: LevelInput[]) => referenceStrength(past.slice(-10).map((x) => x.perf), gs[0]!.rating);
      const at = i + 1;
      const s = matchSignals(now.map((x) => x.m), ref(light));
      counted.push(s.counted);
      const squads = squadsTally(now.map((x) => x.m));
      light.push({ ...s, at, squads });
      // (Queued from `deep.queueScore`, or with the player already at watch or review; read whole, as a review's are.)
      const raw = matchSignals(now.map((x) => x.m), ref(full));
      const before = playerLevel([...full, { ...raw, at, squads }], 1000, OFF).level;
      const beforeOn = playerLevel([...full, { ...raw, at, squads }], 1000, ON).level;
      const queued = raw.score >= FAIRPLAY.deep.queueScore || before !== "none";
      full.push({ ...(queued ? matchSignals(now.map((x) => deeper(x.g, x.q, x.m)), ref(full)) : raw), at, squads });
      kept.push({ at, tally: squads });
      const high = (level: string) => level === "review" || level === "ban";
      const after = playerLevel(full, 1000, OFF).level;
      const afterOn = playerLevel(full, 1000, ON).level;
      const sum = (from: number, to: number) => Array.from({ length: 9 }, (_, c) => kept.reduce((t, x) => t + x.tally.slice(from, to).reduce((a, v, j) => (j % 9 === c ? a + v : a), 0), 0));
      const top = Math.max(...gs.map((g) => g.rating)) + 120;
      out.push({ light: high(playerLevel(light, 1000, OFF).level), lightHeld: high(playerLevel(light, 1000, ON).level), opens: high(before) || high(after), opensHeld: high(beforeOn) || high(afterOn), stays: high(after), staysHeld: high(afterOn), pool: before === "ban" || after === "ban", read: squadsReading(kept)?.evidence ?? -Infinity, known: kept.length < 2 ? -Infinity : Math.min(squadsEvidence(sum(0, 18), top), squadsEvidence(sum(9, 18), top)) });
    }
    return out;
  };
  const scored = (gs: Game[]) => gs.flatMap((g) => g.picks.map((q) => ({ g, q }))).filter(({ q }) => skipReason(asMove(q, q.move, 0)) === null);
  /** People whose every counted pick the deep engine read: the only ones the deep columns speak of. */
  const whole = (gs: Game[]) => scored(gs).every(({ g, q }) => deepOf.has(key(g, q.ply)));
  const COLUMNS: [string, (a: After) => boolean][] = [
    ["judge's numbers, today", (a) => a.light],
    ["with the rule", (a) => a.lightHeld],
    ["as the server runs it, today", (a) => a.opens],
    ["with the rule", (a) => a.opensHeld],
    ["after that match's deep check, today", (a) => a.stays],
    ["with the rule", (a) => a.staysHeld],
    ["the pool's level", (a) => a.pool],
    ["the file's reading at 3 or more", (a) => a.read >= 3],
    ["the same, rating known", (a) => a.known >= 3],
  ];
  const checked = deepOf.size ? people.filter(whole) : [];
  console.log(`People ever at review: ${people.length} on the judge's numbers, ${checked.length} whose every counted pick has the deep check.\n\n| | ${COLUMNS.map(([name]) => name).join(" | ")} |\n|${"---|".repeat(COLUMNS.length + 1)}`);
  for (const [i, [name, plan]] of WHO.entries()) {
    const all = people.map((gs) => ({ deep: checked.includes(gs), after: follow(gs, plan, 1000 * i + gs[0]!.p) }));
    console.log(`| ${name} | ${COLUMNS.map(([, f], c) => all.filter((x) => (x.deep || c < 2 || c > 6) && x.after.some(f)).length).join(" | ")} |`);
  }
  console.log(`\n${Math.round(people.reduce((t, gs) => t + Math.floor(gs.flatMap((g) => g.picks).length / MATCH), 0) / Math.max(1, people.length))} matches a person on average, ${(counted.reduce((a, b) => a + b, 0) / counted.length).toFixed(1)} counted picks a match.`);
  if (process.env.OUT) writeFileSync(process.env.OUT, JSON.stringify(people.map((gs) => [gs[0]!.p, follow(gs, () => false, 0).some((a) => a.light)])));
}

const a = process.argv.slice(3);
if (process.argv[2] === "deep") await deep(a[0]!, a[1]!, Number(a[2]), Number(a[3]), a.slice(4));
else read(a[0]!, a.slice(1));
process.exit(0);
