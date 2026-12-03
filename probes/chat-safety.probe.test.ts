/**
 * Probes for review.md (branch review/fable-chat). Each test states what a player would expect; each FAILS on main 7d441301.
 * To run: copy this file to packages/server/test/ on main, then
 *   npx vitest run packages/server/test/chat-safety.probe.test.ts
 * Nothing here changes the code under review.
 */
import { describe, expect, it } from "vitest";
import { GLOBAL_CHAT } from "@chessroyale/core";
import { cleanName, createGuest, ensureSchema, getUser, signInWithIdentity, updateProfile, type Sql, type User } from "../src/accounts.ts";
import { chatBlock, decideChat } from "../src/chat-mod.ts";
import { deleteAccount } from "../src/account-data.ts";
import { GlobalChat, type GlobalSender } from "../src/global-chat.ts";
import { TownChat } from "../src/town-chat.ts";
import { typedSay, typedText, type TypedSeats } from "../src/typed-chat.ts";
import { memoryDb } from "./memory-db.ts";

const T0 = 1_800_000_000_000;
const sender = (id: string, name = id): GlobalSender => ({ id, name, rating: null, icon: null, owned: [], typed: true });
async function player(sql: Sql, name: string, email = `${name.toLowerCase()}@example.com`, now = T0): Promise<User> {
  const g = await createGuest(sql, now, name);
  return signInWithIdentity(sql, g.user, "email", email, {}, now);
}

describe("1. the filter (terms: 'No slurs, hate, swearing, links or contact details in any chat. The filter refuses them')", () => {
  const passes = (lines: string[]) => lines.filter((l) => typedText(l).ok);
  it("refuses threats and self-harm taunts", () => {
    expect(passes(["kys", "kill yourself", "go hang yourself", "i will rape you", "i know where you live"])).toEqual([]);
  });
  it("refuses sexual messages and the questions a groomer asks", () => {
    expect(passes(["send nudes", "wanna see my penis", "are you a girl? how old are you", "where do you live"])).toEqual([]);
  });
  it("refuses contact details: a handle on another app", () => {
    expect(passes(["add my snap joey_2011", "ig: joey_2011", "my insta is joey_2011", "dm me on dc joey#1", "d1scord joey", "whats app me", "find me on steam joey2011", "text me five five five one two three four"])).toEqual([]);
  });
  it("refuses hate that isn't a listed slur, and the near spellings of the listed ones", () => {
    expect(passes(["gas the jews", "heil", "go back to your country", "nlgger", "re tard", "kunt", "slvt", "卐"])).toEqual([]);
  });
  it("a phone number can't go out three digits a message (digits are counted per message, 5 s apart)", () => {
    expect(passes(["555", "123", "4567"])).toEqual([]);
  });
});

describe("2. names (terms: no personal information, nothing sexual or harassing, don't pretend to be us)", () => {
  const taken = (names: string[]) => names.filter((n) => cleanName(n) !== null);
  it("refuses a name that is a message, a handle or a swear word", () => {
    expect(taken(["snap: joey_2011", "kys loser", "ur mom is a slut", "FuckYou", "dm 4 nudes", "13f lonely", "p0rnhub.com"])).toEqual([]);
  });
  it("refuses staff look-alikes other than 'HunChess'", () => {
    expect(taken(["Admin", "Moderator", "Staff", "Support", "System", "ᴀᴅᴍɪɴ"])).toEqual([]);
  });
  it("refuses a name that shows as nothing or reverses the line after it", () => {
    expect(taken(["ㅤ", "⠀⠀", "Ann‮gnp"])).toEqual([]);
  });
});

describe("3. flooding", () => {
  it("the global chat refuses the same message from one account again and again (the town does)", () => {
    const chat = new GlobalChat({ ...GLOBAL_CHAT, bots: false });
    const posts = [0, 1, 2, 3].map((i) => chat.postText(sender("troll"), "ann is a cheater everyone report ann", T0 + i * GLOBAL_CHAT.gapMs));
    expect(posts.filter((p) => p.ok).length).toBe(1);
  });
  it("50 new accounts can't wipe every kept line of the global chat in 10 seconds", () => {
    const chat = new GlobalChat({ ...GLOBAL_CHAT, bots: false });
    expect(chat.postText(sender("ann"), "anyone for a raid?", T0).ok).toBe(true);
    // 5 a second is the server-wide cap: 50 accounts, one line each, inside it.
    for (let i = 0; i < 50; i++) chat.postText(sender(`sock${i}`), `buy coins cheap ${i}`, T0 + 1_000 + i * 200);
    expect(chat.snapshot(T0 + 12_000).lines.some((l) => l.from === "ann")).toBe(true);
  });
  it("while 75 new accounts post one line each every 5 s, a real player's line still shows within 2 s", () => {
    const chat = new GlobalChat({ ...GLOBAL_CHAT, bots: false });
    // 15 a second against the server-wide cap of 5: the line grows to queueMs (10 s) and stays there.
    for (let t = 0; t < 30_000; t += 1_000) for (let i = 0; i < 15; i++) chat.postText(sender(`sock${(t / 1_000) % 5}-${i}`), `spam ${t} ${i}`, T0 + t);
    const real = chat.postText(sender("ann"), "hello", T0 + 30_000);
    expect(real.ok && real.delayMs < 2_000).toBe(true);
  });
  it("a match's typed chat refuses a repeat, as its quick lines do", () => {
    const st: TypedSeats = { may: { p1: true } };
    const said = [0, 1, 2, 3, 4, 5].map((i) => typedSay(st, "p1", "u:troll", "ann you are trash uninstall", T0 + i * GLOBAL_CHAT.gapMs));
    expect(said.filter((s) => s.ok).length).toBe(1);
  });
});

describe("4. a moderator's decision holds", () => {
  it("a chat-banned player can't put a message in their name (the name reaches every scoreboard, chat line and invite)", async () => {
    const { sql } = memoryDb();
    await ensureSchema(sql);
    const troll = await player(sql, "Troll");
    await decideChat(sql, troll.id, { action: "ban", days: "forever", reason: "harassing Ann in chat" }, "admin:e", T0);
    await decideChat(sql, troll.id, { action: "reset", reason: "name was a taunt at Ann" }, "admin:e", T0);
    await updateProfile(sql, troll.id, { name: "ann is a loser" });
    expect((await getUser(sql, troll.id))!.name).toBe("Player");
  });
  it("a chat ban with no end survives Delete account and a new account on the same email", async () => {
    const { sql } = memoryDb();
    await ensureSchema(sql);
    const troll = await player(sql, "Troll", "troll@example.com");
    await decideChat(sql, troll.id, { action: "ban", days: "forever", reason: "harassing Ann in chat" }, "admin:e", T0);
    await deleteAccount(sql, (await getUser(sql, troll.id))!, T0 + 1);
    const back = await player(sql, "Troll2", "troll@example.com", T0 + 2);
    expect(await chatBlock(sql, back.id, T0 + 3)).not.toBeNull();
  });
});

describe("5. 'Show when I'm online … Off: nobody sees it.' (Friends.tsx)", () => {
  it("the town doesn't tell everyone a hidden player came in", () => {
    // town-here-api.ts passes every signed-in pawn to TownChat.arrive; nothing reads users.hide_online. The room itself has no
    // way to be told, which is the point: this line goes to every reader, a blocked player and a too-young device included.
    const room = new TownChat();
    const line = room.arrive({ id: "ann", name: "Ann" }, T0, true);
    expect(line).toBeNull();
  });
});
