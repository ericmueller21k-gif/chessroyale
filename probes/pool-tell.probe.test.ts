// Delta 2 review of #1195 (probe, not a test to keep as is): with residents on the ladder (M1's fix), is the silent pool still readable
// from the board? A pooled player meets residents and other pooled players (queue.ts poolMayMeet); pooled players are LEFT_OUT.
import { describe, expect, it } from "vitest";
import { createGuest, ensureSchema } from "../src/accounts.ts";
import { setCase } from "../src/fairplay.ts";
import { forgetLadderTops, ladderFor, ladderTop, ladderYou } from "../src/ladder.ts";
import { forgetTopPlaces, rankedSummary } from "../src/ranked-schema.ts";
import { memoryDb } from "./memory-db.ts";

const T0 = Date.UTC(2026, 11, 3, 12);
const row = "INSERT INTO ranked_1v1 (user_id, rating, rd, games, wins, losses, draws, ladder, last_at) VALUES (?, ?, 60, 40, 20, 20, 0, ?, ?)";

async function world(ladders: [string, number, "person" | "resident" | "pool"][]) {
  const { sql } = memoryDb();
  await ensureSchema(sql);
  const u: Record<string, Awaited<ReturnType<typeof createGuest>>["user"]> = {};
  for (const [name, ladder, kind] of ladders) {
    u[name] = (await createGuest(sql, T0, name)).user;
    await sql.run(row, u[name]!.id, 1500, ladder, T0);
    if (kind === "resident") await sql.run("UPDATE users SET resident = 1 WHERE id = ?", u[name]!.id);
    if (kind === "pool") await setCase(sql, u[name]!.id, "pool", "admin:x@example.com", "engine", T0);
  }
  forgetTopPlaces();
  forgetLadderTops();
  return { sql, u };
}

describe("probe: the pool from the board, residents listed", () => {
  it("at launch (everyone listed): a pooled player's pooled opponent is missing from their board though its profile shows a placed rank; an honest player's opponents are all listed", async () => {
    const { sql, u } = await world([["Ann", 1300, "person"], ["Kestrel", 1280, "resident"], ["Pia", 1250, "pool"], ["Quinn", 1240, "pool"], ["Bo", 1225, "person"]]);
    const top = await ladderTop(sql);
    const pias = ladderFor(top, await ladderYou(sql, u.Pia!, true)).rows.map((r) => r.name);
    const anns = ladderFor(top, await ladderYou(sql, u.Ann!, true)).rows.map((r) => r.name);
    console.log("Pia's board:", pias, "Ann's board:", anns, "Quinn's profile ladder:", (await rankedSummary(sql, u.Quinn!.id)).rank.ladder);
    // Pia's opponents (pool: residents and the pooled): Kestrel listed, Quinn not.
    expect(pias).toContain("Kestrel");
    expect(pias).not.toContain("Quinn");
    expect((await rankedSummary(sql, u.Quinn!.id)).rank.ladder).toBe(1240);
    // Ann's opponents (everyone but the pool): all listed.
    expect(anns).toEqual(expect.arrayContaining(["Kestrel", "Bo"]));
  });

  it("at the top: a pooled player's profile shows a place the board gives someone else", async () => {
    const { sql, u } = await world([["Kestrel", 3100, "resident"], ["Quinn", 3050, "pool"], ["Ann", 3000, "person"]]);
    const q = (await rankedSummary(sql, u.Quinn!.id)).rank;
    const top = await ladderTop(sql);
    console.log("Quinn's profile rank:", JSON.stringify(q), "board:", top.rows.map((r) => [r.name, r.place]));
    expect(top.rows.map((r) => [r.name, r.place])).toEqual([["Kestrel", 1], ["Ann", 2]]);
  });
});
