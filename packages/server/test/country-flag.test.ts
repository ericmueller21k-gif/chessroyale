import { describe, expect, it, vi } from "vitest";

// (The engine server is a Container, which needs the Workers runtime: not here.)
vi.mock("../src/engine.ts", () => ({ SERVER_RECHECK_NODES: 2_000_000, serverRecheck: async () => null, serverScoreAt: async () => null, warmEngine: async () => false, countRecluseNoResult: async () => undefined, serverAllMovesAt: async () => null }));
import { COUNTRY_CODES, cleanCountry, flagEmoji, shownFlag } from "@chessroyale/core";
import { createGuest, ensureSchema, flagsOf, getUser, profile, signInWithIdentity, type Sql } from "../src/accounts.ts";
import { handleAccountApi } from "../src/api.ts";
import { duelEntrant } from "../src/ranked.ts";
import { accountDownload, deleteAccount } from "../src/account-data.ts";
import { memoryDb } from "./memory-db.ts";

/**
 * The 1 v 1 flag (Dec 6; docs/decisions/2026-12-06-country-flags.md): the account's country, first the one it connected from (saved once,
 * never looked up again), then the player's pick; "Show my flag" on by default; the flag goes over 1 v 1's player info only while it's on.
 */

const origin = "https://hunchess.com";

async function world() {
  const { sql, d1 } = memoryDb();
  await ensureSchema(sql, d1);
  return { sql, env: { DB: d1 } };
}

/** One device's browser: its cookies kept, each request from `country` (Cloudflare's `request.cf.country`; none: not on Cloudflare). */
function device(env: object) {
  const jar = new Map<string, string>();
  const call = async (path: string, init: RequestInit & { country?: string } = {}) => {
    const headers = new Headers(init.headers);
    if (jar.size) headers.set("cookie", [...jar].map(([k, v]) => `${k}=${v}`).join("; "));
    const req = new Request(origin + path, { ...init, headers });
    if (init.country) Object.assign(req, { cf: { country: init.country } });
    const res = (await handleAccountApi(req, env as never, (async () => new Response("{}")) as unknown as typeof fetch))!;
    for (const c of res.headers.getSetCookie()) {
      const [pair] = c.split(";");
      const [k, v] = pair!.split("=") as [string, string];
      jar.set(k, v);
    }
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    return { status: res.status, body: (await res.json().catch(() => null)) as any };
  };
  const me = (country?: string) => call("/api/me", { ...(country ? { country } : {}) });
  const setFlag = (body: unknown) => call("/api/me/flag", { method: "POST", headers: { origin, "content-type": "application/json" }, body: JSON.stringify(body) });
  return { jar, call, me, setFlag };
}

describe("the flag's helpers (core's country-flag.ts)", () => {
  it("every ISO country and XK, each once; anything else is no country; the emoji is the two letters as regional indicators", () => {
    expect(COUNTRY_CODES).toHaveLength(250);
    expect(new Set(COUNTRY_CODES).size).toBe(250);
    for (const c of ["US", "DE", "XK", "GB", "JP"]) expect(cleanCountry(c)).toBe(c);
    for (const c of ["XX", "T1", "EU", "us", "USA", "", 7, null, undefined]) expect(cleanCountry(c), String(c)).toBeNull();
    expect(flagEmoji("US")).toBe("🇺🇸");
    expect(flagEmoji("DE")).toBe("\u{1F1E9}\u{1F1EA}");
    expect(shownFlag("DE", null)).toBe("DE");
    expect(shownFlag("DE", 1)).toBeNull();
    expect(shownFlag(null, null)).toBeNull();
    expect(shownFlag("XX", null)).toBeNull();
  });
});

