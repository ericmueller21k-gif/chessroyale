import { describe, expect, it, vi } from "vitest";
import { PARTY_LEAD, XP } from "@chessroyale/core";
import { SQUADS_PROTOCOL, type PartyServerMessage } from "@chessroyale/chess/squads";
import { Matchmaker, type PlayAnswer } from "../src/matchmaker.ts";
import { queueName } from "../src/queue.ts";
import { SquadsCore, newSquadsRecord } from "../src/squads-lobby.ts";
import { PartyCore, newPartyRecord, partyClosing } from "../src/squads-party.ts";
import { createGuest, ensureSchema, grantReward, profile, recordResult, shopState } from "../src/accounts.ts";
import { lockerState } from "../src/locker.ts";
import { cleanTop } from "../src/squads-bots.ts";
import { memoryDb } from "./memory-db.ts";
import { library } from "./squads-fixture.ts";

/**
 * Squads' queue and parties (docs/areas/squads.md, "Parties and the queue"): the matchmaker seats parties whole
 * (solo players are parties of one) in Squads lobbies, a party gathers under a code and its leader queues it, and
 * placements and rewards land in the database.
 */

/**
 * Squads lobbies by code, each the real lobby logic (no Durable Object), as the matchmaker sees them. `throwNext`: how
 * many of the next creates throw instead, as a call to an object that's being reset does.
 */
function squadsLobbies() {
  const lobbies = new Map<string, SquadsCore>();
  const L = { lobbies, ns: {} as unknown, throwNext: 0 };
  L.ns = {
    idFromName: (name: string) => name,
    get: (code: string) => ({
      async create(c: string, opts: { fillAt: number | null; reserve?: { size: number; pass: string }[]; reserveMs?: number }) {
        if (L.throwNext > 0 && L.throwNext--) throw new Error("Network connection lost.");
        if (lobbies.has(c)) return false;
        const core = new SquadsCore(newSquadsRecord(c, Date.now(), 1, { auto: true, fillAt: opts.fillAt }), {}, { now: () => Date.now(), send: () => undefined }, library);
        lobbies.set(c, core);
        return opts.reserve ? core.reserve(opts.reserve, opts.reserveMs ?? 20_000) : [];
      },
      async reserve(groups: { size: number; pass: string }[], ms: number) {
        return lobbies.get(code)?.reserve(groups, ms) ?? [];
      },
    }),
  };
  return L;
}

class TestMatchmaker extends Matchmaker {
  constructor(ctx: DurableObjectState, env: never) {
    super(ctx, env);
    this.holdMs = 200;
  }
}

function matchmaker(ns: unknown) {
  const store = new Map<string, unknown>();
  const ctx = { storage: { get: async (k: string) => store.get(k), put: async (k: string, v: unknown) => void store.set(k, v), delete: async (k: string) => store.delete(k), list: async ({ prefix }: { prefix: string }) => new Map([...store].filter(([k]) => k.startsWith(prefix))) }, blockConcurrencyWhile: <T>(fn: () => Promise<T>) => fn() };
  return new TestMatchmaker(ctx as unknown as DurableObjectState, { SQUADS: ns } as never);
}

const codeOf = (a: PlayAnswer) => ("code" in a ? a.code : null);
const squadPlay = (mm: Matchmaker, size: number, pass = "") => mm.next({}, 60_000, { squads: true }, null, { size, pass });

