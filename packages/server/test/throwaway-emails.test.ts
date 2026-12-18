import { describe, expect, it, vi } from "vitest";
import { cleanEmail, createGuest, ensureSchema, signInWithIdentity, startEmailCode, userFromToken } from "../src/accounts.ts";
import { SENDS_FROM_HERE, TURNSTILE_LINE, handleAccountApi } from "../src/api.ts";
import { THROWAWAY_DOMAINS } from "../src/throwaway-domains.ts";
import { PRIVACY_RELAYS, THROWAWAY_LINE, newThrowaway, throwawayAddress } from "../src/throwaway-emails.ts";
import { memoryDb } from "./memory-db.ts";

/**
 * Throwaway email addresses (Dec 17; throwaway-emails.ts; docs/decisions/2026-12-17-throwaway-emails.md): an address at a throwaway domain,
 * or under one, can't make an account or be added to one by an emailed code; an account that already has one keeps signing in with it.
 * A privacy relay's address is never refused (the outside review of #1449).
 */

/**
 * The privacy relays' domains, written out here (not read from PRIVACY_RELAYS, so one taken off that list fails this file): Apple's Hide
 * My Email, DuckDuckGo, Firefox Relay, Proton Pass, SimpleLogin.
 */
const RELAY_DOMAINS =
  "privaterelay.appleid.com icloud.com duck.com mozmail.com relay.firefox.com passmail.net passmail.com passinbox.com passfwd.com simplelogin.com simplelogin.co simplelogin.io simplelogin.fr aleeas.com slmail.me slmails.com silomails.com 8alias.com 8shield.net dralias.com".split(
    " ",
  );
/** Look-alike spellings of mailinator.com that a mail service may read as it: a fullwidth m, an ideographic full stop, a soft hyphen, "%6d". */
const LOOK_ALIKES = ["x@\uFF4Dailinator.com", "x@sub.mailinator\u3002com", "x@mail\u00ADinator.com", "x@%6dailinator.com", "x@MAILINATOR.COM", "x@mailinator.com.."];

const origin = "https://hunchess.com";

