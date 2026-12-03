import { describe, expect, it } from "vitest";
import { keyPrice } from "@chessroyale/core";
import { buyKey, createGuest, ensureSchema, grantReward, shopState } from "../src/accounts.ts";
import { memoryDb } from "./memory-db.ts";

// Delta 2 probe (#1218 at 1b25cd93): account A's lost buy keeps its id in the page (keyAsked); A signs out, B signs in on the same
// page and buys: the same request id under B. B must be charged once, A untouched; A again later under the same id answers A's first buy.
describe("probe: one request id under two accounts", () => {
  it("never charges or credits across accounts", async () => {
    const { sql, db } = memoryDb();
    await ensureSchema(sql);
    const a = (await createGuest(sql, 1000, "A")).user.id;
    const b = (await createGuest(sql, 1000, "B")).user.id;
    await grantReward(sql, a, 300, 0);
    await grantReward(sql, b, 300, 0);
    const keys = (id: string) => (db.prepare("SELECT crate_keys AS n FROM wallets WHERE user_id = ?").get(id) as { n: number } | undefined)?.n ?? 0;
    const p = keyPrice();
    expect((await buyKey(sql, a, "tap-shared01", 1100)).ok).toBe(true); // A's buy, answer lost
    expect((await buyKey(sql, b, "tap-shared01", 1200)).ok).toBe(true); // B on the same page, kept id
    expect([(await shopState(sql, a)).coins, keys(a)]).toEqual([300 - p, 1]);
    expect([(await shopState(sql, b)).coins, keys(b)]).toEqual([300 - p, 1]);
    expect((await buyKey(sql, a, "tap-shared01", 1300)).ok).toBe(true); // A again: the replay
    expect([(await shopState(sql, a)).coins, keys(a)]).toEqual([300 - p, 1]);
    console.log("PROBE ops", db.prepare("SELECT op_id, account, asset_kind, delta FROM ledger WHERE reason = 'key'").all());
  });
});
