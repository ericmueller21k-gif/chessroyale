/** The independent review's probes of the contact form (branch review/contact-form, never merged). Each logs what it saw. */
import { describe, expect, it, vi } from "vitest";
import { CONTACT_FORM, FAIRPLAY, NEEDS } from "@chessroyale/core";
import type { FairMove } from "@chessroyale/anticheat";
import { accountDownload, deleteAccount } from "../src/account-data.ts";
import { createSession, ensureSchema, getUser, signInWithIdentity, type Sql, type User } from "../src/accounts.ts";
import { answerDraft, contactById, freshCheck, handleContact, markSpam, saveContact, sendAnswer } from "../src/contact.ts";
import { deepCheckRun, type DeepSearch } from "../src/fairplay-deep.ts";
import { raiseCase, recordFairPlay } from "../src/fairplay.ts";
import { needsDigest, needsYou } from "../src/needs.ts";
import { memoryDb } from "./memory-db.ts";

vi.mock("@cloudflare/containers", () => ({ Container: class {}, getContainer: () => null }));
const DAY = 86_400_000;
const env = { RESEND_API_KEY: "re_test", EMAIL_FROM: "HunChess <login@hunchess.com>" };
const log = (...a: unknown[]) => process.stdout.write(`PROBE ${a.map((x) => (typeof x === "string" ? x : JSON.stringify(x))).join(" ")}\n`);

async function world() {
  const { sql, d1 } = memoryDb();
  await ensureSchema(sql, d1);
  const now = Date.now();
  const player = (name: string) => signInWithIdentity(sql, null, "email", `${name}@example.com`, {}, now - 30 * DAY);
  return { sql, d1, now, player, ann: await player("ann") };
}
const add = (sql: Sql, now: number, m: Partial<Parameters<typeof saveContact>[1]> = {}) => saveContact(sql, { topic: "purchase", message: "Hi", lang: null, userId: null, email: "pat@example.com", ...m }, now) as Promise<number>;

/** Resend as its docs describe it: a key kept 24 hours; same key and body: the first answer, no second email; other body: 409; still running: 409. */
function resend() {
  const keys = new Map<string, { body: string; at: number; running: boolean }>();
  const sent: string[] = [];
  const s = {
    sent, now: 0, hold: null as Promise<void> | null, loseReply: false,
    fetcher: (async (_u: string, init: RequestInit) => {
      const key = new Headers(init.headers).get("idempotency-key")!;
      const body = String(init.body);
      const had = keys.get(key);
      if (had && s.now - had.at < DAY) {
        if (had.running) return new Response(JSON.stringify({ name: "concurrent_idempotent_requests" }), { status: 409 });
        if (had.body !== body) return new Response(JSON.stringify({ name: "invalid_idempotent_request" }), { status: 409 });
        return new Response("{}");
      }
      const mine = { body, at: s.now, running: true };
      keys.set(key, mine);
      const finish = () => { mine.running = false; sent.push((JSON.parse(body) as { text: string }).text); };
      if (s.hold) { void s.hold.then(finish); throw new Error("connection lost"); }
      finish();
      if (s.loseReply) throw new Error("connection lost");
      return new Response("{}");
    }) as unknown as typeof fetch,
  };
  return s;
}

