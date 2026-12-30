import { describe, expect, it } from "vitest";
import { LEAVES, QUICK_CHAT, RANKED_1V1, rankView } from "@chessroyale/core";
import type { Color, DuelPlayerView } from "@chessroyale/chess/duel";
import { DuelCore, newDuelRecord, type DuelIO, type DuelOutgoing, type DuelRecord } from "../src/duel-room.ts";

/**
 * Ranked 1 v 1's room (duel-room.ts): the timeline around the rules, both players' views, every way a game ends,
 * leaving and coming back with the clock running, handing the game over to be recorded, and quick chat.
 */

const T0 = 1_800_000_000_000;
const VERSUS = RANKED_1V1.versusMs;
const VOTE = RANKED_1V1.voteSeconds * 1000;
/** From the vote's close to play: its result, then the countdown (Dec 13). */
const OVERLAY = RANKED_1V1.overlayMs + RANKED_1V1.countdownMs;
const FIRST = RANKED_1V1.firstMoveSeconds * 1000;

const player = (uid: string, name: string): DuelPlayerView => ({ uid, name, look: null, rank: rankView(null) });

/** A room with a clock we move, sockets we open and close, and every message each side was sent. */
function room(opts: { testSeconds?: number } = {}) {
  let now = T0;
  const conn: Record<Color, boolean> = { w: false, b: false };
  const inbox: Record<Color, DuelOutgoing[]> = { w: [], b: [] };
  const io: DuelIO = {
    now: () => now,
    send: (c, msg) => void (conn[c] && inbox[c].push(msg)),
    connected: (c) => conn[c],
  };
  const record: DuelRecord = newDuelRecord("ABCDE", now, { w: player("uw", "Wendy"), b: player("ub", "Bo") }, opts);
  const core = () => new DuelCore(record, io);
  const at = (t: number) => {
    now = t;
    core().alarm();
  };
  const come = (c: Color) => {
    conn[c] = true;
    core().connect(c);
  };
  const go = (c: Color) => {
    conn[c] = false;
    core().disconnect(c);
  };
  // (A socket gone without its close reaching the room: a deploy.)
  const drop = (c: Color) => void (conn[c] = false);
  const send = (c: Color, msg: Parameters<DuelCore["message"]>[1]) => core().message(c, msg);
  const last = <T extends DuelOutgoing["t"]>(c: Color, t: T) => inbox[c].filter((m) => m.t === t).at(-1) as Extract<DuelOutgoing, { t: T }> | undefined;
  return { record, core, at, come, go, drop, send, inbox, last, now: () => now, set: (t: number) => void (now = t) };
}

/** Both connected at T0: the versus moment, then the vote at T0 + VERSUS. */
function started(opts: { testSeconds?: number } = {}) {
  const r = room(opts);
  r.come("w");
  r.come("b");
  return r;
}

/** In play: the vote closed with these picks, the overlay over. */
function playing(w: "bullet" | "blitz" | "rapid" | null = null, b: "bullet" | "blitz" | "rapid" | null = null, opts: { testSeconds?: number } = {}) {
  const r = started(opts);
  r.set(T0 + VERSUS + 100);
  if (w) r.send("w", { t: "pick", zone: w });
  if (b) r.send("b", { t: "pick", zone: b });
  r.at(T0 + VERSUS + VOTE);
  r.at(T0 + VERSUS + VOTE + OVERLAY);
  expect(r.core().phase()).toBe("play");
  return r;
}

