import { describe, expect, it } from "vitest";
import { type ControlAct as Act, CONTROL_GIFTS, TRADES, bossCrateOf, copyHold, mulberry32, smileyExpression } from "@chessroyale/core";
import { createGuest, ensureSchema, getUser, signInWithIdentity, stmt, type Sql, type Stmt } from "../src/accounts.ts";
import { deleteAccount } from "../src/account-data.ts";
import { openBossCrate } from "../src/boss-tokens.ts";
import { catalog } from "../src/control-catalog.ts";
import { CONTROL_LINES, decideWaiting, doAct, previewAct, previewUndo, readAct, undoAct, waitingForYou, type Actor, type Done } from "../src/control-acts.ts";
import { accountStory } from "../src/control-story.ts";
import { takeCoins } from "../src/payments-admin.ts";
import { applyOp, leg, ledgerAccount, ledgerMismatches, moveCopiesStatements, newId } from "../src/ledger.ts";
import { deleteLockerItems, lockerState, openCrate } from "../src/locker.ts";
import { applySpend, coinSplit } from "../src/purchases.ts";
import { memoryDb } from "./memory-db.ts";

/**
 * The Control Room's gifts and takes (control-acts.ts): each happens once however often it's tapped, is marked as given, is in a log nothing can
 * change, can be undone whatever the player did with it since, and stops at a day's limits. The ledger agrees with every balance after each test.
 */
const T0 = Date.UTC(2027, 0, 1, 12);
const DAY = 86_400_000;
const you: Actor = { by: "admin:boss@example.com" };
const claude: Actor = { by: "claude" };

async function world() {
  const { sql, db } = memoryDb();
  await ensureSchema(sql);
  const player = async (email: string) => (await signInWithIdentity(sql, (await createGuest(sql, T0 - DAY, "Player")).user, "email", email, {}, T0 - DAY)).id;
  return { sql, db, ann: await player("ann@example.com"), bob: await player("bob@example.com"), player };
}
let taps = 0;
const tap = () => `request-${++taps}`;
/** Looks, then does, as the page does. */
async function act(sql: Sql, who: Actor, user: string, a: Act, now = T0, request = tap()): Promise<Done> {
  const look = await previewAct(sql, who, user, a, now);
  if (!look.ok) return look;
  return doAct(sql, who, user, { request, act: a, why: "a test of it", look: look.look }, now);
}
async function undo(sql: Sql, who: Actor, id: string, now = T0 + 1): Promise<Done> {
  const look = await previewUndo(sql, who, id, now);
  return look.ok ? undoAct(sql, who, id, { request: tap(), why: "given by mistake", look: look.look }, now) : look;
}
const idOf = (d: Done): string => {
  if (!d.ok || !("id" in d)) throw new Error(`not done: ${JSON.stringify(d)}`);
  return d.id;
};
const hat: Act = { do: "give", thing: { kind: "item", id: "santa-hat", color: "red" } };
const SHOP_ITEM = catalog().find((e) => e.found.kind === "board")!.found.id;
const coins = (n: number): Act => ({ do: "give", thing: { kind: "coins", n } });
const items = async (sql: Sql, user: string) => (await lockerState(sql, user)).items;
const count = async (sql: Sql, table: string) => (await sql.first<{ n: number }>(`SELECT COUNT(*) AS n FROM ${table}`))!.n;
const agrees = async (sql: Sql, ...users: string[]) => {
  for (const u of users) expect(await ledgerMismatches(sql, u)).toEqual([]);
};
/** A copy handed to someone else, as a trade's move leaves it. */
async function trade(sql: Sql, from: string, to: string, item: string, now: number) {
  const { moveCopiesStatements, newId } = await import("../src/ledger.ts");
  const [a, b] = [(await ledgerAccount(sql, from))!, (await ledgerAccount(sql, to))!];
  await sql.batch(moveCopiesStatements({ id: `trade:${item}:1`, reason: "trade", source: "t1", now, when: { sql: "1", params: [] }, also: () => [] }, [a, b], [{ item, from, to }], newId(9)));
}

