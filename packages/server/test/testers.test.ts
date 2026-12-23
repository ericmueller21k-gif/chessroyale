import { afterEach, describe, expect, it, vi } from "vitest";
import { TESTERS } from "@chessroyale/core";
import { createSession, ensureSchema, getUser, sha256, type Sql } from "../src/accounts.ts";
import { accountDownload, deleteAccount } from "../src/account-data.ts";
import { handleAccountApi } from "../src/api.ts";
import { ledgerMismatches } from "../src/ledger.ts";
import { addTester, joinTester } from "../src/testers.ts";
import { handleTestersAdmin } from "../src/testers-admin.ts";
import { memoryDb } from "./memory-db.ts";

/**
 * Beta testers (Dec 23; testers.ts, testers-admin.ts; docs/decisions/2026-12-23-beta-testers.md): an address an admin adds, before or after
 * its account is made; its coins once ever; the mark never in a player's answers; a failure never in a sign-in's way; the address gone
 * with the account.
 */
const origin = "https://hunchess.com";
const TIA = "tia@example.com";
const T0 = 1_800_000_000_000;
afterEach(() => vi.restoreAllMocks());

async function world() {
  const { sql, db, d1 } = memoryDb();
  await ensureSchema(sql, d1);
  let code = "";
  const google = { sub: "g-1", email: TIA, verified: true as unknown };
  const fetcher = (async (url: string, init: RequestInit) => {
    if (!url.includes("oauth2.googleapis.com")) return (code = /^(\S+) is your/.exec((JSON.parse(String(init.body)) as { subject: string }).subject)![1]!), new Response("{}");
    const part = (o: object) => Buffer.from(JSON.stringify(o)).toString("base64url");
    return new Response(JSON.stringify({ id_token: `${part({})}.${part({ sub: google.sub, email: google.email, email_verified: google.verified, aud: "cid" })}.sig` }));
  }) as unknown as typeof fetch;
  const env = { DB: d1, RESEND_API_KEY: "re_test", GOOGLE_CLIENT_ID: "cid", GOOGLE_CLIENT_SECRET: "s", ADMIN_EMAILS: "boss@example.com" };
  const call = (path: string, cookie: string, body?: unknown) =>
    handleAccountApi(
      new Request(`${origin}${path}`, { method: body === undefined ? "GET" : "POST", headers: { origin, "content-type": "application/json", cookie }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) }),
      env as never,
      fetcher,
    ) as Promise<Response>;
  const session = (res: Response) => /hc_session=([^;]+)/.exec(res.headers.getSetCookie().find((c) => c.startsWith("hc_session=")) ?? "")![1]!;
  /** A real sign-in from a new device, by an emailed code: its answer (the profile) and its session. */
  const byEmail = async (email = TIA) => {
    // (A code asked for again within the resend gap is refused: the test's own second sign-in starts from a clean record.)
    await sql.run("DELETE FROM email_codes");
    expect((await call("/api/auth/email/start", "hc_age=ok", { email })).status).toBe(200);
    const res = await call("/api/auth/email/verify", "hc_age=ok", { email, code });
    expect(res.status).toBe(200);
    return { token: session(res), text: await res.text() };
  };
  const byGoogle = async () => {
    const res = await call("/api/auth/google/callback?state=s&code=c", "hc_age=ok; hc_oauth=s");
    expect(res.headers.get("location")).toContain("signin=google");
    return session(res);
  };
  return { sql, db, env, call, byEmail, byGoogle, google };
}
const idOf = async (sql: Sql, email = TIA) => (await sql.first<{ id: string }>("SELECT id FROM users WHERE email = ?", email))!.id;
const coinsOf = async (sql: Sql, id: string) => (await sql.first<{ coins: number }>("SELECT coins FROM wallets WHERE user_id = ?", id))?.coins ?? 0;
const opsOf = (sql: Sql) => sql.all<{ delta: number; asset_kind: string }>("SELECT delta, asset_kind FROM ledger WHERE reason = 'beta tester'");
const row = (sql: Sql) => sql.first<Record<string, unknown>>("SELECT * FROM testers");

/** The admin's page, as `email`'s account signed in just now. */
async function page(w: Awaited<ReturnType<typeof world>>, path = "", form?: Record<string, string>, email = "boss@example.com") {
  await w.sql.run("INSERT OR IGNORE INTO users (id, name, email, created_at, last_seen) VALUES (?, 'Someone', ?, 1, 1)", `id-${email}`, email);
  const cookie = `hc_session=${await createSession(w.sql, await idOf(w.sql, email), Date.now())}`;
  const res = (await handleTestersAdmin(new Request(`${origin}/admin/testers${path}`, { method: form ? "POST" : "GET", headers: { cookie, origin }, ...(form ? { body: new URLSearchParams(form) } : {}) }), w.env as never))!;
  return { status: res.status, to: res.headers.get("location") ?? "", text: await res.text() };
}

