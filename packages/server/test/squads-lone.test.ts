/**
 * Squads and the outside review of Nov 10 (finding 5; docs/decisions/2026-11-10-boss-and-lone-devices.md): a lobby whose bots one
 * party's devices moved alone is noted, and its crates paid as any (Eric, Nov 10; its coins by the solo rule since Nov 25:
 * play-coins.test.ts, m2), and a placement's crates have a daily cap (SQUADS_LOBBY.rewardsPerDay), checked as the reward is written.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FRONT_DOOR, JUDGES, SQUADS, SQUADS_LOBBY, XP, voteResultMs } from "@chessroyale/core";
import type { MoveScore } from "@chessroyale/chess";
import { squadsVotes } from "@chessroyale/chess/squads";
import { createGuest, ensureSchema, signInWithIdentity, type Sql } from "../src/accounts.ts";
import { type SquadsReward } from "../src/squads-lobby.ts";
import { fallbackTop, loneMovesOf, topLossGap } from "../src/squads-bots.ts";
import { memoryDb } from "./memory-db.ts";
import { squadsLobby } from "./squads-fixture.ts";

// (The engine server is a Container, which needs the Workers runtime: the Squads room imports it.)
vi.mock("../src/engine.ts", () => ({ SERVER_RECHECK_NODES: 2_000_000, serverRecheck: async () => null, serverScoreAt: async () => null, warmEngine: async () => false }));
const { writeReward, writeRewardQueue } = await import("../src/squads-do.ts");

const VOTES_MS = FRONT_DOOR.fillShowMs + SQUADS.firstVoteDelaySeconds * 1000 + squadsVotes().length * (SQUADS.voteSeconds * 1000 + voteResultMs(SQUADS));

describe("Squads: a lobby that rests on one party's devices (noted, paid under the daily cap)", () => {

  it("one person alone with bots: noted, and paid as any placement (Eric, Nov 10), XP as an online game's", () => {
    const L = squadsLobby({ seed: 3 });
    const a = L.join("Ann", { userId: "ua" });
    L.players.add(a);
    L.runUntil(() => L.core.record.phase === "results", 3 * 3_600_000, "the results");
    const ann = L.core.takeRewards().find((r) => r.playerId === a)!;
    expect(L.core.record.unvouched?.[ann.squadId]).toBe("one party in the lobby");
    const pays = SQUADS_LOBBY.rewards[ann.placement];
    // (Its coins come with its XP since Nov 25: PLAY_COINS, by the solo rule for a squad on its own devices' word (no placement bonus:
    // play-coins.test.ts, m2); the reward is the placement's crates, paid as any.)
    expect(ann).toMatchObject({ userId: "ua", recorded: true, coins: 0, crates: pays.crates });
    expect(ann.why).toBeUndefined();
    expect(L.last(a, "placed")).toMatchObject({ coins: 0, crates: pays.crates });
  }, 120_000);

  /** A test lobby on its first turn: two people of two parties, `speeds` of them with apps that take bot work. */
  function firstTurn(speeds: number) {
    const L = squadsLobby({ test: { start: 0 }, fillInMs: 5_000 });
    const ids = [L.join("D0", { device: "computer" }), L.join("D1", { device: "computer" })];
    ids.slice(0, speeds).forEach((id) => L.core.message(id, { t: "speed", nps: 1_000_000 }));
    L.advance(5_000 + VOTES_MS + SQUADS_LOBBY.bracketIntroSeconds * 1000);
    const job = L.core.allMatches().flatMap((m) => Object.values(m.half?.work ?? {})).find((j) => j.devices.length && !j.how)!;
    return { L, ids, job };
  }

  it("two parties, one device up to do bot work: a job it answers alone (and those following it) unvouches only its own party's squad", () => {
    const { L, ids, job } = firstTurn(1);
    expect(L.core.record.unvouched).toBeUndefined();
    expect(job.devices).toEqual([ids[0]]);
    L.core.message(ids[0]!, { t: "botTop", id: job.id, top: fallbackTop(job.fen, SQUADS.bots.candidates) });
    expect(job.how).toBe("one");
    const squadOf = (id: string) => L.core.allMatches().flatMap((m) => m.m.sides).find((x) => x.seats.includes(id))!.squadId;
    const marked = Object.keys(L.core.record.unvouched ?? {}).map(Number);
    // (Its own match follows the same start here: its squad rests on it, the other party's player in it too. No other squad does.)
    expect(marked).toEqual([squadOf(ids[0]!)]);
  });

  it("two parties, both devices up: a first answer that stands alone after the grace (the other slower) doesn't", () => {
    const { L, ids, job } = firstTurn(2);
    expect(job.devices.length).toBe(2);
    L.core.message(job.devices[0]!, { t: "botTop", id: job.id, top: fallbackTop(job.fen, SQUADS.bots.candidates) });
    L.advance(SQUADS_LOBBY.botWork.graceMs + 50);
    expect(job.how).toBe("one");
    expect(L.core.record.unvouched).toBeUndefined();
    expect(ids.length).toBe(2);
  });

  it("the daily cap's word reaches the player: their placement again, nothing, and why", () => {
    const L = squadsLobby({ seed: 3 });
    const a = L.join("Ann", { userId: "ua" });
    L.join("Bo", { userId: "ub" });
    L.players.add(a);
    L.runUntil(() => Object.keys(L.core.record.placed).length > 0 && !!L.last(a, "placed"), 3 * 3_600_000, "Ann's placement");
    L.core.record.unvouched = undefined;
    L.core.rewardCapped(a);
    const placed = L.last(a, "placed")!;
    expect(placed).toMatchObject({ coins: 0, crates: 0 });
    // (The cap takes crates only since Nov 25: a placement with none to take says nothing.)
    if (SQUADS_LOBBY.rewards[placed.placement].crates) expect(placed.why).toBe("daily");
    else expect(placed.why).toBeUndefined();
  }, 120_000);
});

