import { describe, expect, it } from "vitest";
import { AUTOCHESS, RANKED_1V1, RAID_SETTINGS, modeSettings, mulberry32, rankView, type Settings } from "@chessroyale/core";
import { legalMoves, type ClientMessage, type MatchRunner } from "@chessroyale/chess";
import type { DuelClientMessage } from "@chessroyale/chess/duel";
import { buyBlock, type AcClientMessage } from "@chessroyale/chess/autochess";
import { SQUADS_PROTOCOL, dutyOf, squadsLegalMoves, type PartyClientMessage, type SquadsClientMessage } from "@chessroyale/chess/squads";
import { AcRoom, newAcRecord } from "../src/autochess-room.ts";
import { DuelCore, newDuelRecord } from "../src/duel-room.ts";
import { PartyCore, newPartyRecord } from "../src/squads-party.ts";
import { setup } from "./lobby-fixture.ts";
import { squadsLobby } from "./squads-fixture.ts";

/**
 * The messages of the five live rooms, as the routes' table (permissions-table.ts): who may send each one, and what each of its fields
 * may hold. A row's `good` message changes the room when the right person sends it; from anyone else, or with a field outside what it
 * may hold, the room's record stays exactly as it was and nothing throws. What only the socket knows (an admin, a guest, an older app) is
 * checked in the Durable Objects' own tests.
 */

/** Never a string a field takes: the wrong types, an empty one and a very long one. */
const NOT_TEXT = [null, true, 5, [], {}, "", "x".repeat(300)];
const NOT_WHOLE = [null, true, "1", [], {}, 1.5, -1, 1e300];

interface Room {
  send: (who: string, msg: never) => void;
  /** All the room keeps, but when it was last active. */
  state: () => string;
  good: Record<string, unknown>;
}
interface Row {
  name: string;
  room: () => Room;
  /** Who may send it, and who may not. */
  who: string;
  others: string[];
  fields?: Record<string, unknown[]>;
}

const kept = (record: object, more: unknown = null) => JSON.stringify([{ ...record, activeAt: 0 }, more]);

function check(rows: Row[]) {
  it.each(rows.map((r) => [r.name, r] as const))("%s", (_, row) => {
    const ok = row.room();
    const start = ok.state();
    ok.send(row.who, ok.good as never);
    expect(ok.state(), "the right person's message counts").not.toBe(start);
    const wrong: string[] = [];
    for (const who of [...row.others, "nobody"]) {
      const r = row.room();
      const before = r.state();
      r.send(who, r.good as never);
      if (r.state() !== before) wrong.push(`from ${who}`);
    }
    for (const [name, bad] of Object.entries(row.fields ?? {}))
      for (const v of [undefined, ...bad]) {
        const r = row.room();
        const before = r.state();
        const shown = `${name} = ${JSON.stringify(v)?.slice(0, 40)}`;
        try {
          r.send(row.who, JSON.parse(JSON.stringify({ ...r.good, [name]: v })) as never);
        } catch (e) {
          wrong.push(`${shown}: threw ${String(e)}`);
          continue;
        }
        if (r.state() !== before) wrong.push(shown);
      }
    expect(wrong).toEqual([]);
  });
}

// ---------------- The lobby (Classic, 50 v 50, boss battles) ----------------

type Phase = "lobby" | "vote" | "play" | "stageBreak" | "boss";

