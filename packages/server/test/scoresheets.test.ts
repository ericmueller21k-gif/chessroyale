import { afterEach, describe, expect, it, vi } from "vitest";
import { FORGE_CRATE_ID, FORGE_LINES, ITEM_SLOTS, TRACKERS, TRADE_LINES, WEEKLY_CUP, WELCOME_CRATE_ID, forgeCrateItems, forgeable, itemDef, shortOfCoins, tierEtchings, tradeDay } from "@chessroyale/core";
import { createGuest, ensureSchema, grantReward, publicProfile, type Sql } from "../src/accounts.ts";
import { accountDownload, deleteAccount } from "../src/account-data.ts";
import { applyOp, cond, deleteItems, ledgerAccount, ledgerMismatches, leg, newId } from "../src/ledger.ts";
import { lockerState, openCrate } from "../src/locker.ts";
import { NO_FORGE_CRATE, buyForge, openForgeCrate, seenForgeCrate, useForge } from "../src/scoresheets.ts";
import { countStatements, etchingsAdded, etchingsOf, foldEtchings, forgesOf, voidEtchings, wornEtchingsOf, wornInGame } from "../src/scoresheets-store.ts";
import { duelEntrant, duelGameKey } from "../src/ranked.ts";
import { confirmTrade, oneTrade, openTrade, setOffer, setReady, type TradeCtx } from "../src/trades.ts";
import { memoryDb } from "./memory-db.ts";

/**
 * Scoresheets' server side (Dec 17; docs/areas/scoresheets.md): the Forge's buy (earned coins first, its tier stored with it, once per
 * request) and use (core placeForge, once per forge, guarded on the copy as read), a crate opening's own etching, trades' holds, a deleted
 * copy or account, and the counts by game with a ban's take-back and the schedule's fold. TRACKERS.enabled is on since Jan 1: everyone's;
 * off (`closed`): admins only.
 */
const trackers = TRACKERS as { enabled: boolean };
const shipped = trackers.enabled;
/** The switch off, for the rest of one test. */
const closed = () => void (trackers.enabled = false);
afterEach(() => void (trackers.enabled = shipped));
const T0 = Date.UTC(2026, 11, 17, 12, 0);
const DAY = 86_400_000;
/** Draws in order, then `rest` for ever: a roll a test chooses. */
const draws = (rest: number, ...xs: number[]) => () => xs.shift() ?? rest;

async function world(names = ["Ann", "Bo"]) {
  const { sql, db } = memoryDb();
  await ensureSchema(sql);
  const ids: string[] = [];
  for (const n of names) {
    const g = await createGuest(sql, T0 - 30 * DAY, n);
    await sql.run("UPDATE users SET email = ? WHERE id = ?", `${n.toLowerCase()}@example.com`, g.user.id);
    ids.push(g.user.id);
  }
  return { sql, db, ids };
}
/** A copy in `user`'s locker through the ledger, as an opening puts it there. Answers its id. */
async function copy(sql: Sql, user: string, def = "candy-cane", crate = "winter-1", at = T0 - 20 * DAY) {
  const me = (await ledgerAccount(sql, user))!;
  const id = newId(9);
  await applyOp(sql, me, { id: `test-item:${id}`, reason: "test", now: at, legs: [leg.item(user, { id, def, color: "red", blemish: 10, seed: 3, fischer: false }, crate, at)] });
  return id;
}
/** A forge of `tier` in `user`'s inventory, through the ledger (as the quest's will give one). Answers its id. */
async function forgeOf(sql: Sql, user: string, tier: "silver" | "gold" | "platinum" | "transcendent", at = T0) {
  const me = (await ledgerAccount(sql, user))!;
  const id = newId(9);
  await applyOp(sql, me, { id: `test-forge:${id}`, reason: "test", now: at, legs: [leg.forgeIn(user, id, tier, "grant", at)] });
  return id;
}
const coins = async (sql: Sql, user: string) => (await sql.first<{ coins: number }>("SELECT coins FROM wallets WHERE user_id = ?", user))?.coins ?? 0;
const on = async (sql: Sql, user: string, item: string) => (await etchingsOf(sql, user))[item] ?? [];

