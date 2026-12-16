import { describe, expect, it } from "vitest";
import { HUNCHESS_RIDES, TRADES, TRADE_LINES, WEEKLY_CUP, WELCOME_CRATE_ID, copyTradeableAt, crateBuyingHere, readOffer, traderHold, tradeDay } from "@chessroyale/core";
import { createGuest, ensureSchema, getUser, signInWithIdentity, type Sql } from "../src/accounts.ts";
import { handleAccountApi } from "../src/api.ts";
import { rateLimited } from "../src/limits.ts";
import { CAPACITY } from "@chessroyale/core";
import { applyOp, deleteItems, ledgerAccount, ledgerMismatches, leg, newId } from "../src/ledger.ts";
import { deleteAccount, accountDownload } from "../src/account-data.ts";
import {
  cancelTrade,
  confirmTrade,
  moveStatements,
  myTrades,
  oneTrade,
  openTrade,
  pruneTrades,
  setOffer,
  setReady,
  tradeOpId,
  type TradeCtx,
} from "../src/trades.ts";
import { memoryDb } from "./memory-db.ts";

const T0 = 1_800_000_000_000;
const HOUR = 3_600_000;
const DAY = 24 * HOUR;
/** A request's context: signed in on this device a week before, both admins (TRADES.enabled is off until launch). */
const ctx = (now = T0, o: Partial<TradeCtx> = {}): TradeCtx => ({ now, sessionAt: now - 7 * DAY, isAdmin: () => true, ...o });

async function world(names = ["Ann", "Bo", "Cy"]) {
  const { sql, d1 } = memoryDb();
  await ensureSchema(sql);
  const ids: string[] = [];
  for (const n of names) {
    const g = await createGuest(sql, T0 - 30 * DAY, n);
    await sql.run("UPDATE users SET email = ? WHERE id = ?", `${n.toLowerCase()}@example.com`, g.user.id);
    ids.push(g.user.id);
  }
  return { sql, d1, ids };
}
const befriend = async (sql: Sql, a: string, b: string) => sql.run("INSERT INTO friends (user_id, friend_id, since) VALUES (?, ?, ?), (?, ?, ?)", a, b, T0, b, a, T0);
/** A copy in `user`'s locker through the ledger (as a crate's opening puts it there), made at `at`, from `crate`. Answers its id. */
async function copy(sql: Sql, user: string, def = "santa-hat", at = T0 - 20 * DAY, crate = "winter-1") {
  const me = (await ledgerAccount(sql, user))!;
  const id = newId(9);
  await applyOp(sql, me, { id: `test-item:${id}`, reason: "test", now: at, legs: [leg.item(user, { id, def, color: "red", blemish: 10, seed: 3, fischer: false }, crate, at)] });
  return id;
}
const owner = async (sql: Sql, item: string) => (await sql.first<{ user_id: string }>("SELECT user_id FROM items WHERE id = ?", item))?.user_id ?? null;
const legsOf = async (sql: Sql, op: string) => (await sql.first<{ n: number }>("SELECT COUNT(*) AS n FROM ledger WHERE op_id = ?", op))!.n;
/** Both press Ready on the trade as it stands. */
async function bothReady(sql: Sql, a: string, b: string, id: string, now = T0) {
  const v = (await oneTrade(sql, a, id, now))!.trade.version;
  expect(await setReady(sql, a, id, { version: v, ready: true }, ctx(now))).toMatchObject({ ok: true });
  expect(await setReady(sql, b, id, { version: v, ready: true }, ctx(now))).toMatchObject({ ok: true, trade: { final: true } });
  return v;
}
/** A trade from `a` to `b`: open, the offer, both Ready. Answers its id and version. */
async function readyTrade(sql: Sql, a: string, b: string, give: string[], get: string[], now = T0) {
  const t = await openTrade(sql, a, b, ctx(now));
  if (!t.ok) throw new Error(t.message);
  const o = await setOffer(sql, a, t.trade.id, { version: t.trade.version, give, get }, ctx(now));
  if (!o.ok) throw new Error(o.message);
  return { id: t.trade.id, version: await bothReady(sql, a, b, t.trade.id, now) };
}