/** Two people (p1 the host) in a lobby taken to `phase`; `good` is made from it. */
function lobby(settings: Partial<Settings>, phase: Phase, good: (L: ReturnType<typeof setup>) => ClientMessage): () => Room {
  return () => {
    const L = setup(settings);
    L.core.connect(undefined, "Ann", "computer", false, 1500);
    L.core.connect(undefined, "Bo", "phone", false, 1500);
    L.core.chatOwned("p1", []);
    if (phase !== "lobby") L.core.message("p1", { t: "start" });
    // (The boss's own move, not his entrance.)
    const at = () => L.core.record.phase === phase && (phase !== "boss" || !!L.last("p1", "bossRequest"));
    for (let i = 0; i < 400 && !at(); i++) {
      const round = L.core.record.round;
      if ((phase === "boss" || phase === "stageBreak") && L.core.record.phase === "play")
        for (const id of ["p1", "p2"]) {
          const r = L.last(id, "round");
          if (r?.board && !r.watching && !round?.picks[id]) L.core.message(id, { t: "pick", key: r.key, move: (r.boss?.powers?.allowed ?? legalMoves(r.board.fen))[0]! });
        }
      L.advance(Math.max(500, (L.core.nextAlarm ?? 0) - L.now));
    }
    expect(L.core.record.phase).toBe(phase);
    // (Its clock running.)
    if (phase === "play") L.advance(Math.max(0, L.core.record.round!.startedAt - L.now) + 100);
    const runner = () => (L.core as unknown as { runner: MatchRunner | null }).runner;
    return { send: (id, msg) => L.core.message(id, msg), state: () => kept(L.core.record, [runner()?.state, runner()?.boss, L.core.record.chat]), good: good(L) as unknown as Record<string, unknown> };
  };
}
const CROWD = modeSettings("crowd", {});
const RAID = { ...RAID_SETTINGS, raidOpening: true };
const key = (L: ReturnType<typeof setup>) => L.core.record.round!.key;
const legal = (L: ReturnType<typeof setup>) => {
  const r = L.last("p1", "round")!;
  return (r.boss?.powers?.allowed ?? legalMoves(r.board!.fen))[0]!;
};