describe("Squads: the daily cap on placement rewards (SQUADS_LOBBY.rewardsPerDay)", () => {
  const signedIn = async (sql: Sql, name: string) => signInWithIdentity(sql, (await createGuest(sql, Date.now(), name)).user, "email", `${name.toLowerCase()}@example.com`, {}, Date.now());

  it("that many lobbies a UTC day pay their crates; the next is refused (nothing paid) whatever its place; the next day pays again; a retry pays nothing more; a reward's old coins are never paid (Nov 25)", async () => {
    const { sql, db } = memoryDb();
    await ensureSchema(sql);
    const ann = await signedIn(sql, "Ann");
    const coins = () => (db.prepare("SELECT coins FROM wallets WHERE user_id = ?").get(ann.id) as { coins: number } | undefined)?.coins ?? 0;
    const crates = () => (db.prepare("SELECT n FROM series_crates WHERE user_id = ? AND crate = ?").get(ann.id, XP.rewardCrate) as { n: number } | undefined)?.n ?? 0;
    const day = Date.UTC(2026, 10, 10);
    // (A reward queued before Nov 25 still carries its placement's coins: only its crates are paid; the coins are PLAY_COINS' now.)
    const won = (): SquadsReward => ({ playerId: "p1", userId: ann.id, squadId: 0, placement: 1, coins: 100, crates: 1, recorded: false });
    for (let i = 0; i < SQUADS_LOBBY.rewardsPerDay; i++) expect(await writeReward(sql, `SQ${i}`, day + i, won(), day + 3_600_000 + i, false)).toBe("applied");
    expect(crates()).toBe(SQUADS_LOBBY.rewardsPerDay);
    // One more today: refused, nothing paid.
    expect(await writeReward(sql, "SQX", day + 99, won(), day + 20 * 3_600_000, false)).toBe("refused");
    expect(crates()).toBe(SQUADS_LOBBY.rewardsPerDay);
    // A retry of one already paid: a replay, nothing more.
    expect(await writeReward(sql, "SQ0", day, won(), day + 21 * 3_600_000, false)).toBe("replay");
    // The next UTC day: pays again.
    expect(await writeReward(sql, "SQY", day + 100, won(), day + 24 * 3_600_000 + 60_000, false)).toBe("applied");
    expect(crates()).toBe(SQUADS_LOBBY.rewardsPerDay + 1);
    expect(coins()).toBe(0);
  });
});

