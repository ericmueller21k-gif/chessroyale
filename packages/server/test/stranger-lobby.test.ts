import { describe, expect, it } from "vitest";
import { BOSS_POWERS, DEFAULT_SETTINGS, RAID_SETTINGS, mulberry32, type Settings } from "@chessroyale/core";
import { applyMove, legalMoves, materialOf, sanLineToUci, stormAnswer, stormCheck, type BoardScore, type MatchRunner, type Opening, type ServerMessage } from "@chessroyale/chess";
import { fakeEngine } from "../../chess/test/boss-kit-lib.ts";
import { LobbyCore, newLobbyRecord } from "../src/lobby.ts";

/**
 * The Stranger's storm online (docs/decisions/2026-11-27-stranger-storm.md): each of its turns' pick asked of the host with his move
 * before it (`storm`: the turn's kind and the order ties break in), checked by the server (stormCheck): junk makes that turn calm,
 * nothing frozen or marked; an answer the rules allow is the turn's pick.
 */

type Msg = ServerMessage;
const hash = (s: string) => {
  let h = 2166136261;
  for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return (h >>> 0) / 4294967296;
};
const line = sanLineToUci(["e4", "e5", "Nf3", "Nc6", "Bb5", "a6", "Ba4", "Nf6", "O-O", "Be7", "Re1", "b5"]);
const library: Opening[] = Array.from({ length: 30 }, (_, i) => ({ id: `o${i}`, eco: "C88", name: `O${i}`, family: `F${i}`, unusual: false, moves: line, namedPlies: line.length, expected: Object.fromEntries(line.map((_, n) => [n, 0.5])) }));

function stranger(patch: Partial<Settings> = {}, fen?: string, steps = false) {
  let now = 1_000_000;
  const players = ["P1", "P2"];
  const inbox = new Map<string, Msg[]>();
  const settings = { ...DEFAULT_SETTINGS, roundsPerStage: 1, firstStageRounds: 1, boardIntroSeconds: 0, ...RAID_SETTINGS, lastStandFrom: 999, bossId: "stranger", bossUnfinished: true, bossStumbleBelow: 0, raidOpening: true, ...patch } as Settings;
  const core = new LobbyCore(newLobbyRecord("STRAN", now), { now: () => now, send: (id, msg) => inbox.set(id, [...(inbox.get(id) ?? []), msg as Msg]), icon: () => undefined }, library, mulberry32(7), settings);
  // (`steps`: their apps answer a step of his battle, hello's `steps`: Soul Blade's.)
  for (const [i, id] of players.entries()) core.connect(undefined, id, i ? "phone" : "computer", false, 1500, undefined, undefined, null, null, false, {}, false, false, steps);
  core.message("p1", { t: "start" });
  const last = <T extends Msg["t"]>(id: string, t: T) => [...(inbox.get(id) ?? [])].reverse().find((m) => m.t === t) as Extract<Msg, { t: T }> | undefined;
  const advance = (ms: number) => {
    now += ms;
    if (core.nextAlarm && core.nextAlarm <= now) core.alarm();
  };
  const runner = () => (core as unknown as { runner: MatchRunner }).runner;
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
    inbox.set("p1", (inbox.get("p1") ?? []).filter((m) => m.t !== "scoreRequest"));
    return true;
  };
  const asked = () => {
    for (let i = 0; i < 12 && !last("p1", "bossRequest") && core.save().phase !== "play"; i++) advance(5_000);
    return last("p1", "bossRequest")!;
  };
  const toRound = () => {
    for (let i = 0; i < 12 && core.save().phase !== "play"; i++) advance(5_000);
    return last("p1", "round")!;
  };
  const crowdPlays = () => {
    const r = toRound();
    const ok = r.boss?.powers?.allowed ?? legalMoves(r.board!.fen);
    const m = [...ok].sort()[0]!;
    for (const id of players.map((x) => x.toLowerCase())) core.message(id, { t: "pick", key: last(id, "round")!.key, move: m });
    expect(hostScores()).toBe(true);
  };
  const answer = (move: string, storm?: string) => {
    const req = last("p1", "bossRequest")!;
    inbox.set("p1", (inbox.get("p1") ?? []).filter((x) => x.t !== "bossRequest"));
    core.message("p1", { t: "bossMove", key: req.key, move, ...(storm !== undefined ? { storm } : {}) });
  };
  advance(1000);
  if (fen) {
    // (During the intro, before the first turn is dealt: the battle from a position of our own, his material counted from it.)
    const r = runner();
    const board = r.boards.get(0)!;
    r.boards.set(0, { ...board, fen, bases: [...(board.bases ?? []), { ply: board.history.length, fen }] });
    const boss = r.state.boss!;
    r.state = { ...r.state, boss: { ...boss, powers: { ...boss.powers!, material: materialOf(fen, boss.crowdSide === "w" ? "b" : "w") } } };
  }
  advance(60_000);
  return { core, last, advance, runner, asked, toRound, crowdPlays, answer, inbox };
}

