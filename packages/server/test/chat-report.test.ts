import { afterEach, describe, expect, it, vi } from "vitest";
import { CHAT_MOD, DEFAULT_SETTINGS, FAIRPLAY, FRONT_DOOR, GLOBAL_CHAT, QUICK_CHAT, modeSettings, mulberry32 } from "@chessroyale/core";
import { sanLineToUci, type Opening } from "@chessroyale/chess";

// (alerts.ts reaches the engine server's container, which needs the Workers runtime; nothing here searches.)
vi.mock("@cloudflare/containers", () => ({ Container: class {}, getContainer: () => null }));

import { createGuest, createSession, ensureSchema, signInWithIdentity, type Sql, type User } from "../src/accounts.ts";
import { forgetSecrets, handleAccountApi } from "../src/api.ts";
import { handleAdmin, caseDetail } from "../src/admin.ts";
import { heldLines, matchLinesFrom, parseHeld, type ChatReportEnv } from "../src/chat-report.ts";
import { chatReportsWaiting } from "../src/alerts.ts";
import { pruneChatMod } from "../src/chat-mod.ts";
import { holdTyped } from "../src/typed-chat.ts";
import { decide, reportPlayer } from "../src/fairplay.ts";
import { forgetChatCache } from "../src/global-chat-api.ts";
import { GlobalChat, linesSince, type GlobalSender } from "../src/global-chat.ts";
import { LiveHub } from "../src/live-hub.ts";
import { LobbyCore, newLobbyRecord } from "../src/lobby.ts";
import { forgetTownCache } from "../src/town-chat-api.ts";
import { memoryDb } from "./memory-db.ts";

/**
 * A chat report (Eric, Dec 3: "add a report button there with chat as an option"; FAIRPLAY.reports.typedReason, chat-report.ts): the
 * report carries the reported player's typed lines from the server's own rooms (the global chat, the town's, the match's), never words
 * from the request; a moderator reads them on the review page and takes a global chat line down for everyone.
 */

const T = FAIRPLAY.reports.typedReason;

function hubWith() {
  const store = new Map<string, unknown>();
  const storage = {
    get: async (k: string) => store.get(k),
    put: async (k: string, v: unknown) => void store.set(k, structuredClone(v)),
    delete: async (k: string | string[]) => {
      for (const x of Array.isArray(k) ? k : [k]) store.delete(x);
    },
    list: async ({ prefix }: { prefix: string }) => new Map([...store].filter(([k]) => k.startsWith(prefix))),
    getAlarm: async () => null,
    setAlarm: async () => undefined,
  };
  let ready: Promise<unknown> = Promise.resolve();
  const ctx = { storage, blockConcurrencyWhile: (fn: () => Promise<unknown>) => (ready = fn()) };
  const hub = new LiveHub(ctx as unknown as DurableObjectState, {} as never);
  return { hub, ready: () => ready };
}

async function player(sql: Sql, name: string, now = Date.now()): Promise<User> {
  const g = await createGuest(sql, now, name);
  return signInWithIdentity(sql, g.user, "email", `${name.toLowerCase()}@example.com`, {}, now);
}

const line = sanLineToUci(["e4", "e5", "Nf3", "Nc6", "Bb5", "a6", "Ba4", "Nf6", "O-O", "Be7", "Re1", "b5"]);
const library: Opening[] = Array.from({ length: 30 }, (_, i) => ({
  id: `o${i}`,
  eco: "C95",
  name: `Opening ${i}`,
  family: `Family ${i}`,
  unusual: false,
  moves: line,
  namedPlies: 12,
  expected: Object.fromEntries(Array.from({ length: 13 }, (_, n) => [n, 0.5])),
}));

/** A 50 v 50's lobby on a fake clock, with typed chat: `join` seats someone with an account, who may type and reads typed lines. */
function lobby(start = Date.now()) {
  let now = start;
  const core = new LobbyCore(newLobbyRecord("TYPED", now), { now: () => now, send: () => undefined }, library, mulberry32(3), {
    ...DEFAULT_SETTINGS,
    ...modeSettings("crowd", { augments: false }),
    roundsPerStage: 1,
    firstStageRounds: 1,
    boardIntroSeconds: 0,
  });
  const join = (name: string, uid: string) => {
    const r = core.connect(undefined, name, "phone", false, null, {}, uid);
    if (!r.ok) throw new Error(r.message);
    core.chatTyping(r.playerId, { may: true, young: false });
    core.message(r.playerId, { t: "chatPrefs", typed: true } as never);
    return r.playerId;
  };
  const type = (id: string, text: string, to?: "team" | "all") => {
    core.message(id, { t: "chat", say: "", text, ...(to ? { to } : {}) } as never);
    now += GLOBAL_CHAT.gapMs;
  };
  const advance = (ms: number) => {
    now += ms;
    if (core.nextAlarm && core.nextAlarm <= now) core.alarm();
  };
  return { core, join, type, advance, get now() { return now; } };
}

