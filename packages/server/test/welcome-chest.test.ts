import { afterEach, describe, expect, it, vi } from "vitest";
import { CHEST_SLOTS, CHEST_TEXT, CHROMAS, TUTORIAL, WELCOME_CHEST_ID, capsuleRoll, championTradeable, itemDef, mulberry32, type ChampionCopy } from "@chessroyale/core";
import { createGuest, createSession, ensureSchema, signInWithIdentity } from "../src/accounts.ts";
import { accountDownload, deleteAccount } from "../src/account-data.ts";
import { handleAccountApi } from "../src/api.ts";
import { championsOf } from "../src/champions-schema.ts";
import { openCapsule } from "../src/champion-capsule.ts";
import { applyOp, cond, leg, ledgerAccount, ledgerMismatches } from "../src/ledger.ts";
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
    expect(all.map((r) => r.ok && r.champion)).toEqual(Array(3).fill((await championsOf(sql, id)).owned[0]));
    expect(await openWelcomeChest(sql, id, T0 + 1, EARNED)).toEqual({ ok: true, items: [], champion: (await championsOf(sql, id)).owned[0], again: true });
    expect((await lockerState(sql, id)).items).toEqual([]);
    expect(await chestState(sql, id, YES)).toBe("opened");
  });

  it("is in the account's download, and goes with the account", async () => {
    const { sql, db, id, user } = await account();
    await openWelcomeChest(sql, id, T0, EARNED);
    expect(JSON.stringify(await accountDownload(sql, user, T0))).toContain("welcome chest");
    await deleteAccount(sql, user, T0);
    expect(db.prepare("SELECT COUNT(*) AS n FROM items").get()).toEqual({ n: 0 });
    expect(db.prepare("SELECT COUNT(*) AS n FROM champions").get()).toEqual({ n: 0 });
  });
});

describe("its champion", () => {
  /** Gives the account these champions, as a buy does. */
  const give = async (sql: Awaited<ReturnType<typeof account>>["sql"], id: string, list: ChampionCopy[]) =>
    expect(await applyOp(sql, (await ledgerAccount(sql, id))!, { id: `test:${list[0]!.champion}:${list[0]!.chroma}`, reason: "test", now: T0, legs: list.map((c) => leg.champion(id, c, T0)) })).toBe("applied");
  const ALL = capsuleRoll().flatMap((champion) => CHROMAS.map((c): ChampionCopy => ({ champion, chroma: c.id })));

  it("comes with the items, one the account didn't have, never tradeable, beside the capsule's own", async () => {
    const { sql, id } = await account();
    const left = ALL.pop()!;
    await give(sql, id, ALL);
    const r = await openWelcomeChest(sql, id, T0, EARNED);
    expect(r).toMatchObject({ ok: true, again: false, champion: { ...left, noTrade: true } });
    expect(r.ok && r.items).toHaveLength(CHEST_SLOTS.length);
    const mine = (await championsOf(sql, id)).owned.filter((c) => c.champion === left.champion && c.chroma === left.chroma);
    expect(mine).toEqual([{ ...left, noTrade: true }]);
    expect(championTradeable(mine[0]!)).toBe(false);
    expect(await ledgerMismatches(sql, id)).toEqual([]);
    // (The capsule is another gift: the chest neither opens nor uses it.)
    expect((await openCapsule(sql, id, T0)).ok).toBe(false);
    ALL.push(left);
  });

  it("every one owned already: the chest still opens, with the items alone, and says the same again", async () => {
    const { sql, id } = await account();
    await give(sql, id, ALL);
    const r = await openWelcomeChest(sql, id, T0, EARNED);
    expect(r).toMatchObject({ ok: true, again: false });
    expect(r.ok && [r.items.length, r.champion]).toEqual([CHEST_SLOTS.length, undefined]);
    expect(await openWelcomeChest(sql, id, T0, EARNED)).toEqual({ ...r, again: true });
    expect((await championsOf(sql, id)).owned).toHaveLength(ALL.length);
  });

  it("one bought as the chest opens isn't given twice: he rolls again, and only one chest's items come", async () => {
    const { sql, id } = await account();
    const [first, second] = ALL.filter((c) => c.champion === "ninja") as [ChampionCopy, ChampionCopy];
    await give(sql, id, ALL.filter((c) => c !== first && c !== second));
    // (The buy lands between the roll and the op: the roll's own random number is asked for in between.)
    let bought: ChampionCopy | null = null;
    const racing = new Proxy(sql, {
      get: (t, k) =>
        k === "batch"
          ? async (stmts: Parameters<typeof sql.batch>[0]) => {
              if (!bought) {
                const rolled = JSON.stringify(stmts).includes(`"${first.champion}:${first.chroma}"`) ? first : second;
                bought = rolled;
                await give(sql, id, [rolled]);
              }
              return t.batch(stmts);
            }
          : Reflect.get(t, k),
    });
    const r = await openWelcomeChest(racing, id, T0, EARNED);
    expect(r).toMatchObject({ ok: true, again: false, champion: { ...(bought === first ? second : first), noTrade: true } });
    expect((await lockerState(sql, id)).items).toHaveLength(CHEST_SLOTS.length);
    expect(await ledgerMismatches(sql, id)).toEqual([]);
  });

  it("an unearned chest gives no champion", async () => {
    const { sql, id } = await account();
    expect((await openWelcomeChest(sql, id, T0)).ok).toBe(false);
    expect((await openWelcomeChest(sql, id, T0, { ...EARNED, seen: true })).ok).toBe(false);
    expect((await championsOf(sql, id)).owned).toEqual([]);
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
