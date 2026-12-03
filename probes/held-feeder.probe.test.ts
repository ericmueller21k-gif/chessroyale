import { describe, expect, it } from "vitest";
import { rankView } from "@chessroyale/core";
import { createGuest, ensureSchema, signInWithIdentity, type Sql } from "../src/accounts.ts";
import { caseOf, eligibleForRanked, reportPlayer } from "../src/fairplay.ts";
import { recordDuel, type FinishedDuel } from "../src/ranked.ts";
import { memoryDb } from "./memory-db.ts";

/**
 * Probe 1 (review/fable-ranked): two reports freeze an account's rank, and a frozen account is a rank-point faucet.
 *
 * Two throwaway signed-in accounts reporting "Cheating" put a 1 v 1 player in review (fairplay.ts:762-763: a player with
 * fewer than 10 `results` rows needs 2 reporters, and 1 v 1 writes no `results` rows, so every 1 v 1-only player is "new").
 * No shared match is needed (fairplay.ts:722).
 *
 * recordDuel skips every write for a held side (ranked.ts:153) but still pays the opponent in full (ranked.ts:154-187).
 * The held side's hidden rating never drops, so the opponent's expected score never rises, and the points never dry up
 * the way they do against an account whose losses are recorded. An account in review can still queue (index.ts mayPlay
 * refuses only `banned`; fairplay.ts:71 eligibleForRanked) and is not pooled, so it meets anyone.
 *
 * Run: copy to packages/server/test/ and `npx vitest run packages/server/test/held-feeder.probe.test.ts`.
 * It FAILS today. It should pass once a held player's games stop paying the other side unboundedly.
 */
const T0 = 1_800_000_000_000;
async function signedInUser(sql: Sql, name: string) {
  const g = await createGuest(sql, T0, name);
  const r = await signInWithIdentity(sql, g.user, "email", `${name}@example.com`, {}, T0);
  return (r as { user: typeof g.user }).user ?? g.user;
}

describe("probe: a held account feeds rank points without limit", () => {
  it("50 wins against one account in review should not carry a Paragon player past the top tiers' floor", async () => {
    const { sql } = memoryDb();
    await ensureSchema(sql);
    const friend = (await createGuest(sql, T0, "Friend")).user;
    const held = (await createGuest(sql, T0, "Held")).user;
    // The friend: an established 1500 at Paragon V - 25. The held account: a 2400 that played like an engine and was flagged.
    await sql.run("INSERT INTO ranked_1v1 (user_id, rating, rd, games, wins, losses, draws, ladder, last_at) VALUES (?, 1500, 60, 100, 50, 50, 0, 1225, ?)", friend.id, T0);
    await sql.run("INSERT INTO ranked_1v1 (user_id, rating, rd, games, wins, losses, draws, ladder, last_at) VALUES (?, 2400, 60, 100, 90, 10, 0, 2800, ?)", held.id, T0);
    // Two throwaway accounts report it for cheating. No game with it is needed.
    for (const name of ["alt1", "alt2"]) {
      const alt = await signedInUser(sql, name);
      expect(await reportPlayer(sql, alt, held.id, "Cheating", null, T0 + 1)).toMatchObject({ ok: true });
    }
    expect((await caseOf(sql, held.id))?.status).toBe("review");
    const isHeld = async (uid: string) => !(await eligibleForRanked(sql, uid));

    for (let i = 0; i < 50; i++) {
      const g: FinishedDuel = {
        id: `P${i}`,
        players: { w: friend.id, b: held.id },
        control: "blitz",
        result: "1-0",
        reason: "resign",
        moves: Array.from({ length: 20 }, () => "e2e4"),
        times: Array.from({ length: 20 }, () => 1500),
        startedAt: T0 + i * 600_000,
        endedAt: T0 + i * 600_000 + 300_000,
      };
      await recordDuel(sql, g, isHeld);
    }
    const f = await sql.first<{ ladder: number; rating: number; games: number }>("SELECT ladder, rating, games FROM ranked_1v1 WHERE user_id = ?", friend.id);
    const h = await sql.first<{ ladder: number; rating: number; games: number }>("SELECT ladder, rating, games FROM ranked_1v1 WHERE user_id = ?", held.id);
    console.log(`friend: ${rankView({ games: f!.games, ladder: f!.ladder }).label} (ladder ${f!.ladder}, hidden ${Math.round(f!.rating)}); held account unchanged: ladder ${h!.ladder}, hidden ${h!.rating}, games ${h!.games}`);
    // The held account lost 50 games and nothing about it moved.
    expect(h).toEqual({ ladder: 2800, rating: 2400, games: 100 });
    // What should hold: 50 thrown games don't put the friend at the top tiers' floor (2800). Today: about 2868.
    expect(f!.ladder).toBeLessThan(2800);
  });
});
