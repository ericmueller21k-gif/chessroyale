import { beforeAll, describe, expect, it, vi } from "vitest";
import { loadAllWords } from "../src/i18n/index.ts";
import type { NetDuty, NetSquadsLobby, NetSquadsHalf, NetTeamClock, SquadsBlock, TokenUse } from "@chessroyale/chess/squads";
import { START_FEN, applyMove, inCheck } from "@chessroyale/chess";
import {
  SQUAD_NAMES,
  squadName,
  waitingOrder,
  lastMovesBy,
  relayMover,
  boardQueue,
  queueLine,
  queuePlace,
  whenText,
  bankText,
  cheatArrows,
  cheatEval,
  cheatLinesAt,
  blockBankNow,
  hasBlocks,
  blockCheatFen,
  blockName,
  blocksShown,
  drainRate,
  dutyOf,
  liveBank,
  tokenWords,
  movesOfHalf,
  myBoards,
  points,
  shownMatches,
  squadClocks,
  standingLine,
  standingsOrder,
  canUseStockfish,
  coinText,
  freeMs,
  itemText,
  myAssist,
  shopRows,
  stockfishLeft,
  canTapChip,
  chipLeftMs,
  chipsLeft,
  studyBoard,
  notWatchers,
  myRelayMoves,
  type LocalMatch,
} from "../src/squads-view.ts";
import { placeNameTags, type NameTagBox } from "../src/components/NameTags.tsx";
import { SQUADS } from "@chessroyale/core";
import { SquadsClient } from "../src/squads.ts";
import { squadsExit } from "../src/screens/squads-exit.ts";

/** A match as the client keeps it: two squads of four, `boards` boards, a half begun at t=0. */
function match(over: Partial<LocalMatch> = {}, boards = 4): LocalMatch {
  return {
    key: "r0m0",
    round: 0,
    index: 0,
    format: boards === 4 ? "relay" : boards === 2 ? "pairs" : "final",
    armageddon: false,
    sides: [
      { squadId: 0, seats: ["a0", "a1", "a2", "a3"] },
      { squadId: 1, seats: ["b0", "b1", "b2", "b3"] },
    ],
    boards: Array.from({ length: boards }, (_, i) => ({ id: i, startFen: START_FEN, openingId: null, fen: START_FEN, moves: [], ply: 0, lastMove: null, white: (i % 2) as 0 | 1, result: null })),
    turn: 0,
    half: "w",
    banks: [60_000, 60_000],
    delayMs: 3000,
    incrementMs: 0,
    tokens: boards === 2 ? [5, 5] : null,
    blockBanks: [5, 5],
    blocks: [],
    tokenLog: [],
    mode: "classic",
    kit: null,
    stockfish: [0, 0],
    shields: [0, 0],
    chips: [0, 0],
    assists: [],
    coins: [0, 0],
    assisting: [],
    state: "half",
    startsAt: null,
    current: null,
    result: null,
    visible: {},
    locked: [],
    lockedAt: {},
    choiceAt: {},
    placed: [],
    blockAt: {},
    last: null,
    ...over,
  };
}

const duty = (board: number, side: 0 | 1, players: string[], role: NetDuty["role"] = "move", deadline = 20_000): NetDuty => ({ board, side, role, players, deadline });
const half = (duties: NetDuty[], chips: NetSquadsHalf["chips"] = []): NetSquadsHalf => ({ seq: 0, turn: 0, half: "w", startedAt: 0, duties, scouts: [], forced: [], chips });

beforeAll(() => loadAllWords());

describe("Squads screens: the team clock as the screen runs it", () => {
  it("drains past the free seconds, once for each move being thought about (twice as fast with two)", () => {
    const m = match({ current: half([duty(0, 0, ["a0"]), duty(2, 0, ["a2"]), duty(1, 1, ["b1"])]) });
    // Within the free seconds: nothing drains.
    expect(liveBank(m, 0, 2000)).toBe(60_000);
    expect(drainRate(m, 0, 2000)).toBe(0);
    // At 5 s: side 0's two movers have each drained 2 s; side 1's one mover 2 s.
    expect(liveBank(m, 0, 5000)).toBe(56_000);
    expect(liveBank(m, 1, 5000)).toBe(58_000);
    expect(drainRate(m, 0, 5000)).toBe(2);
    expect(drainRate(m, 1, 5000)).toBe(1);
  });

  it("a move locked in stops draining when it was locked (the final's vote: when its last picker locked); the other squad's stands still", () => {
    const m = match({ current: half([duty(0, 0, ["a0", "a1", "a2", "a3"], "pick")]), locked: ["a0", "a1", "a2", "a3"], lockedAt: { a0: 4000, a1: 6000, a2: 2000, a3: 5000 } }, 1);
    // The squad's slowest picker locked at 6 s: 3 s drained, then still.
    expect(liveBank(m, 0, 10_000)).toBe(57_000);
    expect(drainRate(m, 0, 10_000)).toBe(0);
    expect(liveBank(m, 1, 10_000)).toBe(60_000);
    // Still voting: it drains.
    const voting = { ...m, locked: ["a0"] };
    expect(drainRate(voting, 0, 10_000)).toBe(1);
    expect(dutyOf(voting, "a2")).toMatchObject({ partner: null, team: ["a0", "a1", "a3"] });
  });

  it("stops at zero (sudden death), and in sudden death shows zero", () => {
    const m = match({ banks: [4000, 0], current: half([duty(0, 0, ["a0"]), duty(1, 1, ["b1"], "move", 3000)]) });
    expect(liveBank(m, 0, 10_000)).toBe(0);
    expect(liveBank(m, 1, 1000)).toBe(0);
    expect(drainRate(m, 1, 5000)).toBe(0);
    const clocks: NetTeamClock[] = [0, 1, 2].map((squadId) => ({ squadId, bankMs: 50_000, suddenDeath: false, key: null, since: null }));
    const shown = squadClocks(clocks, [m], 10_000);
    expect(shown.map((c) => [c.squadId, c.bankMs, c.suddenDeath])).toEqual([
      [0, 0, true],
      [1, 0, true],
      [2, 50_000, false],
    ]);
  });

  it("between halves the bank stands still", () => {
    const m = match({ state: "show", banks: [41_000, 39_500] });
    expect(liveBank(m, 0, 99_999)).toBe(41_000);
    expect(drainRate(m, 1, 99_999)).toBe(0);
  });
});

