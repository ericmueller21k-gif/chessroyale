import { afterEach, describe, expect, it, vi } from "vitest";
import { AUTOCHESS_PVP, FRIENDS, pausedLine } from "@chessroyale/core";
import { createSession, ensureSchema, signInWithIdentity } from "../src/accounts.ts";
import { forgetSecrets } from "../src/api.ts";
import { dismissInvite, removeFriend } from "../src/friends.ts";
import { setCase } from "../src/fairplay.ts";
import { cond } from "../src/ledger.ts";
import { addTester, forgetTester } from "../src/testers.ts";
import { memoryDb } from "./memory-db.ts";

// (The engine server's container needs the Workers runtime; nothing here reaches it.)
vi.mock("@cloudflare/containers", () => ({ Container: class {}, getContainer: () => ({ fetch: async () => new Response("{}") }) }));
const { default: worker } = await import("../src/index.ts");

/**
 * Who gets into Auto chess against people (index.ts autochessRoute), through the whole Worker with the test switches off: every signed-in
 * player since Jan 1 (AUTOCHESS_PVP.live), and while it's off admins and beta testers only (`closed`). Anyone is still held to a ban, the
 * pause and the blocks. Each of these fails without its guard.
 */

const ctx = { waitUntil: (p: Promise<unknown>) => void p.catch(() => undefined), passThroughOnException() {} } as unknown as ExecutionContext;
const now = Date.now();

const pvp = AUTOCHESS_PVP as { live: boolean };
const shipped = pvp.live;
/** The switch off, for one test: open to admins and beta testers only. */
const closed = () => void (pvp.live = false);

afterEach(() => {
  pvp.live = shipped;
  vi.unstubAllGlobals();
});

async function world() {
  forgetSecrets();
  const { sql, d1 } = memoryDb();
  await ensureSchema(sql, d1);
  /** Every search that reached the queue: its ticket, and who. */
  const asked: { ticket: string | null; info?: { uid: string; blocks: string[]; search?: unknown } }[] = [];
  const canceled: unknown[][] = [];
  /** What the asker already has, as the queue would say: an open game, or this very search's ticket; and what it was asked. */
  const playing: { has: object | null; asked: unknown[][] } = { has: null, asked: [] };
  /** The queue's answer to a new search, when it isn't to wait. */
  const found: { answer: object | null } = { answer: null };
  const queue = { autochessOpen: async (...a: unknown[]) => (playing.asked.push(a), playing.has), cancel: async (...a: unknown[]) => (canceled.push(a), {}), autochessNext: async (ticket: string | null, info?: { uid: string; blocks: string[] }) => (asked.push({ ticket, info }), found.answer ?? { searching: true, ticket: "ticket-0001", waitedMs: 0 }) };
  const games = { idFromName: (n: string) => n, get: () => ({ status: async (uid?: string) => ({ phase: "buy", yours: uid === yours.id }) }) };
  /** Whose game it is, as the object would say. */
  const yours = { id: "" };
  const env = { DB: d1, LOAD_TEST: "1", RESEND_API_KEY: "re_test", ADMIN_EMAILS: "boss@example.com, cheat+alt@example.com", MATCHMAKER: { idFromName: (n: string) => n, get: () => queue }, AUTOCHESS: games };
  const account = async (email: string) => {
    const user = await signInWithIdentity(sql, null, "email", email, {}, now);
    return { id: user.id, token: await createSession(sql, user.id, now) };
  };
  const play = async (token: string | null, { ticket = "", more = {} }: { ticket?: string; more?: object } = {}) => {
    const res = await worker.fetch(new Request(`https://hunchess.com/api/autochess/play${ticket && `?ticket=${ticket}`}`, { method: "POST", headers: token ? { cookie: `hc_session=${token}` } : {} }), { ...env, ...more } as never, ctx);
    return { status: res.status, body: (await res.json()) as Record<string, unknown> };
  };
  const status = async (token: string | null) => {
    const res = await worker.fetch(new Request("https://hunchess.com/api/autochess/game/ABCDE", { headers: token ? { cookie: `hc_session=${token}` } : {} }), env as never, ctx);
    return { status: res.status, body: (await res.json()) as Record<string, unknown> };
  };
  const open = async (token: string | null) => {
    const get = async (path: string) => (await (await worker.fetch(new Request(`https://hunchess.com${path}`, { headers: token ? { cookie: `hc_session=${token}` } : {} }), env as never, ctx)).json()) as Record<string, unknown>;
    return [(await get("/api/autochess/open")).open, (await get("/api/me")).autochessOpen];
  };
  const post = (path: string, token: string) => worker.fetch(new Request(`https://hunchess.com${path}`, { method: "POST", headers: { cookie: `hc_session=${token}` } }), env as never, ctx);
  return { sql, env, asked, playing, found, canceled, post, account, play, yours, status, open };
}

