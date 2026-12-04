import { describe, expect, it, vi } from "vitest";
import { CHAT_MOD, GLOBAL_CHAT } from "@chessroyale/core";
import { createGuest, createSession, ensureSchema, getUser, profile, signInWithIdentity, updateProfile, type Profile, type Sql, type User } from "../src/accounts.ts";
import { NAME_HELD, chatBlock, chatModDetail, chatNoticeSeen, chatStanding, decideChat, pruneChatMod } from "../src/chat-mod.ts";
import { handleAdmin } from "../src/admin.ts";
import { chatPostResponse, type ChatHub } from "../src/global-chat-api.ts";
import { GlobalChat } from "../src/global-chat.ts";
import { forgetSecrets, handleAccountApi } from "../src/api.ts";
import { NAME_HIDDEN, NAME_RESERVED, rot13 } from "../src/text-filter.ts";
import { memoryDb } from "./memory-db.ts";

/**
 * Chat moderation on the server (chat-mod.ts; docs/decisions/2026-10-16-chat-moderation.md): a moderator's decisions
 * (warning, chat ban, lift, reset) from fair play's review page, what the player sees of them, how long they're kept,
 * a ban in the global chat, and the name filter on a profile.
 */
const DAY = 86_400_000;
const T0 = 1_800_000_000_000;

async function player(sql: Sql, name: string, now = T0): Promise<User> {
  const g = await createGuest(sql, now, name);
  return signInWithIdentity(sql, g.user, "email", `${name.toLowerCase()}@example.com`, {}, now);
}

async function world() {
  const { sql, d1 } = memoryDb();
  await ensureSchema(sql);
  return { sql, d1, ann: await player(sql, "Ann"), troll: await player(sql, "Troll") };
}

describe("a moderator's decisions", () => {
  it("a chat ban for some days, or with no end; a lift; every decision needs a written reason", async () => {
    const { sql, troll } = await world();
    expect(await decideChat(sql, troll.id, { action: "ban", days: 7 }, "admin:e", T0)).toMatchObject({ ok: false, status: 400 });
    expect(await decideChat(sql, troll.id, { action: "ban", days: 3, reason: "slurs in his name" }, "admin:e", T0)).toMatchObject({ ok: false, status: 400 });
    expect(await decideChat(sql, troll.id, { action: "smite", reason: "slurs in his name" }, "admin:e", T0)).toMatchObject({ ok: false, status: 400 });
    expect(await decideChat(sql, "nobody", { action: "warn", reason: "slurs in his name" }, "admin:e", T0)).toMatchObject({ ok: false, status: 404 });
    expect(await decideChat(sql, troll.id, { action: "ban", days: "7", reason: "spamming taunts", note: "Easy on the 💀." }, "admin:e", T0)).toEqual({ ok: true, block: { until: T0 + 7 * DAY } });
    expect(await chatBlock(sql, troll.id, T0 + 7 * DAY - 1)).toEqual({ until: T0 + 7 * DAY });
    expect(await chatBlock(sql, troll.id, T0 + 7 * DAY)).toBeNull();
    // A new ban replaces the one in force; then lifted.
    expect(await decideChat(sql, troll.id, { action: "ban", days: "forever", reason: "again and again" }, "admin:e", T0 + DAY)).toEqual({ ok: true, block: { until: null } });
    expect(await chatBlock(sql, troll.id, T0 + 1000 * DAY)).toEqual({ until: null });
    expect(await decideChat(sql, troll.id, { action: "lift", reason: "appealed by email" }, "admin:e", T0 + 2 * DAY)).toEqual({ ok: true, block: null });
    expect(await chatBlock(sql, troll.id, T0 + 2 * DAY)).toBeNull();
    expect((await chatModDetail(sql, troll.id, T0 + 2 * DAY)).log.map((l) => [l.action, l.ended_at])).toEqual([
      ["lift", null],
      ["ban", T0 + 2 * DAY],
      ["ban", T0 + DAY],
    ]);
  });

  it("a reset puts the name and icon back to the defaults", async () => {
    const { sql, troll } = await world();
    await sql.run("UPDATE users SET icon = '🔥' WHERE id = ?", troll.id);
    expect(await decideChat(sql, troll.id, { action: "reset", reason: "rude name" }, "admin:e", T0)).toEqual({ ok: true, block: null });
    expect(await getUser(sql, troll.id)).toMatchObject({ name: "Player", icon: "♟" });
  });

  it("the player sees a warning or a ban once (with the note), and the ban with their profile", async () => {
    const { sql, troll } = await world();
    expect(await chatStanding(sql, troll.id, T0)).toBeNull();
    await decideChat(sql, troll.id, { action: "warn", reason: "spamming", note: "Keep it friendly." }, "admin:e", T0);
    expect(await chatStanding(sql, troll.id, T0)).toEqual({ notice: { id: expect.any(Number), kind: "warn", at: T0, until: null, note: "Keep it friendly." } });
    await chatNoticeSeen(sql, troll.id);
    expect(await chatStanding(sql, troll.id, T0)).toBeNull();
    await decideChat(sql, troll.id, { action: "ban", days: 1, reason: "spamming again" }, "admin:e", T0 + 2);
    const p = await profile(sql, (await getUser(sql, troll.id))!);
    expect(p.chatMod).toEqual({ block: { until: T0 + 2 + DAY }, notice: { id: expect.any(Number), kind: "ban", at: T0 + 2, until: T0 + 2 + DAY, note: null } });
    // A ban that ended before they saw it isn't news any more.
    expect(await chatStanding(sql, troll.id, T0 + 3 + DAY)).toBeNull();
  });

  it("a decision is deleted CHAT_MOD.keepDecisionsDays after it ended; a ban with no end stays", async () => {
    const { sql, ann, troll } = await world();
    await decideChat(sql, troll.id, { action: "warn", reason: "spamming" }, "admin:e", T0);
    await decideChat(sql, ann.id, { action: "ban", days: "forever", reason: "slurs in chat names" }, "admin:e", T0);
    await decideChat(sql, troll.id, { action: "ban", days: 1, reason: "spamming again" }, "admin:e", T0);
    const left = async () => (await sql.all<{ action: string; user_id: string }>("SELECT action, user_id FROM chat_mod_log ORDER BY id")).map((r) => r.action);
    await pruneChatMod(sql, T0 + CHAT_MOD.keepDecisionsDays * DAY - 1);
    expect(await left()).toEqual(["warn", "ban", "ban"]);
    await pruneChatMod(sql, T0 + CHAT_MOD.keepDecisionsDays * DAY + 1);
    expect(await left()).toEqual(["ban", "ban"]);
    await pruneChatMod(sql, T0 + DAY + CHAT_MOD.keepDecisionsDays * DAY + 1);
    expect(await left()).toEqual(["ban"]);
  });
});