describe("the lobby's messages", () => {
  check([
    { name: "start: the host, before it begins", room: lobby({}, "lobby", () => ({ t: "start" })), who: "p1", others: ["p2"] },
    { name: "pick: a player, a legal move on this turn", room: lobby(RAID, "play", (L) => ({ t: "pick", key: key(L), move: legal(L) })), who: "p2", others: [], fields: { key: NOT_TEXT, move: [...NOT_TEXT, "e2e5", "a1a1"] } },
    { name: "premove: a player, a move's four or five letters", room: lobby({}, "lobby", () => ({ t: "premove", move: "e2e4" })), who: "p2", others: [], fields: { move: [true, 5, [], {}, "", "x".repeat(300), "e2e9", "e2e4k"] } },
    { name: "powerUp: a player, this turn", room: lobby({}, "play", (L) => ({ t: "powerUp", key: key(L) })), who: "p2", others: [], fields: { key: NOT_TEXT } },
    { name: "botPlan: the host, this turn", room: lobby(CROWD, "play", (L) => ({ t: "botPlan", key: key(L), picks: {}, powerUps: [] })), who: "p1", others: ["p2"], fields: { key: NOT_TEXT } },
    { name: "vote: a player, one of the three options", room: lobby(CROWD, "vote", (L) => ({ t: "vote", key: L.core.record.vote!.key, option: 1 })), who: "p2", others: [], fields: { key: NOT_TEXT, option: [...NOT_WHOLE, 3] } },
    { name: "augment: a player still in, more, same or less", room: lobby({ ...CROWD, augments: false, cutClockVote: true, stageRounds: [], firstStageRounds: 2, roundsPerStage: 2 }, "stageBreak", () => ({ t: "augment", choice: "more" })), who: "p2", others: [], fields: { choice: [...NOT_TEXT, "most"] } },
    { name: "king: a player in a boss battle, this turn", room: lobby(RAID, "play", (L) => ({ t: "king", key: key(L) })), who: "p2", others: [], fields: { key: NOT_TEXT } },
    { name: "bossMove: a device asked for it", room: lobby(RAID, "boss", (L) => ({ t: "bossMove", key: L.core.record.bossKey!, move: L.last("p1", "bossRequest")!.allowed?.[0] ?? legalMoves(L.last("p1", "bossRequest")!.fen)[0]! })), who: "p1", others: ["p2"], fields: { key: NOT_TEXT, move: [null, true, 5, [], {}, "x".repeat(300)] } },
    { name: "speed: a player's own device, a number above 0", room: lobby({}, "lobby", () => ({ t: "speed", nps: 500_000 })), who: "p2", others: [], fields: { nps: [null, true, "5", [], {}, 0, -5] } },
    { name: "chat: a player, a line there is", room: lobby(CROWD, "lobby", () => ({ t: "chat", say: "good-luck" })), who: "p2", others: [], fields: { say: [...NOT_TEXT, "nosuchline"] } },
    { name: "resign: yourself only", room: lobby({}, "play", () => ({ t: "resign" })), who: "p2", others: [] },
    { name: "leave: yourself only", room: lobby({}, "lobby", () => ({ t: "leave" })), who: "p2", others: [] },
  ]);

  // (Each counts only in a moment of its own (a floor's items, a judge's job, a boss's round), which its own tests play.)
  it.each([
    ["scores", { key: "k", boards: [] }],
    ["dice", { key: "k" }],
    ["item", { key: "k", item: "freeze" }],
    ["kick", { playerId: "p1" }],
    ["judged", { key: "k", id: "j", report: {} }],
    ["judgedDeep", { key: "k", id: "j", deep: [] }],
    ["darkTry", { key: "k", move: "a1a1" }],
    ["lightsTap", { key: "k", round: 0, square: "e4" }],
    ["rushPlace", { key: "k", places: {} }],
    ["dodgeVote", { key: "k", round: 0, square: "e4" }],
    ["stackRun", { key: "k", taps: [] }],
    ["phase2Move", { key: "k", board: 0, move: "e2e4", ply: 0 }],
    ["phase2Answer", { id: "a", move: "e2e4" }],
    ["ultimate", {}],
    ["winForm", {}],
  ])("%s outside its moment changes nothing, whatever its fields hold", (t, fields) => {
    const r = lobby(RAID, "play", (L) => ({ t, ...fields, ...("key" in fields ? { key: key(L) } : {}) }) as unknown as ClientMessage)();
    const before = r.state();
    r.send("p2", r.good as never);
    for (const name of Object.keys(fields)) for (const v of [undefined, ...NOT_TEXT]) r.send("p2", { ...r.good, [name]: v } as never);
    expect(r.state()).toBe(before);
  });
});

// ---------------- 1 v 1 ----------------

function duel(at: "vote" | "play", good: DuelClientMessage, first?: (core: () => DuelCore) => void): () => Room {
  return () => {
    let now = 1_800_000_000_000;
    const player = (uid: string) => ({ uid, name: uid, look: null, rank: rankView(null) });
    const record = newDuelRecord("ABCDE", now, { w: player("uw"), b: player("ub") }, {});
    const core = () => new DuelCore(record, { now: () => now, send: () => undefined, connected: () => true });
    core().connect("w");
    core().connect("b");
    const pass = (ms: number) => {
      now += ms;
      core().alarm();
    };
    pass(RANKED_1V1.versusMs + 100);
    if (at === "play") {
      pass(RANKED_1V1.voteSeconds * 1000);
      pass(RANKED_1V1.overlayMs + RANKED_1V1.countdownMs);
    }
    expect(core().phase()).toBe(at);
    first?.(core);
    return { send: (c, msg) => c !== "nobody" && core().message(c as "w" | "b", msg), state: () => kept(record), good: good as unknown as Record<string, unknown> };
  };
}
const opened = (core: () => DuelCore) => {
  core().message("w", { t: "move", uci: "e2e4", ply: 0 });
  core().message("b", { t: "move", uci: "e7e5", ply: 1 });
};