describe("chat report: the server's lines", () => {
  afterEach(() => {
    forgetChatCache();
    forgetTownCache();
    forgetSecrets();
    vi.useRealTimers();
  });

  async function setup(rooms: ChatReportEnv = {}) {
    const { sql, d1 } = memoryDb();
    await ensureSchema(sql);
    const { hub, ready } = hubWith();
    await ready();
    const env = { DB: d1, LIVE: { idFromName: () => "global", get: () => hub }, GOOGLE_CLIENT_ID: "id", GOOGLE_CLIENT_SECRET: "secret", ADMIN_EMAILS: "mod@example.com", ...rooms };
    const call = async (path: string, token: string | null, body?: unknown, o: { under?: boolean } = {}) =>
      (await handleAccountApi(
        new Request(`https://hunchess.test${path}`, {
          method: body === undefined ? "GET" : "POST",
          headers: { "content-type": "application/json", cookie: [token ? `hc_session=${token}` : "", o.under ? "hc_age=under" : ""].filter(Boolean).join("; ") },
          body: body === undefined ? undefined : JSON.stringify(body),
        }),
        env as never,
      ))!;
    const signedIn = async (name: string) => {
      const u = await player(sql, name);
      return { user: u, token: await createSession(sql, u.id, Date.now()) };
    };
    const sender = (u: User): GlobalSender => ({ id: u.id, name: u.name, rating: null, icon: null, owned: [], typed: true });
    const stored = async (target: string) => sql.all<{ reason: string; match: string | null; lines: string | null }>("SELECT reason, match, lines FROM reports WHERE target = ? ORDER BY id", target);
    return { sql, d1, env, hub, call, signedIn, sender, stored };
  }

  it("a chat report keeps what they typed in the global chat and the town, from the server's copy: a made-up line in the request is ignored", async () => {
    vi.useFakeTimers({ now: Date.now(), toFake: ["Date"] });
    const { hub, call, signedIn, sender, stored } = await setup();
    const ann = await signedIn("Ann");
    const troll = await signedIn("Troll");
    const bo = await signedIn("Bo");
    expect((await hub.chatPost(sender(troll.user), { text: "you are terrible at this" })).post.ok).toBe(true);
    await hub.chatPost(sender(bo.user), { text: "be nice" });
    await hub.chatPost(sender(ann.user), { text: "leave me alone" });
    vi.setSystemTime(Date.now() + GLOBAL_CHAT.gapMs);
    expect((await hub.chatPost(sender(troll.user), { say: "l-hey" })).post.ok).toBe(true);
    await hub.townPost({ id: troll.user.id, name: "Troll" }, "go away loser");
    // The request carries made-up words in every shape it could: none of them is kept.
    const r = await call("/api/report", ann.token, { target: troll.user.id, reason: T, text: "made up", line: 1, lines: [{ text: "made up", at: 1, where: "global" }] });
    expect(r.status).toBe(200);
    expect(await r.json()).toMatchObject({ ok: true });
    const [row] = await stored(troll.user.id);
    expect(row).toMatchObject({ reason: T, match: null });
    const kept = parseHeld(row!.lines)!.lines;
    expect(kept.map((l) => [l.where, l.text])).toEqual([
      ["global", "you are terrible at this"],
      ["town", "go away loser"],
    ]);
    // The global line keeps its number (the review page's Remove); a preset line isn't typed, so it isn't kept.
    expect(kept[0]!.n).toBe(1);
    // It opens a watch case, as reports do; the same day again is "already", and adds the lines held now (the review's N3), but reads
    // the rooms at most once a rereadMs (the delta review's Must 1): sooner, it adds nothing.
    vi.setSystemTime(Date.now() + GLOBAL_CHAT.gapMs);
    await hub.chatPost(sender(troll.user), { text: "and stay away" });
    expect(await (await call("/api/report", ann.token, { target: troll.user.id, reason: T })).json()).toMatchObject({ ok: true, already: true });
    expect(parseHeld((await stored(troll.user.id))[0]!.lines)!.lines.length).toBe(2);
    vi.setSystemTime(Date.now() + FAIRPLAY.reports.rereadMs);
    expect(await (await call("/api/report", ann.token, { target: troll.user.id, reason: T })).json()).toMatchObject({ ok: true, already: true });
    const after = await stored(troll.user.id);
    expect(after.length).toBe(1);
    expect(parseHeld(after[0]!.lines)!.lines.map((l) => l.text)).toEqual(["you are terrible at this", "go away loser", "and stay away"]);
  });

  it("nothing held: the report still saves, with an empty list the review page reads as \"no typed lines held\"", async () => {
    const { sql, d1, env, call, signedIn, stored } = await setup();
    const ann = await signedIn("Ann");
    const quiet = await signedIn("Quiet");
    expect(await (await call("/api/report", ann.token, { target: quiet.user.id, reason: T })).json()).toMatchObject({ ok: true });
    expect(JSON.parse((await stored(quiet.user.id))[0]!.lines!)).toEqual({ lines: [], readAt: expect.any(Number) });
    const mod = await signedIn("Mod");
    await sql.run("UPDATE users SET email = ? WHERE id = ?", "mod@example.com", mod.user.id);
    const page = await (await handleAdmin(new Request(`https://x/admin/fairplay/case/${quiet.user.id}`, { headers: { cookie: `hc_session=${mod.token}` } }), { ...env, DB: d1 } as never))!.text();
    expect(page).toContain(T);
    expect(page).toContain("No typed lines held");
  });

  it("only someone who may type reports chat: a guest, or a device marked too young, is refused; a cheating report doesn't use up the chat one", async () => {
    const { sql, call, signedIn, stored } = await setup();
    const ann = await signedIn("Ann");
    const troll = await signedIn("Troll");
    const guest = await createGuest(sql, Date.now(), "Guesty");
    expect((await call("/api/report", guest.token, { target: troll.user.id, reason: T })).status).toBe(403);
    expect((await call("/api/report", ann.token, { target: troll.user.id, reason: T }, { under: true })).status).toBe(403);
    expect(await stored(troll.user.id)).toEqual([]);
    // In the same match: cheating first, then chat, both kept; each once.
    expect(await (await call("/api/report", ann.token, { target: troll.user.id, reason: "Cheating", match: "ABCDE" })).json()).toMatchObject({ ok: true });
    expect(await (await call("/api/report", ann.token, { target: troll.user.id, reason: T, match: "ABCDE" })).json()).toMatchObject({ ok: true });
    expect(await (await call("/api/report", ann.token, { target: troll.user.id, reason: T, match: "ABCDE" })).json()).toMatchObject({ already: true });
    expect(await (await call("/api/report", ann.token, { target: troll.user.id, reason: "Offensive name or icon", match: "ABCDE" })).json()).toMatchObject({ already: true });
    expect((await stored(troll.user.id)).map((r) => r.reason)).toEqual(["Cheating", T]);
  });

  it("a lobby's lines: the reported player's typed lines that reached the reporter (everyone's, the lobby's, their own team's), by account", () => {
    const L = lobby();
    const ann = L.join("Ann", "u-ann");
    const troll = L.join("Troll", "u-troll");
    L.join("Bo", "u-bo");
    L.type(troll, "hi all, you'll lose");
    L.type(ann, "we'll see");
    // Before the match there's one channel: the lobby's line reached everyone.
    expect(L.core.typedLinesFor("u-troll", "u-ann", 0).map((l) => l.text)).toEqual(["hi all, you'll lose"]);
    // Nobody seated as the reporter, the reporter themself, or a window that has passed: nothing.
    expect(L.core.typedLinesFor("u-troll", "u-stranger", 0)).toEqual([]);
    expect(L.core.typedLinesFor("u-troll", "u-troll", 0)).toEqual([]);
    expect(L.core.typedLinesFor("u-troll", "u-ann", L.now)).toEqual([]);
  });

  it("in the match: a team line reaches only its team's reporters; a line to everyone reaches all; a seat that left keeps its account", () => {
    const L = lobby();
    L.core.setAuto(L.now + 60_000);
    const ids = ["a", "b", "c", "d", "e", "f"].map((x) => L.join(`P${x}`, `u-${x}`));
    L.advance(60_000);
    L.advance(FRONT_DOOR.fillShowMs + 1);
    L.core.alarm();
    expect(L.core.record.phase).toMatch(/^(vote|opening)$/);
    // Each says something to their team: the line's team is their side.
    for (const id of ids) L.type(id, `team line from ${id}`, "team");
    const side = (id: string) => L.core.record.chat!.lines.find((l) => l.from === id && l.text === `team line from ${id}`)!.team;
    const troll = ids[0]!;
    const mate = ids.find((id) => id !== troll && side(id) === side(troll))!;
    const other = ids.find((id) => side(id) !== side(troll))!;
    expect(mate && other).toBeTruthy();
    L.type(troll, "everyone is bad", "all");
    const uid = (id: string) => L.core.record.accounts![id]!;
    expect(L.core.typedLinesFor(uid(troll), uid(mate), 0).map((l) => l.text)).toEqual([`team line from ${troll}`, "everyone is bad"]);
    expect(L.core.typedLinesFor(uid(troll), uid(other), 0).map((l) => l.text)).toEqual(["everyone is bad"]);
  });

  it("a report made in a match carries that match's lines through the room (a lobby's or a 1 v 1's code), with the code", async () => {
    const L = lobby();
    const rooms: ChatReportEnv = {
      LOBBIES: { idFromName: (c: string) => c as never, get: (id: unknown) => ({ reportLines: async (t: string, r: string, s: number) => (id === "TYPED" ? L.core.typedLinesFor(t, r, s) : []) }) },
      DUELS: { idFromName: (c: string) => c as never, get: () => ({ reportLines: async () => [] }) },
    };
    const { call, signedIn, stored } = await setup(rooms);
    const ann = await signedIn("Ann");
    const troll = await signedIn("Troll");
    L.join("Ann", ann.user.id);
    const t = L.join("Troll", troll.user.id);
    L.type(t, "uninstall the game");
    expect(await (await call("/api/report", ann.token, { target: troll.user.id, reason: T, match: "TYPED" })).json()).toMatchObject({ ok: true });
    const [row] = await stored(troll.user.id);
    expect(row!.match).toBe("TYPED");
    expect(parseHeld(row!.lines)).toEqual({ lines: [expect.objectContaining({ where: "match", text: "uninstall the game" })], readAt: expect.any(Number) });
    // A room that fails to answer: the match couldn't be read (the other room's lines still count).
    const fails = { idFromName: (c: string) => c as never, get: () => ({ reportLines: () => Promise.reject(new Error("gone")) }) };
    await expect(matchLinesFrom({ LOBBIES: fails })("TYPED", troll.user.id, ann.user.id, 0)).rejects.toThrow();
    expect(await matchLinesFrom({ LOBBIES: fails, DUELS: rooms.LOBBIES })("TYPED", troll.user.id, ann.user.id, 0)).toEqual([expect.objectContaining({ text: "uninstall the game" })]);
  });

  it("a room the server couldn't read is stored as such, and the review page says so (the review's S5)", async () => {
    const fails = { idFromName: (c: string) => c as never, get: () => ({ reportLines: () => Promise.reject(new Error("overloaded")) }) };
    const { sql, d1, env, hub, call, signedIn, sender, stored } = await setup({ LOBBIES: fails });
    const ann = await signedIn("Ann");
    const troll = await signedIn("Troll");
    await hub.chatPost(sender(troll.user), { text: "you are terrible at this" });
    expect(await (await call("/api/report", ann.token, { target: troll.user.id, reason: T, match: "ABCDE" })).json()).toMatchObject({ ok: true });
    expect(parseHeld((await stored(troll.user.id))[0]!.lines)).toEqual({ lines: [expect.objectContaining({ where: "global" })], unread: ["match"], readAt: expect.any(Number) });
    const quiet = await signedIn("Quiet");
    await call("/api/report", ann.token, { target: quiet.user.id, reason: T, match: "ABCDE" });
    const mod = await signedIn("Mod");
    await sql.run("UPDATE users SET email = ? WHERE id = ?", "mod@example.com", mod.user.id);
    const page = async (id: string) => (await (await handleAdmin(new Request(`https://x/admin/fairplay/case/${id}`, { headers: { cookie: `hc_session=${mod.token}` } }), { ...env, DB: d1 } as never))!.text());
    expect(await page(troll.user.id)).toContain("Also, the server couldn't read match ABCDE when the report was made, so lines from there may be missing.");
    const none = await page(quiet.user.id);
    expect(none).toContain("No typed lines held: the server couldn't read match ABCDE when the report was made");
    expect(none).not.toContain("the server had none");
    // With no live hub at all: the global chat and the town are named.
    expect(await heldLines({ hub: null }, "t", "r", null, Date.now())).toEqual({ lines: [], unread: ["global", "town"] });
  });

  it("the newest 10 lines of the last 30 minutes, oldest first: the match's own first, the other rooms' newest filling the rest (S4)", async () => {
    const now = 10_000_000;
    const at = (minAgo: number) => now - minAgo * 60_000;
    // Harassment in the match, then a dozen harmless lines in the global chat: the match's lines stay.
    const match = [{ at: at(29), text: "m1" }, { at: at(28), text: "m2" }, { at: at(31), text: "too old" }];
    const global = Array.from({ length: 12 }, (_, i) => ({ n: i + 1, at: at(20 - i), text: `g${i + 1}` }));
    const src = { hub: { reportLines: async () => ({ global, town: [{ at: at(31), text: "too old" }] }) }, match: async () => match };
    const held = await heldLines(src, "t", "r", "ABCDE", now);
    expect(held.lines.length).toBe(FAIRPLAY.reports.typedLines);
    expect(held.lines.map((l) => l.text)).toEqual(["m1", "m2", "g5", "g6", "g7", "g8", "g9", "g10", "g11", "g12"]);
    expect(held).not.toHaveProperty("unread");
    // Outside a match: the newest 10 of every room.
    expect((await heldLines(src, "t", "r", null, now)).lines.map((l) => l.text)).toEqual(["g3", "g4", "g5", "g6", "g7", "g8", "g9", "g10", "g11", "g12"]);
  });

  it("a busy room doesn't push a player's typed lines out: each account's newest 10 of 30 minutes are held apart from the log (S1)", () => {
    const L = lobby();
    const ann = L.join("Ann", "u-ann");
    const troll = L.join("Troll", "u-troll");
    const others = ["a", "b", "c", "d"].map((x) => L.join(`P${x}`, `u-${x}`));
    L.type(troll, "the harassing line");
    for (let i = 0; i < QUICK_CHAT.logSize * 2; i++) L.type(others[i % others.length]!, `chatter ${i}`);
    expect(L.core.record.chat!.lines.some((l) => l.text === "the harassing line")).toBe(false);
    expect(L.core.typedLinesFor("u-troll", "u-ann", 0).map((l) => l.text)).toEqual(["the harassing line"]);
    // The chatterers keep their newest 10 each; nothing older than the window; at most roomHold in a room.
    expect(L.core.typedLinesFor("u-a", "u-ann", 0).map((l) => l.text)).toEqual(Array.from({ length: 10 }, (_, k) => `chatter ${(20 + k) * 4}`));
    L.advance(FAIRPLAY.reports.typedWindowMs);
    L.type(others[0]!, "later");
    expect(L.core.record.chat!.held!.map((l) => l.text)).toEqual(["later"]);
    let held = holdTyped(undefined, { by: "x", at: 0, text: "x" }, 0);
    for (let i = 0; i < FAIRPLAY.reports.roomHold + 5; i++) held = holdTyped(held, { by: `u${i}`, at: i, text: `${i}` }, i);
    expect(held.length).toBe(FAIRPLAY.reports.roomHold);
    expect(held[0]!.text).toBe("5");
    void ann;
  });

  it("a match's lines go by the reporter's channel, not their chat settings: typed lines off or a mute doesn't hide them (N1)", () => {
    const L = lobby();
    const ann = L.join("Ann", "u-ann");
    const troll = L.join("Troll", "u-troll");
    L.core.message(ann, { t: "chatPrefs", typed: false } as never);
    L.type(troll, "a line Ann never saw");
    L.core.message(ann, { t: "chatPrefs", typed: true, muted: [troll] } as never);
    L.type(troll, "a line after her mute");
    expect(L.core.typedLinesFor("u-troll", "u-ann", 0).map((l) => l.text)).toEqual(["a line Ann never saw", "a line after her mute"]);
  });

  it("the review page: a global line's Remove takes it out of the chat for everyone (its number in `gone`); the reviewer can't clear the case", async () => {
    const { sql, d1, env, hub, call, signedIn, sender } = await setup();
    const ann = await signedIn("Ann");
    const troll = await signedIn("Troll");
    const mod = await signedIn("Mod");
    await sql.run("UPDATE users SET email = ? WHERE id = ?", "mod@example.com", mod.user.id);
    const sent = (await hub.chatPost(sender(troll.user), { text: "you are terrible at this" })).post;
    expect(sent.ok).toBe(true);
    await call("/api/report", ann.token, { target: troll.user.id, reason: T });
    const admin = (path: string, init: RequestInit = {}) =>
      handleAdmin(new Request(`https://x${path}`, { ...init, headers: { cookie: `hc_session=${mod.token}`, origin: "https://x", ...(init.headers ?? {}) } }), { ...env, DB: d1 } as never);
    const page = await (await admin(`/admin/fairplay/case/${troll.user.id}`))!.text();
    expect(page).toContain("“you are terrible at this”");
    expect(page).toContain("in the global chat");
    expect(page).toContain('value="line:remove"');
    // The automated reviewer gets the report without the words, and can't clear a case with one.
    expect((await caseDetail(sql, troll.user.id, { email: false, lines: false }))!.reports[0]).not.toHaveProperty("lines");
    expect(await decide(sql, troll.user.id, "clear", "reviewer", "looks fine to me", Date.now())).toMatchObject({ ok: false, status: 409 });
    // Remove on Troll's page takes only Troll's lines (S2): Ann's line, by its number, stays.
    const post = (n: number) =>
      admin(`/admin/fairplay/case/${troll.user.id}`, { method: "POST", body: new URLSearchParams({ action: "line:remove", n: String(n) }), headers: { "content-type": "application/x-www-form-urlencoded" } });
    const annLine = (await hub.chatPost(sender(ann.user), { text: "an innocent line" })).post as { line: { n: number } };
    expect(decodeURIComponent((await post(annLine.line.n))!.headers.get("location")!)).toContain("That line isn't this player's, so it stays.");
    expect((await hub.chatRead()).lines.some((l) => l.n === annLine.line.n)).toBe(true);
    expect(await chatReportsWaiting(sql, Date.now())).toBe(1);
    // Remove: it leaves the chat; a reader that already has it is told it's gone. It's logged as a chat decision, which answers the report.
    const n = (sent as { line: { n: number } }).line.n;
    const form = new URLSearchParams({ action: "line:remove", n: String(n) });
    const res = await post(n);
    expect(res!.status).toBe(303);
    expect(decodeURIComponent(res!.headers.get("location")!)).toContain("Line removed from the global chat.");
    expect(await sql.all("SELECT action, by, reason FROM chat_mod_log WHERE user_id = ?", troll.user.id)).toEqual([{ action: "remove", by: "admin:mod@example.com", reason: `line ${n} of the global chat` }]);
    expect(await chatReportsWaiting(sql, Date.now())).toBe(0);
    expect(await (await admin(`/admin/fairplay/case/${troll.user.id}`))!.text()).toContain("a global chat line removed");
    const snap = await hub.chatRead();
    expect(snap.lines.some((l) => l.n === n)).toBe(false);
    expect(linesSince(snap, n - 1)).toMatchObject({ lines: [expect.objectContaining({ n: annLine.line.n })], gone: [n] });
    const again = await admin(`/admin/fairplay/case/${troll.user.id}`, { method: "POST", body: form, headers: { "content-type": "application/x-www-form-urlencoded" } });
    expect(decodeURIComponent(again!.headers.get("location")!)).toContain("already gone");
    expect(await sql.all("SELECT action FROM chat_mod_log WHERE user_id = ?", troll.user.id)).toEqual([{ action: "remove" }]);
  });

  it("a report's words are deleted CHAT_MOD.keepDecisionsDays after it; the report stays, and the review page says so (S3)", async () => {
    const { sql, d1, env, hub, call, signedIn, sender, stored } = await setup();
    const ann = await signedIn("Ann");
    const troll = await signedIn("Troll");
    await hub.chatPost(sender(troll.user), { text: "you are terrible at this" });
    await call("/api/report", ann.token, { target: troll.user.id, reason: T });
    await sql.run("INSERT INTO reports (reporter, target, reason, at, line, line_at) VALUES (?, ?, ?, ?, 'a town line', ?)", ann.user.id, troll.user.id, FAIRPLAY.reports.chatReason, Date.now(), Date.now());
    const day = 86_400_000;
    await pruneChatMod(sql, Date.now() + CHAT_MOD.keepDecisionsDays * day - 60_000);
    expect((await stored(troll.user.id)).every((r) => r.lines !== null || r.reason !== T)).toBe(true);
    await pruneChatMod(sql, Date.now() + CHAT_MOD.keepDecisionsDays * day + 60_000);
    expect(await sql.all("SELECT reason, line, lines FROM reports WHERE target = ? ORDER BY id", troll.user.id)).toEqual([
      { reason: T, line: null, lines: null },
      { reason: FAIRPLAY.reports.chatReason, line: null, lines: null },
    ]);
    const mod = await signedIn("Mod");
    await sql.run("UPDATE users SET email = ? WHERE id = ?", "mod@example.com", mod.user.id);
    const page = await (await handleAdmin(new Request(`https://x/admin/fairplay/case/${troll.user.id}`, { headers: { cookie: `hc_session=${mod.token}` } }), { ...env, DB: d1 } as never))!.text();
    expect(page.split(`Its words were deleted ${CHAT_MOD.keepDecisionsDays} days after the report.`).length).toBe(3);
    expect(page).not.toContain("you are terrible at this");
  });

  it("the global chat's gone list survives a restart and is the newest GLOBAL_CHAT.keep; a reset's lines join it", () => {
    const c = new GlobalChat({ ...GLOBAL_CHAT, bots: false });
    const t0 = 1_800_000_000_000;
    const a = { id: "a", name: "A", rating: null, icon: null, owned: [], typed: true };
    const b = { ...a, id: "b", name: "B" };
    c.postText(a, "one", t0);
    c.postText(b, "two", t0 + 1);
    c.postText(a, "three", t0 + GLOBAL_CHAT.gapMs);
    // Only the case's player's line: someone else's stays (S2).
    expect(c.remove(2, "a")).toBe("other");
    expect(c.remove(2, "b")).toBe("removed");
    expect(c.remove(2, "b")).toBe("gone");
    expect(c.dropLines("a")).toBe(true);
    const again = new GlobalChat({ ...GLOBAL_CHAT, bots: false });
    again.restore(c.saved());
    expect(again.snapshot(t0 + GLOBAL_CHAT.gapMs).gone).toEqual([2, 1, 3]);
    expect(again.typedSince("a", 0, t0 + GLOBAL_CHAT.gapMs)).toEqual([]);
    // The hold for reports keeps a reset player's lines (in memory only: a restart starts it empty); a deleted account's go.
    expect(c.typedSince("a", 0, t0 + GLOBAL_CHAT.gapMs).map((l) => l.text)).toEqual(["one", "three"]);
    c.forgetAccount("a");
    expect(c.typedSince("a", 0, t0 + GLOBAL_CHAT.gapMs)).toEqual([]);
  });

  it("the global chat holds typed lines for reports apart from the 50 it keeps: a busy chat doesn't push them out (S1)", () => {
    const c = new GlobalChat({ ...GLOBAL_CHAT, bots: false });
    const t0 = 1_800_000_000_000;
    const s = (id: string) => ({ id, name: id, rating: null, icon: null, owned: [], typed: true });
    expect(c.postText(s("troll"), "the harassing line", t0).ok).toBe(true);
    for (let i = 0; i < GLOBAL_CHAT.keep * 2; i++) c.postText(s(`p${i}`), `chatter ${i}`, t0 + 1_000 * (i + 1));
    const now = t0 + 1_000 * (GLOBAL_CHAT.keep * 2 + 1);
    expect(c.snapshot(now).lines.some((l) => l.from === "troll")).toBe(false);
    expect(c.typedSince("troll", 0, now)).toEqual([{ n: 1, at: t0, text: "the harassing line" }]);
  });

  it("a flood of new accounts in the global chat, at its own cap, doesn't push out a line typed earlier in the window (delta review, Should 2)", () => {
    const c = new GlobalChat({ ...GLOBAL_CHAT, bots: false });
    const t0 = 1_800_000_000_000;
    const s = (id: string) => ({ id, name: id, rating: null, icon: null, owned: [], typed: true });
    expect(c.postText(s("troll"), "the harassing line", t0).ok).toBe(true);
    // 30 accounts, each every 6 s (past the 5 s gap), 5 lines a second (the chat's own cap) for 25 minutes: 7,500 lines.
    const each = GLOBAL_CHAT.capWindowMs / GLOBAL_CHAT.capCount;
    let t = t0 + 60_000;
    let sent = 0;
    for (let k = 0; k < (25 * 60_000) / each; k++, t += each) if (c.postText(s(`alt${k % 30}`), `spam ${k}`, t).ok) sent++;
    // (A few of the made-up lines are ones the chat's filter refuses.)
    expect(sent).toBeGreaterThan(7_400);
    const now = t + GLOBAL_CHAT.queueMs;
    expect(now - t0).toBeLessThan(FAIRPLAY.reports.typedWindowMs);
    expect(c.typedSince("troll", t0 - 1, now).map((l) => l.text)).toEqual(["the harassing line"]);
  });
});