/** The account API with email sign-in set up, its emails caught (`sent`: each one's address and code). `more`: more of its environment. */
async function setUp(more: Record<string, unknown> = {}) {
  const { sql, d1 } = memoryDb();
  await ensureSchema(sql, d1);
  const sent: { to: string; code: string }[] = [];
  const fetcher = (async (_url: string, init: RequestInit) => {
    const b = JSON.parse(String(init.body)) as { to: string[]; subject: string };
    sent.push({ to: b.to[0]!, code: /^(\S+) is your/.exec(b.subject)?.[1] ?? "" });
    return new Response("{}");
  }) as unknown as typeof fetch;
  const env = { DB: d1, RESEND_API_KEY: "re_test", ...more };
  const call = (path: string, body: unknown, cookie: string, headers: Record<string, string> = {}) =>
    handleAccountApi(new Request(`${origin}${path}`, { method: "POST", headers: { origin, "content-type": "application/json", cookie, ...headers }, body: JSON.stringify(body) }), env as never, fetcher) as Promise<Response>;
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
    // A look-alike spelling of a listed domain is the same domain (the review's normalization finding); a real one beyond ASCII isn't refused.
    for (const a of LOOK_ALIKES) expect(throwawayAddress(a), JSON.stringify(a)).toBe(true);
    expect(throwawayAddress("ann@m\u00FCnchen.de")).toBe(false);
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

  it("the start asks the caller's limit and Turnstile before it says a throwaway address is new, so nobody asks about addresses faster than for codes", async () => {
    // A caller over the limit (SIGNIN_LIMIT): the limit's answer for a new throwaway address, as for any address.
    const limited = await setUp({ SIGNIN_LIMIT: { limit: async () => ({ success: false }) } });
    const over = await limited.call("/api/auth/email/start", { email: "new@mailinator.com" }, await limited.browser(), { "cf-connecting-ip": "203.0.113.7" });
    expect([over.status, await messageOf(over)]).toEqual([429, SENDS_FROM_HERE]);
    // Turnstile on and not passed: its answer.
    const guarded = await setUp({ TURNSTILE_SITE_KEY: "site-key", TURNSTILE_SECRET_KEY: "secret-key" });
    const unchecked = await guarded.call("/api/auth/email/start", { email: "new@mailinator.com" }, await guarded.browser());
    expect([unchecked.status, await messageOf(unchecked)]).toEqual([403, TURNSTILE_LINE]);
  });

  it("a look-alike spelling of a throwaway domain is refused at the start and at the check, and nothing is sent or made", async () => {
    const s = await setUp();
    const jar = await s.browser();
    for (const typed of LOOK_ALIKES.slice(0, 4)) {
      const refused = await s.call("/api/auth/email/start", { email: typed }, jar);
      expect([refused.status, await messageOf(refused)], JSON.stringify(typed)).toEqual([400, THROWAWAY_LINE]);
    }
    expect(s.sent).toEqual([]);
    expect(await s.sql.first("SELECT 1 FROM email_codes")).toBeNull();
    // A code for one, as if emailed before the block: its check refuses and makes no account.
    const late = await startEmailCode(s.sql, LOOK_ALIKES[0]!, Date.now(), "re_test");
    if (!late.ok || !late.code) throw new Error("no code");
    const check = await s.call("/api/auth/email/verify", { email: LOOK_ALIKES[0], code: late.code }, jar);
    expect([check.status, await messageOf(check)]).toEqual([400, THROWAWAY_LINE]);
    expect(await s.sql.first("SELECT 1 FROM users WHERE email IS NOT NULL")).toBeNull();
  });

  it("an address is a plain one: a name, a comment or a literal around it, which a mail service may send to another address, isn't taken", async () => {
    // (Resend takes "Name <address>": kept whole, "ann<late@mailinator.com>" would be one address to us and another to it.)
    const dressed = ["ann<late@mailinator.com>", "<late@mailinator.com>", "late@mailinator.com(home)", "(home)late@mailinator.com", '"late"@mailinator.com', "late@[203.0.113.5]", "late@mailinator.com,ann@example.com", "late@mailinator.com;", "ann:late@mailinator.com", "late\\@mailinator.com"];
    for (const typed of dressed) expect(cleanEmail(typed), typed).toBeNull();
    // Plain addresses are kept as before, the marks real ones use and a domain beyond ASCII too.
    for (const typed of ["ann@example.com", "ann.o'neil+chess@example.co.uk", "ann_b-c@sub.example.com", "a!b#c$d%e&f*g=h?i^j`k{l|m}n~o/p@example.com", "ann@m\u00FCnchen.de", "ann_x7@privaterelay.appleid.com"]) {
      expect(cleanEmail(`  ${typed.toUpperCase()} `), typed).toBe(typed);
    }
    // At the routes: not an address, so no code is sent or checked.
    const s = await setUp();
    const jar = await s.browser();
    const start = await s.call("/api/auth/email/start", { email: "ann<late@mailinator.com>" }, jar);
    expect([start.status, await messageOf(start)]).toEqual([400, "That doesn't look like an email address."]);
    expect((await s.call("/api/auth/email/verify", { email: "ann<late@mailinator.com>", code: "123456" }, jar)).status).toBe(400);
    expect(s.sent).toEqual([]);
    expect(await s.sql.first("SELECT 1 FROM email_codes")).toBeNull();
  });

  it("a privacy relay's address is never refused: Apple's Hide My Email, DuckDuckGo, Firefox Relay, Proton Pass and SimpleLogin get their code and sign up", async () => {
    // Each relay's domain, a name under it and other spellings of it; and each is on PRIVACY_RELAYS, so the list can't refuse it later.
    for (const d of RELAY_DOMAINS) {
      for (const a of [`ann@${d}`, `ann@mask.${d}`, `ann@${d.toUpperCase()}`, `ann@${d}.`]) expect(throwawayAddress(a), a).toBe(false);
      expect(PRIVACY_RELAYS, d).toContain(d);
    }
    expect(throwawayAddress("ann@private.icloud.com")).toBe(false);
    // Through the real routes, one address of each service: the code goes out and the account is made.
    const s = await setUp();
    const addresses = ["ann_x7@privaterelay.appleid.com", "glade.owl.0x@icloud.com", "ann@duck.com", "ab12cd@mozmail.com", "shop@ann.mozmail.com", "ann.shop123@passmail.net", "ann.x1@simplelogin.com", "ann@aleeas.com"];
    for (const address of addresses) {
      const jar = await s.browser();
      expect((await s.call("/api/auth/email/start", { email: address }, jar)).status, address).toBe(200);
      const mail = s.sent.at(-1)!;
      expect(mail.to).toBe(address);
      const done = await s.call("/api/auth/email/verify", { email: address, code: mail.code }, jar);
      expect(done.status, address).toBe(200);
      expect((await userFromToken(s.sql, sessionOf(done), Date.now()))?.email).toBe(address);
    }
    expect(s.sent).toHaveLength(addresses.length);
  });

  it("a refreshed list that names a privacy relay still refuses none of them", async () => {
    // The list as a refresh might leave it: every relay's domain, a name under one, the domain above Apple's, and a throwaway service.
    vi.resetModules();
    vi.doMock("../src/throwaway-domains.ts", () => ({ THROWAWAY_DOMAINS: `\n${[...RELAY_DOMAINS, "spam.mozmail.com", "appleid.com", "mailinator.com"].join("\n")}\n` }));
    try {
      const refreshed = await import("../src/throwaway-emails.ts");
      for (const d of RELAY_DOMAINS) for (const a of [`ann@${d}`, `ann@mask.${d}`]) expect(refreshed.throwawayAddress(a), a).toBe(false);
      expect(refreshed.throwawayAddress("ann@spam.mozmail.com")).toBe(false);
      // (The swapped list is the one read: a relay's parent domain and a throwaway service on it are refused.)
      expect(refreshed.throwawayAddress("ann@appleid.com")).toBe(true);
      expect(refreshed.throwawayAddress("ann@mailinator.com")).toBe(true);
    } finally {
      vi.doUnmock("../src/throwaway-domains.ts");
      vi.resetModules();
    }
  });

  it("a Google sign-in isn't checked: a Google account made with a throwaway address makes one account, which a code to that address then signs in to", async () => {
    // (The one other place an account gets an email: accounts.ts adoptGoogleEmail, the address Google verified. One account per Google account.)
    const s = await setUp();
    const made = await signInWithIdentity(s.sql, null, "google", "google-sub-1", { email: "gina@mailinator.com" }, Date.now());
    expect(made.email).toBe("gina@mailinator.com");
    expect(await newThrowaway(s.sql, "gina@mailinator.com")).toBe(false);
    const jar = await s.browser();
    expect((await s.call("/api/auth/email/start", { email: "gina@mailinator.com" }, jar)).status).toBe(200);
    const done = await s.call("/api/auth/email/verify", { email: "gina@mailinator.com", code: s.sent[0]!.code }, jar);
    expect((await userFromToken(s.sql, sessionOf(done), Date.now()))?.id).toBe(made.id);
    expect((await s.sql.first<{ n: number }>("SELECT COUNT(*) AS n FROM users WHERE email IS NOT NULL OR google_sub IS NOT NULL"))?.n).toBe(1);
  });
});