describe("an answer goes once", () => {
  it("A: no reply, the same words again a day later", async () => {
    const w = await world(); const r = resend(); r.now = w.now;
    const id = await add(w.sql, w.now);
    r.loseReply = true;
    log("A first:", (await sendAnswer(w.sql, env, id, "Refund is on its way", "a", w.now, r.fetcher)).said);
    r.loseReply = false; r.now = w.now + DAY + 1;
    log("A second:", (await sendAnswer(w.sql, env, id, "Refund is on its way", "a", r.now, r.fetcher)).said, "emails:", r.sent.length);
  });
  it("B: no reply while the service is still working on it, pressed again twice with the same words", async () => {
    const w = await world(); const r = resend(); r.now = w.now;
    const id = await add(w.sql, w.now);
    let go!: () => void; r.hold = new Promise((f) => (go = f));
    log("B 1:", (await sendAnswer(w.sql, env, id, "Same words", "a", w.now, r.fetcher)).said);
    log("B 2:", (await sendAnswer(w.sql, env, id, "Same words", "a", w.now, r.fetcher)).said);
    go(); await r.hold; r.hold = null; await Promise.resolve();
    log("B 3:", (await sendAnswer(w.sql, env, id, "Same words", "a", w.now, r.fetcher)).said, "emails:", r.sent);
  });
  it("C: no reply, then edited words", async () => {
    const w = await world(); const r = resend(); r.now = w.now;
    const id = await add(w.sql, w.now);
    r.loseReply = true; await sendAnswer(w.sql, env, id, "One", "a", w.now, r.fetcher); r.loseReply = false;
    log("C 2:", (await sendAnswer(w.sql, env, id, "Two", "a", w.now, r.fetcher)).said, "emails:", r.sent);
  });
  it("D: no reply, then the account's email changes, the same words again", async () => {
    const w = await world(); const r = resend(); r.now = w.now;
    const id = await add(w.sql, w.now, { userId: w.ann.id, email: null });
    r.loseReply = true; await sendAnswer(w.sql, env, id, "One", "a", w.now, r.fetcher); r.loseReply = false;
    await w.sql.run("UPDATE users SET email = 'new@example.com' WHERE id = ?", w.ann.id);
    log("D 2:", (await sendAnswer(w.sql, env, id, "One", "a", w.now, r.fetcher)).said);
  });
  it("E: spam while it's being sent, a send on a closed one, and the first send coming back after the hold", async () => {
    const w = await world(); const id = await add(w.sql, w.now);
    let go!: (r: Response) => void; const slow = (() => new Promise<Response>((f) => (go = f))) as unknown as typeof fetch;
    const p = sendAnswer(w.sql, env, id, "One", "a", w.now, slow);
    await new Promise((f) => setTimeout(f, 20));
    expect(await markSpam(w.sql, id, true, "b", w.now + 1000)).toBe(false);
    log("E spam past the hold:", await markSpam(w.sql, id, true, "b", w.now + CONTACT_FORM.sendingMs + 1));
    go(new Response("{}")); await p;
    log("E after:", (await contactById(w.sql, id))!.status);
    const id2 = await add(w.sql, w.now); await markSpam(w.sql, id2, true, "b", w.now);
    expect((await sendAnswer(w.sql, env, id2, "x", "a", w.now, resend().fetcher)).ok).toBe(false);
  });
});

describe("limits", () => {
  it("F: two at once at the limit (the insert alone)", async () => {
    const w = await world();
    for (let i = 0; i < CONTACT_FORM.perSenderDay - 1; i++) await add(w.sql, w.now);
    const both = await Promise.all([add(w.sql, w.now), add(w.sql, w.now)]);
    expect(both.filter(Boolean)).toHaveLength(1);
  });
  it("G: accounts with a username and password alone aren't in the signed-out day's count", async () => {
    const w = await world();
    for (let i = 0; i < CONTACT_FORM.signedOutDay; i++) await add(w.sql, w.now, { email: `p${i}@example.com` });
    expect(await add(w.sql, w.now, { email: "z@example.com" })).toBeNull();
    await w.sql.run("UPDATE users SET email = NULL, pass_at = 1 WHERE id = ?", w.ann.id);
    const token = await createSession(w.sql, w.ann.id, w.now);
    const res = await handleContact(new Request("https://h.test/api/contact", { method: "POST", headers: { "content-type": "application/json", "cf-connecting-ip": "10.1.1.1", cookie: `hc_session=${token}` }, body: JSON.stringify({ topic: "other", message: "x", email: "else@example.com" }) }), { DB: w.d1 });
    expect(res.status).toBe(200);
    // Five signed-out messages with an address stop an account with no email that types the same one.
    for (let i = 0; i < CONTACT_FORM.perSenderDay; i++) await add(w.sql, w.now - 2, { email: "mine@example.com", userId: null });
    log("G saved for a no-email account:", await add(w.sql, w.now, { userId: w.ann.id, email: "mine@example.com" }));
  });
});

describe("Needs you", () => {
  it("H: a parent's message behind 100 older ones", async () => {
    const w = await world();
    for (let i = 0; i < NEEDS.perKind; i++) await add(w.sql, w.now - DAY - i, { topic: "other", email: `p${i}@example.com` });
    const id = await add(w.sql, w.now, { topic: "family", message: "My child" });
    const { items, cut } = await needsYou(w.sql, w.now);
    log("H listed:", items.some((i) => i.title.startsWith(`Message ${id}:`)), "first:", items[0]!.title, "cut:", cut, "digest:", await needsDigest(w.sql, w.now));
  });
  it("I: the plans of each read", async () => {
    const w = await world();
    const seen: string[] = [];
    const spy: Sql = { ...w.sql, all: (async (q: string, ...p: unknown[]) => { seen.push(q); return w.sql.all(q, ...(p as never[])); }) as Sql["all"] };
    await needsYou(spy, w.now);
    for (const q of seen) {
      const n = (q.match(/\?(?!\d)/g) ?? []).length;
      const plan = await w.sql.all<{ detail: string }>(`EXPLAIN QUERY PLAN ${q}`, ...(Array(n).fill(1) as never[]));
      log("I", q.replace(/\s+/g, " ").slice(0, 90), "=>", plan.map((p) => p.detail).filter((d) => /SCAN|TEMP/.test(d)));
    }
  });
});

