import { afterEach, describe, expect, it, vi } from "vitest";
import { deserialize, serialize } from "node:v8";
import { modeSettings, mulberry32 } from "@chessroyale/core";
import { legalMoves } from "@chessroyale/chess";
import type { LobbyRecord, Outgoing } from "../src/lobby.ts";

vi.mock("../src/engine.ts", () => ({ SERVER_RECHECK_NODES: 2_000_000, serverRecheck: async () => null, serverScoreAt: async () => null, warmEngine: async () => false }));
import { Lobby } from "../src/lobby-do.ts";
import { messageTexts } from "../src/lobby.ts";

/**
 * A vote stored once, a message written once (Dec 22; docs/decisions/2026-12-22-crowd-one-copy.md). The real Lobby on a fake runtime whose
 * storage copies as the real one does (the structured clone: an object two keys share is stored once and comes back shared).
 */
type Msg = { t: string; now: number; [k: string]: any };
class FakeSocket {
  sent: Msg[] = [];
  closed = false;
  private attachment: unknown = null;
  constructor(readonly name: string) {}
  serializeAttachment(a: unknown) {
    this.attachment = JSON.parse(JSON.stringify(a));
  }
  deserializeAttachment() {
    return this.attachment;
  }
  send(text: string) {
    if (this.closed) throw new TypeError("Can't call WebSocket send() after close().");
    this.sent.push(JSON.parse(text));
  }
  close() {
    this.closed = true;
  }
  take(t?: string) {
    const out = this.sent.splice(0);
    return t ? out.filter((m) => m.t === t) : out;
  }
}

async function room(names: string[], env: object = {}) {
  vi.useFakeTimers({ now: 1_700_000_000_000, toFake: ["Date"] });
  // (The teams, the bots and the opening are drawn at random: the same each run, with two or more people on the side to move.)
  vi.spyOn(Math, "random").mockImplementation(mulberry32(5));
  const store = new Map<string, Buffer>();
  const sockets: FakeSocket[] = [];
  let alarmAt: number | null = null;
  let loading: Promise<unknown> = Promise.resolve();
  const ctx = {
    storage: {
      get: async (k: string) => (store.has(k) ? deserialize(store.get(k)!) : undefined),
      list: async () => new Map(),
      put: async (k: string | Record<string, unknown>, v?: unknown) => {
        for (const [key, val] of Object.entries(typeof k === "string" ? { [k]: v } : k)) store.set(key, serialize(val));
      },
      setAlarm: async (t: number) => void (alarmAt = t),
      deleteAlarm: async () => void (alarmAt = null),
      deleteAll: async () => store.clear(),
    },
    // (A closed socket is no longer listed, as on the real runtime.)
    getWebSockets: () => sockets.filter((s) => !s.closed),
    acceptWebSocket: (ws: FakeSocket) => void sockets.push(ws),
    waitUntil: (p: Promise<unknown>) => void p.catch(() => undefined),
    blockConcurrencyWhile: (fn: () => Promise<unknown>) => (loading = fn()),
  };
  const boot = async () => {
    const l = new Lobby(ctx as unknown as DurableObjectState, env as never);
    await loading;
    return l;
  };
  let lobby = await boot();
  await lobby.create("COPYS", JSON.parse(JSON.stringify(modeSettings("crowd", { augments: true }))) as LobbyRecord["overrides"]);
  const send = (ws: FakeSocket, msg: object) => lobby.webSocketMessage(ws as unknown as WebSocket, JSON.stringify(msg));
  const tokens = new Map<string, string>();
  /** A socket opened and its hello said (`as`: back to that person's seat). */
  const join = async (name: string, as?: string, mark: object = {}) => {
    const ws = new FakeSocket(name);
    ws.serializeAttachment(mark);
    sockets.push(ws);
    await send(ws, { t: "hello", name, device: "computer", ...(as ? { token: tokens.get(as) } : {}) });
    const welcome = ws.sent.find((m) => m.t === "welcome");
    if (!as && welcome) tokens.set(name, welcome.token as string);
    return ws;
  };
  const drop = async (ws: FakeSocket) => {
    ws.closed = true;
    await lobby.webSocketClose(ws as unknown as WebSocket);
  };
  const people: FakeSocket[] = [];
  for (const n of names) people.push(await join(n));
  const read = <T>(k: string) => deserialize(store.get(k)!) as T;
  const tick = async () => {
    if (alarmAt === null) return;
    vi.setSystemTime(Math.max(Date.now(), alarmAt) + 1);
    await lobby.alarm();
  };
  const until = async (phase: string) => {
    for (let i = 0; i < 200 && read<LobbyRecord>("lobby").phase !== phase; i++) await tick();
    expect(read<LobbyRecord>("lobby").phase).toBe(phase);
  };
  await send(people[0]!, { t: "start" });
  return { store, read, people, send, join, drop, until, tick, clear: () => sockets.forEach((s) => s.take()), restart: async () => void (lobby = await boot()), sockets, size: (k: string) => store.get(k)!.length };
}
const vote = (ws: FakeSocket) => [...ws.sent].reverse().find((m) => m.t === "vote")!.vote as { key: string; votes: { playerId: string; option: number }[]; result: number | null };
const cast = (key: string, option: number) => ({ t: "vote", key, option });
const NAMES = ["Ann", "Bo", "Cy", "Di", "Ed", "Flo"];