describe("Squads screens: YOU and NEXT", () => {
  it("Relay: one board along each turn", () => {
    const m = match();
    expect(myBoards(m, "a0")).toEqual({ you: 0, next: 1 });
    expect(myBoards({ ...m, turn: 3 }, "b2")).toEqual({ you: 1, next: 2 });
    expect(myBoards(m, "spectator")).toBeNull();
  });

  it("Relay: NEXT skips a finished board to the one the quick jump shows (Nov 18)", () => {
    const m = match();
    const over = { winner: "w" as const, how: "mate" as const };
    const done = (...ids: number[]) => ({ ...m, boards: m.boards.map((b) => (ids.includes(b.id) ? { ...b, result: over } : b)) });
    expect(myBoards(done(1), "a0")).toEqual({ you: 0, next: 2 });
    expect(myBoards(done(1), "a0")!.next).toBe(studyBoard(done(1), "a0"));
    expect(myBoards(done(1, 2), "a0")).toEqual({ you: 0, next: 3 });
    // None left but yours: no NEXT. Your own board finished: YOU stays on it (you scout it this turn).
    expect(myBoards(done(1, 2, 3), "a0")).toEqual({ you: 0, next: null });
    expect(myBoards(done(0), "a0")).toEqual({ you: 0, next: 1 });
  });

  it("Pairs: your pair's slot this turn and next (player 1's pair alternates)", () => {
    const m = match({}, 2);
    // Turn 0: 1+2 play board 1, 3+4 board 2; turn 1: 2+4 on board 1, 1+3 on board 2.
    expect(myBoards(m, "a0")).toEqual({ you: 0, next: 1 });
    expect(myBoards(m, "a3")).toEqual({ you: 1, next: 0 });
  });

  it("the final: its one board, no next", () => {
    expect(myBoards(match({}, 1), "b1")).toEqual({ you: 0, next: null });
  });
});

