import { afterEach, describe, expect, it, vi } from "vitest";
import { BOSS_PARTY, DEFAULT_SETTINGS, HIDDEN_ROOM, HIDDEN_ROOM_LINES, TOWN_AFK, hiddenRoomSettings, mulberry32, pausedLine, type Settings } from "@chessroyale/core";
import { legalMoves, type BoardScore, type MatchRunner, type ServerMessage } from "@chessroyale/chess";
import { ADMINS_ONLY, HiddenRooms, NOT_ENOUGH, NO_FIGHT, ROOM_LIMITS, ROOM_TAKEN, fightingText, type RoomStart, type RoomView } from "../src/hidden-room.ts";
import { hiddenRoomResponse, readRoomBeat, readRoomLimits, type RoomAction, type RoomHub } from "../src/hidden-room-api.ts";
import { LobbyCore, newLobbyRecord, type PartyLobby } from "../src/lobby.ts";
import { TownChat } from "../src/town-chat.ts";
import { LiveHub } from "../src/live-hub.ts";
import { createGuest, createSession, ensureSchema, signInWithIdentity } from "../src/accounts.ts";
import { BANNED_MESSAGE, setCase } from "../src/fairplay.ts";
import { memoryDb } from "./memory-db.ts";
import { library } from "./lobby-fixture.ts";

/**
 * The Hidden Boss's room challenge (Eric, Nov 12 and 13; hidden-room.ts; docs/decisions/2026-11-13-hidden-boss-challenge.md): four at
 * most in his room, a 5th kept out; one request per town instance, 1 of 4 to 4 of 4; leaving, a cancel or a disconnect drops you; one
 * request at a time; the 5-minute cap; the admin's test bots and "Win this form", each refused for a player.
 */

const T = "town";
const at = (c = 3, r = 4) => ({ c, r, hidden: false });

describe("the Hidden Boss's room: four at most, a 5th told a team is in it", () => {
  it("counts the people in the room (not only challengers); a 5th at the door is told a team is in the room and stays out", () => {
    const R = new HiddenRooms();
    for (const [k, id] of ["a", "b", "c", "d"].entries()) {
      const v = R.enter(id, id.toUpperCase(), T, 1000 + k, at());
      expect(v.in).toBe(true);
      expect(v.people).toBe(k + 1);
      expect(v.message).toBeUndefined();
    }
    // (Nobody has challenged: the room is full all the same.)
    expect(R.look("a", T, 2000).count).toBe(0);
    const e = R.enter("e", "E", T, 2000, at());
    expect(e).toMatchObject({ in: false, people: 4, max: 4, message: ROOM_TAKEN });
    expect(R.has("e", T)).toBe(false);
    // (Someone goes down: the 5th gets in.)
    R.leave("b", 2100);
    expect(R.enter("e", "E", T, 2200, at())).toMatchObject({ in: true, people: 4 });
    expect(R.enter("e", "E", T, 2300, at()).message).toBeUndefined();
  });

  it("each town instance has its own room; going into another's takes you out of the first", () => {
    const R = new HiddenRooms();
    for (const id of ["a", "b", "c", "d"]) R.enter(id, id, "town", 0, at());
    expect(R.enter("e", "e", "test:x", 0, at())).toMatchObject({ in: true, people: 1 });
    R.challenge("a", "town", 1);
    R.enter("a", "a", "test:x", 2, at());
    expect(R.has("a", "town")).toBe(false);
    expect(R.look("b", "town", 3)).toMatchObject({ people: 3, count: 0 });
  });

  it("everyone in the room sees the others (where they stand) and the count, 1 of 4 to 3 of 4, and who's waiting", () => {
    const R = new HiddenRooms();
    R.enter("a", "Ann", T, 0, at(2, 5));
    R.enter("b", "Bo", T, 0, at(6, 6));
    R.challenge("a", T, 10);
    expect(R.look("b", T, 11)).toMatchObject({ count: 1, yours: false, names: ["Ann"], others: [{ id: "a", name: "Ann", c: 2, r: 5 }] });
    R.challenge("b", T, 12);
    // (A second tap changes nothing.)
    R.challenge("b", T, 13);
    expect(R.look("a", T, 14)).toMatchObject({ count: 2, yours: true, names: ["Ann", "Bo"] });
  });
});

describe("the Hidden Boss's room: leaving asks, and leaving, a cancel or a disconnect drops your place", () => {
  it("leaving the room (the stairs, back, the town closed) cancels your place in the request", () => {
    const R = new HiddenRooms();
    R.enter("a", "Ann", T, 0, at());
    R.enter("b", "Bo", T, 0, at());
    R.challenge("a", T, 1);
    R.challenge("b", T, 2);
    R.leave("a", 3);
    expect(R.look("b", T, 4)).toMatchObject({ count: 1, names: ["Bo"], people: 1 });
    // (The last one out: no request left.)
    R.cancel("b", 5);
    expect(R.look("b", T, 6)).toMatchObject({ count: 0, yours: false, in: true });
  });

  it("a disconnect (no look for HIDDEN_ROOM.silentSec) cancels it too; and someone not in the request who stays on one square for TOWN_AFK.bootAfterSec is out, by the room's own clock", () => {
    const R = new HiddenRooms();
    R.enter("a", "Ann", T, 0, at());
    R.enter("b", "Bo", T, 0, at());
    R.enter("c", "Cy", T, 0, at());
    for (const id of ["a", "c"]) R.challenge(id, T, 1);
    // (a waits in the request; b keeps asking from the same square and never challenges; c stops asking.)
    let now = 0;
    while (now < TOWN_AFK.bootAfterSec * 1000) {
      now += 5000;
      R.look("a", T, now, at());
      R.look("b", T, now, at());
      if (now < (HIDDEN_ROOM.silentSec - 5) * 1000) R.look("c", T, now, at());
      // (c's last look was at 10 s: gone once it's been silent HIDDEN_ROOM.silentSec.)
      if (now === 10_000 + HIDDEN_ROOM.silentSec * 1000) expect(R.look("a", T, now)).toMatchObject({ count: 1, names: ["Ann"], people: 2 });
      if (now === 5_000 + HIDDEN_ROOM.silentSec * 1000) expect(R.look("a", T, now)).toMatchObject({ count: 2, people: 3 });
    }
    // (Ann, waiting in the request on one square all along, stays: the request's own cap ends her wait.)
    expect(R.look("a", T, now)).toMatchObject({ in: true, count: 1, names: ["Ann"], people: 1 });
    expect(R.has("b", T) || R.has("c", T)).toBe(false);
  });

  it("the town audit, M3: the idle clock is the room's own; what a device says of its idle time is never read", () => {
    // (It was `now - beat.idleMs`: a script sending 0 was never idle. The app's own beat sends 0 too, and keeps the field.)
    expect(readRoomBeat({ c: 1, r: 1, idleMs: 0, hidden: false })).toEqual({ c: 1, r: 1, hidden: false });
    expect(readRoomBeat({ c: 1, r: 1, idleMs: 9e9, hidden: true })).toEqual({ c: 1, r: 1, hidden: true });
    const R = new HiddenRooms();
    R.enter("a", "Ann", T, 0, at(1, 1));
    R.enter("b", "Bo", T, 0, at(2, 2));
    const boot = TOWN_AFK.bootAfterSec * 1000;
    // Ann walks; Bo's device says "idleMs: 0" from one square for 5 minutes.
    for (let now = 5000; now <= boot; now += 5000) {
      R.look("a", T, now, at(1 + ((now / 5000) % 2), 1));
      R.look("b", T, now, { ...at(2, 2), idleMs: 0 } as never);
    }
    expect(R.has("a", T)).toBe(true);
    expect(R.has("b", T)).toBe(false);
    // (Out for standing still in a room with places free: they may come straight back.)
    expect(R.enter("b", "Bo", T, boot + 1, at(2, 2))).toMatchObject({ in: true, people: 2 });
  });

  it("one request at a time: a boss battle begun elsewhere (the hub's drop, from a solo battle's start) ends your place", () => {
    const R = new HiddenRooms();
    R.enter("a", "Ann", T, 0, at());
    R.enter("b", "Bo", T, 0, at());
    R.challenge("a", T, 1);
    R.challenge("b", T, 2);
    R.drop("a", 3);
    expect(R.look("b", T, 4)).toMatchObject({ count: 1, names: ["Bo"] });
    expect(R.look("a", T, 4)).toMatchObject({ yours: false, in: true });
  });
});