describe("1 v 1's room: the timeline", () => {
  it("waiting → versus (both here) → vote → overlay → play; both see each phase", () => {
    const r = room();
    r.come("w");
    expect(r.last("w", "welcome")).toMatchObject({ you: "w", game: { phase: "waiting", players: { w: { name: "Wendy" }, b: { name: "Bo" } } } });
    expect(r.core().nextAlarm).toBe(T0 + RANKED_1V1.joinSeconds * 1000);
    r.set(T0 + 3000);
    r.come("b");
    expect(r.last("b", "game")?.game).toMatchObject({ phase: "versus", versusAt: T0 + 3000, voteAt: T0 + 3000 + VERSUS });
    expect(r.last("w", "game")?.game.phase).toBe("versus");
    // A pick during the versus moment doesn't count.
    r.send("w", { t: "pick", zone: "bullet" });
    expect(r.record.game!.picks.w).toBeNull();
    r.set(T0 + 3000 + VERSUS);
    expect(r.core().phase()).toBe("vote");
    r.send("w", { t: "pick", zone: "bullet" });
    expect(r.last("b", "picks")?.picks).toEqual({ w: "bullet", b: null });
    expect(r.core().nextAlarm).toBe(T0 + 3000 + VERSUS + VOTE);
    // Both picked (Eric, Nov 25): the vote closes a beat after the second; both get the game with its new close.
    r.set(T0 + 3000 + VERSUS + 2000);
    r.send("b", { t: "pick", zone: "rapid" });
    const close = T0 + 3000 + VERSUS + 2000 + RANKED_1V1.voteBothPickedMs;
    for (const c of ["w", "b"] as const) expect(r.last(c, "game")?.game).toMatchObject({ phase: "vote", picks: { w: "bullet", b: "rapid" }, voteEndsAt: close });
    expect(r.core().nextAlarm).toBe(close);
    r.at(close);
    expect(r.last("w", "game")?.game).toMatchObject({ phase: "overlay", control: "blitz-rapid", clock: { baseSeconds: 300, incrementSeconds: 3 } });
    // (Dec 13: the vote's result, then the 5-second countdown; the room's alarm is play's start, and nothing starts before it.)
    expect(r.last("w", "game")?.game.startsAt).toBe(close + RANKED_1V1.overlayMs + RANKED_1V1.countdownMs);
    expect(r.core().nextAlarm).toBe(close + OVERLAY);
    r.at(close + OVERLAY - 1);
    expect(r.core().phase()).toBe("overlay");
    r.send("w", { t: "move", uci: "e2e4", ply: 0 });
    expect(r.record.game!.moves).toEqual([]);
    r.at(close + OVERLAY);
    expect(r.last("b", "game")?.game).toMatchObject({ phase: "play", firstMoveBy: close + OVERLAY + FIRST });
  });

  it("one pick in: the vote keeps its whole time (RANKED_1V1.voteSeconds, 10)", () => {
    const r = room();
    r.come("w");
    r.come("b");
    r.set(T0 + VERSUS);
    r.send("w", { t: "pick", zone: "rapid" });
    r.at(T0 + VERSUS + VOTE - 1);
    expect(r.core().phase()).toBe("vote");
    r.at(T0 + VERSUS + VOTE);
    expect(r.last("b", "game")?.game).toMatchObject({ phase: "overlay", control: "rapid-10-0", clock: { baseSeconds: 600, incrementSeconds: 0 } });
  });

  it("nobody, or only one, turned up: called off at the join time (the one who didn't come dodged: L1), closing later", () => {
    const one = room();
    // (The queue told Black the game's code: DuelCore.delivered. One it never told isn't charged: below.)
    one.core().delivered("b");
    one.come("w");
    one.at(T0 + RANKED_1V1.joinSeconds * 1000);
    expect(one.last("w", "game")?.game.end).toMatchObject({ result: "aborted", reason: "no_show", by: "b" });
    expect(one.core().takeFinished()).toMatchObject({ result: "aborted", reason: "no_show", moves: [], conduct: { b: "dodge" } });
    expect(one.record.closeAt).toBe(T0 + RANKED_1V1.joinSeconds * 1000 + RANKED_1V1.resultsKeepMinutes * 60_000);
    const none = room();
    none.at(T0 + RANKED_1V1.joinSeconds * 1000);
    expect(none.core().end).toMatchObject({ reason: "no_show", by: null });
    // (Nobody came: nobody's dodge, nothing to record.)
    expect(none.core().takeFinished()).toBeNull();
  });

  it("a first move that doesn't come aborts the game: no result, a dodge for the side to move (L1)", () => {
    const r = playing();
    const start = r.record.game!.startsAt!;
    expect(r.core().nextAlarm).toBe(start + FIRST);
    r.at(start + FIRST);
    expect(r.last("w", "game")?.game.end).toMatchObject({ result: "aborted", reason: "no_first_move", by: "w" });
    expect(r.core().takeFinished()).toMatchObject({ result: "aborted", conduct: { w: "dodge" } });
  });

  it("Abort in the countdown before play (Dec 13): the game is called off, the presser's dodge, as during the vote", () => {
    const r = started();
    r.set(T0 + VERSUS + 100);
    r.send("w", { t: "pick", zone: "blitz" });
    r.at(T0 + VERSUS + VOTE);
    r.at(T0 + VERSUS + VOTE + RANKED_1V1.overlayMs + 2000);
    expect(r.core().phase()).toBe("overlay");
    r.send("b", { t: "resign" });
    expect(r.core().end).toMatchObject({ result: "aborted", reason: "abort", by: "b" });
    expect(r.core().takeFinished()?.conduct).toEqual({ b: "dodge" });
  });

  it("Abort (resign before both first moves): in the versus moment, the vote, or after White's first move", () => {
    const early = started();
    early.send("b", { t: "resign" });
    expect(early.core().end).toMatchObject({ result: "aborted", reason: "abort", by: "b" });
    expect(early.core().takeFinished()?.conduct).toEqual({ b: "dodge" });
    const waiting = room();
    waiting.come("w");
    waiting.send("w", { t: "resign" });
    expect(waiting.core().end).toMatchObject({ result: "aborted", reason: "abort", by: "w" });
    expect(waiting.core().takeFinished()?.conduct).toEqual({ w: "dodge" });
    const r = playing();
    r.send("w", { t: "move", uci: "e2e4", ply: 0 });
    r.send("w", { t: "resign" });
    expect(r.core().end).toMatchObject({ result: "aborted", reason: "abort" });
    // (Ranked's leave rules, L1: Abort is a dodge now, recorded as one; it was "nothing to record" before.)
    expect(r.core().takeFinished()).toMatchObject({ result: "aborted", conduct: { w: "dodge" } });
  });
});

