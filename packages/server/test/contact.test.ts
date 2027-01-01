import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CHAT_MOD, CONTACT_FORM, FAIRPLAY, NEEDS, SERVER_LINES, SUPPORT_EMAIL } from "@chessroyale/core";
import type { FairMove } from "@chessroyale/anticheat";
import { accountDownload, deleteAccount } from "../src/account-data.ts";
import { createGuest, createSession, ensureSchema, getUser, signInWithIdentity, type Sql, type User } from "../src/accounts.ts";
import { OLD_TRY, answerDraft, contactById, freshCheck, handleContact, markSpam, pruneContact, saveContact, sendAnswer } from "../src/contact.ts";
import { deepCheckRun, type DeepSearch } from "../src/fairplay-deep.ts";
import { notePooled } from "../src/fairplay-pool.ts";
import { raiseCase, recordFairPlay, setCase } from "../src/fairplay.ts";
import { NEED_SOURCES, needsDigest, needsYou } from "../src/needs.ts";
import { handleNeedsAdmin } from "../src/needs-admin.ts";
import { memoryDb } from "./memory-db.ts";

// (The deep check reads the container package, which only loads on Cloudflare.)
vi.mock("@cloudflare/containers", () => ({ Container: class {}, getContainer: () => null }));

const DAY = 86_400_000;
const site = "https://hunchess.test";
const env0 = { ADMIN_EMAILS: "boss@example.com", RESEND_API_KEY: "re_test", EMAIL_FROM: "HunChess <login@hunchess.com>" };
let ip = 0;
beforeEach(() => void vi.spyOn(console, "error").mockImplementation(() => undefined));
afterEach(() => void vi.restoreAllMocks());

async function world() {
  const { sql, d1 } = memoryDb();
  await ensureSchema(sql, d1);
  const now = Date.now();
  const player = (name: string) => signInWithIdentity(sql, null, "email", `${name}@example.com`, {}, now - 30 * DAY);
  const [ann, boss] = [await player("ann"), await player("boss")];
  const cookie = async (u: User) => `hc_session=${await createSession(sql, u.id, now)}`;
  const net = `10.9.0.${++ip}`;
  const post = async (body: unknown, who?: User, more: Record<string, string> = {}) => {
    const headers = { "content-type": "application/json", "cf-connecting-ip": net, ...(who ? { cookie: await cookie(who) } : {}), ...more };
    const res = await handleContact(new Request(`${site}/api/contact`, { method: "POST", headers, body: JSON.stringify(body) }), { DB: d1 });
    return { status: res.status, body: (await res.json()) as { ok?: true; message?: string } };
  };
  const mails: { to: string[]; from: string; reply_to: string; text: string; key: string }[] = [];
  let reply: () => Response = () => new Response("{}");
  const fetcher = (async (_url: string, init: RequestInit) => {
    const res = reply();
    mails.push({ ...(JSON.parse(String(init.body)) as (typeof mails)[number]), key: new Headers(init.headers).get("idempotency-key")! });
    return res;
  }) as unknown as typeof fetch;
  const admin = async (path: string, form?: Record<string, string>, who: User = boss) => {
    const req = new Request(`${site}${path}`, { method: form ? "POST" : "GET", headers: { cookie: await cookie(who) }, ...(form ? { body: new URLSearchParams(form) } : {}) });
    const res = (await handleNeedsAdmin(req, { ...env0, DB: d1 }, fetcher))!;
    return { status: res.status, said: new URL(res.headers.get("location") ?? site).searchParams.get("said"), html: await res.text() };
  };
  return { sql, d1, now, ann, boss, post, admin, mails, fetcher, player, answers: (f: () => Response) => void (reply = f) };
}
/** Resend as its docs describe a key: known 24 hours; the same body gets the first answer and no second email, another body a 409, and so does a first request still running. */
function resend(now: number) {
  const keys = new Map<string, { body: string; at: number; running: boolean }>();
  const s = {
    now,
    sent: [] as { to: string; text: string }[],
    /** What becomes of the next request: "lost" is sent with no reply, "slow" has no reply and is still running, a number is refused. */
    next: "ok" as "ok" | "lost" | "slow" | number,
    finish: () => undefined as void,
    fetcher: (async (_url: string, init: RequestInit) => {
      if (typeof s.next === "number") return new Response("{}", { status: s.next });
      const key = new Headers(init.headers).get("idempotency-key")!;
      const body = String(init.body);
      const had = keys.get(key);
      if (had && s.now - had.at < DAY && s.next === "lost") throw new Error("no reply");
      if (had && s.now - had.at < DAY) return had.running ? Response.json({ name: "concurrent_idempotent_requests" }, { status: 409 }) : had.body !== body ? Response.json({ name: "invalid_idempotent_request" }, { status: 409 }) : new Response("{}");
      const mine = { body, at: s.now, running: true };
      keys.set(key, mine);
      s.finish = () => {
        mine.running = false;
        const { to, text } = JSON.parse(body) as { to: string[]; text: string };
        s.sent.push({ to: to[0]!, text });
      };
      if (s.next !== "slow") s.finish();
      if (s.next !== "ok") throw new Error("no reply");
      return new Response("{}");
    }) as unknown as typeof fetch,
  };
  return s;
}
const add = (sql: Sql, now: number, m: Partial<Parameters<typeof saveContact>[1]> = {}) => saveContact(sql, { topic: "purchase", message: "Where are my coins?", lang: null, userId: null, email: "pat@example.com", ...m }, now) as Promise<number>;

