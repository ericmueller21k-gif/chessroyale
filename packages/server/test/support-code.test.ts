import { afterEach, describe, expect, it, vi } from "vitest";
import { BUY_LINES, PASSWORD, SIGN_UP_LINES as L } from "@chessroyale/core";
import { createSession, ensureSchema, signInWithIdentity } from "../src/accounts.ts";
import { handleAccountApi } from "../src/api.ts";
import { setCase } from "../src/fairplay.ts";
import { PAY_LINES, checkSupportCode, handlePaymentsAdmin } from "../src/payments-admin.ts";
import { supportCode } from "../src/support-code.ts";
import { memoryDb } from "./memory-db.ts";

/**
 * The code a closed account's player emails to show it's theirs (Dec 24; support-code.ts, docs/areas/accounts.md): shown only after
 * a proven sign-in, checked only by an admin on that account's page, kept nowhere.
 */

vi.mock("@cloudflare/containers", () => ({ Container: class {}, getContainer: () => null }));

const origin = "https://hunchess.com";
const PASS = "seven green lanterns";
const KEY = "k".repeat(40);
const T0 = Date.UTC(2026, 11, 24, 12);
const DAY = 86_400_000;
const CODE = /^[0-9A-HJKMNP-TV-Z]{5}-[0-9A-HJKMNP-TV-Z]{5}$/;