describe("buying a Forge (the walrus's one buy)", () => {
  it("costs TRACKERS.forgePrice coins, earned first; its tier is rolled once and stored, and a retry answers the same buy", async () => {
    const { sql, db, ids } = await world();
    const [ann] = ids as [string];
    await copy(sql, ann);
    await grantReward(sql, ann, TRACKERS.forgePrice + 40, 0, undefined, T0);
    const r = await buyForge(sql, { id: ann }, "tap-forge-0001", T0, true, draws(0.99, 0.95));
    expect(r).toMatchObject({ ok: true, forge: { tier: "platinum" }, coins: 40 });
    if (!r.ok) throw new Error(r.message);
    expect(r.forges).toEqual([r.forge]);
    // A retry (with another roll ready): the same forge, nothing more charged or rolled.
    expect(await buyForge(sql, { id: ann }, "tap-forge-0001", T0 + 1, true, draws(0, 0))).toEqual(r);
    expect(await coins(sql, ann)).toBe(40);
    const legs = db.prepare("SELECT op_id, asset_kind, delta FROM ledger WHERE reason = 'forge' ORDER BY leg").all() as { op_id: string; asset_kind: string; delta: number }[];
    expect(legs.map((l) => [l.asset_kind, l.delta])).toEqual([
      ["forge", 1],
      ["coins", -TRACKERS.forgePrice],
    ]);
    expect(legs[0]!.op_id).toMatch(/^forge:[0-9a-f]+:tap-forge-0001$/);
    expect(await ledgerMismatches(sql, ann)).toEqual([]);
  });
  it("short of coins: a 402 with the line, nothing written", async () => {
    const { sql, ids } = await world();
    const [ann] = ids as [string];
    await copy(sql, ann);
    await grantReward(sql, ann, 100, 0, undefined, T0);
    expect(await buyForge(sql, { id: ann }, "tap-forge-0002", T0, true)).toEqual({ ok: false, status: 402, short: true, message: shortOfCoins(TRACKERS.forgePrice, 100) });
    expect(await forgesOf(sql, ann)).toEqual([]);
  });
  it("only while you hold a copy a forge can go on (a Common item, a Welcome ride or the Cup's chest item don't count); nothing spent", async () => {
    const { sql, ids } = await world();
    const [ann] = ids as [string];
    await grantReward(sql, ann, 2000, 0, undefined, T0);
    await copy(sql, ann, "santa-hat");
    await copy(sql, ann, "balloon-pup-hunchess", WELCOME_CRATE_ID);
    await copy(sql, ann, "balloon-pup", WEEKLY_CUP.chestCrate);
    expect(await buyForge(sql, { id: ann }, "tap-forge-0003", T0, true)).toEqual({ ok: false, status: 409, message: FORGE_LINES.noForgeable });
    expect(await coins(sql, ann)).toBe(2000);
    // (A resident never forges, whatever it holds.)
    await copy(sql, ann, "fire-ice-crown");
    expect(await buyForge(sql, { id: ann, resident: 1 }, "tap-forge-0004", T0, true)).toMatchObject({ ok: false, message: FORGE_LINES.noForgeable });
  });
  it("open to a player who isn't an admin: bought for the same coins, then used on their copy", async () => {
    expect(TRACKERS.enabled).toBe(true);
    const { sql, ids } = await world();
    const ann = ids[0]!;
    const cane = await copy(sql, ann);
    await grantReward(sql, ann, TRACKERS.forgePrice + 40, 0, undefined, T0);
    const r = await buyForge(sql, { id: ann }, "tap-forge-0006", T0, false, draws(0.99, 0.95));
    if (!r.ok) throw new Error(r.message);
    expect([r.forge.tier, r.coins]).toEqual(["platinum", 40]);
    expect(await useForge(sql, { id: ann }, { forge: r.forge.id, item: cane, replace: [] }, T0, false)).toMatchObject({ ok: true, item: cane, etching: { tier: "platinum", slot: 1 }, forges: [] });
    expect(await ledgerMismatches(sql, ann)).toEqual([]);
  });
  it("behind TRACKERS.enabled: off, a player who isn't an admin is refused", async () => {
    closed();
    const { sql, ids } = await world();
    await copy(sql, ids[0]!);
    await grantReward(sql, ids[0]!, 2000, 0, undefined, T0);
    expect(await buyForge(sql, { id: ids[0]! }, "tap-forge-0005", T0, false)).toEqual({ ok: false, status: 403, message: FORGE_LINES.off });
    expect(await useForge(sql, { id: ids[0]! }, { forge: "x", item: "y", replace: [] }, T0, false)).toEqual({ ok: false, status: 403, message: FORGE_LINES.off });
  });
});

