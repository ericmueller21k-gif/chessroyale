import { describe, expect, it } from "vitest";
import { CLAUS_CRATE, mulberry32, rollCrate } from "@chessroyale/core";
import { createGuest, ensureSchema } from "../src/accounts.ts";
import { grantTestItems } from "../src/boss-tokens.ts";
import { ledgerMismatches } from "../src/ledger.ts";
import { grantClausCrate, lockerState, openCrate } from "../src/locker.ts";
import { memoryDb } from "./memory-db.ts";

/**
 * The Claus Crate (Eric, Dec 17: "a prize for Santa is it's a crate, limit 1 per account"; docs/decisions/2026-12-17-claus-crate.md): granted
 * only by the server (grantClausCrate, which the Holiday Dungeon's server-checked Santa win will call), once per account ever, whatever the
 * retries or races; held as a series crate and opened with no key, every opening a Transcendent spin.
 */
const T0 = 1_000_000;
/** A seed whose first roll of the Claus Crate is Santa's Sleigh. */
const sleighSeed = (() => {
  for (let s = 0; ; s++) if (rollCrate(mulberry32(s), CLAUS_CRATE).def === "santas-sleigh") return s;
})();

async function world() {
  const { sql, db } = memoryDb();
  await ensureSchema(sql);
  const { user } = await createGuest(sql, T0, "Guest");
  return { sql, db, user };
}