describe("the first country: where the account first connected from, saved once", () => {
  it("a new guest gets its request's country; a later request from elsewhere (travel, a VPN) changes nothing", async () => {
    const w = await world();
    const d = device(w.env);
    expect((await d.me("DE")).body.flag).toEqual({ country: "DE", show: true });
    expect((await d.me("FR")).body.flag).toEqual({ country: "DE", show: true });
    expect((await d.call("/api/me", { method: "POST", country: "BR" })).body.flag).toEqual({ country: "DE", show: true });
    const [row] = await w.sql.all<{ country: string; flag_off: number | null }>("SELECT country, flag_off FROM users");
    expect(row).toEqual({ country: "DE", flag_off: null });
  });

  it("no country (not on Cloudflare, Tor's T1, unknown XX): nothing saved, no flag; the first real one is saved", async () => {
    const w = await world();
    const d = device(w.env);
    expect((await d.me()).body.flag).toEqual({ country: null, show: true });
    expect((await d.me("XX")).body.flag).toEqual({ country: null, show: true });
    expect((await d.me("T1")).body.flag).toEqual({ country: null, show: true });
    expect((await d.me("CA")).body.flag).toEqual({ country: "CA", show: true });
    expect((await d.me("US")).body.flag).toEqual({ country: "CA", show: true });
  });

  it("a load that lost the race (another tab saved first) answers with the country saved, never its own guess (#1290's review, m1)", async () => {
    const { sql } = await world();
    const g = (await createGuest(sql, Date.UTC(2026, 11, 6))).user;
    // (Another tab's first load saves FR between this load's read and its write.)
    const racing: Sql = {
      run: (q, ...p) => sql.run(q, ...p),
      all: (q, ...p) => sql.all(q, ...p),
      batch: (s) => sql.batch(s),
      first: async (q, ...p) => {
        if (q.startsWith("UPDATE users SET country")) await sql.run("UPDATE users SET country = 'FR' WHERE id = ?", g.id);
        return sql.first(q, ...p);
      },
    };
    expect((await profile(racing, g, undefined, { country: "DE" })).flag).toEqual({ country: "FR", show: true });
    expect(await sql.first("SELECT country FROM users WHERE id = ?", g.id)).toEqual({ country: "FR" });
  });
});

describe("Settings' 1 V 1: POST /api/me/flag", () => {
  it("Show my flag off and on, and a country from the list; anything else refused, nothing changed", async () => {
    const w = await world();
    const d = device(w.env);
    await d.me("US");
    expect(await d.setFlag({ show: false })).toEqual({ status: 200, body: { flag: { country: "US", show: false } } });
    expect((await d.me("US")).body.flag).toEqual({ country: "US", show: false });
    // (The country can change while the flag is off, and it's kept for when it's on again.)
    expect((await d.setFlag({ country: "JP" })).body.flag).toEqual({ country: "JP", show: false });
    expect((await d.setFlag({ show: true })).body.flag).toEqual({ country: "JP", show: true });
    for (const bad of [{ country: "ZZ" }, { country: "jp" }, { country: 5 }, { show: true, country: "XX" }]) {
      const r = await d.setFlag(bad);
      expect(r.status, JSON.stringify(bad)).toBe(400);
      expect(r.body.message).toBe("Pick a country from the list.");
    }
    expect((await d.setFlag({})).status).toBe(400);
    expect((await d.setFlag({ show: "no" })).status).toBe(400);
    expect((await d.me()).body.flag).toEqual({ country: "JP", show: true });
  });

  it("a device that answered too young may set it too (a country is never a name); no account on the device: refused", async () => {
    const w = await world();
    const d = device(w.env);
    await d.me("US");
    d.jar.set("hc_age", "under");
    // (PATCH /api/me refuses this device's guest: its name and icon stay the defaults.)
    expect((await d.call("/api/me", { method: "PATCH", headers: { origin, "content-type": "application/json" }, body: JSON.stringify({ pawn: "black" }) })).status).toBe(403);
    expect(await d.setFlag({ show: false })).toEqual({ status: 200, body: { flag: { country: "US", show: false } } });
    expect((await device(w.env).setFlag({ show: false })).status).toBe(401);
  });
});

