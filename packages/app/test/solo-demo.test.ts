import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_SETTINGS, RAID_SETTINGS, type Settings } from "@chessroyale/core";
import { sanLineToUci } from "@chessroyale/chess";
import { HUMAN, SoloMatch } from "../src/solo.ts";
import { clockLeft } from "../src/components/BossDock.tsx";
import type { SoloDemo } from "../src/solo-demo.ts";

/** An admin's profile: Maia would load for them, and their testing buttons would show. */
vi.mock("../src/account.ts", async (orig) => {
  const real = await orig<typeof import("../src/account.ts")>();
  return { ...real, account: () => ({ ...real.account(), profile: { admin: true } as never }) };
});

const MOVES = "e4 e5 Nf3 Nf6 Nxe5 Nxe4 Qe2 Nf6 Nc6+ Be7 Nxd8 Kxd8 d4 Re8 Be3 Nc6 c3 a6 Nd2 d6 Nf3 Bd7 Ng5 Rc8 Nxf7#".split(" ");
const boss = (id: string, patch: Partial<Settings> = {}) => ({ ...DEFAULT_SETTINGS, ...RAID_SETTINGS, bossId: id, bossFixedElo: 1600, ...patch }) as Settings;
const FLOOR = boss("hollow", { towerFloor: 9, bossIds: ["hollow", "grex"] });
// (The queen's capture is winning, so his meter fills by the danger rule and Lights Out comes after 7. d4.)
const demo = (patch: Partial<SoloDemo> = {}): SoloDemo => ({ moves: MOVES, seed: 4, expected: (ply) => (ply < 11 ? 0.62 : 0.95), ...patch });
/** Your scripted moves, in UCI. */
const MINE = ["e2e4", "g1f3", "f3e5", "d1e2", "e5c6", "c6d8", "d2d4", "c1e3", "c2c3", "b1d2", "d2f3", "f3g5", "g5f7"];

