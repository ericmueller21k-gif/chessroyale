import { afterEach, describe, expect, it, vi } from "vitest";
import { BUY_LINES, CONFIRM_EMAIL_LINES, NAME_CHANGE_LINES, PASSWORD, SIGN_UP_LINES } from "@chessroyale/core";
import { createSession, ensureSchema, getUser, signInWithIdentity } from "../src/accounts.ts";
import { deleteAccount, purgeIdleGuests } from "../src/account-data.ts";
import { handleAccountApi } from "../src/api.ts";
import { decideChat } from "../src/chat-mod.ts";
import { setCase } from "../src/fairplay.ts";
import { claimIfFree, fillNameKeys, forgetFilled, nameKeyOf, nameOwner } from "../src/names.ts";
import { tryKeys } from "../src/passwords.ts";
import { THROWAWAY_LINE } from "../src/throwaway-emails.ts";
import { memoryDb } from "./memory-db.ts";

/**
 * Making an account with a username and a password, and what follows from it (Eric, Dec 24; docs/decisions/2026-12-24-sign-up.md): signing in,
 * the guess limits, one name change, an email tied only by its code, a new password, and the key that seals them.
 */

const origin = "https://hunchess.com";
const KEY = "k".repeat(40);
const PASS = "seven green lanterns";

async function setUp(more: Record<string, unknown> = {}) {
  const { db, sql, d1 } = memoryDb();
  await ensureSchema(sql, d1);
  const mails: { to: string; subject: string; text: string }[] = [];
  const google = { sub: "g-1", email: "gia@gmail.com" };
  const fetcher = (async (url: string, init: RequestInit) => {
    if (url.startsWith("https://api.resend.com")) {
      const b = JSON.parse(String(init.body)) as { to: string[]; subject: string; text: string };
      mails.push({ to: b.to[0]!, subject: b.subject, text: b.text });
      return new Response("{}");
    }
    const claims = btoa(JSON.stringify({ sub: google.sub, aud: "cid", email: google.email, email_verified: true }));
    return new Response(JSON.stringify({ id_token: `x.${claims}.y` }));
  }) as unknown as typeof fetch;
  const env: Record<string, unknown> = { DB: d1, RESEND_API_KEY: "re_test", GOOGLE_CLIENT_ID: "cid", GOOGLE_CLIENT_SECRET: "secret", PASSWORD_KEY: KEY, ...more };
  /** The newest code emailed to an address. */
  const codeTo = (to: string) => /(\d{6}) is your/.exec(mails.filter((m) => m.to === to && /is your/.test(m.subject)).at(-1)?.subject ?? "")?.[1];
  return { db, sql, env, fetcher, mails, codeTo, google };
}
type World = Awaited<ReturnType<typeof setUp>>;

/** A browser: its cookies kept between requests. */
function browser(w: World, ip?: string) {
  const jar = new Map<string, string>();
  const call = async (path: string, init: RequestInit = {}) => {
    const headers = new Headers(init.headers);
    if (jar.size) headers.set("cookie", [...jar].map(([k, v]) => `${k}=${v}`).join("; "));
    if (ip) headers.set("cf-connecting-ip", ip);
    const res = (await handleAccountApi(new Request(origin + path, { ...init, headers }), w.env as never, w.fetcher))!;
    for (const c of res.headers.getSetCookie()) {
      const [pair, ...attrs] = c.split(";");
      const at = pair!.indexOf("=");
      if (attrs.some((a) => a.trim().toLowerCase() === "max-age=0")) jar.delete(pair!.slice(0, at));
      else jar.set(pair!.slice(0, at), pair!.slice(at + 1));
    }
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const body: any = res.status === 302 ? null : await res.json().catch(() => null);
    return { status: res.status, body, location: res.headers.get("location") };
  };
  const send = (method: string) => (path: string, body: unknown) => call(path, { method, headers: { origin, "content-type": "application/json" }, body: JSON.stringify(body) });
  /** (A request about the account says which account the page shows.) */
  const post = async (path: string, body: object) =>
    send("POST")(path, { ...(/^\/api\/me\/(email|password)$/.test(path) ? { user: (await call("/api/me")).body.user.id } : {}), ...body });
  return {
    jar,
    call,
    post,
    patch: send("PATCH"),
    signUp: (name: string, password = PASS, email?: string) => post("/api/auth/signup", { name, password, ...(email === undefined ? {} : { email }) }),
    signIn: (who: string, password = PASS) => post("/api/auth/password", { who, password }),
    google: async () => {
      const state = new URL((await call("/api/auth/google/start?next=/")).location!).searchParams.get("state");
      return call(`/api/auth/google/callback?state=${state}&code=c`);
    },
  };
}

afterEach(() => vi.useRealTimers());

