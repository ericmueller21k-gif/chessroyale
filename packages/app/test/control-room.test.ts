import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Refused, ask } from "../src/control/api.ts";
import { pathOf, routeOf, type Route } from "../src/control/routes.ts";

const SRC = join(import.meta.dirname, "../src");

describe("the Control Room's addresses", () => {
  it("each page's address opens that page", () => {
    const pages: Route[] = [
      { page: "home" },
      { page: "players", find: "" },
      { page: "players", find: "maple & co" },
      { page: "player", id: "a/b %" },
      { page: "give", to: null },
      { page: "give", to: "u_1" },
      { page: "change" },
      { page: "requests" },
      { page: "request", n: 31 },
    ];
    for (const r of pages) {
      const u = new URL(pathOf(r), "https://control.test");
      expect(routeOf(u.pathname, u.search)).toEqual(r);
    }
  });
  it("any other address is no page, the server's admin pages too", () => {
    for (const p of ["/admin/fairplay", "/nope", "/requests/0", "/requests/x", "/players/a/b", "/change/1", "/players/%"]) expect(routeOf(p)).toEqual({ page: "missing" });
  });
});

describe("the Control Room's requests", () => {
  afterEach(() => vi.unstubAllGlobals());
  const answers = (res: Response | Error) => {
    const f = vi.fn(async () => {
      if (res instanceof Error) throw res;
      return res;
    });
    vi.stubGlobal("fetch", f);
    return f;
  };
  it("hands on an answer, and sends a change once", async () => {
    const f = answers(Response.json({ ok: 1 }));
    expect(await ask("/api/x", { a: 1 })).toEqual({ ok: 1 });
    expect(f).toHaveBeenCalledTimes(1);
    expect(f).toHaveBeenCalledWith("/api/x", expect.objectContaining({ method: "POST", credentials: "same-origin", redirect: "manual", body: '{"a":1}' }));
  });
  it("says the server's own line when refused, and never asks again by itself", async () => {
    const f = answers(Response.json({ message: "That's today's limit." }, { status: 429 }));
    await expect(ask("/api/x", {})).rejects.toEqual(new Refused("That's today's limit.", 429));
    expect(f).toHaveBeenCalledTimes(1);
  });
  it("a page in place of an answer, no connection and a lost sign-in each say so", async () => {
    answers(new Response("<!doctype html>", { status: 200 }));
    await expect(ask("/api/x")).rejects.toThrow("Something went wrong on the server.");
    answers(new TypeError("failed"));
    await expect(ask("/api/x")).rejects.toMatchObject({ status: 0 });
    answers(Response.json({}, { status: 401 }));
    await expect(ask("/api/x")).rejects.toThrow("You need to sign in again.");
  });
});

it("the game never imports the Control Room, so none of it is in the game's files", () => {
  const files = readdirSync(SRC, { recursive: true, encoding: "utf8" }).filter((f) => /\.tsx?$/.test(f) && !f.startsWith("control/"));
  expect(files.length).toBeGreaterThan(300);
  expect(files.filter((f) => /["'](?:\.{1,2}\/)+control\//.test(readFileSync(join(SRC, f), "utf8")))).toEqual([]);
});