describe("1 v 1's room: who left early (ranked's leave rules, L1)", () => {
  it("Abort after the other player closed the app during the vote (gone past the grace): their dodge, not yours", () => {
    const r = started();
    r.set(T0 + VERSUS + 100);
    r.go("b");
    r.set(r.now() + LEAVES.goneGraceMs);
    r.send("w", { t: "resign" });
    expect(r.core().takeFinished()?.conduct).toEqual({ b: "dodge" });
    // The result's words follow it (the view's `left`): Bo's dodge.
    expect(r.last("w", "game")?.game).toMatchObject({ end: { reason: "abort", by: "w" }, left: { b: "dodge" } });
  });
  it("Abort while the other's phone was away only a moment (within the grace: a backgrounded app, a handoff): the presser's dodge", () => {
    const r = started();
    r.set(T0 + VERSUS + 100);
    r.go("b");
    r.set(r.now() + LEAVES.goneGraceMs - 1);
    r.send("w", { t: "resign" });
    expect(r.core().takeFinished()?.conduct).toEqual({ w: "dodge" });
    expect(r.last("w", "game")?.game.left).toEqual({ w: "dodge" });
    // Back a moment later: Bo sees Wendy's dodge (the app's words: "Wendy left before the first moves. No rank change.").
    r.come("b");
    expect(r.last("b", "welcome")?.game).toMatchObject({ end: { reason: "abort", by: "w" }, left: { w: "dodge" } });
  });
  it("a first move that didn't come: the side to move's dodge, unless the other side had been gone past the grace", () => {
    const brief = playing();
    const start = brief.record.game!.startsAt!;
    brief.set(start + FIRST - LEAVES.goneGraceMs + 1);
    brief.go("b");
    brief.at(start + FIRST);
    expect(brief.record.conduct).toEqual({ w: "dodge" });
    const long = playing();
    long.set(start + FIRST - LEAVES.goneGraceMs);
    long.go("b");
    long.at(start + FIRST);
    expect(long.record.conduct).toEqual({ b: "dodge" });
  });
  it("a no-show the queue never told about the game (a phone asleep as it paired): nobody's dodge, nothing to record", () => {
    const r = room();
    r.come("w");
    r.at(T0 + RANKED_1V1.joinSeconds * 1000);
    expect(r.core().end).toMatchObject({ reason: "no_show", by: "b" });
    expect(r.record.conduct).toEqual({});
    expect(r.core().takeFinished()).toBeNull();
    // A side that had connected and gone again before the other came: it knew of it.
    const back = room();
    back.come("b");
    back.go("b");
    back.come("w");
    // (Gone at T0: at the join time, still within the grace, so the room waits it out.)
    back.at(T0 + RANKED_1V1.joinSeconds * 1000);
    expect(back.core().end).toBeNull();
    back.at(T0 + LEAVES.goneGraceMs);
    expect(back.core().end).toMatchObject({ reason: "no_show", by: "b" });
    expect(back.record.conduct).toEqual({ b: "dodge" });
  });
  it("a moment away just before the join time (the delta review of #582, D1): the room waits out the grace; back in time, the game starts", () => {
    const r = room();
    r.come("b");
    r.set(T0 + 8000);
    r.go("b");
    r.set(T0 + 9000);
    r.come("w");
    r.at(T0 + RANKED_1V1.joinSeconds * 1000);
    expect(r.core().end).toBeNull();
    expect(r.core().nextAlarm).toBe(T0 + 8000 + LEAVES.goneGraceMs);
    r.set(T0 + 15_000);
    r.come("b");
    expect(r.record.game).not.toBeNull();
    expect(r.core().end).toBeNull();
    expect(r.record.conduct ?? {}).toEqual({});
  });
  it("the queue's Cancel the moment it was paired (never connected, never told the code): called off, and nobody's dodge (nothing to record)", () => {
    const r = room();
    r.come("w");
    r.core().cancelled("b");
    expect(r.core().end).toMatchObject({ result: "aborted", reason: "abort", by: "b" });
    expect(r.record.conduct).toEqual({});
    expect(r.core().takeFinished()).toBeNull();
  });
  it("the queue's Cancel after the code was delivered, never connected: their dodge, as a no-show is (Dec 3, the ranked audit's issue 2)", () => {
    const r = room();
    r.come("w");
    r.core().delivered("b");
    r.core().cancelled("b");
    expect(r.record.conduct).toEqual({ b: "dodge" });
    expect(r.core().takeFinished()).toMatchObject({ result: "aborted", reason: "abort", conduct: { b: "dodge" } });
  });
  it("the queue's Cancel from a player who saw the game and has gone is their own Abort or Resign: waiting, the versus moment and vote, after moves", () => {
    // Waiting: Black connected (and left again) before White came: Black's dodge.
    const waiting = room();
    waiting.come("b");
    waiting.go("b");
    waiting.core().cancelled("b");
    expect(waiting.record.conduct).toEqual({ b: "dodge" });
    expect(waiting.core().takeFinished()).toMatchObject({ result: "aborted", reason: "abort", conduct: { b: "dodge" } });
    // The versus moment, and the vote.
    for (const t of [T0 + 100, T0 + VERSUS + 100]) {
      const r = started();
      r.set(t);
      r.go("w");
      r.core().cancelled("w");
      expect(r.core().takeFinished()).toMatchObject({ result: "aborted", reason: "abort", conduct: { w: "dodge" } });
    }
    // After the first moves: a resignation before the 3rd move, a leave.
    const moved = playing();
    moved.send("w", { t: "move", uci: "e2e4", ply: 0 });
    moved.send("b", { t: "move", uci: "e7e5", ply: 1 });
    moved.go("w");
    moved.core().cancelled("w");
    expect(moved.core().takeFinished()).toMatchObject({ result: "0-1", reason: "resign", conduct: { w: "leave" } });
    // A Cancel once it's over changes nothing.
    moved.core().cancelled("b");
    expect(moved.core().end).toMatchObject({ result: "0-1", by: "w" });
  });
  it("the queue's Cancel for a player who is in the game (on another device, Dec 24) changes nothing: waiting, the vote, after moves", () => {
    const waiting = room();
    waiting.come("b");
    const vote = started();
    vote.set(T0 + VERSUS + 100);
    const moved = playing();
    moved.send("w", { t: "move", uci: "e2e4", ply: 0 });
    for (const [r, c] of [[waiting, "b"], [vote, "w"], [moved, "w"]] as const) {
      r.core().cancelled(c);
      expect(r.core().end).toBeNull();
      expect(r.record.conduct ?? {}).toEqual({});
      expect(r.record.excused).toBeUndefined();
    }
  });
  it("resigning before your 3rd move: a leave, recorded with the loss; from it, a plain loss", () => {
    const r = playing();
    r.send("w", { t: "move", uci: "e2e4", ply: 0 });
    r.send("b", { t: "move", uci: "e7e5", ply: 1 });
    r.send("w", { t: "resign" });
    expect(r.core().takeFinished()).toMatchObject({ result: "0-1", reason: "resign", conduct: { w: "leave" } });
    const late = playing();
    for (const [i, m] of ["e2e4", "e7e5", "g1f3", "b8c6", "f1c4", "g8f6"].entries()) late.send(i % 2 ? "b" : "w", { t: "move", uci: m, ply: i });
    late.send("w", { t: "resign" });
    expect(late.core().takeFinished()).toMatchObject({ result: "0-1", reason: "resign", conduct: {} });
  });
  it("a flag gone only a moment (within the grace: a deploy's dropped sockets, the opponent back first): a plain loss", () => {
    const r = playing(null, null, { testSeconds: 30 });
    r.send("w", { t: "move", uci: "e2e4", ply: 0 });
    r.send("b", { t: "move", uci: "e7e5", ply: 1 });
    // (White's clock has about 30 s; both dropped 5 s before it falls, Black back at once.)
    r.set(r.now() + 25_000);
    r.go("w");
    r.go("b");
    r.come("b");
    r.at(r.now() + 6_000);
    expect(r.core().takeFinished()).toMatchObject({ result: "0-1", reason: "timeout", conduct: {} });
    // A deploy whose closes the room never heard: counted from when it noticed (a moment before the flag): a plain loss too.
    const d = playing(null, null, { testSeconds: 30 });
    d.send("w", { t: "move", uci: "e2e4", ply: 0 });
    d.send("b", { t: "move", uci: "e7e5", ply: 1 });
    d.set(d.now() + 25_000);
    d.drop("w");
    d.at(d.now() + 1_000);
    expect(d.record.goneAt?.w).toBe(d.now());
    d.at(d.now() + 5_000);
    expect(d.core().takeFinished()).toMatchObject({ result: "0-1", reason: "timeout", conduct: {} });
  });
  it("a flag while gone, the opponent there: a leave (abandoning); a flag while there: a plain loss", () => {
    const r = playing(null, null, { testSeconds: 30 });
    r.send("w", { t: "move", uci: "e2e4", ply: 0 });
    r.send("b", { t: "move", uci: "e7e5", ply: 1 });
    r.go("w");
    r.at(r.now() + 31_000);
    expect(r.core().takeFinished()).toMatchObject({ result: "0-1", reason: "timeout", conduct: { w: "leave" } });
    const here = playing(null, null, { testSeconds: 30 });
    here.send("w", { t: "move", uci: "e2e4", ply: 0 });
    here.send("b", { t: "move", uci: "e7e5", ply: 1 });
    here.at(here.now() + 31_000);
    expect(here.core().takeFinished()).toMatchObject({ result: "0-1", reason: "timeout", conduct: {} });
  });
  it("decided once, as it ends: coming back afterwards changes nothing", () => {
    const r = started();
    r.set(T0 + VERSUS + 100);
    r.go("b");
    r.set(r.now() + LEAVES.goneGraceMs);
    r.send("w", { t: "resign" });
    r.come("b");
    r.at(r.now() + 1000);
    expect(r.record.conduct).toEqual({ b: "dodge" });
  });
});

