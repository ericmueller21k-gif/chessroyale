import { describe, expect, it, vi } from "vitest";

// (The engine server is a Container, which needs the Workers runtime: not here.)
vi.mock("../src/engine.ts", () => ({ SERVER_RECHECK_NODES: 2_000_000, serverRecheck: async () => null, serverScoreAt: async () => null, warmEngine: async () => false, countRecluseNoResult: async () => undefined, serverAllMovesAt: async () => null }));
import { WEEKLY_CUP, cupId, startOnOrAfter, type ChampionWorn } from "@chessroyale/core";
import { DUEL_PROTOCOL, type Color, type DuelPlayerView } from "@chessroyale/chess/duel";
import { createGuest, ensureSchema, getUser, signInWithIdentity, type Sql } from "../src/accounts.ts";
import { championsWornBy } from "../src/champions-schema.ts";
import { eventStep } from "../src/event-do.ts";
import { ensureEvents, register } from "../src/events.ts";
import type { Env } from "../src/index.ts";
import { duelEntrant } from "../src/ranked.ts";
import { testBotView } from "../src/test-ladder.ts";
import { memoryDb } from "./memory-db.ts";

/**
 * The champion a 1 v 1's player brings (Dec 28; docs/decisions/2026-12-28-finisher-1v1.md): the server's own read of the account as the
 * game is made, only one it owns, and an optional field (missing: the God King), so an older app or server plays as before.
 */
const T0 = Date.UTC(2026, 11, 28);

async function world(...names: string[]) {
  const { sql, d1 } = memoryDb();
  await ensureSchema(sql, d1);
  const users = [];
  for (const n of names) users.push((await createGuest(sql, T0, n)).user);
  return { sql, users };
}
const own = (sql: Sql, id: string, champion: string, chroma: string) => sql.run("INSERT INTO champions (user_id, champion, chroma, got_at) VALUES (?, ?, ?, ?)", id, champion, chroma, T0);
const wear = (sql: Sql, id: string, champion: string, chroma: string | null, colors = "primary") => sql.run("INSERT OR REPLACE INTO champion_on (user_id, champion, chroma, colors) VALUES (?, ?, ?, ?)", id, champion, chroma, colors);

describe("the queue's entrant", () => {
  it("wears none: no field at all, so nothing an older app or game would see", async () => {
    const { sql, users } = await world("Ann");
    const { player } = await duelEntrant(sql, users[0]!, T0);
    expect("champion" in player).toBe(false);
    expect(DUEL_PROTOCOL).toBe(1);
  });

  for (const admin of [false, true])
    it(`${admin ? "an admin" : "a player"}: the one worn, in his color; only one the account owns in it; his own look with any copy of him`, async () => {
      const { sql, users } = await world("Ann", "Bo");
      const [ann, bo] = users as [(typeof users)[0], (typeof users)[0]];
      const worn = async (u: typeof ann) => (await duelEntrant(sql, u, T0, admin)).player.champion;
      await own(sql, ann.id, "ninja", "opal");
      await wear(sql, ann.id, "ninja", "opal", "secondary");
      expect(await worn(ann)).toEqual({ champion: "ninja", chroma: "opal", colors: "secondary" });
      await wear(sql, ann.id, "ninja", null);
      expect(await worn(ann)).toEqual({ champion: "ninja", chroma: null, colors: "primary" });
      // A color, then a champion, it doesn't own, whatever the row says; and Ann's copy is no one else's.
      await wear(sql, ann.id, "ninja", "pearl");
      expect(await worn(ann)).toBeUndefined();
      await wear(sql, ann.id, "goose", null);
      expect(await worn(ann)).toBeUndefined();
      await wear(sql, bo.id, "ninja", "opal");
      expect(await worn(bo)).toBeUndefined();
    });

  it("comes with the look, in the one read, neither changing the other", async () => {
    const { sql, users } = await world("Ann");
    const id = users[0]!.id;
    await sql.run("INSERT INTO items (id, user_id, def, color, blemish, seed, crate, created_at) VALUES ('h', ?, 'santa-hat', 'red', 20, 5, 'santa', ?)", id, T0);
    await sql.run("INSERT INTO equipped_items (user_id, slot, item_id) VALUES (?, 'head', 'h')", id);
    const look = { head: { def: "santa-hat", color: "red", blemish: 20, seed: 5 } };
    expect((await duelEntrant(sql, users[0]!, T0)).player.look).toEqual(look);
    await own(sql, id, "goose", "sage");
    await wear(sql, id, "goose", "sage");
    expect((await duelEntrant(sql, users[0]!, T0)).player).toMatchObject({ look, champion: { champion: "goose", chroma: "sage" } });
  });

  it("a read that fails: the game is made as before, with neither", async () => {
    const { sql, users } = await world("Ann");
    const broken = { ...sql, all: (q: string, ...p: unknown[]) => (q.includes("champion_on") ? Promise.reject(new Error("D1 is down")) : sql.all(q, ...p)) } as Sql;
    vi.spyOn(console, "log").mockImplementation(() => {});
    const { player } = await duelEntrant(broken, users[0]!, T0);
    expect(player).toMatchObject({ name: "Ann", look: {} });
    expect("champion" in player).toBe(false);
  });

  it("a practice player's is read as anyone's, in as many reads: the one its account owns and wears; the test ladder's bot has it too", async () => {
    const { sql, users } = await world("Ann", "Res");
    const [ann, res] = users as [(typeof users)[0], (typeof users)[0]];
    await sql.run("UPDATE users SET resident = 1 WHERE id = ?", res.id);
    const him = (await getUser(sql, res.id))!;
    let reads = 0;
    const counted = { ...sql, all: (q: string, ...p: unknown[]) => (reads++, sql.all(q, ...p)), first: (q: string, ...p: unknown[]) => (reads++, sql.first(q, ...p)) } as Sql;
    const entrant = async (u: typeof ann) => ((reads = 0), { champion: (await duelEntrant(counted, u, T0)).player.champion, reads });
    expect((await entrant(him)).champion).toBeUndefined();
    expect((await testBotView(sql, 1500)).champion).toBeUndefined();
    for (const id of [ann.id, res.id]) await own(sql, id, "goose", "sage").then(() => wear(sql, id, "goose", null, "secondary"));
    const worn = { champion: "goose", chroma: null, colors: "secondary" };
    expect((await entrant(him)).champion).toEqual(worn);
    expect(await entrant(him)).toEqual(await entrant(ann));
    expect((await testBotView(sql, 1500)).champion).toEqual(worn);
  });
});

