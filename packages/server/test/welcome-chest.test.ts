import { afterEach, describe, expect, it, vi } from "vitest";
import { CHEST_SLOTS, CHEST_TEXT, TUTORIAL, WELCOME_CHEST_ID, itemDef, mulberry32 } from "@chessroyale/core";
import { createGuest, createSession, ensureSchema, signInWithIdentity } from "../src/accounts.ts";
import { accountDownload, deleteAccount } from "../src/account-data.ts";
import { handleAccountApi } from "../src/api.ts";
import { cond, ledgerMismatches } from "../src/ledger.ts";
import { deleteLockerItems, lockerState } from "../src/locker.ts";
import { chestState, openWelcomeChest } from "../src/welcome-chest.ts";
import { finishTutorial, startTutorial } from "../src/tutorial.ts";
import { memoryDb } from "./memory-db.ts";

// (The tutorials' switch, off until they're out for players: on in the tests that turn it on.)
const tutorials = vi.hoisted(() => ({ live: false }));
vi.mock("@chessroyale/core", async (orig) => {
  const real = await orig<typeof import("@chessroyale/core")>();
  return {
    ...real,
    TUTORIAL: {
      ...real.TUTORIAL,
      get live() {
        return tutorials.live;
      },
    },
  };
});
afterEach(() => void (tutorials.live = false));

/** The Welcome Chest (Eric, Dec 23; welcome-chest.ts): once per account ever, on the server's word, a random item a slot, never tradeable. */
const T0 = Date.UTC(2026, 11, 23, 12, 0);
const EARNED = { earned: true };
const YES = cond("1");

async function account() {
  const { sql, db, d1 } = memoryDb();
  await ensureSchema(sql);
  const g = await createGuest(sql, T0, "Player");
  const user = await signInWithIdentity(sql, g.user, "email", "tester@example.com", {}, T0);
  return { sql, db, d1, id: user.id, user };
}

describe("opening it", () => {
  it("is refused until every part is finished, and gives nothing", async () => {
    const { sql, id } = await account();
    expect(await chestState(sql, id)).toBe(null);
    expect(await openWelcomeChest(sql, id, T0)).toEqual({ ok: false, message: CHEST_TEXT.locked });
    expect((await lockerState(sql, id)).items).toEqual([]);
  });

  it("waits once the fifth part is finished, not the fourth; the walk asking for its items never opens it", async () => {
    const { sql, id } = await account();
    const end = T0 + TUTORIAL.minPlaySec * 1000;
    for (const [n, part] of TUTORIAL.parts.entries()) {
      expect(await chestState(sql, id)).toBe(null);
      expect((await openWelcomeChest(sql, id, end)).ok, `after ${n} parts`).toBe(false);
      await startTutorial(sql, id, part, T0);
      await finishTutorial(sql, id, part, end);
    }
    expect(await chestState(sql, id)).toBe("ready");
    expect((await lockerState(sql, id, true)).chest).toBe("ready");
    // (An admin's alone while the tutorials are off; everyone's once they're live.)
    expect((await lockerState(sql, id)).chest).toBeUndefined();
    tutorials.live = true;
    expect((await lockerState(sql, id)).chest).toBe("ready");
    expect(await openWelcomeChest(sql, id, end, { seen: true })).toEqual({ ok: false, message: CHEST_TEXT.locked });
    expect(await chestState(sql, id)).toBe("ready");
    const r = await openWelcomeChest(sql, id, end);
    expect(r).toMatchObject({ ok: true, again: false });
    expect(await openWelcomeChest(sql, id, end, { seen: true })).toEqual({ ...r, again: true });
    expect((await lockerState(sql, id, true)).chest).toBe("opened");
  });

  it("gives an item a slot, none of them tradeable, and the ledger agrees", async () => {
    const { sql, id } = await account();
    expect(await chestState(sql, id, YES)).toBe("ready");
    const r = await openWelcomeChest(sql, id, T0, { ...EARNED, rng: mulberry32(3) });
    expect(r.ok && !r.again && r.items.map((i) => itemDef(i.def)!.slot)).toEqual(CHEST_SLOTS.map((s) => s.slot));
    const { items } = await lockerState(sql, id);
    expect(items).toHaveLength(CHEST_SLOTS.length);
    expect(items.every((i) => i.noTrade)).toBe(true);
    expect(await ledgerMismatches(sql, id)).toEqual([]);
    expect(await chestState(sql, id, YES)).toBe("opened");
  });

  it("opens once ever, under three tabs at once and after its items are deleted", async () => {
    const { sql, id } = await account();
    const all = await Promise.all([1, 2, 3].map(() => openWelcomeChest(sql, id, T0, EARNED)));
    const ids = all.map((r) => r.ok && r.items.map((i) => i.id));
    expect(all.filter((r) => r.ok && !r.again)).toHaveLength(1);
    expect(ids[1]).toEqual(ids[0]);
    expect(ids[2]).toEqual(ids[0]);
    expect((await lockerState(sql, id)).items).toHaveLength(CHEST_SLOTS.length);
    await deleteLockerItems(sql, id, ids[0], false, T0);
    expect(await openWelcomeChest(sql, id, T0 + 1, EARNED)).toEqual({ ok: true, items: [], again: true });
    expect((await lockerState(sql, id)).items).toEqual([]);
    expect(await chestState(sql, id, YES)).toBe("opened");
  });

  it("is in the account's download, and goes with the account", async () => {
    const { sql, db, id, user } = await account();
    await openWelcomeChest(sql, id, T0, EARNED);
    expect(JSON.stringify(await accountDownload(sql, user, T0))).toContain("welcome chest");
    await deleteAccount(sql, user, T0);
    expect(db.prepare("SELECT COUNT(*) AS n FROM items").get()).toEqual({ n: 0 });
  });
});