describe("the global chat and the profile", () => {
  it("a banned player can't post (they still read), and a name the filter refuses goes out as Player", async () => {
    const { sql, troll } = await world();
    const chat = new GlobalChat({ ...GLOBAL_CHAT, bots: false });
    const hub: ChatHub = {
      chatRead: async () => chat.snapshot(Date.now()),
      chatPost: async (sender, said) => ({ post: typeof said === "string" ? chat.post(sender, said, Date.now()) : "text" in said ? chat.postText(sender, said.text, Date.now()) : chat.post(sender, said.say, Date.now()), chat: chat.snapshot(Date.now()) }),
      chatIcon: async () => null,
    };
    const post = (u: User) => chatPostResponse(new Request("https://x/api/chat", { method: "POST", body: JSON.stringify({ say: "gg" }) }), sql, hub, { user: u, tooYoung: false }, Date.now());
    await decideChat(sql, troll.id, { action: "ban", days: 1, reason: "spamming" }, "admin:e", Date.now());
    const res = await post(troll);
    expect(res.status).toBe(403);
    expect(await res.json()).toMatchObject({ message: "Your chat is off: a moderator's decision.", block: { until: expect.any(Number) } });
    expect(chat.snapshot(Date.now()).lines).toEqual([]);
    const old = await player(sql, "Oldname");
    await sql.run("UPDATE users SET name = ?, chat_on = 1 WHERE id = ?", `x${rot13("avttre")}`, old.id);
    expect((await post(old)).status).toBe(200);
    expect(chat.snapshot(Date.now()).lines.map((l) => l.name)).toEqual(["Player"]);
  });

  it("PATCH /api/me refuses a name the filter refuses (a long one too, quickly); POST /api/chat/notice marks the notice read", async () => {
    forgetSecrets();
    const { sql, d1, ann } = await world();
    const cookie = `hc_session=${await createSession(sql, ann.id, Date.now())}`;
    const api = (method: string, path: string, body?: unknown) =>
      handleAccountApi(new Request(`https://x${path}`, { method, headers: { cookie }, ...(body ? { body: JSON.stringify(body) } : {}) }), { DB: d1 });
    const bad = await api("PATCH", "/api/me", { name: `The ${rot13("avttre").replace("i", "1")}` });
    expect(bad!.status).toBe(400);
    expect(await bad!.json()).toEqual({ message: "That name isn't allowed. Pick another one." });
    const t = performance.now();
    expect((await api("PATCH", "/api/me", { name: "w".repeat(160_000) }))!.status).toBe(200);
    expect(performance.now() - t).toBeLessThan(500);
    expect((await getUser(sql, ann.id))!.name).toBe("w".repeat(16));
    expect((await api("PATCH", "/api/me", { name: "Annie" }))!.status).toBe(200);
    expect((await getUser(sql, ann.id))!.name).toBe("Annie");
    await decideChat(sql, ann.id, { action: "warn", reason: "spamming" }, "admin:e", Date.now());
    expect(((await (await api("GET", "/api/me"))!.json()) as { chatMod?: unknown }).chatMod).toMatchObject({ notice: { kind: "warn" } });
    expect((await api("POST", "/api/chat/notice"))!.status).toBe(200);
    expect(((await (await api("GET", "/api/me"))!.json()) as { chatMod?: unknown }).chatMod).toBeUndefined();
  });
});

