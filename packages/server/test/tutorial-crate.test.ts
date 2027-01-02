import { afterEach, describe, expect, it, vi } from "vitest";
import { FORGE_LINES, SERVER_LINES, TUTORIAL, TUTORIAL_CRATE_ID, neverTradeable, tutorialPool, type TutorialPartId } from "@chessroyale/core";
import { createGuest, createSession, ensureSchema, signInWithIdentity } from "../src/accounts.ts";
import { accountDownload, deleteAccount } from "../src/account-data.ts";
import { handleAccountApi } from "../src/api.ts";
import { ledgerMismatches } from "../src/ledger.ts";
import { deleteLockerItems, lockerState } from "../src/locker.ts";
import { useForge } from "../src/scoresheets.ts";
import { openTutorialCrate, tutorialCratesOpened } from "../src/tutorial-crate.ts";
import { finishTutorial, startTutorial } from "../src/tutorial.ts";
import { memoryDb } from "./memory-db.ts";

// (The tutorials' switches, as the tests set them.)
const on = vi.hoisted(() => ({ live: false, crates: true }));
vi.mock("@chessroyale/core", async (orig) => {
  const real = await orig<typeof import("@chessroyale/core")>();
  return {
    ...real,
    TUTORIAL: {
      ...real.TUTORIAL,
      get live() {
        return on.live;
      },
      get crates() {
        return on.crates;
      },
    },
  };
});
afterEach(() => void Object.assign(on, { live: false, crates: true }));

/** A finished tutorial's free crate on the server (Eric, Dec 27; tutorial-crate.ts). */
const T0 = Date.UTC(2026, 11, 27, 12, 0);
const PLAYED = TUTORIAL.minPlaySec * 1000;

async function account() {
  const { sql, db, d1 } = memoryDb();
  await ensureSchema(sql);
  const g = await createGuest(sql, T0, "Player");
  const user = await signInWithIdentity(sql, g.user, "email", "tester@example.com", {}, T0);
  const play = async (part: TutorialPartId) => {
    await startTutorial(sql, user.id, part, T0);
    await finishTutorial(sql, user.id, part, T0 + PLAYED);
  };
  const items = () => db.prepare("SELECT id, def, crate, user_id FROM items").all() as { id: string; def: string; crate: string; user_id: string }[];
  return { sql, db, d1, id: user.id, user, play, items };
}

describe("opening one", () => {
  it("gives nothing for a part never played, only started, or finished sooner than one can be played", async () => {
    const { sql, id, items } = await account();
    expect(await openTutorialCrate(sql, id, "crowd", T0)).toEqual({ ok: false });
    await startTutorial(sql, id, "crowd", T0);
    expect(await openTutorialCrate(sql, id, "crowd", T0)).toEqual({ ok: false });
    await finishTutorial(sql, id, "crowd", T0 + PLAYED - 1);
    expect(await openTutorialCrate(sql, id, "crowd", T0 + PLAYED)).toEqual({ ok: false });
    expect(items()).toEqual([]);
    expect(await tutorialCratesOpened(sql, id)).toEqual([]);
  });

  it("each finished part gives one item, that part's alone, and nothing else", async () => {
    const { sql, id, play, items } = await account();
    await play("duel");
    expect(await openTutorialCrate(sql, id, "crowd", T0)).toEqual({ ok: false });
    const before = await lockerState(sql, id);
    const r = await openTutorialCrate(sql, id, "duel", T0 + PLAYED);
    if (!r.ok || !r.item) throw new Error("no crate");
    const crate = tutorialPool().find((c) => c.id === r.crate)!;
    expect([...crate.items, ...(crate.riders ?? [])]).toContain(r.item.def);
    expect(items()).toEqual([{ id: r.item.id, def: r.item.def, crate: `tutorial:${r.crate}`, user_id: id }]);
    expect(await tutorialCratesOpened(sql, id)).toEqual([{ part: "duel", item: r.item.id }]);
    // (No crate, key, token, coin or bonus comes or goes with it.)
    const { items: _i, ...after } = await lockerState(sql, id);
    const { items: _j, ...was } = before;
    // (Scoresheets, open to players since Jan 1, say why it can't be etched.)
    expect(after).toEqual({ ...was, scoresheets: { ...was.scoresheets, blocks: { [r.item.id]: "welcome" } } });
    expect(await ledgerMismatches(sql, id)).toEqual([]);
    for (const part of TUTORIAL.parts) await play(part);
    for (const part of TUTORIAL.parts) expect((await openTutorialCrate(sql, id, part, T0 + PLAYED)).ok).toBe(true);
    expect(items()).toHaveLength(5);
  });

  it("asked again, played again, or by three tabs at once: once ever, and every answer is the same item", async () => {
    const { sql, id, play, items } = await account();
    await play("crowd");
    const all = await Promise.all([1, 2, 3].map(() => openTutorialCrate(sql, id, "crowd", T0 + PLAYED)));
    expect(items()).toHaveLength(1);
    expect(all.filter((r) => r.ok && !r.again)).toHaveLength(1);
    for (const r of all) expect(r).toMatchObject({ ok: true, item: { id: items()[0]!.id } });
    await play("crowd");
    expect(await openTutorialCrate(sql, id, "crowd", T0 + 9 * PLAYED)).toEqual({ ...all[0], again: true });
    expect(items()).toHaveLength(1);
    expect(await ledgerMismatches(sql, id)).toEqual([]);
  });

  it("deleted, its copy doesn't come back", async () => {
    const { sql, id, play, items } = await account();
    await play("boss");
    await openTutorialCrate(sql, id, "boss", T0 + PLAYED);
    await deleteLockerItems(sql, id, [items()[0]!.id]);
    expect(await openTutorialCrate(sql, id, "boss", T0 + PLAYED)).toEqual({ ok: true, item: null, again: true });
    expect(items()).toEqual([]);
  });

  it("a part finished before the crates existed has one waiting", async () => {
    const { sql, db, id } = await account();
    db.prepare("INSERT INTO tutorials (user_id, part, started_at, finished_at) VALUES (?, 'tower', 1, 2)").run(id);
    expect(await openTutorialCrate(sql, id, "tower", T0)).toMatchObject({ ok: true, again: false });
  });

  it("switched off, it gives nothing", async () => {
    const { sql, id, play, items } = await account();
    await play("crowd");
    on.crates = false;
    expect(await openTutorialCrate(sql, id, "crowd", T0 + PLAYED)).toEqual({ ok: false });
    expect(items()).toEqual([]);
  });
});

