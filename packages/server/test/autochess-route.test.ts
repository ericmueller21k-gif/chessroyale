import { afterEach, describe, expect, it, vi } from "vitest";
import { pausedLine } from "@chessroyale/core";
import { createSession, ensureSchema, markAgeOk, signInWithIdentity } from "../src/accounts.ts";
import { forgetSecrets } from "../src/api.ts";
import { setCase } from "../src/fairplay.ts";
import { cond } from "../src/ledger.ts";
import { addTester, forgetTester } from "../src/testers.ts";
import { memoryDb } from "./memory-db.ts";

// (The engine server's container needs the Workers runtime; nothing here reaches it.)
vi.mock("@cloudflare/containers", () => ({ Container: class {}, getContainer: () => ({ fetch: async () => new Response("{}") }) }));
const { default: worker } = await import("../src/index.ts");

/**
 * Who gets into Auto chess against people while AUTOCHESS_PVP.live is false (index.ts autochessRoute), through the whole Worker with the
 * test switches off: admins and beta testers only, and an admin is still held to a ban, the pause and the blocks. Each of these fails without its guard.
 */

const ctx = { waitUntil: (p: Promise<unknown>) => void p.catch(() => undefined), passThroughOnException() {} } as unknown as ExecutionContext;
const now = Date.now();

afterEach(() => void vi.unstubAllGlobals());

async function world() {
  forgetSecrets();
  const { sql, d1 } = memoryDb();
  await ensureSchema(sql, d1);
  /** Every search that reached the queue: its ticket, and who. */
  const asked: { ticket: string | null; info?: { uid: string; blocks: string[]; search?: unknown } }[] = [];
  const canceled: unknown[][] = [];
  const queue = { cancel: async (...a: unknown[]) => (canceled.push(a), {}), autochessNext: async (ticket: string | null, info?: { uid: string; blocks: string[] }) => (asked.push({ ticket, info }), { searching: true, ticket: "ticket-0001", waitedMs: 0 }) };
  const games = { idFromName: (n: string) => n, get: () => ({ status: async (uid?: string) => ({ phase: "buy", yours: uid === yours.id }) }) };
  /** Whose game it is, as the object would say. */
  const yours = { id: "" };
  const env = { DB: d1, LOAD_TEST: "1", RESEND_API_KEY: "re_test", ADMIN_EMAILS: "boss@example.com, cheat+alt@example.com", MATCHMAKER: { idFromName: (n: string) => n, get: () => queue }, AUTOCHESS: games };
  const account = async (email: string) => {
    const user = await signInWithIdentity(sql, null, "email", email, {}, now);
    await markAgeOk(sql, user.id, now);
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
  return { sql, asked, canceled, post, account, play, yours, status, open };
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
  it("not someone signed out, nor a player: with a ticket or without, the queue is never asked", async () => {
    const w = await world();
    const ann = await w.account("ann@example.com");
    for (const token of [null, ann.token]) for (const ticket of ["", "ticket-0001"]) expect((await w.play(token, { ticket })).status, `${token ? "a player" : "signed out"} ${ticket}`).toBe(403);
    expect(w.asked).toEqual([]);
  });

  it("an admin, on their own account, with everyone they blocked and everyone who blocked them", async () => {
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

  it("a beta tester, whose app is told so, until an admin removes them; an address waiting for its account lets nobody in", async () => {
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