describe("twice at once", () => {
  it("one tap sent twice, one after the other or together, gives one thing and answers the same line", async () => {
    const { sql, ann } = await world();
    const look = await previewAct(sql, you, ann, hat, T0);
    if (!look.ok) throw new Error(look.message);
    expect(look).toMatchObject({ says: ["They get Red Santa Hat (100% purity).", "It can't be traded."], asks: "tap" });
    const form = { request: tap(), act: hat, why: "a lost hat", look: look.look };
    const both = await Promise.all([doAct(sql, you, ann, form, T0), doAct(sql, you, ann, form, T0)]);
    const third = await doAct(sql, you, ann, form, T0 + 5_000);
    expect(both.map((d) => d.ok && "says" in d && d.says)).toEqual(["Gave Red Santa Hat (100% purity).", "Gave Red Santa Hat (100% purity)."]);
    expect(third).toMatchObject({ ok: true, again: true });
    expect(await items(sql, ann)).toHaveLength(1);
    expect([await count(sql, "control_log"), await count(sql, "control_why")]).toEqual([1, 1]);
    await agrees(sql, ann);
  });

  it("two undos of one gift from two screens take one thing back", async () => {
    const { sql, ann } = await world();
    const id = idOf(await act(sql, you, ann, coins(300)));
    await act(sql, you, ann, coins(300));
    const look = await previewUndo(sql, you, id, T0 + 1);
    if (!look.ok) throw new Error(look.message);
    const form = () => ({ request: tap(), why: "by mistake", look: look.look });
    const done = await Promise.all([undoAct(sql, you, id, form(), T0 + 1), undoAct(sql, you, id, form(), T0 + 1)]);
    expect(done.filter((d) => d.ok)).toHaveLength(1);
    expect(done.find((d) => !d.ok)).toMatchObject({ message: CONTROL_LINES.undoneAlready });
    expect((await coinSplit(sql, ann)).coins).toBe(300);
    await agrees(sql, ann);
  });

  it("a lost item put back from two screens comes back once, as it was, and can be deleted and put back again", async () => {
    const { sql, ann } = await world();
    const gift = idOf(await act(sql, you, ann, { do: "give", thing: { kind: "item", id: "present", color: "cobalt", color2: "pearl", purity: 92.5 }, tradeable: true }));
    const was = (await sql.first<Record<string, unknown>>("SELECT * FROM items"))!;
    await sql.run("INSERT INTO etchings (id, item_id, etching, slot, tier, count, moves, checks, made_at) VALUES ('e1', ?, 'captures', 0, 'bronze', 7, 2, 1, 5)", was.id);
    await sql.run("INSERT INTO etching_games (etching_id, game, user_id, at, count, moves, checks) VALUES ('e1', 'g1', ?, 6, 3, 1, 1)", ann);
    await deleteLockerItems(sql, ann, [was.id], false, T0 + 10);
    expect(await items(sql, ann)).toEqual([]);
    const back: Act = { do: "putBack", op: `delete:${String(was.id)}` };
    const look = await previewAct(sql, you, ann, back, T0 + 20);
    if (!look.ok) throw new Error(look.message);
    expect(look.says).toEqual(["They get back Cobalt and Pearl Present (92.5% purity).", "Its etching comes back with it."]);
    const form = () => ({ request: tap(), act: back, why: "deleted by mistake", look: look.look });
    const done = await Promise.all([doAct(sql, you, ann, form(), T0 + 20), doAct(sql, you, ann, form(), T0 + 20)]);
    expect(done.filter((d) => d.ok)).toHaveLength(1);
    expect(done.find((d) => !d.ok)).toMatchObject({ message: CONTROL_LINES.backAlready });
    const now = (await sql.all<Record<string, unknown>>("SELECT * FROM items"))[0]!;
    expect({ ...now, id: null }).toEqual({ ...was, id: null });
    expect(now.id).not.toBe(was.id);
    expect(await sql.all("SELECT item_id, count, moves, checks FROM etchings")).toEqual([{ item_id: now.id, count: 10, moves: 3, checks: 2 }]);
    await deleteLockerItems(sql, ann, [now.id], false, T0 + 30);
    expect(await items(sql, ann)).toEqual([]);
    expect(await act(sql, you, ann, { do: "putBack", op: `delete:${String(now.id)}` }, T0 + 40)).toMatchObject({ ok: true });
    expect(await undo(sql, you, gift, T0 + 50)).toEqual({ ok: false, message: "They deleted it already, so there's nothing to take back." });
    await agrees(sql, ann);
  });
});

describe("undoing a gift the player used", () => {
  it("a worn one comes off and goes, and can be put back", async () => {
    const { sql, ann } = await world();
    const id = idOf(await act(sql, you, ann, hat));
    const [it] = await items(sql, ann);
    await sql.run("INSERT INTO equipped_items (user_id, slot, item_id) VALUES (?, 'head', ?)", ann, it!.id);
    const look = await previewUndo(sql, you, id, T0 + 1);
    expect(look).toMatchObject({ says: ["They lose Red Santa Hat (100% purity).", "They have it on now, so it comes off."] });
    const undone = idOf(await undo(sql, you, id));
    expect([await count(sql, "items"), await count(sql, "equipped_items")]).toEqual([0, 0]);
    expect(await undo(sql, you, undone)).toEqual({ ok: false, message: CONTROL_LINES.noUndo });
    expect(await act(sql, you, ann, { do: "putBack", op: undone })).toMatchObject({ ok: true, says: "Put back Red Santa Hat (100% purity)." });
    await agrees(sql, ann);
  });

  it("one already traded stays with who has it", async () => {
    const { sql, ann, bob } = await world();
    const id = idOf(await act(sql, you, ann, { ...hat, tradeable: true } as Act));
    const [it] = await items(sql, ann);
    await trade(sql, ann, bob, it!.id, T0 + 1);
    expect(await items(sql, bob)).toHaveLength(1);
    expect(await undo(sql, you, id, T0 + 2)).toEqual({
      ok: false,
      message: "They traded the Red Santa Hat away, and it stays with the player who has it now. The trade can be reversed on its own page.",
    });
    expect(await items(sql, bob)).toHaveLength(1);
    await agrees(sql, ann, bob);
  });

  it("one in an open trade leaves it, and one traded as the undo runs stays where it went", async () => {
    const { sql, ann, bob } = await world();
    const id = idOf(await act(sql, you, ann, { ...hat, tradeable: true } as Act));
    const [it] = await items(sql, ann);
    const cols = await sql.all<{ name: string; notnull: number; dflt_value: unknown; type: string }>("PRAGMA table_info(trades)");
    const row: Record<string, unknown> = Object.fromEntries(cols.filter((c) => c.notnull && c.dflt_value === null).map((c) => [c.name, /INT/.test(c.type) ? T0 : "x"]));
    Object.assign(row, { id: "t1", status: "open", updated_at: T0 }, "a_id" in row ? { a_id: ann, b_id: bob } : {});
    await sql.run(`INSERT INTO trades (${Object.keys(row).join(", ")}) VALUES (${Object.keys(row).map(() => "?").join(", ")})`, ...Object.values(row));
    await sql.run("INSERT INTO trade_items (trade_id, item_id, from_user, def, color) VALUES ('t1', ?, ?, 'santa-hat', 'red')", it!.id, ann);
    const look = await previewUndo(sql, you, id, T0 + 1);
    if (!look.ok) throw new Error(look.message);
    expect(look.says).toContain("It comes out of the trade they have open.");
    // (The trade goes through after the look and before the write.)
    const slow: Sql = { ...sql, batch: async (s: readonly Stmt[]) => (await trade(sql, ann, bob, it!.id, T0 + 2), sql.batch(s)) };
    const raced = await undoAct(slow, you, id, { request: tap(), why: "by mistake", look: look.look }, T0 + 3);
    expect(raced).toMatchObject({ ok: false });
    expect(await items(sql, bob)).toHaveLength(1);
    expect(await count(sql, "trade_items")).toBe(1);
    await agrees(sql, ann, bob);
  });

  it("one etched since isn't undone, and Take still takes it, out of any open trade", async () => {
    const { sql, ann } = await world();
    const id = idOf(await act(sql, you, ann, hat));
    const [it] = await items(sql, ann);
    await sql.run("UPDATE items SET forged_at = ? WHERE id = ?", T0 + 1, it!.id);
    expect(await undo(sql, you, id, T0 + 2)).toMatchObject({ ok: false, message: expect.stringContaining("used a Forge") });
    expect(await act(sql, you, ann, { do: "take", thing: { kind: "item", id: it!.id } }, T0 + 3)).toMatchObject({ ok: true });
    expect(await items(sql, ann)).toEqual([]);
    await agrees(sql, ann);
  });

  it("coins already spent: what's left of them comes back, never one they bought", async () => {
    const { sql, ann } = await world();
    const me = (await ledgerAccount(sql, ann))!;
    await sql.run("INSERT INTO purchases (session_id, user_id, pack, coins, cents, status, created_at, paid_at, remaining, ref) VALUES ('s1', ?, 'coins-200', 200, 199, 'paid', ?, ?, 0, 'r1')", ann, T0, T0);
    await applyOp(sql, me, { id: "test:buy", reason: "purchase", now: T0, legs: [leg.coins(ann, 200), leg.purchase(ann, "r1", 200)] });
    const id = idOf(await act(sql, you, ann, coins(500)));
    expect(await coinSplit(sql, ann)).toEqual({ coins: 700, bought: 200, earned: 500 });
    expect(await applySpend(sql, me, 300, (spend) => ({ id: "test:spend", reason: "shop", now: T0 + 1, when: spend.when, legs: spend.legs }))).toBe("applied");
    expect(await previewUndo(sql, you, id, T0 + 2)).toMatchObject({ says: ["They lose 200 coins.", "They used the rest of the 500 coins."] });
    expect(await undo(sql, you, id)).toMatchObject({ ok: true });
    expect(await coinSplit(sql, ann)).toEqual({ coins: 200, bought: 200, earned: 0 });
    expect(await act(sql, you, ann, { do: "take", thing: { kind: "coins", n: 50 } })).toEqual({
      ok: false,
      message: "They have 0 earned coins, so 50 coins can't be taken. The 200 coins they bought can only be taken on the payments page.",
    });
    await agrees(sql, ann);
  });

  it("crates already opened stay opened; the rest go", async () => {
    const { sql, ann } = await world();
    const crate = bossCrateOf("tiger")!.id;
    const id = idOf(await act(sql, you, ann, { do: "give", thing: { kind: "crate", id: crate, n: 3 } }));
    await openBossCrate(sql, ann, crate, T0 + 1);
    const look = await previewUndo(sql, you, id, T0 + 2);
    expect(look).toMatchObject({ says: ["They lose 2 Babur's Boss Crates (given, its items can't be traded).", "They opened the rest of the 3 Babur's Boss Crates (given, its items can't be traded)."] });
    expect(await undo(sql, you, id, T0 + 2)).toMatchObject({ ok: true });
    expect(await count(sql, "boss_crates")).toBe(0);
    expect((await items(sql, ann)).length).toBeGreaterThan(0);
    await agrees(sql, ann);
  });
});