describe("using a Forge (Eric's slot rules, Dec 16)", () => {
  it("singles fill slots 1 and 2; a full item needs a pick; the replaced etching and its counts are gone; the crate's is never touched", async () => {
    const { sql, ids } = await world();
    const [ann] = ids as [string];
    const cane = await copy(sql, ann);
    // A crate etching on it (slot 0), as an opening would store one.
    const me = (await ledgerAccount(sql, ann))!;
    await applyOp(sql, me, {
      id: "test-crate-etch",
      reason: "test",
      now: T0,
      legs: [leg.keys(ann, 1)],
      also: (ours) => [{ sql: `INSERT INTO etchings (id, item_id, etching, slot, tier, made_at) SELECT 'crate1', ?, 'wins', 0, 'silver', ? WHERE ${ours.sql}`, params: [cane, T0, ...ours.params] }],
    });
    const [f1, f2, f3] = [await forgeOf(sql, ann, "silver"), await forgeOf(sql, ann, "gold"), await forgeOf(sql, ann, "platinum")];
    const a = await useForge(sql, { id: ann }, { forge: f1, item: cane, replace: [] }, T0, true, () => 0);
    expect(a).toMatchObject({ ok: true, etching: { slot: 1, tier: "silver", etching: tierEtchings("silver").find((e) => e.id !== "wins")!.id } });
    // A retry answers the same etching; the forge is used once.
    expect(await useForge(sql, { id: ann }, { forge: f1, item: cane, replace: [] }, T0 + 1, true, () => 0.99)).toEqual(a);
    const b = await useForge(sql, { id: ann }, { forge: f2, item: cane, replace: [] }, T0, true, () => 0);
    expect(b).toMatchObject({ ok: true, etching: { slot: 2, tier: "gold" } });
    if (!a.ok || !b.ok) throw new Error("not forged");
    // Full: refused without a pick, and with a made-up one.
    expect(await useForge(sql, { id: ann }, { forge: f3, item: cane, replace: [] }, T0, true)).toEqual({ ok: false, status: 409, message: FORGE_LINES.pick });
    expect(await useForge(sql, { id: ann }, { forge: f3, item: cane, replace: ["crate1"] }, T0, true)).toEqual({ ok: false, status: 409, message: FORGE_LINES.changed });
    // Counts on the one being replaced, then the pick: it's gone with its counts.
    await sql.batch(countStatements(ann, "g1", T0, { [a.etching.etching]: { count: 3, moves: 0, checks: 0 } }));
    const c = await useForge(sql, { id: ann }, { forge: f3, item: cane, replace: [a.etching.id] }, T0 + 2, true, () => 0);
    expect(c).toMatchObject({ ok: true, etching: { slot: 1, tier: "platinum", count: 0 } });
    expect((await on(sql, ann, cane)).map((e) => [e.slot, e.etching])).toEqual([
      [0, "wins"],
      [1, c.ok ? c.etching.etching : ""],
      [2, b.etching.etching],
    ]);
    expect(await sql.first("SELECT 1 FROM etching_games WHERE etching_id = ?", a.etching.id)).toBeNull();
    expect((await sql.first<{ forged_at: number }>("SELECT forged_at FROM items WHERE id = ?", cane))!.forged_at).toBe(T0 + 2);
    expect(await ledgerMismatches(sql, ann)).toEqual([]);
  });
  it("a Transcendent replaces both forged singles (4/3 with the crate's); a single over it replaces it; never a duplicate", async () => {
    const { sql, ids } = await world();
    const [ann] = ids as [string];
    const crown = await copy(sql, ann, "fire-ice-crown");
    const s1 = await useForge(sql, { id: ann }, { forge: await forgeOf(sql, ann, "silver"), item: crown, replace: [] }, T0, true, () => 0);
    const s2 = await useForge(sql, { id: ann }, { forge: await forgeOf(sql, ann, "silver"), item: crown, replace: [] }, T0, true, () => 0);
    if (!s1.ok || !s2.ok) throw new Error("not forged");
    // The same tier and the same draw gave two different etchings: never one the copy has.
    expect(s1.etching.etching).not.toBe(s2.etching.etching);
    const t = await forgeOf(sql, ann, "transcendent");
    // It names both: one alone is refused.
    expect(await useForge(sql, { id: ann }, { forge: t, item: crown, replace: [s1.etching.id] }, T0, true)).toMatchObject({ ok: false, message: FORGE_LINES.changed });
    const g = await useForge(sql, { id: ann }, { forge: t, item: crown, replace: [s1.etching.id, s2.etching.id] }, T0, true, () => 0);
    expect(g).toMatchObject({ ok: true, etching: { slot: 1, tier: "transcendent", etching: "queens-guard" } });
    expect((await on(sql, ann, crown)).map((e) => e.etching)).toEqual(["queens-guard"]);
    const s3 = await forgeOf(sql, ann, "gold");
    if (!g.ok) throw new Error("not forged");
    const back = await useForge(sql, { id: ann }, { forge: s3, item: crown, replace: [g.etching.id] }, T0, true, () => 0);
    expect(back).toMatchObject({ ok: true, etching: { slot: 1, tier: "gold" } });
    expect(await on(sql, ann, crown)).toHaveLength(1);
  });
  it("refused on a copy that can't take one (each with its line), not yours, or a forge that isn't yours; nothing used", async () => {
    const { sql, ids } = await world();
    const [ann, bo] = ids as [string, string];
    const f = await forgeOf(sql, ann, "gold");
    const hat = await copy(sql, ann, "santa-hat");
    const ride = await copy(sql, ann, "balloon-pup-hunchess", WELCOME_CRATE_ID);
    const prize = await copy(sql, ann, "balloon-pup", WEEKLY_CUP.chestCrate);
    const theirs = await copy(sql, bo);
    expect(await useForge(sql, { id: ann }, { forge: f, item: hat, replace: [] }, T0, true)).toEqual({ ok: false, status: 409, message: FORGE_LINES.block.tier });
    expect(await useForge(sql, { id: ann }, { forge: f, item: ride, replace: [] }, T0, true)).toEqual({ ok: false, status: 409, message: FORGE_LINES.block.welcome });
    expect(await useForge(sql, { id: ann }, { forge: f, item: prize, replace: [] }, T0, true)).toEqual({ ok: false, status: 409, message: FORGE_LINES.block.cup });
    expect(await useForge(sql, { id: ann }, { forge: f, item: "admin:candy-cane", replace: [] }, T0, true)).toEqual({ ok: false, status: 409, message: FORGE_LINES.block.admin });
    expect(await useForge(sql, { id: ann }, { forge: f, item: theirs, replace: [] }, T0, true)).toEqual({ ok: false, status: 409, message: FORGE_LINES.notYours });
    expect(await useForge(sql, { id: bo }, { forge: f, item: theirs, replace: [] }, T0, true)).toEqual({ ok: false, status: 409, message: FORGE_LINES.noForge });
    expect(await forgesOf(sql, ann)).toHaveLength(1);
  });
  it("two forges on one copy at once: the second finds it changed and stays unused", async () => {
    const { sql, ids } = await world();
    const [ann] = ids as [string];
    const cane = await copy(sql, ann);
    const [f1, f2] = [await forgeOf(sql, ann, "silver"), await forgeOf(sql, ann, "silver")];
    // (The second's read happens before the first's write: a wrapper lands the first between the second's reads and its op.)
    const real = sql.batch.bind(sql);
    let once = false;
    const racing: Sql = {
      ...sql,
      batch: async (stmts) => {
        if (!once && stmts.some((s) => s.params.includes("forge use"))) {
          once = true;
          await useForge(sql, { id: ann }, { forge: f1, item: cane, replace: [] }, T0, true, () => 0);
        }
        return real(stmts);
      },
    };
    expect(await useForge(racing, { id: ann }, { forge: f2, item: cane, replace: [] }, T0, true, () => 0.5)).toEqual({ ok: false, status: 409, message: FORGE_LINES.changed });
    expect((await forgesOf(sql, ann)).map((x) => x.id)).toEqual([f2]);
    expect(await on(sql, ann, cane)).toHaveLength(1);
  });
});