describe("POST /api/contact", () => {
  it("signed in: kept with the account, and an address typed there isn't", async () => {
    const w = await world();
    expect(await w.post({ topic: "purchase", message: "  A refund,\r\nplease\u0007 ", email: "else@example.com", lang: "pt-BR" }, w.ann)).toEqual({ status: 200, body: { ok: true } });
    expect(await contactById(w.sql, 1)).toMatchObject({ topic: "purchase", message: "A refund,\nplease", user_id: w.ann.id, email: null, lang: "pt-BR", status: "open", checks: 0 });
  });

  it("signed out, or with no confirmed email, it needs an address; the answer never says whether that address has an account", async () => {
    const w = await world();
    expect(await w.post({ topic: "other", message: "Hi" })).toEqual({ status: 400, body: { message: SERVER_LINES.notEmail } });
    const guest = await createGuest(w.sql, w.now);
    expect((await w.post({ topic: "other", message: "Hi" }, guest.user)).status).toBe(400);
    for (const email of ["Ann@Example.com", "nobody@example.com"]) expect(await w.post({ topic: "other", message: "Hi", email })).toEqual({ status: 200, body: { ok: true } });
    expect(await contactById(w.sql, 1)).toMatchObject({ user_id: null, email: "ann@example.com" });
  });

  it("another site's page, a body that's too big and a message that's empty are refused; a long one is cut", async () => {
    const w = await world();
    expect((await w.post({ topic: "other", message: "Hi" }, w.ann, { "sec-fetch-site": "cross-site" })).status).toBe(403);
    expect((await w.post({ topic: "other", message: "x".repeat(CONTACT_FORM.maxBytes) }, w.ann)).status).toBe(413);
    expect((await w.post({ topic: "other", message: " \n " }, w.ann)).body.message).toBe(SERVER_LINES.contactEmpty);
    expect((await w.post({ topic: "x", message: "Hi" }, w.ann)).body.message).toBe(SERVER_LINES.contactTopic);
    await w.post({ topic: "other", message: "y".repeat(CONTACT_FORM.maxText + 50) }, w.ann);
    expect((await contactById(w.sql, 1))!.message).toHaveLength(CONTACT_FORM.maxText);
  });

  it("a day's messages: so many from one account or address, and so many from everyone signed out, who never use up an account's", async () => {
    const w = await world();
    for (let i = 0; i < CONTACT_FORM.perSenderDay; i++) expect((await w.post({ topic: "other", message: `${i}` }, w.ann)).status).toBe(200);
    expect(await w.post({ topic: "other", message: "more" }, w.ann)).toEqual({ status: 503, body: { message: SERVER_LINES.contactMany } });
    for (let i = 0; i < CONTACT_FORM.perSenderDay; i++) expect(await add(w.sql, w.now)).toBeTruthy();
    expect(await add(w.sql, w.now)).toBeNull();
    for (let i = CONTACT_FORM.perSenderDay; i < CONTACT_FORM.signedOutDay; i++) expect(await add(w.sql, w.now, { email: `p${i}@example.com` })).toBeTruthy();
    expect(await add(w.sql, w.now, { email: "last@example.com" })).toBeNull();
    expect(await add(w.sql, w.now, { userId: w.boss.id, email: null })).toBeTruthy();
    // (Nor does an address typed signed out five times stop an account that types it.)
    expect(await add(w.sql, w.now, { userId: w.boss.id, email: "pat@example.com" })).toBeTruthy();
    expect(await add(w.sql, w.now + DAY + 1)).toBeTruthy();
  });

  it("an hour's tries from one account are counted", async () => {
    const w = await world();
    const token = await createSession(w.sql, w.ann.id, w.now);
    const send = () => w.post({ topic: "other", message: "Hi" }, undefined, { cookie: `hc_session=${token}` });
    for (let i = 0; i < CONTACT_FORM.perUser.limit; i++) expect((await send()).status).not.toBe(429);
    expect((await send()).status).toBe(429);
  });
});

