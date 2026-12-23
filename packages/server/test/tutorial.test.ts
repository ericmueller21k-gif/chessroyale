import { TUTORIAL } from "@chessroyale/core";
import { afterEach, describe, expect, it } from "vitest";
import { createGuest, ensureSchema, profile, signInWithIdentity } from "../src/accounts.ts";
import { forgetSecrets, handleAccountApi } from "../src/api.ts";
import { finishTutorial, startTutorial, tutorialsDone } from "../src/tutorial.ts";
import { memoryDb } from "./memory-db.ts";

/** The tutorials' progress (Dec 23): a part counts once played to its end, by the server's clock, and "all five" is one condition. */

const T0 = 20 * 86_400_000;
const LEAST = TUTORIAL.minPlaySec * 1000;

async function world(now = T0) {
  const { sql, db, d1 } = memoryDb();
  await ensureSchema(sql);
  const make = async (email: string) => {
    const g = await createGuest(sql, now, "Player");
    return { user: await signInWithIdentity(sql, g.user, "email", email, {}, now), token: g.token };
  };
  const [a, b] = [await make("ann@example.com"), await make("bo@example.com")];
  const allDone = async (id: string) => {
    const done = tutorialsDone(id);
    return !!(await sql.first(`SELECT 1 AS n WHERE ${done.sql}`, ...done.params));
  };
  return { sql, db, d1, a, b, allDone };
}

describe("a part's finish", () => {
  it("counts only once it could have been played, by the server's clock from its start", async () => {
    const { sql, a } = await world();
    const id = a.user.id;
    await startTutorial(sql, id, "duel", T0);
    expect(await finishTutorial(sql, id, "duel", T0 + 4000)).toEqual({ finished: [], waitMs: LEAST - 4000 });
    expect(await finishTutorial(sql, id, "duel", T0 + LEAST - 1)).toEqual({ finished: [], waitMs: 1 });
    expect(await finishTutorial(sql, id, "duel", T0 + LEAST)).toEqual({ finished: ["duel"] });
    // (Said again, or played again and left: still finished, since the first time.)
    await startTutorial(sql, id, "duel", T0 + LEAST + 5);
    expect(await finishTutorial(sql, id, "duel", T0 + LEAST + 6)).toEqual({ finished: ["duel"] });
    expect(await sql.all("SELECT part, started_at, finished_at FROM tutorials")).toEqual([{ part: "duel", started_at: T0, finished_at: T0 + LEAST }]);
  });

  it("started over before it was finished, it counts from the new start; a start that never arrived is the finish's own", async () => {
    const { sql, a } = await world();
    const id = a.user.id;
    await startTutorial(sql, id, "boss", T0);
    await startTutorial(sql, id, "boss", T0 + LEAST);
    expect(await finishTutorial(sql, id, "boss", T0 + LEAST + 1)).toEqual({ finished: [], waitMs: LEAST - 1 });
    expect(await finishTutorial(sql, id, "crowd", T0)).toEqual({ finished: [], waitMs: LEAST });
    expect(await finishTutorial(sql, id, "crowd", T0 + LEAST)).toEqual({ finished: ["crowd"] });
  });

  it("the server's clock behind the start (two servers): the wait is never longer than a part's", async () => {
    const { sql, a } = await world();
    await startTutorial(sql, a.user.id, "boss", T0 + 60_000);
    expect(await finishTutorial(sql, a.user.id, "boss", T0)).toEqual({ finished: [], waitMs: LEAST });
  });

  it("counts for the account that played it alone", async () => {
    const { sql, a, b } = await world();
    for (const w of [a, b]) await startTutorial(sql, w.user.id, "duel", T0);
    await finishTutorial(sql, a.user.id, "duel", T0 + LEAST);
    expect(await sql.all("SELECT user_id FROM tutorials WHERE finished_at IS NOT NULL")).toEqual([{ user_id: a.user.id }]);
  });

  it("an account that's gone, or a guest's, writes nothing", async () => {
    const { sql } = await world();
    const guest = (await createGuest(sql, T0, "Guest")).user.id;
    for (const id of ["gone", guest]) {
      await startTutorial(sql, id, "duel", T0);
      expect(await finishTutorial(sql, id, "duel", T0 + LEAST)).toEqual({ finished: [] });
    }
    expect(await sql.all("SELECT * FROM tutorials")).toEqual([]);
  });
});