describe("the fresh check", () => {
  const fen = "r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3";
  const moves = (n: number) => Array.from({ length: n }, (_, i): FairMove => ({ ply: 14 + 2 * i, fen, move: "a2a3", best: "f1b5", loss: 12, bestExp: 0.55, near: 1, gap: 3, crowd: 40, crowdFound: 24, thinkMs: 6000, away: 0, legal: 27, top: ["f1b5", "f1c4", "d2d4"] }));
  const search: DeepSearch = async (_f, list) => list.map((m) => ({ move: m, expected: 0.5 }));
  const T = Date.UTC(2026, 11, 20, 12);
  it("J: a player with no case whose match was already read as far as the check goes", async () => {
    const w = await world();
    await recordFairPlay(w.sql, w.ann.id, { lobby: "REAL1", mode: "crowd", moves: moves(20) }, T);
    await w.sql.run("UPDATE fairplay_matches SET deep_queued = 1, deep_done = 0 WHERE user_id = ?", w.ann.id);
    await w.sql.run("DELETE FROM fairplay_cases WHERE user_id = ?", w.ann.id);
    const first = await deepCheckRun(w.sql, search, T, { all: true, perRun: 1000 });
    log("J row after the first read:", await w.sql.all("SELECT deep_done, deep_queued FROM fairplay_matches"), "case:", await w.sql.all("SELECT status FROM fairplay_cases"));
    await w.sql.run("DELETE FROM fairplay_cases WHERE user_id = ?", w.ann.id);
    const checks = await freshCheck(w.sql, w.ann.id, T);
    const second = await deepCheckRun(w.sql, search, T, { all: true, perRun: 1000 });
    log("J first searches", first.searches, "checks", checks, "second searches", second.searches, "draft says so:", answerDraft({ topic: "fairplay", checks }, "Ann").includes("fresh check"));
  });
  it("K: the order against a case already waiting, for a sender with no case, on watch and in review", async () => {
    for (const status of [null, "watch", "review"] as const) {
      const w = await world(); const bob = await w.player("bob");
      await recordFairPlay(w.sql, bob.id, { lobby: "BOBB1", mode: "crowd", moves: moves(6) }, T - 5 * DAY);
      await recordFairPlay(w.sql, w.ann.id, { lobby: "ANNN1", mode: "crowd", moves: moves(6) }, T);
      await w.sql.run("DELETE FROM fairplay_cases");
      await raiseCase(w.sql, bob.id, status === "review" ? "review" : "watch", "detection", "numbers", T - 5 * DAY);
      if (status) await raiseCase(w.sql, w.ann.id, status, "detection", "numbers", T);
      await w.sql.run("UPDATE fairplay_matches SET deep_queued = (user_id = ?), deep_done = 0", bob.id);
      await freshCheck(w.sql, w.ann.id, T);
      await deepCheckRun(w.sql, search, T, { all: true, perRun: 4 });
      const who = await w.sql.all<{ lobby: string }>("SELECT lobby FROM fairplay_matches WHERE moves LIKE '%\"deep\"%'");
      log("K sender", status ?? "no case", "read first:", who.map((r) => r.lobby));
    }
  });
});