describe("a crate opening's own etching", () => {
  async function opener() {
    const w = await world(["Ann"]);
    const ann = w.ids[0]!;
    const me = (await ledgerAccount(w.sql, ann))!;
    await applyOp(w.sql, me, { id: "stock", reason: "test", now: T0, legs: [leg.seriesCrates(ann, "winter-1", 3), leg.keys(ann, 3)] });
    return { ...w, ann };
  }
  it("a forgeable item, when the opening may roll one: stored in its crate slot with the item, and every answer to the open says so", async () => {
    const { sql, ann } = await opener();
    const r = await openCrate(sql, ann, "winter-1", { fischer: true }, T0, true, "open-req-0001", { etch: true, rng: () => 0 });
    expect(r).toMatchObject({ ok: true, etching: { etching: tierEtchings("silver")[0]!.id, tier: "silver" } });
    if (!r.ok) throw new Error(r.message);
    expect((await on(sql, ann, r.item.id)).map((e) => [e.slot, e.tier])).toEqual([[0, "silver"]]);
    expect(await openCrate(sql, ann, "winter-1", {}, T0 + 1, true, "open-req-0001", { etch: true, rng: () => 0.99 })).toEqual(r);
    // The locker shows it (an admin's alone, while the switch is off).
    expect((await lockerState(sql, ann, false)).scoresheets?.etchings[r.item.id]).toHaveLength(1);
    closed();
    expect((await lockerState(sql, ann, true)).scoresheets?.etchings[r.item.id]).toHaveLength(1);
    expect((await lockerState(sql, ann, false)).scoresheets).toBeUndefined();
  });
  it("none on an item that can't take one, none when the opening may not roll one", async () => {
    const { sql, ann } = await opener();
    const common = await openCrate(sql, ann, "winter-1", {}, T0, true, "open-req-0002", { etch: true, rng: () => 0 });
    expect(common.ok && common.roll.def && common.etching).toBeUndefined();
    const off = await openCrate(sql, ann, "winter-1", { fischer: true }, T0, true, "open-req-0003", { rng: () => 0 });
    expect(off.ok && off.etching).toBeUndefined();
    expect(await sql.first("SELECT COUNT(*) AS n FROM etchings")).toEqual({ n: 0 });
  });
});