describe("1 v 1's room: playing", () => {
  it("moves go to both with the clocks; the wrong turn, an illegal move or the wrong ply come back with the game", () => {
    const r = playing("blitz", "blitz");
    const start = r.record.game!.startsAt!;
    r.set(start + 4000);
    r.send("w", { t: "move", uci: "e2e4", ply: 0 });
    expect(r.last("b", "move")).toMatchObject({ uci: "e2e4", san: "e4", ply: 0, running: false, firstMoveBy: start + 4000 + FIRST });
    r.send("w", { t: "move", uci: "d2d4", ply: 1 });
    expect(r.last("w", "moveNo")).toMatchObject({ ply: 1, reason: "turn" });
    r.send("b", { t: "move", uci: "e7e4", ply: 1 });
    expect(r.last("b", "moveNo")).toMatchObject({ ply: 1, reason: "illegal", game: { moves: ["e2e4"] } });
    r.send("b", { t: "move", uci: "e7e5", ply: 3 });
    expect(r.last("b", "moveNo")).toMatchObject({ ply: 3, reason: "step" });
    r.set(start + 9000);
    r.send("b", { t: "move", uci: "e7e5", ply: 1 });
    expect(r.last("w", "move")).toMatchObject({ ply: 1, running: true, turnAt: start + 9000, clocks: { w: 300_000, b: 300_000 } });
    // (How long each move took, for Focus mode's move list: with the move, and all of them with the game.)
    const times = r.record.game!.times;
    expect(times).toHaveLength(2);
    expect(r.last("w", "move")!.took).toBe(times[1]);
    r.come("b");
    expect(r.last("b", "welcome")!.game.times).toEqual(times);
    // The same move sent again (a reconnect): nothing.
    const before = r.inbox.w.length;
    r.send("b", { t: "move", uci: "e7e5", ply: 1 });
    expect(r.inbox.w.length).toBe(before);
  });

  it("checkmate ends it, and the finished game is handed over to be recorded once", () => {
    const r = playing();
    const start = r.record.game!.startsAt!;
    let t = start;
    for (const [i, m] of ["f2f3", "e7e5", "g2g4", "d8h4"].entries()) {
      t += 2000;
      r.set(t);
      r.send(i % 2 ? "b" : "w", { t: "move", uci: m, ply: i });
    }
    expect(r.last("w", "game")?.game.end).toMatchObject({ result: "0-1", reason: "checkmate", by: "w" });
    const f = r.core().takeFinished();
    expect(f).toMatchObject({ id: r.record.id, players: { w: "uw", b: "ub" }, control: "blitz-rapid", result: "0-1", reason: "checkmate", moves: ["f2f3", "e7e5", "g2g4", "d8h4"], startedAt: start, endedAt: t });
    expect(f!.times).toEqual([2000, 2000, 2000, 2000]);
    // (Not again while that try may still be running.)
    expect(r.core().takeFinished()).toBeNull();
    r.core().recorded({ w: { change: null, coins: 0 }, b: { change: null, coins: 0 } });
    expect(r.last("b", "outcome")).toEqual({ t: "outcome", outcome: { change: null, coins: 0 } });
    // A player coming back afterwards hears it again.
    r.go("w");
    r.come("w");
    expect(r.last("w", "outcome")).toBeDefined();
  });

  it("a recording with no outcome (failed, or lost mid-way to an eviction) is tried again later, for hours (Nov 10); never once it's in", () => {
    const r = playing();
    r.send("w", { t: "move", uci: "e2e4", ply: 0 });
    r.send("b", { t: "move", uci: "e7e5", ply: 1 });
    r.send("w", { t: "resign" });
    const end = r.core().end!.at;
    expect(r.core().takeFinished()).not.toBeNull();
    // Nothing back yet: the next try is due 15 s after this one started (the alarm), not before.
    expect(r.record.recordTries).toBe(1);
    expect(r.core().takeFinished()).toBeNull();
    expect(r.core().nextAlarm).toBe(end + 15_000);
    // (What a fresh object reads back from storage after an eviction: the same, so a wake tries again.)
    const stored = JSON.parse(JSON.stringify(r.record)) as typeof r.record;
    expect(new DuelCore(stored, { now: () => end + 15_000, send: () => {}, connected: () => false }).takeFinished()).not.toBeNull();
    for (let k = 1; k < 4; k++) {
      r.set(end + k * 15_000);
      expect(r.core().takeFinished()).not.toBeNull();
    }
    // After four tries 15 s apart (before Nov 10, the last), then every RANKED_1V1.recordRetrySeconds.
    r.set(end + 60_000);
    expect(r.core().takeFinished()).toBeNull();
    expect(r.core().nextAlarm).toBe(end + 45_000 + RANKED_1V1.recordRetrySeconds * 1000);
    r.set(end + 45_000 + RANKED_1V1.recordRetrySeconds * 1000);
    expect(r.core().takeFinished()).not.toBeNull();
    // Past its closing time, still trying: the closing waits for the next try (the alarm never spins on a closing that's due).
    const hours = RANKED_1V1.recordRetryHours * 3_600_000;
    r.set(r.record.closeAt! + 1000);
    expect(r.core().toRecord()).toBe(true);
    expect(r.core().takeFinished()).not.toBeNull();
    expect(r.core().nextAlarm).toBe(r.record.closeAt! + 1000 + RANKED_1V1.recordRetrySeconds * 1000);
    // RANKED_1V1.recordRetryHours after the end: given up, no more tries, and the alarm is the closing.
    r.set(end + hours - 1);
    expect(r.core().takeFinished()).not.toBeNull();
    r.set(end + hours);
    expect(r.core().takeFinished()).toBeNull();
    expect(r.core().recordGivenUp()).toBe(true);
    expect(r.core().nextAlarm).toBe(r.record.closeAt);
    // Once an outcome is in, never again.
    const r2 = playing();
    r2.send("w", { t: "move", uci: "e2e4", ply: 0 });
    r2.send("b", { t: "move", uci: "e7e5", ply: 1 });
    r2.send("w", { t: "resign" });
    expect(r2.core().takeFinished()).not.toBeNull();
    r2.core().recorded({ w: { change: null, coins: 0 }, b: { change: null, coins: 0 } });
    r2.set(r2.core().end!.at + 15_000);
    expect(r2.core().takeFinished()).toBeNull();
    expect(r2.core().nextAlarm).toBe(r2.record.closeAt);
  });

  it("a move resent for a ply already played (a reconnect) is never played twice, nor answered as a refusal", () => {
    const r = playing();
    r.send("w", { t: "move", uci: "e2e4", ply: 0 });
    r.send("b", { t: "move", uci: "e7e5", ply: 1 });
    const before = JSON.stringify(r.record.game);
    const sent = r.inbox.w.length;
    r.send("w", { t: "move", uci: "e2e4", ply: 0 });
    r.send("w", { t: "move", uci: "g1f3", ply: 0 });
    expect(JSON.stringify(r.record.game)).toBe(before);
    expect(r.inbox.w.slice(sent).filter((m) => m.t === "moveNo")).toEqual([]);
    // A ply ahead of the game: out of step, answered with the game.
    r.send("w", { t: "move", uci: "g1f3", ply: 5 });
    expect(r.last("w", "moveNo")).toMatchObject({ ply: 5, reason: "step" });
    expect(r.record.game!.moves).toEqual(["e2e4", "e7e5"]);
  });

  it("a disconnected player's clock keeps running: they come back to the same game, or lose on time", () => {
    const r = playing("bullet", "bullet");
    const start = r.record.game!.startsAt!;
    r.set(start + 1000);
    r.send("w", { t: "move", uci: "e2e4", ply: 0 });
    r.set(start + 2000);
    r.send("b", { t: "move", uci: "e7e5", ply: 1 });
    r.go("w");
    expect(r.last("b", "presence")?.connected).toEqual({ w: false, b: true });
    // Back 20 s later: the same game, 20 s gone from the clock.
    r.set(start + 22_000);
    r.come("w");
    const back = r.last("w", "welcome")!.game;
    expect(back).toMatchObject({ phase: "play", moves: ["e2e4", "e7e5"], running: true, turnAt: start + 2000, clocks: { w: 60_000 } });
    expect(r.last("b", "presence")?.connected).toEqual({ w: true, b: true });
    // Gone again, for good: the flag falls at the alarm.
    r.go("w");
    expect(r.core().nextAlarm).toBe(start + 2000 + 60_000);
    r.at(start + 2000 + 60_000);
    expect(r.core().end).toMatchObject({ result: "0-1", reason: "timeout", by: "w" });
    expect(r.last("b", "game")?.game.end?.reason).toBe("timeout");
  });

  it("draws: offered, seen by both, accepted; or declined", () => {
    const r = playing();
    r.send("w", { t: "draw" });
    expect(r.record.game!.drawOffer).toBeNull();
    r.send("w", { t: "move", uci: "e2e4", ply: 0 });
    r.send("b", { t: "move", uci: "e7e5", ply: 1 });
    r.send("w", { t: "draw" });
    expect(r.last("b", "draw")).toMatchObject({ drawOffer: "w", canOffer: { w: false, b: false } });
    r.send("b", { t: "drawNo" });
    expect(r.last("w", "draw")).toMatchObject({ drawOffer: null, canOffer: { w: false, b: true } });
    r.send("b", { t: "draw" });
    r.send("w", { t: "draw" });
    expect(r.last("b", "game")?.game.end).toMatchObject({ result: "1/2-1/2", reason: "agreement" });
  });

  it("an Accept after the offer lapsed (your own move went just before it) does nothing: it isn't a new offer of yours (Dec 30)", () => {
    const r = playing();
    r.send("w", { t: "move", uci: "e2e4", ply: 0 });
    r.send("b", { t: "move", uci: "e7e5", ply: 1 });
    r.send("b", { t: "draw" });
    r.send("w", { t: "move", uci: "g1f3", ply: 2 });
    expect(r.record.game).toMatchObject({ drawOffer: null, end: null });
    r.send("w", { t: "draw", accept: true });
    expect(r.record.game).toMatchObject({ drawOffer: null, end: null });
    // Offered by hand, it's an offer; and an Accept of one that stands is the draw.
    r.send("w", { t: "draw" });
    expect(r.record.game!.drawOffer).toBe("w");
    r.send("b", { t: "draw", accept: true });
    expect(r.record.game!.end).toMatchObject({ result: "1/2-1/2", reason: "agreement" });
  });

  it("a test's clock: each side's seconds and no increment", () => {
    const r = playing("rapid", "rapid", { testSeconds: 8 });
    expect(r.core().view().clock).toEqual({ baseSeconds: 8, incrementSeconds: 0 });
  });

  it("closes once the results have been up their time", () => {
    const r = playing();
    r.send("b", { t: "resign" });
    expect(r.record.closeAt).toBe(r.now() + RANKED_1V1.resultsKeepMinutes * 60_000);
    expect(r.core().nextAlarm).toBe(r.record.closeAt);
  });
});