describe("Squads screens: jump to my next board, and who's watching (Oct 14)", () => {
  const over = { winner: "w" as const, how: "mate" as const };
  it("the board to study once you've moved: next turn's (Relay only)", () => {
    const m = match();
    // Seat 0 plays board 0 on turn 0, board 1 next; on turn 3 seat 2 is on board 1 and plays board 2 next.
    expect(studyBoard(m, "a0")).toBe(1);
    expect(studyBoard({ ...m, turn: 3 }, "b2")).toBe(2);
    expect(studyBoard(m, "spectator")).toBeNull();
    expect(studyBoard(match({}, 2), "a0")).toBeNull();
    expect(studyBoard(match({}, 1), "a0")).toBeNull();
  });

  it("next turn's board finished (you'd scout it): the first one after it still going; none left but yours: null", () => {
    const m = match();
    const done = (...ids: number[]) => ({ ...m, boards: m.boards.map((b) => (ids.includes(b.id) ? { ...b, result: over } : b)) });
    expect(studyBoard(done(1), "a0")).toBe(2);
    expect(studyBoard(done(1, 2), "a0")).toBe(3);
    // Only your own board is still going (and it's never the one to study): stay.
    expect(studyBoard(done(1, 2, 3), "a0")).toBeNull();
    // Your own board finished doesn't matter: the next one is still going.
    expect(studyBoard(done(0), "a0")).toBe(1);
  });

  it("who's watching leaves out you and the board's own players this turn", () => {
    const m = match();
    // Board 1 on turn 0: seat 1 of each squad (a1, b1) plays it; you (a0) never show either.
    expect(notWatchers(m, 1, "a0")).toEqual(["a0", "a1", "b1"]);
    // Next turn board 1 is seat 0's; a spectator (x9) is in no match.
    expect(notWatchers({ ...m, turn: 1 }, 1, "x9")).toEqual(["x9", "a0", "b0"]);
    // Your own board: you're one of its players.
    expect(notWatchers(m, 0, "a0")).toEqual(["a0", "b0"]);
    // Pairs: the pair on the board plays it. The final: everyone in the match plays it.
    expect(notWatchers(match({}, 2), 0, null)).toEqual(["a0", "a1", "b0", "b1"]);
    expect(notWatchers(match({}, 1), 0, null)).toHaveLength(8);
    // Relay on 3 boards: each squad's waiting seat plays no board this turn, so it shows watching the board it plays
    // next (Nov 9: it was left out); the two players moving there this turn never show.
    const three = { ...match(), boards: match().boards.slice(0, 3) };
    for (const side of [0, 1] as const)
      for (const id of three.sides[side].seats) {
        const [a] = myRelayMoves(three, id, 1);
        if (a!.turn === three.turn) expect(notWatchers(three, a!.board, null)).toContain(id);
        else for (let bd = 0; bd < 3; bd++) expect(notWatchers(three, bd, null)).not.toContain(id);
      }
    expect([0, 1, 2].map((bd) => notWatchers(three, bd, null).length)).toEqual([2, 2, 2]);
  });

  it("a choice made as the connection dropped goes again once the server's match, back, doesn't have it; one it has doesn't (Dec 21)", () => {
    const c = new SquadsClient("ABCDE");
    const sent: any[] = [];
    (c as any).link.ws = { readyState: WebSocket.OPEN, send: (t: string) => sent.push(JSON.parse(t)) };
    const msg = (m: object) => (c as any).onMessage({ now: Date.now(), ...m });
    const now = Date.now();
    const half = { seq: 1, startedAt: now, duties: [{ board: 0, side: 0, players: ["a0"], role: "move", deadline: now + 60_000 }], scouts: [], chips: [] };
    const state = (visible: object, locked: string[] = []) => ({ t: "match", match: { ...match(), state: "half", startsAt: null, current: half }, visible, locked });
    const welcome = { t: "welcome", v: 7, playerId: "a0", token: "t", code: "ABCDE", test: false };
    msg(welcome);
    msg(state({}));
    c.choose("r0m0", "e2e4");
    const choose = { t: "choose", key: "r0m0", seq: 1, move: "e2e4" };
    const mine = () => sent.filter((x) => x.t === "choose" || x.t === "lock");
    expect(mine()).toEqual([choose]);
    // Back: the server never heard it.
    sent.length = 0;
    msg(welcome);
    msg(state({}));
    expect(mine()).toEqual([choose, { t: "lock", key: "r0m0", seq: 1 }]);
    expect(c.matches.get("r0m0")!.visible).toEqual({ a0: "e2e4" });
    // Back again, the server having it: nothing sent.
    sent.length = 0;
    msg(welcome);
    msg(state({ a0: "e2e4" }, ["a0"]));
    expect(mine()).toEqual([]);
  });

  it("a decided match is landing while its last move is shown, and no more once that's done; one that goes on never is (Dec 31)", () => {
    vi.useFakeTimers();
    const c = new SquadsClient("ABCDE");
    const msg = (m: object) => (c as any).onMessage({ now: Date.now(), ...m });
    const any = () => c.landing(() => true);
    // (The final, a half played: it goes on, or a side has won.)
    const played = (seq: number, winner: 0 | null) => msg({ t: "half", key: "r0m0", seq, events: [], match: { ...match(), round: 2, state: "show", startsAt: Date.now() + 4500, result: winner === null ? null : { winner, points: [1, 0], reason: "points" } } });
    played(0, null);
    expect(any()).toBe(false);
    played(1, 0);
    expect([any(), c.landing((m) => m.round === 2), c.landing((m) => m.round === 0)]).toEqual([true, true, false]);
    // (The lobby is at its results by then: leaving still works while the move is shown, your result standing. The results page has its own Home.)
    let home = 0;
    c.lobby = { phase: "results", squads: [], players: [] } as any;
    const exit = () => squadsExit(c, { onHome: () => home++, onResign: () => expect.unreachable(), onAgain: () => undefined, party: false });
    expect(exit()!.kind).toBe("leave");
    exit()!.go();
    expect(home).toBe(1);
    vi.advanceTimersByTime(4600);
    expect([any(), exit()]).toEqual([false, null]);
    vi.useRealTimers();
  });

  it("a drawn final's last move is shown until the 6 s to pick a color begin, back after a reload too; an older server's (6 s from the move) comes at once (Dec 31)", () => {
    vi.useFakeTimers();
    const seen = (c: SquadsClient) => c.matches.get("r0m0")!.state;
    const drawn = (c: SquadsClient, ms: number) =>
      (c as any).onMessage({ now: Date.now(), t: "match", match: { ...match(), round: 2, state: "armageddon", startsAt: null, result: { winner: null, points: [0.5, 0.5], reason: "points" }, armageddonChoice: { chooser: 0, until: Date.now() + ms, colour: null } }, visible: {}, locked: [] });
    const c = new SquadsClient("ABCDE");
    drawn(c, 10_500);
    expect(seen(c)).toBe("show");
    vi.advanceTimersByTime(2000);
    // (Said again as the choice is, by an app from before this; and the page of someone back just now.)
    const back = new SquadsClient("ABCDE");
    drawn(c, 8500);
    drawn(back, 8500);
    vi.advanceTimersByTime(2400);
    expect([seen(c), seen(back)]).toEqual(["show", "show"]);
    vi.advanceTimersByTime(200);
    expect([seen(c), seen(back)]).toEqual(["armageddon", "armageddon"]);
    const old = new SquadsClient("ABCDE");
    drawn(old, 6000);
    expect(seen(old)).toBe("armageddon");
    vi.useRealTimers();
  });

  it("a page opened on the results knows it (what you earned isn't counted up again); one that played there doesn't (Dec 31)", () => {
    const told = (...phases: string[]) => {
      const c = new SquadsClient("ABCDE");
      for (const phase of phases) (c as any).onMessage({ now: Date.now(), t: "lobby", lobby: { code: "ABCDE", phase, players: [], seats: 32, fillAt: null, filledAt: null, squads: [], bracket: [], rules: null, clocks: [], wallets: [] } });
      return c.backAtEnd;
    };
    expect([told("results"), told("bracket", "results"), told("bracket")]).toEqual([true, false, false]);
  });

  it("the client keeps each board's viewers as the server says (a change, nobody, a full picture), and says what it shows only when that changes", () => {
    const c = new SquadsClient("ABCDE");
    const sent: unknown[] = [];
    (c as any).link.ws = { readyState: WebSocket.OPEN, send: (t: string) => sent.push(JSON.parse(t)) };
    const msg = (m: object) => (c as any).onMessage({ now: Date.now(), ...m });
    // (Only the pawns over the board hear of it: the screen isn't drawn again.)
    let screen = 0;
    let pawns = 0;
    c.subscribe(() => screen++);
    c.onViewers(() => pawns++);
    msg({ t: "viewers", boards: { "r0m0/1": ["p1", "p2"], "r0m1/0": ["p3"] }, full: true });
    expect([screen, pawns]).toEqual([0, 1]);
    expect([...c.viewers]).toEqual([
      ["r0m0/1", ["p1", "p2"]],
      ["r0m1/0", ["p3"]],
    ]);
    const kept = c.viewers.get("r0m1/0");
    msg({ t: "viewers", boards: { "r0m0/1": [], "r0m0/2": ["p1"] } });
    expect(c.viewers.has("r0m0/1")).toBe(false);
    expect(c.viewers.get("r0m0/2")).toEqual(["p1"]);
    // (A board that didn't change keeps its list, so the pawns over it aren't drawn again.)
    expect(c.viewers.get("r0m1/0")).toBe(kept);
    msg({ t: "viewers", boards: { "r1m0/0": ["p4"] }, full: true });
    expect([...c.viewers.keys()]).toEqual(["r1m0/0"]);
    c.view("r0m2", 3);
    c.view("r0m2", 3);
    c.view("r0m2", 1);
    c.view(null);
    c.view(null);
    expect(sent).toEqual([
      { t: "view", key: "r0m2", board: 3 },
      { t: "view", key: "r0m2", board: 1 },
      { t: "view", key: null },
    ]);
    // A reconnect: the server forgot; the screen says again what it shows (nothing here, so nothing).
    c.view("r0m3", 0);
    sent.length = 0;
    msg({ t: "welcome", v: 7, playerId: "p1", token: "t", code: "ABCDE", test: false });
    expect(sent.filter((x: any) => x.t === "view")).toEqual([{ t: "view", key: "r0m3", board: 0 }]);
  });
});