describe("the fresh check a message about fair play asks for", () => {
  const FEN = "r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R b KQkq - 3 3";
  const played = async (sql: Sql, id: string, n: number, at: number) => {
    for (let i = 0; i < n; i++)
      await sql.run(
        "INSERT INTO fairplay_matches (user_id, lobby, mode, played_at, counted, score, level, summary, moves, deep_queued, deep_done) VALUES (?, ?, 'crowd', ?, 5, 0, 'none', '{}', ?, 0, 0)",
        id, `F${i}`, at + i, JSON.stringify([{ ply: 20, legal: 30, bestExp: 0.5, gap: 1, fen: FEN, move: "g8f6" }]),
      );
  };
  const queued = async (sql: Sql, id: string) => (await sql.all<{ lobby: string }>("SELECT lobby FROM fairplay_matches WHERE user_id = ? AND deep_queued = 1 ORDER BY played_at", id)).map((r) => r.lobby);

  it("their newest matches really go to the deep check's queue, and the draft says so only then", async () => {
    const w = await world();
    const n = CONTACT_FORM.check.matches;
    await played(w.sql, w.ann.id, n + 2, w.now - DAY);
    await w.post({ topic: "other", message: "Hi" }, w.ann);
    expect(await queued(w.sql, w.ann.id)).toEqual([]);
    await w.post({ topic: "fairplay", message: "Is there a limit on my account?" }, w.ann);
    expect(await queued(w.sql, w.ann.id)).toEqual(Array.from({ length: n }, (_, i) => `F${i + 2}`));
    const m = (await contactById(w.sql, 2))!;
    expect(m.checks).toBe(n);
    expect(answerDraft(m, "Ann")).toContain("We've sent your newest games for a fresh check.");
    // (Not again within the week, whatever new games there are.)
    await played(w.sql, w.ann.id, 1, w.now);
    await w.post({ topic: "fairplay", message: "And now?" }, w.ann);
    expect((await contactById(w.sql, 3))!.checks).toBe(0);
    expect(answerDraft((await contactById(w.sql, 3))!, "Ann")).not.toContain("fresh check");
  });

  it("the deep check picks them up", async () => {
    const w = await world();
    const T = Date.UTC(2026, 11, 20, 12);
    const fen = "r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3";
    const moves = Array.from({ length: 6 }, (_, i): FairMove => ({ ply: 14 + 2 * i, fen, move: "a2a3", best: "f1b5", loss: 12, bestExp: 0.55, near: 1, gap: 3, crowd: 40, crowdFound: 24, thinkMs: 6000, away: 0, legal: 27, top: ["f1b5", "f1c4", "d2d4"] }));
    await recordFairPlay(w.sql, w.ann.id, { lobby: "REAL1", mode: "crowd", moves }, T);
    await w.sql.run("UPDATE fairplay_matches SET deep_queued = 0, deep_done = 0 WHERE user_id = ?", w.ann.id);
    const search: DeepSearch = async (_fen, list) => list.map((m) => ({ move: m, expected: 0.5 }));
    expect((await deepCheckRun(w.sql, search, T, { all: true, perRun: 100 })).searches).toBe(0);
    expect(await freshCheck(w.sql, w.ann.id, T)).toBe(1);
    expect((await deepCheckRun(w.sql, search, T, { all: true, perRun: 100 })).searches).toBeGreaterThan(0);
  });

  it("nothing is promised to a player whose games the deep check passes over, nor with no games to check", async () => {
    const w = await world();
    expect(await freshCheck(w.sql, w.ann.id, w.now)).toBe(0);
    await played(w.sql, w.ann.id, 2, w.now - DAY);
    await w.sql.run("INSERT INTO anticheat_pool (user_id, since, locked_at) VALUES (?, 1, 2)", w.ann.id);
    expect(await freshCheck(w.sql, w.ann.id, w.now)).toBe(0);
    expect(await queued(w.sql, w.ann.id)).toEqual([]);
  });

  it("nor to a player with an open case or just released, whose games would go ahead of cases already waiting", async () => {
    for (const status of ["watch", "review", "pool", "released", "cleared"]) {
      const w = await world();
      await played(w.sql, w.ann.id, 2, w.now - DAY);
      await w.sql.run("INSERT INTO fairplay_cases (user_id, status, opened_at, updated_at) VALUES (?, ?, ?, ?)", w.ann.id, status === "released" ? "cleared" : status, w.now, w.now);
      if (status === "released") await w.sql.run("INSERT INTO fairplay_log (user_id, at, action, by, reason) VALUES (?, ?, 'cleared', 'admin:a', 'released from the engine pool: fine')", w.ann.id, w.now - 1000);
      expect([status, await freshCheck(w.sql, w.ann.id, w.now)]).toEqual([status, status === "cleared" ? 2 : 0]);
    }
  });

  it("a long match read as far as the check goes isn't promised again; one with more to read still is", async () => {
    const w = await world();
    const T = Date.UTC(2026, 11, 20, 12);
    const fen = "r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3";
    const moves = Array.from({ length: 20 }, (_, i): FairMove => ({ ply: 14 + 2 * i, fen, move: "a2a3", best: "f1b5", loss: 12, bestExp: 0.55, near: 1, gap: 3, crowd: 40, crowdFound: 24, thinkMs: 6000, away: 0, legal: 27, top: ["f1b5", "f1c4", "d2d4"] }));
    await recordFairPlay(w.sql, w.ann.id, { lobby: "REAL1", mode: "crowd", moves }, T);
    // (The engine finds the move played poor, so no case opens.)
    const poor: DeepSearch = async (_fen, list) => list.map((m) => ({ move: m, expected: m === "a2a3" ? 0.1 : 0.5 }));
    const seen: [number, boolean][] = [];
    for (const t of [T, T + 8 * DAY]) {
      const checks = await freshCheck(w.sql, w.ann.id, t);
      seen.push([checks, (await deepCheckRun(w.sql, poor, t, { all: true, perRun: 1000 })).searches > 0]);
    }
    expect(seen).toEqual([[1, true], [0, false]]);
    await played(w.sql, w.ann.id, 1, T - DAY);
    expect(await freshCheck(w.sql, w.ann.id, T + 16 * DAY)).toBe(1);
  });
});