describe("the Hidden Boss's room: the 5-minute cap, and four go in", () => {
  it("not four by HIDDEN_ROOM.capSec (5 minutes, shown nowhere): everyone waiting reads \"Sorry, not enough players.\", once each, and stays in the room", () => {
    expect(HIDDEN_ROOM.capSec).toBe(300);
    const R = new HiddenRooms();
    R.enter("a", "Ann", T, 0, at());
    R.enter("b", "Bo", T, 0, at());
    R.enter("c", "Cy", T, 0, at());
    R.challenge("a", T, 0);
    for (let now = 5000; now < 300_000; now += 5000) {
      if (now === 60_000) R.challenge("b", T, now);
      for (const id of ["a", "b", "c"]) expect(R.look(id, T, now, at()).outcome).toBeUndefined();
    }
    const a = R.look("a", T, 300_000, at());
    expect(a).toMatchObject({ count: 0, yours: false, in: true, outcome: { kind: "ended", message: NOT_ENOUGH } });
    expect(R.look("b", T, 300_001, at()).outcome).toMatchObject({ kind: "ended", message: NOT_ENOUGH });
    // (Not in it: nothing.)
    expect(R.look("c", T, 300_002, at()).outcome).toBeUndefined();
    // (Told again until it goes, the same number: a device acts on it once.)
    expect(R.look("a", T, 301_000, at()).outcome!.n).toBe(a.outcome!.n);
    // (A new challenge starts a fresh count; the old end is gone.)
    expect(R.challenge("a", T, 302_000).view).toMatchObject({ count: 1, yours: true });
    expect(R.look("a", T, 302_001, at()).outcome).toBeUndefined();
  });

  it("a test's shortened cap (the test switches only: the API reads `limits`)", () => {
    const R = new HiddenRooms();
    const limits = readRoomLimits({ cap: 3 })!;
    expect(limits).toMatchObject({ capMs: 3000, silentMs: ROOM_LIMITS.silentMs });
    R.enter("a", "Ann", T, 0, at(), limits);
    R.challenge("a", T, 0);
    expect(R.look("a", T, 2999, at()).outcome).toBeUndefined();
    expect(R.look("a", T, 3000, at()).outcome).toMatchObject({ message: NOT_ENOUGH });
  });

  it("the 4th makes it full: the start, once, its seats in order; then each reads their pass and seat, and the room empties for the next four", () => {
    const R = new HiddenRooms();
    for (const id of ["a", "b", "c", "d"]) R.enter(id, id.toUpperCase(), T, 0, at());
    let start: RoomStart | null = null;
    for (const [k, id] of ["a", "b", "c", "d"].entries()) {
      const r = R.challenge(id, T, k + 1);
      expect(r.view.count).toBe(k + 1);
      if (k < 3) expect(r.start).toBeNull();
      else start = r.start;
    }
    expect(start).toMatchObject({ room: T, seats: [{ id: "a", name: "A", bot: false }, { id: "b" }, { id: "c" }, { id: "d" }] });
    // (Being made: nobody leaves it, nothing starts twice.)
    R.leave("b", 6);
    expect(R.challenge("a", T, 7).start).toBeNull();
    expect(R.due(8)).toEqual([]);
    R.started(start!, "ABCDE", { a: "pa", b: "pb", c: "pc", d: "pd" }, 9);
    expect(R.look("a", T, 10)).toMatchObject({ in: false, people: 0, count: 0, outcome: { kind: "fight", lobby: "ABCDE", pass: "pa", seat: 0, names: ["A", "B", "C", "D"] } });
    expect(R.look("d", T, 10).outcome).toMatchObject({ kind: "fight", pass: "pd", seat: 3 });
    expect(R.enter("e", "E", T, 11, at())).toMatchObject({ in: true, people: 1 });
  });

  it("a fight that couldn't be made: everyone reads why, the request ends, and they stay in the room", () => {
    const R = new HiddenRooms();
    for (const id of ["a", "b", "c", "d"]) R.enter(id, id, T, 0, at());
    let start: RoomStart | null = null;
    for (const id of ["a", "b", "c", "d"]) start = R.challenge(id, T, 1).start ?? start;
    R.started(start!, null, {}, 2);
    expect(R.look("c", T, 3)).toMatchObject({ in: true, people: 4, count: 0, outcome: { kind: "ended", message: NO_FIGHT } });
  });

  it("the town's line names the four: \"Ann, Bo, Cy and Di are fighting the Hidden Boss.\", in the challenge lines' blue", () => {
    expect(fightingText(["Ann", "Bo", "Cy", "Di"], "the Hidden Boss")).toBe("Ann, Bo, Cy and Di are fighting the Hidden Boss.");
    const line = new TownChat().fighting(["ann"], fightingText(["Ann", "Bot 1", "Bot 2", "Bot 3"], "the Hidden Boss"), 0);
    expect(line).toMatchObject({ from: "", name: "", sys: "challenge", text: "Ann, Bot 1, Bot 2 and Bot 3 are fighting the Hidden Boss." });
  });
});

