import { describe, expect, it } from "vitest";
import { BOSS_ADMIN_FIRST, CRATE_BONUS, bonusPool, bossCrateDef, mulberry32, rollBonus, rollCrate, crateDef, type CrateDef } from "@chessroyale/core";
import { createGuest, createSession, ensureSchema, signInWithIdentity, type Sql } from "../src/accounts.ts";
import { accountDownload, deleteAccount } from "../src/account-data.ts";
import { handleAccountApi } from "../src/api.ts";
import { openBossCrate } from "../src/boss-tokens.ts";
import { applyOp, deleteItems, leg, ledgerAccount, ledgerMismatches } from "../src/ledger.ts";
import { lockerState, openCrate, type BonusMode, type OpenOptions } from "../src/locker.ts";
import { memoryDb, stockCrates } from "./memory-db.ts";

/**
 * The bonus crate (Eric, Nov 24; it opens itself since Dec 23: docs/decisions/2026-12-23-bonus-crate-opens.md; core bonus-crate.ts,
 * CRATE_BONUS): every crate opening has a 25% chance of a bonus crate (any crate there is, each as likely), and its item is rolled and
 * granted by the server in the same ledger op as the first: no crate and no key ever goes in, and a retry never grants or rolls again.
 * Bonus crates held from before stay: held under their crate's id with a "bonus:" prefix, opening after the ordinary ones, never rolling.
 */
const T0 = Date.UTC(2026, 10, 24, 12, 0);
/** Runs `f` with `ids` in the game for admins first (BOSS_ADMIN_FIRST), and the list as it was after. */
const withAdminFirst = async <T>(ids: readonly string[], f: () => Promise<T>): Promise<T> => {
  const admins = BOSS_ADMIN_FIRST as string[];
  const was = [...admins];
  admins.push(...ids);
  try {
    return await f();
  } finally {
    admins.splice(0, admins.length, ...was);
  }
};
let n = 0;
const rid = () => `bonus-test-${String(++n).padStart(4, "0")}`;

async function world() {
  const { sql, db, d1 } = memoryDb();
  await ensureSchema(sql);
  return { sql, db, d1 };
}
const signedIn = async (sql: Sql, email: string) => signInWithIdentity(sql, (await createGuest(sql, T0, "Player")).user, "email", email, {}, T0);
/** `k` of a boss's crate, held unopened (as a buy puts them in: a boss_crates row each, through the ledger). */
async function stockBossCrates(sql: Sql, userId: string, crate: string, k: number) {
  const me = (await ledgerAccount(sql, userId))!;
  for (let i = 0; i < k; i++) await applyOp(sql, me, { id: `test-boss:${rid()}`, reason: "test", now: T0 + i, legs: [leg.bossCrateIn(userId, `row-${rid()}`, crate, T0 + i)] });
}
/** `k` bonus crates held from before Dec 23, as that day's opens gave them: under the "bonus:" id, a series crate's with its key. */
async function stockBonus(sql: Sql, userId: string, crate: string, k = 1) {
  if (bossCrateDef(crate)) return stockBossCrates(sql, userId, `bonus:${crate}`, k);
  const me = (await ledgerAccount(sql, userId))!;
  await applyOp(sql, me, { id: `test-bonus:${rid()}`, reason: "test", now: T0, legs: [leg.seriesCrates(userId, `bonus:${crate}`, k), leg.keys(userId, k)] });
}
/** The items an account holds, by id: which crate each came from. */
const itemsOf = (db: ReturnType<typeof memoryDb>["db"], id: string) =>
  Object.fromEntries((db.prepare("SELECT id, crate FROM items WHERE user_id = ?").all(id) as { id: string; crate: string }[]).map((r) => [r.id, r.crate]));