describe("a trade (Dec 16)", () => {
  it("both ways: the offer, both Ready, the final list, both confirm; every copy moves in one op, taken off if worn, and the ledger agrees", async () => {
    const { sql, ids } = await world();
    const [ann, bo] = ids as [string, string];
    await befriend(sql, ann, bo);
    const hat = await copy(sql, ann, "santa-hat");
    const cane = await copy(sql, ann, "candy-cane");
    const tube = await copy(sql, bo, "gift-tube");
    await sql.run("INSERT INTO equipped_items (user_id, slot, item_id) VALUES (?, 'head', ?)", ann, hat);
    const { id, version } = await readyTrade(sql, ann, bo, [hat, cane], [tube]);
    const seen = (await oneTrade(sql, bo, id, T0))!.trade;
    expect(seen).toMatchObject({ final: true, started: false, with: { name: "Ann" } });
    expect(seen.get.map((i) => i.id).sort()).toEqual([hat, cane].sort());
    expect(seen.give.map((i) => i.id)).toEqual([tube]);
    // Ann confirms: kept, nothing moves yet.
    expect(await confirmTrade(sql, ann, id, { version }, ctx())).toMatchObject({ ok: true, trade: { confirmed: { me: true, them: false }, status: "open" } });
    expect(await owner(sql, hat)).toBe(ann);
    // Bo confirms: everything moves.
    expect(await confirmTrade(sql, bo, id, { version }, ctx(T0 + 5))).toMatchObject({ ok: true, done: true, trade: { status: "done" } });
    expect([await owner(sql, hat), await owner(sql, cane), await owner(sql, tube)]).toEqual([bo, bo, ann]);
    expect((await sql.first<{ got_at: number }>("SELECT got_at FROM items WHERE id = ?", hat))!.got_at).toBe(T0 + 5);
    expect(await sql.first("SELECT 1 FROM equipped_items WHERE item_id = ?", hat)).toBeNull();
    expect(await legsOf(sql, tradeOpId({ id, version }))).toBe(6);
    expect(await ledgerMismatches(sql, ann)).toEqual([]);
    expect(await ledgerMismatches(sql, bo)).toEqual([]);
  });

  it("a gift: one side empty, the other still accepts it; nothing moves until they do", async () => {
    const { sql, ids } = await world();
    const [ann, bo] = ids as [string, string];
    await befriend(sql, ann, bo);
    const hat = await copy(sql, ann);
    const t = await openTrade(sql, ann, bo, ctx());
    if (!t.ok) throw new Error(t.message);
    // An empty trade can't be Ready.
    expect(await setReady(sql, ann, t.trade.id, { version: 1, ready: true }, ctx())).toMatchObject({ ok: false, message: TRADE_LINES.empty });
    const o = await setOffer(sql, ann, t.trade.id, { version: 1, give: [hat], get: [] }, ctx());
    expect(o).toMatchObject({ ok: true, trade: { version: 2, give: [{ id: hat }], get: [] } });
    const v = await bothReady(sql, ann, bo, t.trade.id);
    expect(await confirmTrade(sql, ann, t.trade.id, { version: v }, ctx())).toMatchObject({ ok: true });
    expect(await owner(sql, hat)).toBe(ann);
    expect(await confirmTrade(sql, bo, t.trade.id, { version: v }, ctx())).toMatchObject({ ok: true, done: true });
    expect(await owner(sql, hat)).toBe(bo);
    expect(await ledgerMismatches(sql, ann)).toEqual([]);
    expect(await ledgerMismatches(sql, bo)).toEqual([]);
  });

  it("a changed offer after Ready clears both Ready and confirmations; a press on the older version is refused", async () => {
    const { sql, ids } = await world();
    const [ann, bo] = ids as [string, string];
    await befriend(sql, ann, bo);
    const hat = await copy(sql, ann);
    const tube = await copy(sql, bo, "gift-tube");
    const { id, version } = await readyTrade(sql, ann, bo, [hat], []);
    expect(await confirmTrade(sql, ann, id, { version }, ctx())).toMatchObject({ ok: true });
    // Bo adds his tube at the last second: a new version, nobody Ready, Ann's confirmation gone.
    const o = await setOffer(sql, bo, id, { version, give: [tube], get: [hat] }, ctx());
    expect(o).toMatchObject({ ok: true, trade: { version: version + 1, ready: { me: false, them: false }, confirmed: { me: false, them: false }, final: false } });
    // Bo's confirm on the old version: refused, nothing moves.
    expect(await confirmTrade(sql, bo, id, { version }, ctx())).toMatchObject({ ok: false, message: TRADE_LINES.changed, status: 409 });
    // A change on an old version: refused.
    expect(await setOffer(sql, ann, id, { version, give: [], get: [] }, ctx())).toMatchObject({ ok: false, message: TRADE_LINES.changed });
    // Confirming before both are Ready: refused.
    expect(await confirmTrade(sql, ann, id, { version: version + 1 }, ctx())).toMatchObject({ ok: false, message: TRADE_LINES.notReady });
    expect([await owner(sql, hat), await owner(sql, tube)]).toEqual([ann, bo]);
    // Back on the final list (Ready taken back) clears both confirmations.
    const v2 = await bothReady(sql, ann, bo, id);
    expect(await confirmTrade(sql, ann, id, { version: v2 }, ctx())).toMatchObject({ ok: true });
    expect(await setReady(sql, ann, id, { version: v2, ready: false }, ctx())).toMatchObject({ ok: true, trade: { confirmed: { me: false, them: false }, final: false } });
  });

  it("a retry with the same op id moves nothing again: the confirmation answers done, and the batch run again is a replay", async () => {
    const { sql, ids } = await world();
    const [ann, bo] = ids as [string, string];
    await befriend(sql, ann, bo);
    const hat = await copy(sql, ann);
    const { id, version } = await readyTrade(sql, ann, bo, [hat], []);
    await confirmTrade(sql, ann, id, { version }, ctx());
    expect(await confirmTrade(sql, bo, id, { version }, ctx())).toMatchObject({ ok: true, done: true });
    // The same confirmation again (a retry after a lost answer), from either side: done, nothing more written.
    expect(await confirmTrade(sql, bo, id, { version }, ctx())).toMatchObject({ ok: true, done: true });
    expect(await confirmTrade(sql, ann, id, { version }, ctx())).toMatchObject({ ok: true, done: true });
    // The move's statements again, a new attempt with the same op id: nothing changes.
    const [la, lb] = [(await ledgerAccount(sql, ann))!, (await ledgerAccount(sql, bo))!];
    await sql.batch(moveStatements({ id, a: ann, b: bo, version }, "b", [la, lb], [{ item: hat, from: ann, to: bo }], T0, newId(9)));
    expect(await legsOf(sql, tradeOpId({ id, version }))).toBe(2);
    expect(await owner(sql, hat)).toBe(bo);
    expect(await ledgerMismatches(sql, ann)).toEqual([]);
    expect(await ledgerMismatches(sql, bo)).toEqual([]);
  });

  it("both confirming at once: each reaches the move, it runs once, both are answered done", async () => {
    const { sql, ids } = await world();
    const [ann, bo] = ids as [string, string];
    await befriend(sql, ann, bo);
    const hat = await copy(sql, ann);
    const tube = await copy(sql, bo, "gift-tube");
    const { id, version } = await readyTrade(sql, ann, bo, [hat], [tube]);
    const [x, y] = await Promise.all([confirmTrade(sql, ann, id, { version }, ctx()), confirmTrade(sql, bo, id, { version }, ctx())]);
    // (In memory the two interleave at each await; whichever sees the other's confirmation moves the copies.)
    expect([x.ok, y.ok]).toEqual([true, true]);
    expect([x, y].some((r) => r.ok && r.done)).toBe(true);
    expect([await owner(sql, hat), await owner(sql, tube)]).toEqual([bo, ann]);
    expect(await legsOf(sql, tradeOpId({ id, version }))).toBe(4);
  });
});

