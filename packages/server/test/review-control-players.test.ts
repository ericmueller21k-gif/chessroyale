/** Probes for the review of claude/control-players (Jan 1, 2027). Never for merging. Each fails at aaafed413; P2c is a choice, the rest are faults. */
import { describe, expect, it } from "vitest";
import { type ControlAct as Act } from "@chessroyale/core";
import { createGuest, ensureSchema, signInWithIdentity, type Sql } from "../src/accounts.ts";
import { doAct, previewAct, previewUndo, undoAct, type Actor, type Done } from "../src/control-acts.ts";
import { accountStory } from "../src/control-story.ts";
import { applyOp, leg, ledgerAccount, moveCopiesStatements, newId } from "../src/ledger.ts";
import { applySpend, coinSplit } from "../src/purchases.ts";
import { memoryDb } from "./memory-db.ts";

const T0 = Date.UTC(2027, 0, 1, 12);
const you: Actor = { by: "admin:boss@example.com" };
async function world() {
  const { sql, db } = memoryDb();
  await ensureSchema(sql);
  const p = async (e: string) => (await signInWithIdentity(sql, (await createGuest(sql, T0 - 864e5, "Player")).user, "email", e, {}, T0 - 864e5)).id;
  return { sql, db, ann: await p("ann@example.com"), bob: await p("bob@example.com") };
}
let n = 0;
const tap = () => `probe-tap-${++n}`;
async function act(sql: Sql, who: Actor, user: string, a: Act, now = T0, request = tap()): Promise<Done> {
  const look = await previewAct(sql, who, user, a, now);
  return look.ok ? doAct(sql, who, user, { request, act: a, why: "a test of it", look: look.look }, now) : look;
}
async function undo(sql: Sql, who: Actor, id: string, now: number): Promise<Done> {
  const look = await previewUndo(sql, who, id, now);
  return look.ok ? undoAct(sql, who, id, { request: tap(), why: "by mistake", look: look.look }, now) : look;
}
const id = (d: Done) => { if (!d.ok || !("id" in d)) throw new Error(JSON.stringify(d)); return d.id; };
const give = (thing: unknown, tradeable?: true) => ({ do: "give", thing, ...(tradeable ? { tradeable } : {}) }) as Act;
const hat = give({ kind: "item", id: "santa-hat", color: "red" });
const coins = (k: number) => give({ kind: "coins", n: k });
const wear = (sql: Sql, u: string, slot: string, item: string) => sql.run("INSERT INTO equipped_items (user_id, slot, item_id) VALUES (?, ?, ?)", u, slot, item);