describe("a deleted account", () => {
  it("nothing more is given or undone, and its log names nobody, for good", async () => {
    const { sql, ann } = await world();
    const id = idOf(await act(sql, you, ann, hat));
    await act(sql, claude, ann, { do: "take", thing: { kind: "item", id: (await items(sql, ann))[0]!.id } });
    await deleteLockerItems(sql, ann, [(await items(sql, ann))[0]!.id], false, T0 + 1);
    const look = await previewAct(sql, you, ann, hat, T0);
    await deleteAccount(sql, (await getUser(sql, ann))!, T0 + 10);
    expect(await doAct(sql, you, ann, { request: tap(), act: hat, why: "a lost hat", look: look.ok && look.look }, T0 + 11)).toEqual({ ok: false, message: CONTROL_LINES.gone });
    expect(await undo(sql, you, id)).toEqual({ ok: false, message: "That account was deleted, so nothing is left to undo." });
    expect([await count(sql, "control_log"), await count(sql, "control_why"), await count(sql, "control_waiting"), await count(sql, "items_gone")]).toEqual([1, 0, 0, 0]);
    for (const row of await sql.all("SELECT * FROM control_log")) expect(JSON.stringify(row)).not.toMatch(new RegExp(`${ann}|ann@|Player`));
    expect(await sql.all("SELECT * FROM ledger_accounts WHERE user_id = ?", ann)).toEqual([]);
  });

  it("deleted between the look and the write: nothing is written", async () => {
    const { sql, ann } = await world();
    const look = await previewAct(sql, you, ann, hat, T0);
    const slow: Sql = { ...sql, batch: async (s: readonly Stmt[]) => (await deleteAccount(sql, (await getUser(sql, ann))!, T0), sql.batch(s)) };
    expect(await doAct(slow, you, ann, { request: tap(), act: hat, why: "a lost hat", look: look.ok && look.look }, T0)).toMatchObject({ ok: false });
    expect([await count(sql, "items"), await count(sql, "control_log"), await count(sql, "control_why")]).toEqual([0, 0, 0]);
  });

  it("a closed one gets nothing, and what it has can still be taken", async () => {
    const { sql, ann } = await world();
    await act(sql, you, ann, hat);
    const [it] = await items(sql, ann);
    await sql.run("UPDATE users SET closed_at = ? WHERE id = ?", T0, ann);
    expect(await act(sql, you, ann, hat)).toEqual({ ok: false, message: CONTROL_LINES.closed });
    expect(await act(sql, you, ann, { do: "take", thing: { kind: "item", id: it!.id } })).toMatchObject({ ok: true });
  });
});

