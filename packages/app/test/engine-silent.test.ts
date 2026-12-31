import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_SETTINGS, DEVICE_ENGINES, RAID_SETTINGS, RANKED_1V1, type Settings } from "@chessroyale/core";
import { EngineGone, legalMoves, type UciEngine } from "@chessroyale/chess";
import { BotDuel } from "../src/duel.ts";
import { enginePool, engineSpeed, ownEngine, withSpares } from "../src/engine.ts";
import { onCrash } from "../src/problems.ts";
import { SoloMatch, loadOpenings } from "../src/solo.ts";
import { SquadsClient } from "../src/squads.ts";
import { FloorPlay, type KeptGame } from "../src/tower.ts";
import { TwoBoardMatch, soloBoard } from "../src/two-boards.ts";

/**
 * A Stockfish worker that dies in the middle of a search (a phone short of memory) says nothing. Dec 31, forced on the real build: a solo
 * battle, a tower floor and a two-board floor stood on "scoring" or "… is thinking…" for good. It's started afresh (chess uci.ts, `work`);
 * here, every mode that plays on this device's engines goes on.
 */
const { silentMs, silentAgainMs, sparesMs } = DEVICE_ENGINES;

/** Stockfish's worker: each search answers at once with the moves asked for, or the first legal ones, best first; a dead one says nothing. */
class FakeWorker {
  static made: FakeWorker[] = [];
  /** Whether a search asked for now ends its worker: the first it's true for, or (`none`) every one. */
  static dies: (() => boolean) | null = null;
  static none = false;
  onmessage: ((e: { data: string }) => void) | null = null;
  onerror = null;
  dead = false;
  searches = 0;
  private fen = "";
  private lines = 1;
  constructor(url: string) {
    // (Maia's never answers: his loading step ends at its limit, then the bosses play Stockfish.)
    if (!String(url).includes("stockfish")) this.dead = true;
    else FakeWorker.made.push(this);
  }
  say(line: string) {
    setTimeout(() => this.onmessage?.({ data: line }), 1);
  }
  postMessage(c: string) {
    if (this.dead || typeof c !== "string") return;
    if (c === "uci") this.say("uciok");
    if (c === "isready") this.say("readyok");
    if (c.startsWith("position fen ")) this.fen = c.slice(13);
    if (c.startsWith("setoption name MultiPV")) this.lines = Number(c.split(" ").at(-1));
    if (!c.startsWith("go ")) return;
    if (FakeWorker.none || FakeWorker.dies?.()) {
      FakeWorker.dies = null;
      this.dead = true;
      return;
    }
    this.searches++;
    const moves = (c.split("searchmoves ")[1]?.split(" ") ?? legalMoves(this.fen)).slice(0, this.lines);
    moves.forEach((m, i) => this.say(`info depth 9 multipv ${i + 1} score cp 0 wdl ${500 - i} 0 ${500 + i} pv ${m}`));
    this.say(`bestmove ${moves[0] ?? "(none)"}`);
  }
  terminate() {
    this.dead = true;
  }
}

const crashes: unknown[] = [];
onCrash((e) => crashes.push(e));
/** As uci.ts leaves an engine it has given up. */
const giveUp = (e: UciEngine) => void ((e as unknown as { gone: boolean }).gone = true);
/** The engines the last tests left: given up, so each test starts with fresh ones, as a page just loaded does. */
const left = new Set<UciEngine>();
const step = (ms = 100) => vi.advanceTimersByTimeAsync(ms);
async function until(ok: () => boolean, what: string, ms = 90_000) {
  const from = Date.now();
  while (!ok() && Date.now() - from < ms) await step();
  expect(ok(), what).toBe(true);
  return Date.now() - from;
}
/** This device's engines, on one with `cores` (one engine fewer, one at least). */
async function engines(cores: number) {
  vi.stubGlobal("navigator", { hardwareConcurrency: cores });
  const p = enginePool();
  await step(50);
  const got = await p;
  for (const e of got) left.add(e);
  return got;
}
async function ownOne() {
  const p = ownEngine();
  await step(50);
  const e = await p;
  left.add(e);
  return e;
}

