import { describe, expect, it } from "vitest";
import { BOSS_POWERS, DASH_HANG_ON, DASH_STALL, DASH_TAP, DEFAULT_SETTINGS, RAID_SETTINGS, mulberry32, type Settings } from "@chessroyale/core";
import { MatchRunner, hangOnTimeline, legalMoves, rushTimeline, sanLineToUci, stallTimeline, timeoutChoices, type BoardScore, type Opening, type ScoredMove, type ServerMessage } from "@chessroyale/chess";
import { LobbyCore, newLobbyRecord } from "../src/lobby.ts";

/**
 * Dash online (docs/decisions/2026-11-03-dash.md): the server sets every clock against him. A raid's move timer after his slap is
 * slapMoveSeconds shorter; a scrambled move's deadline is scrambleSeconds from its start, and a pick after it (and its grace) is
 * refused; nobody picking in time gets the timeout move played for the crowd from the host's scores (the flag), never a loss.
 */

type Msg = ServerMessage;
const hash = (s: string) => {
  let h = 2166136261;
  for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return (h >>> 0) / 4294967296;
};
const line = sanLineToUci(["e4", "e5", "Nf3", "Nc6", "Bb5", "a6", "Ba4", "Nf6", "O-O", "Be7", "Re1", "b5", "Bb3", "d6", "c3", "O-O"]);
const library: Opening[] = Array.from({ length: 30 }, (_, i) => ({ id: `o${i}`, eco: "C88", name: `O${i}`, family: `F${i}`, unusual: false, moves: line, namedPlies: line.length, expected: Object.fromEntries(line.map((_, n) => [n, 0.5])) }));

function dashLobby(test: string, players = ["P1", "P2"]) {
  let now = 1_000_000;
  const inbox = new Map<string, Msg[]>();
  const settings = { ...DEFAULT_SETTINGS, roundsPerStage: 1, firstStageRounds: 1, boardIntroSeconds: 0, ...RAID_SETTINGS, lastStandFrom: 999, bossId: "dash", bossUnfinished: true, bossStumbleBelow: 0, bossPowerTest: test } as Settings;
  const core = new LobbyCore(newLobbyRecord("DASHX", now), { now: () => now, send: (id, msg) => inbox.set(id, [...(inbox.get(id) ?? []), msg as Msg]), icon: () => undefined }, library, mulberry32(7), settings);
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
  /** The host's scores: every legal move scored, the best by a hash; its moves, best first, with their losses; the moves the job allowed (null: every legal one). */
  const scored = new Map<string, ScoredMove[]>();
  const allowedAt = new Map<string, readonly string[] | null>();
  const hostScores = () => {
    const req = last("p1", "scoreRequest");
    if (!req) return false;
    const boards: BoardScore[] = req.jobs.map((j) => {
      const legal = j.allowed ?? legalMoves(j.fen);
      const exp = Object.fromEntries(legal.map((m) => [m, 0.3 + 0.4 * hash(j.fen + m)]));
      const best = legal.reduce((a, b) => (exp[b]! > exp[a]! ? b : a));
      allowedAt.set(j.fen, j.allowed ?? null);
      scored.set(j.fen, [...legal].sort((a, b) => exp[b]! - exp[a]!).map((move) => ({ move, expected: exp[move]!, loss: (exp[best]! - exp[move]!) * 100 })));
      return { boardId: j.boardId, bestMove: best, bestExpected: exp[best]!, expectedAfter: exp, botPicks: {}, botThinkMs: {} };
    });
    core.message("p1", { t: "scores", key: req.key, boards });
    drop("p1", "scoreRequest");
    return true;
  };
  /** His turn: answered with his first legal move (a capture when he has one, so his slap can come). */
  const hisTurn = () => {
    for (let i = 0; i < 12 && !last("p1", "bossRequest") && core.save().phase !== "play"; i++) advance(5_000);
    const req = last("p1", "bossRequest");
    if (!req) return;
    drop("p1", "bossRequest");
    const fen = runner().boards.get(runner().state.boards[0]!)!.fen;
    const moves = legalMoves(fen);
    const capture = moves.find((m) => fen.split(" ")[0]!.includes("/") && isCapture(fen, m));
    core.message("p1", { t: "bossMove", key: req.key, move: capture ?? moves[0]! });
  };
  const toRound = () => {
    for (let i = 0; i < 20 && core.save().phase !== "play"; i++) {
      if (runner()?.bossToMove()) hisTurn();
      else advance(2_000);
    }
    return last("p1", "round")!;
  };
  const crowdPlays = () => {
    const r = toRound();
    const ok = r.boss?.powers?.allowed ?? legalMoves(r.board!.fen);
    const m = ok.find((x) => x === "b1c3" || x === "g1f3" || x === "b8c6" || x === "g8f6") ?? ok[0]!;
    for (const id of players.map((x) => x.toLowerCase())) core.message(id, { t: "pick", key: last(id, "round")!.key, move: m });
    expect(hostScores()).toBe(true);
  };
  advance(1000);
  advance(60_000);
  return { core, inbox, last, advance, runner, toRound, crowdPlays, hostScores, scored, allowedAt, now: () => now, settings };
}