describe("all five", () => {
  it("is true at the fifth, in any order, and for that account alone; the profile lists them in the parts' order", async () => {
    const { sql, a, b, allDone } = await world();
    const order = [...TUTORIAL.parts].reverse();
    for (const [i, part] of order.entries()) {
      expect(await allDone(a.user.id)).toBe(false);
      await startTutorial(sql, a.user.id, part, T0);
      // (Started isn't finished.)
      expect(await allDone(a.user.id)).toBe(false);
      expect((await finishTutorial(sql, a.user.id, part, T0 + LEAST)).finished).toHaveLength(i + 1);
    }
    expect(await allDone(a.user.id)).toBe(true);
    expect(await allDone(b.user.id)).toBe(false);
    expect((await profile(sql, a.user)).tutorials).toEqual(TUTORIAL.parts);
    expect((await profile(sql, b.user)).tutorials).toEqual([]);
  });

  it("a new account waits for the first part and the tower's until each is started; one made before the tutorials, and a guest, never do", async () => {
    const { sql, a } = await world();
    const waits = async (newFrom?: number | null) => (await profile(sql, a.user, undefined, { newFrom })).tutorialsWaiting;
    expect(await waits(a.user.created_at)).toEqual(["crowd", "tower"]);
    expect(await waits(a.user.created_at + 1)).toBeUndefined();
    expect(await waits(null)).toBeUndefined();
    expect(await waits()).toBeUndefined();
    await startTutorial(sql, a.user.id, "crowd", T0);
    await startTutorial(sql, a.user.id, "duel", T0);
    expect(await waits(0)).toEqual(["tower"]);
    await startTutorial(sql, a.user.id, "tower", T0);
    expect(await waits(0)).toBeUndefined();
    const guest = await createGuest(sql, T0, "Guest");
    expect((await profile(sql, guest.user, undefined, { newFrom: 0 })).tutorialsWaiting).toBeUndefined();
  });

  it("the tower's tutorial, once started on any device, is said to be, for an account of any age: its door never opens it again", async () => {
    const { sql, a, b } = await world();
    const begun = async (user: typeof a.user) => (await profile(sql, user)).towerTutorialBegun;
    await startTutorial(sql, a.user.id, "crowd", T0);
    expect(await begun(a.user)).toBeUndefined();
    await startTutorial(sql, a.user.id, "tower", T0);
    expect([await begun(a.user), await begun(b.user)]).toEqual([true, undefined]);
  });

  it("a row for a part that isn't one of the five doesn't count toward them", async () => {
    const { sql, db, a, allDone } = await world();
    for (const part of [...TUTORIAL.parts.slice(1), "old-part"]) db.prepare("INSERT INTO tutorials VALUES (?, ?, 1, 2)").run(a.user.id, part);
    expect(await allDone(a.user.id)).toBe(false);
  });
});

describe("the routes", () => {
  afterEach(() => forgetSecrets());
  const post = async (w: Awaited<ReturnType<typeof world>>, path: string, body: object, over: { user?: string; token?: string; env?: object; method?: string } = {}) => {
    const headers = { "content-type": "application/json", cookie: `hc_session=${over.token ?? w.a.token}` };
    const method = over.method ?? "POST";
    const req = new Request(`https://hunchess.com${path}`, { method, headers, ...(method === "POST" ? { body: JSON.stringify({ user: over.user ?? w.a.user.id, ...body }) } : {}) });
    const res = await handleAccountApi(req, { DB: w.d1, RESEND_API_KEY: "k", ADMIN_EMAILS: "ann@example.com", ...over.env } as never);
    return { status: res!.status, body: (await res!.json()) as Record<string, unknown> };
  };

  it("start and finish answer for the signed-in account, a part of the five only", async () => {
    const w = await world(Date.now());
    expect(await post(w, "/api/tutorial/start", { part: "crowd" })).toEqual({ status: 200, body: { ok: true } });
    const early = await post(w, "/api/tutorial/finish", { part: "crowd" });
    expect(early.body).toEqual({ finished: [], waitMs: expect.any(Number) });
    w.db.prepare("UPDATE tutorials SET started_at = 0").run();
    expect((await post(w, "/api/tutorial/finish", { part: "crowd" })).body).toEqual({ finished: ["crowd"] });
    for (const part of ["chest", "sample", "", null, ["crowd"], "crowd'"]) expect((await post(w, "/api/tutorial/finish", { part })).status).toBe(400);
    expect(await w.sql.all("SELECT part FROM tutorials")).toEqual([{ part: "crowd" }]);
  });

  it("while they're off, admins and test servers only; a guest never", async () => {
    const w = await world(Date.now());
    expect(TUTORIAL.live).toBe(false);
    expect((await post(w, "/api/tutorial/start", { part: "crowd" }, { token: w.b.token })).status).toBe(404);
    expect((await post(w, "/api/tutorial/start", { part: "crowd" }, { token: w.b.token, user: w.b.user.id, env: { TEST_SWITCHES: "1" } })).status).toBe(200);
    // (Said for Ann as Bo is signed in, another tab's: refused, and nothing is written.)
    expect((await post(w, "/api/tutorial/start", { part: "duel" }, { token: w.b.token, env: { TEST_SWITCHES: "1" } })).status).toBe(409);
    expect(await w.sql.all("SELECT part FROM tutorials")).toEqual([{ part: "crowd" }]);
    const guest = await createGuest(w.sql, Date.now(), "Guest");
    expect((await post(w, "/api/tutorial/start", { part: "crowd" }, { token: guest.token, env: { TEST_SWITCHES: "1" } })).status).toBe(403);
  });
});
