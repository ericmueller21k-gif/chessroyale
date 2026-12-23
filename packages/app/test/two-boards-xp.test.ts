import { beforeEach, describe, expect, it, vi } from "vitest";
import { SOLO_ABANDON, XP } from "@chessroyale/core";

/**
 * A two-board match on the server (Eric, Dec 22: "same xp"; src/two-boards-xp.ts): one solo boss battle, sent as a minion's fight is. Its
 * record is one board's, the one you made the most moves on, never both added up; one start, one result, whatever ends it.
 */
const calls: string[] = [];
const posts: Record<string, unknown>[] = [];
let games = 0;
vi.mock("../src/account.ts", () => ({
  account: () => ({ profile: { user: { id: "u" } } }),
  startSoloGame: async (b: { mode: string }) => (calls.push(`start ${b.mode}`), `game${++games}`),
  markSoloGameReal: async (game: string) => (calls.push(`real ${game}`), true),
  keepSoloLive: () => undefined,
  endSoloLive: () => undefined,
  keepSoloResult: (game: string) => void calls.push(`keep ${game}`),
  recordSoloResult: async (r: Record<string, unknown>) => (posts.push(r), { gained: 100 }),
  onlineGameXp: async () => null,
  refreshProfile: async () => undefined,
}));
vi.mock("../src/boss-tokens.ts", () => ({ accountReady: async () => true }));
vi.mock("../src/test-switches.ts", () => ({ testParams: () => new URLSearchParams() }));
let hidden: () => void = () => undefined;
vi.stubGlobal("addEventListener", (type: string, f: () => void) => void (type === "pagehide" && (hidden = f)));
const store = new Map<string, string>();
vi.stubGlobal("localStorage", { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k) });
vi.mock("../src/tower.ts", () => ({ readKeptGame: (g: unknown) => g ?? null }));

const { TwoBoardMatch } = await import("../src/two-boards.ts");
const { notePair } = await import("../src/two-boards-xp.ts");
const { keptPairGame } = await import("../src/two-boards-kept.ts");
const { gameXp } = await import("../src/xp.ts");

/** A board driven by hand: your moves on it and how it ended. */
function board(id: string) {
  const listeners = new Set<() => void>();
  let keep: (g: unknown) => void = () => undefined;
  const view = { id, moves: [] as { move: string }[], runner: {}, endOnHide: () => void (b.onHide && b.end(b.onHide)) };
  const b = {
    view,
    phase: { kind: "play", board: { id: 1, ply: 0 }, startsAt: 0 } as { kind: string },
    decided: null as { bossResult: string } | null,
    onHide: null as string | null,
    kingCalled: false,
    subscribe: (f: () => void) => (listeners.add(f), () => void listeners.delete(f)),
    start: () => undefined,
    /** As SoloMatch.resume: its moves as kept, the move kept while it was scored played again. */
    resume: async (g: { moves: { move: string }[]; pending?: { move: string } }) => {
      view.moves = [...g.moves];
      if (g.pending) b.mate(g.pending.move);
    },
    /** Your mating move as SoloMatch plays it: kept while it's scored, then added to the same list. (Not kept as won, as a match kept before Dec 23 is: solo-resume.test.ts has it kept.) */
    mate(move: string) {
      keep({ settings: {}, game: { moves: view.moves, pending: { move } } });
      view.moves.push({ move });
      b.end("crowd");
    },
    callKing: () => undefined,
    kingCan: () => true,
    dispose: () => undefined,
    kingCharges: () => null,
    setKingCharges: () => undefined,
    keepTo: (f: (g: unknown) => void) => void (keep = f),
    play(n: number) {
      for (let i = 0; i < n; i++) {
        view.moves = [...view.moves, { move: "e2e4" }];
        keep({ settings: {}, game: { moves: view.moves } });
        listeners.forEach((l) => l());
      }
    },
    keepNow: () => keep({ settings: {}, game: { moves: view.moves } }),
    /** Decided; `shown`: its last moment has played too. */
    end(result: string, shown = true) {
      b.decided = { bossResult: result };
      if (shown) b.phase = { kind: "results" };
      listeners.forEach((l) => l());
    },
  };
  return b;
}
type Board = ReturnType<typeof board>;
const settle = () => new Promise((r) => setTimeout(r, 0));

