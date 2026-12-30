import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_SETTINGS, WAKE } from "@chessroyale/core";
import { START_FEN, legalMoves } from "@chessroyale/chess";
import { DUEL_PING } from "@chessroyale/chess/duel";
import { NetMatch } from "../src/net.ts";
import { SquadsClient } from "../src/squads.ts";

/**
 * A page shown again after a phone's sleep, in a live 50 v 50 (raids too) and Squads (Dec 30; link.ts `woke`): what waited out the sleep never
 * sets the clock, the match is asked for afresh with nothing lost, and no quick reconnect shows "Reconnecting…".
 */
type Sock = { url: string; readyState: number; sent: any[]; closed: boolean; onopen: (() => void) | null; onmessage: ((e: { data: string }) => void) | null; onclose: ((e: { code: number }) => void) | null };
const made: Sock[] = [];
let heardPage: (() => void)[] = [];
const doc = { visibilityState: "visible", hasFocus: () => true, querySelector: () => null, addEventListener: (t: string, f: () => void) => void (t === "visibilitychange" && heardPage.push(f)), removeEventListener: (_: string, f: () => void) => void (heardPage = heardPage.filter((x) => x !== f)) };

beforeEach(() => {
  made.length = 0;
  heardPage = [];
  doc.visibilityState = "visible";
  const kept = new Map<string, string>();
  vi.stubGlobal(
    "WebSocket",
    class {
      static CONNECTING = 0;
      static OPEN = 1;
      readyState = 0;
      sent: any[] = [];
      closed = false;
      constructor(readonly url: string) {
        made.push(this as never);
      }
      send(m: string) {
        if (m !== DUEL_PING) this.sent.push(JSON.parse(m));
      }
      close() {
        this.readyState = 3;
        this.closed = true;
      }
    },
  );
  vi.stubGlobal("location", { protocol: "https:", host: "hunchess.test", search: "", origin: "https://hunchess.test" });
  vi.stubGlobal("document", doc);
  vi.stubGlobal("window", { addEventListener() {}, removeEventListener() {} });
  vi.stubGlobal("matchMedia", () => ({ matches: false }));
  vi.stubGlobal("localStorage", { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v), removeItem: (k: string) => void kept.delete(k) });
  vi.stubGlobal("fetch", vi.fn(async () => new Response("{}", { status: 503 })));
  vi.useFakeTimers({ now: 1_000_000_000, toFake: ["Date", "performance", "setTimeout", "clearTimeout", "setInterval", "clearInterval"] });
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

const pass = (ms: number) => vi.advanceTimersByTime(ms);
const page = (v: "hidden" | "visible") => {
  doc.visibilityState = v;
  for (const f of [...heardPage]) f();
};
/** The phone sleeps: its clock goes on, the page's steady one (and its timers) stand still. */
const sleep = (ms: number) => vi.setSystemTime(Date.now() + ms);
/** The server's clock is 7 s ahead of this device's; a message takes 40 ms. */
const AHEAD = 7_000;
const say = (ws: Sock, m: object, late = 40) => ws.onmessage!({ data: JSON.stringify({ ...m, now: Date.now() + AHEAD - late }) });
const opens = (ws: Sock) => {
  ws.readyState = 1;
  ws.onopen!();
};
const cut = (ws: Sock) => {
  ws.readyState = 3;
  ws.onclose!({ code: 1006 });
};

const standing = (id: string, team: "w" | "b") => ({ id, name: id, team, out: false, points: 0, stageScore: 0, avg: 0, bankMs: 60_000, avgThinkMs: 0, rating: null, powerUps: 1, powerUpsUsed: 0, practice: false, isBot: false, placement: null });
const board = { id: 0, fen: START_FEN, lastMove: null, openingName: "", generation: 0, ply: 0, recent: [], recentFrom: START_FEN, history: [] };
const lobby = { t: "lobby", players: [], hostId: "p2", started: true, settings: DEFAULT_SETTINGS };
/** A turn of yours that ends at `ends` by this device's clock. */
const round = (key: string, ends: number, more: object = {}) => ({ t: "round", key, stage: 1, round: 0, startsAt: ends + AHEAD - 20_000, deadline: ends + AHEAD, board, standings: [standing("me", "w"), standing("p2", "b")], cutoff: null, alive: true, botsDoneIn: {}, slots: [], moveClock: 20, increment: 0, ...more });
const welcome = { t: "welcome", playerId: "me", token: "tok", code: "ABCDE" };

/** In a live 50 v 50, your turn ending in 15 s. */
function inMatch() {
  const m = new NetMatch("ABCDE", "Ann", async () => []);
  m.connect();
  const ws = made[0]!;
  opens(ws);
  say(ws, welcome);
  say(ws, lobby);
  const ends = Date.now() + 15_000;
  say(ws, round("k1", ends));
  return { m, ws, ends };
}
const deadline = (m: NetMatch) => (m.phase as { deadline: number }).deadline;

describe("back on the page of a live 50 v 50 after a sleep (Dec 30)", () => {
  it("a message that waited out the sleep, the page's steady clock stopped meanwhile, never sets the clock: before the page is shown, just after, or later while the fresh word is awaited", () => {
    for (const [at, when] of [[-1, "still hidden"], [0, "just shown"], [3_000, "3 s after"]] as const) {
      made.length = 0;
      heardPage = [];
      doc.visibilityState = "visible";
      const { m, ws } = inMatch();
      page("hidden");
      sleep(12_000);
      const ends = Date.now() + 5_000;
      if (at >= 0) page("visible");
      if (at > 0) pass(at);
      // (Said 9 s ago.)
      say(ws, round("k2", ends), 9_000);
      expect(Math.abs(deadline(m) - ends), `${when}: ms off`).toBeLessThanOrEqual(50);
      m.dispose();
    }
  });

  it("asks for the turn on a second socket and swaps at its welcome: no drop, nothing said to the old one lost, what the page had kept, drawn once", () => {
    const { m, ws } = inMatch();
    const x = m as any;
    x.hint = [{ move: "e2e4" }];
    x.lookAways.count = 2;
    say(ws, { t: "strike", key: "k1", calls: 1, needed: 3 });
    const was = m.phase as any;
    page("hidden");
    sleep(6_000);
    page("visible");
    expect(made.length).toBe(2);
    const next = made[1]!;
    expect([m.reconnecting, ws.closed]).toEqual([false, false]);
    opens(next);
    expect(next.sent).toEqual([expect.objectContaining({ t: "hello", token: "tok", awake: true })]);
    x.send({ t: "chatPrefs", off: true });
    expect(ws.sent.at(-1)).toMatchObject({ t: "chatPrefs" });
    let drawn = 0;
    m.subscribe(() => drawn++);
    pass(200);
    drawn = 0;
    say(next, welcome, 160);
    say(next, lobby, 160);
    say(next, { ...round("k1", was.deadline - 0), startsAt: was.startsAt + AHEAD - 40, deadline: was.deadline + AHEAD - 40, back: { moved: [] } }, 160);
    expect([ws.closed, ws.onclose, m.reconnecting]).toEqual([true, null, false]);
    pass(WAKE.settleMs);
    expect(drawn).toBe(1);
    // (To the ms: the kept clock holds over a slower answer, so no bar or pose starts over.)
    expect(m.phase).toMatchObject({ kind: "play", deadline: was.deadline, startsAt: was.startsAt, strike: { calls: 1, needed: 3 } });
    expect(m.hint).toEqual([{ move: "e2e4" }]);
    // (Fair play: the two before and this one.)
    expect(x.lookAways.peek()).toBe(3);
    // The new socket is the match's now: a pick goes there, and its drop is known.
    x.send({ t: "pick", key: "k1", move: "e2e4" });
    expect(next.sent.at(-1)).toMatchObject({ t: "pick" });
    pass(2_000);
    cut(next);
    expect(m.reconnecting).toBe(true);
    m.dispose();
  });

  it("a raid, a power-up's moves on screen and his strike in progress: the same moves, the same strike at the same moment, the clock it held", () => {
    const { m, ws } = inMatch();
    const now = Date.now();
    const strike = { t: "strike", key: "k1", calls: 3, needed: 3, at: now + AHEAD, until: now + AHEAD + 12_000, deadline: now + AHEAD + 27_000, charges: 1 };
    say(ws, strike);
    const was = { ...(m.phase as object) };
    const hint = ((m as any).hint = [{ move: "e2e4" }]);
    page("hidden");
    sleep(6_000);
    page("visible");
    const next = made[1]!;
    opens(next);
    const seen: unknown[] = [];
    m.subscribe(() => seen.push(m.phase));
    say(next, welcome, 90);
    say(next, round("k1", now + 15_000), 90);
    say(next, strike, 90);
    pass(WAKE.settleMs);
    expect(seen.length).toBe(1);
    expect(seen[0]).toMatchObject({ kind: "play", strike: (was as any).strike, deadline: (was as any).deadline });
    expect((m as any).hint).toBe(hint);
    m.dispose();
  });

  it("asleep again before the answer came: the answer that waited out the second sleep doesn't set the clock back", () => {
    const { m } = inMatch();
    page("hidden");
    sleep(12_000);
    page("visible");
    const next = made[1]!;
    opens(next);
    pass(150);
    page("hidden");
    const ends = Date.now() + 9_000;
    sleep(20_000);
    page("visible");
    for (const msg of [welcome, lobby, round("k2", ends)]) say(next, msg, 20_000);
    expect(Math.abs(deadline(m) - ends)).toBeLessThanOrEqual(50);
    m.dispose();
  });

  it("the turn told again: the bots whose time to move passed during the sleep are marked at once", () => {
    const { m, ws, ends } = inMatch();
    const bots = { botsDoneIn: { a: 4_000, b: 6_000, c: 30_000 } };
    say(ws, round("k2", ends, bots));
    page("hidden");
    sleep(12_000);
    page("visible");
    opens(made[1]!);
    say(made[1]!, welcome);
    say(made[1]!, round("k2", ends, bots));
    pass(1);
    expect(["a", "b", "c"].map((id) => (m as any).progress.done.has(id))).toEqual([true, true, false]);
    m.dispose();
  });

  it("the old socket answers too, as the real server has it: a party's pick changed while the new one was being made stays", () => {
    const { m, ws, ends } = inMatch();
    const x = m as any;
    x.party = { members: [] };
    x.myPick = "e2e4";
    page("hidden");
    sleep(6_000);
    page("visible");
    opens(made[1]!);
    x.myPick = "d2d4";
    x.pickHeard = false;
    const back = { back: { moved: ["me"], pick: "e2e4" } };
    for (const sock of [ws, ws, made[1]!]) {
      say(sock, welcome);
      say(sock, round("k1", ends, back));
    }
    expect(x.myPick).toBe("d2d4");
    m.dispose();
  });

  it("a host asked again for what it's still working out does it once; asked later, or once it's done, it does it again", async () => {
    const { m, ws } = inMatch();
    const x = m as any;
    let done = () => {};
    const work = (x.hostBoss = vi.fn(() => new Promise<void>((ok) => (done = ok))));
    const ask = (key: string) => say(ws, { t: "bossRequest", key, fen: START_FEN, elo: 1500, nodes: 1000 });
    for (let i = 0; i < 3; i++) ask("b1");
    expect(work).toHaveBeenCalledTimes(1);
    ask("b2");
    expect(work).toHaveBeenCalledTimes(2);
    done();
    await vi.waitFor(() => (ask("b2"), expect(work).toHaveBeenCalledTimes(3)));
    // (An engine that hangs: the ask after a while is heard.)
    pass(WAKE.sameWorkMs + 1);
    ask("b1");
    expect(work).toHaveBeenCalledTimes(4);
    m.dispose();
  });

  it("the Hidden Boss's four boards: your clock is right though its turn came in the sleep, a move on its way stays and goes again, a bot's move is worked out once", () => {
    const { m, ws } = inMatch();
    const x = m as any;
    const work = (x.hostPhase2 = vi.fn(() => new Promise<void>(() => {})));
    const four = (turnAt: number) => {
      const s = turnAt + AHEAD;
      const boards = [0, 1, 2, 3].map((id) => ({ id, player: id === 0 ? "me" : `b${id}`, name: "", number: id, fen: START_FEN, lastMove: null, history: [], bases: [{ ply: 0, fen: START_FEN }], bankMs: 120_000, turnAt: s, result: null }));
      return { t: "phase2", p2: { key: "p2", cutAt: s - 90_000, at: s - 90_000, clocksAt: s - 1_000, from: START_FEN, boards, slow: 0, lastSlow: null, ultAt: null } };
    };
    const ask = { t: "phase2Ask", id: "w1", fen: START_FEN, elo: 1500, nodes: 1000, moveMs: 500 };
    say(ws, four(Date.now() - 100));
    say(ws, ask);
    page("hidden");
    sleep(12_000);
    const turnAt = Date.now() - 9_000;
    page("visible");
    say(ws, four(turnAt), 9_000);
    expect(Math.abs(m.simul!.boards[0]!.turnAt! - turnAt)).toBeLessThanOrEqual(50);
    const move = legalMoves(START_FEN)[0]!;
    x.phase2.move(0, move);
    opens(made[1]!);
    // (The server hadn't heard it: its word is the board before it.)
    for (const msg of [welcome, lobby, four(turnAt), ask]) say(made[1]!, msg);
    expect(m.simul!.boards[0]!.history).toEqual([move]);
    expect(made[1]!.sent.filter((s) => s.t === "phase2Move")).toEqual([expect.objectContaining({ board: 0, move, ply: 0 })]);
    expect(work).toHaveBeenCalledTimes(1);
    expect(m.reconnecting).toBe(false);
    m.dispose();
  });

  it("a judge's answer lost as the link dropped, its other work still under way: asked again, it's worked out and said again", async () => {
    const { m, ws } = inMatch();
    const x = m as any;
    const deep = vi.fn(() => new Promise(() => {}));
    x.engines = async () => [{ scoreMovesAt: deep }];
    x.top.get = async () => [{ move: "e2e4", expected: 0.5 }];
    const job = { fen: START_FEN, picks: ["e2e4"], bots: [], seed: 1, rules: { botCandidateMoves: 1 } };
    const ask = { t: "judge", key: "k1", jobs: [{ ...job, id: "j1" }, { ...job, id: "j2", again: ["e2e4"], recheck: { recheckNodes: 1 } }] };
    ws.readyState = 3;
    say(ws, ask);
    await vi.waitFor(() => expect(deep).toHaveBeenCalledTimes(1));
    ws.onclose!({ code: 1006 });
    pass(2_000);
    const next = made[1]!;
    opens(next);
    say(next, welcome);
    say(next, ask);
    await vi.waitFor(() => expect(next.sent.filter((s) => s.t === "judged")).toEqual([expect.objectContaining({ id: "j1" })]));
    m.dispose();
  });

  it("a pick the old socket never delivered goes again on the new one", () => {
    const { m } = inMatch();
    page("hidden");
    sleep(6_000);
    page("visible");
    m.submit("e2e4");
    const next = made[1]!;
    opens(next);
    say(next, welcome);
    say(next, round("k1", Date.now() + 9_000, { back: { moved: [] } }));
    expect(next.sent.filter((s) => s.t === "pick")).toEqual([expect.objectContaining({ key: "k1", move: "e2e4" })]);
    expect(m.phase).toMatchObject({ kind: "scoring", move: "e2e4" });
    m.dispose();
  });

  it("this device's clock set during the sleep: the fresh word sets it right, a turn on screen too", () => {
    const { m } = inMatch();
    page("hidden");
    // (Really 6 s; the device's clock went 5 minutes further, so the server's is behind it now.)
    sleep(6_000 + 300_000);
    page("visible");
    const next = made[1]!;
    opens(next);
    const now = Date.now();
    const say5 = (o: object) => next.onmessage!({ data: JSON.stringify({ ...o, now: now + AHEAD - 300_000 - 40 }) });
    say5(welcome);
    say5({ ...round("k1", 0), startsAt: now + AHEAD - 300_000 - 11_000, deadline: now + AHEAD - 300_000 + 9_000 });
    expect(Math.abs(deadline(m) - (now + 9_000))).toBeLessThanOrEqual(50);
    m.dispose();
  });

  it("coming and going makes one socket at a time; a short look away, a lobby still waiting and a finished match ask for nothing", () => {
    const { m, ws } = inMatch();
    for (let i = 0; i < 10; i++) {
      page("hidden");
      sleep(6_000);
      page("visible");
    }
    expect(made.length).toBe(2);
    opens(made[1]!);
    say(made[1]!, welcome);
    page("hidden");
    sleep(WAKE.awayMs - 500);
    page("visible");
    expect(made.length).toBe(2);
    for (const set of [() => void ((m as any).started = false), () => void Object.assign(m, { started: true, phase: { kind: "results" } })]) {
      set();
      page("hidden");
      sleep(20_000);
      page("visible");
      expect(made.length).toBe(2);
    }
    expect(ws.closed).toBe(true);
    m.dispose();
  });

  it("the new one never answered: put down after a while, the old one goes on; the old one gone meanwhile, a try as ever", () => {
    const a = inMatch();
    page("hidden");
    sleep(6_000);
    page("visible");
    cut(made[1]!);
    expect([a.ws.closed, a.m.reconnecting]).toEqual([false, false]);
    say(a.ws, round("k2", Date.now() + 15_000));
    expect((a.m as any).key).toBe("k2");
    page("hidden");
    sleep(6_000);
    page("visible");
    expect(made.length).toBe(3);
    cut(a.ws);
    pass(1_000);
    // (Still just the one being made.)
    expect(made.length).toBe(3);
    cut(made[2]!);
    expect(made.length).toBe(4);
    opens(made[3]!);
    say(made[3]!, welcome);
    expect(a.m.reconnecting).toBe(false);
    a.m.dispose();
  });

  it("\"Reconnecting…\" never shows for a drop met on waking until WAKE.quietMs; then it does, and it's drawn", () => {
    for (const drop of ["hidden", "shown"] as const) {
      made.length = 0;
      heardPage = [];
      doc.visibilityState = "visible";
      const { m, ws } = inMatch();
      pass(3_000);
      page("hidden");
      if (drop === "hidden") cut(ws);
      expect(m.reconnecting).toBe(false);
      sleep(6_000);
      page("visible");
      if (drop === "shown") cut(ws);
      pass(WAKE.quietMs - 100);
      expect(m.reconnecting, drop).toBe(false);
      const said: boolean[] = [];
      m.subscribe(() => said.push(m.reconnecting));
      pass(200);
      expect(m.reconnecting, drop).toBe(true);
      expect(said.at(-1)).toBe(true);
      m.dispose();
    }
    // (A drop with the page on screen says so at once, as ever; and still says so if you look away and back.)
    made.length = 0;
    heardPage = [];
    const { m, ws } = inMatch();
    pass(3_000);
    cut(ws);
    expect(m.reconnecting).toBe(true);
    page("hidden");
    page("visible");
    expect(m.reconnecting).toBe(true);
    m.dispose();
  });
});

describe("back on the page of a Squads match after a sleep (Dec 30)", () => {
  const team = { id: 0, seats: ["me"], players: [{ id: "me", name: "Ann", isBot: false }] };
  const net = (phase: string) => ({ t: "lobby", lobby: { code: "ABCDE", phase, fillAt: null, filledAt: null, players: team.players, squads: [team], bracket: [], clocks: [], wallets: [] } });
  const inSquads = (phase = "bracket") => {
    const c = new SquadsClient("ABCDE");
    c.connect();
    const ws = made[0]!;
    opens(ws);
    say(ws, { ...welcome, v: 1, test: false });
    say(ws, net(phase));
    return { c, ws };
  };
  const vote = (ends: number) => ({ t: "vote", vote: { key: "v1", index: 0, id: "mode", count: 3, startsAt: ends + AHEAD - 10_000, until: ends + AHEAD, votes: [], result: null } });

  it("asks once with \"sync\" on the same socket; what waited out the sleep doesn't set the clock, the answer does", () => {
    const { c, ws } = inSquads("vote");
    page("hidden");
    sleep(12_000);
    page("visible");
    page("hidden");
    sleep(12_000);
    page("visible");
    expect(ws.sent.filter((s) => s.t === "sync").length).toBe(1);
    expect(made.length).toBe(1);
    pass(4_000);
    const ends = Date.now() + 5_000;
    say(ws, vote(ends), 9_000);
    expect(Math.abs(c.vote!.until - ends)).toBeLessThanOrEqual(50);
    say(ws, { ...welcome, v: 1, test: false }, 300);
    say(ws, vote(ends), 300);
    expect(Math.abs(c.vote!.until - ends)).toBeLessThanOrEqual(50);
    expect(c.reconnecting).toBe(false);
    c.dispose();
  });

  it("asleep again before the answer came, or offline just after waking with the device's clock set meanwhile: right in both", () => {
    const { c, ws } = inSquads("vote");
    const hi = { ...welcome, v: 1, test: false };
    page("hidden");
    sleep(12_000);
    page("visible");
    pass(150);
    page("hidden");
    let ends = Date.now() + 9_000;
    sleep(20_000);
    page("visible");
    say(ws, hi, 20_000);
    say(ws, vote(ends), 20_000);
    expect(Math.abs(c.vote!.until - ends), "asleep again").toBeLessThanOrEqual(50);
    pass(2_000);
    page("hidden");
    sleep(6_000);
    page("visible");
    cut(ws);
    pass(6_000);
    sleep(8_000);
    pass(6_000);
    const last = made.at(-1)!;
    opens(last);
    say(last, hi, 8_040);
    ends = Date.now() + 5_000;
    say(last, vote(ends - 8_000), 8_040);
    expect(Math.abs(c.vote!.until - ends), "clock set while offline").toBeLessThanOrEqual(50);
    c.dispose();
  });

  it("a lobby still waiting, a finished one and your squad's own end ask for nothing", () => {
    for (const phase of ["waiting", "results", "placed"]) {
      made.length = 0;
      heardPage = [];
      const { c, ws } = inSquads(phase === "placed" ? "bracket" : phase);
      if (phase === "placed") c.placed = {} as never;
      page("hidden");
      sleep(12_000);
      page("visible");
      expect(ws.sent.filter((s) => s.t === "sync"), phase).toEqual([]);
      c.dispose();
    }
  });
});