/** Nothing held: no crate, no bonus crate, no key. */
const NOTHING = { series: {}, boss: {}, bonus: {}, keys: 0 };
const stock = async (sql: Sql, id: string) => {
  const l = await lockerState(sql, id);
  return { series: l.seriesCrates, boss: l.bossCrates, bonus: l.bonusCrates, keys: l.keys };
};
const force = (crate: true | string): BonusMode => ({ force: crate });
/** A seed whose opening of `crate` rolls (the item, then the bonus, from one stream) a bonus `want` would accept. */
function seedFor(crate: string, want: (b: CrateDef | null) => boolean): number {
  const def = crateDef(crate) ?? bossCrateDef(crate)!;
  for (let s = 1; ; s++) {
    const rng = mulberry32(s);
    rollCrate(rng, def);
    if (want(rollBonus(rng))) return s;
  }
}
/** Every ledger row an op wrote: its legs as (kind, asset, delta). */
const legsOf = (db: ReturnType<typeof memoryDb>["db"], op: string) =>
  db.prepare("SELECT asset_kind AS kind, asset_id AS asset, delta FROM ledger WHERE op_id = ? ORDER BY leg").all(op) as { kind: string; asset: string; delta: number }[];
const opsSince = (db: ReturnType<typeof memoryDb>["db"], reason: string) => (db.prepare("SELECT DISTINCT op_id FROM ledger WHERE reason = ?").all(reason) as { op_id: string }[]).map((r) => r.op_id);