describe("trades: etchings go with the copy; a forged copy waits; a no-trade copy never goes", () => {
  const ctx = (now = T0): TradeCtx => ({ now, sessionAt: now - 7 * DAY, isAdmin: () => true });
  it("a forged copy can't be offered for TRACKERS.forgedTradeDays; then its etchings move with it", async () => {
    const { sql, ids } = await world();
    const [ann, bo] = ids as [string, string];
    await sql.run("INSERT INTO friends (user_id, friend_id, since) VALUES (?, ?, ?), (?, ?, ?)", ann, bo, T0, bo, ann, T0);
    const cane = await copy(sql, ann);
    await useForge(sql, { id: ann }, { forge: await forgeOf(sql, ann, "gold"), item: cane, replace: [] }, T0, true, () => 0);
    const t = await openTrade(sql, ann, bo, ctx());
    if (!t.ok) throw new Error(t.message);
    const until = T0 + TRACKERS.forgedTradeDays * DAY;
    expect(await setOffer(sql, ann, t.trade.id, { version: t.trade.version, give: [cane], get: [] }, ctx())).toMatchObject({ ok: false, message: TRADE_LINES.heldLine(tradeDay(until)) });
    const later = until + 1;
    const t2 = await openTrade(sql, ann, bo, ctx(later));
    const v = t2.ok ? t2.trade.version : 0;
    const id = t2.ok ? t2.trade.id : "";
    expect(await setOffer(sql, ann, id, { version: v, give: [cane], get: [] }, ctx(later))).toMatchObject({ ok: true });
    const v2 = (await oneTrade(sql, ann, id, later))!.trade.version;
    await setReady(sql, ann, id, { version: v2, ready: true }, ctx(later));
    await setReady(sql, bo, id, { version: v2, ready: true }, ctx(later));
    await confirmTrade(sql, ann, id, { version: v2 }, ctx(later));
    expect(await confirmTrade(sql, bo, id, { version: v2 }, ctx(later))).toMatchObject({ ok: true, done: true });
    expect(await on(sql, bo, cane)).toHaveLength(1);
    expect(await on(sql, ann, cane)).toHaveLength(0);
  });
  it("a copy marked no_trade is refused; a forge used between the confirmations moves nothing", async () => {
    const { sql, ids } = await world();
    const [ann, bo] = ids as [string, string];
    await sql.run("INSERT INTO friends (user_id, friend_id, since) VALUES (?, ?, ?), (?, ?, ?)", ann, bo, T0, bo, ann, T0);
    const me = (await ledgerAccount(sql, ann))!;
    const kept = newId(9);
    await applyOp(sql, me, { id: "test-no-trade", reason: "test", now: T0 - DAY, legs: [leg.item(ann, { id: kept, def: "candy-cane", color: "red", blemish: 1, seed: 1, fischer: false, noTrade: true }, "forge-crate", T0 - DAY)] });
    const t = await openTrade(sql, ann, bo, ctx());
    if (!t.ok) throw new Error(t.message);
    expect(await setOffer(sql, ann, t.trade.id, { version: t.trade.version, give: [kept], get: [] }, ctx())).toMatchObject({ ok: false, message: TRADE_LINES.neverLine });
    const cane = await copy(sql, ann);
    const o = await setOffer(sql, ann, t.trade.id, { version: t.trade.version, give: [cane], get: [] }, ctx());
    if (!o.ok) throw new Error(o.message);
    const v = o.trade.version;
    await setReady(sql, ann, t.trade.id, { version: v, ready: true }, ctx());
    await setReady(sql, bo, t.trade.id, { version: v, ready: true }, ctx());
    await confirmTrade(sql, ann, t.trade.id, { version: v }, ctx());
    await useForge(sql, { id: ann }, { forge: await forgeOf(sql, ann, "silver"), item: cane, replace: [] }, T0, true, () => 0);
    expect(await confirmTrade(sql, bo, t.trade.id, { version: v }, ctx(T0 + 5))).toMatchObject({ ok: false });
    expect((await sql.first<{ user_id: string }>("SELECT user_id FROM items WHERE id = ?", cane))!.user_id).toBe(ann);
  });
});

describe("counts by game: written once, a ban's take-back, the fold, a deleted copy or account", () => {
  async function worn() {
    const w = await world();
    const [ann, bo] = w.ids as [string, string];
    const cane = await copy(w.sql, ann);
    await w.sql.run("INSERT INTO equipped_items (user_id, slot, item_id) VALUES (?, 'weapon', ?)", ann, cane);
    const f = await useForge(w.sql, { id: ann }, { forge: await forgeOf(w.sql, ann, "transcendent"), item: cane, replace: [] }, T0, true, () => 0.5);
    if (!f.ok) throw new Error(f.message);
    return { ...w, ann, bo, cane, kind: f.etching.etching };
  }
  it("a game's counts land on the worn copy's matching etching, once however often they're written, and only with their guard", async () => {
    const { sql, ann, cane, kind } = await worn();
    const add = { [kind]: { count: 2, moves: 7, checks: 1 }, pawns: { count: 5, moves: 0, checks: 0 } };
    await sql.batch(countStatements(ann, "duel:1", T0, add));
    await sql.batch(countStatements(ann, "duel:1", T0, add));
    await sql.batch(countStatements(ann, "duel:2", T0, add, cond("0")));
    expect((await on(sql, ann, cane)).map((e) => [e.count, e.moves, e.checks])).toEqual([[2, 7, 1]]);
    expect(countStatements(ann, "duel:3", T0, {})).toEqual([]);
  });
  it("the end page's \"+N\" (Dec 30): what one game added, by its code, never an earlier game's, another player's or an old one's", async () => {
    const { sql, ann, bo, cane, kind } = await worn();
    const game = (key: string, at: number, count: number) => sql.batch(countStatements(ann, key, at, { [kind]: { count, moves: 0, checks: 0 } }));
    const { id } = (await on(sql, ann, cane))[0]!;
    await game(duelGameKey("AAAAA-x1"), T0, 100);
    await game("BBBBB:1", T0 + 1, 3);
    await game("BBBBB:2", T0 + 2, 2);
    await game("CCCCC:1", T0 - 5, 9);
    const added = (user: string, code: string) => etchingsAdded(sql, user, code, T0 - 1);
    expect(await added(ann, "AAAAA")).toEqual({ [id]: { plus: { count: 100, moves: 0, checks: 0 }, later: { count: 5, moves: 0, checks: 0 } } });
    expect(await added(ann, "BBBBB"), "a code used again: its last game").toEqual({ [id]: { plus: { count: 2, moves: 0, checks: 0 }, later: { count: 0, moves: 0, checks: 0 } } });
    for (const [user, code] of [[ann, "CCCCC"], [ann, "DDDDD"], [ann, "%"], [bo, "AAAAA"]] as const) expect(await added(user, code), code).toEqual({});
  });
  it("a ban takes back what the banned player's games added, wherever the copy is now; the fold keeps the count shown", async () => {
    const { sql, ann, cane, kind } = await worn();
    await sql.batch(countStatements(ann, "old", T0 - (TRACKERS.voidDays + 1) * DAY, { [kind]: { count: 4, moves: 4, checks: 4 } }));
    await sql.batch(countStatements(ann, "new", T0, { [kind]: { count: 1, moves: 1, checks: 1 } }));
    await foldEtchings(sql, T0);
    expect(await sql.first("SELECT COUNT(*) AS n FROM etching_games")).toEqual({ n: 1 });
    expect((await on(sql, ann, cane))[0]).toMatchObject({ count: 5, moves: 5, checks: 5 });
    await sql.batch(voidEtchings(ann));
    expect((await on(sql, ann, cane))[0]).toMatchObject({ count: 4, moves: 4, checks: 4 });
  });
  it("deleting the copy takes its etchings and their games; deleting the account takes the rest and keeps others' counts naming nobody", async () => {
    const { sql, ann, bo, cane, kind } = await worn();
    // Bo's game counted on Ann's copy? No: on Bo's own copy, which Ann's deleting leaves alone; Ann's game rows on it go to "deleted".
    const boCane = await copy(sql, bo);
    await sql.run("INSERT INTO equipped_items (user_id, slot, item_id) VALUES (?, 'weapon', ?)", bo, boCane);
    await useForge(sql, { id: bo }, { forge: await forgeOf(sql, bo, "transcendent"), item: boCane, replace: [] }, T0, true, () => 0.5);
    await sql.batch(countStatements(bo, "g", T0, { [kind]: { count: 1, moves: 0, checks: 0 } }));
    await sql.run("UPDATE etching_games SET user_id = ? WHERE user_id = ?", ann, bo);
    await sql.batch(countStatements(ann, "g", T0, { [kind]: { count: 1, moves: 0, checks: 0 } }));
    const dl = (await accountDownload(sql, (await sql.first<{ id: string; name: string; icon: string; email: string; google_sub: null, pass_at: null; created_at: number }>("SELECT * FROM users WHERE id = ?", ann))!, T0)) as {
      scoresheets: { etchings: unknown[]; forges: unknown[]; games: unknown[] };
    };
    expect(dl.scoresheets.etchings).toHaveLength(1);
    expect(dl.scoresheets.forges).toHaveLength(1);
    expect(dl.scoresheets.games).toHaveLength(2);
    const me = (await ledgerAccount(sql, ann))!;
    await deleteItems(sql, me, [cane], T0);
    expect(await sql.first("SELECT COUNT(*) AS n FROM etchings WHERE item_id = ?", cane)).toEqual({ n: 0 });
    await deleteAccount(sql, (await sql.first<never>("SELECT * FROM users WHERE id = ?", ann))!, T0);
    expect(await sql.first("SELECT COUNT(*) AS n FROM forges WHERE user_id = ?", ann)).toEqual({ n: 0 });
    expect(await sql.all("SELECT user_id FROM etching_games")).toEqual([{ user_id: "deleted" }]);
    expect((await on(sql, bo, boCane))[0]).toMatchObject({ count: 1 });
    expect(await ledgerMismatches(sql, bo)).toEqual([]);
  });
});