describe("the Stranger online: his storm's turns from the host", () => {
  it("?power=storm: asked with his move before its first turn and each after; junk: a calm turn; an answer the rules allow: the turn's pick", async () => {
    const L = stranger({ bossPowerTest: "storm" });
    // (Turn 1, his reply: no storm asked yet. Turn 2 begins with the warning; his move after it asks for the storm's first turn.)
    L.crowdPlays();
    expect(L.asked().storm).toBeUndefined();
    L.answer((L.asked().allowed ?? legalMoves(L.asked().fen)).sort()[0]!);
    const warned = L.toRound();
    expect(warned.boss!.powers!.events.map((e) => e.kind)).toContain("warn");
    L.crowdPlays();
    const first = L.asked();
    expect(first.storm).toMatchObject({ kind: expect.stringMatching(/^(fire|ice)$/), order: expect.any(Number) });
    L.answer((first.allowed ?? legalMoves(first.fen)).sort()[0]!, "z9 e4 e4");
    const calm = L.toRound();
    expect(calm.boss!.powers!.events.map((e) => e.kind)).toEqual(["storm", first.storm!.kind === "ice" ? "stormIce" : "stormFire"]);
    expect(calm.boss!.powers!.stranger!.pick).toMatchObject({ kind: first.storm!.kind, squares: [], calm: true });
    L.crowdPlays();
    const next = L.asked();
    expect(next.storm?.kind).toBe(first.storm!.kind === "ice" ? "fire" : "ice");
    const move = (next.allowed ?? legalMoves(next.fen)).sort()[0]!;
    const code = await stormAnswer([fakeEngine()], applyMove(next.fen, move), next.storm!);
    const ok = stormCheck(applyMove(next.fen, move), next.storm!.kind, code)!;
    expect(ok.squares.length).toBeGreaterThan(0);
    L.answer(move, code);
    const turn = L.toRound();
    expect(turn.boss!.powers!.stranger!.pick).toMatchObject({ kind: next.storm!.kind, squares: ok.squares });
    expect(turn.boss!.powers!.events.map((e) => e.kind)).toEqual([next.storm!.kind === "ice" ? "stormIce" : "stormFire"]);
  });
});

describe("the Stranger online: Soul Blade from the host (Dec 14; docs/decisions/2026-12-14-stranger-soul-blade.md)", () => {
  it("?power=soulblade: asked at the start of his turn after your 2nd move; the host's pair lands, his move follows; once a battle", () => {
    const L = stranger({ bossPowerTest: "soulblade" }, undefined, true);
    L.crowdPlays();
    L.answer((L.asked().allowed ?? legalMoves(L.asked().fen)).sort()[0]!);
    const warned = L.toRound();
    expect(warned.boss!.powers!.events.map((e) => e.kind)).toContain("warn");
    L.crowdPlays();
    const req = L.asked();
    expect(req.step?.kind).toBe("soulblade");
    const ask = req.step!.ask as { candidates: string[] };
    expect(ask.candidates.length).toBeGreaterThan(0);
    // (The host's pick: the last on the list, not the server's own fallback, so it's seen to land.)
    const pick = ask.candidates.at(-1)!;
    L.answer(pick);
    const blade = L.runner().state.boss!.powers!.stranger!.blade!;
    expect(L.runner().boards.get(0)!.fen).toBe(pick);
    expect(blade).toMatchObject({ at: 2, piece: "b" });
    // His move comes next, from the position Soul Blade left.
    const move = L.asked();
    expect(move.step).toBeUndefined();
    expect(move.fen).toBe(pick);
    L.answer((move.allowed ?? legalMoves(move.fen)).sort()[0]!);
    const after = L.toRound();
    expect(after.boss!.powers!.stranger!.blade).toEqual(blade);
    expect(after.boss!.powers!.ults).toBe(1);
    L.crowdPlays();
    expect(L.asked().step).toBeUndefined();
  });
});