describe("Squads screens: words and numbers", () => {
  it("bank and points", () => {
    expect(bankText(185_400)).toBe("3:05");
    expect(bankText(10_400)).toBe("0:10");
    expect(bankText(9_999)).toBe("9.9");
    expect(bankText(9_440)).toBe("9.4");
    expect(bankText(-5)).toBe("0.0");
    expect(points(2.5)).toBe("2½");
    expect(points(0.5)).toBe("½");
    expect(points(0)).toBe("0");
  });

  it("every squad has a short name", () => {
    expect(SQUAD_NAMES).toHaveLength(8);
    const names = SQUAD_NAMES.map((_, id) => squadName(id));
    expect(new Set(names).size).toBe(8);
    for (const n of names) expect(n.length).toBeLessThanOrEqual(7);
  });

  it("where each squad stands, best placed first", () => {
    const lobby = {
      phase: "bracket",
      squads: [
        { id: 0, seats: [], placement: 5 },
        { id: 1, seats: [], placement: null },
        { id: 2, seats: [], placement: null },
        { id: 3, seats: [], placement: 1 },
      ],
      bracket: [
        { key: "r0m0", round: 0, index: 0, format: "relay", squads: [0, 1], winner: 1, state: "over" },
        { key: "r1m0", round: 1, index: 0, format: "pairs", squads: [1, 2], winner: null, state: "playing" },
      ],
    } as unknown as NetSquadsLobby;
    expect(standingLine(lobby, 0)).toBe("Out · 5th–8th");
    expect(standingLine(lobby, 1)).toBe("Round 2 · v Bishops");
    expect(standingLine(lobby, 3)).toBe("Champions");
    expect(standingsOrder(lobby)).toEqual([3, 1, 2, 0]);
  });

  it("the tiny boards: live matches and the latest begun round's finished ones, kept through the next round's break", () => {
    const a = match({ key: "r0m0", state: "over" });
    const b = match({ key: "r0m1", index: 1 });
    const c = match({ key: "r1m0", round: 1, state: "break" }, 2);
    expect(shownMatches([a, b]).map((m) => m.key)).toEqual(["r0m0", "r0m1"]);
    // (A next round's match in its break: the round just played stays until it begins, its finished ones too.)
    expect(shownMatches([a, b, c]).map((m) => m.key)).toEqual(["r0m0", "r0m1"]);
    const d = match({ key: "r1m0", round: 1, state: "half" }, 2);
    expect(shownMatches([a, b, d]).map((m) => m.key)).toEqual(["r0m1", "r1m0"]);
    expect(shownMatches([c, match({ key: "r1m1", round: 1, index: 1, state: "break" }, 2)]).map((m) => m.key)).toEqual(["r1m0", "r1m1"]);
  });

  it("a half's moves, board by board", () => {
    const events = [
      { kind: "relay", turn: 0, half: "w", board: 0, side: 0, player: "a0", move: "e2e4", missed: false },
      { kind: "forced", turn: 0, half: "w", board: 1, side: 1, move: "e1f1" },
      { kind: "bank", turn: 0, half: "w", side: 0, drainedMs: 1, leftMs: 2, suddenDeath: false },
    ] as const;
    expect(movesOfHalf(events as never, 0)).toEqual(["e2e4"]);
    expect(movesOfHalf(events as never, 1)).toEqual(["e1f1"]);
    expect(movesOfHalf(events as never, 2)).toEqual([]);
  });
});