describe("1 v 1's room: quick chat", () => {
  const pack = (r: ReturnType<typeof room>) => {
    r.core().chatOwned("w", []);
    r.core().chatOwned("b", []);
  };

  it("a known line goes to both; an unknown one is refused; the limits hold", () => {
    const r = started();
    pack(r);
    r.send("w", { t: "chat", say: "good-luck" });
    expect(r.last("b", "chat")?.line).toMatchObject({ from: "w", say: "good-luck", to: "all" });
    expect(r.last("w", "chat")?.line.say).toBe("good-luck");
    r.send("w", { t: "chat", say: "nonsense" });
    expect(r.last("w", "chatNo")).toMatchObject({ reason: "unknown" });
    r.send("w", { t: "chat", say: "gg" });
    expect(r.last("w", "chatNo")).toMatchObject({ reason: "gap" });
    r.set(r.now() + QUICK_CHAT.minGapMs);
    r.send("w", { t: "chat", say: "gg" });
    expect(r.last("b", "chat")?.line.say).toBe("gg");
  });

  it("muted (by side) or chat off: the other's lines aren't sent; unmuted, the log comes again", () => {
    const r = started();
    pack(r);
    r.send("b", { t: "chatPrefs", muted: ["w"] });
    const n = r.inbox.b.filter((m) => m.t === "chat").length;
    r.send("w", { t: "chat", say: "good-luck" });
    expect(r.inbox.b.filter((m) => m.t === "chat").length).toBe(n);
    r.send("b", { t: "chatPrefs", muted: [] });
    expect(r.last("b", "chatLog")?.lines.map((l) => l.say)).toEqual(["good-luck"]);
    r.send("w", { t: "chatPrefs", off: true });
    r.send("w", { t: "chat", say: "hi-all" });
    expect(r.last("w", "chatNo")).toMatchObject({ reason: "off" });
  });

  it("typed chat (Nov 7): White may type (signed in, chat on); Black reads typed lines only with chat on, on a device too young too (Dec 3)", () => {
    const r = started();
    pack(r);
    r.core().chatTyping("w", true);
    r.core().chatTyping("b", false);
    r.send("w", { t: "chat", say: "", text: "good luck  :knight:" });
    // Black hasn't turned chat on: not sent; on, the log brings it. White's own line shows, and says Black won't see it (Nov 25).
    expect(r.last("b", "chat")).toBeUndefined();
    expect(r.last("w", "chat")).toMatchObject({ line: { from: "w", say: "", text: "good luck :knight:" }, note: "Bo hasn't turned on typed chat, so they won't see this." });
    r.send("b", { t: "chatPrefs", typed: true });
    expect(r.last("b", "chatLog")?.lines.map((l) => l.text)).toEqual(["good luck :knight:"]);
    r.send("b", { t: "chat", say: "", text: "thanks" });
    expect(r.last("b", "chatNo")).toMatchObject({ reason: "typed", message: "Turn on chat to type." });
    r.send("w", { t: "chat", say: "", text: "add me on snapchat" });
    expect(r.last("w", "chatNo")).toMatchObject({ reason: "text", message: "No links or contact details in chat." });
    r.send("w", { t: "chat", say: "", text: "again" });
    expect(r.last("w", "chatNo")).toMatchObject({ reason: "gap" });
    // Black reads typed lines now: no note. Chat off there: White is told; a mute isn't told.
    r.set(r.now() + 6_000);
    r.send("w", { t: "chat", say: "", text: "nice" });
    expect(r.last("w", "chat")?.note).toBeUndefined();
    expect(r.last("b", "chat")?.line.text).toBe("nice");
    r.send("b", { t: "chatPrefs", off: true });
    r.set(r.now() + 6_000);
    r.send("w", { t: "chat", say: "", text: "hello?" });
    expect(r.last("w", "chat")).toMatchObject({ line: { text: "hello?" }, note: "Bo has chat off, so they won't see this." });
    r.send("b", { t: "chatPrefs", off: false, muted: ["w"] });
    r.set(r.now() + 6_000);
    r.send("w", { t: "chat", say: "", text: "muted?" });
    expect(r.last("w", "chat")).toMatchObject({ line: { text: "muted?" } });
    expect(r.last("w", "chat")?.note).toBeUndefined();
    r.send("b", { t: "chatPrefs", muted: [] });
    // (A device too young reads them the same way, Dec 3: reading is the device's `typed` alone. That its socket sends nothing, typed or
    // a quick line, is the game object's rule for each socket: duel-do.test.ts.)
  });

  it("a chat ban in force: refused with the ban (they still read); lifted, they can send", () => {
    const r = started();
    pack(r);
    r.core().chatStanding("w", { until: r.now() + 60_000 });
    r.send("w", { t: "chat", say: "good-luck" });
    expect(r.last("w", "chatNo")).toMatchObject({ reason: "mod", block: { until: r.now() + 60_000 } });
    r.send("b", { t: "chat", say: "good-luck" });
    expect(r.last("w", "chat")?.line.from).toBe("b");
    r.core().chatStanding("w", null);
    r.send("w", { t: "chat", say: "good-luck" });
    expect(r.last("b", "chat")?.line.from).toBe("w");
  });

  it("a chat report's lines (Dec 3, chat-report.ts): the other player's typed lines, for one of the two players only", () => {
    const r = started();
    pack(r);
    r.core().chatTyping("w", true);
    r.send("w", { t: "chat", say: "", text: "you will lose" });
    r.set(r.now() + 6_000);
    r.send("w", { t: "chat", say: "good-luck" });
    expect(r.core().typedLinesFor("uw", "ub", 0).map((l) => l.text)).toEqual(["you will lose"]);
    // Not the reporter's own, nobody else's report, nothing before `since`.
    expect(r.core().typedLinesFor("ub", "uw", 0)).toEqual([]);
    expect(r.core().typedLinesFor("uw", "someone", 0)).toEqual([]);
    expect(r.core().typedLinesFor("uw", "ub", r.now())).toEqual([]);
    // Held apart from the chat's log (the review of #1220, S1): the other player's chatter pushes it out of the log, not out of the hold.
    r.core().chatTyping("b", true);
    for (let i = 0; i <= QUICK_CHAT.logSize; i++) {
      r.set(r.now() + 6_000);
      r.send("b", { t: "chat", say: "", text: `chatter ${i}` });
    }
    expect(r.core().r.chat.lines.some((l) => l.text === "you will lose")).toBe(false);
    expect(r.core().typedLinesFor("uw", "ub", 0).map((l) => l.text)).toEqual(["you will lose"]);
  });
});