describe("the Squads queue", () => {
  it("has its own queue name, never Crowd's or the raid's", () => {
    expect(queueName("squads", "default")).toBe("squads-default");
    expect(queueName("squads", "default", "e2e-1")).toBe("squads-default-e2e-1");
  });

  it("seats solo players and parties whole in one lobby; parties that wouldn't fit go to the next", async () => {
    const L = squadsLobbies();
    const mm = matchmaker(L.ns);
    const answers = await Promise.all([squadPlay(mm, 1), squadPlay(mm, 4, "p4"), squadPlay(mm, 3, "p3"), squadPlay(mm, 1)]);
    const code = codeOf(answers[0]!)!;
    expect(answers.every((a) => codeOf(a) === code)).toBe(true);
    const lobby = L.lobbies.get(code)!;
    expect(Object.values(lobby.record.parties).map((p) => p.size).sort()).toEqual([3, 4]);
    expect(lobby.record.solos).toHaveLength(2);
    // Fill it with parties of 3 (one a squad, each leaving a seat): seven of them take every squad...
    const more = await Promise.all(Array.from({ length: 7 }, (_, i) => squadPlay(mm, 3, `x${i}`)));
    const inFirst = more.filter((a) => codeOf(a) === code).length;
    const elsewhere = more.filter((a) => codeOf(a) !== code);
    // (8 squads: the party of 4 and the party of 3 hold two; six more parties of 3 fit; the seventh goes to a new lobby.)
    expect(inFirst).toBe(6);
    expect(elsewhere).toHaveLength(1);
    expect(L.lobbies.size).toBe(2);
  });

  it("a new lobby that throws after the filling one took what fits: those keep their seats, the rest go back in line and are seated next, each party once", async () => {
    const L = squadsLobbies();
    const mm = matchmaker(L.ns);
    const code = codeOf(await squadPlay(mm, 4, "p0"))!;
    // Eight parties of 4: the filling lobby has 7 squads left; the eighth needs a new lobby, whose create throws.
    L.throwNext = 1;
    const logged = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const answers = await Promise.all(Array.from({ length: 8 }, (_, i) => squadPlay(mm, 4, `x${i}`)));
    logged.mockRestore();
    expect(answers.slice(0, 7).every((a) => codeOf(a) === code)).toBe(true);
    const last = answers[7]!;
    expect(last).toMatchObject({ busy: true, position: 1 });
    expect(L.lobbies.size).toBe(1);
    // Asking again: a lobby of its own; the first still holds its 8 parties, each party in one lobby.
    const again = await mm.next({}, 60_000, { squads: true }, last.ticket, { size: 4, pass: "x7" });
    expect(again.ticket).toBe(last.ticket);
    const other = codeOf(again)!;
    expect(other).not.toBe(code);
    const passes = (c: string) => Object.values(L.lobbies.get(c)!.record.parties).map((x) => x.pass).sort();
    expect(passes(code)).toEqual(["p0", "x0", "x1", "x2", "x3", "x4", "x5", "x6"]);
    expect(passes(other)).toEqual(["x7"]);
  });

  it("a party's members join with its pass and play in one squad", async () => {
    const L = squadsLobbies();
    const mm = matchmaker(L.ns);
    const code = codeOf(await squadPlay(mm, 2, "duo"))!;
    await squadPlay(mm, 1);
    const lobby = L.lobbies.get(code)!;
    const a = lobby.connect(undefined, { name: "Ann", party: "duo", v: SQUADS_PROTOCOL });
    const b = lobby.connect(undefined, { name: "Bo", party: "duo", v: SQUADS_PROTOCOL });
    const c = lobby.connect(undefined, { name: "Cy", v: SQUADS_PROTOCOL });
    expect(a.ok && b.ok && c.ok).toBe(true);
    (lobby as unknown as { fill(): void }).fill();
    const squadOf = (id: string) => lobby.record.squads.find((sq) => sq.players.some((p) => p.id === id))!.id;
    if (a.ok && b.ok) expect(squadOf(a.playerId)).toBe(squadOf(b.playerId));
  });
});