describe("a username and a password", () => {
  it("makes the account and signs in to it; then signs in from anywhere, by the name in any case", async () => {
    const w = await setUp();
    const a = browser(w);
    const made = await a.signUp("Ann Lee");
    expect(made.status).toBe(200);
    expect(made.body.user).toMatchObject({ name: "Ann Lee", signedIn: true, email: null, google: false, password: true });
    expect(made.body.user.pickName).toBeUndefined();
    expect((await a.call("/api/me")).body.user.id).toBe(made.body.user.id);
    for (const who of ["Ann Lee", "ann lee", " ANNLEE "]) expect((await browser(w).signIn(who)).body.user?.id, who).toBe(made.body.user.id);
    // (No email, so none is stored, and nothing was sent.)
    expect(w.mails).toEqual([]);
    expect(w.db.prepare("SELECT value FROM meta WHERE key LIKE 'funnel:%:signup'").get()).toEqual({ value: "1" });
  });

  it("a name someone has is refused in any case or look-alike letters, before anything is made; so are the names many have and staff's", async () => {
    const w = await setUp();
    await browser(w).signUp("Ivan Bold");
    for (const name of ["ivan bold", "IvanBold", "lvan Bold", "Іvan Bоld", "Ivan B0ld"]) expect(await browser(w).signUp(name), name).toMatchObject({ status: 409, body: { message: SIGN_UP_LINES.taken, field: "name" } });
    for (const name of ["Player", "player 12", "Guest"]) expect((await browser(w).signUp(name)).status, name).toBe(409);
    for (const name of ["HunChess", "Moderator", "   "]) expect((await browser(w).signUp(name)).status, name).toBe(400);
    expect(w.db.prepare("SELECT COUNT(*) AS n FROM users").get()).toEqual({ n: 1 });
  });

  it("a username has no @, at sign-up, as a pick or as the change", async () => {
    const w = await setUp();
    const a = browser(w);
    for (const name of ["ann@home.7up", "me@x.1", "a@b"]) expect(await a.signUp(name), name).toMatchObject({ status: 400, body: { message: SIGN_UP_LINES.noAt, field: "name" } });
    await a.signUp("Ann");
    expect(await a.patch("/api/me", { name: "ann@x.1" })).toMatchObject({ status: 400, body: { message: SIGN_UP_LINES.noAt } });
    const g = browser(w);
    await g.google();
    expect(await g.post("/api/me/name", { name: "gia@x.1" })).toMatchObject({ status: 400, body: { message: SIGN_UP_LINES.noAt } });
  });

  it("two people taking a name at once: one account, and the other is told it's taken", async () => {
    const w = await setUp();
    const both = await Promise.all([browser(w).signUp("Twin", "one long password"), browser(w).signUp("twin", "two long passwords")]);
    expect(both.map((r) => r.status).sort()).toEqual([200, 409]);
    for (const t of ["users", "name_keys", "passwords"]) expect(w.db.prepare(`SELECT COUNT(*) AS n FROM ${t}`).get(), t).toEqual({ n: 1 });
  });

  it("a password: 8 characters or more, not a common one, the username, or one letter over and over; any other characters are fine", async () => {
    const w = await setUp();
    const no = async (password: string) => (await browser(w).signUp("Ann", password)).body;
    expect(await no("short1!")).toEqual({ message: SIGN_UP_LINES.short, field: "password" });
    expect(await no("x".repeat(PASSWORD.max + 1))).toEqual({ message: SIGN_UP_LINES.long, field: "password" });
    for (const p of ["password", "Password1", "12345678", "QWERTYUIOP", "hunchess", "aaaaaaaaaaaa"]) expect(await no(p), p).toEqual({ message: SIGN_UP_LINES.common, field: "password" });
    expect((await browser(w).signUp("Knightrider", "KNIGHTRIDER")).body.message).toBe(SIGN_UP_LINES.sameAsName);
    for (const [i, p] of ["пароль длинный", "🐎🐎🐎🏰🏰🏰♟♟", " spaces  kept ", "z9".repeat(PASSWORD.max / 2)].entries()) {
      expect((await browser(w).signUp(`Any ${"ABCD"[i]}`, p)).status, p).toBe(200);
      expect((await browser(w).signIn(`Any ${"ABCD"[i]}`, p)).status, p).toBe(200);
    }
    expect((await browser(w).signIn("Any C", "spaces  kept")).status).toBe(400);
  });

  it("one answer for a wrong name, a wrong password and an account without one; a ban or a closed account is told only once the password is right", async () => {
    const w = await setUp();
    const ann = (await browser(w).signUp("Ann")).body.user.id as string;
    const old = await signInWithIdentity(w.sql, null, "email", "old@example.com", {}, 1);
    await w.sql.run("UPDATE users SET name = 'Oldie' WHERE id = ?", old.id);
    await claimIfFree(w.sql, "Oldie", old.id, 1);
    for (const who of ["Ann", "Nobody", "Oldie", "old@example.com", "none@example.com"]) expect(await browser(w).signIn(who, "not the password"), who).toMatchObject({ status: 400, body: { message: SIGN_UP_LINES.wrong } });
    await w.sql.run("UPDATE users SET closed_at = 5 WHERE id = ?", ann);
    expect((await browser(w).signIn("Ann", "not the password")).body.message).toBe(SIGN_UP_LINES.wrong);
    expect(await browser(w).signIn("Ann")).toMatchObject({ status: 403, body: { message: BUY_LINES.closed } });
    await w.sql.run("UPDATE users SET closed_at = NULL WHERE id = ?", ann);
    await setCase(w.sql, ann, "banned", "admin:x", "engine moves", 5);
    expect((await browser(w).signIn("Ann", "not the password")).body.banned).toBeUndefined();
    const b = browser(w);
    expect(await b.signIn("Ann")).toMatchObject({ status: 403, body: { banned: true } });
    expect(b.jar.has("hc_session")).toBe(false);
    expect(b.jar.get("hc_banned")).toBe(ann);
  });

  it("from this site's own page as JSON only, and by the caller's limit; Turnstile is asked where it's on", async () => {
    const w = await setUp();
    for (const path of ["/api/auth/signup", "/api/auth/password", "/api/me/password", "/api/me/email", "/api/me/name"]) {
      const b = browser(w);
      if (path.startsWith("/api/me")) await b.signUp(`For ${path.slice(8)}`);
      expect((await b.call(path, { method: "POST", headers: { origin, "content-type": "text/plain" }, body: "{}" })).status, path).toBe(415);
    }
    const asked: string[] = [];
    w.env.SIGNIN_LIMIT = { limit: async ({ key }: { key: string }) => (asked.push(key), { success: false }) };
    expect(await browser(w, "1.2.3.4").signUp("Bo")).toMatchObject({ status: 429, body: { message: SIGN_UP_LINES.fromHere } });
    expect((await browser(w, "1.2.3.4").signIn("Bo")).status).toBe(429);
    expect((await browser(w, "2001:db8:0:7::1").post("/api/auth/email/start", { email: "bo@example.com" })).status).toBe(429);
    expect((await browser(w, "2001:db8:0:7:9::2").signIn("Bo")).status).toBe(429);
    expect(asked).toEqual(["signup:1.2.3.4", "pass:1.2.3.4", "code:2001:db8:0:7::/64", "pass:2001:db8:0:7::/64"]);
    delete w.env.SIGNIN_LIMIT;
    Object.assign(w.env, { TURNSTILE_SITE_KEY: "site", TURNSTILE_SECRET_KEY: "sec" });
    const { forgetSecrets } = await import("../src/api.ts");
    forgetSecrets();
    expect(await browser(w).signUp("Bo")).toMatchObject({ status: 403, body: { turnstile: true } });
    expect(await nameOwner(w.sql, "Bo")).toBeNull();
  });
});