describe("the bonus crate: the grant", () => {
  it("a series crate's bonus: both items in the opening's one op, each from its own crate; no crate and no key goes in", async () => {
    const { sql, db } = await world();
    const ann = await signedIn(sql, "ann@example.com");
    await stockCrates(sql, ann.id, "beta-001", 1);
    const r = await openCrate(sql, ann.id, "beta-001", {}, T0, false, rid(), { bonus: force("winter-1") });
    if (!r.ok) throw new Error(r.message);
    expect(r.opened?.crate).toBe("winter-1");
    // (An older app reads `bonus`, a crate and key you'd keep: never answered now, so it promises none.)
    expect(r).not.toHaveProperty("bonus");
    expect(await stock(sql, ann.id)).toEqual(NOTHING);
    expect(itemsOf(db, ann.id)).toEqual({ [r.item.id]: "beta-001", [r.opened!.item.id]: "winter-1" });
    // (Both in the locker the opening answers, so leaving at any moment loses neither.)
    expect(r.locker.items.map((i) => i.id).sort()).toEqual([r.item.id, r.opened!.item.id].sort());
    const [op, ...more] = opsSince(db, "crate open");
    expect(more).toEqual([]);
    expect(legsOf(db, op!)).toEqual([
      { kind: "item", asset: r.item.id, delta: 1 },
      { kind: "series_crate", asset: "beta-001", delta: -1 },
      { kind: "keys", asset: "", delta: -1 },
      { kind: "item", asset: r.opened!.item.id, delta: 1 },
    ]);
    expect(await ledgerMismatches(sql, ann.id)).toEqual([]);
  });

  it("a boss crate as the bonus, and a boss crate's own opening: the same, and nothing but the items (a boss crate's opening gives no token)", async () => {
    const { sql, db } = await world();
    const ann = await signedIn(sql, "ann@example.com");
    await stockCrates(sql, ann.id, "winter-1", 1);
    const r = await openCrate(sql, ann.id, "winter-1", {}, T0, false, rid(), { bonus: force("boss-tiger") });
    expect(r.ok && r.opened?.crate).toBe("boss-tiger");
    expect(await stock(sql, ann.id)).toEqual(NOTHING);
    await stockBossCrates(sql, ann.id, "boss-gardener", 1);
    const b = await openBossCrate(sql, ann.id, "boss-gardener", T0, false, rid(), { bonus: force("beta-001") });
    if (!b.ok) throw new Error(b.message);
    expect(b.opened?.crate).toBe("beta-001");
    expect(await stock(sql, ann.id)).toEqual(NOTHING);
    expect(b.locker.tokens).toEqual({});
    const [op] = opsSince(db, "boss crate open");
    expect(legsOf(db, op!).map((l) => [l.kind, l.asset, l.delta])).toEqual([
      ["boss_crate", "boss-gardener", -1],
      ["item", b.item.id, 1],
      ["item", b.opened!.item.id, 1],
    ]);
    expect(Object.values(itemsOf(db, ann.id)).sort()).toEqual(["beta-001", "boss-gardener", "boss-tiger", "winter-1"]);
    expect(await ledgerMismatches(sql, ann.id)).toEqual([]);
  });

  it("the roll's own: one stream rolls the item, the bonus, then the bonus's item by its own crate's odds; a seed with none gives none", async () => {
    const { sql } = await world();
    const ann = await signedIn(sql, "ann@example.com");
    await stockCrates(sql, ann.id, "beta-001", 3);
    const hit = seedFor("beta-001", (b) => b?.id === "boss-clown");
    const miss = seedFor("beta-001", (b) => b === null);
    const a = await openCrate(sql, ann.id, "beta-001", {}, T0, false, rid(), { bonus: "roll", rng: mulberry32(hit) });
    const b = await openCrate(sql, ann.id, "beta-001", {}, T0, false, rid(), { bonus: "roll", rng: mulberry32(miss) });
    if (!a.ok || !b.ok) throw new Error("not opened");
    expect([a.opened?.crate, b.opened]).toEqual(["boss-clown", undefined]);
    const rng = mulberry32(hit);
    expect(a.roll).toEqual(rollCrate(rng, crateDef("beta-001")!));
    rollBonus(rng);
    expect(a.opened!.roll).toEqual(rollCrate(rng, bossCrateDef("boss-clown")!));
    // (Off, the default for a direct call: none, whatever the seed.)
    const c = await openCrate(sql, ann.id, "beta-001", {}, T0, false, rid(), { rng: mulberry32(hit) });
    expect(c.ok && c.opened).toBeUndefined();
  });

  // (A series crate and a boss crate open by their own code: each stores its bonus item's etching.)
  for (const crate of ["beta-001", "boss-tiger"])
    it(`scoresheets: the bonus item rolls its own etching, stored with it, and a retry answers the same (opening ${crate})`, async () => {
      const { sql, db } = await world();
      const ann = await signedIn(sql, "ann@example.com");
      const boss = !!bossCrateDef(crate);
      const open = (req: string, opts: OpenOptions) => (boss ? openBossCrate(sql, ann.id, crate, T0, true, req, opts) : openCrate(sql, ann.id, crate, {}, T0, true, req, opts));
      // (A bonus whose item can take an etching: a seed that rolls one.)
      for (let s = 1; ; s++) {
        if (s > 3000) throw new Error("no seed etched a bonus item");
        await (boss ? stockBossCrates : stockCrates)(sql, ann.id, crate, 1);
        const req = rid();
        const r = await open(req, { bonus: force("winter-1"), etch: true, rng: mulberry32(s) });
        if (!r.ok) throw new Error(r.message);
        if (!r.opened?.etching) continue;
        const row = db.prepare("SELECT etching, tier FROM etchings WHERE item_id = ?").all(r.opened.item.id);
        expect(row.map((x) => ({ ...x }))).toEqual([{ ...r.opened.etching }]);
        const again = await open(req, { bonus: force(true), etch: true });
        expect(again.ok && again.opened).toEqual(r.opened);
        break;
      }
    });

  it("a write that fails undoes the whole opening: the crate and key stay, neither item goes in", async () => {
    const { sql, db } = await world();
    const ann = await signedIn(sql, "ann@example.com");
    await stockCrates(sql, ann.id, "beta-001", 1);
    const failing: Sql = { ...sql, batch: async (list) => sql.batch([...list, { sql: "INSERT INTO nowhere VALUES (1)", params: [] }]) };
    await expect(openCrate(failing, ann.id, "beta-001", {}, T0, false, rid(), { bonus: force("winter-1") })).rejects.toThrow();
    expect(await stock(sql, ann.id)).toEqual({ series: { "beta-001": 1 }, boss: {}, bonus: {}, keys: 1 });
    expect(itemsOf(db, ann.id)).toEqual({});
  });
});