describe("probes", () => {
  it("P1 taking or undoing one item leaves everything else worn", async () => {
    const { sql, ann } = await world();
    const gift = id(await act(sql, you, ann, hat));
    const given = (await sql.first<{ id: string }>("SELECT id FROM items"))!.id;
    await applyOp(sql, (await ledgerAccount(sql, ann))!, { id: "own:1", reason: "test", now: T0, legs: [leg.item(ann, { id: "own1", def: "present", color: "red", color2: "pearl", blemish: 0, seed: 1, fischer: false }, "winter-1", T0)] });
    await wear(sql, ann, "head", given);
    await wear(sql, ann, "hand", "own1");
    await undo(sql, you, gift, T0 + 1);
    expect(await sql.all("SELECT slot, item_id FROM equipped_items")).toEqual([{ slot: "hand", item_id: "own1" }]);
  });
  it("P2a coins given, spent, then others earned: an undo takes none of the earned ones", async () => {
    const { sql, ann } = await world();
    const me = (await ledgerAccount(sql, ann))!;
    const gift = id(await act(sql, you, ann, coins(100)));
    await applySpend(sql, me, 100, (s) => ({ id: "spend:1", reason: "test", now: T0 + 1, when: s.when, legs: s.legs }));
    await applyOp(sql, me, { id: "play:1", reason: "play", now: T0 + 2, legs: [leg.coins(ann, 80)] });
    const r = await undo(sql, you, gift, T0 + 3);
    expect((await coinSplit(sql, ann)).coins).toBe(80);
  });
  it("P2b a tradeable crate given and opened, another won since: an undo leaves the won one", async () => {
    const { sql, ann } = await world();
    const me = (await ledgerAccount(sql, ann))!;
    const gift = id(await act(sql, you, ann, give({ kind: "crate", id: "winter-1", n: 1 }, true)));
    await applyOp(sql, me, { id: "open:x", reason: "crate open", now: T0 + 1, legs: [leg.seriesCrates(ann, "winter-1", -1)] });
    await applyOp(sql, me, { id: "level:x", reason: "level", now: T0 + 2, legs: [leg.seriesCrates(ann, "winter-1", 1)] });
    await undo(sql, you, gift, T0 + 3);
    expect((await sql.first<{ n: number }>("SELECT n FROM series_crates WHERE crate = 'winter-1'"))!.n).toBe(1);
  });
  it("P2c coins given, then taken with Take: an undo of the gift takes no more", async () => {
    const { sql, ann } = await world();
    const me = (await ledgerAccount(sql, ann))!;
    await applyOp(sql, me, { id: "play:1", reason: "play", now: T0 - 2, legs: [leg.coins(ann, 500)] });
    const gift = id(await act(sql, you, ann, coins(100)));
    await act(sql, you, ann, { do: "take", thing: { kind: "coins", n: 100 } } as Act, T0 + 1);
    await undo(sql, you, gift, T0 + 2);
    expect((await coinSplit(sql, ann)).coins).toBe(500);
  });
  it("P3 a champion given, taken, then bought: an undo of the gift leaves the bought one", async () => {
    const { sql, ann } = await world();
    const { giftChampions } = await import("../src/control-catalog.ts");
    const { CHROMAS } = await import("@chessroyale/core");
    const c = { kind: "champion", id: giftChampions()[0]!, chroma: CHROMAS[0]!.id };
    const gift = id(await act(sql, you, ann, give(c)));
    id(await act(sql, you, ann, { do: "take", thing: c } as Act, T0 + 1));
    await applyOp(sql, (await ledgerAccount(sql, ann))!, { id: "champion:1", reason: "champion", now: T0 + 2, legs: [leg.champion(ann, { champion: c.id, chroma: c.chroma as never }, T0 + 2)] });
    await undo(sql, you, gift, T0 + 3);
    expect(await sql.all("SELECT champion FROM champions")).toHaveLength(1);
  });
  it("P4 a tradeable gift traded away and traded for again isn't undone", async () => {
    const { sql, ann, bob } = await world();
    const gift = id(await act(sql, you, ann, { ...hat, tradeable: true } as Act));
    const item = (await sql.first<{ id: string }>("SELECT id FROM items"))!.id;
    const [a, b] = [(await ledgerAccount(sql, ann))!, (await ledgerAccount(sql, bob))!];
    for (const [i, from, to] of [[1, ann, bob], [2, bob, ann]] as const)
      await sql.batch(moveCopiesStatements({ id: `trade:t:${i}`, reason: "trade", source: "t", now: T0 + i, when: { sql: "1", params: [] }, also: () => [] }, [a, b], [{ item, from, to }], newId(9)));
    await undo(sql, you, gift, T0 + 5);
    expect(await sql.all("SELECT id FROM items WHERE user_id = ?", ann)).toHaveLength(1);
  });
  it("P7 the story's Undo on an undone take isn't offered", async () => {
    const { sql, ann } = await world();
    id(await act(sql, you, ann, coins(100)));
    const take = id(await act(sql, you, ann, { do: "take", thing: { kind: "coins", n: 50 } } as Act, T0 + 1));
    const back = id(await undo(sql, you, take, T0 + 2));
    const row = (await accountStory(sql, ann, you, null, T0 + 3))!.rows.find((r) => r.id === back)!;
    expect(row.button).toHaveProperty("no");
  });
});