describe("a vote stored once, a message written once (Dec 22)", () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("the text of a message is written once for everyone it goes to in a row, and never sent old", () => {
    const textOf = messageTexts();
    let written = 0;
    const msg = { t: "moved", key: "k", get playerId() { written++; return "p1"; } } as unknown as Outgoing;
    expect(JSON.parse(textOf(msg, 5))).toEqual({ t: "moved", key: "k", playerId: "p1", now: 5 });
    for (let i = 0; i < 99; i++) textOf(msg, 5);
    expect(written, "100 people, one writing").toBe(1);
    expect(JSON.parse(textOf(msg, 6)).now, "the clock moved: written again with the new time").toBe(6);
    const other = { t: "moved", key: "k", playerId: "p2" } as Outgoing;
    expect(JSON.parse(textOf(other, 6)).playerId).toBe("p2");
    // (Only the last message is kept: one sent again after another is written again, as it is by then.)
    const vote = { t: "locked", key: "a" } as Outgoing & { key: string };
    textOf(vote, 6);
    textOf(other, 6);
    vote.key = "b";
    expect(JSON.parse(textOf(vote, 6)).key).toBe("b");
  });

  it("a vote keeps one copy for everyone's reconnect, however many are here, and everyone is told of it once", async () => {
    const t = await room(NAMES);
    await t.until("vote");
    const key = vote(t.people[0]!).key;
    t.clear();
    await t.send(t.people[1]!, cast(key, 0));
    for (const p of t.people) expect(p.take().map((m) => [m.t, m.option]), p.name).toEqual([["voteCast", 0]]);
    const last = t.read<LobbyRecord["last"]>("last");
    expect(Object.keys(last)).toHaveLength(NAMES.length);
    expect(new Set(Object.values(last)).size, "one message, shared").toBe(1);
    expect(t.size("last")).toBeLessThan(serialize(Object.values(last)[0]).length + 40 * NAMES.length);
  });

  it("a match begun before the deploy: what the old version stored (a copy each) is read, and what the new one stores reads the same", async () => {
    const t = await room(NAMES);
    await t.until("vote");
    const key = vote(t.people[0]!).key;
    await t.send(t.people[1]!, cast(key, 0));
    // As the old version stored it: a message of their own for each person.
    const shared = t.read<LobbyRecord["last"]>("last");
    const copies = Object.fromEntries(Object.entries(shared).map(([id, m]) => [id, structuredClone(m)]));
    expect(copies, "the same entries, message for message").toEqual(shared);
    t.store.set("last", serialize(copies));
    await t.restart();
    // Someone back mid-vote gets the vote with every vote so far; the vote goes on.
    await t.drop(t.people[2]!);
    const cy = await t.join("Cy", "Cy");
    expect(vote(cy).votes.find((v) => v.playerId === "p2")).toMatchObject({ option: 0 });
    t.clear();
    await t.send(t.people[3]!, cast(key, 1));
    expect(cy.take("voteCast")).toHaveLength(1);
    expect(new Set(Object.values(t.read<LobbyRecord["last"]>("last"))).size).toBe(1);
    // And what this version stored, read after a restart: both votes.
    await t.restart();
    const again = await t.join("Di", "Di");
    expect(vote(again).votes.filter((v) => ["p2", "p4"].includes(v.playerId)).map((v) => v.option).sort()).toEqual([0, 1]);
  });

  it("joining, a second tab, a drop and a return: each open socket gets each message once", async () => {
    const t = await room(NAMES);
    await t.until("vote");
    const key = vote(t.people[0]!).key;
    t.clear();
    // A second tab of Ann's: its hello reaches it (it was no one's socket as the event began), once each.
    const tab = await t.join("Ann", "Ann");
    const got = tab.take().map((m) => m.t);
    for (const one of ["welcome", "vote", "lobby"]) expect(got.filter((x) => x === one), one).toHaveLength(1);
    t.clear();
    await t.send(t.people[1]!, cast(key, 0));
    for (const p of [...t.people, tab]) expect(p.take().map((m) => m.t), p.name).toEqual(["voteCast"]);
    await t.send(t.people[2]!, cast(key, 1));
    for (const p of [...t.people, tab]) expect(p.take().map((m) => m.t), p.name).toEqual(["voteCast"]);
    // One tab closed: Ann is still here, and nobody is told anything.
    await t.drop(t.people[0]!);
    expect(t.read<LobbyRecord>("lobby").humans.find((h) => h.id === "p1")!.connected).toBe(true);
    expect(tab.sent).toEqual([]);
    // The other right after it, no event between (so a list kept from before still has the closed tab): she's away, and the rest are told once.
    await t.drop(tab);
    expect(t.read<LobbyRecord>("lobby").humans.find((h) => h.id === "p1")!.connected).toBe(false);
    for (const p of t.people.slice(1)) expect(p.take().map((m) => m.t), p.name).toEqual(["lobby"]);
    // Back on a new socket.
    const back = await t.join("Ann", "Ann");
    expect(vote(back).votes.filter((v) => ["p2", "p3"].includes(v.playerId))).toHaveLength(2);
    t.clear();
    await t.send(t.people[3]!, cast(key, 0));
    for (const p of [...t.people.slice(1), back]) expect(p.take().map((m) => m.t), p.name).toEqual(["voteCast"]);
    expect(t.people[0]!.sent).toEqual([]);
  });

  it("a resident refused mid-match: nothing more reaches its socket, its seat's other tab still gets each message once", async () => {
    const env: Record<string, string> = {};
    const t = await room(NAMES, env);
    await t.until("vote");
    const key = vote(t.people[0]!).key;
    const one = await t.join("Flo", "Flo", { resident: true });
    env.PAUSE_RESIDENTS = "1";
    t.clear();
    await t.send(one, cast(key, 0));
    expect(one.take().map((m) => m.t)).toEqual(["error"]);
    await t.send(t.people[1]!, cast(key, 1));
    expect(one.sent).toEqual([]);
    for (const p of t.people) expect(p.take().map((m) => m.t), p.name).toEqual(["voteCast"]);
  });

  it("who sees the picks doesn't change: the side to move sees them only once it has picked", async () => {
    const t = await room(NAMES);
    await t.until("play");
    const key = t.read<LobbyRecord>("lobby").round!.key;
    const round = (p: FakeSocket) => [...p.sent].reverse().find((m) => m.t === "round")!;
    const playing = t.people.filter((p) => round(p).board && !round(p).watching);
    const watching = t.people.filter((p) => !playing.includes(p));
    expect(playing.length).toBeGreaterThan(1);
    expect(watching.length).toBeGreaterThan(0);
    vi.setSystemTime(Math.max(Date.now(), round(playing[0]!).startsAt) + 1000);
    const fen = round(playing[0]!).board.fen as string;
    t.clear();
    await t.send(playing[0]!, { t: "pick", key, move: legalMoves(fen)[0] });
    for (const p of [playing[0]!, ...watching]) expect(p.take().map((m) => m.t), p.name).toEqual(["moved", "tally"]);
    for (const p of playing.slice(1)) expect(p.take().map((m) => m.t), p.name).toEqual(["moved"]);
  });
});
