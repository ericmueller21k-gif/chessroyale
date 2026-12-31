import { afterEach, beforeAll, beforeEach, expect, it, vi } from "vitest";
import { DEFAULT_SETTINGS, RAID_SETTINGS, type Settings } from "@chessroyale/core";
import { UciEngine, legalMoves, type UciTransport } from "@chessroyale/chess";
import { floorEngine } from "../src/colosseum/floor-engine.ts";
import { FLOOR, FloorMatch } from "../src/colosseum/match.ts";
import { enginePool, engineSpeed, withSpares } from "../src/engine.ts";
import { onCrash } from "../src/problems.ts";
import { SoloMatch, loadOpenings } from "../src/solo.ts";

/** The review's probes: findings 1 to 4 fail at 94a54f57d, 5 to 7 at 083ab2e1a; each passes once its finding is fixed. */
const START = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";

/** Stockfish's worker, answering at once; `none`: every search ends its worker; `silent`: those workers' (by the order made) do. */
class FakeWorker {
  static made: FakeWorker[] = [];
  static none = false;
  static silent = new Set<number>();
  /** The next search ends its worker, once. */
  static once = false;
  /** How long a worker takes to start (ms), and its speed (nodes a second; none: at once). */
  static boot = 1;
  static nps = Infinity;
  onmessage: ((e: { data: string }) => void) | null = null;
  onerror = null;
  dead = false;
  private n = -1;
  private fen = START;
  private lines = 1;
  constructor(url: string) {
    if (!String(url).includes("stockfish")) this.dead = true;
    else this.n = FakeWorker.made.push(this) - 1;
  }
  private say(line: string, ms = 1) {
    setTimeout(() => !this.dead && this.onmessage?.({ data: line }), ms);
  }
  postMessage(c: string) {
    if (this.dead || typeof c !== "string") return;
    if (c === "uci") this.say("uciok", FakeWorker.boot);
    if (c === "isready") this.say("readyok");
    if (c.startsWith("position fen ")) this.fen = c.slice(13);
    if (c.startsWith("setoption name MultiPV")) this.lines = Number(c.split(" ").at(-1));
    if (!c.startsWith("go ")) return;
    if (FakeWorker.none || FakeWorker.once || FakeWorker.silent.has(this.n)) {
      FakeWorker.once = false;
      return void (this.dead = true);
    }
    const ms = 1 + (Number(/nodes (\d+)/.exec(c)![1]) / FakeWorker.nps) * 1000;
    const moves = (c.split("searchmoves ")[1]?.split(" ") ?? legalMoves(this.fen)).slice(0, this.lines);
    moves.forEach((m, i) => this.say(`info depth 9 multipv ${i + 1} score cp 0 wdl ${500 - i} 0 ${500 + i} pv ${m}`, ms));
    this.say(`bestmove ${moves[0] ?? "(none)"}`, ms);
  }
  terminate() {
    this.dead = true;
  }
}