describe("Squads v2 on screen: blocks and tokens", () => {
  const blk = (o: Partial<SquadsBlock> = {}): SquadsBlock => ({ board: 0, side: 0, by: "a0", move: "g8f6", piece: "n", cost: 2, ...o });

  it("each squad's block bank now: the match's, less this half's blocks (paid at once); both squads see both", () => {
    const m = match({ placed: [blk(), blk({ move: "e7e5", piece: "p", cost: 1 }), blk({ board: 1, side: 1, move: "e2e4", piece: "p", cost: 1 })] });
    expect(blockBankNow(m, 0)).toBe(2);
    expect(blockBankNow(m, 1)).toBe(4);
  });

  it("the blocks on a board: in effect this half and placed this half, until the other squad has moved", () => {
    const inEffect = blk({ board: 2, side: 1, move: "d2d4", piece: "p", cost: 1 });
    const m = match({ blocks: [inEffect], placed: [blk({ board: 2, move: "b8c6" }), blk({ board: 3 })] });
    expect(blocksShown(m, 2).map((b) => b.move)).toEqual(["d2d4", "b8c6"]);
    expect(blocksShown(m, 0)).toEqual([]);
  });

  it("a blocked move in a few characters", () => {
    expect(blockName(blk())).toBe("Ng8–f6");
    expect(blockName(blk({ move: "e7e5", piece: "p" }))).toBe("e7–e5");
    expect(blockName(blk({ move: "e8g8", piece: "k" }))).toBe("O-O");
    expect(blockName(blk({ move: "e1c1", piece: "k" }))).toBe("O-O-O");
  });

  it("cheat lines while blocking: the other squad's moves after yours, or with none yet, the move handed over", () => {
    expect(blockCheatFen(START_FEN, "e2e4", applyMove, inCheck)).toBe(applyMove(START_FEN, "e2e4"));
    expect(blockCheatFen(START_FEN, null, applyMove, inCheck)!.split(" ").slice(0, 4)).toEqual([START_FEN.split(" ")[0], "b", "KQkq", "-"]);
    // In check, the move can't be handed over: no lines until you've picked.
    expect(blockCheatFen("4k3/8/8/8/8/8/4q3/4K3 w - - 0 1", null, applyMove, inCheck)).toBeNull();
  });

  it("the post-match token breakdown: every use, refunded or not, why, with numbers", () => {
    const use = (verdict: TokenUse["verdict"], move = "e2e4"): TokenUse => ({ turn: 0, half: "w", board: 0, side: 0, players: ["a0", "a1"], move, fen: START_FEN, blocked: [], verdict });
    expect(tokenWords(use({ refunded: true, why: "only_move", rival: "d2d4", pawns: 2.1 }))).toBe("e4: refunded, every other move lost at least 2.1 pawns");
    expect(tokenWords(use({ refunded: false, why: "close", rival: "g1f3", pawns: 0.3 }))).toBe("e4: not refunded, Nf3 was within 0.3");
    expect(tokenWords(use({ refunded: false, why: "close", rival: "g1f3", pawns: 0 }))).toBe("e4: not refunded, Nf3 was just as good");
    expect(tokenWords(use({ refunded: false, why: "close", rival: "g1f3", pawns: 0, mate: true }))).toBe("e4: not refunded, Nf3 mates too");
    expect(tokenWords(use({ refunded: false, why: "better", rival: "g1f3", pawns: 0.6 }))).toBe("e4: not refunded, Nf3 was better by 0.6 pawns");
    // (Under a tenth of a pawn: "better by 0.0 pawns" read as a mistake. Dec 30.)
    expect(tokenWords(use({ refunded: false, why: "better", rival: "g1f3", pawns: 0.04 }))).toBe("e4: not refunded, Nf3 was better by 0.04 pawns");
    expect(tokenWords(use({ refunded: false, why: "better", rival: "g1f3", pawns: 0, atLeast: true }))).toBe("e4: not refunded, Nf3 was just as good");
    expect(tokenWords(use({ refunded: false, why: "better", rival: "g1f3", pawns: 1, atLeast: true }))).toBe("e4: not refunded, Nf3 was better by at least 1.0 pawn");
    expect(tokenWords(use({ refunded: false, why: "no_judge" }))).toBe("e4: not refunded, no device could judge it");
    expect(tokenWords(use({ refunded: false, why: "unranked" }))).toBe("e4: not refunded, the judge couldn't rank the other moves");
    expect(tokenWords(use(null))).toBe("e4: waiting for the judge");
  });
});

describe("cheat lines (test controls only)", () => {
  const fen = START_FEN;
  it("only a test player gets them, and only while choosing (a move, a pick, a block, Armageddon's colors)", () => {
    for (const choosing of [true, false]) for (const colourChoice of [true, false]) expect(cheatLinesAt(false, { choosing, colourChoice, fen })).toBeNull();
    expect(cheatLinesAt(true, { choosing: true, colourChoice: false, fen })).toBe(fen);
    expect(cheatLinesAt(true, { choosing: false, colourChoice: true, fen })).toBe(fen);
    expect(cheatLinesAt(true, { choosing: false, colourChoice: false, fen })).toBeNull();
  });

  it("a player's switch never turns on; a test player's toggles until switched off", () => {
    const player = new SquadsClient("ABCDE");
    player.toggleCheatLines();
    expect(player.cheatLines).toBe(false);
    const eric = new SquadsClient("ABCDE");
    eric.test = true;
    eric.toggleCheatLines();
    expect(eric.cheatLines).toBe(true);
    eric.toggleCheatLines();
    expect(eric.cheatLines).toBe(false);
  });

  it("draws the top 3 as arrows colored by rank, each labeled with its evaluation for the side to move", () => {
    expect(cheatEval({ expected: 0.5 })).toBe("0.0");
    expect(cheatEval({ expected: 0.75 })).toBe("+1.0");
    expect(cheatEval({ expected: 0.25 })).toBe("−1.0");
    expect(cheatEval({ expected: 1, mate: 3 })).toBe("#3");
    expect(cheatEval({ expected: 0, mate: -2 })).toBe("#-2");
    const arrows = cheatArrows([
      { move: "e2e4", expected: 0.6 },
      { move: "d2d4", expected: 0.58 },
      { move: "g1f3", expected: 0.55 },
      { move: "a2a3", expected: 0.4 },
    ]);
    expect(arrows.map((a) => [a.move, a.brush])).toEqual([
      ["e2e4", "green"],
      ["d2d4", "blue"],
      ["g1f3", "yellow"],
    ]);
    expect(arrows.every((a) => /^[+−]\d\.\d$/.test(a.label!))).toBe(true);
  });
});