describe("its item", () => {
  it("never trades and never takes a forge, whatever came", async () => {
    for (const crate of tutorialPool()) {
      const a = await account();
      await a.play("crowd");
      const r = await openTutorialCrate(a.sql, a.id, "crowd", T0, { pool: [crate] });
      if (!r.ok || !r.item) throw new Error(crate.id);
      const mine = (await lockerState(a.sql, a.id)).items;
      expect(mine, crate.id).toMatchObject([{ id: r.item.id, noTrade: true }]);
      expect(neverTradeable({ def: r.item.def, crate: a.items()[0]!.crate })).toBe(true);
      a.db.prepare("INSERT INTO forges (id, user_id, tier, source, got_at) VALUES ('aaaaaaaaaaaaaaaaaa', ?, 'silver', 'test', 1)").run(a.id);
      expect(await useForge(a.sql, a.user, { forge: "aaaaaaaaaaaaaaaaaa", item: r.item.id, replace: [] }, T0, true)).toMatchObject({ ok: false, message: FORGE_LINES.block.welcome });
    }
  });

  it("is in the account's download, and goes with the account", async () => {
    const { sql, db, id, user, play } = await account();
    await play("squads");
    await openTutorialCrate(sql, id, "squads", T0 + PLAYED);
    expect(JSON.stringify(await accountDownload(sql, user, T0))).toContain("tutorial crate");
    await deleteAccount(sql, user, T0);
    expect(db.prepare("SELECT COUNT(*) AS n FROM items").get()).toEqual({ n: 0 });
    expect(await openTutorialCrate(sql, id, "squads", T0 + PLAYED)).toEqual({ ok: false });
  });
});

describe("POST /api/locker/open", () => {
  async function asPlayer() {
    const a = await account();
    const session = await createSession(a.sql, a.id, Date.now());
    const open = async (env: object, body: object = {}) => {
      const r = (await handleAccountApi(
        new Request("https://x/api/locker/open", {
          method: "POST",
          headers: { cookie: `hc_session=${session}`, "content-type": "application/json" },
          body: JSON.stringify({ crate: TUTORIAL_CRATE_ID, part: "crowd", user: a.id, ...body }),
        }),
        { DB: a.d1, ...env } as never,
      ))!;
      return { status: r.status, body: (await r.json()) as { message?: string; crate?: string; item?: { id: string }; locker?: { tutorialCrates?: unknown } } };
    };
    return { ...a, open };
  }

  it("isn't there while the tutorials are off", async () => {
    const { open, play } = await asPlayer();
    await play("crowd");
    expect((await open({})).status).toBe(404);
    expect((await open({ TEST_SWITCHES: "1" })).status).toBe(200);
  });

  it("live: refused unfinished, for another account and for a made-up part; finished, the item and the locker that says so", async () => {
    on.live = true;
    const { open, play, items } = await asPlayer();
    expect(await open({})).toEqual({ status: 400, body: { message: SERVER_LINES.noTutorialCrate } });
    await play("crowd");
    expect((await open({}, { user: "someone-else" })).status).toBe(409);
    expect((await open({}, { part: "chest" })).status).toBe(400);
    expect(items()).toEqual([]);
    // (A player's own pick of the crate is a test server's alone.)
    const picks = vi.spyOn(crypto, "getRandomValues");
    const r = await open({}, { from: "spring-1" });
    expect(picks).toHaveBeenCalled();
    picks.mockRestore();
    expect(r).toMatchObject({ status: 200, body: { item: { id: items()[0]!.id }, locker: { tutorialCrates: [{ part: "crowd", item: items()[0]!.id }] } } });
  });

  it("a test server opens the crate a test asks for", async () => {
    const { open, play } = await asPlayer();
    await play("crowd");
    expect((await open({ TEST_SWITCHES: "1" }, { from: "spring-1" })).body.crate).toBe("spring-1");
  });
});