describe("a day's limits", () => {
  it("an admin past one is asked once more, which the log keeps; 24 hours later it starts fresh", async () => {
    const { sql, ann } = await world();
    expect(await act(sql, you, ann, coins(CONTROL_GIFTS.you.coins))).toMatchObject({ ok: true });
    expect(await act(sql, you, ann, coins(1))).toEqual({ ok: false, message: "That's more than 50,000 coins in 24 hours. Give it anyway?", over: true });
    expect(await act(sql, { ...you, past: true } as Actor, ann, coins(1))).toMatchObject({ ok: true, tell: expect.stringContaining("past the day's limit") });
    expect(await sql.all("SELECT coins, past FROM control_log ORDER BY rowid")).toEqual([{ coins: 50_000, past: 0 }, { coins: 1, past: 1 }]);
    expect(await act(sql, you, ann, coins(1), T0 + DAY)).toMatchObject({ ok: true });
    await agrees(sql, ann);
  });

  it("two gifts at once can't both fit under one", async () => {
    const { sql, ann, bob } = await world();
    const big = coins(30_000);
    const looks = await Promise.all([ann, bob].map((u) => previewAct(sql, you, u, big, T0)));
    const done = await Promise.all([ann, bob].map((u, i) => doAct(sql, you, u, { request: tap(), act: big, why: "a big prize", look: (looks[i] as { look: string }).look }, T0)));
    expect(done.filter((d) => d.ok)).toHaveLength(1);
    expect((await coinSplit(sql, ann)).coins + (await coinSplit(sql, bob)).coins).toBe(30_000);
  });

  it("Claude gives up to its own, an undone gift still counts, and past it or for anything bigger it waits for a yes", async () => {
    const { sql, ann, bob } = await world();
    const first = idOf(await act(sql, claude, ann, coins(CONTROL_GIFTS.claude.coinsEach)));
    expect(await act(sql, claude, ann, coins(1))).toMatchObject({ ok: true, waiting: expect.any(String) });
    expect(await undo(sql, claude, first)).toMatchObject({ ok: true });
    expect(await act(sql, claude, ann, coins(1))).toMatchObject({ waiting: expect.any(String) });
    expect(await act(sql, claude, bob, coins(CONTROL_GIFTS.claude.coinsEach))).toMatchObject({ id: expect.any(String) });
    for (const a of [{ ...hat, tradeable: true } as Act, { do: "take", thing: { kind: "coins", n: 1 } } as Act]) expect(await act(sql, claude, bob, a)).toMatchObject({ waiting: expect.any(String) });
    const yours = idOf(await act(sql, you, bob, hat));
    expect(await undo(sql, claude, yours)).toMatchObject({ waiting: expect.any(String) });
    // (`past` is an admin's: one sent for Claude changes nothing.)
    expect(await act(sql, { by: "claude", past: true } as never, ann, coins(1))).toMatchObject({ waiting: expect.any(String) });
    expect([(await coinSplit(sql, ann)).coins, (await coinSplit(sql, bob)).coins]).toEqual([0, 500]);
    await agrees(sql, ann, bob);
  });

  it("a program by any other name gets no more than Claude does", async () => {
    const { sql, ann } = await world();
    for (const by of ["helper", "", "Admin:boss@example.com"]) {
      expect(await previewAct(sql, { by, past: true }, ann, coins(5_000), T0), by).toMatchObject({ asks: "yes", today: { coins: { max: CONTROL_GIFTS.claude.coins } } });
      expect(await act(sql, { by, past: true }, ann, { do: "take", thing: { kind: "coins", n: 1 } }), by).not.toHaveProperty("id");
    }
    expect((await coinSplit(sql, ann)).coins).toBe(0);
  });

  it("the last 24 hours count, so midnight starts nothing over", async () => {
    const { sql, ann } = await world();
    const late = Date.UTC(2027, 0, 1, 23, 59);
    await act(sql, you, ann, coins(50_000), late);
    expect(await act(sql, you, ann, coins(1), late + 120_000)).toMatchObject({ ok: false, over: true });
    expect(await act(sql, you, ann, coins(1), late + DAY)).toMatchObject({ ok: true });
  });

  it("two of Claude's gifts at once stay under its limit, whatever it sends", async () => {
    for (const who of [claude, { by: "claude", past: true }]) {
      const { sql, ann, bob } = await world();
      const plan = async () => ({ request: tap(), act: coins(500), why: "a test of it", look: ((await previewAct(sql, who, bob, coins(500), T0)) as { look: string }).look });
      idOf(await act(sql, who, ann, coins(400)));
      const forms = [await plan(), await plan()];
      await Promise.all(forms.map((f) => doAct(sql, who, bob, f, T0)));
      expect((await coinSplit(sql, bob)).coins).toBe(500);
    }
  });

  it("a request that waited is never done by sending it again: not while it waits, nor after a no", async () => {
    const { sql, ann } = await world();
    idOf(await act(sql, claude, ann, coins(500)));
    const look = await previewAct(sql, claude, ann, coins(400), T0);
    const form = { request: "same-request", act: coins(400), why: "a test of it", look: look.ok ? look.look : "" };
    for (const at of [T0, T0 + 2 * DAY]) expect(await doAct(sql, claude, ann, form, at)).toMatchObject({ waiting: "same-request" });
    expect(await waitingForYou(sql, you, T0 + 2 * DAY)).toHaveLength(1);
    expect(await decideWaiting(sql, you, "same-request", { yes: false, look: "" }, T0 + 2 * DAY)).toEqual({ ok: true, no: true });
    for (const at of [T0 + 2 * DAY, T0 + 99 * DAY]) expect(await doAct(sql, claude, ann, form, at)).toEqual({ ok: false, message: CONTROL_LINES.decided });
    expect(await waitingForYou(sql, you, T0 + 2 * DAY)).toEqual([]);
    expect((await coinSplit(sql, ann)).coins).toBe(500);
  });

  it("only so much waits at once", async () => {
    const { sql, ann } = await world();
    for (let i = 0; i < CONTROL_GIFTS.waitingMax; i++) expect(await act(sql, claude, ann, coins(5_000))).toMatchObject({ ok: true });
    expect(await act(sql, claude, ann, coins(5_000))).toEqual({ ok: false, message: CONTROL_LINES.waitingFull });
  });
});

