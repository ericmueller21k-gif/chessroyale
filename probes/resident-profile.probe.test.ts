import { describe, expect, it } from "vitest";
import { createGuest, ensureSchema } from "../src/accounts.ts";
import { setCase } from "../src/fairplay.ts";
import { recordDuel, type FinishedDuel } from "../src/ranked.ts";
import { rankedSummary } from "../src/ranked-schema.ts";
import { memoryDb } from "./memory-db.ts";

/**
 * Review of PR 1195, probe E (section 2, residents): a resident's game with a person is now unrated, and the profile's recent games leave
 * unrated games out (rankedSummary). A pooled player's game with a resident stays rated (to keep the pool silent). So anyone who opens a
 * resident's public profile (/profile, PublicProfile.tsx: ranked1v1.recent, with names) sees exactly its games against fair play's silent
 * pool: the pool's members, by name. Before the PR the list mixed everyone the resident played.
 */
const T0 = 1_800_000_000_000;

describe("probe E: a resident's public profile lists only the silent pool", () => {
  it("a resident plays Ann (a person) and Pia (pooled): its recent games show Pia alone", async () => {
    const { sql } = memoryDb();
    await ensureSchema(sql);
    const res = (await createGuest(sql, T0, "Kestrel")).user;
    const ann = (await createGuest(sql, T0, "Ann")).user;
    const pia = (await createGuest(sql, T0, "Pia")).user;
    await sql.run("UPDATE users SET resident = 1 WHERE id = ?", res.id);
    for (const u of [res, ann, pia]) await sql.run("INSERT INTO ranked_1v1 (user_id, rating, rd, games, wins, losses, draws, ladder, last_at) VALUES (?, 1500, 60, 40, 20, 20, 0, 1225, ?)", u.id, T0);
    await setCase(sql, pia.id, "pool", "detection", "test", T0);
    const g = (b: string, at: number): FinishedDuel => ({ id: `R${at}`, players: { w: res.id, b }, control: "blitz", result: "1-0", reason: "resign", moves: ["e2e4"], times: [1000], startedAt: at - 60_000, endedAt: at });
    await recordDuel(sql, g(ann.id, T0 + 1000));
    await recordDuel(sql, g(pia.id, T0 + 2000));
    await recordDuel(sql, g(ann.id, T0 + 3000));
    const recent = (await rankedSummary(sql, res.id)).recent.map((r) => r.opponent.name);
    // Shown: the person's games are gone from the list; the pooled player's is all that's left.
    expect(recent).toEqual(["Pia"]);
  });
});