describe("our answer", () => {
  it("goes once, from support@ with replies to support@, to the account's own email as it is now", async () => {
    const w = await world();
    const id = await add(w.sql, w.now, { userId: w.ann.id, email: null });
    await w.sql.run("UPDATE users SET email = 'ann.new@example.com' WHERE id = ?", w.ann.id);
    expect((await w.admin(`/admin/needs/message/${id}`, { action: "send", answer: "Your coins are back." })).said).toBe("Sent.");
    expect(w.mails).toEqual([expect.objectContaining({ to: ["ann.new@example.com"], from: `HunChess <${SUPPORT_EMAIL}>`, reply_to: SUPPORT_EMAIL, text: "Your coins are back." })]);
    expect(await contactById(w.sql, id)).toMatchObject({ status: "answered", answer: "Your coins are back.", done_by: "admin:boss@example.com" });
    expect((await w.admin(`/admin/needs/message/${id}`, { action: "send", answer: "Again" })).said).toMatch(/already answered/);
    expect((await w.admin(`/admin/needs/message/${id}`, { action: "spam" })).said).toMatch(/already answered/);
    expect(w.mails).toHaveLength(1);
  });

  it("two presses at once send one email", async () => {
    const w = await world();
    const id = await add(w.sql, w.now);
    const both = await Promise.all([1, 2].map(() => sendAnswer(w.sql, env0, id, "Hello", "admin:a", w.now, w.fetcher)));
    expect(both.filter((r) => r.ok)).toHaveLength(1);
    expect(w.mails).toHaveLength(1);
  });

  it("a greeting nobody wrote in isn't sent; without a mail key nothing is", async () => {
    const w = await world();
    const id = await add(w.sql, w.now);
    for (const text of ["", answerDraft({ topic: "purchase", checks: 0 }, null)]) expect((await sendAnswer(w.sql, env0, id, text, "admin:a", w.now, w.fetcher)).said).toBe("Write your answer first.");
    expect((await sendAnswer(w.sql, {}, id, "Hello", "admin:a", w.now, w.fetcher)).ok).toBe(false);
    expect(w.mails).toHaveLength(0);
    expect(await contactById(w.sql, id)).toMatchObject({ status: "open", answer: "Hello" });
  });

  it("a send that failed stays open with the words kept", async () => {
    const w = await world();
    const id = await add(w.sql, w.now);
    const failing: (() => Response)[] = [() => new Response("", { status: 422 }), () => { throw new Error("no reply"); }, () => new Response("", { status: 502 }), () => new Response("", { status: 409 })];
    for (const f of failing) {
      w.answers(f);
      expect((await sendAnswer(w.sql, env0, id, "Hello <b>", "admin:a", w.now, w.fetcher)).ok).toBe(false);
      expect(await contactById(w.sql, id)).toMatchObject({ status: "open", answer: "Hello <b>", sending_at: null });
    }
    expect((await w.admin(`/admin/needs/message/${id}`)).html).toContain("Hello &lt;b&gt;</textarea>");
  });

  const trying = async (to: Partial<Parameters<typeof saveContact>[1]> = {}) => {
    const w = await world();
    const r = resend(w.now);
    const id = await add(w.sql, w.now, to);
    const send = (next: typeof r.next, text = "Same words", again = false) => ((r.next = next), sendAnswer(w.sql, env0, id, text, "admin:a", r.now, r.fetcher, again));
    return { w, r, id, send };
  };

  it("no reply, then the same words: one email, whatever the tries between them were told", async () => {
    for (const between of [[], ["lost"], [429], [429, 403]] as ("lost" | number)[][]) {
      const { r, send } = await trying();
      expect((await send("lost")).said).toMatch(/don't know if it went out/);
      for (const next of between) expect((await send(next)).ok).toBe(false);
      expect((await send("ok")).ok).toBe(true);
      expect(r.sent).toHaveLength(1);
    }
  });

  it("the first try still on its way at the mail service: it says to wait, and the same words are one email", async () => {
    const { r, send } = await trying();
    await send("slow");
    expect((await send("ok")).said).toMatch(/still being sent/);
    r.finish();
    expect((await send("ok")).ok).toBe(true);
    expect(r.sent).toHaveLength(1);
  });

  it("no reply, and the mail service has forgotten it since: nothing more goes until a person says to send it again", async () => {
    const { w, r, id, send } = await trying();
    await send("lost");
    r.now += CONTACT_FORM.mailKeyMs - 1;
    expect((await send("lost")).said).toMatch(/won't go out twice/);
    r.now += DAY;
    const open = async () => ((await w.sql.run("UPDATE contact_messages SET key_at = ? WHERE id = ?", w.now - DAY, id)), (await w.admin(`/admin/needs/message/${id}`)).html);
    expect(await send("ok", "New words")).toEqual({ ok: false, said: OLD_TRY });
    expect((await contactById(w.sql, id))!.answer).toBe("New words");
    expect(r.sent).toHaveLength(1);
    const page = await open();
    expect(page).toContain("An earlier try may have reached them");
    expect(page).toContain('value="again"');
    // (Two presses at once: one of them.)
    const both = await Promise.all([send("ok", "New words", true), send("ok", "New words", true)]);
    expect(both.filter((x) => x.ok)).toHaveLength(1);
    expect(r.sent.map((m) => m.text)).toEqual(["Same words", "New words"]);
  });

  it("a send that never came back counts as a try: days later it warns too", async () => {
    const { w, r, send } = await trying();
    void sendAnswer(w.sql, env0, 1, "Same words", "admin:a", w.now, (() => new Promise(() => undefined)) as unknown as typeof fetch);
    await new Promise((done) => setTimeout(done, 20));
    r.now += 2 * DAY;
    expect((await send("ok")).said).toBe(OLD_TRY);
  });

  it("no reply, then other words or another address: it says an earlier try is there, and sends the new one only when asked again", async () => {
    const { w, r, send } = await trying({ userId: null });
    await send("lost");
    expect((await send("ok", "Other words")).said).toMatch(/already has an earlier try/);
    expect(r.sent).toHaveLength(1);
    expect((await send("ok", "Other words")).ok).toBe(true);
    const id = await add(w.sql, w.now, { userId: w.ann.id, email: null });
    const to = (next: typeof r.next) => ((r.next = next), sendAnswer(w.sql, env0, id, "One", "admin:a", r.now, r.fetcher));
    await to("lost");
    await w.sql.run("UPDATE users SET email = 'ann.new@example.com' WHERE id = ?", w.ann.id);
    expect((await to("ok")).said).toMatch(/to another address/);
  });

  it("spam: closed with no email, and it can be opened again", async () => {
    const w = await world();
    const id = await add(w.sql, w.now);
    expect((await w.admin(`/admin/needs/message/${id}`, { action: "spam" })).said).toBe("Closed as spam.");
    expect((await needsYou(w.sql, w.now)).items).toEqual([]);
    expect((await w.admin("/admin/needs/answered")).html).toContain("spam");
    await w.admin(`/admin/needs/message/${id}`, { action: "reopen" });
    expect((await contactById(w.sql, id))!.status).toBe("open");
    expect(w.mails).toHaveLength(0);
  });

  it("only an admin: everyone else is told it isn't there", async () => {
    const w = await world();
    const id = await add(w.sql, w.now);
    for (const [path, form] of [["/admin/needs"], [`/admin/needs/message/${id}`], [`/admin/needs/message/${id}`, { action: "send", answer: "Hi" }]] as [string, Record<string, string>?][]) expect((await w.admin(path, form, w.ann)).status).toBe(404);
    expect(w.mails).toHaveLength(0);
  });
});

describe("Needs you", () => {
  it("lists what waits: a parent first, then by when it's due, and each opens where it's done", async () => {
    const w = await world();
    const ago = (d: number) => w.now - d * DAY;
    await add(w.sql, ago(4)); // (A purchase, due 1 day ago.)
    await add(w.sql, ago(0), { topic: "family", message: "My child has an account" });
    await add(w.sql, ago(2), { topic: "fairplay", userId: w.ann.id, email: null });
    const p = await w.player("pooled");
    const r = await w.player("reviewed");
    await raiseCase(w.sql, r.id, "review", "detection", "numbers", ago(NEEDS.reviewAfterDays + 1));
    await w.sql.run("INSERT INTO fairplay_cases (user_id, status, opened_at, updated_at) VALUES (?, 'pool', ?1, ?1)".replaceAll("?1", String(ago(FAIRPLAY.anticheat.personAfterDays + 1))), p.id);
    await w.sql.run("INSERT INTO claus_crate_holds (user_id, match_id, held_at, why) VALUES (?, 'm', ?, 'r')", p.id, ago(1));
    await w.sql.run("INSERT INTO events (id, kind, starts_at, status, ended_at, updated_at) VALUES ('wc-2026-12-26', 'weekly', ?1, 'checking', ?1, ?1)".replaceAll("?1", String(ago(1))));
    const { items, unread } = await needsYou(w.sql, w.now);
    expect(unread).toEqual([]);
    expect(items.map((i) => [i.title, i.href])).toEqual([
      ["Message 2: a parent or guardian", "/admin/needs/message/2"],
      ["Message 1: a purchase or refund", "/admin/needs/message/1"],
      ["Weekly Cup: sign off the prizes", "/admin/events"],
      ["Message 3: fair play", "/admin/needs/message/3"],
      ...items.slice(4).map((i) => [i.title, i.href]),
    ]);
    expect(items.slice(4).map((i) => i.kind).sort()).toEqual(["held prizes", "pooled players", "reviews"]);
    const { html } = await w.admin("/admin/needs");
    expect(html).toContain("Needs you (7)");
    expect(html).toContain("1 day late");
    expect(html).toContain("answer first");
    expect(await needsDigest(w.sql, w.now)).toBe("**Needs you:** 7 waiting, 1 late, the oldest for 4 days.");
  });

  it("a pooled player here for their 20 games, before the 14 days: waiting since the 20th, due a week later, and the line says the games (Jan 1, 2027)", async () => {
    const w = await world();
    const p = await w.player("busy");
    const [since, noted] = [w.now - 3 * DAY, w.now - DAY];
    await setCase(w.sql, p.id, "pool", "detection", "1 v 1: a test", since, null, "1v1");
    await notePooled(w.sql, p.id, since, FAIRPLAY.anticheat.release.personAfterGames, noted);
    const { items } = await needsYou(w.sql, w.now);
    expect(items).toMatchObject([{ kind: "pooled players", title: `In the engine pool ${FAIRPLAY.anticheat.release.personAfterGames} games: decide`, at: noted, due: noted + NEEDS.dueDays.pooled * DAY }]);
  });

  it("chat reports: one line a player with how many wait, due in 2 days, never the words; a person's decision takes it off", async () => {
    const w = await world();
    const report = (target: string, d: number, reason: string = FAIRPLAY.reports.typedReason) =>
      w.sql.run("INSERT INTO reports (reporter, target, reason, at, lines) VALUES ('r', ?, ?, ?, ?)", target, reason, w.now - d * DAY, JSON.stringify({ lines: [{ text: "secret words" }] }));
    const bea = await w.player("bea");
    await report(w.ann.id, 3);
    await report(w.ann.id, 1, FAIRPLAY.reports.chatReason);
    await report(bea.id, 1);
    await report(w.boss.id, 1, "Cheating");
    await report(w.boss.id, CHAT_MOD.keepDecisionsDays + 1);
    const { items } = await needsYou(w.sql, w.now);
    expect(items.map((i) => [i.kind, i.title, i.href, i.at, i.due])).toEqual([
      ["chat reports", "2 chat reports", `/admin/fairplay/case/${w.ann.id}`, w.now - 3 * DAY, w.now - DAY],
      ["chat reports", "1 chat report", `/admin/fairplay/case/${bea.id}`, w.now - DAY, w.now + DAY],
    ]);
    expect((await w.admin("/admin/needs")).html).not.toContain("secret words");
    await w.sql.run("INSERT INTO chat_mod_log (user_id, at, action, by) VALUES (?, ?, 'warn', 'admin:a')", w.ann.id, w.now);
    expect((await needsYou(w.sql, w.now)).items.map((i) => i.title)).toEqual(["1 chat report"]);
  });

  it("a parent's message is listed first however many others wait, and the count says there are more", async () => {
    const w = await world();
    for (let i = 0; i < NEEDS.perKind; i++) await add(w.sql, w.now - DAY - i, { topic: "other", email: `p${i}@example.com` });
    const id = await add(w.sql, w.now, { topic: "family", message: "My child" });
    const { items, cut } = await needsYou(w.sql, w.now);
    expect([items.length, items[0]!.href, cut]).toEqual([NEEDS.perKind, `/admin/needs/message/${id}`, ["messages"]]);
    expect(await needsDigest(w.sql, w.now)).toContain("100 or more waiting");
    expect((await w.admin("/admin/needs")).html).toContain("Needs you (100 or more)");
  });

  it("nothing waiting says so, and the digest has no line", async () => {
    const w = await world();
    expect((await w.admin("/admin/needs")).html).toContain("Nothing needs you right now.");
    expect(await needsDigest(w.sql, w.now)).toBeNull();
  });

  it("a kind that can't be read is named, and the rest are still listed", async () => {
    const w = await world();
    await add(w.sql, w.now);
    const { items, unread } = await needsYou(w.sql, w.now, { ...NEED_SOURCES, gifts: async () => Promise.reject(new Error("no table")) });
    expect([items.length, unread]).toEqual([1, ["gifts"]]);
    await w.sql.run("DROP TABLE claus_crate_holds");
    expect((await w.admin("/admin/needs")).html).toContain("Couldn't read: held prizes.");
  });

  it("what a player wrote, and their name, are shown as text", async () => {
    const w = await world();
    const evil = '<img src=x onerror=alert(1)></textarea><script>x</script>';
    await w.sql.run("UPDATE users SET name = ? WHERE id = ?", evil, w.ann.id);
    const id = await add(w.sql, w.now, { topic: "fairplay", message: evil, userId: w.ann.id, email: null });
    for (const path of ["/admin/needs", `/admin/needs/message/${id}`, `/admin/needs/message/${id}?said=${encodeURIComponent(evil)}`]) {
      const { html } = await w.admin(path);
      expect(html).toContain("&lt;img");
      expect(html).not.toContain("<img");
      expect(html).not.toContain("<script>x");
    }
  });
});

describe("what's kept", () => {
  it("an answered message goes after a year, spam after a month, and an open one stays", async () => {
    const w = await world();
    const [open, spam, done] = [await add(w.sql, w.now), await add(w.sql, w.now), await add(w.sql, w.now)];
    await markSpam(w.sql, spam, true, "admin:a", w.now);
    await sendAnswer(w.sql, env0, done, "Hello", "admin:a", w.now, w.fetcher);
    const left = async (t: number) => (await pruneContact(w.sql, t), (await w.sql.all<{ id: number }>("SELECT id FROM contact_messages ORDER BY id")).map((r) => r.id));
    expect(await left(w.now + CONTACT_FORM.spamDays * DAY)).toEqual([open, spam, done]);
    expect(await left(w.now + CONTACT_FORM.spamDays * DAY + 1)).toEqual([open, done]);
    expect(await left(w.now + CONTACT_FORM.keepDays * DAY + 1)).toEqual([open]);
  });

  it("the download has theirs with our answer once it's sent, never who wrote it; deleting the account takes them all, signed-out ones too", async () => {
    const w = await world();
    const mine = await add(w.sql, w.now, { userId: w.ann.id, email: null });
    await add(w.sql, w.now, { email: "ann@example.com" });
    const other = await add(w.sql, w.now, { email: "bob@example.com" });
    w.answers(() => new Response("", { status: 422 }));
    await sendAnswer(w.sql, env0, mine, "Not sent yet", "admin:boss@example.com", w.now, w.fetcher);
    const file = async () => JSON.stringify((await accountDownload(w.sql, (await getUser(w.sql, w.ann.id))!, w.now)).contactMessages);
    expect(await file()).not.toContain("Not sent yet");
    w.answers(() => new Response("{}"));
    await sendAnswer(w.sql, env0, mine, "Here you go", "admin:boss@example.com", w.now, w.fetcher);
    expect(await file()).toContain("Here you go");
    expect(await file()).not.toContain("boss@");
    await deleteAccount(w.sql, (await getUser(w.sql, w.ann.id))!, w.now);
    expect((await w.sql.all<{ id: number }>("SELECT id FROM contact_messages")).map((r) => r.id)).toEqual([other]);
  });

  it("another account's message that typed this address is neither in the download nor deleted", async () => {
    const w = await world();
    const bob = await w.player("bob");
    await w.sql.run("UPDATE users SET email = NULL, pass_at = 1 WHERE id = ?", bob.id);
    const his = await add(w.sql, w.now, { userId: bob.id, email: "ann@example.com", message: "Bob's private words" });
    const ann = (await getUser(w.sql, w.ann.id))!;
    expect(JSON.stringify((await accountDownload(w.sql, ann, w.now)).contactMessages)).not.toContain("Bob's private words");
    await deleteAccount(w.sql, ann, w.now);
    expect(await contactById(w.sql, his)).not.toBeNull();
  });
});