describe("one copy, two trades", () => {
  it("two trades racing on one copy: the first batch moves it, the second moves nothing and its copy is taken out", async () => {
    const { sql, ids } = await world();
    const [ann, bo, cy] = ids as [string, string, string];
    await befriend(sql, ann, bo);
    await befriend(sql, ann, cy);
    const hat = await copy(sql, ann);
    const one = await readyTrade(sql, ann, bo, [hat], []);
    const two = await readyTrade(sql, ann, cy, [hat], []);
    await confirmTrade(sql, bo, one.id, { version: one.version }, ctx());
    await confirmTrade(sql, cy, two.id, { version: two.version }, ctx());
    // Both batches made before either runs (the race), then run in turn: D1 runs one batch at a time.
    const accts = [(await ledgerAccount(sql, ann))!, (await ledgerAccount(sql, bo))!, (await ledgerAccount(sql, cy))!];
    await sql.run("UPDATE trades SET a_ok = version WHERE id IN (?, ?)", one.id, two.id);
    const first = moveStatements({ id: one.id, a: ann, b: bo, version: one.version }, "a", accts, [{ item: hat, from: ann, to: bo }], T0, "n1");
    const second = moveStatements({ id: two.id, a: ann, b: cy, version: two.version }, "a", accts, [{ item: hat, from: ann, to: cy }], T0, "n2");
    await sql.batch(first);
    await sql.batch(second);
    expect(await owner(sql, hat)).toBe(bo);
    expect(await legsOf(sql, tradeOpId(one))).toBe(2);
    expect(await legsOf(sql, tradeOpId(two))).toBe(0);
    // The second trade lost the copy: a new version, nobody Ready, the copy out of it.
    const left = (await oneTrade(sql, cy, two.id, T0))!.trade;
    expect(left).toMatchObject({ status: "open", version: two.version + 1, get: [], ready: { me: false, them: false } });
    for (const u of [ann, bo, cy]) expect(await ledgerMismatches(sql, u)).toEqual([]);
  });

  it("a copy given away or deleted mid-trade: the trade that still lists it can't go through, and the copy is taken out", async () => {
    const { sql, ids } = await world();
    const [ann, bo, cy] = ids as [string, string, string];
    await befriend(sql, ann, bo);
    await befriend(sql, ann, cy);
    const hat = await copy(sql, ann);
    const cane = await copy(sql, ann, "candy-cane");
    const toBo = await readyTrade(sql, ann, bo, [hat, cane], []);
    // Ann gifts the hat to Cy meanwhile: Bo's trade loses it at once (a new version).
    const gift = await readyTrade(sql, ann, cy, [hat], []);
    await confirmTrade(sql, ann, gift.id, { version: gift.version }, ctx());
    expect(await confirmTrade(sql, cy, gift.id, { version: gift.version }, ctx())).toMatchObject({ ok: true, done: true });
    const bo1 = (await oneTrade(sql, bo, toBo.id, T0))!.trade;
    expect(bo1).toMatchObject({ version: toBo.version + 1, final: false });
    expect(bo1.get.map((i) => i.id)).toEqual([cane]);
    // Ann deletes the cane from her locker while it's in the trade: confirming finds it gone and takes it out.
    const v = await bothReady(sql, ann, bo, toBo.id);
    await confirmTrade(sql, ann, toBo.id, { version: v }, ctx());
    await deleteItems(sql, (await ledgerAccount(sql, ann))!, [cane], T0);
    const r = await confirmTrade(sql, bo, toBo.id, { version: v }, ctx());
    expect(r).toMatchObject({ ok: false, message: TRADE_LINES.moved, status: 409, trade: { version: v + 1, get: [] } });
    expect([await owner(sql, hat), await owner(sql, cane)]).toEqual([cy, null]);
    for (const u of [ann, bo, cy]) expect(await ledgerMismatches(sql, u)).toEqual([]);
  });
});