describe("the admin's test bots: \"Fill with 3 bots\" (admins only, server-checked)", () => {
  it("refused for a player: nothing in the room changes", () => {
    const R = new HiddenRooms();
    R.enter("p", "Pat", T, 0, at());
    expect(R.fill("p", T, false, 1)).toMatchObject({ message: ADMINS_ONLY, people: 1, bots: false });
  });

  it("an admin's: three bots stand in the room (counted: the door locks), join the challenge one by one as players, and the 4th makes it full", () => {
    const R = new HiddenRooms();
    R.enter("adm", "Eric", T, 0, at());
    expect(R.fill("adm", T, true, 1)).toMatchObject({ people: 4, bots: true, count: 0 });
    expect(R.look("adm", T, 2).others.map((o) => o.name)).toEqual(["Bot 1", "Bot 2", "Bot 3"]);
    expect(R.enter("x", "X", T, 3, at()).message).toBe(ROOM_TAKEN);
    // (Twice: nothing more.)
    expect(R.fill("adm", T, true, 4).people).toBe(4);
    expect(R.challenge("adm", T, 10).view).toMatchObject({ count: 1 });
    expect(R.due(10 + HIDDEN_ROOM.botJoinMs - 1)).toEqual([]);
    expect(R.look("adm", T, 10 + HIDDEN_ROOM.botJoinMs).count).toBe(2);
    // (One a look, on the admin's: a look that comes late, or another's, never steps over a count. Nov 25: "3 of 4" was never shown.)
    expect(R.look("adm", T, 10 + 4 * HIDDEN_ROOM.botJoinMs).count).toBe(3);
    expect(R.due(10 + 10 * HIDDEN_ROOM.botJoinMs)).toEqual([]);
    expect(R.look("adm", T, 10 + 5 * HIDDEN_ROOM.botJoinMs - 1).count).toBe(3);
    expect(R.look("adm", T, 10 + 5 * HIDDEN_ROOM.botJoinMs).count).toBe(4);
    const starts = R.due(10 + 5 * HIDDEN_ROOM.botJoinMs);
    expect(starts).toHaveLength(1);
    expect(starts[0]!.seats.map((s) => [s.name, s.bot])).toEqual([["Eric", false], ["Bot 1", true], ["Bot 2", true], ["Bot 3", true]]);
    R.started(starts[0]!, "FIGHT", { adm: "pass" }, 3000);
    expect(R.look("adm", T, 3001)).toMatchObject({ in: false, people: 0, bots: false, outcome: { kind: "fight", lobby: "FIGHT", pass: "pass", seat: 0, names: ["Eric", "Bot 1", "Bot 2", "Bot 3"] } });
  });

  it("the bots go with the admin who filled them (never left standing in a player's room), and only fit with room for three", () => {
    const R = new HiddenRooms();
    R.enter("adm", "Eric", T, 0, at());
    R.fill("adm", T, true, 1);
    R.leave("adm", 2);
    expect(R.size).toBe(0);
    R.enter("adm", "Eric", T, 3, at());
    R.enter("p", "Pat", T, 3, at());
    expect(R.fill("adm", T, true, 4).message).toBe("The room is full.");
  });

  it("a request with only bots left in it ends (the admin cancelled)", () => {
    const R = new HiddenRooms();
    R.enter("adm", "Eric", T, 0, at());
    R.fill("adm", T, true, 1);
    R.challenge("adm", T, 2);
    R.look("adm", T, 2 + HIDDEN_ROOM.botJoinMs);
    R.cancel("adm", 2 + HIDDEN_ROOM.botJoinMs + 1);
    expect(R.look("adm", T, 2 + 5 * HIDDEN_ROOM.botJoinMs)).toMatchObject({ count: 0, people: 4 });
    expect(R.due(10_000)).toEqual([]);
  });
});

/** The fight from the room: a party battle's lobby for four, as the hub makes it (hiddenRoomSettings, PartyLobby.room). */
function roomFight(people: number, bots: number) {
  let now = 1_000_000;
  const inbox = new Map<string, ServerMessage[]>();
  const party: PartyLobby = {
    admits: Object.fromEntries(Array.from({ length: people }, (_, i) => [`pass${i}`, { seat: i, member: `u${i}`, userId: `u${i}` }])),
    size: people,
    bots,
    leaderSeat: 0,
    startBy: now + HIDDEN_ROOM.joinWaitSec * 1000,
    seats: {},
    partyCode: "",
    startId: 1,
    room: true,
  };
  const overrides = JSON.parse(JSON.stringify(hiddenRoomSettings()));
  const core = new LobbyCore(
    newLobbyRecord("FIGHT", now, overrides, party),
    { now: () => now, send: (id, msg) => inbox.set(id, [...(inbox.get(id) ?? []), { ...msg, now } as ServerMessage]) },
    library,
    mulberry32(7),
    { ...DEFAULT_SETTINGS, ...overrides, lastStandFrom: 999, boardIntroSeconds: 0 } as Settings,
  );
  const last = <K extends ServerMessage["t"]>(id: string, t: K) => [...(inbox.get(id) ?? [])].reverse().find((m) => m.t === t) as Extract<ServerMessage, { t: K }> | undefined;
  const advance = (ms: number) => {
    const to = now + ms;
    while (core.nextAlarm !== null && core.nextAlarm <= to) {
      now = Math.max(now, core.nextAlarm);
      core.alarm();
    }
    now = to;
  };
  const hostScores = () => {
    const req = last("p1", "scoreRequest");
    if (!req) return false;
    const boards: BoardScore[] = req.jobs.map((j) => {
      const legal = legalMoves(j.fen);
      const e = Object.fromEntries(legal.map((m) => [m, 0.4]));
      return { boardId: j.boardId, bestMove: legal[0]!, bestExpected: 0.4, expectedAfter: e, botPicks: Object.fromEntries(j.bots.map((b) => [b.id, legal[0]!])), botThinkMs: {} };
    });
    core.message("p1", { t: "scores", key: req.key, boards });
    inbox.set("p1", (inbox.get("p1") ?? []).filter((m) => m.t !== "scoreRequest"));
    return true;
  };
  for (let i = 0; i < people; i++) expect(core.connect(undefined, `M${i}`, "phone", false, 1500, undefined, `u${i}`, null, null, i === 0, { pass: `pass${i}`, seat: i }).ok).toBe(true);
  const runner = () => (core as unknown as { runner: MatchRunner }).runner;
  return { core, last, advance, hostScores, runner, inbox };
}