describe("what waits for a yes", () => {
  it("a yes does it once, as the admin's; a no leaves everything; neither can be changed after", async () => {
    const { sql, ann } = await world();
    await act(sql, claude, ann, coins(2_000));
    await act(sql, claude, ann, coins(3_000));
    const [a, b] = await waitingForYou(sql, you, T0);
    expect(a).toMatchObject({ by: "Claude", player: { id: ann }, why: "a test of it", preview: { asks: "tap", says: expect.arrayContaining(["They get 2,000 coins."]) } });
    const look = (w: typeof a) => (w!.preview as { look: string }).look;
    expect(await decideWaiting(sql, claude, a!.id, { yes: true, look: look(a) }, T0)).toMatchObject({ ok: false });
    const yes = () => decideWaiting(sql, you, a!.id, { yes: true, look: look(a) }, T0 + 1);
    expect((await Promise.all([yes(), yes()])).every((d) => d.ok)).toBe(true);
    expect(await decideWaiting(sql, you, a!.id, { yes: false, look: "" }, T0 + 2)).toEqual({ ok: false, message: CONTROL_LINES.decided });
    expect(await decideWaiting(sql, you, b!.id, { yes: false, look: "" }, T0 + 3)).toEqual({ ok: true, no: true });
    expect(await decideWaiting(sql, you, b!.id, { yes: true, look: look(b) }, T0 + 4)).toEqual({ ok: false, message: CONTROL_LINES.decided });
    expect(await waitingForYou(sql, you, T0 + 5)).toEqual([]);
    expect((await coinSplit(sql, ann)).coins).toBe(2_000);
    expect(await sql.all("SELECT by, asked FROM control_log")).toEqual([{ by: you.by, asked: "claude" }]);
    await agrees(sql, ann);
  });
});

describe("what's given is marked", () => {
  it("an item says it was given and never trades, unless ticked; a given crate's items are the same", async () => {
    const { sql, ann } = await world();
    await act(sql, you, ann, hat);
    await act(sql, you, ann, { ...hat, tradeable: true } as Act);
    const rows = await sql.all<{ id: string; def: string; crate: string; no_trade: number | null; created_at: number }>("SELECT id, def, crate, no_trade, created_at FROM items ORDER BY rowid");
    expect(rows.map((r) => [r.crate, r.no_trade])).toEqual([["gift", 1], ["gift", null]]);
    const hold = (r: (typeof rows)[number]) => copyHold({ id: r.id, def: r.def, crate: r.crate, createdAt: r.created_at, gotAt: null, noTrade: r.no_trade === 1 }, []);
    expect(rows.map(hold)).toEqual([{ at: null, why: "gift" }, { at: 0, why: null }]);
    expect(TRADES.lockedCrates).not.toContain("gift");
  });

  it("crates: an ordinary one opens first, then a given one, its bonus crate's item locked too", async () => {
    const { sql, ann } = await world();
    const me = (await ledgerAccount(sql, ann))!;
    await applyOp(sql, me, { id: "test:stock", reason: "test", now: T0, legs: [leg.seriesCrates(ann, "winter-1", 1), leg.keys(ann, 3)] });
    await act(sql, you, ann, { do: "give", thing: { kind: "crate", id: "winter-1", n: 1 } });
    await act(sql, you, ann, { do: "give", thing: { kind: "crate", id: "winter-1", n: 1 }, tradeable: true });
    const open = (i: number) => openCrate(sql, ann, "winter-1", {}, T0 + i, false, tap(), { rng: mulberry32(i), bonus: { force: "winter-1" } as never });
    // (Its reveal is told too, so it can say "Not tradeable".)
    for (const i of [1, 2, 3]) {
      const got = await open(i);
      expect(got.ok && [got.noTrade, got.opened?.noTrade]).toEqual(i === 3 ? [true, true] : [undefined, undefined]);
    }
    const rows = await sql.all<{ at: number; no_trade: number | null }>("SELECT created_at - ? AS at, no_trade FROM items ORDER BY created_at", T0);
    expect([...new Set(rows.filter((r) => r.no_trade === null).map((r) => r.at))]).toEqual([1, 2]);
    expect([...new Set(rows.filter((r) => r.no_trade === 1).map((r) => r.at))]).toEqual([3]);
    await agrees(sql, ann);
  });

  it("every kind of thing goes in and comes back out", async () => {
    const { sql, ann } = await world();
    const gifts: Act[] = [
      { do: "give", thing: { kind: "shop", id: "board-cranberry" } },
      { do: "give", thing: { kind: "champion", id: "ninja", chroma: "opal" } },
      { do: "give", thing: { kind: "tokens", id: "clown", n: 4 } },
      { do: "give", thing: { kind: "keys", n: 2 } },
      { do: "give", thing: { kind: "crate", id: "winter-1", n: 2 } },
      { do: "give", thing: { kind: "crate", id: "boss-bramble", n: 2 } },
      coins(40),
      { do: "give", thing: { kind: "item", id: "smiley-face", face: "wink" } },
    ];
    const ids: string[] = [];
    for (const g of gifts) ids.push(idOf(await act(sql, you, ann, g)));
    expect(smileyExpression((await items(sql, ann))[0]!)!.id).toBe("wink");
    for (const g of gifts.slice(0, 2)) expect(await act(sql, you, ann, g)).toMatchObject({ ok: false, message: expect.stringContaining("already") });
    await sql.run("INSERT INTO equipped (user_id, slot, item_id) VALUES (?, 'board', 'board-cranberry'), (?, 'board_b', 'board-cranberry')", ann, ann);
    await sql.run("INSERT INTO champion_on (user_id, champion, chroma, colors) VALUES (?, 'ninja', 'opal', 'primary')", ann);
    await agrees(sql, ann);
    for (const id of ids) expect(await undo(sql, you, id)).toMatchObject({ ok: true });
    for (const t of ["items", "inventory", "champions", "champion_on", "boss_crates"]) expect(await count(sql, t), t).toBe(0);
    expect(await sql.all("SELECT slot, item_id FROM equipped")).toEqual([{ slot: "board_b", item_id: "none" }]);
    // (And each undo put back again, and a take undone as a whole.)
    for (const r of await sql.all<{ op_id: string }>("SELECT DISTINCT op_id FROM ledger WHERE reason = 'gift-undone'")) expect(await act(sql, you, ann, { do: "putBack", op: r.op_id })).toMatchObject({ ok: true });
    const takes: Act[] = [
      { do: "take", thing: { kind: "crate", id: "boss-bramble", n: 2 } },
      { do: "take", thing: { kind: "crate", id: "winter-1", n: 2 } },
      { do: "take", thing: { kind: "tokens", id: "clown", n: 4 } },
      { do: "take", thing: { kind: "keys", n: 2 } },
      { do: "take", thing: { kind: "coins", n: 40 } },
      { do: "take", thing: { kind: "champion", id: "ninja", chroma: "opal" } },
    ];
    for (const t of takes) {
      const id = idOf(await act(sql, you, ann, t));
      expect(await act(sql, you, ann, t)).toMatchObject({ ok: false });
      expect(await undo(sql, you, id)).toMatchObject({ ok: true });
      expect(await undo(sql, you, id)).toEqual({ ok: false, message: CONTROL_LINES.undoneAlready });
    }
    await agrees(sql, ann);
  });
});