describe("second round, each from a state the game makes itself", () => {
  const fen = "r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3";
  const T = Date.UTC(2026, 11, 20, 12);
  const moves = (n: number, move = "a2a3") => Array.from({ length: n }, (_, i): FairMove => ({ ply: 14 + 2 * i, fen, move, best: "f1b5", loss: 12, bestExp: 0.55, near: 1, gap: 3, crowd: 40, crowdFound: 24, thinkMs: 6000, away: 0, legal: 27, top: ["f1b5", "f1c4", "d2d4"] }));
  // (The engine finds the played move poor: nothing against the player, so no case opens.)
  const poor: DeepSearch = async (_f, list) => list.map((m) => ({ move: m, expected: m === "a2a3" ? 0.1 : 0.5 }));
  it("J2: two messages a week apart about the same long match, no case", async () => {
    const w = await world();
    await recordFairPlay(w.sql, w.ann.id, { lobby: "REAL1", mode: "crowd", moves: moves(20) }, T);
    const seen: unknown[] = [];
    for (const t of [T, T + 8 * DAY, T + 16 * DAY]) {
      const id = await add(w.sql, t, { topic: "fairplay", userId: w.ann.id, email: null });
      const checks = await freshCheck(w.sql, w.ann.id, t);
      await w.sql.run("UPDATE contact_messages SET checks = ? WHERE id = ?", checks, id);
      const run = await deepCheckRun(w.sql, poor, t, { all: true, perRun: 1000 });
      seen.push({ checks, searches: run.searches, draft: answerDraft((await contactById(w.sql, id))!, "Ann").includes("fresh check") });
    }
    log("J2", seen, "row:", await w.sql.all("SELECT deep_done, deep_queued FROM fairplay_matches"), "cases:", (await w.sql.all("SELECT status FROM fairplay_cases")).length);
  });
  it("K2: is a player on watch or in review ever left with a match not queued", async () => {
    for (const [status, by] of [["watch", "detection"], ["watch", "reports"], ["review", "detection"]] as const) {
      const w = await world();
      await recordFairPlay(w.sql, w.ann.id, { lobby: "ANNN1", mode: "crowd", moves: moves(6) }, T);
      await w.sql.run("DELETE FROM fairplay_cases"); await w.sql.run("UPDATE fairplay_matches SET deep_queued = 0, deep_done = 0");
      await raiseCase(w.sql, w.ann.id, status, by as "detection", "numbers", T);
      const atCase = await w.sql.all("SELECT lobby, deep_queued FROM fairplay_matches");
      await recordFairPlay(w.sql, w.ann.id, { lobby: "ANNN2", mode: "crowd", moves: moves(6) }, T + 1000);
      log("K2", status, by, "at the case:", atCase, "after a new match:", await w.sql.all("SELECT lobby, deep_queued FROM fairplay_matches"));
    }
  });
  it("G2: an address others typed five times, then an account with no email types it", async () => {
    const w = await world();
    await w.sql.run("UPDATE users SET email = NULL, pass_at = 1 WHERE id = ?", w.ann.id);
    for (let i = 0; i < CONTACT_FORM.perSenderDay; i++) expect(await add(w.sql, w.now, { email: "mine@example.com" })).toBeTruthy();
    log("G2 saved:", await add(w.sql, w.now, { userId: w.ann.id, email: "mine@example.com" }));
  });
  it("O: 100,000 messages: the list, the save and the clean-up", async () => {
    const w = await world();
    await w.sql.run("WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n WHERE i < 100000) INSERT INTO contact_messages (at, topic, message, email, status, done_at) SELECT ? - i * 1000000, 'other', 'x', 'p' || i || '@example.com', 'answered', ? FROM n", w.now, w.now);
    const t = performance.now(); await needsYou(w.sql, w.now); const a = performance.now(); await add(w.sql, w.now); const b = performance.now();
    log("O ms: list", Math.round(a - t), "save", Math.round(b - a));
  });
});

describe("the data", () => {
  it("L: an account with no email types another account's address", async () => {
    const w = await world(); const bob = await w.player("bob");
    await w.sql.run("UPDATE users SET email = NULL, pass_at = 1 WHERE id = ?", bob.id);
    await add(w.sql, w.now, { userId: bob.id, email: "ann@example.com", message: "Bob's private words" });
    const file = JSON.stringify((await accountDownload(w.sql, (await getUser(w.sql, w.ann.id)) as User, w.now)).contactMessages);
    await deleteAccount(w.sql, (await getUser(w.sql, w.ann.id)) as User, w.now);
    log("L in Ann's download:", file.includes("Bob's private words"), "left after Ann is deleted:", (await w.sql.all("SELECT id FROM contact_messages")).length);
  });
  it("M: deleted between message and answer: nothing is sent", async () => {
    const w = await world(); const r = resend();
    const id = await add(w.sql, w.now, { userId: w.ann.id, email: null });
    await deleteAccount(w.sql, (await getUser(w.sql, w.ann.id)) as User, w.now);
    expect((await sendAnswer(w.sql, env, id, "x", "a", w.now, r.fetcher)).ok).toBe(false);
    expect(r.sent).toHaveLength(0);
  });
  it("N: closed (not deleted yet), then answered", async () => {
    const w = await world(); const r = resend();
    const id = await add(w.sql, w.now, { userId: w.ann.id, email: null });
    await w.sql.run("UPDATE users SET closed_at = ? WHERE id = ?", w.now, w.ann.id);
    log("N closed account:", (await sendAnswer(w.sql, env, id, "x", "a", w.now, r.fetcher)).said);
  });
});
void FAIRPLAY;
