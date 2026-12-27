import { readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { CAPSULE_TEXT, CHAMPION_LINES, CHROMAS, TRADE_LINES, WELCOME_GIFT, WELCOME_OPEN_XP, championPool, championPrice, championTradeable } from "@chessroyale/core";
import { createGuest, createSession, ensureSchema, getUser, grantReward, profile, shopState, signInWithIdentity, type Sql } from "../src/accounts.ts";
import { accountDownload, deleteAccount } from "../src/account-data.ts";
import { handleAccountApi } from "../src/api.ts";
import { capsuleShown, capsuleState, grantCapsule, openCapsule } from "../src/champion-capsule.ts";
import { buyChampion, wearChampion } from "../src/champions.ts";
import { ledgerAccount, ledgerMismatches } from "../src/ledger.ts";
import { openTrade, setOffer, type TradeCtx } from "../src/trades.ts";
import { welcomeState } from "../src/welcome.ts";
import { setTestXp } from "../src/xp.ts";
import { memoryDb } from "./memory-db.ts";

/**
 * The Welcome Champion Capsule (Eric, Dec 21; champion-capsule.ts): one per signed-in account ever, from level 5, opened once by the server
 * to a champion that never trades. `ROLL`: these tests' own champions, whatever is in its list (WELCOME_GIFT.championCapsule) or on sale.
 */
const T0 = Date.UTC(2026, 11, 21, 12, 0);
const ROLL = ["ninja", "storm-wizard"];
const first = { rng: () => 0, roll: ROLL };
type Db = ReturnType<typeof memoryDb>["db"];

async function account(guest = false) {
  const { sql, db, d1 } = memoryDb();
  await ensureSchema(sql);
  const g = await createGuest(sql, T0, "Player");
  const user = guest ? g.user : await signInWithIdentity(sql, g.user, "email", "tester@example.com", {}, T0);
  return { sql, db, d1, id: user.id, user };
}
const atLevel = (sql: Sql, id: string) => setTestXp(sql, id, WELCOME_OPEN_XP, T0);
/** `run` with the capsule's own list set (empty: off), then as it was. */
async function withList(list: readonly string[], run: () => Promise<void>) {
  const gift = WELCOME_GIFT as { championCapsule: readonly string[] };
  const was = gift.championCapsule;
  gift.championCapsule = list;
  try {
    await run();
  } finally {
    gift.championCapsule = was;
  }
}
const count = (db: Db, table: string) => (db.prepare(`SELECT COUNT(*) AS n FROM ${table}`).get() as { n: number }).n;
const capsuleOps = (db: Db) =>
  (db.prepare("SELECT asset_kind, asset_id, delta FROM ledger WHERE reason LIKE 'champion capsule%' ORDER BY created_at, reason, leg").all() as { asset_kind: string; asset_id: string; delta: number }[]).map((l) => [l.asset_kind, l.asset_id, l.delta]);

describe("getting one", () => {
  it("once per account, under two tabs at once and on every visit after, opened or not", async () => {
    const { sql, db, id } = await account();
    expect((await Promise.all([1, 2, 3].map(() => grantCapsule(sql, id, T0, ROLL)))).filter(Boolean)).toHaveLength(1);
    expect(await grantCapsule(sql, id, T0 + 1, ROLL)).toBe(false);
    expect(await capsuleState(sql, id, ROLL)).toEqual({});
    await atLevel(sql, id);
    await openCapsule(sql, id, T0 + 2, first);
    await capsuleShown(sql, id, T0 + 3);
    expect(await grantCapsule(sql, id, T0 + 4, ROLL)).toBe(false);
    expect(count(db, "champion_capsules")).toBe(1);
    expect(await ledgerMismatches(sql, id)).toEqual([]);
  });

  it("an account from before gets one on its next visit, its Welcome Crate long opened; its notice doesn't come back", async () => {
    const { sql, db, id } = await account();
    db.prepare("INSERT INTO welcome_crates (user_id, milestone, granted_at, games, seen_at, opened_at) VALUES (?, 5, 1, 0, 2, 3)").run(id);
    expect(await grantCapsule(sql, id, T0, ROLL)).toBe(true);
    expect(await welcomeState(sql, id)).toMatchObject({ notice: false });
  });

  it("a guest never does, and gets it once signed in; a resident never does", async () => {
    const guest = await account(true);
    expect(await grantCapsule(guest.sql, guest.id, T0, ROLL)).toBe(false);
    const { id } = await signInWithIdentity(guest.sql, guest.user, "email", "later@example.com", {}, T0);
    expect(await grantCapsule(guest.sql, id, T0, ROLL)).toBe(true);
    const resident = await account();
    await resident.sql.run("UPDATE users SET resident = 1 WHERE id = ?", resident.id);
    expect(await grantCapsule(resident.sql, resident.id, T0, ROLL)).toBe(false);
    expect(count(resident.db, "champion_capsules")).toBe(0);
  });

  it("while no champion is in the roll nobody gets one, sees one or opens one", async () => {
    const { sql, db, id } = await account();
    expect(await grantCapsule(sql, id, T0, [])).toBe(false);
    expect(count(db, "champion_capsules")).toBe(0);
    // One given before the roll emptied: hidden and kept.
    await grantCapsule(sql, id, T0, ROLL);
    await atLevel(sql, id);
    expect(await capsuleState(sql, id, [])).toBeUndefined();
    expect(await openCapsule(sql, id, T0, { roll: [] })).toEqual({ ok: false, message: CHAMPION_LINES.soon });
    expect(await capsuleState(sql, id, ROLL)).toEqual({});
  });

  it("a profile load gives it and shows it in the locker's welcome, whatever the shop sells, unless its own list is empty", async () => {
    const load = async (guest = false) => {
      const { sql, db, id } = await account(guest);
      const { welcome } = (await profile(sql, (await getUser(sql, id))!)).locker;
      return { capsule: welcome.capsule, rows: count(db, "champion_capsules") };
    };
    await withList([], async () => expect(await load()).toEqual({ capsule: undefined, rows: 0 }));
    await withList(ROLL, async () => {
      expect(await load()).toEqual({ capsule: {}, rows: 1 });
      expect(await load(true)).toEqual({ capsule: undefined, rows: 0 });
    });
  });

  it("an overloaded database is thrown, for the whole profile to be asked again; any other failure leaves only the capsule out", async () => {
    for (const [message, whole] of [["D1_ERROR: D1 DB is overloaded. Too many resources consumed", false], ["no such table", true]] as const) {
      const { sql, db, id } = await account();
      const user = (await getUser(sql, id))!;
      const refuse = <F extends (q: string, ...p: never[]) => Promise<unknown>>(f: F) => ((q: string, ...p: never[]) => (q.includes("champion_capsules") ? Promise.reject(new Error(message)) : f(q, ...p))) as F;
      const broken: Sql = { run: sql.run.bind(sql), batch: sql.batch.bind(sql), first: refuse(sql.first.bind(sql)), all: refuse(sql.all.bind(sql)) };
      const load = profile(broken, user);
      if (whole) expect((await load).locker.welcome.capsule).toBeUndefined();
      else await expect(load).rejects.toThrow("overloaded");
      expect(count(db, "champion_capsules")).toBe(0);
      expect((await profile(sql, user)).locker.welcome.capsule).toEqual({});
    }
  });

  it("its list emptied: one already given is hidden, can't be opened, and waits", async () => {
    const { sql, id } = await account();
    await grantCapsule(sql, id, T0, ROLL);
    await atLevel(sql, id);
    await withList([], async () => {
      expect(await capsuleState(sql, id)).toBeUndefined();
      expect(await openCapsule(sql, id, T0)).toEqual({ ok: false, message: CHAMPION_LINES.soon });
    });
    await withList(ROLL, async () => expect(await openCapsule(sql, id, T0)).toMatchObject({ ok: true }));
  });
});

describe("opening it", () => {
  it("not below level 5, and it stays; at level 5 the champion goes in, never tradeable, in one op", async () => {
    const { sql, db, id } = await account();
    expect(await openCapsule(sql, id, T0, first)).toEqual({ ok: false, message: CAPSULE_TEXT.none });
    await grantCapsule(sql, id, T0, ROLL);
    await setTestXp(sql, id, WELCOME_OPEN_XP - 1, T0);
    expect(await openCapsule(sql, id, T0 + 1, first)).toEqual({ ok: false, message: CAPSULE_TEXT.tooLow });
    expect(await capsuleState(sql, id, ROLL)).toEqual({});
    await atLevel(sql, id);
    const got = { champion: "ninja", chroma: "red", noTrade: true };
    expect(await openCapsule(sql, id, T0 + 2, first)).toEqual({ ok: true, got, again: false });
    const { owned } = (await shopState(sql, id)).champions!;
    expect(owned).toEqual([got]);
    expect(championTradeable(owned[0]!)).toBe(false);
    expect(capsuleOps(db)).toEqual([["champion_capsule", "", 1], ["champion_capsule", "", -1], ["champion", "ninja:red", 1]]);
    expect(await wearChampion(sql, id, { champion: "ninja", chroma: "red" })).toMatchObject({ ok: true });
    expect(await ledgerMismatches(sql, id)).toEqual([]);
  });

  it("once: two tabs at once and a retry with another roll ready all answer the same champion", async () => {
    const { sql, db, id } = await account();
    await grantCapsule(sql, id, T0, ROLL);
    await atLevel(sql, id);
    const opens = await Promise.all([0, 0.5, 0.9999].map((r) => openCapsule(sql, id, T0 + 1, { rng: () => r, roll: ROLL })));
    const retry = await openCapsule(sql, id, T0 + 2, { rng: () => 0.7, roll: ROLL });
    const got = opens.map((o) => o.ok && o.got);
    expect(new Set([...got, retry.ok && retry.got].map((g) => JSON.stringify(g))).size).toBe(1);
    expect(opens.filter((o) => o.ok && !o.again)).toHaveLength(1);
    expect(retry).toMatchObject({ ok: true, again: true });
    expect(count(db, "champions")).toBe(1);
  });

  it("its card stays until the opening was watched to its end, then goes for good", async () => {
    const { sql, id } = await account();
    await grantCapsule(sql, id, T0, ROLL);
    // (Nothing opened yet: "shown" says nothing.)
    await capsuleShown(sql, id, T0);
    expect(await capsuleState(sql, id, ROLL)).toEqual({});
    await atLevel(sql, id);
    await openCapsule(sql, id, T0 + 1, first);
    expect(await capsuleState(sql, id, ROLL)).toEqual({ got: { champion: "ninja", chroma: "red", noTrade: true } });
    await capsuleShown(sql, id, T0 + 2);
    expect(await capsuleState(sql, id, ROLL)).toBeUndefined();
    expect(await openCapsule(sql, id, T0 + 3, first)).toMatchObject({ ok: true, again: true });
  });

  it("opened to a color this server doesn't know (a newer one's, rolled back): no card, and a second open says where the champion is", async () => {
    const { sql, db, id } = await account();
    await grantCapsule(sql, id, T0, ROLL);
    await atLevel(sql, id);
    await openCapsule(sql, id, T0 + 1, first);
    db.prepare("UPDATE champion_capsules SET chroma = 'from-tomorrow'").run();
    expect(await capsuleState(sql, id, ROLL)).toBeUndefined();
    expect(await openCapsule(sql, id, T0 + 2, first)).toEqual({ ok: false, message: CAPSULE_TEXT.reload });
    expect(count(db, "champions")).toBe(1);
  });

  it("never trades: a friend trade refuses the champion on either side, and nothing in the server moves a champion to another account", async () => {
    const { sql, db, id } = await account();
    const g = await createGuest(sql, T0, "Bo");
    const bo = await signInWithIdentity(sql, g.user, "email", "bo@example.com", {}, T0);
    await sql.run("INSERT INTO friends (user_id, friend_id, since) VALUES (?, ?, ?), (?, ?, ?)", id, bo.id, T0, bo.id, id, T0);
    await grantCapsule(sql, id, T0, ROLL);
    await atLevel(sql, id);
    await openCapsule(sql, id, T0 + 1, first);
    const now = T0 + 30 * 86_400_000;
    const ctx: TradeCtx = { now, sessionAt: T0, isAdmin: () => true };
    const t = await openTrade(sql, id, bo.id, ctx);
    if (!t.ok) throw new Error(t.message);
    for (const him of ["ninja:red", "ninja"]) {
      expect(await setOffer(sql, id, t.trade.id, { version: t.trade.version, give: [him], get: [] }, ctx)).toMatchObject({ ok: false, message: TRADE_LINES.notYours });
      expect(await setOffer(sql, bo.id, t.trade.id, { version: t.trade.version, give: [], get: [him] }, ctx)).toMatchObject({ ok: false });
    }
    expect(db.prepare("SELECT user_id, no_trade FROM champions").all()).toEqual([{ user_id: id, no_trade: 1 }]);
    // (Bought ones don't trade either, for now. A path that comes to move one writes its row's owner: this fails, and it asks championTradeable.)
    expect([{ champion: "ninja", chroma: "red" } as const, { champion: "ninja", chroma: "red", noTrade: true } as const].map(championTradeable)).toEqual([false, false]);
    const src = join(dirname(fileURLToPath(import.meta.url)), "../src");
    for (const f of readdirSync(src).filter((x) => x.endsWith(".ts"))) expect(readFileSync(join(src, f), "utf8"), f).not.toMatch(/UPDATE\s+(?:OR\s+\w+\s+)?champions\b/);
  });

  it("pays and costs nothing: your coins, XP, crates and keys are the same after it, and every champion on its list can come out", async () => {
    const { sql, db, id } = await account();
    await grantReward(sql, id, 7, 0, undefined, T0);
    await grantCapsule(sql, id, T0);
    await atLevel(sql, id);
    const before = db.prepare("SELECT * FROM wallets WHERE user_id = ?").get(id);
    const r = await openCapsule(sql, id, T0 + 1);
    expect(r).toMatchObject({ ok: true });
    expect(WELCOME_GIFT.championCapsule).toContain(r.ok && r.got.champion);
    expect(db.prepare("SELECT * FROM wallets WHERE user_id = ?").get(id)).toEqual(before);
    expect(new Set(championPool([], WELCOME_GIFT.championCapsule).map((p) => p.champion)).size).toBe(WELCOME_GIFT.championCapsule.length);
  });

  it("never one you have: a buy of the same pair at the same moment leaves two different ones; with every one owned, it waits", async () => {
    const { sql, db, id } = await account();
    await grantReward(sql, id, championPrice() * 100, 0, undefined, T0);
    await grantCapsule(sql, id, T0, ROLL);
    await atLevel(sql, id);
    const [bought, opened] = await Promise.all([buyChampion(sql, id, "tap-00000001", T0 + 1, first), openCapsule(sql, id, T0 + 1, first)]);
    expect([bought.ok, opened.ok]).toEqual([true, true]);
    expect(count(db, "champions")).toBe(2);
    expect(db.prepare("SELECT SUM(no_trade) AS n FROM champions").get()).toEqual({ n: 1 });
    expect(await ledgerMismatches(sql, id)).toEqual([]);

    const all = await account();
    await grantCapsule(all.sql, all.id, T0, ROLL);
    await atLevel(all.sql, all.id);
    for (const p of championPool([], ROLL)) all.db.prepare("INSERT INTO champions (user_id, champion, chroma, got_at) VALUES (?, ?, ?, 1)").run(all.id, p.champion, p.chroma);
    expect(await openCapsule(all.sql, all.id, T0, first)).toEqual({ ok: false, message: CHAMPION_LINES.all });
    expect(await openCapsule(all.sql, all.id, T0, { ...first, roll: [...ROLL, "someone-new"] })).toMatchObject({ ok: true, got: { champion: "someone-new", chroma: CHROMAS[0]!.id } });
  });
});

describe("the account's data and the routes", () => {
  it("the download names it; deleting the account takes it, opened or not, and closes its ledger", async () => {
    const { sql, db, id, user } = await account();
    await grantCapsule(sql, id, T0, ROLL);
    expect(await accountDownload(sql, user, T0)).toMatchObject({ championCapsule: { granted_at: new Date(T0).toISOString(), opened_at: null, champion: null } });
    const me = (await ledgerAccount(sql, id))!;
    await deleteAccount(sql, user, T0 + 1);
    expect(count(db, "champion_capsules")).toBe(0);
    expect(db.prepare("SELECT SUM(delta) AS n FROM ledger WHERE account = ? AND asset_kind = 'champion_capsule'").get(me.account)).toEqual({ n: 0 });
  });

  it("opens where crates can't be bought (Belgium), and only a test server takes a roll of its own; resting with the shop", async () => {
    const { sql, d1, id } = await account();
    const session = `hc_session=${await createSession(sql, id, Date.now())}`;
    await grantCapsule(sql, id, T0, ROLL);
    await atLevel(sql, id);
    const post = async (path: string, env: object, body: unknown = {}) => {
      const req = Object.assign(new Request(`https://hunchess.com${path}`, { method: "POST", body: JSON.stringify(body), headers: { cookie: session } }), { cf: { country: "BE" } });
      const res = (await handleAccountApi(req, { DB: d1, ...env } as never))!;
      return { status: res.status, body: (await res.json()) as Record<string, any> };
    };
    expect((await post("/api/shop/capsule", { TEST_SWITCHES: "1", PAUSE_SHOP: "1" }, { roll: ROLL })).status).toBe(503);
    await withList([], async () => expect(await post("/api/shop/capsule", {}, { roll: ROLL })).toMatchObject({ status: 400, body: { message: CHAMPION_LINES.soon } }));
    const r = await post("/api/shop/capsule", { TEST_SWITCHES: "1" }, { roll: ROLL });
    expect(r.status).toBe(200);
    expect(r.body.shop.champions.owned).toEqual([r.body.got]);
    expect(r.body.locker.welcome.capsule).toEqual({ got: r.body.got });
    expect((await post("/api/shop/capsule/shown", {})).body.welcome.capsule).toBeUndefined();
  });
});