describe("the bonus crate: the odds and the pool", () => {
  it("about 25% over 2,000 seeded openings, each crate about as likely, two items exactly when it hits, and nothing left to open; the ledger agrees", { timeout: 60_000 }, async () => {
    const { sql, db } = await world();
    const ann = await signedIn(sql, "ann@example.com");
    const N = 2000;
    await stockCrates(sql, ann.id, "beta-001", N);
    const rng = mulberry32(20261124);
    const got = new Map<string, number>(bonusPool().map((c) => [c.id, 0]));
    for (let i = 0; i < N; i++) {
      const r = await openCrate(sql, ann.id, "beta-001", {}, T0 + i, false, rid(), { bonus: "roll", rng });
      if (!r.ok) throw new Error(r.message);
      if (!r.opened) continue;
      expect(got.has(r.opened.crate), r.opened.crate).toBe(true);
      got.set(r.opened.crate, got.get(r.opened.crate)! + 1);
    }
    const hits = [...got.values()].reduce((s, k) => s + k, 0);
    // 2,000 at 0.25: 500 expected, sd about 19; within 4 sd.
    expect(Math.abs(hits - N * CRATE_BONUS.chance)).toBeLessThan(80);
    // Each crate hits / pool size, within 4.5 sd.
    const each = hits / got.size;
    for (const [id, k] of got) expect(Math.abs(k - each), id).toBeLessThan(4.5 * Math.sqrt(each));
    // Never an admins-first boss's crate for a player.
    for (const boss of BOSS_ADMIN_FIRST) expect(got.has(`boss-${boss}`)).toBe(false);
    expect(Object.keys(itemsOf(db, ann.id)).length).toBe(N + hits);
    expect(await stock(sql, ann.id)).toEqual(NOTHING);
    expect(await ledgerMismatches(sql, ann.id)).toEqual([]);
  });

  it("the server's own randomness (no seed): some openings give a bonus and most don't", async () => {
    const { sql, db } = await world();
    const ann = await signedIn(sql, "ann@example.com");
    await stockCrates(sql, ann.id, "winter-1", 80);
    let hits = 0;
    for (let i = 0; i < 80; i++) {
      const r = await openCrate(sql, ann.id, "winter-1", {}, T0, false, rid(), { bonus: "roll" });
      if (r.ok && r.opened) hits++;
    }
    expect(Object.keys(itemsOf(db, ann.id)).length).toBe(80 + hits);
    // 80 at 0.25: 20 expected; none at all, or half or more, would be about 1 in 10 million.
    expect(hits).toBeGreaterThan(0);
    expect(hits).toBeLessThan(40);
  });

  it("an admins-first boss's crate: a player's switch can't name it (another crate comes); an admin's can", async () => {
    const { sql } = await world();
    const ann = await signedIn(sql, "ann@example.com");
    await stockCrates(sql, ann.id, "winter-1", 3);
    const birdie = "boss-birdie";
    await withAdminFirst(["birdie"], async () => {
      const p = await openCrate(sql, ann.id, "winter-1", {}, T0, false, rid(), { bonus: force(birdie) });
      expect(p.ok && p.opened?.crate).toBeTruthy();
      expect(p.ok && p.opened?.crate).not.toBe(birdie);
      const a = await openCrate(sql, ann.id, "winter-1", {}, T0, true, rid(), { bonus: force(birdie) });
      expect(a.ok && a.opened?.crate).toBe(birdie);
    });
    // (Out of the list, as he is since Jan 1: a player's may be his.)
    const live = await openCrate(sql, ann.id, "winter-1", {}, T0, false, rid(), { bonus: force(birdie) });
    expect(live.ok && live.opened?.crate).toBe(birdie);
  });
});