describe("added before or after they sign up", () => {
  it("an email with an account: marked and paid at once, through the ledger, as earned coins", async () => {
    const w = await world();
    await w.byEmail();
    const id = await idOf(w.sql);
    await addTester(w.sql, TIA, 50_000, "met at the club", T0);
    expect(await row(w.sql)).toMatchObject({ email: TIA, user_id: id, paid: 1, coins: 50_000, joined_at: T0 });
    expect(await coinsOf(w.sql, id)).toBe(50_000);
    expect(await opsOf(w.sql)).toEqual([{ delta: 50_000, asset_kind: "coins" }]);
    expect(await ledgerMismatches(w.sql, id)).toEqual([]);
    expect(await w.sql.all("SELECT 1 FROM purchases")).toEqual([]);
  });

  it("no account yet: it waits, and the sign-up by email has the coins in its first answer; another address's account gets nothing", async () => {
    const w = await world();
    await addTester(w.sql, TIA, 50_000, "", T0);
    expect(await row(w.sql)).toMatchObject({ user_id: null, paid: 0 });
    await w.byEmail("tia+2@example.com");
    expect(await coinsOf(w.sql, await idOf(w.sql, "tia+2@example.com"))).toBe(0);
    const { text } = await w.byEmail();
    expect(text).toContain("50000");
    expect(await coinsOf(w.sql, await idOf(w.sql))).toBe(50_000);
    expect(await row(w.sql)).toMatchObject({ user_id: await idOf(w.sql), paid: 1 });
  });

  it("by Google: with a verified address it's theirs; with an unverified one it isn't", async () => {
    const w = await world();
    await addTester(w.sql, TIA, 50_000, "", T0);
    w.google.verified = "true";
    await w.byGoogle();
    expect(await row(w.sql)).toMatchObject({ user_id: null, paid: 0 });
    expect(await opsOf(w.sql)).toEqual([]);
    w.google.verified = true;
    await w.byGoogle();
    expect(await coinsOf(w.sql, await idOf(w.sql))).toBe(50_000);
  });
});

describe("paid once, ever", () => {
  it("not again at a second sign-in, nor with two devices at once", async () => {
    const w = await world();
    await w.byEmail();
    const user = (await getUser(w.sql, await idOf(w.sql)))!;
    // (Waiting, with an account: as if the grant when it was added had failed.)
    await addTester(w.sql, "x@example.com", 50_000, "", T0);
    await w.sql.run("UPDATE testers SET email = ?", TIA);
    await Promise.all([joinTester(w.sql, user, T0 + 1), joinTester(w.sql, user, T0 + 1)]);
    await w.byEmail();
    expect(await opsOf(w.sql)).toHaveLength(1);
    expect(await coinsOf(w.sql, user.id)).toBe(50_000);
  });

  it("not again when removed and added again; the mark comes back and the coins stay as they were", async () => {
    const w = await world();
    await addTester(w.sql, TIA, 50_000, "", T0);
    await w.byEmail();
    const id = await idOf(w.sql);
    const key = (await row(w.sql))!.hash as string;
    await page(w, "/remove", { tester: key });
    expect(await row(w.sql)).toEqual({ hash: key, paid: 1, ref: null, email: null, note: null, coins: null, added_at: null, user_id: null, joined_at: null });
    await addTester(w.sql, TIA, 70_000, "back", T0 + 2);
    await w.byEmail();
    expect(await row(w.sql)).toMatchObject({ email: TIA, user_id: id, paid: 1, coins: null });
    expect(await opsOf(w.sql)).toHaveLength(1);
    expect(await coinsOf(w.sql, id)).toBe(50_000);
  });

  it("not again for an account deleted and made again, added again or not", async () => {
    const w = await world();
    await addTester(w.sql, TIA, 50_000, "", T0);
    await w.byEmail();
    await deleteAccount(w.sql, (await getUser(w.sql, await idOf(w.sql)))!, T0 + 1);
    await w.byEmail();
    const id = await idOf(w.sql);
    expect(await row(w.sql)).toMatchObject({ email: null, user_id: null });
    await addTester(w.sql, TIA, 50_000, "", T0 + 2);
    expect(await row(w.sql)).toMatchObject({ user_id: id, paid: 1 });
    expect(await opsOf(w.sql)).toHaveLength(1);
    expect(await coinsOf(w.sql, id)).toBe(0);
  });

  it("removed while waiting: nothing is kept, and the sign-up is anyone's", async () => {
    const w = await world();
    await addTester(w.sql, TIA, 50_000, "", T0);
    await page(w, "/remove", { tester: (await row(w.sql))!.hash as string });
    expect(await row(w.sql)).toBeNull();
    await w.byEmail();
    expect(await opsOf(w.sql)).toEqual([]);
  });
});

