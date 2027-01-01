/** The independent review's last look (branch review/contact-form, never merged): the edges of the fixes in 5b730589. */
import { expect, it, vi } from "vitest";
import { CONTACT_FORM, FAIRPLAY } from "@chessroyale/core";
import type { FairMove } from "@chessroyale/anticheat";
import { createSession, ensureSchema, signInWithIdentity } from "../src/accounts.ts";
import { contactById, freshCheck, saveContact, sendAnswer } from "../src/contact.ts";
import { deepCheckRun, moreToRead, type DeepSearch } from "../src/fairplay-deep.ts";
import { handleNeedsAdmin } from "../src/needs-admin.ts";
import { memoryDb } from "./memory-db.ts";
vi.mock("@cloudflare/containers", () => ({ Container: class {}, getContainer: () => null }));
const DAY = 86_400_000;
const env = { RESEND_API_KEY: "re_test", EMAIL_FROM: "HunChess <login@hunchess.com>", ADMIN_EMAILS: "boss@example.com" };
const log = (...a: unknown[]) => process.stdout.write(`LAST ${a.map((x) => (typeof x === "string" ? x : JSON.stringify(x))).join(" ")}\n`);
async function world() {
  const { sql, d1 } = memoryDb(); await ensureSchema(sql, d1); const now = Date.now();
  const player = (n: string) => signInWithIdentity(sql, null, "email", `${n}@example.com`, {}, now - 30 * DAY);
  const [ann, boss] = [await player("ann"), await player("boss")];
  const cookie = `hc_session=${await createSession(sql, boss.id, now)}`;
  const id = (await saveContact(sql, { topic: "other", message: "Hi", lang: null, userId: null, email: "pat@example.com" }, now))!;
  const page = async (form?: Record<string, string>) => (await handleNeedsAdmin(new Request(`https://h.test/admin/needs/message/${id}`, { method: form ? "POST" : "GET", headers: { cookie }, ...(form ? { body: new URLSearchParams(form) } : {}) }), { ...env, DB: d1 }, (async () => new Response("{}")) as unknown as typeof fetch))!.text();
  return { sql, now, ann, id, page };
}
const keys = new Map<string, string>();
const mail = (sent: string[], lose = false) => (async (_u: string, i: RequestInit) => {
  const k = new Headers(i.headers).get("idempotency-key")!, b = String(i.body);
  if (!keys.has(k)) { keys.set(k, b); sent.push(JSON.parse(b).text); if (lose) throw new Error("lost"); return new Response("{}"); }
  if (lose) throw new Error("lost");
  return keys.get(k) === b ? new Response("{}") : Response.json({ name: "invalid_idempotent_request" }, { status: 409 });
}) as unknown as typeof fetch;

it("P1: a send that hangs past the hold and is then refused, with a second one lost meanwhile", async () => {
  keys.clear(); const w = await world(); const sent: string[] = [];
  let go!: (r: Response) => void;
  const first = sendAnswer(w.sql, env, w.id, "Same", "a", w.now, (() => new Promise<Response>((f) => (go = f))) as unknown as typeof fetch);
  await new Promise((f) => setTimeout(f, 20));
  const t = w.now + CONTACT_FORM.sendingMs + 1;
  await sendAnswer(w.sql, env, w.id, "Same", "a", t, mail(sent, true));
  go(new Response("{}", { status: 429 })); await first;
  log("P1 third:", (await sendAnswer(w.sql, env, w.id, "Same", "a", t + 1000, mail(sent))).said, "emails:", sent.length);
});
it("P2: an earlier try went out, other words are refused (409): what the page says afterward", async () => {
  keys.clear(); const w = await world(); const sent: string[] = [];
  await sendAnswer(w.sql, env, w.id, "One", "a", w.now, mail(sent, true));
  await sendAnswer(w.sql, env, w.id, "Two", "a", w.now, mail(sent));
  const html = await w.page();
  log("P2 emails out:", sent.length, "row:", await w.sql.all("SELECT tries, key_at FROM contact_messages"), "page warns:", /earlier try|last try/.test(html), "confirm:", html.match(/data-confirm="(Send this[^"]*|They may[^"]*)"/)?.[1]);
  await w.page({ action: "spam" });
  log("P2 spam page:", (await w.page()).match(/Closed as spam\.[^<]*/)?.[0]);
});
it("P3: past the day, Send again is refused by the mail service: what the page says afterward", async () => {
  keys.clear(); const w = await world(); const sent: string[] = [];
  await sendAnswer(w.sql, env, w.id, "One", "a", w.now - 2 * DAY, mail(sent, true));
  await sendAnswer(w.sql, env, w.id, "One", "a", w.now, (async () => new Response("{}", { status: 429 })) as unknown as typeof fetch, true);
  log("P3 emails out:", sent.length, "page warns:", /earlier try|last try/.test(await w.page()));
});
it("P4: moreToRead against what deepCheckRun really reads, 300 random matches with no case", async () => {
  const good = "r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3";
  const w = await world(); const T = Date.UTC(2026, 11, 20, 12);
  let s = 7; const rnd = (n: number) => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) >>> 12) % n;
  const poor: DeepSearch = async (_f, l) => l.map((m) => ({ move: m, expected: m === "a2a3" ? 0.1 : 0.5 }));
  let promised = 0, empty = 0, missed = 0, missedLegal = 0; const odd: unknown[] = [];
  for (let i = 0; i < 300; i++) {
    const moves = Array.from({ length: rnd(14) }, (_, k): FairMove => ({ ply: rnd(5) ? 14 + 2 * k : 2, fen: rnd(12) ? good : "not a position", move: rnd(8) ? "a2a3" : "a2a5", best: "f1b5", loss: 12, bestExp: rnd(6) ? 0.55 : 0.99, near: 1, gap: 3, crowd: 40, crowdFound: 24, thinkMs: 6000, away: 0, legal: rnd(7) ? 27 : 1, top: ["f1b5"], ...(rnd(2) ? { deep: { best: "f1b5", rank: 9, loss: 40, top: ["f1b5"] } } : {}) }));
    await w.sql.run("DELETE FROM fairplay_matches"); await w.sql.run("DELETE FROM fairplay_cases"); await w.sql.run("DELETE FROM fairplay_budget");
    await w.sql.run("INSERT INTO fairplay_matches (user_id, lobby, mode, played_at, counted, score, level, summary, moves, deep_queued, deep_done) VALUES (?, 'X', 'crowd', ?, 5, 0, 'none', '{}', ?, 1, 0)", w.ann.id, T, JSON.stringify(moves));
    const says = moreToRead({ moves: JSON.stringify(moves), deep_fails: 0 });
    const read = (await deepCheckRun(w.sql, poor, T, { all: true, perRun: 1000 })).searches > 0;
    if (says) promised++; if (says && !read) empty++; if (!says && read) { missed++; if (moves.some((m) => m.move === 'a2a3' && !m.deep && m.ply > 10 && m.legal > 1 && m.bestExp < 0.9 && m.fen === good) && moves.filter((m) => m.deep).length < 8) missedLegal++; }
    if (says && !read && odd.length < 2) odd.push(moves.map((m) => [m.ply, m.move, m.fen === good, m.legal, m.bestExp, !!m.deep]));
  }
  log("P4 promised", promised, "promised with nothing read", empty, "read though not promised", missed, "of those with a legal unread move", missedLegal, odd);
  expect(empty).toBe(0);
  void freshCheck; void FAIRPLAY; void contactById;
}, 50_000);