describe("the log and what's let in", () => {
  it("nothing edits or deletes the log, nor a reason while its account is there", async () => {
    const { sql, ann } = await world();
    idOf(await act(sql, you, ann, hat));
    for (const q of ["UPDATE control_log SET says = 'x'", "DELETE FROM control_log", "UPDATE control_why SET why = 'x'", "DELETE FROM control_why"]) await expect(sql.batch([stmt(q)]), q).rejects.toThrow(/append-only/);
  });

  it("does only what was shown", async () => {
    const { sql, ann } = await world();
    await act(sql, you, ann, coins(100));
    const take: Act = { do: "take", thing: { kind: "crate", id: "winter-1", n: 1 } };
    expect(await act(sql, you, ann, take)).toEqual({ ok: false, message: "They have none, so 1 Winter Crate can't be taken." });
    const wrong = await doAct(sql, you, ann, { request: tap(), act: coins(100), why: "a test of it", look: "0000" }, T0);
    expect(wrong).toMatchObject({ ok: false, message: CONTROL_LINES.changed, now: { says: expect.arrayContaining(["They get 100 coins."]) } });
    expect(await doAct(sql, you, ann, { request: tap(), act: coins(100), why: " a ", look: "" }, T0)).toEqual({ ok: false, message: CONTROL_LINES.why });
    expect(await doAct(sql, you, ann, { request: "no", act: coins(100), why: "a test of it", look: "" }, T0)).toEqual({ ok: false, message: CONTROL_LINES.stale });
    expect((await coinSplit(sql, ann)).coins).toBe(100);
  });

  it("refuses anything that isn't a real thing in a real amount", () => {
    const give = (thing: unknown, tradeable?: unknown) => readAct({ do: "give", thing, tradeable });
    for (const bad of [
      null,
      "give",
      { do: "ban" },
      { do: "putBack", op: 5 },
      { do: "take", thing: { kind: "shop", id: "king-storm" } },
      { do: "undo", id: "" },
    ])
      expect(readAct(bad), JSON.stringify(bad)).toBeNull();
    for (const bad of [
      { kind: "coins", n: -5 },
      { kind: "coins", n: 1.5 },
      { kind: "coins", n: "5" },
      { kind: "coins", n: 1e9 },
      { kind: "keys", n: 0 },
      { kind: "xp", n: 5 },
      { kind: "crate", id: "gift:winter-1", n: 1 },
      { kind: "item", id: "nothing" },
      { kind: "item", id: "santa-hat", color: "rainbow" },
      { kind: "item", id: "santa-hat", color2: "red" },
      { kind: "item", id: "santa-hat", purity: 101 },
      { kind: "item", id: "santa-hat", face: "wink" },
      { kind: "shop", id: "king-holy" },
      { kind: "champion", id: "nobody", chroma: "red" },
      { kind: "champion", id: "ninja", chroma: "beige" },
    ])
      expect(give(bad), JSON.stringify(bad)).toBeNull();
    // (Never tradeable, whatever's ticked; and only what's known is kept.)
    expect(give({ kind: "item", id: "moon-ride-hunchess", extra: 1 }, true)).toEqual({ do: "give", thing: { kind: "item", id: "moon-ride-hunchess" } });
    expect(give({ kind: "item", id: "puddles-mower", color: "galaxy" }, true)).toBeTruthy();
  });
});