it("a game's address says it is open to its own players only, so anyone else's app stops trying", async () => {
  const w = await world();
  const [ann, cy] = [await w.account("ann@example.com"), await w.account("cy@example.com")];
  w.yours.id = ann.id;
  expect(await w.status(ann.token)).toEqual({ status: 200, body: { open: true, phase: "buy" } });
  expect(await w.status(cy.token)).toEqual({ status: 403, body: { open: false, message: "That game is between two other players." } });
  expect((await w.status(null)).status).toBe(403);
});

describe("who may search", () => {
  it("any signed-in player, whose app needs no mark for it; not someone signed out, with a ticket or without", async () => {
    expect(AUTOCHESS_PVP.live).toBe(true);
    const w = await world();
    const ann = await w.account("ann@example.com");
    for (const ticket of ["", "ticket-0001"]) expect((await w.play(null, { ticket })).status, `signed out ${ticket}`).toBe(403);
    expect(w.asked).toEqual([]);
    expect(await w.open(ann.token)).toEqual([true, undefined]);
    expect(await w.open(null)).not.toContain(true);
    for (const ticket of ["", "ticket-0001"]) expect(await w.play(ann.token, { ticket })).toMatchObject({ status: 200, body: { searching: true } });
    expect(w.asked.map((a) => [a.ticket, a.info?.uid])).toEqual([[null, ann.id], ["ticket-0001", undefined]]);
  });

  it("switched off: not someone signed out, nor a player: with a ticket or without, the queue is never asked", async () => {
    closed();
    const w = await world();
    const ann = await w.account("ann@example.com");
    for (const token of [null, ann.token]) for (const ticket of ["", "ticket-0001"]) expect((await w.play(token, { ticket })).status, `${token ? "a player" : "signed out"} ${ticket}`).toBe(403);
    expect(w.asked).toEqual([]);
  });

  it("switched off: an admin, on their own account, with everyone they blocked and everyone who blocked them", async () => {
    closed();
    const w = await world();
    const [boss, ann, bob, cy] = [await w.account("boss@example.com"), await w.account("ann@example.com"), await w.account("bob@example.com"), await w.account("cy@example.com")];
    for (const [by, whom] of [[boss, ann], [bob, boss], [cy, ann]] as const) await w.sql.run("INSERT INTO blocks (user_id, blocked_id, at) VALUES (?, ?, ?)", by.id, whom.id, now);
    expect(await w.play(boss.token)).toMatchObject({ status: 200, body: { searching: true, ticket: "ticket-0001" } });
    expect(w.asked).toHaveLength(1);
    expect(w.asked[0]!.info!.uid).toBe(boss.id);
    expect([...w.asked[0]!.info!.blocks].sort()).toEqual([ann.id, bob.id].sort());
    expect((await w.play(boss.token, { ticket: "ticket-0001" })).status).toBe(200);
    expect(w.asked[1]!.ticket).toBe("ticket-0001");
  });

  it("switched off: a beta tester, whose app is told so, until an admin removes them; an address waiting for its account lets nobody in", async () => {
    closed();
    const w = await world();
    const [ann, bob] = [await w.account("ann@example.com"), await w.account("bob@example.com")];
    await addTester(w.sql, "ann@example.com", 100, "", now);
    await addTester(w.sql, "not-here-yet@example.com", 100, "", now);
    expect(await w.open(ann.token)).toEqual([true, true]);
    for (const token of [bob.token, null]) expect(await w.open(token)).not.toContain(true);
    expect((await w.play(ann.token)).status).toBe(200);
    expect((await w.play(bob.token)).status).toBe(403);
    expect(w.asked.map((a) => a.info!.uid)).toEqual([ann.id]);
    for (const s of forgetTester(cond("email = ?", "ann@example.com"))) await w.sql.run(s.sql, ...s.params);
    expect(await w.open(ann.token)).not.toContain(true);
    expect((await w.play(ann.token)).status).toBe(403);
    expect(w.asked).toHaveLength(1);
  });

  it("each search names itself, and so does its cancel; an app from before names none", async () => {
    const w = await world();
    const { token } = await w.account("boss@example.com");
    for (const q of ["search=0123456789abcdef-2", "search=nonsense", ""]) {
      await w.post(`/api/autochess/play?${q}`, token);
      await w.post(`/api/autochess/cancel?ticket=ticket-0001&${q}`, token);
    }
    const auto = w.canceled.splice(0);
    // (1 v 1's Cancel asks both its queues.)
    await w.post("/api/1v1/cancel?ticket=ticket-0001&search=0123456789abcdef-2", token);
    const second = { tab: "0123456789abcdef", n: 2 };
    expect(w.asked.map((a) => a.info!.search)).toEqual([second, undefined, undefined]);
    expect(auto).toEqual([["ticket-0001", second], ["ticket-0001", undefined], ["ticket-0001", undefined]]);
    expect(w.canceled).toEqual([["ticket-0001", second], ["ticket-0001", second]]);
  });

  it("not a banned person on another account of theirs, even an admin's", async () => {
    const w = await world();
    const [cheat, alt] = [await w.account("cheat@example.com"), await w.account("cheat+alt@example.com")];
    expect((await w.play(alt.token)).status).toBe(200);
    await setCase(w.sql, cheat.id, "banned", "admin:e", "engine moves", Date.now());
    expect(await w.play(alt.token)).toMatchObject({ status: 403, body: { banned: true } });
    expect(w.asked).toHaveLength(1);
  });

  it("nobody while it rests (PAUSE_AUTOCHESS)", async () => {
    const w = await world();
    const boss = await w.account("boss@example.com");
    expect(await w.play(boss.token, { more: { PAUSE_AUTOCHESS: "1" } })).toEqual({ status: 503, body: { message: pausedLine("autochess"), paused: "autochess" } });
    expect(w.asked).toEqual([]);
  });
});