describe("a moderator's reset holds (Dec 3)", () => {
  it("a chat-banned player can't put a message in their name: a reset holds the name and icon, underneath the route too (the review's probe)", async () => {
    const { sql, troll } = await world();
    await decideChat(sql, troll.id, { action: "ban", days: "forever", reason: "harassing Ann in chat" }, "admin:e", T0);
    await decideChat(sql, troll.id, { action: "reset", reason: "name was a taunt at Ann" }, "admin:e", T0);
    await updateProfile(sql, troll.id, { name: "ann is a loser", icon: "\u265E" });
    expect(await getUser(sql, troll.id)).toMatchObject({ name: "Player", icon: "\u265F", name_held: T0 });
    // Released, the name and icon are theirs again.
    await decideChat(sql, troll.id, { action: "release", reason: "a new name agreed by email" }, "admin:e", T0 + 1);
    await updateProfile(sql, troll.id, { name: "Reformed", icon: "\u265E" });
    expect(await getUser(sql, troll.id)).toMatchObject({ name: "Reformed", icon: "\u265E", name_held: null });
    expect((await chatModDetail(sql, troll.id, T0 + 2)).log.map((l) => l.action)).toEqual(["release", "reset", "ban"]);
  });

  it("a held guest signing in to the player's account holds the account: its name and icon reset, the guest's time kept (the review of #1211, S2)", async () => {
    const { sql } = memoryDb();
    await ensureSchema(sql);
    const own = await player(sql, "Bee");
    await updateProfile(sql, own.id, { icon: "\u265E" });
    const guest = (await createGuest(sql, T0 + 1, "RudeGuest")).user;
    await decideChat(sql, guest.id, { action: "reset", reason: "rude guest name" }, "admin:e", T0 + 2);
    const signedIn = await signInWithIdentity(sql, (await getUser(sql, guest.id))!, "email", "bee@example.com", {}, T0 + 3);
    expect(signedIn).toMatchObject({ id: own.id, name: "Player", icon: "\u265F", name_held: T0 + 2 });
    await updateProfile(sql, own.id, { name: "RudeAgain", icon: "\u265E" });
    expect(await getUser(sql, own.id)).toMatchObject({ name: "Player", icon: "\u265F", name_held: T0 + 2 });
    expect((await chatModDetail(sql, own.id, T0 + 4)).log.map((l) => l.action)).toEqual(["merged", "reset"]);
    // An account held before keeps its own time; a guest never reset leaves the account's name alone.
    const held = await player(sql, "Cy");
    await decideChat(sql, held.id, { action: "reset", reason: "rude name" }, "admin:e", T0 + 5);
    const second = (await createGuest(sql, T0 + 6, "Rude2")).user;
    await decideChat(sql, second.id, { action: "reset", reason: "rude guest name" }, "admin:e", T0 + 7);
    await signInWithIdentity(sql, (await getUser(sql, second.id))!, "email", "cy@example.com", {}, T0 + 8);
    expect((await getUser(sql, held.id))!.name_held).toBe(T0 + 5);
    const dee = await player(sql, "Dee");
    await signInWithIdentity(sql, (await createGuest(sql, T0 + 9, "Guesty")).user, "email", "dee@example.com", {}, T0 + 9);
    expect(await getUser(sql, dee.id)).toMatchObject({ name: "Dee", name_held: null });
  });

  it("PATCH /api/me: a held name or icon is a 403 saying why, other settings still save; the profile says it's held so the sheet shows greyed", async () => {
    forgetSecrets();
    const { sql, d1, ann } = await world();
    const cookie = `hc_session=${await createSession(sql, ann.id, Date.now())}`;
    const api = (method: string, path: string, body?: unknown) =>
      handleAccountApi(new Request(`https://x${path}`, { method, headers: { cookie }, ...(body ? { body: JSON.stringify(body) } : {}) }), { DB: d1 });
    const me = async () => (await (await api("GET", "/api/me"))!.json()) as Profile;
    expect((await me()).user.nameHeld).toBeUndefined();
    await decideChat(sql, ann.id, { action: "reset", reason: "a rude name" }, "admin:e", Date.now());
    expect((await me()).user).toMatchObject({ name: "Player", nameHeld: true });
    for (const body of [{ name: "Annie" }, { icon: "\u265E" }, { name: "Annie", pawn: "black" }]) {
      const r = (await api("PATCH", "/api/me", body))!;
      expect(r.status).toBe(403);
      expect(await r.json()).toEqual({ message: NAME_HELD });
    }
    expect((await api("PATCH", "/api/me", { pawn: "black" }))!.status).toBe(200);
    expect((await me()).user).toMatchObject({ name: "Player", pawn: "black" });
    await decideChat(sql, ann.id, { action: "release", reason: "agreed a new name" }, "admin:e", Date.now());
    expect((await api("PATCH", "/api/me", { name: "Annie" }))!.status).toBe(200);
    expect((await me()).user.name).toBe("Annie");
    expect((await me()).user.nameHeld).toBeUndefined();
  });

  it("PATCH /api/me: staff's words are a 400 for a player (an admin keeps them); a name with an invisible character or a direction override is a 400 saying so", async () => {
    forgetSecrets();
    const { sql, d1, ann } = await world();
    const cookie = `hc_session=${await createSession(sql, ann.id, Date.now())}`;
    const patch = async (name: string) => {
      const r = (await handleAccountApi(new Request("https://x/api/me", { method: "PATCH", headers: { cookie }, body: JSON.stringify({ name }) }), { DB: d1 }))!;
      return { status: r.status, body: (await r.json()) as { message?: string } };
    };
    for (const name of ["Admin", "Moderator Ann", "HunChess Support", "StaffBob", "I am a mod"]) expect(await patch(name), name).toEqual({ status: 400, body: { message: NAME_RESERVED } });
    for (const name of [`Ann${String.fromCharCode(0x202e)}gnp`, String.fromCharCode(0x3164), `A${String.fromCharCode(0x200b)}nn`]) {
      expect(await patch(name), name).toEqual({ status: 400, body: { message: NAME_HIDDEN } });
    }
    expect((await getUser(sql, ann.id))!.name).toBe("Ann");
    // (An admin's name goes through updateProfile with `staff`: the route passes admins(current).)
    expect((await updateProfile(sql, ann.id, { name: "Admin" }, true)).name).toBe("Admin");
    expect((await updateProfile(sql, ann.id, { name: "HunChess Support" }, true)).name).toBe("HunChess Support");
  });
});