/** The review of Jan 1: each of these went wrong before it. */
describe("only what we gave comes back out", () => {
  const give = (thing: unknown, tradeable?: true) => ({ do: "give", thing, ...(tradeable ? { tradeable } : {}) }) as Act;
  const wear = (sql: Sql, u: string, slot: string, item: string) => sql.run("INSERT INTO equipped_items (user_id, slot, item_id) VALUES (?, ?, ?)", u, slot, item);

  it("taking or undoing one item leaves everything else worn", async () => {
    const { sql, ann } = await world();
    const gift = idOf(await act(sql, you, ann, hat));
    const given = (await sql.first<{ id: string }>("SELECT id FROM items"))!.id;
    await applyOp(sql, (await ledgerAccount(sql, ann))!, { id: "own:1", reason: "test", now: T0, legs: [leg.item(ann, { id: "own1", def: "present", color: "red", color2: "pearl", blemish: 0, seed: 1, fischer: false }, "winter-1", T0)] });
    await wear(sql, ann, "head", given);
    await wear(sql, ann, "hand", "own1");
    await undo(sql, you, gift, T0 + 1);
    expect(await sql.all("SELECT slot, item_id FROM equipped_items")).toEqual([{ slot: "hand", item_id: "own1" }]);
  });
  it("coins given, spent, then others earned: an undo takes none of the earned ones", async () => {
    const { sql, ann } = await world();
    const me = (await ledgerAccount(sql, ann))!;
    const gift = idOf(await act(sql, you, ann, coins(100)));
    await applySpend(sql, me, 100, (s) => ({ id: "spend:1", reason: "test", now: T0 + 1, when: s.when, legs: s.legs }));
    await applyOp(sql, me, { id: "play:1", reason: "play", now: T0 + 2, legs: [leg.coins(ann, 80)] });
    await undo(sql, you, gift, T0 + 3);
    expect((await coinSplit(sql, ann)).coins).toBe(80);
  });
  it("a tradeable crate given and opened, another won since: an undo leaves the won one", async () => {
    const { sql, ann } = await world();
    const me = (await ledgerAccount(sql, ann))!;
    const gift = idOf(await act(sql, you, ann, give({ kind: "crate", id: "winter-1", n: 1 }, true)));
    await applyOp(sql, me, { id: "open:x", reason: "crate open", now: T0 + 1, legs: [leg.seriesCrates(ann, "winter-1", -1)] });
    await applyOp(sql, me, { id: "level:x", reason: "level", now: T0 + 2, legs: [leg.seriesCrates(ann, "winter-1", 1)] });
    await undo(sql, you, gift, T0 + 3);
    expect((await sql.first<{ n: number }>("SELECT n FROM series_crates WHERE crate = 'winter-1'"))!.n).toBe(1);
  });
  it("coins given, then taken with Take: an undo of the gift takes no more", async () => {
    const { sql, ann } = await world();
    const me = (await ledgerAccount(sql, ann))!;
    await applyOp(sql, me, { id: "play:1", reason: "play", now: T0 - 2, legs: [leg.coins(ann, 500)] });
    const gift = idOf(await act(sql, you, ann, coins(100)));
    await act(sql, you, ann, { do: "take", thing: { kind: "coins", n: 100 } } as Act, T0 + 1);
    await undo(sql, you, gift, T0 + 2);
    expect((await coinSplit(sql, ann)).coins).toBe(500);
  });
  it("a champion given, taken, then bought: an undo of the gift leaves the bought one", async () => {
    const { sql, ann } = await world();
    const { giftChampions } = await import("../src/control-catalog.ts");
    const { CHROMAS } = await import("@chessroyale/core");
    const c = { kind: "champion", id: giftChampions()[0]!, chroma: CHROMAS[0]!.id };
    const gift = idOf(await act(sql, you, ann, give(c)));
    idOf(await act(sql, you, ann, { do: "take", thing: c } as Act, T0 + 1));
    await applyOp(sql, (await ledgerAccount(sql, ann))!, { id: "champion:1", reason: "champion", now: T0 + 2, legs: [leg.champion(ann, { champion: c.id, chroma: c.chroma as never }, T0 + 2)] });
    await undo(sql, you, gift, T0 + 3);
    expect(await sql.all("SELECT champion FROM champions")).toHaveLength(1);
  });
  it("a tradeable gift traded away and traded for again isn't undone", async () => {
    const { sql, ann, bob } = await world();
    const gift = idOf(await act(sql, you, ann, { ...hat, tradeable: true } as Act));
    const item = (await sql.first<{ id: string }>("SELECT id FROM items"))!.id;
    const [a, b] = [(await ledgerAccount(sql, ann))!, (await ledgerAccount(sql, bob))!];
    for (const [i, from, to] of [[1, ann, bob], [2, bob, ann]] as const)
      await sql.batch(moveCopiesStatements({ id: `trade:t:${i}`, reason: "trade", source: "t", now: T0 + i, when: { sql: "1", params: [] }, also: () => [] }, [a, b], [{ item, from, to }], newId(9)));
    await undo(sql, you, gift, T0 + 5);
    expect(await sql.all("SELECT id FROM items WHERE user_id = ?", ann)).toHaveLength(1);
  });
  it("coins given, some taken with Take and put back, some spent: an undo takes what's left of ours", async () => {
    const { sql, ann } = await world();
    const me = (await ledgerAccount(sql, ann))!;
    await applyOp(sql, me, { id: "play:1", reason: "play", now: T0 - 2, legs: [leg.coins(ann, 500)] });
    const gift = idOf(await act(sql, you, ann, coins(100)));
    const take = idOf(await act(sql, you, ann, { do: "take", thing: { kind: "coins", n: 60 } }, T0 + 1));
    expect(await previewUndo(sql, you, gift, T0 + 2)).toMatchObject({ says: ["They lose 40 coins.", "The rest of the 100 coins was used or taken already."] });
    await undo(sql, you, take, T0 + 3);
    expect(await previewUndo(sql, you, gift, T0 + 4)).toMatchObject({ says: ["They lose 100 coins."] });
  });
  it("coins given, then taken on the payments page: an undo of the gift takes no more", async () => {
    const { sql, ann } = await world();
    const me = (await ledgerAccount(sql, ann))!;
    await applyOp(sql, me, { id: "play:1", reason: "play", now: T0 - 2, legs: [leg.coins(ann, 500)] });
    const gift = idOf(await act(sql, you, ann, coins(100)));
    await takeCoins(sql, "boss@example.com", ann, { request: "take-form-0001", coins: "100", reason: "given by mistake" }, T0 + 1);
    expect((await coinSplit(sql, ann)).coins).toBe(500);
    expect(await undo(sql, you, gift, T0 + 2)).toMatchObject({ ok: false });
    expect((await coinSplit(sql, ann)).coins).toBe(500);
  });
  it("a spend between the undo's own two reads is caught too", async () => {
    const { sql, ann } = await world();
    const me = (await ledgerAccount(sql, ann))!;
    const gift = idOf(await act(sql, you, ann, coins(100)));
    const spend = (id: string, now: number) => applySpend(sql, me, 100, (p) => ({ id, reason: "test", now, when: p.when, legs: p.legs }));
    const look = await previewUndo(sql, you, gift, T0 + 1);
    if (!look.ok) throw new Error(look.message);
    await spend("spend:1", T0 + 1);
    await applyOp(sql, me, { id: "play:1", reason: "play", now: T0 + 2, legs: [leg.coins(ann, 500)] });
    // (Right before or right after the ledger's rows are read, whichever comes first.)
    for (const after of [false, true]) {
      let once = true;
      const late: Sql = {
        ...sql,
        all: async (q: string, ...p: never[]) => {
          const mine = once && q.includes("AS undoes");
          if (mine) once = false;
          if (mine && !after) await spend("spend:2", T0 + 3);
          const rows = await sql.all(q, ...p);
          if (mine && after) await spend("spend:3", T0 + 3);
          return rows as never;
        },
      };
      expect(await undoAct(late, you, gift, { request: tap(), why: "by mistake", look: look.look }, T0 + 3)).toMatchObject({ ok: false });
      expect((await coinSplit(sql, ann)).coins).toBe(after ? 300 : 400);
    }
  });
  it("spent and earned between the look and the undo: it's asked again, and takes none of the earned ones", async () => {
    const { sql, ann } = await world();
    const me = (await ledgerAccount(sql, ann))!;
    const gift = idOf(await act(sql, you, ann, coins(100)));
    const look = await previewUndo(sql, you, gift, T0 + 1);
    if (!look.ok) throw new Error(look.message);
    // (The balance is the same again by the time the undo writes, so only the ledger's own rows tell.)
    let once = true;
    const late: Sql = {
      ...sql,
      batch: async (s: Stmt[]) => {
        if (once) {
          once = false;
          await applySpend(sql, me, 100, (p) => ({ id: "spend:1", reason: "test", now: T0 + 1, when: p.when, legs: p.legs }));
          await applyOp(sql, me, { id: "play:1", reason: "play", now: T0 + 1, legs: [leg.coins(ann, 100)] });
        }
        return sql.batch(s);
      },
    };
    expect(await undoAct(late, you, gift, { request: tap(), why: "by mistake", look: look.look }, T0 + 1)).toMatchObject({ ok: false });
    expect((await coinSplit(sql, ann)).coins).toBe(100);
  });
  it("a board given, taken, then bought: an undo of the gift leaves the bought one", async () => {
    const { sql, ann } = await world();
    const board = { kind: "shop", id: SHOP_ITEM } as const;
    const gift = idOf(await act(sql, you, ann, { do: "give", thing: board }));
    await sql.batch([stmt("DELETE FROM inventory WHERE user_id = ?", ann)]);
    await sql.run("INSERT INTO inventory (user_id, item_id, acquired_at) VALUES (?, ?, ?)", ann, SHOP_ITEM, T0 + 2);
    expect(await undo(sql, you, gift, T0 + 3)).toMatchObject({ ok: false });
  });
  it("the story's Undo on an undone take isn't offered", async () => {
    const { sql, ann } = await world();
    idOf(await act(sql, you, ann, coins(100)));
    const take = idOf(await act(sql, you, ann, { do: "take", thing: { kind: "coins", n: 50 } } as Act, T0 + 1));
    const back = idOf(await undo(sql, you, take, T0 + 2));
    const row = (await accountStory(sql, ann, you, null, T0 + 3))!.rows.find((r) => r.id === back)!;
    expect(row.button).toHaveProperty("no");
  });
});