describe("the fight from the room: the four on the party rule, against him; the admin's Win this form (server-checked)", () => {
  it("is a raid of four (seats 0 to 3, bots in the free ones) on the party rule against the Hidden Boss, nobody else", () => {
    const F = roomFight(1, 3);
    F.advance(1000);
    F.advance(60_000);
    expect(F.core.record.phase).toBe("play");
    expect(F.runner().boss!.id).toBe("recluse");
    const seats = Object.values(F.core.record.party!.seats).sort();
    expect(seats).toEqual([0, 1, 2, 3]);
    expect(F.runner().settings.drawRuleByStage).toEqual(["party"]);
    expect(F.runner().settings.lobbySize).toBe(4);
    expect(BOSS_PARTY.max).toBe(3);
    // (No party Durable Object behind it: nothing to tell.)
    expect(F.core.takePartyOver()).toBeNull();
  });

  it("Win this form: refused for a player; an admin's beats his form on the team's next move, as a mate's end", () => {
    const F = roomFight(2, 2);
    F.advance(1000);
    F.advance(60_000);
    expect(F.core.record.phase).toBe("play");
    // (A player, even one in the fight: nothing.)
    expect(F.core.winFormTrigger("p2", false)).toBe(false);
    expect(F.runner().bossForceWin).toBe(false);
    expect(F.core.winFormTrigger("nobody", true)).toBe(false);
    expect(F.core.winFormTrigger("p1", true)).toBe(true);
    expect(F.core.record.winForm).toBe(true);
    expect(F.core.record.overrides?.tested).toBe(true);
    // (A lobby restored from its record keeps it.)
    const again = new LobbyCore(F.core.save(), { now: () => 0, send: () => undefined }, library, mulberry32(1), { ...DEFAULT_SETTINGS } as Settings);
    expect((again as unknown as { runner: MatchRunner }).runner.bossForceWin).toBe(true);
    // The team's move: both people pick, the host scores; the boss is beaten.
    const key = F.core.record.round!.key;
    const fen = F.runner().boards.get(F.runner().state.boards[0]!)!.fen;
    const move = legalMoves(fen)[0]!;
    F.core.message("p1", { t: "pick", key, move });
    F.core.message("p2", { t: "pick", key, move });
    for (let i = 0; i < 30 && F.runner().boss && !F.runner().boss!.result; i++) {
      F.hostScores();
      F.advance(2000);
    }
    expect(F.runner().boss!.result).toBe("crowd");
  });

  it("the admin's 🏆 works in any boss battle since Nov 20 (a Boss Battle party's, without `room`), still never a player's", () => {
    const F = roomFight(2, 2);
    delete F.core.record.party!.room;
    F.advance(61_000);
    expect(F.core.winFormTrigger("p2", false)).toBe(false);
    expect(F.runner().bossForceWin).toBe(false);
    expect(F.core.winFormTrigger("p1", true)).toBe(true);
    expect(F.runner().bossForceWin).toBe(true);
  });
});

/**
 * A live hub with in-memory storage and a fake lobby namespace: each `create` waits for the test's `open` (true: made), so a test can
 * act while the fight is being made.
 */
function roomHub(env: Record<string, unknown> = {}) {
  const storage = {
    get: async () => undefined,
    put: async () => undefined,
    delete: async () => undefined,
    list: async () => new Map(),
    getAlarm: async () => null,
    setAlarm: async () => undefined,
  };
  const ctx = { storage, blockConcurrencyWhile: (fn: () => Promise<unknown>) => fn() };
  const creates: { code: string; party: PartyLobby; open: (ok: boolean) => void }[] = [];
  const LOBBIES = {
    idFromName: (c: string) => c,
    get: (c: string) => ({ create: (_c: string, _o: unknown, _a: unknown, _b: unknown, party: PartyLobby) => new Promise<boolean>((open) => creates.push({ code: c, party, open })) }),
  };
  const hub = new LiveHub(ctx as unknown as DurableObjectState, { LOBBIES, ...env } as never);
  const act = (id: string, action: RoomAction, extra: { admin?: boolean } = {}) =>
    hub.hiddenRoom({ id, name: id.toUpperCase(), room: "test:review", action, admin: !!extra.admin, beat: at() });
  return { hub, creates, act };
}

/** Lets the hub's awaits run (the fake lobby's `create` is a promise). */
const settle = () => new Promise<void>((ok) => setTimeout(ok, 0));

