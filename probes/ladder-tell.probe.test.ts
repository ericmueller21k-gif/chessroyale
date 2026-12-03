import { describe, expect, it } from "vitest";
import { LADDER } from "@chessroyale/core";
import { createGuest, ensureSchema } from "../src/accounts.ts";
import { setCase } from "../src/fairplay.ts";
import { ladderTop } from "../src/ladder.ts";
import { forgetTopPlaces, rankedSummary, topPlace } from "../src/ranked-schema.ts";
import { memoryDb } from "./memory-db.ts";

/**
 * Delta review of PR 1195 (M1 again, the ladder): residents are now in LEFT_OUT, so the season ladder (top LADDER.size rows, everyone
 * while fewer are placed, as at launch) never lists one, while its profile, versus screen and result card show its placed rank like
 * anyone's. Any placed account missing from the board is a resident or a left-out player (pool, review, test, closed). A pooled player
 * whose every opponent is missing from the board learns they are pooled. Before the PR residents were on the ladder ("real-looking
 * players by design"). At the top, a resident and a person can both hold place 1.
 * Run: cp probes/ladder-tell.probe.test.ts packages/server/test/ && npx vitest run packages/server/test/ladder-tell.probe.test.ts
 */
const T0 = 1_800_000_000_000;
const row = "INSERT INTO ranked_1v1 (user_id, rating, rd, games, wins, losses, draws, ladder, last_at) VALUES (?, ?, 60, 40, 20, 20, 0, ?, ?)";

describe("delta probe: the ladder board tells a resident from a person", () => {
  it("fewer than LADDER.size placed (launch): every person is on the board, the resident (and the pooled player) are not, yet each shows a placed rank", async () => {
    const { sql } = memoryDb();
    await ensureSchema(sql);
    const [ann, bo, kes, pia] = await Promise.all(["Ann", "Bo", "Kestrel", "Pia"].map(async (n) => (await createGuest(sql, T0, n)).user));
    await sql.run("UPDATE users SET resident = 1 WHERE id = ?", kes!.id);
    await setCase(sql, pia!.id, "pool", "detection", "test", T0);
    for (const [u, ladder] of [[ann!, 1300], [bo!, 1225], [kes!, 1280], [pia!, 1250]] as const) await sql.run(row, u.id, 1500, ladder, T0);
    expect(LADDER.size).toBeGreaterThan(4);
    const board = (await ladderTop(sql)).rows.map((r) => r.name);
    expect(board).toEqual(["Ann", "Bo"]);
    // The resident's profile shows a placed rank between Ann's and Bo's, like a person's: a placed account missing from a board that
    // lists everyone is a resident or a left-out player.
    const kesRank = (await rankedSummary(sql, kes!.id)).rank;
    expect(kesRank.placement).toBeNull();
    expect(kesRank.ladder).toBe(1280);
  });

  it("at the top: a resident at 3100 and a person at 3000 both hold place 1 (the resident shown in a top tier, absent from the board)", async () => {
    const { sql } = memoryDb();
    await ensureSchema(sql);
    const ann = (await createGuest(sql, T0, "Ann")).user;
    const kes = (await createGuest(sql, T0, "Kestrel")).user;
    await sql.run("UPDATE users SET resident = 1 WHERE id = ?", kes.id);
    await sql.run(row, ann.id, 2700, 3000, T0);
    await sql.run(row, kes.id, 2800, 3100, T0);
    forgetTopPlaces();
    expect(await topPlace(sql, 3000, T0)).toBe(1);
    expect(await topPlace(sql, 3100, T0)).toBe(1);
    const [annRank, kesRank] = [(await rankedSummary(sql, ann.id)).rank, (await rankedSummary(sql, kes.id)).rank];
    expect(kesRank.tier).toBe(annRank.tier);
    expect(kesRank.division).toBeNull();
    expect((await ladderTop(sql)).rows.map((r) => r.name)).toEqual(["Ann"]);
  });
});