describe("a Weekly Cup game's room (DuelRecord.event: docs/areas/events.md)", () => {
  function cupRoom(startsAt?: number) {
    let now = T0;
    const conn: Record<Color, boolean> = { w: false, b: false };
    const io: DuelIO = { now: () => now, send: () => undefined, connected: (c) => conn[c] };
    const record = newDuelRecord("CUPAB", now, { w: player("uw", "Wendy"), b: player("ub", "Bo") }, { event: { id: "wc-2026-12-05", round: 2, rounds: 7, board: 3, ...(startsAt ? { startsAt } : {}) } });
    const core = () => new DuelCore(record, io);
    core().startEvent();
    return { record, core, at: (t: number) => ((now = t), core().alarm()), conn };
  }
  it("starts as it's made, with nobody connected: the versus moment, no vote, Blitz 3+2; its view names the event", () => {
    const r = cupRoom();
    expect(r.record.game).not.toBeNull();
    r.at(T0 + VERSUS + 10);
    expect(r.record.game!.control).toBe("blitz");
    const v = r.core().view();
    expect(v.event).toEqual({ id: "wc-2026-12-05", name: "Weekly Cup", round: 2, rounds: 7, board: 3 });
    expect(r.record.noShow).toBeNull();
  });
  it("nobody moves: White loses by forfeit after the event's 30 seconds; recorded with its event, nothing of ranked's leave rules", () => {
    const r = cupRoom();
    r.at(T0 + VERSUS + OVERLAY + 29_000);
    expect(r.core().end).toBeNull();
    r.at(T0 + VERSUS + OVERLAY + 30_000);
    expect(r.core().end).toMatchObject({ result: "0-1", reason: "no_first_move", by: "w" });
    expect(r.record.conduct).toEqual({});
    const f = r.core().takeFinished();
    expect(f).toMatchObject({ result: "0-1", event: { id: "wc-2026-12-05", round: 2, board: 3 }, seen: { w: false, b: false } });
  });
  it("resigned in its versus moment, before it has a control: stored as the 3+2 it was set up with, not the vote's default", () => {
    const r = cupRoom();
    r.conn.w = true;
    r.core().connect("w");
    expect(r.core().phase()).toBe("versus");
    r.core().message("w", { t: "resign" });
    expect(r.record.game!.control).toBeNull();
    expect(r.core().takeFinished()).toMatchObject({ result: "0-1", reason: "resign", control: "blitz" });
  });
  it("its round's start shown in advance: the versus moment until then, the room's alarm at it, the first move due 30 s on (the audit's issue 4)", () => {
    const start = T0 + 120_000;
    const r = cupRoom(start);
    expect(r.core().phase(T0 + 1000)).toBe("versus");
    expect(r.core().view().voteAt).toBe(start);
    expect(r.core().nextAlarm).toBe(start);
    r.at(start - 1);
    expect(r.core().phase()).toBe("versus");
    r.at(start + OVERLAY + 29_000);
    expect(r.core().end).toBeNull();
    r.at(start + OVERLAY + 30_000);
    expect(r.core().end).toMatchObject({ result: "0-1", reason: "no_first_move", by: "w" });
  });
});
