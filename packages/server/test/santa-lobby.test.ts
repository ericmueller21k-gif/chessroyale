import { describe, expect, it } from "vitest";
import { BOSS_POWERS, DEFAULT_SETTINGS, RAID_SETTINGS, mulberry32, type Settings } from "@chessroyale/core";
import { MatchRunner, legalMoves, sanLineToUci, type BoardScore, type Opening, type ServerMessage } from "@chessroyale/chess";
import { LobbyCore, newLobbyRecord } from "../src/lobby.ts";

/**
 * Santa online: his Ultimate Sleigh Ride is a step the host's engines answer (bosses/santa.ts `rideFrom`), and its whole search may
 * take `santa.rideTimeMs`. The lobby waits that much longer for the step's answer than for any other step (lobby.ts `stepSearchMs`;
 * the director's review of Dec 19: "so a slow host never comes near 15 s"), then lands his fallback, the hop.
 */

type Msg = ServerMessage;
/** The lobby's usual wait for a host's answer (lobby.ts BOSS_TIMEOUT_MS). */
const BOSS_TIMEOUT_MS = 15_000;
const hash = (s: string) => {
  let h = 2166136261;
  for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return (h >>> 0) / 4294967296;
};
const line = sanLineToUci(["e4", "e5", "Nf3", "Nc6", "Bb5", "a6", "Ba4", "Nf6", "O-O", "Be7", "Re1", "b5", "Bb3", "d6", "c3", "O-O"]);
const library: Opening[] = Array.from({ length: 30 }, (_, i) => ({ id: `o${i}`, eco: "C88", name: `O${i}`, family: `F${i}`, unusual: false, moves: line, namedPlies: line.length, expected: Object.fromEntries(line.map((_, n) => [n, 0.5])) }));

function santaLobby(players: readonly string[] = ["P1"]) {
  let now = 1_000_000;
  const inbox = new Map<string, Msg[]>();
  const settings = { ...DEFAULT_SETTINGS, roundsPerStage: 1, firstStageRounds: 1, boardIntroSeconds: 0, ...RAID_SETTINGS, lastStandFrom: 999, bossId: "santa", bossUnfinished: true, bossStumbleBelow: 0, bossPowerTest: "sleighride" } as Settings;
  const core = new LobbyCore(newLobbyRecord("SANTA", now), { now: () => now, send: (id, msg) => inbox.set(id, [...(inbox.get(id) ?? []), msg as Msg]), icon: () => undefined }, library, mulberry32(7), settings);
  // (The last `true`: its app answers steps, hello's `steps`, as the app says it.)
  for (const [i, id] of players.entries()) core.connect(undefined, id, i ? "phone" : "computer", false, 1500, undefined, undefined, null, null, false, {}, false, false, true);
  core.message("p1", { t: "start" });
  const last = <T extends Msg["t"]>(id: string, t: T) => [...(inbox.get(id) ?? [])].reverse().find((m) => m.t === t) as Extract<Msg, { t: T }> | undefined;
  const drop = (id: string, t: Msg["t"]) => inbox.set(id, (inbox.get(id) ?? []).filter((m) => m.t !== t));
  const advance = (ms: number) => {
    now += ms;
    if (core.nextAlarm && core.nextAlarm <= now) core.alarm();
  };
  const runner = () => (core as unknown as { runner: MatchRunner }).runner;
  const step = () => (core as unknown as { r: { step?: { kind: string } } }).r.step;
  const fen = () => runner().boards.get(runner().state.boards[0]!)!.fen;
  /** The host's scores for the crowd's move: every legal move scored by a hash. */
  const hostScores = () => {
    const req = last("p1", "scoreRequest");
    if (!req) return false;
    const boards: BoardScore[] = req.jobs.map((j) => {
      const legal = j.allowed ?? legalMoves(j.fen);
      const exp = Object.fromEntries(legal.map((m) => [m, 0.3 + 0.4 * hash(j.fen + m)]));
      const best = legal.reduce((a, b) => (exp[b]! > exp[a]! ? b : a));
      return { boardId: j.boardId, bestMove: best, bestExpected: exp[best]!, expectedAfter: exp, botPicks: {}, botThinkMs: {} };
    });
    core.message("p1", { t: "scores", key: req.key, boards });
    drop("p1", "scoreRequest");
    return true;
  };
  /** The crowd's turn played and scored; false once there's no round to play. */
  const crowdPlays = () => {
    for (let i = 0; i < 20 && core.save().phase !== "play" && !last("p1", "bossRequest"); i++) advance(2_000);
    if (core.save().phase !== "play") return false;
    const r = last("p1", "round")!;
    const ok = r.boss?.powers?.allowed ?? legalMoves(r.board!.fen);
    for (const id of players.map((x) => x.toLowerCase())) core.message(id, { t: "pick", key: last(id, "round")!.key, move: ok[0]! });
    return hostScores();
  };
  /** The host's next request (his move or a step), waited for a little at a time. */
  const request = () => {
    for (let i = 0; i < 40 && !last("p1", "bossRequest"); i++) advance(500);
    return last("p1", "bossRequest");
  };
  advance(1000);
  advance(60_000);
  return { core, inbox, last, drop, advance, runner, step, fen, crowdPlays, request, now: () => now };
}

