import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_SETTINGS, DEVICE_ENGINES, RAID_SETTINGS, RANKED_1V1, type Settings } from "@chessroyale/core";
import { EngineGone, legalMoves, type UciEngine } from "@chessroyale/chess";
import { BotDuel } from "../src/duel.ts";
import { enginePool, engineSpeed, ownEngine, withSpares } from "../src/engine.ts";
import { onCrash } from "../src/problems.ts";
import { SoloMatch, loadOpenings } from "../src/solo.ts";
import { SquadsClient } from "../src/squads.ts";
import { FloorPlay, loadKept, type KeptGame } from "../src/tower.ts";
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
  /** How long a worker takes to start (ms), and its speed (nodes a second; none given: at once). */
  static boot = 1;
  static nps = Infinity;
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
  say(line: string, ms = 1) {
    setTimeout(() => this.onmessage?.({ data: line }), ms);
  }
  postMessage(c: string) {
    if (this.dead || typeof c !== "string") return;
    if (c === "uci") this.say("uciok", FakeWorker.boot);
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
    const ms = 1 + (Number(/nodes (\d+)/.exec(c)?.[1] ?? 0) / FakeWorker.nps) * 1000;
    moves.forEach((m, i) => this.say(`info depth 9 multipv ${i + 1} score cp 0 wdl ${500 - i} 0 ${500 + i} pv ${m}`, ms));
    this.say(`bestmove ${moves[0] ?? "(none)"}`, ms);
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

const START = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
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
    // (None left: 20 s for the engines after the first, a 250k search's own first wait and sparesMs.)
    FakeWorker.none = true;
    const mine = pick(m);
    await step(silentMs + sparesMs - 2000);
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

  describe("the page to reload up: nothing goes on behind it", () => {
    /** A battle kept in memory, your turn come and 8 s of it gone; `page` waits for the page. */
    async function battle(settings = ALONE) {
      const on = await engines(3);
      const m = new SoloMatch(on, "Ann", settings, false, false);
      const kept = { game: null as KeptGame | null, keeps: 0, ended: 0 };
      m.kept = { keep: (g: KeptGame) => void ((kept.game = structuredClone(g)), kept.keeps++), end: () => void kept.ended++ } as unknown as SoloMatch["kept"];
      m.start();
      await until(() => m.phase.kind === "play", "your turn");
      await step(8000);
      return { on, m, kept };
    }
    const page = () => until(() => crashes.length > 0, "the page to reload", 200_000);
    const stands = (m: SoloMatch, kept: { game: KeptGame | null; keeps: number; ended: number }) => ({ moves: board(m).history.length, phase: m.phase.kind, result: m.runner.boss?.result ?? null, ...structuredClone(kept) });

    it("on your turn: your clock doesn't run out, the battle stays kept, and a resume has the time that was left", async () => {
      const { on, m, kept } = await battle();
      const bank = m.runner.player("you").bankMs;
      pick(m);
      // (Dead from his turn on: the searches for your next one find out.)
      await until(() => m.phase.kind === "boss", "his turn");
      FakeWorker.none = true;
      const turn = until(() => m.phase.kind === "play", "your next turn").then(() => Date.now());
      const began = await turn;
      await page();
      const used = Date.now() - began;
      expect(m.phase.kind).toBe("play");
      const then = stands(m, kept);
      expect(Math.abs(kept.game!.turnMs! - used), "the turn's time as it stood").toBeLessThan(500);
      const deadline = (m.phase as { deadline: number }).deadline - Date.now();
      await step(10 * 60_000);
      // (Reload pressed: the page goes, which keeps a battle still on.)
      (m as unknown as { goneAway(): void }).goneAway();
      expect(stands(m, kept)).toEqual(then);
      expect(kept.ended).toBe(0);
      expect(crashes).toHaveLength(1);
      m.dispose();
      FakeWorker.none = false;
      for (const e of on) giveUp(e);
      const again = new SoloMatch(await engines(3), "Ann", ALONE, false, false);
      void again.resume(kept.game!);
      await until(() => again.phase.kind === "play", "your turn again");
      const left = (again.phase as { deadline: number }).deadline - Date.now();
      expect(Math.abs(left - deadline), `${left} left, ${deadline} then (bank ${bank})`).toBeLessThan(1000);
      again.dispose();
    });

    it("an engine that answers after it: his move isn't played, and nothing more is kept", async () => {
      const { on, m, kept } = await battle();
      giveUp(on[0]!);
      FakeWorker.dies = () => true;
      FakeWorker.boot = 12_000;
      pick(m);
      await page();
      const then = stands(m, kept);
      await step(12 * 60_000);
      expect(stands(m, kept)).toEqual(then);
      expect(kept.ended).toBe(0);
      m.dispose();
    });

    it("a tower floor, on your turn: the floor stays kept on the device, not lost on time, and a rejoin has the time that was left", async () => {
      const on = await engines(3);
      const m = new SoloMatch(on, "Ann", FLOOR, false, false);
      m.tower = new FloorPlay({ v: 1, fight: "a1b2c3d4e5f6a7b8c9", floor: 2, bosses: floor.bossIds, settings: floor, beaten: [["moo"]] }, 0);
      m.tower.begin();
      m.start();
      await until(() => m.phase.kind === "play", "your turn");
      const move = pick(m);
      await until(() => m.phase.kind === "boss", "his turn");
      FakeWorker.none = true;
      await until(() => m.phase.kind === "play", "your next turn");
      await page();
      expect(m.phase.kind).toBe("play");
      const then = loadKept()!;
      const left = (m.phase as { deadline: number }).deadline - Date.now();
      expect(then.game!.turnMs).toBeGreaterThan(10_000);
      await step(10 * 60_000);
      (m as unknown as { goneAway(): void }).goneAway();
      expect(loadKept()).toEqual(then);
      expect(m.runner.boss!.result ?? null).toBeNull();
      expect(crashes).toHaveLength(1);
      m.dispose();
      FakeWorker.none = false;
      for (const e of on) giveUp(e);
      const again = new SoloMatch(await engines(3), "Ann", FLOOR, false, false);
      again.tower = new FloorPlay(then, 0);
      void again.resume(then.game!);
      await until(() => again.phase.kind === "play", "your turn again");
      expect(Math.abs((again.phase as { deadline: number }).deadline - Date.now() - left)).toBeLessThan(1000);
      expect(board(again).history[0]).toBe(move);
      again.dispose();
    });

    for (const first of [0, 1])
      it(`two boards, board ${first + 1} the one that finds out: both stop, kept with your clock as it stood`, async () => {
        const on = await engines(3);
        const made: SoloMatch[] = [];
        const results: unknown[] = [];
        const make = () =>
          new TwoBoardMatch({ opponents: [{ bossId: "gingerbread", maia: 900 }, { bossId: "grex", maia: 900 }], keep: "t", onResult: (r) => void results.push(r) }, (o) => {
            const m = new SoloMatch(on, "Ann", { ...ALONE, bossId: o.bossId }, false, false);
            made.push(m);
            return soloBoard(m);
          });
        const pair = make();
        pair.start();
        await until(() => made.every((m) => m.phase.kind === "play"), "your turn on both");
        await step(5000);
        FakeWorker.none = true;
        pick(made[first]!);
        await page();
        const raw = localStorage.getItem("brc.pairKept")!;
        const bank = pair.bankLeft();
        const then = made.map((m) => [board(m).history.length, m.phase.kind]);
        expect(Math.abs((JSON.parse(raw) as { bank: number }).bank - bank)).toBeLessThan(200);
        expect(bank).toBeLessThan(pair.bankSeconds * 1000);
        await step(30 * 60_000);
        for (const m of made) (m as unknown as { goneAway(): void }).goneAway();
        expect(made.map((m) => [board(m).history.length, m.phase.kind])).toEqual(then);
        expect(pair.bankLeft()).toBe(bank);
        expect(localStorage.getItem("brc.pairKept")).toBe(raw);
        expect(results).toEqual([]);
        expect(crashes).toHaveLength(1);
        pair.dispose();
      });
  });

  it("solo: a spare dead once in a handed 700k re-check starts afresh and answers, with no page to reload", async () => {
    const on = await engines(3);
    FakeWorker.nps = 90_000;
    const none = vi.fn();
    const [first] = withSpares(on, none);
    giveUp(on[0]!);
    FakeWorker.dies = () => true;
    let answered = 0;
    const from = Date.now();
    void first!.scoreMovesAt(START, ["e2e4", "d2d4"], 700_000).then(() => (answered = Date.now() - from));
    await step(60_000);
    expect(none).not.toHaveBeenCalled();
    expect(answered).toBeGreaterThan(28_000);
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

  /** A Squads page's bot work: jobs given, the ids answered. */
  function squads() {
    const c = new (SquadsClient as unknown as new (...args: unknown[]) => Record<string, unknown>)("TEST", "Ann");
    const sent: string[] = [];
    c.send = (msg: { t: string; id: string }) => void (msg.t === "botTop" && sent.push(msg.id));
    let n = 0;
    const give = (jobs: number) => {
      for (let i = 0; i < jobs; i++) (c.work as unknown[]).push({ id: `j${n++}`, fen: START, n: 3, nodes: 100_000 });
      void (c.runWork as () => Promise<void>)();
    };
    return { sent, give, busy: c.busy as Set<object>, waiting: c.work as unknown[] };
  }
  /** Its searches from now: refused after `ms`, given up (uci.ts). */
  const dying = (e: UciEngine, ms: number) =>
    vi.spyOn(e, "topMovesAt").mockImplementation(async () => {
      if (!e.gone) await new Promise((r) => setTimeout(r, ms));
      giveUp(e);
      throw new EngineGone();
    });

  it("Squads' bot work: one of two engines dies in the middle of the queue: only its own job is lost, and later work still runs", async () => {
    const { sent, give, busy, waiting } = squads();
    const [one, two] = await engines(3);
    const asked = dying(one!, 250);
    // (100 ms a search: seven of the nine jobs still wait as the first engine is given up.)
    FakeWorker.nps = 1_000_000;
    give(9);
    await step(300);
    expect(sent.length).toBeLessThan(4);
    expect([...busy], "the dead one isn't kept").toEqual([two]);
    await step(2000);
    expect(sent).toEqual(["j1", "j2", "j3", "j4", "j5", "j6", "j7", "j8"]);
    expect(busy.size).toBe(0);
    give(4);
    await step(2000);
    expect(sent.slice(8)).toEqual(["j9", "j10", "j11", "j12"]);
    expect(asked).toHaveBeenCalledTimes(1);
    expect(waiting).toEqual([]);
  });

  it("Squads' bot work: the only engine dies in the middle of the queue: a fresh one does the rest", async () => {
    const { sent, give, busy } = squads();
    const [one] = await engines(2);
    dying(one!, 250);
    give(4);
    await step(3000);
    for (const e of await enginePool()) left.add(e);
    expect(sent).toEqual(["j1", "j2", "j3"]);
    expect(busy.size).toBe(0);
  });
});