describe("guessing a password", () => {
  /** Uses up all but `left` of the tries counted so far (each real one costs the slow hash). */
  const nearly = (w: World, left: number) => w.db.prepare("UPDATE password_tries SET n = ?").run(PASSWORD.wrongPerHour - left);

  it("wrong ones are counted by the hour, also for a name nobody has; the owner's browser and the emailed code still work", async () => {
    vi.useFakeTimers({ now: Date.UTC(2026, 11, 24, 12), toFake: ["Date"] });
    const w = await setUp();
    const owner = browser(w);
    await owner.signUp("Ann", PASS, "ann@example.com");
    await owner.post("/api/me/email", { email: "ann@example.com", code: w.codeTo("ann@example.com") });
    for (const who of ["Ann", "Nobody"]) {
      expect((await browser(w).signIn(who, "wrong guess")).status, who).toBe(400);
      nearly(w, 1);
      expect((await browser(w).signIn(who, "wrong guess")).status, who).toBe(400);
      expect(await browser(w).signIn(who, "wrong guess"), who).toMatchObject({ status: 429, body: { message: SIGN_UP_LINES.tooMany } });
      w.db.prepare("DELETE FROM password_tries").run();
    }
    await browser(w).signIn("Ann", "wrong guess");
    nearly(w, 0);
    // Used up for a stranger, even with the right password.
    expect((await browser(w).signIn("ann")).status).toBe(429);
    // The owner's browser, signed out: its own count. And the emailed code from anywhere.
    await owner.post("/api/auth/logout", {});
    expect((await owner.signIn("Ann")).status).toBe(200);
    vi.setSystemTime(Date.now() + 60_000);
    const phone = browser(w);
    await phone.post("/api/auth/email/start", { email: "ann@example.com" });
    expect((await phone.post("/api/auth/email/verify", { email: "ann@example.com", code: w.codeTo("ann@example.com") })).body.user.name).toBe("Ann");
    // An hour on, everyone may try again.
    vi.setSystemTime(Date.now() + 3_600_000);
    expect((await browser(w).signIn("Ann")).status).toBe(200);
  });

  it("an account has one count, whichever of its names or its email is typed; used up by one, the others answer as a wrong password does", async () => {
    const w = await setUp();
    const owner = browser(w);
    await owner.signUp("Ann", PASS, "ann@example.com");
    await owner.post("/api/me/email", { email: "ann@example.com", code: w.codeTo("ann@example.com") });
    await owner.patch("/api/me", { name: "Bea" });
    await browser(w).signIn("Ann", "wrong guess");
    nearly(w, 1);
    expect((await browser(w).signIn("Bea", "wrong guess")).status).toBe(400);
    // (Nothing says the name and the address are one account's: a right password reads as a wrong one there, as for an address nobody has.)
    // (After the same work: every round of the hash.)
    const rounds = vi.spyOn(crypto.subtle, "deriveBits");
    const mine = await browser(w).signIn("ann@example.com");
    expect(mine).toMatchObject({ status: 400, body: { message: SIGN_UP_LINES.wrong } });
    expect(rounds).toHaveBeenCalledTimes(PASSWORD.rounds);
    rounds.mockClear();
    expect((await browser(w).signIn("nobody@example.com")).body).toEqual(mine.body);
    expect(rounds).toHaveBeenCalledTimes(PASSWORD.rounds);
    rounds.mockRestore();
    // The same number of counts are kept for either.
    const rows = () => (w.db.prepare("SELECT COUNT(*) AS n FROM password_tries").get() as { n: number }).n;
    const [before] = [rows()];
    await browser(w).signIn("Somebody", "wrong guess");
    expect(rows() - before).toBe(2);
  });

  it("where Turnstile is on, its check allows more tries, up to a hard limit; without it the limit is as before", async () => {
    const w = await setUp({ TURNSTILE_SITE_KEY: "site", TURNSTILE_SECRET_KEY: "secret" });
    const mail = w.fetcher;
    const seen: string[] = [];
    w.fetcher = (async (url: string, init: RequestInit) => {
      if (!String(url).includes("turnstile")) return mail(url, init);
      const token = new URLSearchParams(init.body as string).get("response") ?? (JSON.parse(String(init.body)) as { response?: string }).response;
      seen.push(String(token));
      return new Response(JSON.stringify({ success: token === "good", hostname: "hunchess.com" }));
    }) as unknown as typeof fetch;
    await browser(w).post("/api/auth/signup", { name: "Ann", password: PASS, turnstile: "good" });
    const sign = (password: string, turnstile?: string) => browser(w).post("/api/auth/password", { who: "Ann", password, turnstile });
    expect((await sign("wrong guess")).status).toBe(400);
    nearly(w, 0);
    expect((await sign(PASS)).status).toBe(429);
    expect((await sign(PASS, "bad")).status).toBe(429);
    expect((await sign("wrong guess", "good")).status).toBe(400);
    expect((await sign(PASS, "good")).status).toBe(200);
    w.db.prepare("UPDATE password_tries SET n = ?").run(PASSWORD.wrongPerHourChecked);
    expect((await sign(PASS, "good")).status).toBe(429);
    expect(seen).toContain("bad");
  });

  it("guesses at once can't share a count; right ones don't use it up; another account's browser mark is worth nothing", async () => {
    const w = await setUp();
    await browser(w).signUp("Ann");
    for (let i = 0; i < 3; i++) expect((await browser(w).signIn("Ann")).status).toBe(200);
    const mallory = browser(w);
    await mallory.signUp("Mallory");
    await mallory.signIn("Ann", "wrong guess");
    nearly(w, 3);
    const said = await Promise.all(Array.from({ length: 6 }, (_, i) => mallory.signIn("Ann", `wrong guess ${i}`)));
    expect(said.filter((r) => r.status === 400)).toHaveLength(3);
    expect(said.filter((r) => r.status === 429)).toHaveLength(3);
  });
});