describe("1 v 1's messages", () => {
  check([
    { name: "pick: a player, one of the three speeds", room: duel("vote", { t: "pick", zone: "blitz" }), who: "b", others: [], fields: { zone: [...NOT_TEXT, "classical"] } },
    { name: "move: the player whose turn it is, a legal move at this ply", room: duel("play", { t: "move", uci: "e2e4", ply: 0 }), who: "w", others: ["b"], fields: { uci: [...NOT_TEXT, "e2e5", "e2e4q"], ply: [null, true, "0", [], {}, 1, 0.5, -1, 1e300] } },
    { name: "draw: a player, once both have moved", room: duel("play", { t: "draw" }, opened), who: "w", others: [] },
    { name: "resign: yourself only", room: duel("play", { t: "resign" }, opened), who: "b", others: [] },
    { name: "chat: a player, a line there is", room: duel("play", { t: "chat", say: "good-luck" }), who: "w", others: [], fields: { say: [...NOT_TEXT, "nosuchline"] } },
  ]);

  it("testWin and testLose: only in the test ladder's game", () => {
    for (const t of ["testWin", "testLose"] as const) {
      const r = duel("play", { t }, opened)();
      const before = r.state();
      r.send("w", r.good as never);
      expect(r.state()).toBe(before);
    }
  });

  it("a move sent twice is played once", () => {
    const r = duel("play", { t: "move", uci: "e2e4", ply: 0 })();
    r.send("w", r.good as never);
    const once = r.state();
    r.send("w", r.good as never);
    expect(r.state()).toBe(once);
  });
});

// ---------------- Auto Chess ----------------

function autochess(good: (room: AcRoom) => AcClientMessage): () => Room {
  return () => {
    let now = 1_800_000_000_000;
    const rng = mulberry32(1);
    const room = new AcRoom(newAcRecord("ABCDE", now, { a: { uid: "ann", name: "Ann", look: null }, b: { uid: "bob", name: "Bob", look: null } }), { now: () => now, random: () => Math.floor(rng() * 2 ** 32), connected: () => true, send: () => undefined });
    room.connect("a");
    room.connect("b");
    now += AUTOCHESS.introSeconds * 1000;
    room.alarm();
    expect(room.r.phase).toBe("buy");
    // (That they're there isn't what these ask about.)
    const state = () => kept({ ...room.r, acted: null, shown: null });
    return { send: (s, msg) => s !== "nobody" && room.message(s as "a" | "b", msg), state, good: good(room) as unknown as Record<string, unknown> };
  };
}
const offer = (room: AcRoom): AcClientMessage => {
  const you = room.view("a").you!;
  const slot = you.shop.slots.findIndex((o) => !buyBlock(you.army, you.gold, o, AUTOCHESS, you.level));
  return { t: "buy", round: 1, slot, ...you.shop.slots[slot]! } as AcClientMessage;
};

describe("Auto Chess's messages", () => {
  check([
    { name: "buy: an offer in your shop, this round", room: autochess(offer), who: "a", others: [], fields: { round: [...NOT_WHOLE, 2], slot: [...NOT_WHOLE, 99], kind: [...NOT_TEXT, "k"], square: [...NOT_TEXT, "z9"] } },
    { name: "hold: an offer in your shop, this round", room: autochess((r) => ({ ...offer(r), t: "hold" }) as AcClientMessage), who: "a", others: [], fields: { round: [...NOT_WHOLE, 2], slot: [...NOT_WHOLE, 99], kind: NOT_TEXT, square: NOT_TEXT } },
    { name: "leave: yourself only", room: autochess(() => ({ t: "leave" })), who: "b", others: [] },
  ]);

  it.each([
    ["place", { index: 0, kind: "p", square: "a2" }],
    ["sellHeld", { index: 0, kind: "p", square: "a2" }],
    ["sell", { square: "a2", kind: "p" }],
    ["reroll", { done: 0 }],
    ["xp", { level: 1, xp: 0 }],
    ["move", { from: "a2", to: "a3" }],
    ["undo", { at: "a3" }],
    ["say", { line: 0 }],
  ])("%s with a field of the wrong type changes nothing", (t, fields) => {
    const r = autochess(() => ({ t, round: 1, ...fields }) as unknown as AcClientMessage)();
    const before = r.state();
    for (const name of Object.keys(fields)) for (const v of [undefined, null, true, [], {}, "x".repeat(300), -1, 1.5, 1e300]) r.send("a", { ...r.good, [name]: v } as never);
    expect(r.state()).toBe(before);
  });

  it("a purchase sent twice is bought once", () => {
    const r = autochess(offer)();
    r.send("a", r.good as never);
    const once = r.state();
    r.send("a", r.good as never);
    expect(r.state()).toBe(once);
  });
});

