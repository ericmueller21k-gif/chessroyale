import { describe, expect, it } from "vitest";
import { RANKED_1V1 } from "@chessroyale/core";
import { createGuest, ensureSchema } from "../src/accounts.ts";
import { decide } from "../src/fairplay.ts";
import { recordDuel } from "../src/ranked.ts";
import { memoryDb } from "./memory-db.ts";

/**
 * Review of PR 1195, probe C: a guard the PR doesn't have. Rank Protection's listOwed must leave out an unranked game (`unrated = 1`):
 * its points are null, which listOwed otherwise reads as a placement game lost (pts IS NULL AND lost AND games < placements) and pays.
 * Mutation-checked: deleting `AND unrated IS NULL` from rank-protection.ts fails no test in the PR (this one fails).
 */
const T0 = 1_800_000_000_000;
const HOUR = 3_600_000;

describe("probe C: a banned player's unranked games give nothing back", () => {
  it("two accounts in placements play gamesPerDay + 1 games in a day; the winner is banned: only the rated losses are owed", async () => {
    const { sql } = memoryDb();
    await ensureSchema(sql);
    const cheat = (await createGuest(sql, T0, "Cheat")).user.id;
    const ann = (await createGuest(sql, T0, "Ann")).user.id;
    const ids: string[] = [];
    for (let i = 0; i <= RANKED_1V1.pair.gamesPerDay; i++) {
      const id = `U${i}`;
      ids.push(id);
      const moves = Array.from({ length: 40 }, () => "e2e4");
      await recordDuel(sql, { id, players: { w: cheat, b: ann }, control: "blitz", result: "1-0", reason: "resign", moves, times: moves.map(() => 2000), startedAt: T0 + i * HOUR - 300_000, endedAt: T0 + i * HOUR });
    }
    const last = await sql.first<{ unrated: number | null }>("SELECT unrated FROM ranked_1v1_games WHERE id = ?", ids.at(-1)!);
    expect(last?.unrated).toBe(1);
    expect((await decide(sql, cheat, "ban", "admin:eric@example.com", "engine use", T0 + 30 * HOUR)).ok).toBe(true);
    const owed = await sql.all<{ match: string }>("SELECT match FROM rank_protection WHERE user_id = ? ORDER BY match", ann);
    expect(owed.map((o) => o.match)).toEqual(ids.slice(0, RANKED_1V1.pair.gamesPerDay));
  });
});