async function world() {
  vi.useFakeTimers({ now: T0, toFake: ["Date"] });
  const { db, sql, d1 } = memoryDb();
  await ensureSchema(sql, d1);
  const codes = new Map<string, string>();
  const google = { sub: "g-1", email: "gia@gmail.com" };
  const fetcher = (async (url: string, init: RequestInit) => {
    if (url.startsWith("https://api.resend.com")) {
      const b = JSON.parse(String(init.body)) as { to: string[]; subject: string };
      const code = /(\d{6}) is your/.exec(b.subject)?.[1];
      if (code) codes.set(b.to[0]!, code);
      return new Response("{}");
    }
    return new Response(JSON.stringify({ id_token: `x.${btoa(JSON.stringify({ sub: google.sub, aud: "cid", email: google.email, email_verified: true }))}.y` }));
  }) as unknown as typeof fetch;
  const env: Record<string, unknown> = { DB: d1, RESEND_API_KEY: "re_test", GOOGLE_CLIENT_ID: "cid", GOOGLE_CLIENT_SECRET: "secret", PASSWORD_KEY: KEY, ADMIN_EMAILS: "eric@example.com" };
  const browser = () => {
    const jar = new Map<string, string>();
    const call = async (path: string, init: RequestInit = {}) => {
      const headers = new Headers(init.headers);
      if (jar.size) headers.set("cookie", [...jar].map(([k, v]) => `${k}=${v}`).join("; "));
      const res = (await handleAccountApi(new Request(origin + path, { ...init, headers }), env as never, fetcher))!;
      for (const c of res.headers.getSetCookie()) {
        const [k, v] = c.split(";")[0]!.split("=") as [string, string];
        if (/max-age=0/i.test(c)) jar.delete(k);
        else jar.set(k, v);
      }
      return { status: res.status, text: res.status === 302 ? "" : await res.text(), location: res.headers.get("location") };
    };
    const post = (path: string, body: unknown) => call(path, { method: "POST", headers: { origin, "content-type": "application/json" }, body: JSON.stringify(body) });
    return {
      jar,
      post,
      code: () => jar.get("hc_support"),
      signUp: async (name: string, email?: string) => (JSON.parse((await post("/api/auth/signup", { name, password: PASS, ...(email ? { email } : {}) })).text) as { user: { id: string } }).user.id,
      signIn: (who: string, password = PASS) => post("/api/auth/password", { who, password }),
      byCode: async (email: string) => {
        vi.setSystemTime(Date.now() + 31_000);
        await post("/api/auth/email/start", { email });
        return post("/api/auth/email/verify", { email, code: codes.get(email) });
      },
      google: async () => {
        const state = new URL((await call("/api/auth/google/start?next=/")).location!).searchParams.get("state");
        return call(`/api/auth/google/callback?state=${state}&code=c`);
      },
    };
  };
  const close = (id: string) => sql.run("UPDATE users SET closed_at = ?, closed_reason = 'chargebacks' WHERE id = ?", Date.now(), id);
  const ban = (id: string) => setCase(sql, id, "banned", "admin:eric@example.com", "engine moves", Date.now());
  const check = (id: string, code: string) => checkSupportCode(sql, env, id, code, Date.now());
  return { db, sql, env, google, codes, browser, close, ban, check };
}
type World = Awaited<ReturnType<typeof world>>;
const right = (at = Date.now()) => PAY_LINES.codeRight(Math.floor(at / DAY) * DAY);
/** Ann, with a username and a password only, and the code shown to her after she signed in to her closed account. */
async function shown(w: World) {
  const id = await w.browser().signUp("Ann");
  await w.close(id);
  const b = w.browser();
  await b.signIn("Ann");
  return { id, code: b.code()! };
}
afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe("a support code is shown only after a proven sign-in", () => {
  it("to a closed account's right password, never a banned one's; a wrong one answers as for any account, with no code", async () => {
    const w = await world();
    const ids = { Ann: await w.browser().signUp("Ann"), Bo: await w.browser().signUp("Bo") };
    await w.browser().signUp("Cy");
    const wrongCy = await w.browser().signIn("Cy", "not the password");
    await w.close(ids.Ann);
    await w.ban(ids.Bo);
    for (const who of ["Ann", "Bo"] as const) {
      const guess = w.browser();
      const wrong = await guess.signIn(who, "not the password");
      expect([wrong.status, wrong.text], who).toEqual([wrongCy.status, wrongCy.text]);
      expect(guess.code(), who).toBeUndefined();
      const b = w.browser();
      const answer = await b.signIn(who);
      expect(answer.status).toBe(403);
      expect(b.jar.has("hc_session")).toBe(false);
      if (who === "Bo") {
        expect(b.code()).toBeUndefined();
        expect(await w.check(ids.Bo, (await supportCode(w.env, (await w.sql.first<{ id: string; pass_at: number }>("SELECT id, pass_at FROM users WHERE id = ?", ids.Bo))!, Date.now()))!)).toBe(PAY_LINES.codeBanned);
        continue;
      }
      expect(b.code(), who).toMatch(CODE);
      expect(answer.text).not.toContain(b.code()!);
      expect(await w.check(ids[who], b.code()!)).toContain(right());
    }
    expect(JSON.parse((await w.browser().signIn("Ann")).text)).toEqual({ message: BUY_LINES.closed, closed: true });
  });

  it("past the limit on wrong passwords there's no code, even for the right one", async () => {
    const w = await world();
    const id = await w.browser().signUp("Ann");
    await w.close(id);
    for (let i = 0; i < PASSWORD.wrongPerHour; i++) await w.browser().signIn("Ann", "not the password");
    const b = w.browser();
    expect(JSON.parse((await b.signIn("Ann")).text)).toMatchObject({ message: L.tooMany });
    expect(b.code()).toBeUndefined();
    // (Every wrong password is hashed for real: about 3 s on a quiet computer.)
  }, 30_000);

  it("to an open account, or in Settings, never; a sign-in that works clears the last one", async () => {
    const w = await world();
    const { id } = await shown(w);
    await w.browser().signUp("Cy");
    const b = w.browser();
    await b.signIn("Ann");
    expect(b.code()).toMatch(CODE);
    await w.sql.run("UPDATE users SET closed_at = NULL WHERE id = ?", id);
    expect((await w.browser().signIn("Ann")).status).toBe(200);
    const open = w.browser();
    await open.signIn("Cy");
    expect(open.code()).toBeUndefined();
  });

  it("a later refusal without a code of its own clears the last one", async () => {
    const w = await world();
    const mail = await signInWithIdentity(w.sql, null, "email", "pia@gmail.com", {}, T0);
    await w.close(mail.id);
    const b = w.browser();
    await b.byCode("pia@gmail.com");
    expect(b.code()).toMatch(CODE);
    await w.ban(mail.id);
    expect((await b.byCode("pia@gmail.com")).status).toBe(403);
    expect(b.code()).toBeUndefined();
  });

  it("by an emailed code, and by Google: its own account, or an address Google vouches for, never one it doesn't; a ban's answer has none", async () => {
    const w = await world();
    const mail = await signInWithIdentity(w.sql, null, "email", "pia@gmail.com", {}, T0);
    const own = await signInWithIdentity(w.sql, null, "google", "g-own", {}, T0);
    const far = await signInWithIdentity(w.sql, null, "email", "far@example.com", {}, T0);
    for (const act of ["close", "ban"] as const) {
      for (const u of [mail, own, far]) await w[act](u.id);
      const b = w.browser();
      expect((await b.byCode("pia@gmail.com")).status).toBe(403);
      if (act === "ban") expect(b.code()).toBeUndefined();
      else expect(await w.check(mail.id, b.code()!)).toContain(right());
      for (const [sub, email, u] of [["g-own", "other@example.com", own], ["g-new", "pia@gmail.com", mail]] as const) {
        Object.assign(w.google, { sub, email });
        const g = w.browser();
        await g.google();
        expect(g.jar.has("hc_session")).toBe(false);
        if (act === "ban") {
          expect(g.code(), sub).toBeUndefined();
          continue;
        }
        const its = (await w.sql.first<{ id: string }>("SELECT id FROM users WHERE google_sub = ?", sub))?.id ?? u.id;
        expect(await w.check(its, g.code() ?? ""), `${act} ${sub}`).toContain(right());
      }
      // (example.com isn't Google's to vouch for.)
      Object.assign(w.google, { sub: `g-far-${act}`, email: "far@example.com" });
      const g = w.browser();
      await g.google();
      const code = g.code();
      if (code) expect(await w.check(far.id, code), act).toBe(PAY_LINES.codeWrong);
      await w.sql.run("UPDATE users SET closed_at = NULL");
    }
  });
});