describe("who may trade, and which copies", () => {
  it("not friends, the switch off for a non-admin, no email, a new sign-in, a new way in: each refused with its line", async () => {
    const { sql, ids } = await world();
    const [ann, bo, cy] = ids as [string, string, string];
    await befriend(sql, ann, bo);
    expect(await openTrade(sql, ann, cy, ctx())).toMatchObject({ ok: false, message: TRADE_LINES.notFriends });
    expect(await openTrade(sql, ann, ann, ctx())).toMatchObject({ ok: false });
    // The switch off (TRADES.enabled false): only admins, on both sides.
    expect(TRADES.enabled).toBe(false);
    expect(await openTrade(sql, ann, bo, ctx(T0, { isAdmin: () => false }))).toMatchObject({ ok: false, message: TRADE_LINES.off });
    expect(await openTrade(sql, ann, bo, ctx(T0, { isAdmin: (u) => u.email === "ann@example.com" }))).toMatchObject({ ok: false, message: TRADE_LINES.off });
    // A device signed in less than TRADES.sessionHours ago (an admin skips this wait: Eric's second account for trying it).
    const notAdmins = { isAdmin: () => false };
    const switchOn = async <T>(f: () => Promise<T>) => {
      (TRADES as { enabled: boolean }).enabled = true;
      try {
        return await f();
      } finally {
        (TRADES as { enabled: boolean }).enabled = false;
      }
    };
    expect(await openTrade(sql, ann, bo, ctx(T0, { sessionAt: T0 - HOUR }))).toMatchObject({ ok: true });
    await sql.run("UPDATE trades SET status = 'canceled'");
    const fresh = await switchOn(() => openTrade(sql, ann, bo, ctx(T0, { sessionAt: T0 - HOUR, ...notAdmins })));
    expect(fresh).toMatchObject({ ok: false, message: TRADE_LINES.newSignIn(tradeDay(T0 - HOUR + TRADES.sessionHours * HOUR)) });
    // (Once the switch is on, admins wait as anyone.)
    expect(await switchOn(() => openTrade(sql, ann, bo, ctx(T0, { sessionAt: T0 - HOUR })))).toMatchObject({ ok: false, message: fresh.ok ? "" : fresh.message });
    expect(await switchOn(() => openTrade(sql, ann, bo, ctx(T0, { sessionAt: T0 - TRADES.sessionHours * HOUR, ...notAdmins })))).toMatchObject({ ok: true });
    // A way in added in the last TRADES.wayInDays (an admin skips it too).
    await sql.run("UPDATE users SET way_in_at = ? WHERE id = ?", T0 - DAY, ann);
    expect(await switchOn(() => openTrade(sql, ann, bo, ctx(T0, notAdmins)))).toMatchObject({ ok: false, message: TRADE_LINES.wayIn(tradeDay(T0 - DAY + TRADES.wayInDays * DAY)) });
    expect(await openTrade(sql, ann, bo, ctx())).toMatchObject({ ok: true });
    expect(await switchOn(() => openTrade(sql, ann, bo, ctx(T0 + TRADES.wayInDays * DAY, notAdmins)))).toMatchObject({ ok: true });
    // No email on the account.
    await sql.run("UPDATE users SET email = NULL, google_sub = 'g-ann' WHERE id = ?", ann);
    expect(await openTrade(sql, ann, bo, ctx(T0 + 30 * DAY))).toMatchObject({ ok: false, message: TRADE_LINES.email });
    expect(await switchOn(() => openTrade(sql, ann, bo, ctx(T0 + 30 * DAY, notAdmins)))).toMatchObject({ ok: false, message: TRADE_LINES.email });
    // A closed or banned friend: can't trade.
    await sql.run("UPDATE users SET closed_at = ? WHERE id = ?", T0, bo);
    expect(await openTrade(sql, ann, bo, ctx())).toMatchObject({ ok: false, message: TRADE_LINES.cantTrade("Bo") });
    expect(await openTrade(sql, bo, ann, ctx())).toMatchObject({ ok: false, message: TRADE_LINES.signIn });
  });

  it("adding a Google account to an email account sets the way-in time (trading waits TRADES.wayInDays)", async () => {
    const { sql } = memoryDb();
    await ensureSchema(sql);
    const u = await signInWithIdentity(sql, (await createGuest(sql, T0, "Player")).user, "email", "dee@example.com", {}, T0);
    const before = (await sql.first<{ way_in_at: number | null }>("SELECT way_in_at FROM users WHERE id = ?", u!.id))!.way_in_at;
    await signInWithIdentity(sql, u, "google", "g-dee", { email: "dee@example.com" }, T0 + DAY);
    expect((await sql.first<{ way_in_at: number | null }>("SELECT way_in_at FROM users WHERE id = ?", u!.id))!.way_in_at).toBe(T0 + DAY);
    expect(before === null || before === T0).toBe(true);
    expect(traderHold({ email: "dee@example.com", sessionAt: T0 - 9 * DAY, wayInAt: T0 + DAY }, T0 + 2 * DAY)).toMatchObject({ kind: "wayIn", until: T0 + DAY + TRADES.wayInDays * DAY });
  });

  it("holds on copies: one got after a coin purchase waits TRADES.boughtDays; one a trade brought waits TRADES.receivedDays; the starter and admin copies never", async () => {
    const { sql, ids } = await world();
    const [ann, bo, cy] = ids as [string, string, string];
    await befriend(sql, ann, bo);
    await befriend(sql, bo, cy);
    const paidAt = T0 - 10 * DAY;
    await sql.run(
      "INSERT INTO purchases (session_id, ref, user_id, pack, coins, remaining, cents, status, created_at, paid_at) VALUES ('cs_1', NULL, ?, 'p200', 200, 0, 199, 'paid', ?, ?)",
      ann,
      paidAt,
      paidAt,
    );
    const before = await copy(sql, ann, "santa-hat", paidAt - DAY);
    const after = await copy(sql, ann, "candy-cane", paidAt + HOUR);
    const starter = await copy(sql, ann, "party-hat", T0 - 20 * DAY, WELCOME_CRATE_ID);
    const t = await openTrade(sql, ann, bo, ctx());
    if (!t.ok) throw new Error(t.message);
    const until = paidAt + TRADES.boughtDays * DAY;
    expect(await setOffer(sql, ann, t.trade.id, { version: 1, give: [after], get: [] }, ctx())).toMatchObject({ ok: false, message: TRADE_LINES.heldLine(tradeDay(until)) });
    expect(await setOffer(sql, ann, t.trade.id, { version: 1, give: [starter], get: [] }, ctx())).toMatchObject({ ok: false, message: TRADE_LINES.neverLine });
    expect(await setOffer(sql, ann, t.trade.id, { version: 1, give: ["admin:santa-hat"], get: [] }, ctx())).toMatchObject({ ok: false });
    // The window greys them with their day (null: never).
    expect((await oneTrade(sql, ann, t.trade.id, T0))!.holds).toEqual({ [after]: until, [starter]: null });
    // The copy from before the purchase goes; past its day, the other one too.
    expect(await setOffer(sql, ann, t.trade.id, { version: 1, give: [before], get: [] }, ctx())).toMatchObject({ ok: true });
    const later = until + 1;
    const t2 = (await oneTrade(sql, ann, t.trade.id, T0))!.trade;
    expect(await setOffer(sql, ann, t.trade.id, { version: t2.version, give: [before, after], get: [] }, ctx(later))).toMatchObject({ ok: false, message: TRADE_LINES.gone });
    const again = await openTrade(sql, ann, bo, ctx(later));
    if (!again.ok) throw new Error(again.message);
    expect(await setOffer(sql, ann, again.trade.id, { version: again.trade.version, give: [before, after], get: [] }, ctx(later))).toMatchObject({ ok: true });
    const v = await bothReady(sql, ann, bo, again.trade.id, later);
    await confirmTrade(sql, ann, again.trade.id, { version: v }, ctx(later));
    expect(await confirmTrade(sql, bo, again.trade.id, { version: v }, ctx(later))).toMatchObject({ ok: true, done: true });
    // Bo can't pass the hat on to Cy for TRADES.receivedDays.
    const onward = await openTrade(sql, bo, cy, ctx(later));
    if (!onward.ok) throw new Error(onward.message);
    expect(await setOffer(sql, bo, onward.trade.id, { version: 1, give: [before], get: [] }, ctx(later))).toMatchObject({
      ok: false,
      message: TRADE_LINES.heldLine(tradeDay(later + TRADES.receivedDays * DAY)),
    });
  });

  it("the rules alone (core): a copy's day, the offer's shape, the trader's holds, Belgium", () => {
    const c = { id: "x", def: "santa-hat", crate: "winter-1", createdAt: 100 * DAY, gotAt: null };
    expect(copyTradeableAt(c, [])).toBe(0);
    expect(copyTradeableAt(c, [101 * DAY])).toBe(0);
    expect(copyTradeableAt(c, [50 * DAY, 99 * DAY])).toBe(99 * DAY + TRADES.boughtDays * DAY);
    expect(copyTradeableAt({ ...c, gotAt: 120 * DAY }, [99 * DAY])).toBe(120 * DAY + TRADES.receivedDays * DAY);
    expect(copyTradeableAt({ ...c, crate: WELCOME_CRATE_ID }, [])).toBeNull();
    expect(copyTradeableAt({ ...c, id: "admin:santa-hat" }, [])).toBeNull();
    // (Core's `tradeable`: a HunChess ride and the Weekly Cup chest's item never trade, wherever they came from.)
    expect(copyTradeableAt({ ...c, def: HUNCHESS_RIDES[0]!.id }, [])).toBeNull();
    expect(copyTradeableAt({ ...c, crate: WEEKLY_CUP.chestCrate }, [])).toBeNull();
    expect(readOffer({ give: ["a", "b"], get: [] })).toEqual({ give: ["a", "b"], get: [] });
    expect(readOffer({ give: Array.from({ length: TRADES.maxItems + 1 }, (_, i) => `i${i}`), get: [] })).toEqual({ line: TRADE_LINES.tooMany });
    expect(readOffer({ give: ["a"], get: ["a"] })).toEqual({ line: TRADE_LINES.changed });
    expect(readOffer({ give: [7], get: [] })).toEqual({ line: TRADE_LINES.changed });
    expect(traderHold({ email: null, sessionAt: 0, wayInAt: null }, DAY * 10)).toEqual({ kind: "email", until: null });
    expect(traderHold({ email: "a@b.c", sessionAt: null, wayInAt: null }, DAY * 10)).toMatchObject({ kind: "newSignIn" });
    expect(traderHold({ email: "a@b.c", sessionAt: 0, wayInAt: null }, DAY * 10)).toBeNull();
    expect([crateBuyingHere("BE"), crateBuyingHere("be"), crateBuyingHere("NL"), crateBuyingHere("US"), crateBuyingHere(null)]).toEqual([false, false, true, true, true]);
  });
});