const asked: string[] = [];
beforeEach(() => {
  asked.length = 0;
  vi.useFakeTimers();
  vi.stubGlobal("location", { search: "" });
  vi.stubGlobal("fetch", (url: unknown) => (asked.push(`fetch ${String(url)}`), Promise.reject(new Error("offline"))));
  vi.stubGlobal("Worker", class { constructor(url: unknown) { asked.push(`worker ${String(url)}`); } postMessage() {} terminate() {} });
  vi.stubGlobal("WebSocket", class { constructor(url: unknown) { asked.push(`socket ${String(url)}`); } });
  vi.stubGlobal("navigator", { sendBeacon: (url: unknown) => (asked.push(`beacon ${String(url)}`), true) });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

/** Plays it to the end, your scripted move each turn; each phase kind it went through and the positions on your turns. */
async function play(m: SoloMatch) {
  const turns: string[] = [];
  let last = -1;
  for (let i = 0; i < 4000 && m.phase.kind !== "results"; i++) {
    const p = m.phase;
    if (p.kind === "play" && p.board.ply !== last) {
      last = p.board.ply;
      turns.push(p.board.fen);
      m.submit(m.scriptedMove);
    }
    // (Lights Out: every piece found, so he makes no extra move.)
    if (p.kind === "boss" && p.lights) for (const s of m.runner.state.boss!.powers!.lightsOut!.rounds[p.lights.rounds.filter((r) => r.endedAt !== undefined).length]?.answers ?? []) m.lightsTap(s);
    await vi.advanceTimersByTimeAsync(250);
  }
  return turns;
}

describe("SoloMatch's demo option (the tutorials' scripted battles)", () => {
  it.each([
    ["a lone boss", boss("hollow")],
    ["a tower floor of two", FLOOR],
  ])("%s plays its script to the end, the same every time, and asks nothing of an engine or the server", async (_name, settings) => {
    const run = async () => {
      const m = new SoloMatch([], "Ann", settings, false, false, demo());
      m.start();
      const turns = await play(m);
      return { m, turns };
    };
    const a = await run();
    expect(a.m.phase).toMatchObject({ kind: "results", bossResult: "crowd" });
    expect(a.m.moves.map((x) => x.move)).toEqual(MINE);
    expect(a.m.kept).toBeNull();
    expect((await run()).turns).toEqual(a.turns);
    expect(asked).toEqual([]);
  });

  it("holds each thing until the script lets it begin, takes only the scripted move, and keeps your clock still", async () => {
    const told: string[] = [];
    let go = () => {};
    const m = new SoloMatch([], "Ann", boss("hollow"), false, false, demo({ wait: (n) => (told.push(n), new Promise<void>((r) => (go = r))) }));
    m.start();
    await vi.advanceTimersByTimeAsync(60_000);
    expect(told).toEqual(["intro"]);
    go();
    await vi.advanceTimersByTimeAsync(60_000);
    expect(told).toEqual(["intro", "yours"]);
    go();
    await vi.advanceTimersByTimeAsync(20 * 60_000);
    if (m.phase.kind !== "play") throw new Error(m.phase.kind);
    // (Twenty minutes on, past the whole clock: still your move, the full time on it.)
    expect(clockLeft({ ...m.phase, frozen: m.phase.still }, Date.now())).toBe(m.phase.allowedMs);
    m.submit("a2a3");
    expect(m.phase.kind).toBe("play");
    m.submit("e2e4");
    await vi.advanceTimersByTimeAsync(60_000);
    expect(told).toEqual(["intro", "yours", "his"]);
    expect([m.engineMoveShown, m.winFormShown, m.scripted]).toEqual([false, false, true]);
    m.dispose();
  });

  it("rolls the Dice Block however long you read first, with none of that time off your clock", async () => {
    const m = new SoloMatch([], "Ann", { ...FLOOR, towerItems: [{ item: "dice-block", holder: HUMAN }] }, false, false, demo());
    m.start();
    for (let i = 0; i < 400 && m.phase.kind !== "play"; i++) await vi.advanceTimersByTimeAsync(250);
    const bank = m.you.bankMs;
    await vi.advanceTimersByTimeAsync(21_000);
    m.rollDice();
    expect(m.runner.state.towerItems?.[0]?.roll).toBeDefined();
    expect(m.you.bankMs).toBe(bank);
    m.dispose();
  });

  it("skips to a later ply at once, to the very battle played by hand", async () => {
    const at = async (from: number) => {
      const m = new SoloMatch([], "Ann", boss("hollow"), false, false, demo());
      if (from) await m.skipTo(from);
      m.start();
      for (let i = 0; i < 4000 && !(m.phase.kind === "play" && m.phase.board.fen.endsWith(" 6")); i++) {
        if (m.phase.kind === "play") m.submit(m.scriptedMove);
        await vi.advanceTimersByTimeAsync(250);
      }
      const { fen } = m.runner.boardOf(HUMAN)!;
      const out = { fen, dark: m.boss!.powers!.dark, rage: m.boss!.powers!.rage };
      m.dispose();
      return out;
    };
    expect(await at(10)).toEqual(await at(0));
    expect(asked).toEqual([]);
  });

  it("skips past Lights Out with every piece found: the script's own position, one move from mate", async () => {
    const m = new SoloMatch([], "Ann", boss("hollow"), false, false, demo());
    await m.skipTo(24);
    m.start();
    expect(m.runner.boardOf(HUMAN)!.history).toEqual(sanLineToUci(MOVES.slice(0, 24)));
    expect(m.scriptedMove).toBe("g5f7");
    m.dispose();
  });

  it("plays the script's own extra move when Lights Out is missed, from a battle skipped to just before it", async () => {
    const m = new SoloMatch([], "Ann", boss("hollow"), false, false, demo({ also: { "rnbkr3/ppppbppp/5n2/8/3P4/8/PPP1QPPP/RNB1KB1R b": "a7a6" } }));
    await m.skipTo(13);
    m.start();
    expect(m.phase).toMatchObject({ kind: "boss", lights: { rounds: [{ pieces: ["k"] }, {}, {}] } });
    for (let i = 0; i < 400 && m.phase.kind !== "play"; i++) await vi.advanceTimersByTimeAsync(250);
    expect(m.runner.boardOf(HUMAN)!.history.slice(-3)).toEqual(["d2d4", "h8e8", "a7a6"]);
    m.dispose();
  });

  it("is off by default: a battle without it asks for the engine server, as ever", async () => {
    const { loadOpenings } = await import("../src/solo.ts");
    await loadOpenings();
    const m = new SoloMatch([], "Ann", boss("hollow"));
    m.start();
    expect(asked[0]).toContain("/api/engine/ping");
    expect(m.scripted).toBe(false);
    m.dispose();
  });
});