describe("chat report: the delta review of #1220", () => {
  const DAY = 86_400_000;
  const signed = async (sql: Sql, name: string, now: number) => {
    const g = await createGuest(sql, now, name);
    return signInWithIdentity(sql, g.user, "email", `${name.toLowerCase()}@example.com`, {}, now);
  };

  it("a chat report a moderator answered stays answered after the 180-day prune; older reports aren't counted (Should 1)", async () => {
    const { sql } = memoryDb();
    await ensureSchema(sql);
    const t0 = Date.now();
    const ann = await signed(sql, "Ann", t0);
    const troll = await signed(sql, "Troll", t0);
    await reportPlayer(sql, ann, troll.id, T, null, t0, null, async () => ({ lines: [{ text: "go away", at: t0 - 1000, where: "global", n: 1 }] }));
    expect(await chatReportsWaiting(sql, t0)).toBe(1);
    // The moderator's Remove, as admin.ts logs it.
    await sql.run("INSERT INTO chat_mod_log (user_id, at, action, by, reason) VALUES (?, ?, 'remove', ?, ?)", troll.id, t0 + 60_000, "admin:mod@example.com", "line 1 of the global chat");
    expect(await chatReportsWaiting(sql, t0 + 60_000)).toBe(0);
    // 181 days on, the scheduled prune deletes the decision's row and the report's words: the report doesn't come back as waiting.
    const later = t0 + (CHAT_MOD.keepDecisionsDays + 1) * DAY;
    await pruneChatMod(sql, later);
    expect(await sql.first("SELECT COUNT(*) AS n FROM chat_mod_log")).toEqual({ n: 0 });
    expect(await chatReportsWaiting(sql, later)).toBe(0);
  });

  it("the prune clears only reports that just came due: one older than its reach was cleared by an earlier run (Nit 4)", async () => {
    const { sql } = memoryDb();
    await ensureSchema(sql);
    const now = Date.now();
    const before = now - CHAT_MOD.keepDecisionsDays * DAY;
    for (const at of [before - 1, before - (CHAT_MOD.pruneReachDays + 1) * DAY, before + 1])
      await sql.run("INSERT INTO reports (reporter, target, reason, at, lines) VALUES ('a', 'b', ?, ?, '{\"lines\":[]}')", T, at);
    await pruneChatMod(sql, now);
    expect((await sql.all<{ lines: string | null }>("SELECT lines FROM reports ORDER BY id")).map((r) => r.lines !== null)).toEqual([false, true, true]);
  });

  it("the same chat report again and again reads the rooms at most once a rereadMs, a burst of them too (Must 1)", async () => {
    const { sql } = memoryDb();
    await ensureSchema(sql);
    const t0 = Date.now();
    const ann = await signed(sql, "Ann", t0);
    const troll = await signed(sql, "Troll", t0);
    let reads = 0;
    const held = async () => {
      reads++;
      return { lines: [{ text: `line ${reads}`, at: t0 + reads, where: "match" as const }] };
    };
    // 200 one after another, then 50 at once: the first report's read only.
    for (let i = 0; i < 200; i++) expect(await reportPlayer(sql, ann, troll.id, T, "ABCDE", t0 + i, null, held)).toMatchObject({ ok: true });
    await Promise.all(Array.from({ length: 50 }, (_, i) => reportPlayer(sql, ann, troll.id, T, "ABCDE", t0 + 300 + i, null, held)));
    expect(reads).toBe(1);
    // A minute on, a burst of repeats reads once and keeps the newer lines.
    const later = t0 + FAIRPLAY.reports.rereadMs;
    expect(await Promise.all(Array.from({ length: 20 }, (_, i) => reportPlayer(sql, ann, troll.id, T, "ABCDE", later + i, null, held)))).toContainEqual({ ok: true, already: true });
    expect(reads).toBe(2);
    const row = await sql.first<{ lines: string }>("SELECT lines FROM reports WHERE target = ?", troll.id);
    expect(parseHeld(row!.lines)).toMatchObject({ lines: [{ text: "line 1" }, { text: "line 2" }], readAt: expect.any(Number) });
    expect(await sql.first("SELECT COUNT(*) AS n FROM reports")).toEqual({ n: 1 });
  });
});
