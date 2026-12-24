import { beforeEach, describe, expect, it, vi } from "vitest";
import { SQUADS_LOBBY } from "@chessroyale/core";
import { createGuest, ensureSchema, signInWithIdentity, type Sql } from "../src/accounts.ts";
import { memoryDb } from "./memory-db.ts";
import { squadsLobby } from "./squads-fixture.ts";

// (The engine server is a Container, which needs the Workers runtime: not here.)
vi.mock("../src/engine.ts", () => ({ SERVER_RECHECK_NODES: 2_000_000, serverRecheck: async () => null, serverScoreAt: async () => null, warmEngine: async () => false }));
import { writeReward } from "../src/squads-do.ts";

/**
 * Squads counts each person's own moves (Dec 24): the ones a bot played in their seat are never theirs, in their XP, coins, quests and day
 * streak, nor toward the placement's crate, which goes to a seat its person played at least as much as the bot did.
 * docs/decisions/2026-12-24-squads-own-moves.md.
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
   * A matchmade lobby of Ann and bots, to her squad's placement. She plays nothing until a bot has her seat and `back` says so (`final`:
   * in the final's halves), takes it back, plays `moves` of her own, and keeps the seat from then on.
   */
  async function placed(seed: number, back: (final: boolean) => boolean, moves: number) {
    const L = squadsLobby({ seed, fillInMs: 5_000 });
    const id = L.join("Ann", { userId: ann });
    const seat = () => L.core.record.squads.flatMap((sq) => sq.players).find((p) => p.id === id);
    const n = { own: 0, bot: 0 };
    let halves = 0;
    let returned = false;
    L.runUntil(() => {
      const told = L.all(id, "half").filter((h) => h.match.sides.some((x) => x.seats.includes(id)));
      for (const h of told.slice(halves)) {
        if (h.acted.includes(id)) n[L.players.has(id) ? "own" : "bot"]++;
        // (Taken back, the seat is theirs from the next half: the bot still plays the one it was in.)
        if (returned && n.own < moves) L.players.add(id);
        else L.players.delete(id);
      }
      halves = told.length;
      const final = L.core.allMatches().some((m) => m.m.round === 2 && m.state === "half" && m.m.sides.some((x) => x.seats.includes(id)));
      if (seat()?.replacedByBot && (returned || back(final))) {
        L.core.message(id, { t: "reclaim" });
        returned = true;
      }
      return L.core.record.rewardQueue.length > 0;
    }, 5 * 3_600_000);
    const reward = L.core.record.rewardQueue[0]!;
    await writeReward(sql, "SQUAD", 999_000, reward, L.now, true);
    const row = await sql.first<{ moves: number; xp_none: string | null; coins: string }>("SELECT moves, xp_none, coins FROM results ORDER BY id DESC LIMIT 1");
    return { n, reward, row: row!, told: L.last(id, "placed")! };
  }

  it("a bot's moves in their seat aren't theirs: back in the final for one move, that move is all they're paid for, and no crate", async () => {
    const P = await placed(4, (final) => final, 1);
    expect(P.n.own).toBe(1);
    expect(P.n.bot).toBeGreaterThan(20);
    // (Still in their seat at a place that pays a crate.)
    expect(P.reward.abandoned).toBeUndefined();
    expect(SQUADS_LOBBY.rewards[P.reward.placement].crates).toBeGreaterThan(0);
    expect(P.reward).toMatchObject({ moves: 1, crates: 0, why: "bot" });
    expect(P.told).toMatchObject({ crates: 0, why: "bot" });
    expect(P.row).toMatchObject({ moves: 1, xp_none: "short" });
    expect(JSON.parse(P.row.coins)).toMatchObject({ play: 0, bonus: 0 });
  }, 120_000);

  it("away for three turns and back for the rest: their moves, and the crate", async () => {
    const P = await placed(4, () => true, Infinity);
    expect(SQUADS_LOBBY.rewards[P.reward.placement].crates).toBeGreaterThan(0);
    expect(P.reward).toMatchObject({ moves: P.n.own, crates: SQUADS_LOBBY.rewards[P.reward.placement].crates });
    expect(P.reward.why).toBeUndefined();
    expect(P.row).toMatchObject({ moves: P.n.own, xp_none: null });
  }, 120_000);

  it("the crate's rule: a short match played whole keeps it, a tie goes to the person, a bot's one move more takes it", () => {
    const L = squadsLobby({ fillInMs: 5_000 });
    const id = L.join("Ann", { userId: ann });
    L.runUntil(() => L.core.record.phase === "bracket", 600_000);
    const crate = (own: number, bot: number) => {
      L.core.record.played = { [id]: { moves: own, at: L.now } };
      L.core.record.botPlayed = { [id]: bot };
      const { crates, why } = (L.core as unknown as { rewardFor(id: string, placement: 1): { crates: number; why?: string } }).rewardFor(id, 1);
      return { crates, why };
    };
    const pays = SQUADS_LOBBY.rewards[1].crates;
    expect(crate(4, 0)).toEqual({ crates: pays, why: undefined });
    expect(crate(4, 4)).toEqual({ crates: pays, why: undefined });
    expect(crate(4, 5)).toEqual({ crates: 0, why: "bot" });
  });
});