describe("the Claus Crate on the server", () => {
  it("grants one, once per account ever: a retry, another win or a later call grants nothing more", async () => {
    const { sql, db, user } = await world();
    expect(await grantClausCrate(sql, user.id, "santa-match-1", T0)).toEqual({ granted: true });
    expect((await lockerState(sql, user.id)).seriesCrates[CLAUS_CRATE.id]).toBe(1);
    // (The same match again grants nothing more, though it still answers that this win granted it; another match, and a call long after,
    // grant nothing.)
    expect(await grantClausCrate(sql, user.id, "santa-match-1", T0 + 1)).toEqual({ granted: true });
    expect(await grantClausCrate(sql, user.id, "santa-match-2", T0 + 2)).toEqual({ granted: false });
    expect(await grantClausCrate(sql, user.id, "santa-match-3", T0 + 86_400_000 * 400)).toEqual({ granted: false });
    expect((await lockerState(sql, user.id)).seriesCrates[CLAUS_CRATE.id]).toBe(1);
    // (Opened, it's gone from the inventory, and still none comes again.)
    const r = await openCrate(sql, user.id, CLAUS_CRATE.id, {}, T0 + 3, false, null, { bonus: "off", rng: mulberry32(1) });
    expect(r.ok).toBe(true);
    expect((await lockerState(sql, user.id)).seriesCrates[CLAUS_CRATE.id] ?? 0).toBe(0);
    expect(await grantClausCrate(sql, user.id, "santa-match-4", T0 + 4)).toEqual({ granted: false });
    expect((await lockerState(sql, user.id)).seriesCrates[CLAUS_CRATE.id] ?? 0).toBe(0);
    // (One grant in the ledger, with the match it came from.)
    expect(db.prepare("SELECT asset_kind, asset_id, delta, reason, source_id FROM ledger WHERE reason = 'claus crate'").all()).toEqual([
      { asset_kind: "series_crate", asset_id: CLAUS_CRATE.id, delta: 1, reason: "claus crate", source_id: "santa-match-1" },
    ]);
    expect(await ledgerMismatches(sql, user.id)).toEqual([]);
  });

  it("the same win retried after its answer was lost answers granted, with one crate; another match answers not granted (Dec 18, review S3)", async () => {
    const { sql, db, user } = await world();
    // (The first call's batch commits; say its answer never reached the dungeon, which retries the same match.)
    await grantClausCrate(sql, user.id, "santa-match-1", T0);
    expect(await grantClausCrate(sql, user.id, "santa-match-1", T0 + 1)).toEqual({ granted: true });
    expect(await grantClausCrate(sql, user.id, "santa-match-1", T0 + 2)).toEqual({ granted: true });
    expect((await lockerState(sql, user.id)).seriesCrates[CLAUS_CRATE.id]).toBe(1);
    expect(await grantClausCrate(sql, user.id, "santa-match-2", T0 + 3)).toEqual({ granted: false });
    expect((await lockerState(sql, user.id)).seriesCrates[CLAUS_CRATE.id]).toBe(1);
    expect(db.prepare("SELECT COUNT(*) AS n FROM ledger WHERE reason = 'claus crate'").get()).toEqual({ n: 1 });
    // (Another account's same match id is its own grant, and the first account's answer doesn't change.)
    const { user: other } = await createGuest(sql, T0, "Other");
    expect(await grantClausCrate(sql, other.id, "santa-match-1", T0 + 4)).toEqual({ granted: true });
    expect(await grantClausCrate(sql, user.id, "santa-match-1", T0 + 5)).toEqual({ granted: true });
    expect(await ledgerMismatches(sql, user.id)).toEqual([]);
    expect(await ledgerMismatches(sql, other.id)).toEqual([]);
  });

  it("many calls at once grant exactly one, and each account gets its own", async () => {
    const { sql, user } = await world();
    const { user: other } = await createGuest(sql, T0, "Other");
    const tries = await Promise.all(Array.from({ length: 12 }, (_, i) => grantClausCrate(sql, i % 3 ? user.id : other.id, `santa-${i}`, T0 + i)));
    expect(tries.filter((t) => t.granted)).toHaveLength(2);
    for (const u of [user, other]) {
      expect((await lockerState(sql, u.id)).seriesCrates[CLAUS_CRATE.id], u.name).toBe(1);
      expect(await ledgerMismatches(sql, u.id)).toEqual([]);
    }
  });

  it("no such account (deleted): nothing granted", async () => {
    const { sql } = await world();
    expect(await grantClausCrate(sql, "nobody", "santa-match-1", T0)).toEqual({ granted: false });
  });

  it("opens with no crate key: a Transcendent spin, Santa's Sleigh among its prizes; none held, refused and nothing changes", async () => {
    const { sql, user } = await world();
    expect(await openCrate(sql, user.id, CLAUS_CRATE.id, {}, T0)).toEqual({ ok: false, message: "You have no Claus Crate to open." });
    await grantClausCrate(sql, user.id, "santa-match-1", T0);
    const before = await lockerState(sql, user.id);
    expect(before.keys).toBe(0);
    const r = await openCrate(sql, user.id, CLAUS_CRATE.id, {}, T0 + 1, false, "claus-open-1", { bonus: "off", rng: mulberry32(sleighSeed) });
    if (!r.ok) throw new Error(r.message);
    expect(r.roll.fischer).toBe(true);
    expect(r.item.def).toBe("santas-sleigh");
    // (A retry of the same open answers the same sleigh and takes nothing more.)
    const again = await openCrate(sql, user.id, CLAUS_CRATE.id, {}, T0 + 2, false, "claus-open-1", { bonus: "off", rng: mulberry32(2) });
    expect(again.ok && again.item).toEqual(r.item);
    const after = await lockerState(sql, user.id);
    expect(after.items.map((i) => i.def)).toEqual(["santas-sleigh"]);
    expect(after.keys).toBe(0);
    expect(after.seriesCrates[CLAUS_CRATE.id] ?? 0).toBe(0);
    expect((await openCrate(sql, user.id, CLAUS_CRATE.id, {}, T0 + 3)).ok).toBe(false);
    expect(await ledgerMismatches(sql, user.id)).toEqual([]);
  });

  it("the locker marks each copy that never trades (Dec 18): the Claus Crate's and one marked no_trade; a Winter Crate's isn't", async () => {
    const { sql, db, user } = await world();
    await grantTestItems(sql, user.id, { crate: "winter-1", crates: 2, keys: 2 }, T0);
    await grantClausCrate(sql, user.id, "santa-match-1", T0 + 1);
    const sleigh = await openCrate(sql, user.id, CLAUS_CRATE.id, {}, T0 + 2, false, null, { bonus: "off", rng: mulberry32(sleighSeed) });
    const winter = await openCrate(sql, user.id, "winter-1", {}, T0 + 3, false, null, { bonus: "off", rng: mulberry32(3) });
    const forged = await openCrate(sql, user.id, "winter-1", {}, T0 + 4, false, null, { bonus: "off", rng: mulberry32(4) });
    if (!sleigh.ok || !winter.ok || !forged.ok) throw new Error("an opening failed");
    // (As the Forge Crate's copy is stored: items.no_trade = 1.)
    db.prepare("UPDATE items SET no_trade = 1 WHERE id = ?").run(forged.item.id);
    const { items } = await lockerState(sql, user.id);
    const byId = Object.fromEntries(items.map((i) => [i.id, i]));
    expect(byId[sleigh.item.id]!.noTrade).toBe(true);
    expect(byId[forged.item.id]!.noTrade).toBe(true);
    expect(byId[winter.item.id]!.noTrade).toBeUndefined();
    // (Only the mark goes out: never the copy's crate or its stored column.)
    for (const it of items) expect(Object.keys(it).filter((k) => ["crate", "fischer", "no_trade"].includes(k))).toEqual([]);
  });

  it("an opening takes no key even when you hold some, and keeps its bonus crate's key rule (a series bonus comes with a key)", async () => {
    const { sql, user } = await world();
    await grantTestItems(sql, user.id, { keys: 3 }, T0);
    await grantClausCrate(sql, user.id, "santa-match-1", T0 + 1);
    const r = await openCrate(sql, user.id, CLAUS_CRATE.id, {}, T0 + 2, false, null, { bonus: { force: "winter-1" }, rng: mulberry32(5) });
    if (!r.ok) throw new Error(r.message);
    expect(r.bonus).toEqual({ crate: "winter-1", key: true });
    const after = await lockerState(sql, user.id);
    expect(after.keys).toBe(4);
    expect(after.bonusCrates["winter-1"]).toBe(1);
    expect(await ledgerMismatches(sql, user.id)).toEqual([]);
  });

  it("admins' test grants give Claus Crates (held as a series crate), and never count as the account's one prize", async () => {
    const { sql, user } = await world();
    expect(await grantTestItems(sql, user.id, { crate: CLAUS_CRATE.id, crates: 2 }, T0)).toEqual({ ok: true });
    expect((await lockerState(sql, user.id)).seriesCrates[CLAUS_CRATE.id]).toBe(2);
    expect(await grantClausCrate(sql, user.id, "santa-match-1", T0 + 1)).toEqual({ granted: true });
    expect((await lockerState(sql, user.id)).seriesCrates[CLAUS_CRATE.id]).toBe(3);
    expect(await ledgerMismatches(sql, user.id)).toEqual([]);
  });
});