describe("a name changes once", () => {
  it("one change, then no more; the old name stays the account's, and still signs in", async () => {
    const w = await setUp();
    const a = browser(w);
    const id = (await a.signUp("Ann")).body.user.id as string;
    // Saving the sheet with the name as it is, or a new icon, uses nothing.
    expect((await a.patch("/api/me", { name: "Ann", icon: "♞" })).body.user).toMatchObject({ name: "Ann", icon: "♞" });
    const changed = await a.patch("/api/me", { name: "Annabel" });
    expect(changed.body.user).toMatchObject({ name: "Annabel", nameUsed: true });
    expect(await a.patch("/api/me", { name: "Third" })).toMatchObject({ status: 409, body: { message: NAME_CHANGE_LINES.used } });
    expect((await a.patch("/api/me", { name: "Ann" })).status).toBe(409);
    expect((await a.patch("/api/me", { icon: "♜" })).body.user).toMatchObject({ name: "Annabel", icon: "♜" });
    expect((await browser(w).signUp("ANN")).status).toBe(409);
    for (const who of ["Ann", "Annabel"]) expect((await browser(w).signIn(who)).body.user.id).toBe(id);
  });

  it("two tabs changing it at once: one change; a taken name changes nothing and uses nothing", async () => {
    const w = await setUp();
    await browser(w).signUp("Bo");
    const a = browser(w);
    const id = (await a.signUp("Ann")).body.user.id as string;
    expect(await a.patch("/api/me", { name: "BO" })).toMatchObject({ status: 409, body: { message: SIGN_UP_LINES.taken } });
    const both = await Promise.all([a.patch("/api/me", { name: "Ann One" }), a.patch("/api/me", { name: "Ann Two" })]);
    expect(both.map((r) => r.status).sort()).toEqual([200, 409]);
    // (The name that lost is nobody's.)
    const name = (await getUser(w.sql, id))!.name;
    expect(await nameOwner(w.sql, name === "Ann One" ? "Ann Two" : "Ann One")).toBeNull();
  });

  it("a moderator's reset: the name is held, then picked again for free, and the one change is still there", async () => {
    const w = await setUp();
    const a = browser(w);
    const id = (await a.signUp("Ann")).body.user.id as string;
    await decideChat(w.sql, id, { action: "reset", reason: "a rude name" }, "admin:x", 5);
    expect((await a.call("/api/me")).body.user).toMatchObject({ name: "Player", nameHeld: true });
    expect((await a.call("/api/me")).body.user.pickName).toBeUndefined();
    expect((await a.post("/api/me/name", { name: "Ann B" })).status).toBe(409);
    await decideChat(w.sql, id, { action: "release", reason: "said sorry" }, "admin:x", 6);
    expect((await a.call("/api/me")).body.user.pickName).toBe(true);
    expect((await a.post("/api/me/name", { name: "Ann B" })).body.user).toMatchObject({ name: "Ann B" });
    expect((await a.patch("/api/me", { name: "Ann C" })).body.user).toMatchObject({ name: "Ann C", nameUsed: true });
  });

  it("a new Google or emailed-code account picks its username once, not counted as the change; the pick is no second change", async () => {
    const w = await setUp();
    await browser(w).signUp("Bo");
    const g = browser(w);
    await g.google();
    expect((await g.call("/api/me")).body.user).toMatchObject({ name: "Player", pickName: true, email: "gia@gmail.com" });
    for (const [name, status] of [["bo", 409], ["Player", 409], ["Admin", 400]] as const) expect((await g.post("/api/me/name", { name })).status, name).toBe(status);
    const picked = await g.post("/api/me/name", { name: "Gia" });
    expect(picked.body.user.name).toBe("Gia");
    expect(picked.body.user.pickName).toBeUndefined();
    expect(picked.body.user.nameUsed).toBeUndefined();
    expect((await g.post("/api/me/name", { name: "Again" })).body.user.name).toBe("Gia");
    expect((await g.patch("/api/me", { name: "Gia Two" })).body.user.nameUsed).toBe(true);
  });
});