// ---------------- Squads ----------------

/** A lobby of one squad's person or two (Ann on the test controls), at `phase`; `p` is Ann's id there. */
function squads(phase: "waiting" | "vote" | "half", good: (S: ReturnType<typeof squadsLobby>, p: string) => SquadsClientMessage, test = false): () => Room {
  return () => {
    const S = squadsLobby({ fillInMs: 1000 });
    const p = S.join("Ann", { userId: "ua", ...(test ? { test: true } : {}) });
    const q = S.join("Bo", { userId: "ub" });
    const half = () => S.core.allMatches().find((lm) => lm.state === "half" && lm.half && dutyOf(lm.m, p));
    if (phase === "vote") S.runUntil(() => S.core.record.phase === "vote");
    if (phase === "half") S.runUntil(() => !!half());
    const state = () => kept({ ...S.core.record, viewsDirty: null }, S.core.allMatches().map((lm) => [lm.key, lm.state, lm.half?.inputs, lm.arm]));
    const id = (who: string) => (who === "ann" ? p : who === "bo" ? q : "nobody");
    return { send: (who, msg) => S.core.message(id(who), msg), state, good: good(S, p) as unknown as Record<string, unknown> };
  };
}
/** Ann's half and a move of hers in it. */
const mine = (S: ReturnType<typeof squadsLobby>, p: string) => {
  const lm = S.core.allMatches().find((x) => x.state === "half" && x.half && dutyOf(x.m, p))!;
  return { key: lm.key, seq: lm.half!.seq, move: squadsLegalMoves(lm.m.boards[dutyOf(lm.m, p)!.duty.board]!.fen)[0]! };
};

describe("Squads' messages", () => {
  check([
    { name: "vote: a player, an option there is", room: squads("vote", (S) => ({ t: "vote", key: S.core.record.vote!.key, option: 0 })), who: "ann", others: [], fields: { key: NOT_TEXT, option: [...NOT_WHOLE, 99] } },
    { name: "choose: a player with a move to make, a legal one", room: squads("half", (S, p) => ({ t: "choose", ...mine(S, p) })), who: "ann", others: [], fields: { key: NOT_TEXT, seq: [...NOT_WHOLE, 999], move: [...NOT_TEXT, "a1a1"] } },
    { name: "speed: a player's own device, a number above 0", room: squads("waiting", () => ({ t: "speed", nps: 500_000 })), who: "bo", others: [], fields: { nps: [null, true, "5", [], {}, 0, -5] } },
    { name: "leave: yourself only", room: squads("waiting", () => ({ t: "leave" })), who: "bo", others: [] },
    { name: "nextRound: a tester only", room: squads("vote", () => ({ t: "nextRound" }), true), who: "ann", others: ["bo"] },
  ]);

  it.each([
    ["lock", { seq: 1 }],
    ["block", { seq: 1, board: 0, move: "e2e4" }],
    ["assist", { seq: 1 }],
    ["chip", { seq: 1, seen: 0 }],
    ["armageddon", { colour: "w" }],
    ["buy", { item: "chip" }],
    ["unbuy", { item: "chip" }],
    ["botTop", { id: "j", top: [] }],
  ])("%s with a field of the wrong type changes nothing", (t, fields) => {
    const r = squads("half", (S, p) => ({ t, ...fields, key: mine(S, p).key }) as unknown as SquadsClientMessage)();
    const before = r.state();
    for (const name of ["key", ...Object.keys(fields)]) for (const v of [undefined, null, true, [], {}, "x".repeat(300), -1, 1.5, 1e300]) r.send("ann", { ...r.good, [name]: v } as never);
    expect(r.state()).toBe(before);
  });
});