describe("review round (Nov 13): a ban at his door, a start racing a cancel or a leave, a rest", () => {
  afterEach(() => vi.useRealTimers());

  it("M1: an account banned for fair play can't go in or challenge (403, `banned`, as PLAY answers: the ban notice); a look goes on; the device cookie goes to fair play as every way in sends it; checked at most once a minute", async () => {
    const { sql } = memoryDb();
    await ensureSchema(sql);
    const signed = async (name: string) => {
      const g = await createGuest(sql, 1000, name);
      const u = await signInWithIdentity(sql, g.user, "email", `${name.toLowerCase()}@example.com`, {}, 1000);
      return { id: u.id, token: await createSession(sql, u.id, 1000) };
    };
    const ann = await signed("Ann");
    const bo = await signed("Bo");
    await setCase(sql, bo.id, "banned", "admin:eric", "engine moves", 1500);
    const asked: string[] = [];
    const hub: RoomHub = { hiddenRoom: async (a) => (asked.push(`${a.name} ${a.action}`), new HiddenRooms().view(a.id, a.room, 0)) };
    const post = (who: { token: string }, action: RoomAction, now: number, device: string | null = null) =>
      hiddenRoomResponse(new Request("https://hunchess.test/api/town/hidden", { method: "POST", body: JSON.stringify({ action }) }), sql, hub, { token: who.token, device, tooYoung: false, testSwitches: false, admin: () => false, paused: null }, now);
    for (const action of ["enter", "challenge"] as const) {
      const r = await post(bo, action, 2000, "device-of-bo-0001");
      expect(r.status).toBe(403);
      expect(await r.json()).toEqual({ message: BANNED_MESSAGE, banned: true });
    }
    // (A look, a cancel, leaving: nothing to refuse, and they never add anyone.)
    for (const action of ["look", "cancel", "leave"] as const) expect((await post(bo, action, 2000)).status).toBe(200);
    expect(asked).toEqual(["Bo look", "Bo cancel", "Bo leave"]);
    // Not banned: in, and the device recorded against the account (banCheck's evasion check reads it).
    expect((await post(ann, "enter", 2000, "device-of-ann-001")).status).toBe(200);
    expect(await sql.first("SELECT user_id FROM fairplay_devices WHERE device = ?", "device-of-ann-001")).toEqual({ user_id: ann.id });
    // Banned a moment later: the answer stands for a minute at most, then the door shuts.
    await setCase(sql, ann.id, "banned", "admin:eric", "engine moves", 2500);
    expect((await post(ann, "challenge", 61_999)).status).toBe(200);
    expect((await post(ann, "challenge", 62_000)).status).toBe(403);
  });

  /** a, b, c and d in the room, all four challenged: the start, being made. */
  const four = () => {
    const R = new HiddenRooms();
    for (const id of ["a", "b", "c", "d"]) R.enter(id, id.toUpperCase(), T, 0, at());
    let start: RoomStart | null = null;
    for (const [k, id] of ["a", "b", "c", "d"].entries()) start = R.challenge(id, T, k + 1).start ?? start;
    return { R, start: start!, passes: { a: "pa", b: "pb", c: "pc", d: "pd" } };
  };
  const fight = (v: RoomView) => (v.outcome?.kind === "fight" ? { pass: v.outcome.pass, seat: v.outcome.seat } : null);

  it("m1 a: Cancel just after the fourth joined: the seat is kept and the cancel's answer carries the fight (the summoning for you too); a cancel while it's being made, the same", () => {
    const { R, start, passes } = four();
    // (Being made: a's cancel changes nothing, the four are set.)
    R.cancel("a", 5);
    R.started(start, "ABCDE", passes, 6);
    // (The hub answers a cancel with a look after it.)
    R.cancel("a", 7);
    expect(fight(R.look("a", T, 7))).toEqual({ pass: "pa", seat: 0 });
    R.cancel("b", 8);
    R.cancel("b", 9);
    expect(fight(R.look("b", T, 9))).toEqual({ pass: "pb", seat: 1 });
    // (An end that isn't a fight still goes with a cancel, as before.)
    const S = new HiddenRooms();
    S.enter("e", "E", T, 0, at(), readRoomLimits({ cap: 3 }));
    S.challenge("e", T, 0);
    expect(S.look("e", T, 3000).outcome).toMatchObject({ kind: "ended", message: NOT_ENOUGH });
    S.cancel("e", 3001);
    expect(S.look("e", T, 3002).outcome).toBeUndefined();
  });

  it("m1 b: \"Leave and cancel\" just as the fourth joined: the leave's answer carries the fight (made before or after the leave)", () => {
    const { R, start, passes } = four();
    // (c leaves while it's being made; d just after.)
    R.leave("c", 5);
    expect(R.view("c", T, 5).outcome).toBeUndefined();
    R.started(start, "ABCDE", passes, 6);
    R.leave("d", 7);
    // (The hub answers a leave with the view after it; c's next answer, once made, too.)
    expect(fight(R.view("d", T, 7))).toEqual({ pass: "pd", seat: 3 });
    expect(fight(R.view("c", T, 8))).toEqual({ pass: "pc", seat: 2 });
  });

  it("m1 c: a device swept out while it's being made comes back in: its fight, not a place in the room; told once, a new visit forgets it", () => {
    const { R, start, passes } = four();
    // (Everyone but b silent for HIDDEN_ROOM.silentSec while the lobby is made: swept, their seats kept.)
    const t = HIDDEN_ROOM.silentSec * 1000 + 10;
    R.look("b", T, t, at());
    expect(R.look("a", T, t + 1)).toMatchObject({ in: false });
    expect(R.look("a", T, t + 1).outcome).toBeUndefined();
    R.started(start, "ABCDE", passes, t + 2);
    // (a's app, told "not in", asks to come in: it's told its fight; the room stays empty for the next four.)
    const e = R.enter("a", "A", T, t + 3, at());
    expect(e).toMatchObject({ in: false, people: 0 });
    expect(fight(e)).toEqual({ pass: "pa", seat: 0 });
    expect(R.has("a", T)).toBe(false);
    // (Told on every answer until it goes; a new visit after that, back from the fight say, starts clean.)
    expect(fight(R.look("a", T, t + 4))).toEqual({ pass: "pa", seat: 0 });
    expect(R.enter("a", "A", T, t + 5, at())).toMatchObject({ in: true, people: 1 });
    expect(R.look("a", T, t + 6).outcome).toBeUndefined();
  });

  it("m1, the hub: a leave (or a cancel, a look) that lands while the lobby is being made waits for it, and answers with the pass", async () => {
    const { creates, act } = roomHub();
    for (const id of ["a", "b", "c", "d"]) await act(id, "enter");
    for (const id of ["a", "b", "c"]) await act(id, "challenge");
    const last = act("d", "challenge");
    await settle();
    expect(creates).toHaveLength(1);
    const left = act("b", "leave");
    const cancelled = act("c", "cancel");
    await settle();
    // (Nothing answered yet: the lobby's Durable Object hasn't said.)
    let answered = false;
    void left.then(() => (answered = true));
    await settle();
    expect(answered).toBe(false);
    creates[0]!.open(true);
    const passOf = (v: RoomView) => (v.outcome?.kind === "fight" ? v.outcome : null);
    const [d, b, c] = await Promise.all([last, left, cancelled]);
    for (const [v, seat] of [[d, 3], [b, 1], [c, 2]] as const) {
      expect(passOf(v)).toMatchObject({ lobby: creates[0]!.code, seat });
      expect(creates[0]!.party.admits[passOf(v)!.pass]).toMatchObject({ seat });
    }
  });

  it("m2: resting (his own switch, or a raid's): the bots filling the four start nothing; everyone reads the rest's line and stays in the room", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    for (const rest of ["boss:recluse", "raid"] as const) {
      vi.setSystemTime(1_000_000);
      const { hub, creates, act } = roomHub(rest === "raid" ? { PAUSE_RAID: "1" } : { PAUSE_BOSS_RECLUSE: "1" });
      await act("eric", "enter");
      await act("eric", "fill", { admin: true });
      await act("eric", "challenge");
      // (The bots join one a look, on the admin's.)
      for (let k = 1; k < HIDDEN_ROOM.bots; k++) {
        vi.setSystemTime(1_000_000 + k * HIDDEN_ROOM.botJoinMs);
        await act("eric", "look");
      }
      vi.setSystemTime(1_000_000 + HIDDEN_ROOM.bots * HIDDEN_ROOM.botJoinMs);
      const v = await act("eric", "look");
      expect(creates).toEqual([]);
      expect(v).toMatchObject({ in: true, people: 4, count: 0, outcome: { kind: "ended", message: pausedLine(rest) } });
      expect((await hub.townRead("test:review")).lines).toEqual([]);
    }
  });
});