async function pair(opts: { test?: boolean; keep?: string; view?: object } = {}) {
  let boards: Board[] = [];
  const tb = new TwoBoardMatch({ opponents: [{ bossId: "a", maia: 900 }, { bossId: "b", maia: 900 }], ...(opts.keep ? { keep: opts.keep, fight: { minion: "cocoa", theme: "t" } } : {}) }, ((_: unknown, i: number) => {
    if (i === 0) boards = [];
    boards[i] = board(`board ${i}`);
    Object.assign(boards[i]!.view, opts.view);
    return boards[i];
  }) as never);
  notePair(tb, {
    test: !!opts.test,
    // (As App.tsx soloResult for a board still being played: no word on who won.)
    result: (m, phase) => ({ board: (m as unknown as { id: string }).id, moves: m.moves.length, teamWon: null, bossResult: phase.bossResult, resigned: phase.left?.how === "resigned" }),
    facts: () => ({ mode: "boss", players: 1, team: null, bossId: "a", bossElo: null }),
  });
  tb.start();
  await settle();
  return { tb, board: (i: number) => boards[i]! };
}

beforeEach(() => {
  calls.length = posts.length = games = 0;
  store.clear();
});

describe("a two-board match is one solo game on the server", () => {
  it("won: one start, one result, the record of the board played most, never both boards' moves together", async () => {
    const { tb, board } = await pair();
    board(0).play(9);
    board(1).play(12);
    board(1).end("crowd");
    await settle();
    expect(posts, "nothing while the other board is played").toEqual([]);
    board(0).end("crowd", false);
    await settle();
    expect(posts, "nothing until the last moment has played").toEqual([]);
    board(0).end("crowd");
    tb.dispose();
    await settle();
    expect(calls.filter((c) => c.startsWith("start"))).toEqual(["start boss"]);
    expect(posts).toEqual([{ board: "board 1", moves: 12, won: true, teamWon: true, bossResult: "crowd", resigned: false, game: "game1" }]);
    expect(await gameXp(tb.soloGame, { solo: true })).toEqual({ gained: 100 });
  });

  it("lost on one board, the other played most and unfinished: a loss all the same", async () => {
    const { board } = await pair();
    board(0).play(14);
    board(1).play(3);
    board(1).end("boss");
    await settle();
    expect(posts).toEqual([expect.objectContaining({ board: "board 0", moves: 14, won: false, teamWon: false })]);
  });

  it("left is a resign, a draw is neither, and one won board never makes a win", async () => {
    let p = await pair();
    p.board(0).end("crowd");
    p.tb.leave();
    await settle();
    p = await pair();
    p.board(0).end("draw");
    await settle();
    expect(posts).toEqual([expect.objectContaining({ won: false, teamWon: false, resigned: true }), expect.objectContaining({ won: false, teamWon: null, resigned: false })]);
  });

  it(`is real at one board's ${SOLO_ABANDON.minMoves}th move, not at that many over the two; a test game never`, async () => {
    const p = await pair();
    p.board(0).play(SOLO_ABANDON.minMoves - 1);
    p.board(1).play(SOLO_ABANDON.minMoves - 1);
    await settle();
    expect(calls).toEqual(["start boss"]);
    p.board(1).play(1);
    await settle();
    expect(calls).toEqual(["start boss", "real game1"]);
    calls.length = 0;
    const t = await pair({ test: true });
    t.board(0).play(SOLO_ABANDON.minMoves);
    await settle();
    expect(calls).toEqual(["start boss"]);
  });

  it("the page left during the last moment, by the screen closing or the tab: its one result still goes", async () => {
    const p = await pair();
    p.board(0).play(SOLO_ABANDON.minMoves);
    p.board(0).end("crowd");
    p.board(1).end("crowd", false);
    await settle();
    expect(calls).toContain("keep game1");
    p.tb.dispose();
    await settle();
    expect(posts).toHaveLength(1);
    const q = await pair();
    q.board(0).play(SOLO_ABANDON.minMoves);
    await settle();
    // (A mate shown and not yet ended: the page going ends it.)
    q.board(1).onHide = "boss";
    hidden();
    await settle();
    expect(posts).toHaveLength(2);
    expect(posts[1]).toMatchObject({ game: "game2", won: false });
  });

  it("kept and picked up again it goes on with its game, never a second start; Try again is a new one", async () => {
    const p = await pair({ keep: "u:7:cocoa" });
    p.board(0).play(4);
    p.board(1).play(11);
    await settle();
    // (What another solo game's start asks about: the one game, by the board played most, with the minion its Forfeit loses to.)
    expect(keptPairGame()).toMatchObject({ user: "u", game: "game1", dungeon: { minion: "cocoa" }, kept: { moves: { length: 11 } } });
    const again = await pair({ keep: "u:7:cocoa" });
    expect(calls.filter((c) => c.startsWith("start"))).toEqual(["start boss"]);
    again.board(0).end("boss");
    await settle();
    expect(posts).toEqual([expect.objectContaining({ game: "game1" })]);
    expect(keptPairGame()).toBeNull();
    again.tb.again();
    await settle();
    expect(calls.filter((c) => c.startsWith("start"))).toEqual(["start boss", "start boss"]);
    again.board(1).end("boss");
    await settle();
    expect(posts.map((x) => x.game)).toEqual(["game1", "game2"]);
  });

  it("won with a board unfinished (the admins' trophy): the record is a won board's, however many moves the other has", async () => {
    const { tb, board } = await pair();
    board(0).play(14);
    board(1).play(3);
    (board(0) as { winForm?: () => void }).winForm = (board(1) as { winForm?: () => void }).winForm = () => undefined;
    tb.winAll();
    board(1).end("crowd");
    await settle();
    expect(posts).toEqual([expect.objectContaining({ board: "board 1", moves: 3, won: true })]);
  });

  it("lost after winning a board: the record is the board that wasn't won, once it has the moves the daily reward asks", async () => {
    let p = await pair();
    p.board(0).play(20);
    p.board(0).end("crowd");
    p.board(1).play(XP.dailyMinMoves);
    p.board(1).end("boss");
    await settle();
    // (Fewer than that there: the board played most, or a long fight would pay less than one of one board.)
    p = await pair();
    p.board(0).play(20);
    p.board(0).end("crowd");
    p.board(1).play(XP.dailyMinMoves - 1);
    p.board(1).end("boss");
    await settle();
    expect(posts).toEqual([expect.objectContaining({ board: "board 1", moves: XP.dailyMinMoves, won: false }), expect.objectContaining({ board: "board 0", moves: 20, won: false })]);
  });

  it("a board won, then three reloads: its moves stay as many as were played", async () => {
    let p = await pair({ keep: "u:7:cocoa" });
    p.board(0).play(4);
    p.board(1).play(2);
    p.board(0).mate("d1h5");
    for (let i = 0; i < 3; i++) {
      p.board(1).play(1);
      await settle();
      p = await pair({ keep: "u:7:cocoa" });
      expect(p.tb.outcomes, `reload ${i + 1}`).toEqual(["won", null]);
      expect(p.board(0).view.moves, `reload ${i + 1}`).toHaveLength(5);
      expect(p.board(1).view.moves, `reload ${i + 1}`).toHaveLength(3 + i);
    }
  });

  it(`kept ${SOLO_ABANDON.staleHours} hours or more, the server has it as left: the fight starts again, a new game`, async () => {
    const p = await pair({ keep: "u:7:cocoa" });
    p.board(0).play(4);
    p.board(1).play(4);
    await settle();
    const began = Date.now();
    const clock = vi.spyOn(Date, "now").mockReturnValue(began + SOLO_ABANDON.staleHours * 3_600_000);
    try {
      expect(keptPairGame()).toBeNull();
      const q = await pair({ keep: "u:7:cocoa" });
      expect(q.board(0).view.moves).toEqual([]);
      expect(calls.filter((c) => c.startsWith("start"))).toEqual(["start boss", "start boss"]);
      q.board(0).end("boss");
      await settle();
      expect(posts).toEqual([expect.objectContaining({ game: "game2" })]);
    } finally {
      clock.mockRestore();
    }
  });

  it("left before the first move: no result and nothing kept, as in a fight of one board; from the first move on, a loss", async () => {
    const p = await pair({ keep: "u:7:cocoa", view: { exitHome: true } });
    p.board(0).keepNow();
    p.board(1).keepNow();
    await settle();
    expect(keptPairGame()).not.toBeNull();
    p.tb.leave();
    await settle();
    expect(posts).toEqual([]);
    expect(calls).toEqual(["start boss"]);
    expect(store.size).toBe(0);
    const q = await pair({ view: { exitHome: true } });
    (q.board(1).view as { exitHome?: boolean }).exitHome = false;
    q.tb.leave();
    await settle();
    expect(posts).toEqual([expect.objectContaining({ resigned: true, won: false })]);
  });
});
