import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DEVICE_ENGINES } from "@chessroyale/core";
import { EngineGone, UciEngine, type MoveScore, type UciTransport } from "../src/index.ts";
import { nodeTransport } from "../src/node.ts";

/**
 * A Stockfish that dies or goes silent in the middle of a search says nothing (Dec 31: a solo boss battle stood on "scoring", or on his
 * thinking, for good). It's started afresh and does the search again, the same numbers; silent again, it refuses.
 */
const START = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";

/** The real Stockfish, its process ended and started like a browser's worker; `die`: it ends as the next search begins. */
function real() {
  const listeners: ((line: string) => void)[] = [];
  let child: UciTransport | null = null;
  let starts = 0;
  const start = () => {
    const c = nodeTransport();
    starts++;
    c.onLine((l) => c === child && listeners.forEach((f) => f(l)));
    return c;
  };
  const end = () => {
    child?.close();
    child = null;
  };
  const state = { die: false, starts: () => starts };
  const transport: UciTransport = {
    send: (c) => {
      child ??= start();
      if (c.startsWith("go ") && state.die) {
        state.die = false;
        // (Under way, some of its lines out: then nothing more. Its transport stays, as a dead worker's does.)
        child.send(c);
        const dead = child;
        setTimeout(() => dead.close(), 30);
      } else child.send(c);
    },
    onLine: (l) => listeners.push(l),
    close: end,
    restart: end,
  };
  return { transport, state };
}

const POSITIONS = [
  START,
  "r1bq1rk1/pppp1ppp/2n2n2/2b1p3/2B1P3/2NP1N2/PPP2PPP/R1BQ1RK1 w - - 4 6",
  "r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1",
  "8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1",
  "r4rk1/1pp1qppp/p1np1n2/2b1p1B1/2B1P1b1/P1NP1N2/1PP1QPPP/R4RK1 w - - 0 10",
  "3r1k2/4npp1/1ppr3p/p6P/P2PPPP1/1NR5/5K2/2R5 w - - 0 1",
  "2q1rr1k/3bbnnp/p2p1pp1/2pPp3/PpP1P1P1/1P2BNNP/2BQ1PRK/7R b - - 0 1",
  "8/8/8/8/5kp1/P7/8/1K1N4 w - - 0 1",
  "6k1/6p1/P6p/r1N5/5p2/7P/1b3PP1/4R1K1 w - - 0 1",
  "rnbq1rk1/pp2ppbp/3p1np1/2pP4/2P1P3/2N2N2/PP3PPP/R1BQKB1R b KQ - 0 7",
  "r1b2rk1/2q1bppp/p2ppn2/1pn3P1/3BPP2/2N2B2/PPPQ3P/2KR3R w - - 0 14",
  // (Chess960, its castling by file.)
  "bqnbrkrn/pppppppp/8/8/8/8/PPPPPPPP/BQNBRKRN w GEge - 0 1",
];

describe("the real Stockfish, dead in the middle of a search", () => {
  // (Only the seconds of silence are faked: the engine answers at its own pace.)
  beforeEach(() => void vi.useFakeTimers({ toFake: ["setInterval", "clearInterval"] }));
  afterEach(() => vi.useRealTimers());

  it("the same numbers from a fresh engine, from one that has searched before and from one started again mid-search, on 12 positions", async () => {
    const opts = { nodes: 60_000, hashMb: 16 };
    const used = new UciEngine(nodeTransport(), opts);
    await used.init();
    const { transport, state } = real();
    const dying = new UciEngine(transport, opts);
    await dying.init();
    for (const [i, fen] of POSITIONS.entries()) {
      const fresh = new UciEngine(nodeTransport(), opts);
      await fresh.init();
      const search = async (e: UciEngine): Promise<MoveScore[][]> => {
        const top = await e.topMoves(fen, 8);
        return [top, await e.scoreMovesAt(fen, top.slice(0, 2).map((m) => m.move), 100_000)];
      };
      const first = await search(fresh);
      fresh.close();
      expect(first[0]!.length, fen).toBeGreaterThan(1);
      expect(await search(used), `after ${i} other positions: ${fen}`).toEqual(first);
      const before = state.starts();
      state.die = true;
      const again = search(dying);
      while (state.starts() === before) {
        await new Promise((r) => setTimeout(r, 40));
        if (!state.die) await vi.advanceTimersByTimeAsync(1000);
      }
      expect(await again, `started again: ${fen}`).toEqual(first);
      expect(state.starts(), "one fresh start").toBe(before + 1);
    }
    used.close();
    dying.close();
  }, 120_000);
});

/** A pretend Stockfish: which of its processes answer a search, and a hook on each command. */
function fake(answers: (process: number) => boolean, starts: (process: number) => boolean = () => true) {
  const listeners: ((line: string) => void)[] = [];
  const say = (line: string) => queueMicrotask(() => listeners.forEach((l) => l(line)));
  const sent: string[] = [];
  let process = 1;
  const transport: UciTransport = {
    send: (c) => {
      sent.push(`${process}: ${c}`);
      if (!starts(process)) return;
      if (c === "uci") say("uciok");
      if (c === "isready") say("readyok");
      if (c.startsWith("go ") && answers(process)) say("info depth 9 multipv 1 score cp 20 wdl 400 300 300 pv e2e4 e7e5"), say("bestmove e2e4");
    },
    onLine: (l) => listeners.push(l),
    close: () => undefined,
    restart: () => void process++,
  };
  return { transport, sent, say, started: () => process };
}
/** An engine on `f`, started, and what a search on it came to: how long it took ("waiting": still not settled). */
async function on(f: ReturnType<typeof fake>) {
  const engine = new UciEngine(f.transport, { nodes: 250_000, hashMb: 16 });
  const init = engine.init();
  await vi.advanceTimersByTimeAsync(0);
  await init;
  const took = async (search: Promise<unknown>, ms: number) => {
    const from = Date.now();
    let end = "waiting";
    search.then(
      () => (end = `answered at ${Date.now() - from}`),
      (e) => (end = `${e instanceof EngineGone ? "refused" : String(e)} at ${Date.now() - from}`),
    );
    await vi.advanceTimersByTimeAsync(ms);
    return end;
  };
  return { engine, took };
}