describe("the mark is internal", () => {
  it("in no answer their page gets (signing in, their account, their download, their profile), nor their users row", async () => {
    const w = await world();
    await addTester(w.sql, TIA, 50_000, "met at the club", T0);
    const { token, text } = await w.byEmail();
    const id = await idOf(w.sql);
    const cookie = `hc_session=${token}`;
    const answers = [text];
    for (const path of ["/api/me", "/api/me/data", `/api/profile/${id}`, "/api/shop"]) answers.push(await (await w.call(path, cookie))!.text());
    expect(answers[2]).toContain("admin grant");
    for (const a of answers) expect(a).not.toMatch(/beta|tester|met at the club/i);
    expect(JSON.stringify(await w.sql.first("SELECT * FROM users WHERE id = ?", id))).not.toMatch(/tester/i);
  });
});

describe("a failed grant", () => {
  it("never blocks the sign-in, says no address in the log, and is given at the next one", async () => {
    const w = await world();
    await addTester(w.sql, TIA, 50_000, "", T0);
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
    w.db.exec("CREATE TRIGGER broken BEFORE INSERT ON ledger WHEN NEW.reason = 'beta tester' BEGIN SELECT RAISE(ABORT, 'D1 DB is overloaded'); END");
    await w.byEmail();
    expect(await coinsOf(w.sql, await idOf(w.sql))).toBe(0);
    expect(await row(w.sql)).toMatchObject({ paid: 0 });
    expect(log).toHaveBeenCalledOnce();
    expect(JSON.stringify(log.mock.calls)).not.toContain("example.com");
    expect((await page(w)).text).toContain("50,000 coins still to give.");
    w.db.exec("DROP TRIGGER broken");
    await w.byEmail();
    expect(await coinsOf(w.sql, await idOf(w.sql))).toBe(50_000);
  });
});

describe("deleting the account", () => {
  it("takes the address, note and mark, and keeps only the hash that stops a second payout; nothing in the ledger leads to it", async () => {
    const w = await world();
    await addTester(w.sql, TIA, 50_000, "met at the club", T0);
    await w.byEmail();
    const user = (await getUser(w.sql, await idOf(w.sql)))!;
    const ref = (await row(w.sql))!.ref as string;
    expect(JSON.stringify(await accountDownload(w.sql, user, T0))).toContain("our team's own notes on testing the game");
    await deleteAccount(w.sql, user, T0 + 1);
    const hash = await sha256(`email:${TIA}`);
    expect(await row(w.sql)).toEqual({ hash, paid: 1, ref: null, email: null, note: null, coins: null, added_at: null, user_id: null, joined_at: null });
    const ledger = JSON.stringify(await w.sql.all("SELECT * FROM ledger"));
    expect(ledger).toContain(ref);
    expect(ledger).not.toContain(hash);
  });
});

describe("/admin/testers", () => {
  it("a player gets Not found, reading or adding", async () => {
    const w = await world();
    expect((await page(w, "", undefined, "pat@example.com")).status).toBe(404);
    expect((await page(w, "/add", { email: "pat@example.com", coins: "50000" }, "pat@example.com")).status).toBe(404);
    expect(await row(w.sql)).toBeNull();
  });

  it("adds, lists and says why it can't; the address is in the page and never in a URL; what's typed is text", async () => {
    const w = await world();
    expect((await page(w)).text).toContain(`value="${TESTERS.coins}"`);
    expect((await page(w)).text).toContain("Use the exact email they sign in with.");
    for (const [email, coins] of [["nobody", "50000"], [TIA, String(TESTERS.coinsMax + 1)], [TIA, "0"], [TIA, "1.5"], [TIA, ""]] as const) await page(w, "/add", { email, coins });
    expect(await row(w.sql)).toBeNull();
    const added = await page(w, "/add", { email: ` ${TIA.toUpperCase()} `, coins: "50,000", note: "<b>club</b>" });
    expect([added.status, added.to]).toEqual([303, `${origin}/admin/testers?said=Saved.`]);
    let list = (await page(w)).text;
    expect(list).toContain(TIA);
    expect(list).toContain("Waiting");
    expect(list).toContain("&lt;b&gt;club&lt;/b&gt;");
    expect(list).toContain(`data-confirm="Remove ${TIA} from the testers? They won't get the coins."`);
    await w.byEmail();
    list = (await page(w)).text;
    expect(list).toContain("Joined");
    expect(list).toContain("50,000 coins given");
    expect(list).toContain(`data-confirm="Remove ${TIA} from the testers? They keep their coins."`);
    await page(w, "/add", { email: TIA, coins: "1", note: "x".repeat(TESTERS.noteMax + 1) });
    expect((await row(w.sql))!.note).toBe("x".repeat(TESTERS.noteMax));
    // Paid, deleted and added again: an account that was given none isn't said to keep any.
    await deleteAccount(w.sql, (await getUser(w.sql, await idOf(w.sql)))!, T0);
    await page(w, "/add", { email: TIA, coins: "50000" });
    expect((await page(w)).text).toContain(`data-confirm="Remove ${TIA} from the testers?"`);
  });
});