describe("Mercenary on screen", () => {
  const M = SQUADS.mercenary;
  const none = { stockfish: 0, blocks: 0, shield: 0, chip: 0 };

  it("blocks are part of a match only for a squad that came in with block points (none to start: Eric, Oct 19)", () => {
    const merc = (o: Partial<LocalMatch>) => match({ mode: "mercenary", blockBanks: [0, 0], ...o });
    // Round 1, before any shop: neither squad (no Block button, no points shown).
    expect([hasBlocks(merc({}), 0), hasBlocks(merc({}), 1)]).toEqual([false, false]);
    // Bought for this match: that squad only, and still once it's spent them all ("No block points left").
    const bought = merc({ kit: [{ ...none, blocks: 1 }, none], blockBanks: [M.blockPoints, 0] });
    expect([hasBlocks(bought, 0), hasBlocks(bought, 1)]).toEqual([true, false]);
    expect(hasBlocks({ ...bought, blockBanks: [0, 0] }, 0)).toBe(true);
    // A test lobby's points (no kit); Classic never.
    expect(hasBlocks(merc({ blockBanks: [5, 5] }), 1)).toBe(true);
    expect(hasBlocks(match({ mode: "classic", blockBanks: [5, 5] }), 0)).toBe(false);
  });

  it("the shop's rows: strongest first, the price now (risen for each bought), the cart against the round's cap, why not", () => {
    const rows = shopRows({ coins: 260, bought: { ...none, shield: 1 }, cart: { ...none, shield: 1, chip: 1 }, chips: M.items.chip.cap - 1 });
    expect(rows.map((r) => r.item)).toEqual(["stockfish", "blocks", "shield", "chip"]);
    const by = Object.fromEntries(rows.map((r) => [r.item, r]));
    expect(by.shield).toMatchObject({ price: M.items.shield.price + M.priceStep, count: 1, cap: M.items.shield.cap, bought: 1 });
    // Time chips: those held and in the cart against what a squad may hold; "−" only for the cart's.
    expect(by.chip).toMatchObject({ count: M.items.chip.cap, inCart: 1, can: false, why: "cap" });
    expect(by.stockfish).toMatchObject({ can: M.items.stockfish.price <= 260, why: M.items.stockfish.price <= 260 ? null : "coins" });
    expect(by.blocks).toMatchObject({ price: M.items.blocks.price, can: M.items.blocks.price <= 260, why: M.items.blocks.price <= 260 ? null : "coins" });
  });

  it("every item's words carry its numbers from settings", () => {
    expect(itemText("chip").name).toBe("Time chip");
    expect(itemText("chip").line).toContain(`+${M.chipSeconds}\u00a0s for that move`);
    expect(itemText("chip").line).toContain(`hold ${M.items.chip.cap}`);
    expect(itemText("blocks").line).toContain(`+${M.blockPoints} block points`);
    expect(itemText("stockfish").line).toContain(`top ${M.stockfish.lines} moves`);
    expect(itemText("stockfish").line).toContain("Never theirs");
    expect(coinText(12345)).toBe("12,345");
  });

  it("the Stockfish token: usable on your own decision with one left; the lines show to whoever they're shown to", () => {
    const m = match({ mode: "mercenary", stockfish: [1, 0], current: half([duty(0, 0, ["a0"]), duty(1, 1, ["b1"])]) });
    expect(canUseStockfish(m, "a0")).toBe(true);
    expect(canUseStockfish(m, "b1")).toBe(false);
    expect(canUseStockfish(m, "a3")).toBe(false);
    expect(canUseStockfish({ ...m, mode: "classic" }, "a0")).toBe(false);
    expect(canUseStockfish({ ...m, visible: { a0: "e2e4" } }, "a0")).toBe(false);
    const use = { turn: 0, half: "w" as const, board: 0, side: 0 as const, by: "a0", fen: START_FEN, shownTo: ["a0"] };
    const used = { ...m, assisting: [use] };
    expect(stockfishLeft(used, 0)).toBe(0);
    expect(myAssist(used, 0, "a0")).toEqual(use);
    expect(myAssist(used, 0, "a1")).toBeNull();
    expect(canUseStockfish(used, "a0")).toBe(false);
  });

  it("the free seconds are the match's, the same for both squads (no Breather since Oct 13)", () => {
    const m = match({ mode: "mercenary" });
    expect(freeMs(m)).toBe(3000);
    // The bank drains past the free seconds: 5 s thinking drains 2 s on each side.
    const live = { ...m, current: half([duty(0, 0, ["a0"]), duty(1, 1, ["b1"])]) };
    expect(liveBank(live, 0, 5000)).toBe(58_000);
    expect(liveBank(live, 1, 5000)).toBe(58_000);
    expect(itemText("stockfish").name).toBe("Stockfish token");
    expect(shopRows({ coins: 0, bought: none, cart: none }).map((r) => itemText(r.item).name)).toEqual(["Stockfish token", "Block points", "Shield", "Time chip"]);
  });

  it("a Time chip on screen: its squad's clock jumps (20 s becomes 50) and stands still while the chip's time runs; both squads' counts", () => {
    const chip = M.chipSeconds * 1000;
    const m = match({ mode: "mercenary", banks: [20_000, 60_000], chips: [2, 1], current: half([duty(0, 0, ["a0"], "move", 20_000 + chip), duty(1, 1, ["b1"], "move", 20_000)], [{ board: 0, by: "a0", at: 5_000 }]) });
    // (The chip's move: its deadline 30 s later, as the server's "chip" says.)
    // At 5 s (just tapped): 20 s less the 2 s drained, and the chip's 30 s on top.
    expect(liveBank(m, 0, 5_000)).toBe(18_000);
    expect(chipLeftMs(m, 0, 5_000)).toBe(chip);
    // At 20 s: the bank hasn't moved since the tap, the chip has 15 s left; the other squad's bank ran on.
    expect(liveBank(m, 0, 20_000)).toBe(18_000);
    expect(chipLeftMs(m, 0, 20_000)).toBe(15_000);
    expect(drainRate(m, 0, 20_000)).toBe(0);
    expect(liveBank(m, 1, 20_000)).toBe(60_000 - 17_000);
    // After the chip (35 s): the bank drains again.
    expect(liveBank(m, 0, 40_000)).toBe(13_000);
    expect(chipLeftMs(m, 0, 40_000)).toBe(0);
    // Both squads' counts: what each has left this half.
    expect([chipsLeft(m, 0), chipsLeft(m, 1)]).toEqual([1, 1]);
    // The move made: the chip's time left is lost (the clock shows the bank).
    expect(chipLeftMs({ ...m, locked: ["a0"] }, 0, 20_000)).toBe(0);
  });

  it("who may tap a Time chip: the player on the move being thought about, with one left, before its time is up", () => {
    const m = match({ mode: "mercenary", chips: [1, 0], current: half([duty(0, 0, ["a0"]), duty(1, 1, ["b1"])]) });
    expect(canTapChip(m, "a0", 1_000)).toBe(true);
    expect(canTapChip(m, "b1", 1_000)).toBe(false);
    expect(canTapChip(m, "a1", 1_000)).toBe(false);
    expect(canTapChip(m, "a0", 20_000)).toBe(false);
    expect(canTapChip({ ...m, visible: { a0: "e2e4" } }, "a0", 1_000)).toBe(false);
    expect(canTapChip({ ...m, mode: "classic" }, "a0", 1_000)).toBe(false);
    expect(canTapChip({ ...m, current: half(m.current!.duties, [{ board: 0, by: "a0", at: 500 }]) }, "a0", 1_000)).toBe(false);
  });
});