describe("the Weekly Cup's games", () => {
  it("championsWornBy: several accounts in one read, only what each owns", async () => {
    const { sql, users } = await world("Ann", "Bo", "Cy");
    const [a, b, c] = users.map((u) => u.id) as [string, string, string];
    await own(sql, a, "ninja", "red");
    await wear(sql, a, "ninja", null, "secondary");
    await wear(sql, b, "ninja", "red");
    expect(await championsWornBy(sql, [a, b, c])).toEqual(new Map<string, ChampionWorn>([[a, { champion: "ninja", chroma: null, colors: "secondary" }]]));
    expect(await championsWornBy(sql, [])).toEqual(new Map());
  });

  it("each player's, from their account, as its round's games are made", async () => {
    const start = startOnOrAfter(Date.UTC(2026, 11, 3));
    const { sql } = await world();
    await ensureEvents(sql, start - 86_400_000);
    let ninja = "";
    for (let i = 0; i < WEEKLY_CUP.minEntrants; i++) {
      const g = await createGuest(sql, start - 30 * 86_400_000, `P${i}`);
      const u = await signInWithIdentity(sql, g.user, "email", `p${i}@example.com`, {}, start - 30 * 86_400_000);
      if (i === 0) ninja = u.id;
      await sql.run("INSERT INTO ranked_1v1 (user_id, rating, rd, games, wins, losses, draws, ladder) VALUES (?, 1500, 60, 12, 0, 0, 0, 500)", u.id);
      expect((await register(sql, (await getUser(sql, u.id))!, cupId(start), "US", start - 5 * 60_000)).ok).toBe(true);
    }
    await own(sql, ninja, "ninja", "red");
    await wear(sql, ninja, "ninja", "red");
    const made: DuelPlayerView[] = [];
    const env = { DUELS: { idFromName: (c: string) => c, get: () => ({ create: async (_c: string, p: Record<Color, DuelPlayerView>) => (made.push(p.w, p.b), true) }) } } as unknown as Env;
    await eventStep(env, sql, cupId(start), start);
    expect(made.length).toBeGreaterThanOrEqual(WEEKLY_CUP.minEntrants - 1);
    for (const p of made) expect(p.champion).toEqual(p.uid === ninja ? { champion: "ninja", chroma: "red", colors: "primary" } : undefined);
  });
});