describe("accounts from before", () => {
  it("names shared from before stay; the oldest holds the key; guests hold none; each still gets its one change", async () => {
    const w = await setUp();
    const add = (id: string, name: string, at: number, email: string | null) => w.sql.run("INSERT INTO users (id, name, email, created_at, last_seen) VALUES (?, ?, ?, ?, ?)", id, name, email, at, at);
    await add("young", "magnus", 200, "b@example.com");
    await add("old", "Magnus", 100, "a@example.com");
    await add("guest", "Hilda", 50, null);
    await add("plain", "Player", 10, "c@example.com");
    forgetFilled();
    await fillNameKeys(w.sql, 300);
    expect(await nameOwner(w.sql, "MAGNUS")).toBe("old");
    expect(await nameOwner(w.sql, "Hilda")).toBeNull();
    expect(w.db.prepare("SELECT COUNT(*) AS n FROM name_keys").get()).toEqual({ n: 1 });
    const b = browser(w);
    b.jar.set("hc_session", await createSession(w.sql, "young", Date.now()));
    expect((await b.call("/api/me")).body.user).toMatchObject({ name: "magnus", signedIn: true });
    expect((await b.patch("/api/me", { name: "Magnus the 2nd" })).body.user).toMatchObject({ name: "Magnus the 2nd", nameUsed: true });
  });

  it("an account with no password sets one only just after signing in, with a username that signs it in; its owner hears of it and its other devices are signed out", async () => {
    const w = await setUp();
    const u = await signInWithIdentity(w.sql, null, "email", "ann@example.com", {}, 1);
    const [here, there] = [browser(w), browser(w)];
    here.jar.set("hc_session", await createSession(w.sql, u.id, Date.now() - PASSWORD.freshMinutes * 60_000 - 1));
    there.jar.set("hc_session", await createSession(w.sql, u.id, Date.now()));
    expect(await here.post("/api/me/password", { password: PASS })).toMatchObject({ status: 403, body: { message: SIGN_UP_LINES.signAgain, signAgain: true } });
    expect((await there.call("/api/me")).body.user).toMatchObject({ signedIn: true, id: u.id });
    expect((await getUser(w.sql, u.id))!.pass_at).toBeNull();
    // ("Player" is nobody's name: it picks one first, and that isn't its one change.)
    expect(await there.post("/api/me/password", { password: PASS })).toMatchObject({ status: 409, body: { message: SIGN_UP_LINES.pickFirst, pickName: true } });
    expect((await there.post("/api/me/name", { name: "Ann" })).body.user).toMatchObject({ name: "Ann" });
    expect((await there.post("/api/me/password", { password: PASS })).body.user).toMatchObject({ password: true });
    expect((await there.call("/api/me")).body.user.nameUsed).toBeUndefined();
    expect((await there.call("/api/me")).body.user.signedIn).toBe(true);
    expect((await here.call("/api/me")).body.user.signedIn).toBe(false);
    expect(w.mails.at(-1)).toMatchObject({ to: "ann@example.com", subject: "Your HunChess password was set" });
    expect(w.mails.at(-1)!.text).not.toContain(PASS);
    for (const who of ["ann@example.com", "Ann"]) expect((await browser(w).signIn(who)).body.user.id, who).toBe(u.id);
  });

  it("two old accounts with one name: the oldest sets a password as it is; the other picks a username first, for free, once, and each password opens its own account", async () => {
    const w = await setUp();
    const at = async (id: string, name: string, created: number) => {
      await w.sql.run("INSERT INTO users (id, name, email, created_at, last_seen) VALUES (?, ?, ?, ?, 0)", id, name, `${id}@example.com`, created);
      const b = browser(w);
      b.jar.set("hc_session", await createSession(w.sql, id, Date.now()));
      return b;
    };
    const [old, young, mail] = [await at("old", "Max", 1), await at("young", "Max", 2), await at("mail", "me@x.1", 3)];
    forgetFilled();
    expect((await old.post("/api/me/password", { password: PASS })).status).toBe(200);
    for (const b of [young, mail]) expect((await b.post("/api/me/password", { password: "nine quiet harbors" })).body.pickName).toBe(true);
    expect((await young.post("/api/me/name", { name: "max" })).body.message).toBe(SIGN_UP_LINES.taken);
    expect((await Promise.all([young.post("/api/me/name", { name: "Max Two" }), young.post("/api/me/name", { name: "Max Three" })])).map((x) => x.status)).toContain(200);
    const name = (await getUser(w.sql, "young"))!.name;
    expect((await young.post("/api/me/password", { password: "nine quiet harbors" })).status).toBe(200);
    expect((await browser(w).signIn("Max")).body.user.id).toBe("old");
    expect((await browser(w).signIn(name, "nine quiet harbors")).body.user.id).toBe("young");
    // Settled: the route changes nothing more, and the one change is still there.
    expect((await young.post("/api/me/name", { name: "Max Four" })).body.user.name).toBe(name);
    expect((await young.patch("/api/me", { name: "Max Five" })).body.user).toMatchObject({ name: "Max Five", nameUsed: true });
  });

  it("an email is added to an account with no password only just after signing in; nor does a code or Google add one elsewhere", async () => {
    vi.useFakeTimers({ now: Date.UTC(2026, 11, 24, 12), toFake: ["Date"] });
    const w = await setUp();
    const u = await signInWithIdentity(w.sql, null, "google", "g-9", {}, 1);
    const b = browser(w);
    b.jar.set("hc_session", await createSession(w.sql, u.id, Date.now() - PASSWORD.freshMinutes * 60_000 - 1));
    await b.post("/api/auth/email/start", { email: "bo@example.com" });
    const code = w.codeTo("bo@example.com");
    expect(await b.post("/api/me/email", { email: "bo@example.com", code })).toMatchObject({ status: 403, body: { signAgain: true } });
    const other = await b.post("/api/auth/email/verify", { email: "bo@example.com", code });
    expect(other.body.user.id).not.toBe(u.id);
    expect((await getUser(w.sql, u.id))!.email).toBeNull();
    // Just signed in: added.
    b.jar.set("hc_session", await createSession(w.sql, u.id, Date.now()));
    vi.setSystemTime(Date.now() + 60_000);
    await b.post("/api/auth/email/start", { email: "cy@example.com" });
    expect((await b.post("/api/me/email", { email: "cy@example.com", code: w.codeTo("cy@example.com") })).body.user).toMatchObject({ id: u.id, email: "cy@example.com" });
  });
});