describe("parties", () => {
  function party() {
    let now = 5_000_000;
    const inbox = new Map<string, PartyServerMessage[]>();
    let n = 0;
    const core = new PartyCore(newPartyRecord("PARTY", now), {
      now: () => now,
      send: (id, m) => inbox.set(id, [...(inbox.get(id) ?? []), { ...m, now } as PartyServerMessage]),
      random: () => `r${++n}`,
    });
    const view = (id: string) => [...(inbox.get(id) ?? [])].reverse().find((m) => m.t === "party") as Extract<PartyServerMessage, { t: "party" }> | undefined;
    return {
      core,
      view,
      inbox,
      tick: (ms: number) => (now += ms),
      get now() {
        return now;
      },
    };
  }

  it("up to four join by the code; the first is the leader; a fifth is refused", () => {
    const P = party();
    const ids = ["Ann", "Bo", "Cy", "Di"].map((name) => {
      const r = P.core.connect(undefined, { name, v: SQUADS_PROTOCOL });
      if (!r.ok) throw new Error(r.message);
      return r.memberId;
    });
    expect(P.core.connect(undefined, { name: "Ed", v: SQUADS_PROTOCOL })).toEqual({ ok: false, message: "This party is full." });
    expect(P.core.connect(undefined, { name: "Old", v: 0 })).toMatchObject({ ok: false });
    const v = P.view(ids[3]!)!.party;
    expect(v).toMatchObject({ code: "PARTY", leaderId: ids[0], max: 4, state: "open" });
    expect(v.members.map((m) => m.name)).toEqual(["Ann", "Bo", "Cy", "Di"]);
    // Only the leader queues; the leader leaving hands it on.
    P.core.message(ids[1]!, { t: "queue" });
    expect(P.core.record.state).toBe("open");
    P.core.message(ids[0]!, { t: "leave" });
    expect(P.view(ids[1]!)!.party.leaderId).toBe(ids[1]);
    // A leader who drops keeps the lead PARTY_LEAD.leadHoldMs (Dec 30); then the next connected member leads.
    P.core.disconnect(ids[1]!);
    expect(P.core.view().leaderId).toBe(ids[1]);
    expect(P.core.nextAlarm).toBe(P.now + PARTY_LEAD.leadHoldMs);
    P.tick(PARTY_LEAD.leadHoldMs);
    P.core.tick();
    expect(P.view(ids[2]!)!.party.leaderId).toBe(ids[2]);
  });

  it("the leader keeps the lead while the game is on and 60 s after it, whoever is back first; back in time, still the leader (Dec 30)", () => {
    const P = party();
    const seat = (name: string, token?: string) => {
      const r = P.core.connect(token, { name, v: SQUADS_PROTOCOL });
      if (!r.ok) throw new Error(r.message);
      return r.memberId;
    };
    const [ann, bo] = [seat("Ann"), seat("Bo")];
    const token = (id: string) => P.core.record.members.find((m) => m.id === id)!.token;
    const play = () => {
      P.core.message(ann, { t: "queue" });
      P.core.answered(P.core.takeQueue()!.pass, { code: "LOBBY" });
      // (Every phone's party socket closes as the lobby opens: the leader's first.)
      P.core.disconnect(ann);
      P.core.disconnect(bo);
      expect(P.core.takeGameCheck(), "nobody back: nothing asked").toBeNull();
    };
    play();
    P.tick(600_000);
    seat("Bo", token(bo));
    expect(P.core.view().leaderId).toBe(ann);
    // (Asked at once, then every PARTY_LEAD.gameCheckMs, while Bo waits; the alarm is set for it.)
    const ask = P.core.takeGameCheck()!;
    expect(ask).toMatchObject({ lobby: "LOBBY", pass: P.core.record.placed!.pass });
    expect(P.core.nextAlarm).toBe(P.now + PARTY_LEAD.gameCheckMs);
    P.tick(PARTY_LEAD.afterGameMs * 3);
    P.core.tick();
    expect(P.core.view().leaderId, "still on").toBe(ann);
    // Over: 60 s for Ann to come back, which she does.
    P.core.gameOver(ask.at);
    expect(P.core.takeGameCheck()).toBeNull();
    P.tick(PARTY_LEAD.afterGameMs - 1);
    P.core.tick();
    expect(P.core.view().leaderId).toBe(ann);
    seat("Ann", token(ann));
    P.tick(PARTY_LEAD.afterGameMs);
    expect(P.core.view().leaderId).toBe(ann);
    // The next game: an answer about the one before changes nothing; this one over and Ann gone for good, Bo leads.
    play();
    seat("Bo", token(bo));
    P.core.gameOver(ask.at);
    P.tick(PARTY_LEAD.afterGameMs);
    expect(P.core.view().leaderId).toBe(ann);
    P.core.gameOver(P.core.takeGameCheck()!.at);
    expect(P.core.nextAlarm).toBe(P.now + PARTY_LEAD.afterGameMs);
    P.tick(PARTY_LEAD.afterGameMs);
    P.core.tick();
    expect(P.core.view().leaderId).toBe(bo);
  });

  it("a member who leaves and comes back while the party is in line is checked like anyone joining: no seat until the next PLAY (Dec 30)", () => {
    const P = party();
    const join = (name: string) => {
      const r = P.core.connect(undefined, { name, v: SQUADS_PROTOCOL, userId: `u-${name}` });
      if (!r.ok) throw new Error(r.message);
      return r.memberId;
    };
    const [a, b, c] = [join("Ann"), join("Bo"), join("Cy")];
    P.core.message(a, { t: "queue" });
    const want = P.core.takeQueue()!;
    P.core.message(b, { t: "leave" });
    const bo = join("Bo");
    P.core.answered(want.pass, { code: "LOBBY" });
    for (const id of [a, c]) expect(P.view(id)!.party.placed?.lobby).toBe("LOBBY");
    expect(P.view(bo)!.party).toMatchObject({ state: "open" });
    expect(P.view(bo)!.party.placed).toBeUndefined();
    P.core.message(a, { t: "queue" });
    expect(P.core.takeQueue()!.size).toBe(3);
  });

  it("each member's account goes with them, so the friends sheet can say who's in (Dec 30); a guest has none", () => {
    const P = party();
    const a = P.core.connect(undefined, { name: "Ann", v: SQUADS_PROTOCOL, userId: "u-ann" });
    P.core.connect(undefined, { name: "Guest", v: SQUADS_PROTOCOL });
    expect(P.view(a.ok ? a.memberId : "")!.party.members.map((m) => [m.name, m.uid])).toEqual([["Ann", "u-ann"], ["Guest", undefined]]);
  });

  it("only the members PLAY took seats for are sent to the lobby: one who was away, or came by the link after it, stays in the party (Dec 30)", () => {
    const P = party();
    const join = (name: string) => {
      const r = P.core.connect(undefined, { name, v: SQUADS_PROTOCOL });
      if (!r.ok) throw new Error(r.message);
      return r.memberId;
    };
    const [a, b, c] = [join("Ann"), join("Bo"), join("Cy")];
    P.core.disconnect(c);
    P.core.message(a, { t: "queue" });
    const want = P.core.takeQueue()!;
    expect(want.size).toBe(2);
    // Cy is back, and Di comes in by the link, while the party is in line: neither has a seat.
    P.core.connect(P.core.record.members[2]!.token, { v: SQUADS_PROTOCOL });
    const d = join("Di");
    P.core.answered(want.pass, { code: "LOBBY" });
    for (const id of [a, b]) expect(P.view(id)!.party).toMatchObject({ state: "placed", placed: { lobby: "LOBBY", pass: want.pass } });
    for (const id of [c, d]) {
      expect(P.view(id)!.party.state).toBe("open");
      expect(P.view(id)!.party.placed).toBeUndefined();
    }
    // Bo, connecting again before he had the news, still gets it; Cy, again, still doesn't.
    P.core.connect(P.core.record.members[1]!.token, { v: SQUADS_PROTOCOL });
    expect(P.view(b)!.party.placed?.lobby).toBe("LOBBY");
    expect(P.view(c)!.party.placed).toBeUndefined();
    // The next PLAY counts everyone here.
    P.core.message(a, { t: "queue" });
    const next = P.core.takeQueue()!;
    expect(next.size).toBe(4);
    P.core.answered(next.pass, { code: "NEXT" });
    for (const id of [a, b, c, d]) expect(P.view(id)!.party.placed?.lobby).toBe("NEXT");
    // A party placed before the deploy (no list of members kept): its lobby is everyone's, as it was.
    delete P.core.record.placedFor;
    P.core.resendTo(c);
    expect(P.view(c)!.party.placed?.lobby).toBe("NEXT");
  });

  it("the leader queues everyone connected: busy, ask again later; then placed, with the lobby and its pass for all", () => {
    const P = party();
    const a = P.core.connect(undefined, { name: "Ann", v: SQUADS_PROTOCOL });
    const b = P.core.connect(undefined, { name: "Bo", v: SQUADS_PROTOCOL });
    const c = P.core.connect(undefined, { name: "Cy", v: SQUADS_PROTOCOL });
    if (!a.ok || !b.ok || !c.ok) throw new Error("join");
    P.core.disconnect(c.memberId);
    P.core.message(a.memberId, { t: "queue" });
    const want = P.core.takeQueue()!;
    expect(want).toMatchObject({ ticket: null, size: 2 });
    P.core.answered(want.pass, { busy: true, ticket: "t-123456789", position: 3, waitSeconds: 10, retryMs: 3000, message: "Servers are busy, you're in line: about 10 s" });
    expect(P.view(b.memberId)!.party).toMatchObject({ state: "queueing", busy: { position: 3, waitSeconds: 10 } });
    expect(P.core.takeQueue()).toBeNull();
    expect(P.core.nextAlarm).toBe(P.now + 3000);
    P.tick(3000);
    expect(P.core.takeQueue()).toMatchObject({ ticket: "t-123456789", pass: want.pass });
    // An answer for an older pass is ignored.
    P.core.answered("old", { code: "WRONG" });
    P.core.answered(want.pass, { code: "LOBBY", ticket: "t-123456789" });
    expect(P.view(b.memberId)!.party).toMatchObject({ state: "placed", placed: { lobby: "LOBBY", pass: want.pass } });
    // Cancel (leader): open again; queue again later: a new pass.
    P.core.message(a.memberId, { t: "cancel" });
    expect(P.core.record.state).toBe("open");
    P.core.message(a.memberId, { t: "queue" });
    expect(P.core.takeQueue()!.pass).not.toBe(want.pass);
  });

  it("a party with nobody in it closes after its idle time; never while someone is connected", () => {
    const P = party();
    expect(partyClosing(P.core.record, true)).toBeNull();
    expect(partyClosing(P.core.record, false)).toEqual({ at: P.now + 60 * 60_000, reason: "idle" });
  });

  it("party → matchmaker → lobby: the party is placed and its members sit in one squad", async () => {
    const L = squadsLobbies();
    const mm = matchmaker(L.ns);
    const P = party();
    const ids = ["Ann", "Bo", "Cy"].map((name) => {
      const r = P.core.connect(undefined, { name, v: SQUADS_PROTOCOL });
      if (!r.ok) throw new Error(r.message);
      return r.memberId;
    });
    await squadPlay(mm, 1);
    P.core.message(ids[0]!, { t: "queue" });
    const want = P.core.takeQueue()!;
    P.core.answered(want.pass, await mm.next({}, 60_000, { squads: true }, want.ticket, { size: want.size, pass: want.pass }));
    const placed = P.core.record.placed!;
    const lobby = L.lobbies.get(placed.lobby)!;
    const seats = ids.map((_, i) => lobby.connect(undefined, { name: `M${i}`, party: placed.pass, v: SQUADS_PROTOCOL }));
    const solo = lobby.connect(undefined, { name: "Solo", v: SQUADS_PROTOCOL });
    expect(seats.every((s) => s.ok) && solo.ok).toBe(true);
    (lobby as unknown as { fill(): void }).fill();
    const squads = new Set(seats.map((s) => (s.ok ? lobby.record.squads.find((sq) => sq.players.some((p) => p.id === s.playerId))!.id : -1)));
    expect(squads.size).toBe(1);
  });
});