describe("bonus crates held from before Dec 23 stay yours, open last and never roll one", () => {
  it("a series crate: the ordinary one opens first (it can roll); the held bonus one after, never rolling, not even forced", async () => {
    const { sql } = await world();
    const ann = await signedIn(sql, "ann@example.com");
    await stockBonus(sql, ann.id, "winter-1");
    await stockCrates(sql, ann.id, "winter-1", 1);
    expect(await stock(sql, ann.id)).toEqual({ series: { "winter-1": 2 }, boss: {}, bonus: { "winter-1": 1 }, keys: 2 });
    const a = await openCrate(sql, ann.id, "winter-1", {}, T0, false, rid(), { bonus: force("beta-001") });
    expect(a.ok && a.opened?.crate).toBe("beta-001");
    expect(await stock(sql, ann.id)).toEqual({ series: { "winter-1": 1 }, boss: {}, bonus: { "winter-1": 1 }, keys: 1 });
    // Then the bonus one, with the key it came with: no bonus, even asked for.
    const b = await openCrate(sql, ann.id, "winter-1", {}, T0, false, rid(), { bonus: force(true) });
    expect(b.ok).toBe(true);
    expect(b.ok && b.opened).toBeUndefined();
    expect(await stock(sql, ann.id)).toEqual(NOTHING);
    expect(await ledgerMismatches(sql, ann.id)).toEqual([]);
  });

  it("a boss crate: the ordinary ones first (oldest first), the bonus one last, never rolling", async () => {
    const { sql } = await world();
    const ann = await signedIn(sql, "ann@example.com");
    // (The bonus one is the oldest: the ordinary ones are bought after it, and still open first.)
    await stockBonus(sql, ann.id, "boss-tiger");
    await stockBossCrates(sql, ann.id, "boss-tiger", 2);
    expect((await stock(sql, ann.id)).boss).toEqual({ "boss-tiger": 3 });
    for (let i = 0; i < 2; i++) {
      const r = await openBossCrate(sql, ann.id, "boss-tiger", T0, false, rid(), { bonus: force("boss-folio") });
      expect(r.ok && r.opened?.crate).toBe("boss-folio");
      expect((await stock(sql, ann.id)).bonus["boss-tiger"]).toBe(1);
    }
    const last = await openBossCrate(sql, ann.id, "boss-tiger", T0, false, rid(), { bonus: force("boss-folio") });
    expect(last.ok).toBe(true);
    expect(last.ok && last.opened).toBeUndefined();
    expect(await stock(sql, ann.id)).toEqual(NOTHING);
    expect(await ledgerMismatches(sql, ann.id)).toEqual([]);
  });
});