const crashes: number[] = [];
onCrash(() => crashes.push(Date.now()));
const step = (ms = 100) => vi.advanceTimersByTimeAsync(ms);
const left: UciEngine[] = [];
async function engines(cores: number) {
  vi.stubGlobal("navigator", { hardwareConcurrency: cores });
  const p = enginePool();
  await step(50);
  const on = await p;
  left.push(...on);
  return on;
}
beforeAll(() => loadOpenings());
beforeEach(() => {
  vi.useFakeTimers();
  // (Each test starts with a fresh pool.)
  for (const e of left) (e as unknown as { gone: boolean }).gone = true;
  crashes.length = 0;
  FakeWorker.made = [];
  FakeWorker.none = false;
  FakeWorker.silent.clear();
  FakeWorker.once = false;
  FakeWorker.boot = 1;
  FakeWorker.nps = Infinity;
  vi.stubGlobal("Worker", FakeWorker);
  vi.stubGlobal("fetch", () => Promise.reject(new Error("offline")));
  vi.stubGlobal("location", { search: "", origin: "http://x", protocol: "http:", host: "x" });
  const store = new Map<string, string>();
  vi.stubGlobal("localStorage", { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k) });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it("1. the Colosseum's floor plays real games again after its engine was given up", async () => {
  const p = floorEngine();
  await step(50);
  const e = (await p)!;
  const ended: number[] = [];
  let game = -1;
  const m = new FloorMatch(
    { move: (f, r, ms) => e.move(f, r, ms), evaluate: (f) => e.evaluate(f), now: () => Date.now(), random: () => 0.5, wait: (ms) => new Promise((ok) => setTimeout(() => ok(true), ms)), think: () => 500, nextMs: () => FLOOR.nextMs },
    (s) => {
      if (s.status !== "over" || s.game === game) return;
      game = s.game;
      ended.push(s.moves.length);
    },
  );
  void m.run();
  await step(10_000);
  FakeWorker.none = true;
  await step(60_000);
  FakeWorker.none = false;
  await step(10_000);
  ended.length = 0;
  await step(60_000);
  m.stop();
  e.close();
  expect(ended.filter((n) => n === 0), "games ended with no move played").toEqual([]);
});

it("2. a refused speed check is asked again of the engines still here", async () => {
  await engines(3);
  FakeWorker.silent = new Set([0, 2]);
  const ask = () => engineSpeed().then(() => "answered", () => "refused");
  const first = ask();
  await step(60_000);
  await first;
  expect(await enginePool()).toHaveLength(1);
  const second = ask();
  await step(60_000);
  expect(await second).toBe("answered");
});

// (The director's call: once one engine is given up, the spares together have 20 s more.)
const ALONE = { ...DEFAULT_SETTINGS, ...RAID_SETTINGS, bossDifficulty: 0, bossAloneMaia: 0, bossHidden: false, bossUnfinished: false, bossId: "grex", bossFixedElo: 1600, bossAloneClock: true } as Settings;
for (const [n, most] of [[1, 42], [2, 62], [4, 62]] as const)
  it(`3. solo, all ${n} of its engines dead: the page to reload within ${most} s`, async () => {
    const m = new SoloMatch(await engines(n + 1), "Ann", ALONE, false, false);
    m.start();
    for (let i = 0; i < 900 && m.phase.kind !== "play"; i++) await step();
    await step(1500);
    FakeWorker.none = true;
    const at = Date.now();
    m.submit(legalMoves(m.runner.boards.get(m.runner.state.boards[0]!)!.fen)[0]!);
    for (let i = 0; i < 2000 && !crashes.length; i++) await step();
    m.dispose();
    expect(crashes, "shown once").toHaveLength(1);
    expect((crashes[0]! - at) / 1000).toBeLessThanOrEqual(most);
  });

it("4. a pause queued behind the search that gives the engine up starts no worker", async () => {
  const listeners: ((l: string) => void)[] = [];
  const say = (l: string) => queueMicrotask(() => listeners.forEach((f) => f(l)));
  let up = false;
  const end = () => void (up = false);
  const transport: UciTransport = {
    onLine: (l) => listeners.push(l),
    close: end,
    restart: end,
    send: (c) => {
      up = true;
      if (c === "uci") say("uciok");
      if (c === "isready") say("readyok");
    },
  };
  const engine = new UciEngine(transport, { nodes: 250_000, hashMb: 16 });
  const init = engine.init();
  await step(0);
  await init;
  void engine.topMoves(START, 1).catch(() => undefined);
  await step(1000);
  void engine.pause(Promise.resolve());
  await step(120_000);
  expect(engine.gone).toBe(true);
  expect(up, "a worker nobody uses").toBe(false);
});

const board = (m: SoloMatch) => m.runner.boards.get(m.runner.state.boards[0]!)!;
/** A battle on two engines, your turn come, its keeps and its kept game's end counted. */
async function battle() {
  const on = await engines(3);
  const m = new SoloMatch(on, "Ann", ALONE, false, false);
  const kept = { ended: 0 };
  m.kept = { keep: () => undefined, end: () => void kept.ended++ } as unknown as SoloMatch["kept"];
  m.start();
  for (let i = 0; i < 900 && m.phase.kind !== "play"; i++) await step();
  await step(8000);
  const pick = () => m.submit(legalMoves(board(m).fen)[0]!);
  const page = async () => {
    for (let i = 0; i < 2000 && !crashes.length; i++) await step();
    expect(crashes, "the page to reload").toHaveLength(1);
  };
  return { on, m, kept, pick, page };
}
/** Twelve minutes with the page to reload up: nothing of the battle goes on, and it's still kept. */
async function nothingGoesOn(m: SoloMatch, kept: { ended: number }) {
  const moves = board(m).history.length;
  await step(12 * 60_000);
  expect({ moves: board(m).history.length, result: m.runner.boss?.result ?? null, keptEnded: kept.ended }).toEqual({ moves, result: null, keptEnded: 0 });
}

it("5. the page to reload comes up on your turn: your clock doesn't run out behind it, and the battle stays kept", async () => {
  const { m, kept, pick, page } = await battle();
  pick();
  for (let i = 0; i < 900 && !(m.phase.kind === "play" && board(m).history.length === 2); i++) {
    // (Dead from his turn on: the searches for your next one are the first to find out.)
    if (m.phase.kind === "boss") FakeWorker.none = true;
    await step();
  }
  FakeWorker.none = true;
  await page();
  expect(m.phase.kind).toBe("play");
  await nothingGoesOn(m, kept);
  m.dispose();
});

it("6. an engine that answers after the page to reload is up: the battle doesn't go on behind it", async () => {
  const { on, m, kept, pick, page } = await battle();
  (on[0] as unknown as { gone: boolean }).gone = true;
  FakeWorker.once = true;
  FakeWorker.boot = 12_000;
  pick();
  await page();
  await nothingGoesOn(m, kept);
  m.dispose();
});

it("7. (small) a spare dead once in a handed 700k re-check starts afresh and answers, with no page to reload", async () => {
  const on = await engines(3);
  FakeWorker.nps = 90_000;
  const none = vi.fn();
  const [first] = withSpares(on, none);
  (on[0] as unknown as { gone: boolean }).gone = true;
  FakeWorker.once = true;
  let answered = false;
  void first!.scoreMovesAt(START, ["e2e4", "d2d4"], 700_000).then(() => (answered = true));
  await step(60_000);
  expect({ answered, pages: none.mock.calls.length }).toEqual({ answered: true, pages: 0 });
});