describe("the town audit, M3 (Dec 4): a full room doesn't keep a challenger waiting", () => {
  const CAP = HIDDEN_ROOM.capSec * 1000;
  const SHUT = HIDDEN_ROOM.shutSec * 1000;
  /** Everyone named looks at `now`, each from a square of its own that changes every look (walking: never idle). */
  const looks = (R: HiddenRooms, ids: string[], now: number) => ids.forEach((id, k) => R.look(id, T, now, at(1 + k, 1 + ((now / 5000) % 2))));

  it("the hold: an account that comes in and never challenges is out a cap after the three challenged and can't come back for a while, and they get their fourth", () => {
    const R = new HiddenRooms();
    // The script: in first, then a look every 5 s, walking so it's never idle, never challenging.
    R.enter("x", "Holder", T, 0, at());
    for (const [k, id] of ["a", "b", "c"].entries()) R.enter(id, id.toUpperCase(), T, 1000 + k, at());
    for (const id of ["a", "b", "c"]) R.challenge(id, T, 10_000);
    expect(R.enter("d", "Di", T, 11_000, at())).toMatchObject({ in: false, message: ROOM_TAKEN });
    let now = 10_000;
    while (now + 5000 < 10_000 + CAP) {
      now += 5000;
      looks(R, ["x", "a", "b", "c"], now);
    }
    // Still in a moment before the cap (it held the place for good before Dec 4)…
    expect(R.look("a", T, now)).toMatchObject({ people: 4, count: 3 });
    expect(R.has("x", T)).toBe(true);
    // …and out at it: a full room, the three waiting on it for the cap, never in the request. Their request ends there too.
    now = 10_000 + CAP;
    expect(R.look("x", T, now, at())).toMatchObject({ in: false, people: 3 });
    expect(R.look("a", T, now + 1).outcome).toMatchObject({ kind: "ended", message: NOT_ENOUGH });
    // It's told why and for how long; the three challenge again, and a fourth walks in and makes four.
    expect(R.enter("x", "Holder", T, now + 1, at())).toMatchObject({ in: false, message: HIDDEN_ROOM_LINES.putOut(HIDDEN_ROOM.shutSec / 60) });
    for (const id of ["a", "b", "c"]) R.challenge(id, T, now + 2);
    expect(R.enter("d", "Di", T, now + 3, at())).toMatchObject({ in: true, people: 4, count: 3 });
    const { start } = R.challenge("d", T, now + 4);
    expect(start?.seats.map((x) => x.id)).toEqual(["a", "b", "c", "d"]);
    // Out for HIDDEN_ROOM.shutSec from when it was put out, then the door is as anyone's.
    R.started(start!, "LOBBY", { a: "p", b: "p", c: "p", d: "p" }, now + 5);
    expect(R.enter("x", "Holder", T, now + SHUT - 1, at())).toMatchObject({ in: false, message: HIDDEN_ROOM_LINES.putOut(1) });
    expect(R.enter("x", "Holder", T, now + SHUT, at())).toMatchObject({ in: true });
  });

  /**
   * The review of #1231, M-1: an hour in a room with a holder's `script` (it runs each second, after its own look). Three challengers
   * tap Challenge 3, 5 and 8 s after coming in and after each "Sorry, not enough players."; a fifth tries the door every 10 s and
   * challenges once in. When the holder was put out and what its next try at the door heard, when the four's fight started, and how
   * many requests ended in "Sorry, not enough players.".
   */
  function hour(script: (R: HiddenRooms, now: number, k: number) => void) {
    const R = new HiddenRooms();
    const S = 1000;
    const three = ["a", "b", "c"];
    R.enter("x", "Holder", T, 0, at());
    for (const id of three) R.enter(id, id.toUpperCase(), T, 0, at());
    const tapAt: Record<string, number> = { a: 3 * S, b: 5 * S, c: 8 * S };
    const told = new Set<number>();
    let outAt: number | null = null;
    let fightAt: number | null = null;
    let shut: string | undefined;
    let sorry = 0;
    const tap = (id: string, now: number) => {
      if (R.challenge(id, T, now).start) fightAt = now;
    };
    for (let now = 0, k = 0; now < 3600 * S && fightAt === null; now += S, k++) {
      three.forEach((id, n) => {
        const v = R.look(id, T, now, at(1 + n, 1 + (k % 2)));
        if (v.outcome?.kind === "ended" && !told.has(v.outcome.n)) {
          told.add(v.outcome.n);
          if (!n) sorry++;
          tapAt[id] = now + [3, 5, 8][n]! * S;
        }
        if (!v.yours && now >= tapAt[id]!) tap(id, now);
      });
      const d = R.has("d", T) ? R.look("d", T, now, at(4, 1 + (k % 2))) : k % 10 === 5 ? R.enter("d", "Di", T, now, at(4, 1)) : null;
      if (d?.in && !d.yours && fightAt === null) tap("d", now);
      if (R.has("x", T)) {
        R.look("x", T, now, at(5, 1 + (k % 2)));
        script(R, now, k);
      }
      if (outAt === null && !R.has("x", T) && fightAt === null) {
        outAt = now;
        shut = R.enter("x", "Holder", T, now, at()).message;
      }
    }
    return { outAt, fightAt, sorry, shut };
  }

  it("the review of #1231, M-1: the count is the account's, so a script that leaves and walks back in, or taps Challenge and Cancel, is put out as one that only looks is", () => {
    // Each is out 5 minutes after the three began to wait (at 3 s), is told why and for how long, and the fifth makes four within 10 s.
    const out = { outAt: 3000 + CAP, sorry: 1, shut: HIDDEN_ROOM_LINES.putOut(HIDDEN_ROOM.shutSec / 60) };
    const looksOnly = hour(() => undefined);
    expect(looksOnly).toMatchObject(out);
    expect(looksOnly.fightAt).toBeLessThanOrEqual(3000 + CAP + 10_000);
    // Way 1: out and straight back in every 4 minutes (a new visit, and the room one short for a moment, each started the clock again).
    const walksOut = hour((R, now, k) => {
      if (k === 0 || k % 240) return;
      R.leave("x", now);
      expect(R.enter("x", "Holder", T, now, at())).toMatchObject({ in: true });
    });
    expect(walksOut).toEqual(looksOnly);
    // …or every second.
    expect(hour((R, now) => (R.leave("x", now), void R.enter("x", "Holder", T, now, at())))).toEqual(looksOnly);
    // Way 2: Challenge and Cancel in one moment, whenever fewer than three others are in the request (never the fourth).
    const tapsBoth = hour((R, now) => {
      const v = R.look("x", T, now);
      if (v.count >= 3 || v.yours) return;
      expect(R.challenge("x", T, now).start).toBeNull();
      R.cancel("x", now);
    });
    expect(tapsBoth).toEqual(looksOnly);
  });

  it("the count goes on over a visit and over requests: 4 minutes stood by, 3 away, and a minute more is the cap; in a request that runs to its cap, it starts again", () => {
    const R = new HiddenRooms();
    const MIN = 60_000;
    const all = ["a", "b", "c", "x"];
    for (const id of all) R.enter(id, id, T, 0, at());
    // Ann challenges, and the other three stand by for 4 minutes. Then Bo joins her, and one of the others walks out.
    R.challenge("a", T, 0);
    let now = 0;
    for (now = 5000; now <= 4 * MIN; now += 5000) looks(R, all, now);
    R.challenge("b", T, 4 * MIN);
    R.leave("x", 4 * MIN);
    // The request runs to its cap ("Sorry, not enough players." for Ann and Bo), and Ann challenges again.
    for (; now <= 5 * MIN; now += 5000) looks(R, ["a", "b", "c"], now);
    expect(R.look("b", T, 5 * MIN + 1).outcome).toMatchObject({ kind: "ended", message: NOT_ENOUGH });
    R.challenge("a", T, 5 * MIN + 2);
    for (; now <= 7 * MIN; now += 5000) looks(R, ["a", "b", "c"], now);
    // The one who walked out comes back 3 minutes later: the room is full again, and the three stand by Ann's new request.
    expect(R.enter("x", "x", T, 7 * MIN, at())).toMatchObject({ in: true, people: 4, count: 1 });
    for (now = 7 * MIN + 5000; now < 8 * MIN; now += 5000) looks(R, all, now);
    expect(all.every((id) => R.has(id, T))).toBe(true);
    // A minute on, Cy (4 minutes by the first request, 1 by this one) and the one who came back (4 before leaving, 1 since) are out.
    // Bo stood by 4 minutes too, but the request he joined ran to its cap, so he has all 5 again.
    looks(R, all, 8 * MIN);
    expect(all.map((id) => R.has(id, T))).toEqual([true, true, false, false]);
    for (now = 8 * MIN + 5000; now < 10 * MIN; now += 5000) looks(R, ["a", "b"], now);
    expect(R.has("b", T)).toBe(true);
  });

  it("the count is forgotten HIDDEN_ROOM.shutSec after it last grew", () => {
    const R = new HiddenRooms();
    for (const id of ["a", "b", "c", "d"]) R.enter(id, id, T, 0, at());
    R.challenge("a", T, 0);
    let now = 0;
    for (now = 5000; now < CAP; now += 5000) looks(R, ["a", "b", "c", "d"], now);
    R.cancel("a", now - 5000);
    // Nobody waits for the lock's length; then Ann challenges again, and the three have a whole cap.
    for (; now <= CAP + SHUT; now += 5000) looks(R, ["a", "b", "c", "d"], now);
    const asked = now;
    R.challenge("a", T, asked);
    for (now = asked + 5000; now < asked + CAP; now += 5000) looks(R, ["a", "b", "c", "d"], now);
    expect(["a", "b", "c", "d"].every((id) => R.has(id, T))).toBe(true);
  });

  it("the review of #1231, S-1: a knock at the door lapses, so one refused enter from someone who never comes back puts nobody out", () => {
    const R = new HiddenRooms();
    const four = ["a", "b", "c", "d"];
    for (const id of four) R.enter(id, id.toUpperCase(), T, 0, at());
    // One knock, and Eve walks off. (It counted for as long as the room stayed full: all four were out a cap later, for 15 minutes.)
    expect(R.enter("x", "Eve", T, 1000, at())).toMatchObject({ in: false, message: ROOM_TAKEN });
    for (let now = 5000; now <= 3 * CAP; now += 5000) looks(R, four, now);
    expect(four.every((id) => R.has(id, T))).toBe(true);
    // One of them steps out and comes back: the door is as anyone's.
    R.leave("a", 3 * CAP + 1);
    expect(R.enter("a", "A", T, 3 * CAP + 2, at())).toMatchObject({ in: true, people: 4 });
  });

  it("four of them lock nobody out for good: someone turned away who tries again a few minutes later, as the door's line says, has each of them out a cap after the first knock", () => {
    const R = new HiddenRooms();
    const four = ["w", "x", "y", "z"];
    for (const id of four) R.enter(id, id, T, 0, at());
    expect(R.enter("a", "Ann", T, 5000, at())).toMatchObject({ in: false, message: ROOM_TAKEN });
    for (let now = 10_000; now < 5000 + CAP; now += 5000) {
      looks(R, four, now);
      // (Ann tries again 3 minutes on: the knock is fresh for a cap more.)
      if (now === 180_000) expect(R.enter("a", "Ann", T, now, at())).toMatchObject({ in: false, message: ROOM_TAKEN });
    }
    expect(four.every((id) => R.has(id, T))).toBe(true);
    looks(R, four, 5000 + CAP);
    expect(four.some((id) => R.has(id, T))).toBe(false);
    // Ann walks in; each of the four reads why, and can't come back for the wait. A knock of theirs isn't a wait on Ann.
    expect(R.enter("a", "Ann", T, 5000 + CAP + 1, at())).toMatchObject({ in: true, people: 1 });
    for (const id of four) expect(R.enter(id, id, T, 5000 + CAP + 2, at()).message).toBe(HIDDEN_ROOM_LINES.putOut(HIDDEN_ROOM.shutSec / 60));
    for (let now = 5000 + CAP + 5000; now <= 5000 + 3 * CAP; now += 5000) R.look("a", T, now, at(1, 1 + ((now / 5000) % 2)));
    expect(R.has("a", T)).toBe(true);
  });

  it("someone in the request is never put out by a knock: three challenge, a fourth stands by, and a knocker's tries put out only the fourth", () => {
    const R = new HiddenRooms();
    const four = ["a", "b", "c", "d"];
    for (const id of four) R.enter(id, id.toUpperCase(), T, 0, at());
    // The request's own cap ends it at a cap; the knocks go on, and the three who challenged again are in a request each time.
    for (let now = 0; now <= 2 * CAP; now += 5000) {
      looks(R, four, now);
      for (const id of ["a", "b", "c"]) if (!R.look(id, T, now).yours) R.challenge(id, T, now);
      if (now % 60_000 === 0) R.enter("x", "Eve", T, now, at());
    }
    expect(four.map((id) => R.has(id, T)).slice(0, 3)).toEqual([true, true, true]);
    expect(R.has("d", T)).toBe(false);
  });

  it("nobody waiting, nobody put out: four standing about in a full room, or three in one with a place free, however long", () => {
    const R = new HiddenRooms();
    const four = ["a", "b", "c", "d"];
    for (const id of four) R.enter(id, id.toUpperCase(), T, 0, at());
    for (let now = 5000; now <= 3 * CAP; now += 5000) looks(R, four, now);
    expect(four.every((id) => R.has(id, T))).toBe(true);
    const free = new HiddenRooms();
    const three = ["a", "b", "c"];
    for (const id of three) free.enter(id, id.toUpperCase(), T, 0, at());
    free.challenge("a", T, 1);
    for (let now = 5000; now <= 3 * CAP; now += 5000) looks(free, three, now);
    expect(three.every((id) => free.has(id, T))).toBe(true);
  });

  it("the cap counts from when the wait began, not from when you came in: someone long in the room gets the whole cap to challenge", () => {
    const R = new HiddenRooms();
    const four = ["a", "b", "c", "d"];
    for (const id of four) R.enter(id, id.toUpperCase(), T, 0, at());
    let now = 0;
    for (now = 5000; now <= 2 * CAP; now += 5000) looks(R, four, now);
    // Ann challenges after they've all stood about for two caps: the others have a whole cap from now.
    const asked = now;
    R.challenge("a", T, asked);
    for (now = asked + 5000; now < asked + CAP; now += 5000) looks(R, four, now);
    expect(four.every((id) => R.has(id, T))).toBe(true);
    // Bo challenges just in time, and stays; the two who never did are out at the cap.
    R.challenge("b", T, asked + CAP - 1);
    looks(R, four, asked + CAP);
    expect(four.map((id) => R.has(id, T))).toEqual([true, true, false, false]);
  });

  it("someone in the request is never put out for it; after \"Sorry, not enough players.\" they have a cap again", () => {
    const R = new HiddenRooms();
    const four = ["a", "b", "c", "d"];
    for (const id of four) R.enter(id, id.toUpperCase(), T, 0, at());
    for (const id of ["a", "b", "c"]) R.challenge(id, T, 1);
    for (let now = 5000; now < CAP; now += 5000) looks(R, four, now);
    // The cap: the request ends for its three (still in the room), and Di, who kept them waiting in a full room, is out.
    looks(R, four, CAP + 1);
    expect(R.look("a", T, CAP + 2).outcome).toMatchObject({ kind: "ended", message: NOT_ENOUGH });
    expect(four.map((id) => R.has(id, T))).toEqual([true, true, true, false]);
    // A fourth comes in and challenges: the three have a whole cap from then to challenge again.
    R.enter("e", "Eve", T, CAP + 3, at());
    R.challenge("e", T, CAP + 4);
    for (let now = CAP + 5000; now < 2 * CAP; now += 5000) looks(R, ["a", "b", "c", "e"], now);
    expect(["a", "b", "c"].every((id) => R.has(id, T))).toBe(true);
  });

  it("the admin whose test bots fill the room isn't put out for standing by (nobody's place is held)", () => {
    const R = new HiddenRooms();
    R.enter("adm", "Mod", T, 0, at());
    R.fill("adm", T, true, 1);
    expect(R.enter("a", "Ann", T, 2, at())).toMatchObject({ in: false, message: ROOM_TAKEN });
    for (let now = 5000; now <= 2 * CAP; now += 5000) looks(R, ["adm"], now);
    expect(R.look("adm", T, 2 * CAP + 1, at())).toMatchObject({ in: true, people: 4, bots: true });
  });

  it("Eric's answer on the review's S-2 (Dec 4): the door says a team is in the room, and someone put out is told why and how many minutes are left; a room with a place free keeps nobody else out", () => {
    // The words, as a player reads them. Nothing says "locked".
    expect(ROOM_TAKEN).toBe("A team is in the room right now. Try again in a few minutes.");
    expect(HIDDEN_ROOM_LINES.putOut(5)).toBe("Other players were waiting for the room and you hadn't challenged the Hidden Boss, so your place was freed for someone else. You can come back in 5 minutes.");
    expect(HIDDEN_ROOM_LINES.putOut(1)).toMatch(/You can come back in 1 minute\.$/);
    for (const line of [ROOM_TAKEN, HIDDEN_ROOM_LINES.putOut(5)]) expect(line).not.toMatch(/lock/i);
    // (The wait covers one whole request, so the three who waited get one with the place free.)
    expect(HIDDEN_ROOM.shutSec).toBeGreaterThanOrEqual(HIDDEN_ROOM.capSec);
    const R = new HiddenRooms();
    for (const id of ["a", "b", "c", "x"]) R.enter(id, id, T, 0, at());
    for (const id of ["a", "b", "c"]) R.challenge(id, T, 0);
    // A 5th at the full door: a team is in the room.
    expect(R.enter("e", "Eve", T, 1000, at())).toMatchObject({ in: false, message: ROOM_TAKEN });
    for (let now = 5000; now <= CAP; now += 5000) looks(R, ["a", "b", "c", "x"], now);
    expect(R.has("x", T)).toBe(false);
    // The one put out, at the door: why, and the minutes left.
    const left = (now: number) => R.enter("x", "x", T, now, at()).message;
    expect(left(CAP)).toBe(HIDDEN_ROOM_LINES.putOut(SHUT / 60_000));
    // The room has a place free all that time: anyone else walks in, with no words.
    const eve = R.enter("e", "Eve", T, CAP + 2000, at());
    expect(eve).toMatchObject({ in: true, people: 4 });
    expect(eve.message).toBeUndefined();
    // The minutes count down to "1 minute".
    const four = ["a", "b", "c", "e"];
    let now = CAP + 5000;
    for (; now <= CAP + 60_000; now += 5000) looks(R, four, now);
    expect(left(CAP + 60_000 + 1)).toBe(HIDDEN_ROOM_LINES.putOut(SHUT / 60_000 - 1));
    for (; now < CAP + SHUT; now += 5000) looks(R, four, now);
    expect(left(CAP + SHUT - 1)).toBe(HIDDEN_ROOM_LINES.putOut(1));
    // After the wait the door is as anyone's: the room is full now, so a team is in it; and in once someone leaves.
    expect(R.enter("x", "x", T, CAP + SHUT, at())).toMatchObject({ in: false, message: ROOM_TAKEN });
    R.leave("e", CAP + SHUT + 1);
    expect(R.enter("x", "x", T, CAP + SHUT + 2, at())).toMatchObject({ in: true, people: 4 });
  });

  it("a test's shortened numbers reach the lock too (the test switches only)", () => {
    expect(readRoomLimits({ cap: 5, shut: 7 })).toMatchObject({ capMs: 5000, shutMs: 7000 });
    expect(readRoomLimits({})).toMatchObject({ capMs: ROOM_LIMITS.capMs, shutMs: ROOM_LIMITS.shutMs });
    expect(ROOM_LIMITS.shutMs).toBe(HIDDEN_ROOM.shutSec * 1000);
  });
});