describe("The turn order under the board (Relay on 3 boards; Eric, Nov 5: one queue for the board on screen)", () => {
  const sides = [
    { squadId: 0, seats: ["a0", "a1", "a2", "a3"] },
    { squadId: 1, seats: ["b0", "b1", "b2", "b3"] },
  ];
  const board = (id: number, moves: string[]) => ({ id, white: (id % 2) as 0 | 1, moves, startFen: START_FEN, fen: START_FEN, lastMove: null, result: null });
  const at = (moves: string[][], duties: { board: number; side: 0 | 1; players: string[] }[] = [], locked: string[] = []) =>
    ({
      sides,
      turn: moves[0]!.length >> 1,
      state: "half",
      locked,
      boards: moves.map((mv, i) => board(i, mv)),
      current: { seq: 1, turn: 0, half: "w", startedAt: 0, duties: duties.map((d) => ({ ...d, role: "move", deadline: 1 })), scouts: [], forced: [], chips: [] },
    }) as unknown as LocalMatch;
  const ids = (m: LocalMatch, b: number, me: string | null = null) => boardQueue(m, b, me).map((r) => r.id);

  it("all 8 players, both squads interleaved, in the order they'll move on this board: the next there on top", () => {
    const m = at([[], [], []], [{ board: 2, side: 0, players: ["a0"] }]);
    // Board 3 (side 0 White): a0, then b1 (side 1's Black there), then each squad's player there a turn on (the ring
    // brings each squad's seats to a board one turn apart: 1, 4, 3, 2).
    expect(ids(m, 2)).toEqual(["a0", "b1", "a3", "b0", "a2", "b3", "a1", "b2"]);
    for (const b of [0, 1, 2]) expect(new Set(ids(m, b)).size).toBe(8);
    expect(boardQueue(m, 2, "a0")[0]).toMatchObject({ id: "a0", lit: true, you: true });
    expect(boardQueue(m, 2, "a0").filter((r) => r.lit)).toHaveLength(1);
  });

  it("whoever moves drops to the bottom and everyone moves up", () => {
    const before = ids(at([[], [], []]), 2);
    const after = ids(at([[], [], ["e2e4"]]), 2);
    expect(after).toEqual([...before.slice(1), before[0]]);
  });

  it("your row: \"Your turn · play now\" only on top (Eric: nothing lower down); your place for screen readers", () => {
    const m = at([[], [], []]);
    const q = (me: string) => boardQueue(m, 2, me);
    // On top with your move on now: "Your turn · play now"; on top before it's on (no move asked yet): nothing yet.
    expect(queueLine(boardQueue(at([[], [], []], [{ board: 2, side: 0, players: ["a0"] }]), 2, "a0"))).toBe("Your turn · play now");
    expect(queueLine(q("a0"))).toBeNull();
    expect(queueLine(q("a3"))).toBeNull();
    expect(queueLine(q("zz"))).toBeNull();
    expect(queuePlace(q("a0"))).toBe(0);
    expect(queuePlace(q("a3"))).toBe(2);
    expect(queuePlace(q("b2"))).toBe(7);
    expect(queuePlace(q("zz"))).toBeNull();
  });

  it("when each player moves on this board (Eric, Nov 7): \"now\" while it's theirs (yours: \"Your turn · play now\"), \"next\", then \"in N\" from the schedule; nothing on a finished board", () => {
    // Board 3, a0 to move there now: a0 now, then b1 next … b2 the 8th move from now.
    const live = boardQueue(at([[], [], []], [{ board: 2, side: 0, players: ["a0"] }]), 2, "a3");
    expect(live.map((r) => [r.id, whenText(r)])).toEqual([
      ["a0", "now"],
      ["b1", "in 2"],
      ["a3", "in 3"],
      ["b0", "in 4"],
      ["a2", "in 5"],
      ["b3", "in 6"],
      ["a1", "in 7"],
      ["b2", "in 8"],
    ]);
    expect(whenText(boardQueue(at([[], [], []], [{ board: 2, side: 0, players: ["a0"] }]), 2, "a0")[0]!)).toBe("Your turn · play now");
    // Between halves (no move asked yet): the top's is "next". Each count is how many moves there come before theirs, by the schedule.
    const idle = boardQueue(at([[], [], ["e2e4"]]), 2, null);
    expect(idle.map((r) => whenText(r))).toEqual(["next", "in 2", "in 3", "in 4", "in 5", "in 6", "in 7", "in 8"]);
    for (const r of idle) expect(relayMover(at([[], [], ["e2e4"]]), 2, 1 + r.ahead)).toBe(r.id);
    expect(whenText(idle[0]!, true)).toBe("");
  });

  it("each player's last move, from the schedule: its board and ply (a row's tap shows the position after it)", () => {
    const m = at([["e2e4", "e7e5"], ["d2d4", "d7d5"], ["c2c4", "c7c5"]]);
    expect(relayMover(m, 2, 0)).toBe("a0");
    expect(relayMover(m, 0, 0)).toBe("a1");
    expect(relayMover(m, 1, 1)).toBe("a2");
    expect(relayMover(m, 1, 0)).toBe("b0");
    const last = lastMovesBy(m);
    expect(last.get("a0")).toEqual({ board: 2, ply: 0 });
    expect(last.get("b2")).toEqual({ board: 0, ply: 1 });
    expect(last.get("a3")).toBeUndefined();
  });
});