describe("the bonus crate: retries and opens at once", () => {
  it("a retried open (the same request id) never grants twice or rolls twice: it answers the first's two items, even after the last crate", async () => {
    const { sql, db } = await world();
    const ann = await signedIn(sql, "ann@example.com");
    await stockCrates(sql, ann.id, "beta-001", 2);
    const req = rid();
    const first = await openCrate(sql, ann.id, "beta-001", {}, T0, false, req, { bonus: force("winter-1") });
    // (The retry asks for another crate: what it answers is the first's, as stored.)
    const again = await openCrate(sql, ann.id, "beta-001", {}, T0, false, req, { bonus: force("boss-tiger") });
    expect(again).toEqual(first);
    // The last ordinary Beta Crate, then its retry once none is left: the same answer.
    const req2 = rid();
    const last = await openCrate(sql, ann.id, "beta-001", {}, T0, false, req2, { bonus: force("boss-folio") });
    expect(last.ok && last.opened?.crate).toBe("boss-folio");
    expect(await openCrate(sql, ann.id, "beta-001", {}, T0, false, req2, { bonus: force(true) })).toEqual(last);
    // A boss crate's open, retried: the same.
    await stockBossCrates(sql, ann.id, "boss-folio", 1);
    const req3 = rid();
    const boss = await openBossCrate(sql, ann.id, "boss-folio", T0, false, req3, { bonus: force("beta-001") });
    expect(boss.ok && boss.opened?.crate).toBe("beta-001");
    expect(await openBossCrate(sql, ann.id, "boss-folio", T0, false, req3, { bonus: force("winter-1") })).toEqual(boss);
    // Three opens, six items, three ops.
    expect(Object.keys(itemsOf(db, ann.id)).length).toBe(6);
    expect(await stock(sql, ann.id)).toEqual(NOTHING);
    expect(opsSince(db, "crate open").length).toBe(2);
    expect(opsSince(db, "boss crate open").length).toBe(1);
    expect(await ledgerMismatches(sql, ann.id)).toEqual([]);
  });

  it("a retry after an item is gone: the first gone, no answer (never the bonus's item in its place); the bonus's gone, the first alone", async () => {
    const { sql } = await world();
    const ann = await signedIn(sql, "ann@example.com");
    await stockCrates(sql, ann.id, "beta-001", 2);
    const open = (req: string) => openCrate(sql, ann.id, "beta-001", {}, T0, false, req, { bonus: force("winter-1") });
    const [one, two] = [rid(), rid()];
    const [a, b] = [await open(one), await open(two)];
    if (!a.ok || !b.ok) throw new Error("not opened");
    await deleteItems(sql, (await ledgerAccount(sql, ann.id))!, [a.item.id, b.opened!.item.id], T0);
    expect((await open(one)).ok).toBe(false);
    const again = await open(two);
    expect(again.ok && [again.item.id, again.opened]).toEqual([b.item.id, undefined]);
  });

  it("the same open sent three times at once: one grant, one answer", async () => {
    const { sql, db } = await world();
    const ann = await signedIn(sql, "ann@example.com");
    await stockCrates(sql, ann.id, "beta-001", 3);
    const req = rid();
    const rs = await Promise.all([0, 1, 2].map(() => openCrate(sql, ann.id, "beta-001", {}, T0, false, req, { bonus: force("winter-1") })));
    expect(new Set(rs.map((r) => r.ok && `${r.item.id} ${r.opened?.item.id}`)).size).toBe(1);
    expect(Object.keys(itemsOf(db, ann.id)).length).toBe(2);
    expect(await stock(sql, ann.id)).toEqual({ series: { "beta-001": 2 }, boss: {}, bonus: {}, keys: 2 });
  });

  it("two opens at once with one crate and one key: one opens and gives its two items, the other gives nothing", async () => {
    const { sql, db } = await world();
    const ann = await signedIn(sql, "ann@example.com");
    await stockCrates(sql, ann.id, "beta-001", 1);
    const rs = await Promise.all([0, 1].map(() => openCrate(sql, ann.id, "beta-001", {}, T0, false, rid(), { bonus: force("winter-1") })));
    expect(rs.map((r) => r.ok).sort()).toEqual([false, true]);
    expect(Object.values(itemsOf(db, ann.id)).sort()).toEqual(["beta-001", "winter-1"]);
    expect(await stock(sql, ann.id)).toEqual(NOTHING);
    expect(await ledgerMismatches(sql, ann.id)).toEqual([]);
  });

  it("two opens at once, holding one ordinary and one bonus crate from before: both open, the second takes the bonus one (and rolls none)", async () => {
    const { sql } = await world();
    const ann = await signedIn(sql, "ann@example.com");
    await stockBonus(sql, ann.id, "winter-1");
    await stockCrates(sql, ann.id, "winter-1", 1);
    const rs = await Promise.all([0, 1].map(() => openCrate(sql, ann.id, "winter-1", {}, T0, false, rid(), { bonus: force("boss-tiger") })));
    expect(rs.map((r) => r.ok)).toEqual([true, true]);
    expect(rs.filter((r) => r.ok && r.opened).length).toBe(1);
    expect(await stock(sql, ann.id)).toEqual(NOTHING);
    expect(await ledgerMismatches(sql, ann.id)).toEqual([]);
  });

  it("a boss crate: two different opens at once, holding one ordinary and one bonus crate from before: both open, one each; only the ordinary one rolls", async () => {
    const { sql } = await world();
    const ann = await signedIn(sql, "ann@example.com");
    await stockBonus(sql, ann.id, "boss-tiger");
    await stockBossCrates(sql, ann.id, "boss-tiger", 1);
    expect(await stock(sql, ann.id)).toMatchObject({ boss: { "boss-tiger": 2 }, bonus: { "boss-tiger": 1 } });
    const rs = await Promise.all([0, 1].map(() => openBossCrate(sql, ann.id, "boss-tiger", T0, false, rid(), { bonus: force("boss-folio") })));
    expect(rs.map((r) => r.ok)).toEqual([true, true]);
    // (Two first items, not one answered twice; one bonus, from the ordinary crate's opening.)
    expect(new Set(rs.map((r) => r.ok && r.item.id)).size).toBe(2);
    expect(rs.filter((r) => r.ok && r.opened).map((r) => r.ok && r.opened?.crate)).toEqual(["boss-folio"]);
    expect(await stock(sql, ann.id)).toEqual(NOTHING);
    // A third: none left.
    expect((await openBossCrate(sql, ann.id, "boss-tiger", T0, false, rid())).ok).toBe(false);
    expect(await ledgerMismatches(sql, ann.id)).toEqual([]);
  });

  it("an older app's open (no request id) that gives a bonus: both items granted once, in the opening's op", async () => {
    const { sql, db } = await world();
    const ann = await signedIn(sql, "ann@example.com");
    await stockCrates(sql, ann.id, "beta-001", 1);
    const r = await openCrate(sql, ann.id, "beta-001", {}, T0, false, null, { bonus: force("winter-1") });
    expect(r.ok && r.opened?.crate).toBe("winter-1");
    expect(opsSince(db, "crate open").length).toBe(1);
    // A boss crate's, the same.
    await stockBossCrates(sql, ann.id, "boss-tiger", 1);
    const b = await openBossCrate(sql, ann.id, "boss-tiger", T0, false, null, { bonus: force("boss-folio") });
    expect(b.ok && b.opened?.crate).toBe("boss-folio");
    expect(opsSince(db, "boss crate open").length).toBe(1);
    expect(Object.keys(itemsOf(db, ann.id)).length).toBe(4);
    expect(await stock(sql, ann.id)).toEqual(NOTHING);
    expect(await ledgerMismatches(sql, ann.id)).toEqual([]);
  });
});

