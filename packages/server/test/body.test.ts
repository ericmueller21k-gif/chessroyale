import { describe, expect, it } from "vitest";
import { JSON_BODY_MAX, jsonBody, readCapped, readJson } from "../src/body.ts";
import { hiddenRoomResponse } from "../src/hidden-room-api.ts";
import { townHereResponse } from "../src/town-here-api.ts";
import { TOWN_BODY_MAX, townPostResponse, townRemoveResponse } from "../src/town-chat-api.ts";
import { chatPostResponse } from "../src/global-chat-api.ts";
import { handleAccountApi } from "../src/api.ts";
import { createGuest, createSession, ensureSchema, signInWithIdentity } from "../src/accounts.ts";
import { memoryDb } from "./memory-db.ts";

/**
 * The town audit, S4 (Dec 4): a route's body is read within its cap (body.ts), in pieces, so a huge one is never held whole. The
 * routes checked a size only after `request.text()` had taken all of it, and a chunked body has no content-length to refuse it by.
 */

/** A chunked POST (no content-length) that would send `chunks` pieces of `size` bytes: how many the server pulled, and whether it stopped. */
function endless(url: string, size: number, chunks: number, headers: Record<string, string> = {}) {
  const state = { pulled: 0, cancelled: false };
  const piece = new Uint8Array(size).fill(0x20);
  const body = new ReadableStream<Uint8Array>({
    pull(c) {
      if (state.pulled >= chunks) return c.close();
      state.pulled++;
      c.enqueue(piece);
    },
    cancel() {
      state.cancelled = true;
    },
  });
  const request = new Request(url, { method: "POST", headers, body, duplex: "half" } as RequestInit);
  return { request, state };
}

describe("a route's body is read within its cap (the town audit, S4)", () => {
  const post = (body: string) => new Request("https://hunchess.test/x", { method: "POST", body });

  it("readJson: the body's object; {} when it isn't JSON or isn't an object; null past the cap", async () => {
    expect(await readJson(post('{"a":1}'), 100)).toEqual({ a: 1 });
    for (const bad of ["", "not json", "[1,2]", "null", "3", '"text"']) expect(await readJson(post(bad), 100), bad).toEqual({});
    expect(await readJson(post(JSON.stringify({ a: "x".repeat(200) })), 100)).toBeNull();
    expect(await jsonBody(post(JSON.stringify({ a: "x".repeat(200) })), 100)).toEqual({});
    expect(await readJson(new Request("https://hunchess.test/x"), 100)).toEqual({});
    // A size said up front is refused before a byte is read.
    const said = endless("https://hunchess.test/x", 10, 5, { "content-length": "1000000" });
    expect(await readJson(said.request, 100)).toBeNull();
    expect(said.state.pulled).toBeLessThanOrEqual(1);
  });

  it("a chunked body with no size is stopped at the cap: 50 MB offered, about the cap read", async () => {
    const big = endless("https://hunchess.test/x", 64 * 1024, 800);
    expect(await readCapped(big.request, 1024)).toBeNull();
    expect(big.state.pulled).toBeLessThanOrEqual(3);
    expect(big.state.cancelled).toBe(true);
    const whole = endless("https://hunchess.test/x", 64 * 1024, 800);
    expect(await readJson(whole.request)).toBeNull();
    expect(whole.state.pulled * 64 * 1024).toBeLessThanOrEqual(JSON_BODY_MAX + 3 * 64 * 1024);
  });

  it("the town's routes answer 413 to it without holding it: where you are, the Hidden Boss's room, the town's chat, the global chat", async () => {
    const { sql } = memoryDb();
    await ensureSchema(sql);
    const user = await signInWithIdentity(sql, (await createGuest(sql, Date.now(), "Ann")).user, "email", "ann@example.com", {}, Date.now());
    const token = await createSession(sql, user.id, Date.now());
    const never = new Proxy({}, { get: () => () => Promise.reject(new Error("the hub was asked")) }) as never;
    const routes: [string, (r: Request) => Promise<Response>, number][] = [
      ["here", (r) => townHereResponse(r, sql, never, { token, tooYoung: false, testSwitches: false, admin: () => false }, Date.now()), 1024],
      ["hidden", (r) => hiddenRoomResponse(r, sql, never, { token, device: null, tooYoung: false, testSwitches: false, admin: () => false, paused: null }, Date.now()), 1024],
      ["town chat", (r) => townPostResponse(r, sql, never, { user, tooYoung: false, paused: false }, Date.now()), TOWN_BODY_MAX],
      ["global chat", (r) => chatPostResponse(r, sql, never, { user, tooYoung: false }, Date.now()), TOWN_BODY_MAX],
    ];
    for (const [name, route, cap] of routes) {
      const big = endless("https://hunchess.test/api", 64 * 1024, 800);
      const res = await route(big.request);
      expect(res.status, name).toBe(413);
      expect(big.state.pulled * 64 * 1024, name).toBeLessThanOrEqual(cap + 3 * 64 * 1024);
      expect(big.state.cancelled, name).toBe(true);
    }
    // (A moderator's Remove reads within the cap too: an oversized one is no line.)
    const big = endless("https://hunchess.test/api", 64 * 1024, 800);
    expect((await townRemoveResponse(big.request, never, true, Date.now())).status).toBe(400);
    expect(big.state.pulled).toBeLessThanOrEqual(3);
  });

  it("the account routes read within JSON_BODY_MAX: the claw machine, a report, a solo battle's start and finish (they took any size)", async () => {
    const { sql, d1 } = memoryDb();
    await ensureSchema(sql);
    const user = await signInWithIdentity(sql, (await createGuest(sql, Date.now(), "Ann")).user, "email", "ann@example.com", {}, Date.now());
    const token = await createSession(sql, user.id, Date.now());
    for (const path of ["/api/shop/claw", "/api/report", "/api/boss/solo/finish", "/api/boss/solo/start"]) {
      const big = endless(`https://hunchess.test${path}`, 64 * 1024, 800, { cookie: `hc_session=${token}`, "content-type": "application/json" });
      const res = await handleAccountApi(big.request, { DB: d1 } as never);
      // (Read as an empty body: each answers as it does to one, never a server error.)
      expect(res!.status, path).toBeLessThan(500);
      expect(big.state.pulled * 64 * 1024, path).toBeLessThanOrEqual(JSON_BODY_MAX + 3 * 64 * 1024);
      expect(big.state.cancelled, path).toBe(true);
    }
  });
});