/**
 * A lone party's word, sampled (ROADMAP, "Launch readiness" 7; docs/decisions/2026-12-17-squads-lone-sample.md): a share of the bot work
 * one party's devices settled alone goes to the engine server too; a gross lie (JUDGES.soloBlame points or more off) strikes the device,
 * takes the crates of the squads it moved (queued ones too) and goes on the device's account's fair-play record. Eric's Nov 10 rule (a
 * party alone with bots is paid) stands for everyone else.
 */
describe("Squads: a lone party's answers sampled on the engine server", () => {
  const share = SQUADS_LOBBY.botWork.loneSample;
  afterEach(() => void ((SQUADS_LOBBY.botWork as { loneSample: number }).loneSample = share));

  /** A matchmade lobby (rewards pay) with one person and an engine server: the first turn's bot work, each job answered by Ann's device. */
  function alone(sample: number) {
    (SQUADS_LOBBY.botWork as { loneSample: number }).loneSample = sample;
    const L = squadsLobby({ seed: 3, serverEngine: true, fillInMs: 5_000 });
    const a = L.join("Ann", { userId: "ua", device: "computer" });
    L.core.message(a, { t: "speed", nps: 1_000_000 });
    L.advance(5_000 + VOTES_MS + SQUADS_LOBBY.bracketIntroSeconds * 1000);
    L.players.add(a);
    // (Her device answers every job it's given, with the quick look as its numbers, for a few minutes of play.)
    const answered = new Set<string>();
    for (let i = 0; i < 240; i++) {
      for (const lm of L.core.allMatches())
        for (const job of Object.values(lm.half?.work ?? {}))
          if (job.devices.includes(a) && !job.how && !answered.has(job.id)) {
            answered.add(job.id);
            L.core.message(a, { t: "botTop", id: job.id, top: fallbackTop(job.fen, SQUADS.bots.candidates) });
          }
      L.advance(1_000);
    }
    const samples = L.server.filter((r) => r.id.endsWith("~lone"));
    // (The ones whose position has a move the answer left out to ask about: most.)
    const wide = samples.filter((r) => r.moves.length > (L.core.record.loneChecks?.[r.id]?.top.length ?? Infinity));
    const squadOf = (id: string) => L.core.record.squads.find((sq) => sq.players.some((p) => p.id === id))!.id;
    return { L, a, answered, samples, wide, mine: squadOf(a) };
  }

  /**
   * The engine server's numbers for a sample: the answer's own, all moved by the same amount (honest: `worse` 0), with a move the answer
   * left out (the quick look's) `worse` better than its best, so every move it listed loses `worse` more points on the server's side.
   */
  function answer(L: ReturnType<typeof alone>["L"], id: string, worse = 0): MoveScore[] {
    const check = L.core.record.loneChecks![id]!;
    const req = L.server.find((r) => r.id === id)!;
    const top = check.top;
    const shift = -Math.min(...top.map((m) => m.expected));
    const left = req.moves.find((m) => !top.some((t) => t.move === m))!;
    expect(left).toBeDefined();
    return req.moves.flatMap((move) => {
      const own = top.find((m) => m.move === move);
      if (own) return [{ move, expected: own.expected + shift }];
      return move === left ? [{ move, expected: top[0]!.expected + shift + worse }] : [];
    });
  }

  it("the jobs her squad's match rests on alone are drawn at the share, from the lobby's seed (none at 0); each asks its moves and the quick look's", () => {
    const off = alone(0);
    expect(off.answered.size).toBeGreaterThan(0);
    expect(off.L.core.record.unvouched?.[off.mine]).toBeTruthy();
    expect(off.samples).toEqual([]);
    const on = alone(1);
    expect(on.samples.length).toBeGreaterThan(3);
    // (Drawn from the lobby's seed: the same lobby draws the same jobs.)
    expect(alone(1).samples.map((r) => r.id)).toEqual(on.samples.map((r) => r.id));
    for (const r of on.samples) {
      const check = on.L.core.record.loneChecks![r.id]!;
      expect(check.devices).toEqual([on.a]);
      expect(check.squads).toContain(on.mine);
      expect(r.moves).toEqual(loneMovesOf(check.fen, check.top));
      expect(r.moves.slice(0, check.top.length)).toEqual(check.top.map((m) => m.move));
      expect(r.nodes).toBe(SQUADS_LOBBY.botWork.serverNodes);
    }
    const some = alone(0.5);
    expect(some.samples.length).toBeGreaterThan(0);
    expect(some.samples.length).toBeLessThan(on.samples.length);
  }, 120_000);

  it("an honest answer (and no answer at all) changes nothing: no strike, the crates stay", () => {
    const { L, a, wide: samples, mine } = alone(1);
    L.core.serverAnswered(samples[0]!.id, answer(L, samples[0]!.id));
    L.core.serverAnswered(samples[1]!.id, null);
    expect(L.core.record.devices[a]!.strikes).toBe(0);
    expect(L.core.record.loneLie).toBeUndefined();
    expect(L.core.record.loneChecks![samples[0]!.id]).toBeUndefined();
    expect(L.core.record.loneChecks![samples[1]!.id]).toBeUndefined();
    const rewardFor = (id: string) => (L.core as unknown as { rewardFor(id: string, p: 1): { crates: number } }).rewardFor(id, 1);
    expect(rewardFor(a).crates).toBe(SQUADS_LOBBY.rewards[1].crates);
    expect(mine).toBeGreaterThanOrEqual(0);
  }, 60_000);

  it("just under the line stands; at JUDGES.soloBlame points off: a strike, the squad's crates gone (a reward queued too, its person told), the reason kept for fair play", () => {
    const { L, a, wide: samples, mine } = alone(1);
    expect(samples.length).toBeGreaterThanOrEqual(3);
    const under = (JUDGES.soloBlame - 1) / 100;
    L.core.serverAnswered(samples[0]!.id, answer(L, samples[0]!.id, under));
    expect(L.core.record.devices[a]!.strikes).toBe(0);
    // A placement decided already, its reward not written yet.
    L.core.record.placed[mine] = 1;
    L.core.record.rewardQueue.push({ playerId: a, userId: "ua", squadId: mine, placement: 1, coins: 0, crates: 1, recorded: true, queuedAt: L.now });
    L.core.serverAnswered(samples[1]!.id, answer(L, samples[1]!.id, JUDGES.soloBlame / 100 + 0.01));
    expect(L.core.record.devices[a]!.strikes).toBe(1);
    expect(L.core.record.loneLie?.[mine]).toMatch(/points off the engine server's/);
    expect(L.core.record.loneWhy?.[a]).toHaveLength(1);
    expect(L.core.record.rewardQueue.find((r) => r.playerId === a)!.crates).toBe(0);
    expect((L.core as unknown as { rewardFor(id: string, p: 1): { crates: number } }).rewardFor(a, 1).crates).toBe(0);
    const told = L.last(a, "placed")!;
    expect(told).toMatchObject({ placement: 1, crates: 0 });
    // (No reason given: a cheat's app learns nothing from it.)
    expect(told.why).toBeUndefined();
    // A second lie: a second strike, and the device does no more bot work (botWork.strikes).
    L.core.serverAnswered(samples[2]!.id, answer(L, samples[2]!.id, 0.7));
    expect(L.core.record.devices[a]!.strikes).toBe(SQUADS_LOBBY.botWork.strikes);
  }, 60_000);

  it("a party of two alone: its checker agreeing makes one answer, and a lie the sample finds strikes both devices", () => {
    (SQUADS_LOBBY.botWork as { loneSample: number }).loneSample = 1;
    const L = squadsLobby({ seed: 3, serverEngine: true, fillInMs: 5_000 });
    L.core.reserve([{ size: 2, pass: "PASS" }], 60_000);
    const party = [L.join("M0", { party: "PASS", userId: "u0", device: "computer" }), L.join("M1", { party: "PASS", userId: "u1", device: "computer" })];
    for (const id of party) L.core.message(id, { t: "speed", nps: 1_000_000 });
    L.advance(5_000 + VOTES_MS + SQUADS_LOBBY.bracketIntroSeconds * 1000);
    for (const id of party) L.players.add(id);
    const answered = new Set<string>();
    for (let i = 0; i < 120 && !L.server.some((r) => r.id.endsWith("~lone") && r.moves.length > (L.core.record.loneChecks?.[r.id]?.top.length ?? Infinity) && L.core.record.loneChecks?.[r.id]?.devices.length === 2); i++) {
      for (const lm of L.core.allMatches())
        for (const job of Object.values(lm.half?.work ?? {}))
          if (job.devices.length && !job.how && !answered.has(job.id)) {
            answered.add(job.id);
            for (const d of job.devices) L.core.message(d, { t: "botTop", id: job.id, top: fallbackTop(job.fen, SQUADS.bots.candidates) });
          }
      L.advance(1_000);
    }
    const req = L.server.find((r) => r.id.endsWith("~lone") && r.moves.length > (L.core.record.loneChecks?.[r.id]?.top.length ?? Infinity) && L.core.record.loneChecks?.[r.id]?.devices.length === 2)!;
    expect(req).toBeDefined();
    expect([...L.core.record.loneChecks![req.id]!.devices].sort()).toEqual([...party].sort());
    L.core.serverAnswered(req.id, answer(L as never, req.id, 0.7));
    for (const id of party) expect(L.core.record.devices[id]!.strikes).toBe(1);
    for (const id of party) expect(L.core.record.loneWhy?.[id]).toHaveLength(1);
  }, 60_000);

  it("topLossGap: losses from each list's own best; a better move the answer left out shows on its best", () => {
    const mine: MoveScore[] = [{ move: "a", expected: 0.6 }, { move: "b", expected: 0.5 }];
    expect(topLossGap(mine, [{ move: "a", expected: 0.55 }, { move: "b", expected: 0.45 }])).toBeCloseTo(0);
    // The server's best is a move the answer left out: its "a" loses 70 points there, 0 in the answer.
    expect(topLossGap(mine, [{ move: "c", expected: 0.9 }, { move: "a", expected: 0.2 }, { move: "b", expected: 0.19 }])).toBeCloseTo(70);
  });

  it("the reward writer holds a squad's reward while its sample is out (up to fairHoldMs), and a failed sample's reason opens a watch case", async () => {
    const { sql, db } = memoryDb();
    await ensureSchema(sql);
    const ann = await signInWithIdentity(sql, (await createGuest(sql, Date.now(), "Ann")).user, "email", "ann@example.com", {}, Date.now());
    const now = Date.now();
    const reward: SquadsReward = { playerId: "p1", userId: ann.id, squadId: 2, placement: 1, coins: 0, crates: 1, recorded: true, queuedAt: now };
    const rec = { code: "SQUAD", createdAt: now - 60_000, rewardQueue: [reward], loneChecks: { "x~lone": { fen: "", top: [], devices: ["p1"], squads: [2] } }, loneWhy: { p1: ["x~lone: one party's answer alone, 80 points off the engine server's"] } };
    expect((await writeRewardQueue(sql, rec, false, false)).written).toBe(0);
    // Its sample answered: written, and the watch case is there.
    rec.loneChecks = {} as typeof rec.loneChecks;
    expect((await writeRewardQueue(sql, rec, false, false)).written).toBe(1);
    const log = db.prepare("SELECT by, reason FROM fairplay_log WHERE user_id = ?").all(ann.id) as { by: string; reason: string }[];
    expect(log.some((l) => l.by === "judges" && l.reason.includes("points off the engine server's"))).toBe(true);
    // (The hold has an end: a sample still out fairHoldMs after the reward was queued doesn't hold it.)
    const late: SquadsReward = { ...reward, queuedAt: now - SQUADS_LOBBY.fairHoldMs - 1 };
    const rec2 = { code: "SQUA2", createdAt: now - 60_000, rewardQueue: [late], loneChecks: { "y~lone": { fen: "", top: [], devices: ["p1"], squads: [2] } } };
    expect((await writeRewardQueue(sql, rec2, false, false)).written).toBe(1);
  });
});