describe("the bonus crate: the account's data", () => {
  it("bonus crates held from before stay bonus ones; the download has them; deleting closes them", async () => {
    const { sql } = await world();
    const owner = await signedIn(sql, "owner@example.com");
    await stockBonus(sql, owner.id, "beta-001");
    await stockBonus(sql, owner.id, "boss-tiger");
    expect(await stock(sql, owner.id)).toEqual({ series: { "beta-001": 1 }, boss: { "boss-tiger": 1 }, bonus: { "beta-001": 1, "boss-tiger": 1 }, keys: 1 });
    expect(await ledgerMismatches(sql, owner.id)).toEqual([]);
    // Still bonus ones: opening them rolls nothing.
    const b = await openBossCrate(sql, owner.id, "boss-tiger", T0 + 2, false, rid(), { bonus: force(true) });
    expect(b.ok && b.opened).toBeUndefined();
    const d = (await accountDownload(sql, owner, T0 + 3)) as unknown as { xp: { seriesCrates: { crate: string; n: number }[] }; ledger: { changes: { asset_id: string }[] } };
    expect(d.xp.seriesCrates).toEqual([{ crate: "bonus:beta-001", n: 1 }]);
    expect(d.ledger.changes.some((c) => c.asset_id === "bonus:boss-tiger")).toBe(true);
    await deleteAccount(sql, owner, T0 + 4);
    expect(await ledgerMismatches(sql, owner.id)).toEqual([]);
  });

  it("the download lists a held boss bonus crate as one", async () => {
    const { sql } = await world();
    const ann = await signedIn(sql, "ann@example.com");
    await stockBonus(sql, ann.id, "boss-tiger");
    const d = (await accountDownload(sql, ann, T0 + 3)) as unknown as { bossTokens: { bossCrates: { crate: string }[] } };
    expect(d.bossTokens.bossCrates.map((c) => c.crate)).toEqual(["bonus:boss-tiger"]);
  });
});