vi.setConfig({ testTimeout: 20_000 });

describe("the screens' reads (part 2, Dec 17): the picker's blocks, a profile's worn etchings, a trade's etchings", () => {
  it("the locker names why each stored copy can't be forged (only those; never an admin copy), and only where scoresheets are open", async () => {
    const { sql, ids } = await world();
    const [ann] = ids as [string];
    const cane = await copy(sql, ann);
    const hat = await copy(sql, ann, "santa-hat");
    const ride = await copy(sql, ann, "moon-ride-hunchess", WELCOME_CRATE_ID);
    const cup = await copy(sql, ann, "candy-cane", WEEKLY_CUP.chestCrate);
    const l = await lockerState(sql, ann, true);
    expect(l.scoresheets?.blocks).toEqual({ [hat]: "tier", [ride]: "welcome", [cup]: "cup" });
    expect(Object.keys(l.scoresheets!.blocks)).not.toContain(cane);
    // (The items answered as ever: no crate or top spin on them.)
    expect(Object.keys(l.items.find((i) => i.id === cane)!).sort()).toEqual(["blemish", "color", "def", "id", "seed"]);
    expect((await lockerState(sql, ann, false)).scoresheets).toEqual(l.scoresheets);
    closed();
    expect((await lockerState(sql, ann, false)).scoresheets).toBeUndefined();
  });
  it("a profile answers the etchings on what they wear, by slot, where scoresheets are open to them; nothing for a slot without any", async () => {
    const { sql, ids } = await world();
    const [ann] = ids as [string];
    const cane = await copy(sql, ann);
    const hat = await copy(sql, ann, "santa-hat");
    await useForge(sql, { id: ann }, { forge: await forgeOf(sql, ann, "gold"), item: cane, replace: [] }, T0, true, () => 0);
    await sql.run("INSERT INTO equipped_items (user_id, slot, item_id) VALUES (?, 'weapon', ?), (?, 'head', ?)", ann, cane, ann, hat);
    const admin = (u: { email: string | null }) => u.email === "ann@example.com";
    const p = await publicProfile(sql, ann, T0, admin);
    expect(Object.keys(p!.etchings ?? {})).toEqual(["weapon"]);
    expect(p!.etchings!.weapon).toEqual(await on(sql, ann, cane));
    expect((await publicProfile(sql, ann, T0))!.etchings).toEqual(p!.etchings);
    closed();
    expect(Object.keys((await publicProfile(sql, ann, T0, admin))!.etchings ?? {})).toEqual(["weapon"]);
    expect((await publicProfile(sql, ann, T0))!.etchings).toBeUndefined();
  });
  it("one trade answers the etchings on its copies and theirs you can ask for, only where scoresheets are open to you", async () => {
    const { sql, ids } = await world();
    const [ann, bo] = ids as [string, string];
    await sql.run("INSERT INTO friends (user_id, friend_id, since) VALUES (?, ?, ?), (?, ?, ?)", ann, bo, T0, bo, ann, T0);
    const theirs = await copy(sql, bo);
    await useForge(sql, { id: bo }, { forge: await forgeOf(sql, bo, "silver", T0 - 40 * DAY), item: theirs, replace: [] }, T0 - 40 * DAY, true, () => 0);
    const t = await openTrade(sql, ann, bo, { now: T0, sessionAt: T0 - 7 * DAY, isAdmin: () => true });
    if (!t.ok) throw new Error(t.message);
    const both = { [theirs]: await on(sql, bo, theirs) };
    for (const admin of [true, false]) expect((await oneTrade(sql, ann, t.trade.id, T0, admin))!.etchings).toEqual(both);
    closed();
    expect((await oneTrade(sql, ann, t.trade.id, T0, true))!.etchings).toEqual(both);
    expect((await oneTrade(sql, ann, t.trade.id, T0, false))!.etchings).toBeUndefined();
  });
});