describe("inviting a friend", () => {
  /** Ann, a tester with two friends: Bob, a tester too, and Cy, who isn't. */
  async function friends() {
    const w = await world();
    const [ann, bob, cy, di] = [await w.account("ann@example.com"), await w.account("bob@example.com"), await w.account("cy@example.com"), await w.account("di@example.com")];
    for (const e of ["ann", "bob", "di"]) await addTester(w.sql, `${e}@example.com`, 100, "", now);
    for (const f of [bob, cy]) for (const [a, b] of [[ann, f], [f, ann]] as const) await w.sql.run("INSERT INTO friends (user_id, friend_id, since) VALUES (?, ?, ?)", a.id, b.id, now);
    const ask = async (who: { token: string }, q: string) => {
      const at = Date.now();
      const res = await w.post(`/api/autochess/play?${q}`, who.token);
      return { status: res.status, body: await res.json(), slow: Date.now() - at >= AUTOCHESS_PVP.inviteRefuseMs - 5 };
    };
    const rows = () => w.sql.all<{ from_id: string; to_id: string; kind: string; code: string }>("SELECT from_id, to_id, kind, code FROM invites");
    return { ...w, ann, bob, cy, di, ask, rows };
  }

  it("a friend who may play is invited, by a code of the server's; they accept by it, and nobody else can (switched off: testers)", async () => {
    closed();
    const w = await friends();
    expect(await w.ask(w.ann, `friend=${w.bob.id}&code=ZZZZZ`)).toMatchObject({ status: 200, body: { searching: true } });
    const [row] = await w.rows();
    expect(row).toMatchObject({ from_id: w.ann.id, to_id: w.bob.id, kind: "autochess" });
    expect(w.asked.splice(0).map((a) => (a.info as unknown as { invite: unknown }).invite)).toEqual([{ code: row!.code, friend: w.bob.id }]);
    expect((await w.ask(w.di, `invite=${row!.code}`)).body).toEqual({ ended: "ended" });
    expect((await w.ask(w.bob, "invite=ZZZZZ")).body).toEqual({ ended: "ended" });
    expect(w.asked).toEqual([]);
    expect((await w.ask(w.bob, `invite=${row!.code}`)).status).toBe(200);
    expect(w.asked.splice(0).map((a) => (a.info as unknown as { invite: unknown }).invite)).toEqual([{ code: row!.code, friend: w.ann.id, accepts: true }]);
    // (Inviting back someone whose invite is open takes theirs up.)
    await w.ask(w.bob, `friend=${w.ann.id}`);
    expect((w.asked[0]!.info as unknown as { invite: unknown }).invite).toEqual({ code: row!.code, friend: w.ann.id, accepts: true });
    // Ann isn't let in any more: her invite opens nothing.
    await w.sql.batch(forgetTester(cond("user_id = ?", w.ann.id)));
    w.asked.splice(0);
    expect((await w.ask(w.bob, `invite=${row!.code}`)).body).toEqual({ ended: "ended" });
    expect(w.asked).toEqual([]);
  });

  it("every refusal is the same words at the same speed, stores nothing and asks no queue: not let in, no friend, not taking invites, a block, just invited, the hour's cap", async () => {
    closed();
    const w = await friends();
    const no = { status: 409, body: { message: "They can't take this invite right now." }, slow: true };
    expect(await w.ask(w.ann, `friend=${w.cy.id}`), "not let in").toEqual(no);
    expect(await w.ask(w.ann, `friend=${w.di.id}`), "no friend").toEqual(no);
    expect(await w.ask(w.ann, `friend=${w.ann.id}`), "yourself").toEqual(no);
    expect(await w.ask(w.ann, "friend=nobody"), "nobody").toEqual(no);
    await w.sql.run("UPDATE users SET dnd = 1 WHERE id = ?", w.bob.id);
    expect(await w.ask(w.ann, `friend=${w.bob.id}`), "Do Not Disturb").toEqual(no);
    await w.sql.run("UPDATE users SET dnd = NULL");
    await w.sql.run("INSERT INTO blocks (user_id, blocked_id, at) VALUES (?, ?, ?)", w.bob.id, w.ann.id, now);
    expect(await w.ask(w.ann, `friend=${w.bob.id}`), "a block").toEqual(no);
    await w.sql.run("DELETE FROM blocks");
    await w.sql.run("INSERT INTO friend_limits (user_id, kind, window_start, n) VALUES (?, 'invite', ?, ?)", w.ann.id, Date.now(), FRIENDS.invitesPerHour);
    expect(await w.ask(w.ann, `friend=${w.bob.id}`), "the cap").toEqual(no);
    expect([w.asked, await w.rows()]).toEqual([[], []]);
    await w.sql.run("DELETE FROM friend_limits");
    expect((await w.ask(w.ann, `friend=${w.bob.id}`)).status).toBe(200);
    expect(await w.ask(w.ann, `friend=${w.bob.id}`), "just invited").toEqual(no);
    expect(w.asked).toHaveLength(1);
  }, 20_000);

  it("open to everyone: a player who is no tester is invited and accepts, and invites too; someone signed out doesn't", async () => {
    const w = await friends();
    expect((await w.ask(w.ann, `friend=${w.cy.id}`)).status).toBe(200);
    const [row] = await w.rows();
    expect(row).toMatchObject({ from_id: w.ann.id, to_id: w.cy.id, kind: "autochess" });
    const invites = () => w.asked.splice(0).map((a) => (a.info as unknown as { invite: unknown }).invite);
    expect(invites()).toEqual([{ code: row!.code, friend: w.cy.id }]);
    // (Ann no longer a tester: nobody needs to be one now.)
    await w.sql.batch(forgetTester(cond("user_id = ?", w.ann.id)));
    expect((await w.ask(w.bob, `invite=${row!.code}`)).body).toEqual({ ended: "ended" });
    expect((await w.ask({ token: "" }, `invite=${row!.code}`)).status).toBe(403);
    expect(invites()).toEqual([]);
    expect((await w.ask(w.cy, `invite=${row!.code}`)).status).toBe(200);
    expect(invites()).toEqual([{ code: row!.code, friend: w.ann.id, accepts: true }]);
    const other = await friends();
    expect((await other.ask(other.cy, `friend=${other.ann.id}`)).status).toBe(200);
    expect(await other.ask(other.cy, `friend=${other.di.id}`), "no friend").toMatchObject({ status: 409, slow: true });
  });

  it("switched off: nobody who isn't let in themselves; and the friends' own invites never make one", async () => {
    closed();
    const w = await friends();
    expect((await w.ask(w.cy, `friend=${w.ann.id}`)).status).toBe(403);
    const res = await worker.fetch(new Request("https://hunchess.com/api/friends/invite", { method: "POST", headers: { cookie: `hc_session=${w.ann.token}`, "content-type": "application/json" }, body: JSON.stringify({ id: w.bob.id, kind: "autochess", code: "AAAAA" }) }), w.env as never, ctx);
    expect(res.status).toBe(409);
    expect(await w.rows()).toEqual([]);
  });

  it("asked again after a lost answer: an Accept is given its game, though the invite is used up; an invite is given its own ticket; nobody is invited twice", async () => {
    const w = await friends();
    w.playing.has = { playing: "ABCDE" };
    for (const q of [`friend=${w.bob.id}`, "invite=AAAAA"]) expect((await w.ask(w.ann, `${q}&search=0123456789abcdef-2`)).body).toEqual({ code: "ABCDE", back: true });
    w.playing.has = { searching: true, ticket: "ticket-0002", waitedMs: 5 };
    expect((await w.ask(w.ann, `friend=${w.bob.id}&search=0123456789abcdef-2`)).body).toEqual(w.playing.has);
    const search = { tab: "0123456789abcdef", n: 2 };
    expect(w.playing.asked).toEqual([[w.ann.id, search, w.bob.id], [w.ann.id, search, null], [w.ann.id, search, w.bob.id]]);
    expect([w.asked, await w.rows()]).toEqual([[], []]);
  });

  it("no longer friends: neither an Accept nor inviting them back opens anything", async () => {
    for (const by of ["ann", "bob"] as const) {
      const w = await friends();
      await w.ask(w.ann, `friend=${w.bob.id}`);
      const [row] = await w.rows();
      w.asked.splice(0);
      await removeFriend(w.sql, w[by].id, w[by === "ann" ? "bob" : "ann"].id);
      expect((await w.ask(w.bob, `invite=${row!.code}`)).body).toEqual({ ended: "ended" });
      expect((await w.ask(w.bob, `friend=${w.ann.id}`)).status).toBe(409);
      expect(w.asked).toEqual([]);
    }
  });

  it("found a game with someone else as the invite went out: the invite closes", async () => {
    const w = await friends();
    w.found.answer = { playing: "ABCDE" };
    expect((await w.ask(w.ann, `friend=${w.bob.id}`)).body).toEqual({ code: "ABCDE", back: true });
    expect(await w.sql.all("SELECT 1 FROM invites WHERE expires_at > ?", Date.now())).toEqual([]);
  });

  it("a declined invite counts for the 30-second wait", async () => {
    const w = await friends();
    await w.ask(w.ann, `friend=${w.bob.id}`);
    await dismissInvite(w.sql, w.bob.id, w.ann.id, Date.now());
    expect((await w.ask(w.ann, `friend=${w.bob.id}`)).status).toBe(409);
    await w.sql.run("UPDATE invites SET at = at - ?", FRIENDS.reinviteMs);
    expect((await w.ask(w.ann, `friend=${w.bob.id}`)).status).toBe(200);
  });
});