describe("everything ends, and deleting an account", () => {
  it("an open trade nobody changes for TRADES.openHours ends; old records go after TRADES.keepDays; one open trade a pair", async () => {
    const { sql, ids } = await world();
    const [ann, bo] = ids as [string, string];
    await befriend(sql, ann, bo);
    const t = await openTrade(sql, ann, bo, ctx());
    if (!t.ok) throw new Error(t.message);
    // The same pair again (either side): the same trade.
    expect(await openTrade(sql, bo, ann, ctx())).toMatchObject({ ok: true, trade: { id: t.trade.id } });
    expect((await myTrades(sql, bo, ctx())).trades.map((x) => x.id)).toEqual([t.trade.id]);
    const late = T0 + TRADES.openHours * HOUR;
    expect((await myTrades(sql, ann, ctx(late))).trades).toEqual([]);
    expect(await setReady(sql, ann, t.trade.id, { version: 1, ready: true }, ctx(late))).toMatchObject({ ok: false, message: TRADE_LINES.gone });
    await pruneTrades(sql, late);
    expect((await oneTrade(sql, ann, t.trade.id, late))!.trade.status).toBe("expired");
    expect(await pruneTrades(sql, late + TRADES.keepDays * DAY + 1)).toBe(1);
    expect(await oneTrade(sql, ann, t.trade.id, late)).toBeNull();
  });

  it("cancel: either side ends it; deleting an account cancels its open trades and leaves its records naming nobody, its download listing them", async () => {
    const { sql, ids } = await world();
    const [ann, bo, cy] = ids as [string, string, string];
    await befriend(sql, ann, bo);
    await befriend(sql, ann, cy);
    const hat = await copy(sql, ann);
    const done = await readyTrade(sql, ann, bo, [hat], []);
    await confirmTrade(sql, ann, done.id, { version: done.version }, ctx());
    await confirmTrade(sql, bo, done.id, { version: done.version }, ctx());
    const open = await openTrade(sql, ann, cy, ctx());
    if (!open.ok) throw new Error(open.message);
    const dl = (await accountDownload(sql, (await getUser(sql, ann))!, T0)) as unknown as { trades: { with: string; status: string; gave: unknown[] }[] };
    expect(dl.trades.map((x) => [x.with, x.status, x.gave.length])).toEqual([
      ["Bo", "done", 1],
      ["Cy", "open", 0],
    ]);
    await deleteAccount(sql, (await getUser(sql, ann))!, T0);
    expect((await oneTrade(sql, cy, open.trade.id, T0))!.trade).toMatchObject({ status: "canceled", with: { name: "Deleted account" } });
    expect((await oneTrade(sql, bo, done.id, T0))!.trade).toMatchObject({ status: "done", with: { name: "Deleted account" } });
    expect(await sql.first("SELECT 1 FROM trades WHERE a = ?1 OR b = ?1 OR ended_by = ?1", ann)).toBeNull();
    expect(await sql.first("SELECT 1 FROM trade_items WHERE from_user = ?", ann)).toBeNull();
    // Cancel by either side.
    await befriend(sql, bo, cy);
    const t = await openTrade(sql, bo, cy, ctx());
    if (!t.ok) throw new Error(t.message);
    expect(await cancelTrade(sql, cy, t.trade.id, T0)).toMatchObject({ ok: true, trade: { status: "canceled" } });
    expect(await cancelTrade(sql, ann, t.trade.id, T0)).toMatchObject({ ok: false });
  });
});