describe("the email", () => {
  it("one typed at sign-up is emailed a code and is nobody's until it comes back; the answer is the same for an address an account has", async () => {
    const w = await setUp();
    const owner = await signInWithIdentity(w.sql, null, "email", "taken@example.com", {}, 1);
    const a = browser(w);
    const b = browser(w);
    const free = await a.signUp("Ann", PASS, " Ann@Example.com ");
    const theirs = await b.signUp("Bo", PASS, "taken@example.com");
    for (const r of [free, theirs]) {
      expect(r.status).toBe(200);
      expect(r.body.user.email).toBeNull();
    }
    expect(Object.keys(free.body).sort()).toEqual(Object.keys(theirs.body).sort());
    expect(w.mails.map((m) => m.to)).toEqual(["ann@example.com", "taken@example.com"]);
    // Not signed in to by the address, and not tied by a wrong code.
    expect((await browser(w).signIn("ann@example.com")).status).toBe(400);
    expect((await a.post("/api/me/email", { email: "ann@example.com", code: "000000" })).status).toBe(400);
    expect((await a.post("/api/me/email", { email: "ann@example.com", code: w.codeTo("ann@example.com") })).body.user.email).toBe("ann@example.com");
    expect((await browser(w).signIn("ann@example.com")).body.user.name).toBe("Ann");
    // The other's: even the right code never ties it to a second account, nor switches this browser to the first.
    expect(await b.post("/api/me/email", { email: "taken@example.com", code: w.codeTo("taken@example.com") })).toMatchObject({ status: 409, body: { message: CONFIRM_EMAIL_LINES.others } });
    expect((await b.call("/api/me")).body.user).toMatchObject({ name: "Bo", email: null });
    expect((await getUser(w.sql, owner.id))!.email).toBe("taken@example.com");
  });

  it("a throwaway or mistyped address is told before the account is made; an account with an email can't add another", async () => {
    const w = await setUp();
    expect(await browser(w).signUp("Ann", PASS, "ann@mailinator.com")).toMatchObject({ status: 400, body: { message: THROWAWAY_LINE, field: "email" } });
    expect(await browser(w).signUp("Ann", PASS, "ann@nowhere")).toMatchObject({ status: 400, body: { message: SIGN_UP_LINES.badEmail, field: "email" } });
    const g = browser(w);
    await g.google();
    expect((await g.post("/api/me/email", { email: "x@example.com", code: "123456" })).body.message).toBe(CONFIRM_EMAIL_LINES.has);
  });

  it("adding one takes the account's password, unless this browser just signed in; no other way in is added without it either", async () => {
    vi.useFakeTimers({ now: Date.UTC(2026, 11, 24, 12), toFake: ["Date"] });
    const w = await setUp();
    const a = browser(w);
    const id = (await a.signUp("Ann")).body.user.id as string;
    vi.setSystemTime(Date.now() + (PASSWORD.freshMinutes + 1) * 60_000);
    const add = async (more: object) => a.post("/api/me/email", { email: "ann@example.com", code: w.codeTo("ann@example.com"), ...more });
    await a.post("/api/auth/email/start", { email: "ann@example.com" });
    expect(await add({})).toMatchObject({ status: 400, body: { message: SIGN_UP_LINES.noNow, needsNow: true } });
    expect(await add({ now: "not it at all" })).toMatchObject({ status: 400, body: { message: SIGN_UP_LINES.wrongNow, needsNow: true } });
    expect((await getUser(w.sql, id))!.email).toBeNull();
    // (The refusals left the code as it was.)
    expect((await add({ now: PASS })).body.user).toMatchObject({ id, email: "ann@example.com" });
    // A borrowed phone's holder signing in with their own address or Google account goes to their own account.
    const b = browser(w);
    const bo = (await b.signUp("Bo")).body.user.id as string;
    vi.setSystemTime(Date.now() + (PASSWORD.freshMinutes + 1) * 60_000);
    await b.post("/api/auth/email/start", { email: "eve@example.com" });
    expect((await b.post("/api/auth/email/verify", { email: "eve@example.com", code: w.codeTo("eve@example.com") })).body.user.id).not.toBe(bo);
    await b.signIn("Bo");
    vi.setSystemTime(Date.now() + (PASSWORD.freshMinutes + 1) * 60_000);
    await b.google();
    expect((await b.call("/api/me")).body.user.id).not.toBe(bo);
    expect(await getUser(w.sql, bo)).toMatchObject({ email: null, google_sub: null });
  });

  it("an email that can't be sent never stops the sign-up", async () => {
    const w = await setUp();
    w.fetcher = (async () => {
      throw new Error("down");
    }) as unknown as typeof fetch;
    expect((await browser(w).signUp("Ann", PASS, "ann@example.com")).status).toBe(200);
  });

  it("a banned account's address bans the account it's tied to, as signing in with it does", async () => {
    const w = await setUp();
    const bad = await signInWithIdentity(w.sql, null, "email", "bad@gmail.com", {}, 1);
    await setCase(w.sql, bad.id, "banned", "admin:x", "engine moves", 5);
    const a = browser(w);
    const id = (await a.signUp("Newbie", PASS, "b.a.d+2@gmail.com")).body.user.id as string;
    expect((await a.post("/api/me/email", { email: "b.a.d+2@gmail.com", code: w.codeTo("b.a.d+2@gmail.com") })).body.banned).toBe(true);
    expect(w.db.prepare("SELECT status, reason FROM fairplay_cases WHERE user_id = ?").get(id)).toMatchObject({ status: "banned" });
  });
});