/** The move takes a piece on `fen` (the square it lands on holds one). */
function isCapture(fen: string, move: string): boolean {
  const rows = fen.split(" ")[0]!.split("/");
  const file = move.charCodeAt(2) - 97;
  const rank = Number(move[3]);
  let x = 0;
  for (const c of rows[8 - rank]!) {
    if (/\d/.test(c)) x += Number(c);
    else {
      if (x === file) return true;
      x++;
    }
  }
  return false;
}

describe("Dash online: the server's clocks", () => {
  it("his slap (the test switch: his first move) makes the raid's next move timer slapMoveSeconds shorter, set by the server", () => {
    const L = dashLobby("clockslap");
    L.crowdPlays();
    const r = L.toRound();
    const d = L.runner().boss!.powers!.dash!;
    expect(d.slap).toMatchObject({ bank: false, ms: BOSS_POWERS.slapMoveSeconds * 1000 });
    expect(r.moveClock).toBe(RAID_SETTINGS.moveClockSeconds! - BOSS_POWERS.slapMoveSeconds);
    expect(r.deadline - r.startsAt).toBeLessThanOrEqual((RAID_SETTINGS.moveClockSeconds! - BOSS_POWERS.slapMoveSeconds) * 1000);
  });

  it("a scrambled move's deadline is its seconds (the battle's first: 5 s) from its start; a pick after it is refused; nobody in time: a move from the host's top moves is played, the battle goes on", () => {
    const L = dashLobby("scramble");
    // (The test switch: its warning as the second turn begins, the scramble as the third does.)
    L.crowdPlays();
    L.crowdPlays();
    const r = L.toRound();
    expect(L.runner().boss!.powers!.events.some((e) => e.kind === "scramble")).toBe(true);
    const first = BOSS_POWERS.scrambleSeconds[0]!;
    expect(first).toBe(5);
    expect(r.moveClock).toBe(first);
    for (const id of ["p1", "p2"]) {
      const mine = L.last(id, "round")!;
      expect(mine.deadline - mine.startsAt).toBe(first * 1000);
    }
    // A pick after the deadline and its grace: refused (the server's word, not the device's).
    const fen = r.board!.fen;
    L.advance(first * 1000 + L.settings.lateGraceMs + 1);
    L.core.message("p2", { t: "pick", key: r.key, move: legalMoves(fen)[0]! });
    expect(L.hostScores()).toBe(true);
    // Nobody picked in time: the flag's move, the timeout move of the host's scores (TIMEOUT_MOVE), played for the crowd; no loss on time.
    const played = L.runner().boards.get(L.runner().state.boards[0]!)!.history.at(-1);
    const d = L.runner().boss!.powers!.dash!;
    expect(d.flags).toBe(1);
    expect(d.flag!.move).toBe(played);
    expect(timeoutChoices(fen, L.allowedAt.get(fen)!, L.scored.get(fen)!)).toContain(played);
    expect(L.runner().boss!.result ?? null).toBeNull();
    // The next move is scrambled too, its jab first.
    const next = L.toRound();
    expect(next.moveClock).toBe(first);
    expect(L.runner().boss!.powers!.events.some((e) => e.kind === "flag")).toBe(true);
  });
});

/**
 * Dash's "Hang on" online (Eric, Nov 26; docs/decisions/2026-11-26-dash-hang-on.md): screen only. The server holds his move for its
 * whole timeline (his thinking's least, as for the pop-off: popOffMs) and sends it as ever; the crowd's next round is the same as
 * without it, only later (nobody's clock ran while he thought).
 */