describe("how long silence is waited for", () => {
  const { silentMs, silentAgainMs } = DEVICE_ENGINES;
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("twice what a slow device takes over the search's own budget, 10 s at least; less for a move with a time limit", async () => {
    const cases: [number, (e: UciEngine) => Promise<unknown>][] = [
      [silentMs, (e) => e.topMoves(START, 8)],
      [28_000, (e) => e.scoreMovesAt(START, ["e2e4", "d2d4"], 700_000)],
      [40_000, (e) => e.topMovesAt(START, 1, 1_000_000)],
      [silentMs, (e) => e.playAtElo(START, 1800, 250_000, 900)],
      [silentMs + 1000, (e) => e.playAtElo(START, 1800, 1_000_000, 1000)],
    ];
    for (const [ms, search] of cases) {
      const { engine, took } = await on(fake((p) => p > 1));
      expect(await took(search(engine), 60_000)).toBe(`answered at ${ms}`);
    }
  });

  it("silent again: refused after the second try, as is all that waits behind it and all asked later, at once", async () => {
    const f = fake(() => false);
    const { engine, took } = await on(f);
    const first = took(engine.topMoves(START, 8), 60_000);
    const behind = took(engine.scoreMoves(START, ["e2e4"]), 0);
    await behind;
    expect(await first).toBe(`refused at ${silentMs + silentAgainMs}`);
    expect(engine.gone).toBe(true);
    const sent = f.sent.length;
    expect(await took(engine.scoreMoves(START, ["e2e4"]), 0)).toBe("refused at 0");
    expect(f.sent.length, "nothing more is sent").toBe(sent);
  });

  it("doesn't start again: refused silentAgainMs later", async () => {
    const { engine, took } = await on(fake(() => false, (p) => p === 1));
    expect(await took(engine.topMoves(START, 8), 60_000)).toBe(`refused at ${silentMs + silentAgainMs}`);
  });

  it("slow isn't silent: any line starts the count again", async () => {
    const f = fake(() => false);
    const { engine, took } = await on(f);
    const search = engine.topMoves(START, 8);
    for (let i = 0; i < 20; i++) {
      expect(await took(search, silentMs - 2000)).toBe("waiting");
      f.say("info depth 3 currmove e2e4");
    }
    f.say("bestmove e2e4");
    expect(await took(search, 1)).toMatch(/^answered/);
    expect(f.started(), "never started again").toBe(1);
  });

  it("an engine closed in the middle of a search isn't silent: nothing starts again", async () => {
    const f = fake(() => false);
    const { engine, took } = await on(f);
    const search = engine.topMoves(START, 8);
    await vi.advanceTimersByTimeAsync(3000);
    engine.close();
    const sent = f.sent.length;
    expect(await took(search, 120_000)).toBe("waiting");
    expect([f.started(), f.sent.length]).toEqual([1, sent]);
  });

  it("paused for Maia, and never started again after: the work that waited is refused, not held for good", async () => {
    const { engine, took } = await on(fake(() => true, (p) => p === 1));
    void engine.pause(Promise.resolve(), () => undefined, 15_000);
    expect(await took(engine.topMoves(START, 8), 60_000)).toBe(`refused at ${15_000 + silentAgainMs}`);
  });
});

describe("around a start afresh", () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("a pause waiting behind the search that gives the engine up starts no worker, and ends at once", async () => {
    const f = fake(() => false);
    const { engine } = await on(f);
    engine.topMoves(START, 1).catch(() => undefined);
    let ended = false;
    void engine.pause(Promise.resolve()).then(() => (ended = true));
    await vi.advanceTimersByTimeAsync(120_000);
    expect(engine.gone).toBe(true);
    expect(ended).toBe(true);
    // (Its first process, the one started afresh, and its end: nothing said to the one after.)
    expect(f.sent.filter((c) => c.startsWith(`${f.started()}: `))).toEqual([]);
  });

  it("a phone locked while it starts again: the time asleep isn't silence, and the engine goes on", async () => {
    let slow = false;
    const f = fake((n) => n > 1);
    const send = f.transport.send;
    // (Its start takes a second and a half.)
    f.transport.send = (c) => void (slow && (c === "uci" || c === "isready") ? setTimeout(() => send(c), 1500) : send(c));
    const { engine, took } = await on(f);
    // (A timer whose time passed while the page slept fires as it wakes; the seconds awake are counted by `until`.)
    const timer = globalThis.setTimeout;
    vi.stubGlobal("setTimeout", (fn: () => void, ms = 0) => timer(fn, ms >= DEVICE_ENGINES.silentAgainMs ? 0 : ms));
    slow = true;
    f.transport.restart = ((end) => () => ((slow = true), end()))(f.transport.restart!);
    expect(await took(engine.topMoves(START, 1), 60_000)).toMatch(/^answered at/);
    expect(engine.gone).toBe(false);
  });
});