describe("name tags on the board: the final's and the reveal's (Dec 23)", () => {
  /** The smallest board (a 320 x 568 phone's), a small phone's, and a computer's. */
  const BOARDS = [180, 244, 640];
  const ROW = 14;
  const name = (x: number, y: number, w = 118, rows = 1): NameTagBox => ({ x, y, w, h: rows * ROW + rows - 1 });
  const apart = (tags: NameTagBox[], board: number) => {
    const at = placeNameTags(tags, board);
    at.forEach((a, i) => {
      const t = tags[i]!;
      expect(a.left >= 0 && a.left + t.w <= board && a.top >= 0 && a.top + t.h <= board, `tag ${i} on a ${board} px board`).toBe(true);
      at.slice(0, i).forEach((b, j) => {
        const o = tags[j]!;
        expect(a.left < b.left + o.w && b.left < a.left + t.w && a.top < b.top + o.h && b.top < a.top + t.h, `tags ${j} and ${i} on a ${board} px board`).toBe(false);
      });
    });
    return at;
  };

  it("alone, a tag is centered over its square's top edge, 7 px into it, and held inside the board at its edges", () => {
    expect(placeNameTags([name(3, 4, 40)], 240)).toEqual([{ left: 85, top: 113 }]);
    expect(placeNameTags([name(0, 0)], 240)).toEqual([{ left: 0, top: 0 }]);
    expect(placeNameTags([name(7, 7)], 240)).toEqual([{ left: 122, top: 203 }]);
  });

  it("no two overlap and all are on the board, for up to five 16-letter names wherever they land", () => {
    const groups = [[1, 1, 1, 1, 1], [2, 1, 1, 1], [2, 2, 1], [3, 2], [3, 1, 1], [4, 1], [5]];
    let seed = 7;
    const pick = (n: number) => (seed = (seed * 1103515245 + 12345) % 2147483648) % n;
    for (const board of BOARDS)
      for (const rows of groups)
        for (let x = 0; x < 8; x++)
          for (let y = 0; y < 8; y++) {
            apart(rows.map((r, i) => name(Math.min(7, x + (i % 3)), Math.min(7, y + (i >> 1)), 118, r)), board);
            apart(rows.map((r) => name(pick(8), pick(8), 118, r)), board);
          }
  });

  it("a tag in the way sends the next one up, not down over its square, and a new pick never moves those before it", () => {
    const [first, second] = [name(3, 4), name(4, 4)];
    const at = placeNameTags([first, second], 244);
    expect(at[1]!.top).toBe(at[0]!.top - ROW - 1);
    expect(placeNameTags([first, second, name(3, 3), name(4, 4, 60, 2)], 244).slice(0, 2)).toEqual(at);
  });

  it("a tag a little in the way of the next one's end slides it sideways, on the same row", () => {
    const at = placeNameTags([name(2, 4, 70), name(4, 4, 70)], 244);
    expect(at[1]).toEqual({ left: at[0]!.left + 71, top: at[0]!.top });
  });
});

it("the waiting room seats you first, then your party, then everyone else as they came (Dec 30)", () => {
  const p = (id: string, partyId: string | null) => ({ id, partyId });
  const people = [p("s1", "X"), p("ann", "A"), p("s2", null), p("me", "A"), p("bo", "A")];
  expect(waitingOrder(people, "me", "A").map((q) => q.id)).toEqual(["me", "ann", "bo", "s1", "s2"]);
  // Nobody's party but yours counts, and no party of nobody.
  expect(waitingOrder(people, "s2", null).map((q) => q.id)).toEqual(["s2", "s1", "ann", "me", "bo"]);
});
