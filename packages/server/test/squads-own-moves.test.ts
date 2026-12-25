import { beforeEach, describe, expect, it, vi } from "vitest";
import { PLAY_COINS, SQUADS, SQUADS_LOBBY } from "@chessroyale/core";
import { createGuest, ensureSchema, signInWithIdentity, type Sql } from "../src/accounts.ts";
import { memoryDb } from "./memory-db.ts";
import { squadsLobby } from "./squads-fixture.ts";

// (The engine server is a Container, which needs the Workers runtime: not here.)
vi.mock("../src/engine.ts", () => ({ SERVER_RECHECK_NODES: 2_000_000, serverRecheck: async () => null, serverScoreAt: async () => null, warmEngine: async () => false }));
import { writeReward } from "../src/squads-do.ts";
import type { SquadsPlacement } from "@chessroyale/chess/squads";
import type { SquadsReward } from "../src/squads-lobby.ts";

/**
 * Squads counts each person's own moves (Dec 24): the ones a bot played in their seat are never theirs, in their XP, coins, quests and day
 * streak. A placement's crate and coins are for someone who played at least half of the turns their seat had (theirs, a bot's and missed
 * ones). docs/decisions/2026-12-24-squads-own-moves.md.
 */
describe("Squads: a person's own moves", () => {
  let sql: Sql;
  let ann: string;
  beforeEach(async () => {
    sql = memoryDb().sql;
    await ensureSchema(sql);
    ann = (await signInWithIdentity(sql, (await createGuest(sql, 1_000_000, "Ann")).user, "email", "ann@example.com", {}, 1_000_000)).id;
  });

  /**
   * A matchmade lobby of Ann and bots, to her squad's placement. `plays`: whether she plays her seat's next turn (the count of its turns so
   * far, whether she's in the final, and her own moves). `back`: whether she takes her seat back from a bot (always, once she has).
   */
  async function placed(seed: number, plays: (turn: number, final: boolean, own: number) => boolean, back: (final: boolean) => boolean = () => true) {
    const L = squadsLobby({ seed, fillInMs: 5_000 });
    const id = L.join("Ann", { userId: ann });
    const seat = () => L.core.record.squads.flatMap((sq) => sq.players).find((p) => p.id === id);
    const n = { own: 0, bot: 0, missed: 0 };
    let halves = 0;
    let returned = false;
    const final = () => L.core.allMatches().some((m) => m.m.round === 2 && m.m.sides.some((x) => x.seats.includes(id)));
    if (plays(0, false, 0)) L.players.add(id);
    L.runUntil(() => {
      const told = L.all(id, "half").filter((h) => h.match.sides.some((x) => x.seats.includes(id)));
      for (const h of told.slice(halves)) {
        if (h.missed.includes(id)) n.missed++;
        else if (h.acted.includes(id)) n[L.players.has(id) ? "own" : "bot"]++;
        // (Taken back, the seat is theirs from the next half: the bot still plays the one it was in.)
        if (!seat()!.replacedByBot && plays(n.own + n.bot + n.missed, final(), n.own)) L.players.add(id);
        else L.players.delete(id);
      }
      halves = told.length;
      if (seat()?.replacedByBot && (returned || back(final()))) {
        L.core.message(id, { t: "reclaim" });
        returned = true;
      }
      return L.core.record.rewardQueue.length > 0;
    }, 5 * 3_600_000);
    const reward = L.core.record.rewardQueue[0]!;
    await writeReward(sql, "SQUAD", 999_000, reward, L.now, true);
    return { n, turns: L.core.record.turns?.[id], reward, row: await lastRow(), told: L.last(id, "placed")!, pays: SQUADS_LOBBY.rewards[reward.placement].crates };
  }
  const lastRow = async () => {
    const r = (await sql.first<{ moves: number; xp_none: string | null; coins: string }>("SELECT moves, xp_none, coins FROM results ORDER BY id DESC LIMIT 1"))!;
    return { moves: r.moves, none: r.xp_none, coins: JSON.parse(r.coins) as { play: number; bonus: number; parts: { label: string; coins: number }[] } };
  };

  it("a bot's moves in their seat aren't theirs: back in the final for one move, that move is all that counts, and no crate", async () => {
    const P = await placed(4, (_turn, final, own) => final && own < 1, (final) => final);
    expect(P.n.own).toBe(1);
    expect(P.n.bot).toBeGreaterThan(20);
    expect(P.turns).toBe(P.n.own + P.n.bot + P.n.missed);
    // (Still in their seat, at a place that pays a crate.)
    expect(P.reward.abandoned).toBeUndefined();
    expect(P.pays).toBeGreaterThan(0);
    expect(P.reward).toMatchObject({ moves: 1, crates: 0, underHalf: true });
    expect(P.told).toMatchObject({ crates: 0, underHalf: true });
    // (Never a new value there: an app from before has no words for one.)
    expect(P.told.why).toBeUndefined();
    expect(P.row).toMatchObject({ moves: 1, none: "short", coins: { play: 0, bonus: 0 } });
  }, 120_000);

  it("away for three turns and back for the rest: their moves, the crate and the placement's coins", async () => {
    const P = await placed(4, (turn) => turn >= 3);
    expect(P.n.missed).toBe(SQUADS.noShowsBeforeBot);
    expect(P.pays).toBeGreaterThan(0);
    expect(P.reward).toMatchObject({ moves: P.n.own, crates: P.pays });
    expect(P.reward.underHalf).toBeUndefined();
    expect(P.told.underHalf).toBeUndefined();
    expect(P.row).toMatchObject({ moves: P.n.own, none: null, coins: { bonus: PLAY_COINS.bonus.squads[P.reward.placement] } });
  }, 120_000);

  it("an ordinary player who misses a turn now and then keeps everything", async () => {
    const P = await placed(4, (turn) => turn % 6 !== 5);
    expect(P.n.missed).toBeGreaterThan(3);
    expect(P.n.bot).toBe(0);
    expect(P.turns).toBe(P.n.own + P.n.missed);
    expect(P.reward.underHalf).toBeUndefined();
    expect(P.reward).toMatchObject({ moves: P.n.own, crates: P.pays });
    expect(P.row).toMatchObject({ none: null, coins: { bonus: PLAY_COINS.bonus.squads[P.reward.placement] } });
  }, 120_000);

  it("missed turns count as turns: one played in three, no bot ever in the seat, is under half", async () => {
    const P = await placed(4, (turn) => turn % 3 === 2);
    expect(P.n.bot).toBe(0);
    expect(P.n.own).toBeGreaterThan(0);
    expect(P.turns).toBe(P.n.own + P.n.missed);
    expect(P.reward).toMatchObject({ moves: P.n.own, crates: 0, underHalf: true });
  }, 120_000);

  it("the rule: exactly half is theirs, one under isn't, a short match played whole is, and nobody's moves are nobody's", () => {
    const L = squadsLobby({ fillInMs: 5_000 });
    const id = L.join("Ann", { userId: ann });
    L.runUntil(() => L.core.record.phase === "bracket", 600_000);
    const crate = (own: number, turns: number, place: SquadsPlacement = 1) => {
      L.core.record.played = own ? { [id]: { moves: own, at: L.now } } : {};
      L.core.record.turns = turns ? { [id]: turns } : {};
      const r = (L.core as unknown as { rewardFor(id: string, placement: SquadsPlacement): { crates: number; underHalf?: true } }).rewardFor(id, place);
      return [r.crates, r.underHalf];
    };
    const pays = SQUADS_LOBBY.rewards[1].crates;
    expect(crate(4, 4)).toEqual([pays, undefined]);
    expect(crate(10, 20)).toEqual([pays, undefined]);
    expect(crate(9, 19)).toEqual([0, true]);
    expect(crate(10, 21)).toEqual([0, true]);
    expect(crate(0, 6)).toEqual([0, true]);
    expect(crate(0, 0)).toEqual([0, true]);
    // (3rd to 8th place pays coins and no crate: told too, and only under half.)
    for (const place of [3, 5] as const) {
      expect(crate(10, 21, place)).toEqual([0, true]);
      expect(crate(10, 20, place)).toEqual([0, undefined]);
    }
  });

  it("the placement's coins follow the crate: under half, a champion with 10 moves or more has their time's coins, no bonus of any kind, and their XP", async () => {
    const reward = (underHalf: boolean): SquadsReward => ({ playerId: "p1", userId: ann, squadId: 0, placement: 1, coins: 0, crates: 0, recorded: true, moves: 12, playMs: 20 * 60_000, ...(underHalf ? { underHalf: true } : {}) });
    const now = 2_000_000_000_000;
    await writeReward(sql, "UNDER", 1, reward(true), now, true);
    const under = await lastRow();
    await writeReward(sql, "WHOLE", 2, reward(false), now + 1_000, true);
    const whole = await lastRow();
    expect(under).toMatchObject({ moves: 12, none: null, coins: { play: whole.coins.play, bonus: 0, parts: [] } });
    expect(under.coins.play).toBeGreaterThan(0);
    expect(whole.coins.bonus).toBe(PLAY_COINS.bonus.squads[1]);
    // (XP's win is theirs either way: XP stays by their own moves.)
    const wins = await sql.all<{ op_id: string }>("SELECT op_id FROM ledger WHERE op_id LIKE 'xpwin:squads:%'");
    expect(wins).toHaveLength(2);
  });
});