describe("changing a password", () => {
  it("takes the one it has, unless this browser just signed in (a forgotten one, after an emailed code); then the old one is no good", async () => {
    vi.useFakeTimers({ now: Date.UTC(2026, 11, 24, 12), toFake: ["Date"] });
    const w = await setUp();
    const a = browser(w);
    await a.signUp("Ann", PASS, "ann@example.com");
    await a.post("/api/me/email", { email: "ann@example.com", code: w.codeTo("ann@example.com") });
    vi.setSystemTime(Date.now() + (PASSWORD.freshMinutes + 1) * 60_000);
    const next = "nine quiet harbors";
    expect(await a.post("/api/me/password", { password: next })).toMatchObject({ status: 400, body: { message: SIGN_UP_LINES.noNow, needsNow: true } });
    expect((await a.post("/api/me/password", { password: next, now: "not it at all" })).body.message).toBe(SIGN_UP_LINES.wrongNow);
    expect((await a.post("/api/me/password", { password: "password", now: PASS })).body.message).toBe(SIGN_UP_LINES.common);
    expect((await a.post("/api/me/password", { password: next, now: PASS })).status).toBe(200);
    expect((await browser(w).signIn("Ann")).status).toBe(400);
    expect((await browser(w).signIn("Ann", next)).status).toBe(200);
    // Forgotten: an emailed code, then a new one with no question. Every other browser is signed out.
    const b = browser(w);
    await b.post("/api/auth/email/start", { email: "ann@example.com" });
    await b.post("/api/auth/email/verify", { email: "ann@example.com", code: w.codeTo("ann@example.com") });
    expect((await b.post("/api/me/password", { password: "ten loud engines" })).status).toBe(200);
    expect((await a.call("/api/me")).body.user.signedIn).toBe(false);
    expect((await browser(w).signIn("Ann", "ten loud engines")).status).toBe(200);
  });

  it("nor is it changed by a browser signed out while its change was on the way", async () => {
    const w = await setUp();
    const a = browser(w);
    const id = (await a.signUp("Ann")).body.user.id as string;
    const kept = () => w.db.prepare("SELECT p.hash, u.pass_at FROM passwords p JOIN users u ON u.id = p.user_id WHERE u.id = ?").get(id);
    const before = kept();
    // (Its session ends just before the write, after every check of it.)
    const real = w.env.DB as { prepare: (q: string) => unknown; batch: unknown };
    let ended = 0;
    w.env.DB = { ...real, batch: real.batch, prepare: (q: string) => (q.includes("SET pass_at = ?") && !ended++ && w.db.exec("DELETE FROM sessions"), real.prepare(q)) };
    expect((await a.post("/api/me/password", { password: "nine quiet harbors", now: PASS })).status).toBe(401);
    expect(ended).toBe(1);
    w.env.DB = real;
    expect(kept()).toEqual(before);
    expect((await browser(w).signIn("Ann")).status).toBe(200);
  });
});

describe("the key passwords are sealed with", () => {
  it("missing or too short: passwords are refused with a plain line, nothing is made, and the other ways in go on", async () => {
    for (const key of [undefined, "short"]) {
      const w = await setUp({ PASSWORD_KEY: key });
      const b = browser(w);
      expect((await b.call("/api/auth/config")).body.passwords).toBeUndefined();
      expect(await b.signUp("Ann")).toMatchObject({ status: 503, body: { message: SIGN_UP_LINES.off } });
      expect((await b.signIn("Ann")).status).toBe(503);
      expect(w.db.prepare("SELECT COUNT(*) AS n FROM users").get()).toEqual({ n: 0 });
      expect((await b.google()).location).toBe(`${origin}/?signin=google`);
      expect((await b.post("/api/me/password", { password: PASS })).status).toBe(503);
    }
    expect((await browser(await setUp()).call("/api/auth/config")).body.passwords).toBe(true);
  });

  it("changed: with the old one kept beside it every password works and moves over as it's used; without it, nobody is told theirs is wrong", async () => {
    const w = await setUp();
    await browser(w).signUp("Ann");
    const row = () => w.db.prepare("SELECT hash, key_id FROM passwords").get() as { hash: string; key_id: string };
    const first = row();
    const NEW = "n".repeat(40);
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
    w.env.PASSWORD_KEY = NEW;
    expect(await browser(w).signIn("Ann")).toMatchObject({ status: 503, body: { message: SIGN_UP_LINES.off } });
    expect(log.mock.calls.flat().join(" ")).not.toContain(NEW);
    log.mockRestore();
    w.env.PASSWORD_KEY_OLD = KEY;
    expect((await browser(w).signIn("Ann", "not the password")).status).toBe(400);
    expect(row()).toEqual(first);
    // (Kept again only as it signs in.)
    const { account } = await tryKeys({ now: NEW, old: KEY }, (w.db.prepare("SELECT id FROM users").get() as { id: string }).id, "ann", null);
    w.db.prepare("INSERT OR REPLACE INTO password_tries (who, n, since) VALUES (?, ?, ?)").run(account, PASSWORD.wrongPerHour, Date.now());
    expect((await browser(w).signIn("Ann")).status).toBe(400);
    expect(row()).toEqual(first);
    w.db.prepare("DELETE FROM password_tries").run();
    expect((await browser(w).signIn("Ann")).status).toBe(200);
    expect(row().key_id).not.toBe(first.key_id);
    delete w.env.PASSWORD_KEY_OLD;
    expect((await browser(w).signIn("Ann")).status).toBe(200);
  });

  it("each row has its own salt and is good for its own account only", async () => {
    const w = await setUp();
    await browser(w).signUp("Ann");
    await browser(w).signUp("Bo");
    const rows = w.db.prepare("SELECT user_id, hash FROM passwords").all() as { user_id: string; hash: string }[];
    expect(rows[0]!.hash).toMatch(new RegExp(`^pbkdf2-sha256\\+hmac\\$${PASSWORD.iterations}x${PASSWORD.rounds}\\$`));
    expect(rows[0]!.hash).not.toBe(rows[1]!.hash);
    await w.sql.run("UPDATE passwords SET hash = (SELECT hash FROM passwords WHERE user_id = ?) WHERE user_id = ?", rows[0]!.user_id, rows[1]!.user_id);
    expect((await browser(w).signIn("Bo")).status).toBe(400);
  });
});