describe("POST /api/locker/open", () => {
  async function asPlayer() {
    const a = await account();
    const session = await createSession(a.sql, a.id, Date.now());
    const open = (env: object, body: object) =>
      handleAccountApi(
        new Request("https://x/api/locker/open", { method: "POST", headers: { cookie: `hc_session=${session}`, "content-type": "application/json" }, body: JSON.stringify({ crate: WELCOME_CHEST_ID, ...body }) }),
        { DB: a.d1, ...env } as never,
      );
    return { ...a, open };
  }

  it("isn't there while the tutorials are off, and a test's word counts on a test server", async () => {
    const { open } = await asPlayer();
    expect((await open({}, EARNED))!.status).toBe(404);
    expect((await open({ TEST_SWITCHES: "1" }, {}))!.status).toBe(400);
    expect((await open({ TEST_SWITCHES: "1" }, EARNED))!.status).toBe(200);
  });

  it("once live, a player's own word that it's earned opens nothing", async () => {
    tutorials.live = true;
    const { open, sql, id } = await asPlayer();
    const r = (await open({}, EARNED))!;
    expect([r.status, ((await r.json()) as { message: string }).message]).toEqual([400, CHEST_TEXT.locked]);
    expect((await lockerState(sql, id)).items).toEqual([]);
  });

  it("the walk asking for its items (`seen`) opens nothing, and gets them once it's open", async () => {
    tutorials.live = true;
    const { open, sql, id } = await asPlayer();
    for (const part of TUTORIAL.parts) {
      await startTutorial(sql, id, part, T0);
      await finishTutorial(sql, id, part, T0 + TUTORIAL.minPlaySec * 1000);
    }
    expect((await open({}, { seen: true }))!.status).toBe(400);
    expect(await chestState(sql, id)).toBe("ready");
    const items = async (body: object) => ((await (await open({}, body))!.json()) as { items: unknown[] }).items;
    const got = await items({});
    expect(got).toHaveLength(CHEST_SLOTS.length);
    expect(await items({ seen: true })).toEqual(got);
  });
});