/** `fn` with the quiet around an ultimate off (BOSS_POWERS.ultQuiet: as before Dec 13), then as it was. */
function quietOff<T>(fn: () => T): T {
  const q = BOSS_POWERS.ultQuiet;
  const was = q.on;
  q.on = false;
  try {
    return fn();
  } finally {
    q.on = was;
  }
}

describe("the Stranger online: the quiet around his ultimate (BOSS_POWERS.ultQuiet; the review of #1396's gaps)", () => {
  /** His powers patched in the server's own match (the runner every message is made from). */
  const patch = (L: ReturnType<typeof stranger>, p: Record<string, unknown>) => {
    const r = L.runner();
    r.state = { ...r.state, boss: { ...r.state.boss!, powers: { ...r.state.boss!.powers!, ...p } } };
  };
  const shown = (L: ReturnType<typeof stranger>, id: string) => [...(L.inbox.get(id) ?? [])].filter((m): m is Extract<Msg, { t: "boss" }> => m.t === "boss");

  it("his finisher: none at his turn before his warning (his meter full as your next turn begins: the look ahead), the same for everyone; the quiet off, it plays", () => {
    // (White to move (the crowd plays a2a3, its first move in order); then him: his rook on d8 can take your knight on d4.)
    const fen = "3r2k1/8/8/8/3N4/8/P7/4K3 w - - 0 20";
    const run = () => {
      const L = stranger({}, fen);
      L.crowdPlays();
      const req = L.asked();
      expect(req.fen.split(" ")[0]).toBe("3r2k1/8/8/8/3N4/P7/8/4K3");
      expect(legalMoves(req.fen)).toContain("d8d4");
      // (His meter all but full: the time of your next move fills it, so his warning comes as your next turn begins.)
      patch(L, { charge: BOSS_POWERS.rageFull - 1 });
      const calm = L.runner().calm(true);
      L.answer("d8d4");
      L.toRound();
      const [a, b] = ["p1", "p2"].map((id) => shown(L, id).flatMap((m) => m.boss.powers?.events ?? []).map((e) => e.kind));
      expect(a).toEqual(b);
      return { calm, kinds: a!, warned: L.last("p1", "round")!.boss!.powers!.events.map((e) => e.kind) };
    };
    const on = run();
    expect(on.calm).toBe(true);
    expect(on.kinds).not.toContain("finisher");
    expect(on.warned).toContain("warn");
    expect(quietOff(run).kinds).toContain("finisher");
  });

  it("his Frostfire strike: none starts on his warning's turn (strikeFrom, 3), the same for everyone (his own rule holds it from his warning too: stormHolds)", () => {
    const run = () => {
      const L = stranger({});
      L.crowdPlays();
      L.answer((L.asked().allowed ?? legalMoves(L.asked().fen)).sort()[0]!);
      L.toRound();
      // (Turn 2: his warning out as it began; his storm then waits on its pick, so turn 3, the strike's, is quiet too.)
      patch(L, { warnAt: L.runner().state.boss!.powers!.turn });
      L.crowdPlays();
      L.answer((L.asked().allowed ?? legalMoves(L.asked().fen)).sort()[0]!);
      const r3 = L.toRound();
      expect(L.runner().state.boss!.powers!.turn).toBe(BOSS_POWERS.stranger.strikeFrom);
      expect(L.last("p2", "round")!.boss!.powers).toEqual(r3.boss!.powers);
      return { strike: r3.boss!.powers!.stranger?.strike ?? null, kinds: r3.boss!.powers!.events.map((e) => e.kind) };
    };
    const on = run();
    expect(on.strike).toBeNull();
    expect(on.kinds).not.toContain("frostfire");
  });
});