// ---------------- Parties ----------------

/** A party of three (m1 leads) of a kind; a boss party's members ready when `ready`. */
function party(kind: "boss" | undefined, good: PartyClientMessage, opts: { ready?: boolean; test?: string } = {}): () => Room {
  return () => {
    let n = 0;
    const core = new PartyCore(newPartyRecord("PARTY", 5_000_000, kind), { now: () => 5_000_000, send: () => undefined, random: () => `r${++n}`, close: () => undefined });
    for (const name of ["Ann", "Bo"]) {
      const r = core.connect(undefined, { name, v: SQUADS_PROTOCOL, userId: `u-${name}` });
      expect(r.ok, JSON.stringify(r)).toBe(true);
    }
    if (opts.ready) core.message("m2", { t: "ready", on: true });
    return { send: (id, msg) => core.message(id, msg, { test: id === opts.test }), state: () => kept(core.record), good: good as unknown as Record<string, unknown> };
  };
}

describe("a party's messages", () => {
  check([
    { name: "ready: a member, not the leader", room: party("boss", { t: "ready", on: true }), who: "m2", others: ["m1"] },
    { name: "choose: the leader, a boss's name and a difficulty there is", room: party("boss", { t: "choose", boss: "gingerbread", difficulty: "hard" }), who: "m1", others: ["m2"], fields: { boss: [null, true, 5, [], {}, "x".repeat(300)], difficulty: [...NOT_TEXT, "impossible"] } },
    { name: "kick: the leader, another member", room: party("boss", { t: "kick", id: "m2" }), who: "m1", others: ["m2"], fields: { id: [...NOT_TEXT, "m1", "m9"] } },
    { name: "promote: the leader, another member", room: party("boss", { t: "promote", id: "m2" }), who: "m1", others: ["m2"], fields: { id: [...NOT_TEXT, "m9"] } },
    { name: "start: the leader, everyone ready", room: party("boss", { t: "start" }, { ready: true }), who: "m1", others: ["m2"] },
    { name: "bot: a leader who may test", room: party("boss", { t: "bot", add: true }, { test: "m1" }), who: "m1", others: ["m2"] },
    { name: "leave: yourself only", room: party("boss", { t: "leave" }), who: "m2", others: [] },
    { name: "queue: a Squads party's leader", room: party(undefined, { t: "queue" }), who: "m1", others: ["m2"] },
  ]);

  it("ready: only true is ready", () => {
    for (const on of [undefined, null, 1, "true", [], {}]) {
      const r = party("boss", { t: "ready", on: false })();
      r.send("m2", r.good as never);
      const off = r.state();
      r.send("m2", { t: "ready", on } as never);
      expect(r.state()).toBe(off);
    }
  });

  it("start waits for everyone's READY; a bot is for testers; both sent twice count once", () => {
    const early = party("boss", { t: "start" })();
    let before = early.state();
    early.send("m1", early.good as never);
    expect(early.state()).toBe(before);
    const bot = party("boss", { t: "bot", add: true })();
    before = bot.state();
    bot.send("m1", bot.good as never);
    expect(bot.state()).toBe(before);
    const twice = party("boss", { t: "start" }, { ready: true })();
    twice.send("m1", twice.good as never);
    const once = twice.state();
    twice.send("m1", twice.good as never);
    expect(twice.state()).toBe(once);
  });
});