describe("Santa online: the Sleigh Ride's step", () => {
  /** To the ride's request at the host (the test switch: his ultimate as soon as it can come), his own moves answered on the way. */
  function toRide(players?: readonly string[]) {
    const L = santaLobby(players);
    for (let turn = 0; turn < 12; turn++) {
      const req = L.request();
      if (req?.step?.kind === "sleigh") return { L, req };
      if (req) {
        L.drop("p1", "bossRequest");
        L.core.message("p1", { t: "bossMove", key: req.key, move: req.step ? "" : legalMoves(L.fen())[0]! });
        continue;
      }
      L.crowdPlays();
    }
    throw new Error("the Sleigh Ride never came due");
  }

  it("asks the host with the ride's candidates, and waits the ride's search time on top of the usual wait before his fallback", () => {
    const { L, req } = toRide();
    expect(L.step()?.kind).toBe("sleigh");
    expect((req.step!.ask as { candidates: string[] }).candidates.length).toBeGreaterThan(0);
    const before = L.fen();
    // Past the usual wait, a slow host's search still has its time: the step is still asked, the board as it was.
    L.advance(BOSS_TIMEOUT_MS + 500);
    expect(L.step()?.kind).toBe("sleigh");
    expect(L.fen()).toBe(before);
    expect(L.runner().boss!.powers!.ride).toBeUndefined();
    // Then his fallback: the ride lands with no answer (the hop, or nobody rides), and the step is over.
    L.advance(BOSS_POWERS.santa.rideTimeMs);
    expect(L.step()?.kind).not.toBe("sleigh");
    expect(L.runner().boss!.powers!.events.some((e) => e.kind === "sleigh")).toBe(true);
  });

  it("with a second device: the ride is asked of it next, and it gets the same time", () => {
    const { L } = toRide(["P1", "P2"]);
    const before = L.fen();
    expect(L.last("p2", "bossRequest")).toBeUndefined();
    L.advance(BOSS_TIMEOUT_MS + BOSS_POWERS.santa.rideTimeMs + 100);
    expect(L.last("p2", "bossRequest")?.step?.kind).toBe("sleigh");
    // (Past the usual wait the second device is still the one asked: nothing new goes to the first, nothing lands.)
    L.drop("p1", "bossRequest");
    L.advance(BOSS_TIMEOUT_MS + 500);
    expect(L.last("p1", "bossRequest")).toBeUndefined();
    expect(L.step()?.kind).toBe("sleigh");
    expect(L.fen()).toBe(before);
    // (Its time over: each device had its one window, so the ride lands by its fallback, never asked of the first again: Dec 23. No move
    // of his was made up for it, so the match isn't unvouched by it: Dec 24.)
    L.core.record.unvouched = undefined;
    L.advance(BOSS_POWERS.santa.rideTimeMs);
    expect(L.core.record.unvouched).toBeUndefined();
    expect(L.last("p1", "bossRequest")?.step?.kind).not.toBe("sleigh");
    expect(L.step()?.kind).not.toBe("sleigh");
    expect(L.runner().boss!.powers!.events.some((e) => e.kind === "sleigh")).toBe(true);
  });

  it("a host's answer in that time lands as its pick", () => {
    const { L, req } = toRide();
    const pick = (req.step!.ask as { candidates: string[] }).candidates[0]!;
    L.advance(BOSS_TIMEOUT_MS + 500);
    L.core.message("p1", { t: "bossMove", key: req.key, move: pick });
    expect(L.step()?.kind).not.toBe("sleigh");
    expect(L.fen()).toBe(pick);
  });
});