describe("a username's account is an account", () => {
  it("the idle guests' purge never takes it, and deleting it frees its name", async () => {
    const w = await setUp();
    const id = (await browser(w).signUp("Ann")).body.user.id as string;
    await w.sql.run("INSERT INTO users (id, name, created_at, last_seen) VALUES ('g', 'Player', 0, 0)");
    await w.sql.run("UPDATE users SET last_seen = 0 WHERE id = ?", id);
    expect(await purgeIdleGuests(w.sql, Date.now())).toMatchObject({ erased: 1 });
    expect(await getUser(w.sql, id)).not.toBeNull();
    await deleteAccount(w.sql, (await getUser(w.sql, id))!, Date.now());
    for (const t of ["name_keys", "passwords"]) expect(w.db.prepare(`SELECT COUNT(*) AS n FROM ${t}`).get(), t).toEqual({ n: 0 });
    expect((await browser(w).signUp("Ann")).status).toBe(200);
  });

  it("adding Google joins it; the age question's old cookies are cleared", async () => {
    const w = await setUp();
    const a = browser(w);
    const id = (await a.signUp("Ann")).body.user.id as string;
    a.jar.set("hc_age", "under");
    a.jar.set("hc_emails", "10");
    await a.google();
    expect([a.jar.has("hc_age"), a.jar.has("hc_emails")]).toEqual([false, false]);
    expect((await a.call("/api/me")).body.user).toMatchObject({ id, name: "Ann", google: true, email: "gia@gmail.com" });
  });

  it("an admin's account is still marked one in every answer the app takes for its account: a sign-in, a name, an email, a password", async () => {
    const w = await setUp({ ADMIN_EMAILS: "ada@example.com" });
    const a = browser(w);
    await a.post("/api/auth/email/start", { email: "ada@example.com" });
    const answers = [await a.post("/api/auth/email/verify", { email: "ada@example.com", code: w.codeTo("ada@example.com") })];
    answers.push(await a.post("/api/me/name", { name: "Ada" }));
    answers.push(await a.patch("/api/me", { name: "Ada L" }));
    answers.push(await a.post("/api/me/password", { password: PASS }));
    expect(answers.map((r) => [r.status, r.body.admin])).toEqual(answers.map(() => [200, true]));
    const b = browser(w);
    expect((await b.signUp("Bo")).body.admin).toBeUndefined();
  });

  it("Google's answer is used once: its cookie goes with it, and a replayed callback signs nobody in, here or on another device", async () => {
    const w = await setUp();
    const once = browser(w);
    const mine = new URL((await once.call("/api/auth/google/start?next=/")).location!).searchParams.get("state");
    expect(once.jar.get("hc_oauth")).toBe(mine);
    await once.call(`/api/auth/google/callback?state=${mine}&code=c`);
    expect(once.jar.has("hc_session")).toBe(true);
    expect(once.jar.has("hc_oauth")).toBe(false);
    expect((await once.call(`/api/auth/google/callback?state=${mine}&code=c`)).location).toBe(`${origin}/?signin=failed`);
    const p = browser(w);
    const state = new URL((await p.call("/api/auth/google/start?next=/")).location!).searchParams.get("state");
    const q = browser(w);
    expect((await q.call(`/api/auth/google/callback?state=${state}&code=c`)).location).toBe(`${origin}/?signin=failed`);
    expect(q.jar.has("hc_session")).toBe(false);
  });

  it("a name's key: spaces, case, accents and look-alikes don't count, nor which dash or apostrophe; digits, other letters and marks do", () => {
    const same = [["Zoë K", "zoek"], ["АDА", "Ada"], ["Ｗｉｄｅ", "wide"], ["Jo—Ann", "Jo-Ann"], ["Jo−Ann", "jo‐ann"], ["O’Neil", "O'Neil"], ["Oʼneil", "o`neil"]] as const;
    for (const [a, b] of same) expect(nameKeyOf(a), a).toBe(nameKeyOf(b));
    for (const [a, b] of [["Max1", "Maxi"], ["Ann_", "Ann"], ["Bob7", "Bobt"], ["Magnus.", "Magnus"], ["Jo-Ann", "JoAnn"], ["Jo_Ann", "Jo-Ann"]] as const) expect(nameKeyOf(a), a).not.toBe(nameKeyOf(b));
    for (const n of ["Player", "PLAYER 7", "Guest2", "Deleted player"]) expect(nameKeyOf(n), n).toBeNull();
    expect(nameKeyOf("🐎🏰")).not.toBeNull();
  });
});