describe("the bonus crate through the API", () => {
  const call = async (env: object, body: unknown, cookie: string) => {
    const res = (await handleAccountApi(new Request("https://hunchess.com/api/locker/open", { method: "POST", body: JSON.stringify(body), headers: { cookie } }), env as never))!;
    return { status: res.status, body: (await res.json()) as { bonus?: unknown; opened?: { crate: string; item: { id: string } }; locker?: { bonusCrates: Record<string, number>; items: { id: string }[]; keys: number }; message?: string } };
  };

  it("production: the server's roll, whatever the request asks; TEST_SWITCHES on: none unless the test asks (`bonus`: true, or a crate's id)", async () => {
    const { sql, d1 } = await world();
    const ann = await signedIn(sql, "ann@example.com");
    const cookie = `hc_session=${await createSession(sql, ann.id, Date.now())}`;
    await stockCrates(sql, ann.id, "beta-001", 120);
    // Production, asking for a Winter Crate every time: the server's own roll (some, not all, and not always Winter).
    const prod = { DB: d1 };
    const got: (string | undefined)[] = [];
    for (let i = 0; i < 60; i++) got.push((await call(prod, { crate: "beta-001", request: rid(), bonus: "winter-1" }, cookie)).body.opened?.crate);
    const hits = got.filter(Boolean);
    expect(hits.length).toBeGreaterThan(0);
    expect(hits.length).toBeLessThan(40);
    // Test switches on: no bonus unless asked.
    const test = { DB: d1, TEST_SWITCHES: "1" };
    for (let i = 0; i < 20; i++) expect((await call(test, { crate: "beta-001", request: rid() }, cookie)).body.opened).toBeUndefined();
    const asked = await call(test, { crate: "beta-001", request: rid(), bonus: "winter-1" }, cookie);
    expect([asked.status, asked.body.opened?.crate, asked.body.bonus]).toEqual([200, "winter-1", undefined]);
    expect(asked.body.locker!.items.map((i) => i.id)).toContain(asked.body.opened!.item.id);
    expect(asked.body.locker!.bonusCrates).toEqual({});
    expect((await call(test, { crate: "beta-001", request: rid(), bonus: true }, cookie)).body.opened).toBeDefined();
    // (As strings, the app's ?bonus=: "1" one rolled; "0" and "" none.)
    expect((await call(test, { crate: "beta-001", request: rid(), bonus: "1" }, cookie)).body.opened).toBeDefined();
    for (const off of ["0", ""]) expect((await call(test, { crate: "beta-001", request: rid(), bonus: off }, cookie)).body.opened, off).toBeUndefined();
    // A boss crate's opening through the API: the same switch.
    await stockBossCrates(sql, ann.id, "boss-tiger", 1);
    expect((await call(test, { crate: "boss-tiger", request: rid(), bonus: "beta-001" }, cookie)).body.opened?.crate).toBe("beta-001");
    expect(await ledgerMismatches(sql, ann.id)).toEqual([]);
  });

  it("the shop's kill switch refuses the opening, so no bonus either; nothing changes", async () => {
    const { sql, d1 } = await world();
    const ann = await signedIn(sql, "ann@example.com");
    const cookie = `hc_session=${await createSession(sql, ann.id, Date.now())}`;
    await stockCrates(sql, ann.id, "beta-001", 1);
    const before = await stock(sql, ann.id);
    expect((await call({ DB: d1, PAUSE_SHOP: "1", TEST_SWITCHES: "1" }, { crate: "beta-001", request: rid(), bonus: true }, cookie)).status).toBe(503);
    expect(await stock(sql, ann.id)).toEqual(before);
  });
});