describe("Dash online: his \"Hang on\"", () => {
  /** Two crowd moves (his second turn's thinking: the gag), the host answering his move at once; when his move landed after the request. */
  function toGag(test: string) {
    const L = dashLobby(test);
    L.crowdPlays();
    L.toRound();
    L.crowdPlays();
    for (let i = 0; i < 100 && !L.last("p1", "bossRequest"); i++) L.advance(100);
    const asked = L.now();
    const req = L.last("p1", "bossRequest")!;
    const board = () => L.runner().boards.get(L.runner().state.boards[0]!)!;
    const plies = board().history.length;
    L.inbox.set("p1", (L.inbox.get("p1") ?? []).filter((m) => m.t !== "bossRequest"));
    L.core.message("p1", { t: "bossMove", key: req.key, move: legalMoves(board().fen)[0]! });
    let landed = board().history.length > plies ? L.now() : undefined;
    for (let i = 0; i < 200 && landed === undefined; i++) {
      L.advance(100);
      if (board().history.length > plies) landed = L.now();
    }
    return { L, asked, landed: landed!, round: L.toRound() };
  }

  it("holds his move for the gag's whole timeline and its margin, his move then played as ever; the next round's clock as without it", () => {
    const gag = toGag("hangon");
    const plain = toGag("");
    expect(gag.L.runner().boss!.powers!.dash!.popOff).toEqual({ at: 2, hangOn: true });
    const hold = hangOnTimeline().total + DASH_HANG_ON.tailMs;
    expect(gag.landed - gag.asked).toBeGreaterThanOrEqual(hold - 100);
    expect(gag.landed - gag.asked).toBeLessThanOrEqual(hold + 200);
    // (Without it his move comes at once, at his usual dashThinkMs.)
    expect(plain.landed - plain.asked).toBeLessThan(1500);
    // (The game the same: the moves, the next round's clock; the round only later.)
    const hist = (x: typeof gag) => x.L.runner().boards.get(x.L.runner().state.boards[0]!)!.history;
    expect(hist(gag)).toEqual(hist(plain));
    expect(gag.round.moveClock).toBe(plain.round.moveClock);
    expect(gag.round.deadline - gag.round.startsAt).toBe(plain.round.deadline - plain.round.startsAt);
    expect(gag.round.startsAt).toBeGreaterThanOrEqual(gag.landed);
  });

  it("sends when its hold began with every message of his thinking (popOff.since), the same to a device back in the middle of it, so its gag runs from there, not from 0", () => {
    const L = dashLobby("hangon");
    L.crowdPlays();
    L.toRound();
    const before = L.now();
    L.crowdPlays();
    for (let i = 0; i < 100 && !L.last("p1", "bossRequest"); i++) L.advance(100);
    const thinking = (id: string) => (L.inbox.get(id) ?? []).filter((m): m is Extract<Msg, { t: "boss" }> => m.t === "boss" && !!m.thinking && !!m.boss.powers?.dash?.popOff?.hangOn);
    const since = thinking("p1")[0]!.boss.powers!.dash!.popOff!.since!;
    expect(since).toBeGreaterThanOrEqual(before);
    expect(since).toBeLessThanOrEqual(L.now());
    for (const m of thinking("p1")) expect(m.boss.powers!.dash!.popOff!.since).toBe(since);
    // (A phone back 5 s into it: its thinking message carries the same start.)
    L.advance(5_000);
    const token = L.last("p2", "welcome")!.token;
    L.inbox.set("p2", []);
    // (The last `true`: its app answers steps, hello's `steps`, as the app says it.)
    L.core.connect(token, "P2", "phone", false, 1500, undefined, undefined, null, null, false, {}, false, false, true);
    expect(thinking("p2").at(-1)?.boss.powers!.dash!.popOff!.since).toBe(since);
    // (No start on any other turn's messages: the plain pop-off off, the next round's none.)
    expect(L.toRound().boss?.powers?.dash?.popOff?.since).toBeUndefined();
  });
});

/**
 * Dash's Scramble Rush online (Nov 6; docs/decisions/2026-11-06-dash-v2.md): the server times it as the crowd's turn begins, keeps
 * each person's placements sent in their ten seconds (none after them), and judges them with the rules' own code as time's up: the
 * crowd's mean under needCorrect, his extra move asked of the host before the crowd's turn. The game's board never changes.
 */