const raid = { ...DEFAULT_SETTINGS, ...RAID_SETTINGS, bossDifficulty: 0, bossAloneMaia: 0, bossHidden: false, bossUnfinished: false } as Settings;
const ALONE = { ...raid, bossId: "grex", bossFixedElo: 1600, bossAloneClock: true } as Settings;
const floor = { towerFloor: 2, bossId: "gingerbread", bossIds: ["gingerbread", "clown"], bossAvoid: "" } satisfies Partial<Settings>;
const FLOOR = { ...raid, ...floor } as Settings;

const board = (m: SoloMatch) => m.runner.boards.get(m.runner.state.boards[0]!)!;
const pick = (m: SoloMatch) => {
  const move = (m.runner.crowdAllowed() ?? legalMoves(board(m).fen))[0]!;
  m.submit(move);
  return move;
};

beforeAll(() => loadOpenings());
beforeEach(() => {
  vi.useFakeTimers();
  for (const e of left) giveUp(e);
  crashes.length = 0;
  FakeWorker.made = [];
  FakeWorker.dies = null;
  FakeWorker.none = false;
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

describe("a worker dies in the middle of a search", () => {
  /** Each of solo's battles on this device's engines: its boards, the first of them played. */
  const MODES: [string, (on: UciEngine[]) => SoloMatch[]][] = [
    ["a boss alone", (on) => [new SoloMatch(on, "Ann", ALONE, false, false)]],
    [
      "a tower floor",
      (on) => {
        const m = new SoloMatch(on, "Ann", FLOOR, false, false);
        m.tower = new FloorPlay({ v: 1, fight: "a1b2c3d4e5f6a7b8c9", floor: 2, bosses: floor.bossIds, settings: floor, beaten: [["moo"]] }, 0);
        m.tower.begin();
        return [m];
      },
    ],
    [
      "a two-board floor",
      (on) => {
        const made: SoloMatch[] = [];
        const pair = new TwoBoardMatch({ opponents: [{ bossId: "gingerbread", maia: 900 }, { bossId: "grex", maia: 900 }] }, (o) => {
          const m = new SoloMatch(on, "Ann", { ...ALONE, bossId: o.bossId }, false, false);
          made.push(m);
          return soloBoard(m);
        });
        pair.start();
        return made;
      },
    ],
  ];
  for (const [mode, make] of MODES)
    for (const when of ["scoring", "boss"] as const)
      it(`${mode}, while ${when === "scoring" ? "your move is scored" : "he thinks"}: the battle goes on after ${silentMs / 1000} s, his reply an engine's`, async () => {
        const boards = make(await engines(2));
        const m = boards[0]!;
        if (boards.length === 1) m.start();
        await until(() => boards.every((b) => b.phase.kind === "play"), "your turn");
        // (The loading step starts the engine afresh once, for Maia: counted from here.)
        const workers = FakeWorker.made.length;
        FakeWorker.dies = () => m.phase.kind === when;
        // (At once: a second later its score is already in, searched while you think.)
        const move = pick(m);
        const took = await until(() => m.phase.kind === "play" && board(m).history.length === 2, "your next turn");
        expect(FakeWorker.dies, "the worker did die").toBeNull();
        expect(took).toBeGreaterThanOrEqual(silentMs - 1000);
        expect(took).toBeLessThan(silentMs + 12_000);
        expect(board(m).history[0]).toBe(move);
        expect(FakeWorker.made, "one fresh worker").toHaveLength(workers + 1);
        expect(FakeWorker.made.at(-1)!.searches).toBeGreaterThan(0);
        expect(crashes).toEqual([]);
        for (const b of boards) b.dispose();
      });

  it("the 1 v 1's bot: its stand-in for a turn, then its engine's moves again", async () => {
    await ownOne();
    const g = new BotDuel(1400, { name: "Tempo Tess (bot)", rating: 1400, look: null });
    g.pick("rapid");
    const bots = () => g.snapshot().moves.filter((_, i) => (i % 2 ? "b" : "w") !== g.snapshot().you).length;
    const mine = () => {
      const s = g.snapshot();
      return s.phase === "play" && (s.moves.length % 2 ? "b" : "w") === s.you;
    };
    const play = async () => {
      await until(mine, "your move");
      g.move(legalMoves(g.snapshot().fen)[0]!);
    };
    await play();
    await until(() => bots() >= 1 && mine(), "its first move");
    const workers = FakeWorker.made.length;
    FakeWorker.dies = () => true;
    const before = bots();
    await play();
    const took = await until(() => bots() > before, "its move with a dead engine");
    expect(took, "its own limit stands: the restart isn't waited for").toBeLessThanOrEqual(RANKED_1V1.bot.thinkMs[1] + RANKED_1V1.bot.stallMs + 500);
    await step(silentMs + 1000);
    expect(FakeWorker.made).toHaveLength(workers + 1);
    const [asked, moved] = [FakeWorker.made.at(-1)!.searches, bots()];
    await play();
    await until(() => bots() > moved, "its next move");
    expect(FakeWorker.made.at(-1)!.searches, "the fresh engine was asked for it").toBeGreaterThan(asked);
    g.dispose();
  });

  it("a worker already ended is never heard: its late lines aren't its successor's", async () => {
    const [engine] = await engines(2);
    const heard = FakeWorker.made[0]!.onmessage!;
    FakeWorker.dies = () => true;
    let top: { move: string }[] | null = null;
    void engine!.topMoves("rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1", 1).then((t) => (top = t));
    await until(() => FakeWorker.made.length === 2, "started afresh", silentMs + 1000);
    heard({ data: "info depth 40 multipv 1 score cp 900 wdl 1000 0 0 pv h2h4" });
    heard({ data: "bestmove h2h4" });
    await until(() => !!top, "its answer", 1000);
    expect(top![0]!.move).toBe(legalMoves("rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1")[0]);
  });
});

describe("an engine silent once started afresh too", () => {
  const GONE = silentMs + silentAgainMs;

  it("solo: the next engine does its work; with none left, the page to reload, once, the battle kept with your move in and played on from there", async () => {
    const on = await engines(3);
    expect(on).toHaveLength(2);
    const m = new SoloMatch(on, "Ann", ALONE, false, false);
    let kept: KeptGame | null = null;
    m.kept = { keep: (g: KeptGame) => void (kept = structuredClone(g)), end: () => undefined } as unknown as SoloMatch["kept"];
    m.start();
    await until(() => m.phase.kind === "play", "your turn");
    await step(1000);
    giveUp(on[0]!);
    pick(m);
    await until(() => m.phase.kind === "play" && board(m).history.length === 2, "your next turn, on the second engine", 15_000);
    expect(crashes).toEqual([]);
    // (None left: 20 s for the engines after the first.)
    FakeWorker.none = true;
    const mine = pick(m);
    await step(sparesMs - 2000);
    expect(crashes).toEqual([]);
    await step(4000);
    expect(crashes).toHaveLength(1);
    expect(["scoring", "boss"]).toContain(m.phase.kind);
    m.dispose();
    // The page loaded again, its engines fresh: the battle goes on with your move, then his.
    FakeWorker.none = false;
    for (const e of on) giveUp(e);
    const again = new SoloMatch(await engines(3), "Ann", ALONE, false, false);
    void again.resume(kept!);
    await until(() => again.phase.kind === "play" && board(again).history.length === 4, "your turn after his reply");
    expect(board(again).history[2]).toBe(mine);
    again.dispose();
  });

  // (One engine: its own two waits. More: 20 s for the rest together, not two waits each: the review's findings, 80 s with two and 160 with four.)
  for (const [n, most] of [[1, 42], [2, 62], [4, 62]] as const)
    it(`solo, ${n === 1 ? "its one engine" : `all ${n} of its engines`} dead: the page to reload within ${most} s`, async () => {
      const m = new SoloMatch(await engines(n + 1), "Ann", ALONE, false, false);
      m.start();
      await until(() => m.phase.kind === "play", "your turn");
      await step(1500);
      FakeWorker.none = true;
      pick(m);
      const took = await until(() => crashes.length > 0, "the page to reload");
      m.dispose();
      expect(took).toBeLessThanOrEqual(most * 1000);
      await step(120_000);
      expect(crashes, "shown once").toHaveLength(1);
    });

  it("solo: a spare on a very slow phone isn't given up: a search counts as life, and a long one has its own first wait", async () => {
    const none = vi.fn();
    const answer = (ms: number) => new Promise((ok) => setTimeout(() => ok([]), ms));
    // (The spare does one search at a time, as an engine does.)
    let last: Promise<unknown> = Promise.resolve();
    const spare = { topMoves: () => (last = last.then(() => answer(15_000))), scoreMovesAt: () => (last = last.then(() => answer(27_000))) };
    const refuse = () => Promise.reject(new EngineGone());
    const [first] = withSpares([{ topMoves: refuse, scoreMovesAt: refuse } as unknown as typeof spare, spare], none);
    const done: number[] = [];
    for (let i = 0; i < 3; i++) void first!.topMoves().then(() => done.push(Date.now()));
    await step(46_000);
    expect(done).toHaveLength(3);
    void (first!.scoreMovesAt as (...a: unknown[]) => Promise<unknown>)("", [], 700_000).then(() => done.push(Date.now()));
    await step(28_000);
    expect(done).toHaveLength(4);
    await step(60_000);
    expect(none).not.toHaveBeenCalled();
  });

  it("the speed check: asked of the next engine when one refuses it, and afresh after none could", async () => {
    await engines(3);
    FakeWorker.none = true;
    const refused = engineSpeed().then(() => "answered", () => "refused");
    await step(2 * GONE + 5000);
    expect(await refused).toBe("refused");
    FakeWorker.none = false;
    const [one] = await engines(3);
    giveUp(one!);
    const again = engineSpeed().then(() => "answered", () => "refused");
    await step(1000);
    expect(await again).toBe("answered");
    // (Kept from there on: one check a page.)
    const searches = FakeWorker.made.map((w) => w.searches);
    await engineSpeed();
    expect(FakeWorker.made.map((w) => w.searches)).toEqual(searches);
  });

  it("the pool and the engine of its own leave it out: the engines still here, or fresh ones", async () => {
    const [one, two] = await engines(3);
    giveUp(one!);
    expect(await enginePool()).toEqual([two]);
    giveUp(two!);
    const fresh = await engines(3);
    expect(fresh).toHaveLength(2);
    expect(fresh.some((e) => e === one || e === two)).toBe(false);
    const mine = await ownOne();
    giveUp(mine);
    expect(await ownOne()).not.toBe(mine);
  });

  it("Squads' bot work: the engines still here do the rest, and the device takes more work after", async () => {
    const c = new (SquadsClient as unknown as new (...args: unknown[]) => Record<string, unknown>)("TEST", "Ann");
    const sent: { t: string; id?: string }[] = [];
    c.send = (msg: { t: string }) => void sent.push(msg);
    const START = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
    const jobs = (from: number, n: number) => Array.from({ length: n }, (_, i) => ({ id: `j${from + i}`, fen: START, n: 3, nodes: 100_000 }));
    const work = c.work as unknown[];
    const run = () => void (c.runWork as () => Promise<void>)();
    const [one] = await engines(3);
    // (The first engine's searches never come back, afresh or not.)
    vi.spyOn(one!, "topMovesAt").mockImplementation(async () => {
      await new Promise((r) => setTimeout(r, GONE));
      giveUp(one!);
      throw new Error("gone");
    });
    work.push(...jobs(0, 6));
    run();
    await step(1000);
    expect(sent.filter((x) => x.t === "botTop")).toHaveLength(5);
    await step(GONE);
    expect(c.working).toBe(false);
    work.push(...jobs(6, 4));
    run();
    await step(1000);
    expect(sent.filter((x) => x.t === "botTop")).toHaveLength(9);
  });
});
