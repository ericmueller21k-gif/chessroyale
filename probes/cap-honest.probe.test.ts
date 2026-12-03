import { describe, expect, it } from "vitest";
import { RANKED_1V1 } from "@chessroyale/core";
import { createGuest, ensureSchema } from "../src/accounts.ts";
import { rankedRecordOf, recordDuel, type FinishedDuel } from "../src/ranked.ts";
import { memoryDb } from "./memory-db.ts";

/**
 * Delta review of PR 1195 (S5's cap, newAccounts.pointsPerDay): newToday sums only an established player's GAINS from new accounts
 * (MAX(0, points)), and the cap applies to wins only, while losses to new accounts still cost (half). An honest player who meets new
 * accounts often (launch weeks; the queue crosses new and established after crossAfterMs) loses rank while winning most games.
 * Here: Ann (established, Paragon V 1225, hidden 1700) plays one fresh account every 30 minutes for a day and wins 3 of every 5.
 * Run: cp probes/cap-honest.probe.test.ts packages/server/test/ && npx vitest run packages/server/test/cap-honest.probe.test.ts
 */
const T0 = 1_800_000_000_000;
const MIN = 60_000;

describe("delta probe: the new accounts' cap counts wins, not losses", () => {
  it("30 games against fresh accounts in a day, 18 won and 12 lost: Ann ends the day BELOW where she started", async () => {
    const { sql } = memoryDb();
    await ensureSchema(sql);
    const ann = (await createGuest(sql, T0, "Ann")).user.id;
    await sql.run("INSERT INTO ranked_1v1 (user_id, rating, rd, games, wins, losses, draws, ladder, last_at) VALUES (?, 1700, 60, 100, 50, 50, 0, 1225, ?)", ann, T0);
    const pattern: FinishedDuel["result"][] = ["1-0", "1-0", "0-1", "1-0", "0-1"];
    let won = 0;
    let lost = 0;
    let afterCap = { won: 0, lost: 0 };
    let gained = 0;
    for (let i = 0; i < 30; i++) {
      const opp = (await createGuest(sql, T0, `New${i}`)).user.id;
      const result = pattern[i % pattern.length]!;
      const endedAt = T0 + i * 30 * MIN;
      const moves = Array.from({ length: 30 }, () => "e2e4");
      const g: FinishedDuel = { id: `C${i}`, players: { w: ann, b: opp }, control: "blitz", result, reason: "resign", moves, times: moves.map(() => 2000), startedAt: endedAt - 5 * MIN, endedAt };
      const p = (await recordDuel(sql, g))!.w.change!.points!;
      if (p > 0) won += p;
      else lost += p;
      if (gained >= RANKED_1V1.newAccounts.pointsPerDay) afterCap = result === "1-0" ? { ...afterCap, won: afterCap.won + p } : { ...afterCap, lost: afterCap.lost + p };
      if (p > 0) gained += p;
    }
    const end = (await rankedRecordOf(sql, ann)).record.ladder!;
    console.log(`won ${won} RP over 18 wins, lost ${lost} RP over 12 losses; after the cap: wins ${afterCap.won}, losses ${afterCap.lost}; ladder 1225 -> ${end}`);
    expect(won).toBe(RANKED_1V1.newAccounts.pointsPerDay);
    expect(afterCap.won).toBe(0);
    expect(afterCap.lost).toBeLessThan(0);
    // Shown: a 60% day against new accounts costs rank.
    expect(end).toBeLessThan(1225);
  });
});