describe("Squads results and rewards in the database", () => {
  it("a placement is a result on the profile (unranked); coins go in the wallet and crates are counted there", async () => {
    const { sql } = memoryDb();
    await ensureSchema(sql);
    const { user } = await createGuest(sql, 1_000, "Ann");
    await recordResult(sql, user.id, { mode: "squads", online: true, placement: 1, players: 8, teamWon: true, ranked: false, lobby: "ABCDE" }, 2_000);
    await grantReward(sql, user.id, 100, 1);
    await grantReward(sql, user.id, 40, 0);
    const p = await profile(sql, user);
    expect(p.recent[0]).toMatchObject({ mode: "squads", placement: 1, players: 8, online: true });
    expect(p.stats.all.matches).toBe(1);
    expect(p.stats.crowd.matches).toBe(0);
    expect((await shopState(sql, user.id)).coins).toBe(140);
    // (Nov 9, XP phase 2: a placement's crate is a crate of the newest series, held until opened with a key.)
    expect((await lockerState(sql, user.id)).crates).toBe(1);
    expect((await lockerState(sql, user.id)).seriesCrates).toEqual({ [XP.rewardCrate]: 1 });
    // A ranked flag on a Squads result is ignored: it's unranked.
    const row = await sql.first<{ ranked: number }>("SELECT ranked FROM results WHERE user_id = ?", user.id);
    expect(row!.ranked).toBe(0);
  });
});