describe("fair play's review page: a player's chat", () => {
  it("admins act on a player's chat from their page (from this page only, with a reason), or find one by id or profile link", async () => {
    vi.useFakeTimers({ now: T0 });
    try {
      forgetSecrets();
      const { sql, d1, troll } = await world();
      const eric = await player(sql, "Eric");
      // The live hub (the global chat): a reset takes the player's lines out of it.
      const dropped: string[] = [];
      const LIVE = { idFromName: (n: string) => n, get: () => ({ dropChatLines: async (id: string) => void dropped.push(id) }) };
      const env = { DB: d1, ADMIN_EMAILS: "eric@example.com", LIVE } as never;
      const cookie = `hc_session=${await createSession(sql, eric.id, T0)}`;
      const get = async (path: string, c = cookie) => (await handleAdmin(new Request(`https://x${path}`, { headers: { cookie: c } }), env))!;
      expect((await get(`/admin/fairplay/case/${troll.id}`, "")).status).toBe(404);
      const page = await (await get(`/admin/fairplay/case/${troll.id}`)).text();
      expect(page).toContain("<h2>Chat</h2>");
      // Fair play's own ban says what it bans, apart from the chat bans; a chat decision leaves the watch case open.
      expect(page).toContain('value="ban">Ban (can\'t sign in)</button>');
      expect(page).toContain("A reset or a chat ban doesn't close the report's watch case: click Clear (under Decide) for that.");
      expect(page).toContain(
        `Chat: <span class="cleared">open</span> · Name and icon: <span class="cleared">theirs to change</span> · <a href="/profile/${troll.id}">Their profile (name and icon)</a>`,
      );
      // (Nothing to release until a reset holds them: the button shows greyed.)
      expect(page).toContain('<button name="action" value="chat:release" disabled>Let them change name and icon</button>');
      const form = (fields: Record<string, string>, origin = "https://x") =>
        handleAdmin(new Request(`https://x/admin/fairplay/case/${troll.id}`, { method: "POST", headers: { origin, cookie }, body: new URLSearchParams(fields) }), env);
      // (A change from another site is refused before any route, by index.ts's one Origin check: accounts-audit.test.ts, Dec 3.)
      const nope = (await form({ action: "chat:warn" }))!;
      expect(decodeURIComponent(nope.headers.get("location")!)).toContain("a written reason is required");
      const res = (await form({ action: "chat:ban:7", chat_reason: "spamming taunts", chat_note: "Easy." }))!;
      expect(res.status).toBe(303);
      expect(res.headers.get("location")).toBe(`https://x/admin/fairplay/case/${troll.id}?note=Done.`);
      expect(await chatBlock(sql, troll.id, T0)).toEqual({ until: T0 + 7 * DAY });
      expect((await chatModDetail(sql, troll.id, T0)).log[0]).toMatchObject({ action: "ban", by: "admin:eric@example.com", reason: "spamming taunts", note: "Easy." });
      // Fair play's own case is untouched: a chat ban isn't a fair-play ban.
      expect(await sql.first("SELECT status FROM fairplay_cases WHERE user_id = ?", troll.id)).toBeNull();
      const after = await (await get(`/admin/fairplay/case/${troll.id}`)).text();
      expect(after).toContain('Chat: <b class="banned">chat ban</b> until');
      expect(after).toMatch(/chat ban until [^<]+<\/td><td>admin:eric@example.com<\/td><td class="wrap">spamming taunts<\/td><td class="wrap">Easy\.<\/td>/);
      expect(dropped).toEqual([]);
      await form({ action: "chat:reset", chat_reason: "rude name" });
      expect((await getUser(sql, troll.id))!.name_held).toBeGreaterThan(0);
      expect(await getUser(sql, troll.id)).toMatchObject({ name: "Player" });
      expect(dropped).toEqual([troll.id]);
      // The reset holds (Dec 3): the page says so, and its button lets them change the name and icon again.
      const held = await (await get(`/admin/fairplay/case/${troll.id}`)).text();
      expect(held).toContain(`Name and icon: <b class="banned">held</b> since`);
      expect(held).toContain('<button name="action" value="chat:release">Let them change name and icon</button>');
      expect(held).toContain("<td>name and icon reset (held)</td>");
      await form({ action: "chat:release", chat_reason: "new name agreed by email" });
      expect(await getUser(sql, troll.id)).toMatchObject({ name: "Player", name_held: null });
      expect(await (await get(`/admin/fairplay/case/${troll.id}`)).text()).toContain("<td>name and icon released</td>");
      // A guest's decisions merged in (a sign-in) are labeled as such.
      await sql.run("INSERT INTO chat_mod_log (user_id, at, action, by, reason) VALUES (?, ?, 'merged', 'sign-in', 'a guest signed in')", troll.id, T0 + 1);
      expect(await (await get(`/admin/fairplay/case/${troll.id}`)).text()).toContain("<td>a guest&#39;s decisions merged in</td><td>sign-in</td>");
      // Find a player by id, or by their profile's link.
      for (const q of [troll.id, `https://hunchess.com/profile/${troll.id}`, `https://hunchess.com/profile/${troll.id}?tab=stats`]) {
        const found = await get(`/admin/fairplay/find?q=${encodeURIComponent(q)}`);
        expect(found.status).toBe(303);
        expect(found.headers.get("location")).toBe(`https://x/admin/fairplay/case/${troll.id}`);
      }
      expect((await get("/admin/fairplay/find?q=%3Cscript%3E")).status).toBe(404);
    } finally {
      vi.useRealTimers();
    }
  });
});