describe("the Forge Crate (the Item Forger quest's, part 4)", () => {
  const ctx = (now = T0): TradeCtx => ({ now, sessionAt: now - 7 * DAY, isAdmin: () => true });
  /** Ann with the Forge Crate, as the quest's claim gives it (through the ledger). */
  async function holder() {
    const w = await world();
    const ann = w.ids[0]!;
    await applyOp(w.sql, (await ledgerAccount(w.sql, ann))!, { id: "test-forge-crate", reason: "test", now: T0, legs: [leg.forgeCrateIn(ann, T0)] });
    return { ...w, ann, bo: w.ids[1]! };
  }

  it("opens once, no spin: one forgeable Legendary or Mythic item (never a ride), a copy never tradeable; again, the same copy", async () => {
    const { sql, ann } = await holder();
    expect((await lockerState(sql, ann, true)).scoresheets?.crate).toEqual({ status: "ready", notice: true });
    const r = await openForgeCrate(sql, ann, T0 + 1, true, { rng: () => 0.5 });
    if (!r.ok) throw new Error(r.message);
    expect(r.again).toBe(false);
    expect(forgeCrateItems()).toContain(r.item.def);
    const d = itemDef(r.item.def)!;
    expect(["legendary", "mythic"]).toContain(d.tier);
    expect(d.slot).not.toBe("ride");
    const row = await sql.first<{ crate: string; no_trade: number; fischer: number }>("SELECT crate, no_trade, fischer FROM items WHERE id = ?", r.item.id);
    expect(row).toEqual({ crate: FORGE_CRATE_ID, no_trade: 1, fischer: 0 });
    expect(forgeable(r.item.def, { id: r.item.id, crate: row!.crate, fischer: false })).toBe(true);
    expect((await lockerState(sql, ann, true)).scoresheets?.blocks[r.item.id]).toBeUndefined();
    // (Again: the same copy, nothing more.)
    const again = await openForgeCrate(sql, ann, T0 + 2, true, { rng: () => 0.1 });
    expect(again).toEqual({ ...r, again: true });
    expect((await sql.all("SELECT id FROM items WHERE user_id = ?", ann)).length).toBe(1);
    expect((await lockerState(sql, ann, true)).scoresheets?.crate).toEqual({ status: "opened", notice: true, item: r.item.id });
    expect(await ledgerMismatches(sql, ann)).toEqual([]);
  });

  it("two opens at once give one copy; the crate opening's etching roll (when it may roll one) goes in its crate slot", async () => {
    const { sql, ann } = await holder();
    const both = await Promise.all([openForgeCrate(sql, ann, T0, true, { etch: true, rng: () => 0 }), openForgeCrate(sql, ann, T0, true, { etch: true, rng: () => 0 })]);
    expect((await sql.all("SELECT id FROM items WHERE user_id = ?", ann)).length).toBe(1);
    const r = both[0]!;
    if (!r.ok) throw new Error(r.message);
    expect(both[1]).toMatchObject({ ok: true, item: r.item });
    expect(r.etching).toEqual({ etching: tierEtchings("silver")[0]!.id, tier: "silver" });
    expect((await on(sql, ann, r.item.id)).map((e) => [e.slot, e.tier])).toEqual([[0, "silver"]]);
    expect(await ledgerMismatches(sql, ann)).toEqual([]);
  });

  it("refused with none, and where scoresheets aren't open to the account; its pop-up closes for good", async () => {
    const { sql, ann, bo } = await holder();
    for (const admin of [true, false]) expect(await openForgeCrate(sql, bo, T0, admin)).toEqual({ ok: false, status: 400, message: NO_FORGE_CRATE });
    closed();
    expect(await openForgeCrate(sql, ann, T0, false)).toEqual({ ok: false, status: 403, message: FORGE_LINES.off });
    await seenForgeCrate(sql, ann, T0 + 5);
    expect((await lockerState(sql, ann, true)).scoresheets?.crate).toEqual({ status: "ready", notice: false });
    // (Open to everyone: a player who isn't an admin opens theirs.)
    trackers.enabled = true;
    expect(await openForgeCrate(sql, ann, T0 + 6, false)).toMatchObject({ ok: true, again: false });
  });

  it("its copy is never tradeable: a trade refuses it, however long it's held", async () => {
    const { sql, ann, bo } = await holder();
    await sql.run("INSERT INTO friends (user_id, friend_id, since) VALUES (?, ?, ?), (?, ?, ?)", ann, bo, T0, bo, ann, T0);
    const r = await openForgeCrate(sql, ann, T0 - 60 * DAY, true);
    if (!r.ok) throw new Error(r.message);
    const t = await openTrade(sql, ann, bo, ctx());
    if (!t.ok) throw new Error(t.message);
    expect(await setOffer(sql, ann, t.trade.id, { version: t.trade.version, give: [r.item.id], get: [] }, ctx())).toMatchObject({ ok: false, message: TRADE_LINES.neverLine });
    const t2 = await openTrade(sql, bo, ann, ctx());
    if (!t2.ok) throw new Error(t2.message);
    expect(await setOffer(sql, bo, t2.trade.id, { version: t2.trade.version, give: [], get: [r.item.id] }, ctx())).toMatchObject({ ok: false });
  });
});