describe("a device's answer to bot work", () => {
  const fen = "r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3";
  it("is kept with a move listed twice (the engine interface can report one on two lines) and with fewer lines than asked", () => {
    const top = [
      { move: "d2d4", expected: 0.53, reply: "e5d4" },
      { move: "d2d4", expected: 0.52 },
      { move: "b1c3", expected: 0.52 },
    ];
    expect(cleanTop(fen, top, 8)).toEqual([
      { move: "d2d4", expected: 0.53, reply: "e5d4" },
      { move: "b1c3", expected: 0.52 },
    ]);
  });
  it("keeps each line's reply (the bots block with it); a reply that isn't a move's shape is refused", () => {
    expect(cleanTop(fen, [{ move: "d2d4", expected: 0.5, reply: "e7e5" }])).toEqual([{ move: "d2d4", expected: 0.5, reply: "e7e5" }]);
    expect(cleanTop(fen, [{ move: "d2d4", expected: 0.5, reply: "nonsense" }])).toBeNull();
    expect(cleanTop(fen, [{ move: "d2d4", expected: 0.5, reply: 7 }])).toBeNull();
  });
  it("is refused (a strike) when it doesn't hold together: an illegal move, a score out of range, nothing, too many", () => {
    expect(cleanTop(fen, [{ move: "a1a1", expected: 0.5 }])).toBeNull();
    expect(cleanTop(fen, [{ move: "d2d4", expected: 1.5 }])).toBeNull();
    expect(cleanTop(fen, [])).toBeNull();
    expect(cleanTop(fen, "nonsense")).toBeNull();
    expect(cleanTop(fen, Array.from({ length: 9 }, () => ({ move: "d2d4", expected: 0.5 })), 8)).toBeNull();
  });
});