describe("a support code is good for one account, for a week", () => {
  it("not for another account; read in any case, with or without the dash; not from its 7th day on", async () => {
    const w = await world();
    const { id, code } = await shown(w);
    const bo = await w.browser().signUp("Bo");
    await w.close(bo);
    expect(await w.check(bo, code)).toBe(PAY_LINES.codeWrong);
    expect(await w.check(id, ` ${code.toLowerCase().replace("-", "")} `)).toContain(right());
    for (const bad of ["", code.slice(0, 9), `${code}A`, "00000-00000", "x".repeat(5000)]) expect(await w.check(id, bad)).toBe(PAY_LINES.codeWrong);
    const at = Date.now();
    vi.setSystemTime(at + (PASSWORD.supportCode.days - 1) * DAY);
    expect(await w.check(id, code)).toContain(right(at));
    vi.setSystemTime(at + PASSWORD.supportCode.days * DAY);
    expect(await w.check(id, code)).toBe(PAY_LINES.codeWrong);
  });

  it("a new password ends it; a changed PASSWORD_KEY doesn't while the old one is kept; with no key there's none", async () => {
    const w = await world();
    const { id, code } = await shown(w);
    w.env.PASSWORD_KEY = "n".repeat(40);
    expect(await w.check(id, code)).toBe(PAY_LINES.codeWrong);
    w.env.PASSWORD_KEY_OLD = KEY;
    expect(await w.check(id, code)).toContain(right());
    await w.sql.run("UPDATE users SET pass_at = pass_at + 1 WHERE id = ?", id);
    expect(await w.check(id, code)).toBe(PAY_LINES.codeWrong);
    expect(await supportCode({}, { id, pass_at: 1 }, Date.now())).toBeNull();
  });
});

describe("an admin checks a support code", () => {
  it("on the account's own page, as a form post; the answer says what it doesn't show; it changes nothing, and is in no log, address or table", async () => {
    const w = await world();
    const logs = ["log", "warn", "error", "info"].map((k) => vi.spyOn(console, k as "log").mockImplementation(() => undefined));
    const { id, code } = await shown(w);
    const eric = await signInWithIdentity(w.sql, null, "email", "eric@example.com", {}, T0);
    const session = await createSession(w.sql, eric.id, Date.now());
    const admin = (cookie: string, init: RequestInit = {}) =>
      handlePaymentsAdmin(new Request(`${origin}/admin/payments/account/${id}`, { ...init, headers: { cookie, origin, "content-type": "application/x-www-form-urlencoded" } }), w.env as never, (async () => null) as never);
    const post = (cookie: string, typed: string) => admin(cookie, { method: "POST", body: new URLSearchParams({ action: "support-code", code: typed }) });
    const everything = async () => {
      const out: Record<string, unknown> = {};
      for (const { name } of await w.sql.all<{ name: string }>("SELECT name FROM sqlite_master WHERE type = 'table'")) if (name !== "sessions") out[name] = await w.sql.all(`SELECT * FROM "${name}"`);
      return out;
    };
    const before = await everything();
    // Nobody but an admin.
    expect((await post(`hc_session=${await createSession(w.sql, id, Date.now())}`, code))!.status).toBe(404);
    const said = async (typed: string) => {
      const res = (await post(`hc_session=${session}`, typed))!;
      const where = res.headers.get("location") ?? "";
      expect(where).not.toContain(typed);
      return `${decodeURIComponent(where).replace(/\+/g, " ")} ${await res.text()}`.replace(/&#39;/g, "'");
    };
    const yes = await said(code);
    expect(yes).toContain(right());
    expect(yes).toContain(PAY_LINES.codeMeans);
    expect(await said("AAAAA-AAAAA")).toContain(PAY_LINES.codeWrong);
    expect(await everything()).toEqual(before);
    expect(JSON.stringify(before)).not.toContain(code);
    expect(logs.flatMap((l) => l.mock.calls.flat()).join(" ")).not.toContain(code);
    // The page shows the form, and greys it for an open account.
    const form = async () => /<form[^>]*>(?:(?!<\/form>).)*value="support-code".*?<\/form>/s.exec(await (await admin(`hc_session=${session}`))!.text())![0];
    expect(await form()).toMatch(/method="post"/);
    expect(await form()).not.toMatch(/name="code"[^>]* disabled/);
    await w.sql.run("UPDATE users SET closed_at = NULL WHERE id = ?", id);
    expect(await form()).toMatch(/name="code"[^>]* disabled/);
    expect(await w.check(id, code)).not.toContain(right());
  });
});