describe("coins they bought", () => {
  /** 500 bought, all of them taken on the payments page. */
  async function taken() {
    const w = await world();
    const me = (await ledgerAccount(w.sql, w.ann))!;
    await w.sql.run(
      "INSERT INTO purchases (session_id, ref, user_id, pack, coins, remaining, cents, tax_cents, status, created_at, paid_at) VALUES ('cs_1', 'ref-1', ?, 'p', 500, 0, 499, 0, 'paid', ?, ?)",
      w.ann, T0 - 9, T0 - 9,
    );
    await applyOp(w.sql, me, { id: "purchase:ref-1", reason: "purchase", now: T0 - 8, legs: [leg.coins(w.ann, 500), leg.purchase(w.ann, "ref-1", 500)] });
    await applyOp(w.sql, me, { id: "play:1", reason: "play", now: T0 - 7, legs: [leg.coins(w.ann, 30)] });
    await applySpend(w.sql, me, 200, (s) => ({ id: "admin-take:1", reason: "admin-take", now: T0 - 6, when: s.when, legs: s.legs }));
    expect(await coinSplit(w.sql, w.ann)).toEqual({ coins: 330, bought: 330, earned: 0 });
    return w;
  }
  const back: Act = { do: "putBack", op: "admin-take:1" };

  it("go back as bought, so they can be refunded as before, and an undo of that takes only the earned ones", async () => {
    const { sql, ann } = await taken();
    expect(await previewAct(sql, you, ann, back, T0)).toMatchObject({ says: ["They get back 200 coins.", "170 of them come back as bought coins, which can be refunded as before."] });
    const id = idOf(await act(sql, you, ann, back));
    expect(await coinSplit(sql, ann)).toEqual({ coins: 530, bought: 500, earned: 30 });
    await agrees(sql, ann);
    expect(await previewUndo(sql, you, id, T0 + 1)).toMatchObject({ says: ["They lose 30 coins.", "Bought coins stay theirs."] });
    await undo(sql, you, id);
    expect(await coinSplit(sql, ann)).toEqual({ coins: 500, bought: 500, earned: 0 });
    await agrees(sql, ann);
  });

  it("aren't put back once their purchase was refunded, nor by Claude, who isn't told why", async () => {
    const { sql, ann } = await taken();
    expect(await previewAct(sql, claude, ann, back, T0)).toEqual({ ok: false, message: CONTROL_LINES.onlyAdmin });
    expect(await previewAct(sql, claude, ann, { do: "take", thing: { kind: "coins", n: 50 } }, T0)).toEqual({ ok: false, message: CONTROL_LINES.onlyAdmin });
    const look = await previewAct(sql, you, ann, back, T0);
    await sql.run("UPDATE purchases SET status = 'part_refunded', refunded_cents = 100");
    expect(await doAct(sql, you, ann, { request: tap(), act: back, why: "taken by mistake", look: look.ok ? look.look : "" }, T0)).toEqual({ ok: false, message: CONTROL_LINES.boughtGone });
    expect((await coinSplit(sql, ann)).coins).toBe(330);
  });
});