describe("Dash online: the Scramble Rush", () => {
  /** To the Rush (the test switch: warned as the second turn begins, it comes as the third does): its message and the position it froze. */
  function toRush() {
    const L = dashLobby("rush");
    L.crowdPlays();
    // (The warning a turn ahead: the second turn's round as ever, its event out, nothing swept.)
    const warned = L.toRound();
    expect(warned.boss?.powers?.events.some((e) => e.kind === "rushWarn")).toBe(true);
    expect(L.runner().boss!.powers!.dash!.rush ?? null).toBeNull();
    L.crowdPlays();
    for (let i = 0; i < 20 && !L.last("p1", "boss")?.rush; i++) {
      if (L.runner().bossToMove()) {
        const req = L.last("p1", "bossRequest");
        if (req) {
          L.inbox.set("p1", []);
          L.core.message("p1", { t: "bossMove", key: req.key, move: legalMoves(L.runner().boards.get(L.runner().state.boards[0]!)!.fen)[0]! });
          continue;
        }
      }
      L.advance(2_000);
    }
    const msg = L.last("p1", "boss")!;
    expect(msg.rush).toBeTruthy();
    const fen = L.runner().boards.get(L.runner().state.boards[0]!)!.fen;
    return { L, rush: msg.rush!, moves: msg.boss.powers!.dash!.rush!.moves, fen };
  }
  const back = (moves: readonly { from: string }[], n: number) => Object.fromEntries(moves.slice(0, n).map((m) => [m.from, m.from]));

  it("both put 4 back in their ten seconds: held, no extra move, the crowd's turn; a placement before the ten seconds is refused", () => {
    const { L, rush, moves, fen } = toRush();
    const tl = rushTimeline();
    // (Before the ten seconds: not kept.)
    L.core.message("p1", { t: "rushPlace", key: rush.key, places: back(moves, 6) });
    L.advance(tl.placeAt + 500 - (L.now() - rush.at));
    for (const id of ["p1", "p2"]) L.core.message(id, { t: "rushPlace", key: rush.key, places: back(moves, 4) });
    L.advance(tl.placeUntil + L.settings.lateGraceMs + 10 - (L.now() - rush.at));
    const judged = L.runner().boss!.powers!.dash!.rush!;
    expect(judged.correct).toBe(4);
    expect(judged.extra).toBeUndefined();
    expect(L.runner().boards.get(L.runner().state.boards[0]!)!.fen).toBe(fen);
    expect(L.last("p1", "boss")!.boss.powers!.dash!.rush!.correct).toBe(4);
    L.advance(tl.total - tl.placeUntil + 10);
    expect(L.toRound().board!.fen).toBe(fen);
  });

  it("Eric, Nov 6: each piece moved at most movesPerPiece (2) times, kept by the server: a third move of one is refused", () => {
    const { L, rush, moves } = toRush();
    const tl = rushTimeline();
    L.advance(tl.placeAt + 500 - (L.now() - rush.at));
    const [a, b, c] = moves;
    // p1: the first piece onto b's old square, then c's, then home (refused: a third move); p2 puts it home on its first.
    const sends = [{ [a!.from]: b!.from }, { [a!.from]: c!.from }, { [a!.from]: a!.from }];
    for (const places of sends) L.core.message("p1", { t: "rushPlace", key: rush.key, places });
    L.core.message("p2", { t: "rushPlace", key: rush.key, places: { [a!.from]: a!.from } });
    const kept = (L.core as unknown as { r: { rush: { places: Record<string, Record<string, string>>; moved: Record<string, Record<string, number>> } } }).r.rush;
    expect(kept.places.p1![a!.from]).toBe(c!.from);
    expect(kept.moved.p1![a!.from]).toBe(BOSS_POWERS.dashScramble.movesPerPiece);
    expect(kept.places.p2![a!.from]).toBe(a!.from);
    // (Its other pieces still move: p1 puts b home.)
    L.core.message("p1", { t: "rushPlace", key: rush.key, places: { ...kept.places.p1, [b!.from]: b!.from } });
    expect(kept.places.p1![b!.from]).toBe(b!.from);
  });

  it("3 back on average (one 6, one 0), or a late placement: he moves again, asked of the host as his extra move, before the crowd's turn", () => {
    const { L, rush, moves, fen } = toRush();
    const tl = rushTimeline();
    L.advance(tl.placeAt + 500 - (L.now() - rush.at));
    L.core.message("p1", { t: "rushPlace", key: rush.key, places: back(moves, 6) });
    L.advance(tl.placeUntil + L.settings.lateGraceMs + 10 - (L.now() - rush.at));
    // (After the ten seconds and the grace: not kept.)
    L.core.message("p2", { t: "rushPlace", key: rush.key, places: back(moves, 6) });
    expect(L.runner().boss!.powers!.dash!.rush).toMatchObject({ correct: 3, extra: "due" });
    expect(L.runner().boards.get(L.runner().state.boards[0]!)!.fen).toBe(fen);
    L.advance(tl.total - tl.placeUntil + 10);
    const req = L.last("p1", "bossRequest")!;
    expect(req.step?.kind).toBe("extra");
  });
});