describe("a 1 v 1's players carry their worn etchings (part 3, Dec 17: the pop and the tap view; the forged ones too, Dec 30)", () => {
  /** Ann wears a cane with its crate's Rooks taken (1,235 folded, +2 from a listed game) and a forged etching, and a hat with none. */
  async function dressed() {
    const { sql, ids } = await world();
    const [ann, bo] = ids as [string, string];
    const cane = await copy(sql, ann);
    const hat = await copy(sql, ann, "santa-hat");
    await sql.run("INSERT INTO etchings (id, item_id, etching, slot, tier, count, moves, checks, made_at) VALUES ('crate-e', ?, 'rooks', 0, 'silver', 1235, 0, 0, ?)", cane, T0 - DAY);
    await useForge(sql, { id: ann }, { forge: await forgeOf(sql, ann, "gold"), item: cane, replace: [] }, T0, true, () => 0);
    await sql.run("INSERT INTO equipped_items (user_id, slot, item_id) VALUES (?, 'weapon', ?), (?, 'head', ?)", ann, cane, ann, hat);
    await sql.batch(countStatements(ann, "duel:x", T0, { rooks: { count: 2, moves: 0, checks: 0 } }));
    return { sql, ann, bo, cane };
  }
  const ROOKS = [{ slot: "weapon", etching: "rooks", tier: "silver", count: 1237, moves: 0, checks: 0 }];
  /** The forged Gold one (the tier's first), in its own field: an app from before Dec 30 reads `etchings` as one an item. */
  const FORGED = [{ slot: "weapon", etching: tierEtchings("gold")[0]!.id, tier: "gold", count: 0, moves: 0, checks: 0 }];
  it("the queue's entrant: the crate's own etching and the forged ones apart, with their counts now, where scoresheets are open to them", async () => {
    const { sql, ann } = await dressed();
    const { etchings, forged } = (await duelEntrant(sql, { id: ann, name: "Ann" }, T0, true)).player;
    expect({ etchings, forged }).toEqual({ etchings: ROOKS, forged: FORGED });
    // (A player who isn't an admin, by their own read: the same.)
    expect((await duelEntrant(sql, { id: ann, name: "Ann" }, T0, false)).player).toMatchObject({ etchings: ROOKS, forged: FORGED });
    // (TRACKERS.enabled off: anyone but an admin has none sent.)
    closed();
    const player = (await duelEntrant(sql, { id: ann, name: "Ann" }, T0, false)).player;
    expect(player).not.toHaveProperty("etchings");
    expect(player).not.toHaveProperty("forged");
  });
  it("the Weekly Cup's read: several players at once, only those with any; a copy worn in a slot that isn't its own is left out", async () => {
    const { sql, ann, bo, cane } = await dressed();
    expect(await wornEtchingsOf(sql, [ann, bo])).toEqual(new Map([[ann, { etchings: ROOKS, forged: FORGED }]]));
    await sql.run("UPDATE equipped_items SET slot = 'ride' WHERE item_id = ?", cane);
    expect(await wornEtchingsOf(sql, [ann, bo])).toEqual(new Map());
    expect(await wornEtchingsOf(sql, [])).toEqual(new Map());
  });
  it("a player with every slot full of etchings adds under 3 KB to a game's message", () => {
    const e = (id: string, slot: number, etching: string) => ({ id, etching, tier: "silver" as const, slot, count: 1_000_000, moves: 0, checks: 0, madeAt: T0 });
    const on = Object.fromEntries(ITEM_SLOTS.map((s) => [s, [e("a", 0, "bishops-by-bishop"), e("b", 1, "knights-by-knight"), e("c", 2, "bishops-by-knight")]]));
    const worn = wornInGame(Object.fromEntries(ITEM_SLOTS.map((s) => [s, s])), on);
    expect([worn.etchings?.length, worn.forged?.length]).toEqual([ITEM_SLOTS.length, 2 * ITEM_SLOTS.length]);
    expect(JSON.stringify(worn).length).toBeLessThan(3_000);
  });
});
