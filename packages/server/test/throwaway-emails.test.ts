import { describe, expect, it } from "vitest";
import { createGuest, ensureSchema, startEmailCode, userFromToken } from "../src/accounts.ts";
import { handleAccountApi } from "../src/api.ts";
import { THROWAWAY_DOMAINS } from "../src/throwaway-domains.ts";
import { THROWAWAY_LINE, newThrowaway, throwawayAddress } from "../src/throwaway-emails.ts";
import { memoryDb } from "./memory-db.ts";

/**
 * Throwaway email addresses (Dec 17; throwaway-emails.ts; docs/decisions/2026-12-17-throwaway-emails.md): an address at a throwaway domain,
 * or under one, can't make an account or be added to one by an emailed code; an account that already has one keeps signing in with it.
 */

const origin = "https://hunchess.com";

/** The account API with email sign-in set up, its emails caught (`sent`: each one's address and code). */
async function setUp() {
  const { sql, d1 } = memoryDb();
  await ensureSchema(sql, d1);
  const sent: { to: string; code: string }[] = [];
  const fetcher = (async (_url: string, init: RequestInit) => {
    const b = JSON.parse(String(init.body)) as { to: string[]; subject: string };
    sent.push({ to: b.to[0]!, code: /^(\S+) is your/.exec(b.subject)?.[1] ?? "" });
    return new Response("{}");
  }) as unknown as typeof fetch;
  const env = { DB: d1, RESEND_API_KEY: "re_test" };
  const call = (path: string, body: unknown, cookie: string) =>
    handleAccountApi(new Request(`${origin}${path}`, { method: "POST", headers: { origin, "content-type": "application/json", cookie }, body: JSON.stringify(body) }), env as never, fetcher) as Promise<Response>;
  /** A browser that answered the age question "old enough", on a guest's session. */
  const browser = async () => {
    const jar = `hc_session=${(await createGuest(sql, Date.now())).token}`;
    expect((await call("/api/auth/age", { oldEnough: true }, jar)).status).toBe(200);
    return `${jar}; hc_age=ok`;
  };
  return { sql, sent, call, browser };
}
const sessionOf = (res: Response) => /hc_session=([^;]+)/.exec(res.headers.getSetCookie().find((c) => c.startsWith("hc_session=")) ?? "")?.[1] ?? null;
const messageOf = async (res: Response) => ((await res.json()) as { message?: string }).message;

