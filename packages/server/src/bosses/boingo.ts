/**
 * Boingo on the lobby server (his rules: packages/chess/src/bosses/boingo.ts; the mini-game's: core stack.ts): his tower, timed here as the
 * crowd's turn begins (nobody's clock running). Each person plays it on their own device and sends their run as it ends ("stackRun": the
 * ms of each tap from its row's start). The server checks it against the rules (core stackRun) and against its own clock: a run can't have
 * taken longer than the time from the tower's start to now (BOSS_POWERS.boingoStack.introMs and the run's own length, with STACK_GRACE_MS
 * for the two clocks); one that fails either counts as a miss on row 1. One run a person, while the tower is on. Once everyone still in
 * has sent theirs (a short hold, so the last tower stands a beat) or the longest a tower can take has passed, the runner's verdict (the
 * crowd's median: boingoBattle.finishStack), everyone sees the pieces come back and the piece he takes off, then on with the match.
 */
import { BOSS_POWERS, stackMaxMs, stackRun } from "@chessroyale/core";
import type { NetStack } from "@chessroyale/chess";
import type { BossLobby } from "./base.ts";

/** How far a run may claim to have run past the server's own clock (the device's start is the server's, read through its clock offset). */
export const STACK_GRACE_MS = 1500;

/** What everyone gets of the tower on: its key, its start and, once judged, when its verdict came (server time). */
const net = (lobby: BossLobby): NetStack => {
  const s = lobby.r.stack!;
  return { key: s.key, at: s.at, ...(s.doneAt !== undefined ? { doneAt: s.doneAt } : {}) };
};

/** The tower begins: the boss's screen with it to everyone; its end timed here (the longest a tower can take, and the late grace). */
function startStack(lobby: BossLobby) {
  const at = lobby.now();
  lobby.r.phase = "boss";
  lobby.r.stack = { key: `s-${++lobby.r.counter}`, at, runs: {} };
  lobby.broadcastBoss(0, { stack: net(lobby) });
  lobby.setTimer("stack", at + stackMaxMs() + lobby.settings.lateGraceMs);
}

/** Everyone still in has sent a run (a person at no screen holds nobody up once everyone here has: roundHumans). */
function allIn(lobby: BossLobby): boolean {
  const s = lobby.r.stack;
  const alive = new Set(lobby.runner?.alive().filter((p) => !p.isBot).map((p) => p.id) ?? []);
  const here = lobby.r.humans.filter((h) => h.connected && alive.has(h.id));
  return !!s && here.every((h) => s.runs[h.id] !== undefined);
}

/**
 * The verdict, then (after the pieces come back and its moment) on with the match. Called by its timer, and as the last run comes in
 * or someone leaves (`early`: only if everyone still in has sent theirs).
 */
function stackStep(lobby: BossLobby, early = false) {
  const s = lobby.r.stack;
  const runner = lobby.runner;
  if (!s || !runner || lobby.r.phase !== "boss") return;
  if (s.doneAt === undefined) {
    if (early) {
      if (!allIn(lobby) || s.allIn) return;
      // (The last run in: its tower holds a beat on that screen before the verdict.)
      s.allIn = true;
      return lobby.setTimer("stack", lobby.now() + BOSS_POWERS.boingoStack.holdMs);
    }
    runner.applyStep(s.runs, "stack");
    s.doneAt = lobby.now();
    const show = BOSS_POWERS.boingoStack.outroMs + (runner.boss?.powers?.stack?.done?.outcome === "none" ? 0 : BOSS_POWERS.boingoStack.resultMs);
    lobby.broadcastBoss(s.doneAt + show, { stack: net(lobby) });
    return lobby.setTimer("stack", s.doneAt + show);
  }
  if (early) return;
  lobby.r.stack = undefined;
  lobby.nextRound();
}

/**
 * A player's run as it ended (`taps`: ms from each row's start), while the tower is on and before its verdict: once, from someone still
 * in. Kept as sent when the rules can have it and the server's clock allows it (stackRun; its length from the tower's start no later than
 * now, with STACK_GRACE_MS); else kept as a miss on row 1. No taps (a device that watches: it heard of the tower too late; or row 1's time
 * ran out) is kept as none, whenever it comes: the verdict leaves it out (stackVerdict), so it neither holds the tower up nor counts as a
 * height (the review of #1413, M1). The last one in brings the verdict sooner.
 */
function stackTaps(lobby: BossLobby, playerId: string, key: unknown, taps: unknown) {
  const s = lobby.r.stack;
  if (!s || s.key !== key || s.doneAt !== undefined || lobby.r.phase !== "boss" || s.runs[playerId] !== undefined) return;
  if (!lobby.runner?.alive().some((p) => p.id === playerId && !p.isBot)) return;
  if (Array.isArray(taps) && !taps.length) {
    s.runs[playerId] = [];
    return stackStep(lobby, true);
  }
  const run = stackRun(taps);
  const ranTo = s.at + BOSS_POWERS.boingoStack.introMs + run.ms;
  s.runs[playerId] = run.ok && ranTo <= lobby.now() + STACK_GRACE_MS ? [...(taps as number[])] : "impossible";
  stackStep(lobby, true);
}

/** His part on the lobby server. */
export const boingoLobby = { startStack, stackStep, stackTaps };