describe("Dash's stall skit online (Eric, Nov 17)", () => {
  /** Steps the lobby's clock to `t`, 100 ms at a time (each step fires a timer due by then). */
  const until = (l: ReturnType<typeof dashLobby>, t: number) => {
    while (l.now() < t) l.advance(Math.min(100, t - l.now()));
  };
  const stalls = (l: ReturnType<typeof dashLobby>, id: string) => (l.inbox.get(id) ?? []).filter((m): m is Extract<Msg, { t: "stall" }> => m.t === "stall");

  it("on a move clock: the slam at half of it, his fake move at three quarters, each stopping the clock (every deadline, the bots' too); recorded once; a pick in the hold kept, timed on the clock; the position as it was", () => {
    const l = dashLobby("", ["P1", "P2"]);
    l.toRound();
    const rec = l.core.save();
    const round = rec.round!;
    const clock = l.runner().moveClock() * 1000;
    const { startedAt, deadline } = round;
    const fen = l.runner().boards.get(l.runner().state.boards[0]!)!.fen;
    // (Planned as the round opened, by the same rules solo uses: a copy of the runner as solo holds it plans the same.)
    expect(round.stall?.plan).toEqual({ tapAt: null, slamAt: Math.round(clock * DASH_STALL.slamShare), fakeAt: Math.round(clock * DASH_STALL.fakeShare), move: round.stall!.plan.move });
    const copy = MatchRunner.restore(structuredClone(l.runner().snapshot()), { settings: l.runner().settings, rng: mulberry32(1), engines: [], library });
    expect(copy.stallPlan()).toEqual(round.stall!.plan);
    // One picks early; the other doesn't: the round is still open.
    l.core.message("p1", { t: "pick", key: round.key, move: legalMoves(fen)[0]! });
    until(l, startedAt + clock * DASH_STALL.slamShare - 150);
    expect(stalls(l, "p2")).toEqual([]);
    until(l, startedAt + clock * DASH_STALL.slamShare + 100);
    const [slam] = stalls(l, "p2");
    expect(slam).toMatchObject({ beat: "slam", deadline: deadline + DASH_STALL.slamMs });
    expect(slam!.until - slam!.at).toBe(DASH_STALL.slamMs);
    // (Those who've picked see it too.)
    expect(stalls(l, "p1").map((m) => m.beat)).toEqual(["slam"]);
    // The fake move comes when the clock (its pause left out) reaches three quarters.
    until(l, slam!.until + clock * (DASH_STALL.fakeShare - DASH_STALL.slamShare) - 150);
    expect(stalls(l, "p2").length).toBe(1);
    until(l, slam!.until + clock * (DASH_STALL.fakeShare - DASH_STALL.slamShare) + 100);
    const fake = stalls(l, "p2")[1]!;
    const total = stallTimeline().total;
    expect(fake).toMatchObject({ beat: "fake", move: round.stall!.plan.move, deadline: deadline + DASH_STALL.slamMs + total });
    expect(fake.until - fake.at).toBe(total);
    expect(fake.alone).toBeUndefined();
    expect(l.runner().boss!.powers!.dash!.stall).toEqual({ at: l.runner().boss!.crowdMoves, move: round.stall!.plan.move });
    // (A reconnect mid-skit gets the round with its beat and the deadline it moved to.)
    expect(rec.last["p2"]).toMatchObject({ t: "round", deadline: fake.deadline, stall: { beat: "fake", move: fake.move } });
    // A pick that reaches the server in the hold counts (nobody's pick is lost), timed on the clock: the pauses left out.
    until(l, fake.at + 1000);
    l.core.message("p2", { t: "pick", key: round.key, move: legalMoves(fen)[1]! });
    const pick = l.core.save().round?.picks["p2"];
    expect(pick?.thinkMs).toBeGreaterThanOrEqual(Math.round(clock * DASH_STALL.fakeShare) - 150);
    expect(pick?.thinkMs).toBeLessThanOrEqual(Math.round(clock * DASH_STALL.fakeShare) + 150);
    // (Nothing on the board changed.)
    expect(l.runner().boards.get(l.runner().state.boards[0]!)!.fen).toBe(fen);
  });

  it("each once a battle, apart (Eric: \"each still occur once per game\"): the slam spent as it starts, never a second; a move between it and the fake move leaves the fake move for a later move, alone; a King's strike before the slam leaves both for later", () => {
    const l = dashLobby("", ["P1"]);
    l.toRound();
    let round = l.core.save().round!;
    const clock = l.runner().moveClock() * 1000;
    const pick = () => l.core.message("p1", { t: "pick", key: l.core.save().round!.key, move: (l.runner().crowdAllowed() ?? legalMoves(l.runner().boards.get(l.runner().state.boards[0]!)!.fen))[0]! });
    expect(round.stall?.next).toBe("slam");
    // The King's strike before the slam: nothing of the skit comes on this move, and it stays armed.
    until(l, round.startedAt + 1000);
    expect(l.runner().boss!.kingCharges).toBeGreaterThan(0);
    l.core.message("p1", { t: "king", key: round.key, strike: true });
    expect(l.core.save().round!.strike).toBeDefined();
    expect(l.core.save().round!.stall?.next).toBeUndefined();
    until(l, l.core.save().round!.deadline - 100);
    expect(stalls(l, "p1")).toEqual([]);
    pick();
    expect(l.hostScores()).toBe(true);
    expect(l.runner().boss!.powers!.dash!.stall ?? null).toBeNull();
    // The next move: planned again. The slam comes and spends it; the move goes in before the fake move, so that never comes.
    l.toRound();
    round = l.core.save().round!;
    expect(round.stall?.next).toBe("slam");
    l.inbox.set("p1", []);
    until(l, round.startedAt + clock * DASH_STALL.slamShare + 100);
    expect(stalls(l, "p1").map((m) => m.beat)).toEqual(["slam"]);
    expect(l.runner().boss!.powers!.dash!.slam).toEqual({ at: l.runner().boss!.crowdMoves });
    pick();
    expect(l.hostScores()).toBe(true);
    expect(l.runner().boss!.powers!.dash!.stall ?? null).toBeNull();
    // The next move: the fake move alone at three quarters, no slam first; its pause only (no slam's). (His clock tap spent earlier,
    // so the move is the fake move's: his tap's own move is the next test's.)
    const spent = l.runner().boss!.powers!.dash!;
    spent.tap = { at: -1 };
    l.toRound();
    round = l.core.save().round!;
    expect(round.stall?.plan.slamAt).toBeNull();
    expect(round.stall?.next).toBe("fake");
    const { deadline } = round;
    l.inbox.set("p1", []);
    until(l, round.startedAt + clock * DASH_STALL.fakeShare + 100);
    const total = stallTimeline().total;
    expect(stalls(l, "p1")).toEqual([expect.objectContaining({ beat: "fake", alone: true, move: round.stall!.plan.move, deadline: deadline + total })]);
    expect(l.runner().boss!.powers!.dash!.stall).toEqual({ at: l.runner().boss!.crowdMoves, move: round.stall!.plan.move });
    until(l, l.core.save().round!.stall!.fake!.until + 100);
    pick();
    expect(l.hostScores()).toBe(true);
    // Never again: no plan on the moves after, and no beat however long the move takes.
    for (let n = 0; n < 2; n++) {
      l.toRound();
      round = l.core.save().round!;
      expect(round.stall).toBeUndefined();
      l.inbox.set("p1", []);
      until(l, round.deadline - 100);
      expect(stalls(l, "p1")).toEqual([]);
      pick();
      expect(l.hostScores()).toBe(true);
    }
  });

  it("his clock tap (Eric, Nov 17; ?power=clocktap: from move 1): at 30% of the move clock, no clock stopped, everyone told; nothing more of his on its move however long it takes (\"the bigger gag is reserved for another turn\"); the next slow move has the slam; once a battle", () => {
    const l = dashLobby("clocktap", ["P1"]);
    l.toRound();
    let round = l.core.save().round!;
    const clock = l.runner().moveClock() * 1000;
    const pick = () => l.core.message("p1", { t: "pick", key: l.core.save().round!.key, move: (l.runner().crowdAllowed() ?? legalMoves(l.runner().boards.get(l.runner().state.boards[0]!)!.fen))[0]! });
    expect(round.stall?.plan).toMatchObject({ tapAt: Math.round(clock * DASH_TAP.afterShare), slamAt: Math.round(clock * DASH_STALL.slamShare) });
    expect(round.stall?.next).toBe("tap");
    const { deadline } = round;
    l.inbox.set("p1", []);
    until(l, round.startedAt + clock * DASH_TAP.afterShare + 100);
    const [tapped] = stalls(l, "p1");
    expect(tapped).toMatchObject({ beat: "tap", deadline });
    expect(tapped!.until).toBe(tapped!.at);
    expect(l.runner().boss!.powers!.dash!.tap).toEqual({ at: l.runner().boss!.crowdMoves });
    expect(l.core.save().round!.deadline).toBe(deadline);
    // (A reconnect: the round as it's re-sent carries the tap, so the screen shows him lying.)
    expect((l.core.save().last.p1 as { stall?: { beat: string } } | undefined)?.stall?.beat).toBe("tap");
    until(l, deadline - 100);
    expect(stalls(l, "p1").map((m) => m.beat)).toEqual(["tap"]);
    expect(l.runner().boss!.powers!.dash!.slam ?? null).toBeNull();
    pick();
    expect(l.hostScores()).toBe(true);
    // The next move: the skit, no tap; its slam at half the clock.
    l.toRound();
    round = l.core.save().round!;
    expect(round.stall?.plan.tapAt).toBeNull();
    expect(round.stall?.next).toBe("slam");
    l.inbox.set("p1", []);
    until(l, round.startedAt + clock * DASH_STALL.slamShare + 100);
    expect(stalls(l, "p1").map((m) => m.beat)).toEqual(["slam"]);
  });

  it("a beat whose alarm fires late, with the round's deadline gone: dropped; nobody's deadline moves back and the round locks as it would have", () => {
    const l = dashLobby("", ["P1"]);
    l.toRound();
    const round = l.core.save().round!;
    expect(round.stall?.next).toBe("slam");
    const { deadline } = round;
    l.inbox.set("p1", []);
    // (A cold Durable Object: the slam's alarm only fires past the deadline.)
    l.advance(deadline + 400 - l.now());
    expect(stalls(l, "p1")).toEqual([]);
    const after = l.core.save().round!;
    expect(after.deadline).toBe(deadline);
    expect(after.stall?.next).toBeUndefined();
    expect(after.stall?.slam).toBeUndefined();
    expect(l.runner().boss!.powers!.dash!.stall ?? null).toBeNull();
    expect(l.core.nextAlarm).toBe(deadline + l.settings.lateGraceMs);
  });

  it("the round done in his fake move's hold (the last pick lands in it, or the last person it waits for drops): it locks as the hold ends, never over \"Nahh, jk bro\" (the review of #770, 5)", () => {
    for (const how of ["pick", "drop"] as const) {
      const l = dashLobby("", ["P1", "P2"]);
      l.toRound();
      const round = l.core.save().round!;
      const fen = l.runner().boards.get(l.runner().state.boards[0]!)!.fen;
      l.core.message("p1", { t: "pick", key: round.key, move: legalMoves(fen)[0]! });
      until(l, round.deadline);
      const fake = stalls(l, "p1").find((m) => m.beat === "fake")!;
      expect(fake, how).toBeDefined();
      until(l, fake.at + 1000);
      if (how === "pick") l.core.message("p2", { t: "pick", key: round.key, move: legalMoves(fen)[1]! });
      else l.core.disconnect("p2");
      // (Its pick counts; the round waits for the hold's end.)
      expect(l.core.save().phase, how).toBe("play");
      expect(l.last("p1", "locked"), how).toBeUndefined();
      expect(l.core.nextAlarm, how).toBe(fake.until);
      if (how === "pick") expect(l.core.save().round!.picks["p2"]?.move).toBe(legalMoves(fen)[1]);
      until(l, fake.until - 100);
      expect(l.last("p1", "locked"), how).toBeUndefined();
      until(l, fake.until);
      expect(l.last("p1", "locked"), how).toMatchObject({ key: round.key });
      expect(l.core.save().phase, how).toBe("scoring");
    }
  });
});