describe("throwaway email addresses (Dec 17)", () => {
  it("the list: throwaway services and the domains under them are caught, real providers aren't; sorted, once each, and small", () => {
    for (const a of ["x@mailinator.com", "x@guerrillamail.com", "x@10minutemail.com", "x@yopmail.com", "x@sharklasers.com", "x@a.b.mailinator.com", "x@mailinator.com."]) {
      expect(throwawayAddress(a), a).toBe(true);
    }
    const real =
      "gmail.com googlemail.com outlook.com hotmail.com live.com msn.com yahoo.com aol.com icloud.com me.com mac.com proton.me protonmail.com pm.me gmx.com gmx.de web.de mail.com zoho.com fastmail.com tutanota.com yandex.ru mail.ru qq.com 163.com naver.com comcast.net verizon.net att.net btinternet.com orange.fr free.fr libero.it t-online.de hotmail.co.uk yahoo.co.uk uol.com.br hunchess.com example.com";
    for (const d of real.split(" ")) expect(throwawayAddress(`ann@${d}`), d).toBe(false);
    // (Not an address, or a domain with one label: never.)
    expect(throwawayAddress("mailinator.com")).toBe(false);
    expect(throwawayAddress("ann@com")).toBe(false);
    // The bundled list (scripts/throwaway-domains.mjs writes it): each a lowercase domain, once, in order; and small on the Worker.
    const lines = THROWAWAY_DOMAINS.split("\n").filter(Boolean);
    expect(lines.length).toBeGreaterThan(5000);
    expect(lines.every((d) => /^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(d))).toBe(true);
    expect([...new Set(lines)].sort()).toEqual(lines);
    expect(THROWAWAY_DOMAINS.length).toBeLessThan(250_000);
  });

  it("a new account by a throwaway address is refused at the start with the line, and no email goes out; a real address gets its code", async () => {
    const s = await setUp();
    const jar = await s.browser();
    const refused = await s.call("/api/auth/email/start", { email: "  Newbie@Mailinator.com " }, jar);
    expect(refused.status).toBe(400);
    expect(await messageOf(refused)).toBe(THROWAWAY_LINE);
    expect(s.sent).toEqual([]);
    expect(await s.sql.first("SELECT 1 FROM email_codes WHERE email = 'newbie@mailinator.com'")).toBeNull();
    // A real address: its code goes out, and it signs up.
    expect((await s.call("/api/auth/email/start", { email: "newbie@example.com" }, jar)).status).toBe(200);
    expect(s.sent.map((e) => e.to)).toEqual(["newbie@example.com"]);
    const done = await s.call("/api/auth/email/verify", { email: "newbie@example.com", code: s.sent[0]!.code }, jar);
    expect(done.status).toBe(200);
  });

  it("an account that already has a throwaway address keeps signing in with it, from a new device too", async () => {
    const s = await setUp();
    // An account made before the block, on a throwaway address.
    const old = (await createGuest(s.sql, Date.now(), "Olga")).user;
    await s.sql.run("UPDATE users SET email = 'olga@yopmail.com', age_ok_at = 1 WHERE id = ?", old.id);
    expect(await newThrowaway(s.sql, "olga@yopmail.com")).toBe(false);
    const jar = await s.browser();
    expect((await s.call("/api/auth/email/start", { email: "olga@yopmail.com" }, jar)).status).toBe(200);
    expect(s.sent.map((e) => e.to)).toEqual(["olga@yopmail.com"]);
    const done = await s.call("/api/auth/email/verify", { email: "olga@yopmail.com", code: s.sent[0]!.code }, jar);
    expect(done.status).toBe(200);
    expect((await userFromToken(s.sql, sessionOf(done), Date.now()))?.id).toBe(old.id);
  });

  it("adding a throwaway address to an account is refused; a code sent before the block makes nothing and is spent", async () => {
    const s = await setUp();
    // A signed-in account (a real address) asks to add a throwaway one as a way in: refused at the start, nothing sent.
    const jar = await s.browser();
    expect((await s.call("/api/auth/email/start", { email: "ann@example.com" }, jar)).status).toBe(200);
    const signedIn = await s.call("/api/auth/email/verify", { email: "ann@example.com", code: s.sent[0]!.code }, jar);
    const annJar = `hc_session=${sessionOf(signedIn)}; hc_age=ok`;
    const add = await s.call("/api/auth/email/start", { email: "ann@guerrillamail.com" }, annJar);
    expect([add.status, await messageOf(add)]).toEqual([400, THROWAWAY_LINE]);
    expect(s.sent).toHaveLength(1);
    // A code emailed before the block (made here as the start made it then): its check refuses, makes no account, and spends the code.
    const late = await startEmailCode(s.sql, "late@guerrillamail.com", Date.now(), "re_test");
    if (!late.ok || !late.code) throw new Error("no code");
    const other = await s.browser();
    const check = await s.call("/api/auth/email/verify", { email: "late@guerrillamail.com", code: late.code }, other);
    expect([check.status, await messageOf(check)]).toEqual([400, THROWAWAY_LINE]);
    expect(await s.sql.first("SELECT 1 FROM users WHERE email = 'late@guerrillamail.com'")).toBeNull();
    const again = await s.call("/api/auth/email/verify", { email: "late@guerrillamail.com", code: late.code }, other);
    expect(again.status).toBe(400);
    expect(await messageOf(again)).not.toBe(THROWAWAY_LINE);
  });
});