describe("1 v 1's player info carries the flag only while it shows", () => {
  it("duelEntrant: the country while on; off, or none known, no field at all", async () => {
    const { sql } = await world();
    const { user } = await createGuest(sql, Date.now(), "Ann");
    expect("flag" in (await duelEntrant(sql, user)).player).toBe(false);
    await sql.run("UPDATE users SET country = 'DE' WHERE id = ?", user.id);
    expect((await duelEntrant(sql, user)).player.flag).toBe("DE");
    await sql.run("UPDATE users SET flag_off = 1 WHERE id = ?", user.id);
    expect("flag" in (await duelEntrant(sql, user)).player).toBe(false);
  });

  it("flagsOf: each account that shows one, by id (the Weekly Cup's boards)", async () => {
    const { sql } = await world();
    const ids = [];
    for (const [name, country, off] of [["Ann", "US", null], ["Bo", "DE", 1], ["Cy", null, null], ["Di", "JP", null]] as const) {
      const { user } = await createGuest(sql, Date.now(), name);
      await sql.run("UPDATE users SET country = ?, flag_off = ? WHERE id = ?", country, off, user.id);
      ids.push(user.id);
    }
    const flags = await flagsOf(sql, ids);
    expect([...flags.entries()].sort()).toEqual([[ids[0], "US"], [ids[3], "JP"]].sort());
    expect((await flagsOf(sql, [])).size).toBe(0);
  });
});

describe("a guest signing in to an existing account (the review of #1290, M2)", () => {
  it("the guest's Show my flag off carries; its country fills only an account that has none; the account's own country stays", async () => {
    const { sql } = await world();
    const T = Date.UTC(2026, 11, 6);
    const flagOf = (id: string) => sql.first<{ country: string | null; flag_off: number | null }>("SELECT country, flag_off FROM users WHERE id = ?", id);
    const set = (id: string, country: string | null, off: number | null) => sql.run("UPDATE users SET country = ?, flag_off = ? WHERE id = ?", country, off, id);
    /** An account made earlier, with this flag. */
    const account = async (email: string, country: string | null, off: number | null) => {
      const u = await signInWithIdentity(sql, (await createGuest(sql, T - 60_000)).user, "email", email, {}, T - 60_000);
      await set(u.id, country, off);
      return u.id;
    };
    /** A guest on a new device, with this flag, signs in to it: the guest's row goes. */
    const guestSignsIn = async (email: string, country: string | null, off: number | null) => {
      const g = (await createGuest(sql, T)).user;
      await set(g.id, country, off);
      expect((await signInWithIdentity(sql, g, "email", email, {}, T)).id).not.toBe(g.id);
      expect(await getUser(sql, g.id)).toBeNull();
    };
    // The review's case: the account's flag never touched (US, on); the guest turned it off. Off wins; the account's country stays.
    const a = await account("a@example.com", "US", null);
    await guestSignsIn("a@example.com", "DE", 1);
    expect(await flagOf(a)).toEqual({ country: "US", flag_off: 1 });
    // An account with no country yet (made before flags) takes the guest's, and stays on.
    const b = await account("b@example.com", null, null);
    await guestSignsIn("b@example.com", "FR", null);
    expect(await flagOf(b)).toEqual({ country: "FR", flag_off: null });
    // An account turned off stays off when the guest's is on; a guest with no country takes nothing from it.
    const c = await account("c@example.com", "GB", 1);
    await guestSignsIn("c@example.com", null, null);
    expect(await flagOf(c)).toEqual({ country: "GB", flag_off: 1 });
  });
});

describe("Download my data and Delete account include it", () => {
  it("the download's account row has the country and the switch; deleting removes them with the row", async () => {
    const w = await world();
    const d = device(w.env);
    const id = (await d.me("NO")).body.user.id as string;
    await d.setFlag({ show: false });
    const user = (await getUser(w.sql, id))!;
    const out = (await accountDownload(w.sql, user, Date.now())) as { account: { country: string; flag_off: number } };
    expect(out.account).toMatchObject({ country: "NO", flag_off: 1 });
    await deleteAccount(w.sql, user, Date.now());
    expect(await w.sql.all("SELECT country FROM users WHERE id = ?", id)).toEqual([]);
  });
});
