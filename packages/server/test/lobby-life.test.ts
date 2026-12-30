import { describe, expect, it } from "vitest";
import { CROWD_KNOCKOUTS, FRONT_DOOR, LEAVING, LOBBY_LIFE, RAID_SETTINGS, modeSettings, type Settings } from "@chessroyale/core";
import { legalMoves } from "@chessroyale/chess";
import { LEFT_MATCH, MATCH_ENDED, lobbyClosing, outOfMatchSince } from "../src/lobby.ts";
import { setup } from "./lobby-fixture.ts";

/**
 * When a lobby closes (LOBBY_LIFE; the Durable Object then deletes it and frees its code). In a file of its own: a
 * few of these play whole matches out on the lobby's own clock, which takes a while, and files run side by side.
 */

describe("lobby: closing (LOBBY_LIFE)", () => {
  const MIN = 60_000;
  const crowd = (format: "team" | "boss" | "duel") => ({
    ...modeSettings("crowd", { augments: false }),
    finalFormat: format,
    knockoutsPerStage: CROWD_KNOCKOUTS[format],
    // (A real match's length: the Crowd's own stages, CROWD_STAGE_ROUNDS, over the test lobby's one round a stage.)
  });
  /** Runs the match on its own clock: every timer as it falls due, with nobody picking or scoring. */
  const playOut = (L: ReturnType<typeof setup>, check?: () => void) => {
    for (let i = 0; i < 50_000 && L.core.record.phase !== "results"; i++) {
      // (Nobody reads the messages on the way: dropped, so the outboxes stay small.)
      L.inbox.clear();
      L.advance(Math.max(1, (L.core.nextAlarm ?? L.now + 1000) - L.now));
      check?.();
    }
    expect(L.core.record.phase).toBe("results");
  };

  it("results stay up for lobbyResultsKeepMinutes after the match ends, then it closes (one from before this rule: at once)", () => {
    expect(LOBBY_LIFE.lobbyResultsKeepMinutes).toBe(15);
    const L = setup();
    L.core.connect(undefined, "Ann", "computer");
    L.core.message("p1", { t: "start" });
    playOut(L);
    const ended = L.now;
    expect(L.core.record.endedAt).toBe(ended);
    // People still connected (GG in the chat, sharing) don't keep it open: it closes on time.
    expect(lobbyClosing(L.core.record, true)).toEqual({ at: ended + 15 * MIN, reason: "ended" });
    expect(lobbyClosing(L.core.record, false)).toEqual({ at: ended + 15 * MIN, reason: "ended" });
    // ?keep=SECONDS (playtests).
    expect(lobbyClosing({ ...L.core.record, keepMs: 8000 }, true)!.at).toBe(ended + 8000);
    // A lobby that ended before lobbies closed: due now.
    expect(lobbyClosing({ ...L.core.record, endedAt: undefined }, true)!.at).toBeLessThanOrEqual(L.now);
  });

  it("a lobby nobody starts closes after lobbyIdleMinutes with nothing happening in it; anything anyone does pushes that back", () => {
    expect(LOBBY_LIFE.lobbyIdleMinutes).toBe(60);
    const L = setup();
    const made = L.now;
    expect(lobbyClosing(L.core.record, false)).toEqual({ at: made + 60 * MIN, reason: "idle" });
    L.advance(30 * MIN);
    L.core.connect(undefined, "Ann", "computer");
    // Even with someone sitting in it: a lobby that never starts closes once nothing has happened for an hour.
    expect(lobbyClosing(L.core.record, true)).toEqual({ at: made + 90 * MIN, reason: "idle" });
    L.advance(20 * MIN);
    L.core.message("p1", { t: "speed", nps: 500_000 });
    expect(lobbyClosing(L.core.record, true)!.at).toBe(made + 110 * MIN);
    // Except quick chat (the lobby's chat before the match): chatting never keeps a lobby open.
    L.advance(10 * MIN);
    L.core.message("p1", { t: "chat", say: "hi-all" });
    L.core.message("p1", { t: "chatPrefs", off: false });
    expect(lobbyClosing(L.core.record, true)!.at).toBe(made + 110 * MIN);
    L.advance(10 * MIN);
    L.core.disconnect("p1");
    expect(lobbyClosing(L.core.record, false)!.at).toBe(made + 130 * MIN);
    // Once it starts it's a match in progress: not while anyone's connected.
    L.core.connect(L.core.record.humans[0]!.token, "Ann", "computer");
    L.core.message("p1", { t: "start" });
    expect(lobbyClosing(L.core.record, true)).toBeNull();
  });

  it("a match in progress never closes while anyone is connected; one everyone has left ends LEAVING.awayMs after the last went, and closes at once", () => {
    expect(LOBBY_LIFE.lobbyAbandonedMinutes).toBe(180);
    expect(LEAVING.awayMs).toBe(120_000);
    for (const [name, settings] of [
      ["team final", crowd("team")],
      ["boss battle", crowd("boss")],
      ["duel", crowd("duel")],
      ["boss raid", { ...RAID_SETTINGS }],
    ] as const) {
      const L = setup(settings as Partial<Settings>);
      L.core.connect(undefined, "Ann", "phone", false, null, undefined, "user-ann");
      L.core.message("p1", { t: "start" });
      // Into the match (past the votes and any intro): move 1 has come.
      for (let i = 0; i < 400 && L.core.record.phase !== "play"; i++) L.advance(Math.max(1, (L.core.nextAlarm ?? L.now + 1000) - L.now));
      expect(L.core.record.phase, name).toBe("play");
      expect(lobbyClosing(L.core.record, true)).toBeNull();
      // She closes the app: within LEAVING.awayMs nothing changes (a reload would put her back in her seat).
      const left = L.now;
      L.core.disconnect("p1");
      L.advance(LEAVING.awayMs - 1000);
      expect(L.core.record.humans.map((h) => h.id), name).toEqual(["p1"]);
      expect(L.core.record.phase).not.toBe("results");
      // Then she has left it: a loss, in the last place still open (a private raid is people only: 1st of 1, the boss
      // won), and with nobody left the match ends now.
      L.advance(2000);
      expect(L.core.nextAlarm).toBeNull();
      expect(L.core.record.phase, name).toBe("results");
      expect(L.core.record.wrapped).toBe(true);
      expect(L.now - left).toBeLessThanOrEqual(LEAVING.awayMs + 1000);
      expect(L.core.record.left).toMatchObject([{ id: "p1", how: "away", result: { placement: settings.raid ? 1 : 100, teamWon: false } }]);
      // It closes at once (its code free), and her result is on her profile then (the Durable Object writes it).
      expect(lobbyClosing(L.core.record, false)).toEqual({ at: L.core.record.endedAt, reason: "ended" });
      expect(L.core.takeLeftResults()).toMatchObject([{ playerId: "p1", players: settings.raid ? 1 : 100 }]);
      expect(L.core.takeLeftResults()).toEqual([]);
    }
  });

  it("out of the match (a party's lead waits on it): resigned, gone LEAVING.awayMs, or never in it; a short drop isn't", () => {
    const L = setup({ ...crowd("team") });
    for (const n of ["ann", "bo", "cy"]) L.core.connect(undefined, n, "phone", false, null, undefined, `user-${n}`);
    const since = (who: string) => outOfMatchSince(L.core.record, `user-${who}`, L.now);
    L.core.message("p1", { t: "start" });
    for (let i = 0; i < 400 && L.core.record.phase !== "play"; i++) L.advance(Math.max(1, (L.core.nextAlarm ?? L.now + 1000) - L.now));
    expect(["ann", "bo", "cy"].map(since)).toEqual([null, null, null]);
    expect(since("nobody")).toBe(L.core.record.startedAt);
    const resigned = L.now;
    L.core.resign("p2");
    expect(since("bo")).toBe(resigned);
    // Ann closes the tab: hers until awayMs.
    const closed = L.now;
    L.core.disconnect("p1");
    L.advance(LEAVING.awayMs - 1000);
    expect(since("ann")).toBeNull();
    L.advance(2000);
    expect(L.core.record.left!.map((l) => l.id)).toEqual(["p2", "p1"]);
    expect(since("ann")! - closed).toBeGreaterThanOrEqual(LEAVING.awayMs);
  });

  it("cut and watching on is in the match; the tab closed then, out of it after LEAVING.awayMs too (the match itself never takes a cut player out)", () => {
    // (More people than the last places, all moving: someone's cut.)
    const L = setup({ ...crowd("team") });
    for (let i = 1; i <= 40; i++) L.core.connect(undefined, `P${i}`, "phone", false, null, undefined, `user-p${i}`);
    L.core.message("p1", { t: "start" });
    const cut = () => L.core.record.humans.find((h) => L.core.save().runner?.state.players.find((p) => p.id === h.id)?.alive === false)?.id;
    for (let i = 0; i < 4000 && !cut() && L.core.record.phase !== "results"; i++) {
      for (const h of L.core.record.humans) {
        const r = L.last(h.id, "round");
        if (L.core.record.phase === "play" && r?.board && !r.watching && r.alive) L.core.message(h.id, { t: "pick", key: r.key, move: legalMoves(r.board.fen)[0]! });
      }
      L.inbox.clear();
      L.advance(Math.max(1, (L.core.nextAlarm ?? L.now + 1000) - L.now));
    }
    const id = cut()!;
    expect(id).toBeDefined();
    expect(L.core.record.phase).not.toBe("results");
    const since = () => outOfMatchSince(L.core.record, `user-${id}`, L.now);
    L.advance(LEAVING.awayMs * 2);
    expect(since(), "watching").toBeNull();
    const closed = L.now;
    L.core.disconnect(id);
    L.advance(LEAVING.awayMs - 1000);
    expect(since(), "a short drop").toBeNull();
    L.advance(1000);
    expect(since()).toBe(closed + LEAVING.awayMs);
    expect(L.core.record.left?.some((l) => l.id === id) ?? false).toBe(false);
  });

  it("someone who closed the app as the match began and never came back: a loss, last of 100; back with the old seat, she's told she left", () => {
    // (A short final: a place at the first cut doesn't depend on it.)
    const L = setup({ ...crowd("team"), finalMaxTurns: 6 });
    L.core.connect(undefined, "Ann", "phone", false, null, undefined, "user-ann");
    const token = L.core.record.humans[0]!.token;
    L.core.message("p1", { t: "start" });
    for (let i = 0; i < 400 && L.core.record.phase !== "play"; i++) L.advance(Math.max(1, (L.core.nextAlarm ?? L.now + 1000) - L.now));
    L.core.disconnect("p1");
    L.advance(LEAVING.awayMs + 1000);
    expect(L.core.record.phase).toBe("results");
    expect(L.core.takeLeftResults()).toMatchObject([{ playerId: "p1", placement: 100, players: 100, teamWon: false, ranked: false }]);
    // Back with her seat's token (the Durable Object has closed by then; a closed lobby says it has ended): told she left.
    expect(L.core.connect(token, "Ann", "phone")).toEqual({ ok: false, message: LEFT_MATCH, ended: true, left: { how: "away", result: { placement: 100, players: 100, ranked: false } } });
  });

  it("someone who wasn't in the match is told it has ended; so is a seat from an older lobby that had this code", () => {
    const L = setup();
    // (An older lobby's seat, before anything has started here.)
    expect(L.core.connect("0123456789abcdef01234567", "Old", "phone")).toEqual({ ok: false, message: MATCH_ENDED, ended: true });
    expect(L.core.record.humans).toHaveLength(0);
    L.core.connect(undefined, "Ann", "computer");
    L.core.message("p1", { t: "start" });
    // During the match: it has started.
    expect(L.core.connect(undefined, "Bo", "phone")).toMatchObject({ ok: false, message: "This match has already started." });
    playOut(L);
    expect(L.core.connect(undefined, "Bo", "phone")).toEqual({ ok: false, message: MATCH_ENDED, ended: true });
    expect(L.core.record.humans.map((h) => h.name)).toEqual(["Ann"]);
  });

  it("a queue whose fill time passed while nobody was there starts as soon as someone comes back", () => {
    const L = setup({ ...modeSettings("crowd", { augments: true }) });
    L.core.setAuto(L.now + 60_000);
    L.core.connect(undefined, "Ann", "phone");
    const token = L.core.record.humans[0]!.token;
    L.core.disconnect("p1");
    L.advance(60_000);
    // Nobody here at the fill time: nothing started, and nothing will on its own.
    expect(L.core.record.phase).toBe("lobby");
    expect(L.core.record.auto?.filledAt).toBeUndefined();
    expect(L.core.nextAlarm).toBeNull();
    L.advance(5 * MIN);
    L.core.connect(token, "Ann", "phone");
    expect(L.core.record.auto?.filledAt).toBe(L.now);
    expect(L.core.record.bots).toHaveLength(99);
    L.advance(FRONT_DOOR.fillShowMs);
    expect(L.core.record.phase).toBe("vote");
  });
});