describe("Belgium: no crates or keys for coins (TRADES.noCrateBuying)", () => {
  it("the key's and the crate's buys answer the line there, and go on as before elsewhere", async () => {
    const { sql, d1 } = memoryDb();
    await ensureSchema(sql, d1);
    const env = { DB: d1 };
    const origin = "http://localhost";
    const g = await createGuest(sql, T0, "Ann");
    const call = async (path: string, country?: string) => {
      const req = new Request(origin + path, { method: "POST", headers: { origin, "content-type": "application/json", cookie: `hc_session=${g.token}` }, body: JSON.stringify({ request: "req-12345678", offer: "beta" }) });
      if (country) Object.assign(req, { cf: { country } });
      const res = (await handleAccountApi(req, env as never, (async () => new Response("{}")) as unknown as typeof fetch))!;
      return { status: res.status, body: (await res.json()) as { message?: string } };
    };
    expect(await call("/api/shop/key", "BE")).toEqual({ status: 403, body: { message: TRADE_LINES.noCrateBuying } });
    expect(await call("/api/shop/crate", "BE")).toEqual({ status: 403, body: { message: TRADE_LINES.noCrateBuying } });
    // Elsewhere, the usual answer (no coins: the short line).
    expect((await call("/api/shop/key", "US")).body.message).not.toBe(TRADE_LINES.noCrateBuying);
    expect((await call("/api/shop/crate", "NL")).body.message).not.toBe(TRADE_LINES.noCrateBuying);
  });
});

describe("rate limit (CAPACITY.rateLimits.trades)", () => {
  it("an account's trade changes past the limit in a window wait; a new window lets them through", () => {
    const L = CAPACITY.rateLimits.trades;
    const session = "t".repeat(43);
    const at = 7_000_000_000_000;
    for (let i = 0; i < L.limit; i++) expect(rateLimited({ ip: null, session, play: false, trades: true }, at)).toBeNull();
    expect(rateLimited({ ip: null, session, play: false, trades: true }, at)).toBeGreaterThan(0);
    // (Its reads aren't counted here, only toward the account's own limit.)
    expect(rateLimited({ ip: null, session, play: false }, at)).toBeNull();
    expect(rateLimited({ ip: null, session, play: false, trades: true }, at + L.windowMs)).toBeNull();
  });
});
