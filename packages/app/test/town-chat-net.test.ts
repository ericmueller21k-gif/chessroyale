import { beforeAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { loadWords } from "../src/i18n/index.ts";
import { TOWN_CHAT } from "@chessroyale/core";

/**
 * The town square's chat, the app's side of the server (town/chat-net.ts; docs/decisions/2026-10-28-town-chat-typing.md):
 * only a signed-in player on a device not marked too young asks for players' lines (riding on the live poll), muted and
 * blocked players' lines never reach the log, a moderator's removal and the switch reach it, and sending mirrors the
 * server's numbers and shows its reasons.
 */

const who = vi.hoisted(() => ({ signedIn: true, young: false, chat: true, reports: [] as unknown[][], accountHeard: [] as (() => void)[], friendsHeard: new Set<() => void>(), blocked: new Set<string>() }));
const live = vi.hoisted(() => ({ rider: null as null | { query(): string; take(b: unknown): void }, watching: 0 }));

vi.mock("../src/account.ts", async (orig) => ({
  ...(await orig<typeof import("../src/account.ts")>()),
  account: () => ({ profile: { user: { id: "me", name: "Me", signedIn: who.signedIn } } }),
  tooYoung: () => who.young,
  onAccountChange: (fn: () => void) => {
    who.accountHeard.push(fn);
    return () => void (who.accountHeard = who.accountHeard.filter((f) => f !== fn));
  },
  reportPlayer: async (...args: unknown[]) => {
    who.reports.push(args);
    return "Thanks, we'll look into it.";
  },
}));
// (Chat's opt-in, as every chat since Dec 3: on in these tests unless one turns it off.)
vi.mock("../src/chat-on.ts", async (orig) => ({
  ...(await orig<typeof import("../src/chat-on.ts")>()),
  chatOn: () => who.chat,
}));
vi.mock("../src/friends.ts", () => ({
  isBlocked: (uid: string | null | undefined) => !!uid && who.blocked.has(uid),
  onFriendsChange: (fn: () => void) => {
    who.friendsHeard.add(fn);
    return () => void who.friendsHeard.delete(fn);
  },
}));
vi.mock("../src/live.ts", async (orig) => ({
  ...(await orig<typeof import("../src/live.ts")>()),
  rideLive: (r: { query(): string; take(b: unknown): void }) => {
    live.rider = r;
    return () => void (live.rider = null);
  },
  watchLive: () => {
    live.watching++;
    return () => void live.watching--;
  },
}));

import type { TownLine } from "../src/town/chat-net.ts";
const { openTownFeed, takeTownSlice, sendTownChat, townColor, townSendWaitMs, townChatOff, chatReportOff, reportTownLine, removeTownLine, townChars, cutTownText } = await import("../src/town/chat-net.ts");
const { NAME_COLORS } = await import("../src/town/names.ts");
const { mutes, setChatBlock } = await import("../src/chat-mod.ts");

beforeAll(() => loadWords(["town"]));

const T0 = 1_800_000_000_000;
const line = (n: number, from = `p${n}`, text = `hello ${n}`): TownLine => ({ n, at: T0 + n, from, name: from.toUpperCase(), text });
const answer = (status: number, body: unknown) => (async () => new Response(JSON.stringify(body), { status })) as unknown as typeof fetch;

/** A log standing in for the town's: the lines shown, and the pause. */
function log() {
  const lines: TownLine[] = [];
  const state = { paused: false };
  const sink = {
    line: (l: TownLine) => void lines.push(l),
    drop: (test: (l: { n: number; from: string }) => boolean) => {
      for (let i = lines.length - 1; i >= 0; i--) if (test(lines[i]!)) lines.splice(i, 1);
    },
    paused: (on: boolean) => void (state.paused = on),
  };
  return { lines, state, sink };
}

describe("town chat in the app", () => {
  let close: () => void = () => undefined;
  beforeEach(() => {
    who.signedIn = true;
    who.young = false;
    who.chat = true;
    who.reports = [];
    who.blocked.clear();
    mutes.clear();
    setChatBlock(null);
  });
  afterEach(() => {
    close();
    vi.useRealTimers();
  });

  it("a guest reads players' lines but can't type (Eric, on #542); a device marked too young the same (Dec 3, Eric: \"the underage can just read like guests\"), its field \"Chat is read-only.\"", () => {
    who.signedIn = false;
    close = openTownFeed(log().sink);
    expect(live.rider).not.toBeNull();
    expect(townChatOff()).toBe("Make a free account to chat.");
    close();
    who.signedIn = true;
    who.young = true;
    const { lines, sink } = log();
    close = openTownFeed(sink);
    expect(live.rider).not.toBeNull();
    expect(townChatOff()).toBe("Chat is read-only.");
    // (Players' lines, the server's "entered" and challenge lines: all of them, as a guest reads them.)
    const enter: TownLine = { n: 2, at: T0, from: "", name: "", text: "Ann has entered the town.", sys: "enter" };
    const challenge: TownLine = { n: 3, at: T0, from: "", name: "", text: "Ann challenged Alfil!", sys: "challenge" };
    live.rider!.take({ town: { n: 3, lines: [line(1), enter, challenge] } });
    expect(lines.map((l) => l.text)).toEqual([line(1).text, "Ann has entered the town.", "Ann challenged Alfil!"]);
  });

  it("everyone else gets the \"entered\" lines with the rest, the server's (no one behind them: muting no one hides them)", () => {
    const { lines, sink } = log();
    close = openTownFeed(sink);
    mutes.set("", true);
    live.rider!.take({ town: { n: 2, lines: [line(1), { n: 2, at: T0, from: "", name: "", text: "Bo has entered the town.", sys: "enter" }] } });
    expect(lines.map((l) => l.text)).toEqual(["hello 1", "Bo has entered the town."]);
    mutes.clear();
  });

  it("a signed-in player's lines ride on the live poll every few seconds, only what's new, until the town closes", () => {
    const { lines, sink } = log();
    close = openTownFeed(sink);
    expect(live.watching).toBe(1);
    expect(live.rider!.query()).toBe("town=0");
    live.rider!.take({ town: { n: 2, lines: [line(1), line(2)] } });
    expect(lines.map((l) => l.n)).toEqual([1, 2]);
    expect(live.rider!.query()).toBe("town=2");
    live.rider!.take({ town: { n: 3, lines: [line(2), line(3), { n: 4, junk: true }] } });
    expect(lines.map((l) => l.n)).toEqual([1, 2, 3]);
    // No `town` in the answer (signed out elsewhere, say): nothing changes.
    live.rider!.take({ online: 3 });
    expect(lines).toHaveLength(3);
    // The room restarted: its count went back, and its lines are taken afresh.
    live.rider!.take({ town: { n: 1, reset: true, lines: [line(1, "q", "after a restart")] } });
    expect(lines.at(-1)!.text).toBe("after a restart");
    close();
    expect(live.rider).toBeNull();
    expect(live.watching).toBe(0);
  });

  it("muted and blocked players' lines never reach the log; muting someone takes theirs out", () => {
    const { lines, sink } = log();
    close = openTownFeed(sink);
    mutes.set("troll", true);
    takeTownSlice({ n: 3, lines: [line(1, "ann"), line(2, "troll"), line(3, "bo")] });
    expect(lines.map((l) => l.from)).toEqual(["ann", "bo"]);
    mutes.set("bo", true);
    expect(lines.map((l) => l.from)).toEqual(["ann"]);
  });

  it("a line a moderator removed leaves the log; the switch says it's paused, and then that it's back", () => {
    const { lines, state, sink } = log();
    close = openTownFeed(sink);
    takeTownSlice({ n: 2, lines: [line(1), line(2)] });
    takeTownSlice({ n: 2, lines: [], gone: [1] });
    expect(lines.map((l) => l.n)).toEqual([2]);
    takeTownSlice({ paused: true });
    expect(state.paused).toBe(true);
    expect(townChatOff()).toBe("Chat is paused.");
    takeTownSlice({ n: 2, lines: [] });
    expect(state.paused).toBe(false);
    expect(townChatOff()).toBeNull();
  });

  it("sending: mirrors 80 characters and the 15 s wait, shows the server's reasons, and your line comes back into the log", async () => {
    vi.useFakeTimers({ now: T0 });
    const { lines, sink } = log();
    close = openTownFeed(sink);
    expect(await sendTownChat("   ")).toEqual({ ok: false, reason: "empty", waitMs: 0 });
    expect(await sendTownChat("x".repeat(TOWN_CHAT.maxChars + 1))).toMatchObject({ ok: false, reason: "refused", message: "Messages are at most 80 characters." });
    const mine = line(1, "me", "hello town");
    expect(await sendTownChat("  hello   town ", answer(200, { ok: true, line: mine, town: { n: 1, lines: [mine] }, waitMs: 15_000 }))).toEqual({ ok: true });
    expect(lines).toEqual([mine]);
    expect(townSendWaitMs()).toBe(15_000);
    // Too soon: answered at once, nothing goes to the server (the screen says so in a line only you see).
    const never = vi.fn();
    expect(await sendTownChat("again", never as unknown as typeof fetch)).toEqual({ ok: false, reason: "wait", waitMs: 15_000 });
    vi.setSystemTime(T0 + 6_000);
    expect(await sendTownChat("again", never as unknown as typeof fetch)).toEqual({ ok: false, reason: "wait", waitMs: 9_000 });
    expect(never, "a message inside the wait never reaches the server").not.toHaveBeenCalled();
    vi.setSystemTime(T0 + 15_000);
    // The server's reasons, as it gives them.
    expect(await sendTownChat("bad", answer(400, { ok: false, reason: "text", message: "That message isn't allowed." }))).toMatchObject({ reason: "refused", message: "That message isn't allowed." });
    expect(await sendTownChat("hello town", answer(429, { ok: false, reason: "repeat", message: "You said that a moment ago.", retryMs: 40_000 }))).toMatchObject({
      reason: "refused",
      message: "You said that a moment ago.",
    });
    expect(townSendWaitMs()).toBe(0);
    expect(await sendTownChat("hi", answer(429, { ok: false, reason: "rate", message: "One message every 15 s.", retryMs: 9_000 }))).toEqual({ ok: false, reason: "wait", waitMs: 9_000 });
    vi.setSystemTime(T0 + 30_000);
    expect(await sendTownChat("hi", answer(403, { message: "Your chat is off: a moderator's decision.", block: { until: null } }))).toMatchObject({ reason: "refused", message: "Your chat is off: a moderator's decision." });
    expect(townChatOff()).toBe("Your chat is off: a moderator's decision.");
    setChatBlock(null);
    expect(await sendTownChat("hi", answer(503, { message: "Chat is paused.", paused: "town-chat" }))).toMatchObject({ reason: "refused", message: "Chat is paused." });
    expect(townChatOff()).toBe("Chat is paused.");
  });

  it("a send's answer from before the feed reopened never moves the new feed's count: every line still comes (Dec 22)", async () => {
    vi.useFakeTimers({ now: T0 + 500_000 }); // (well past any wait an earlier test left)
    close = openTownFeed(log().sink);
    live.rider!.take({ town: { n: 3, lines: [line(1), line(2), line(3)] } });
    let answered!: (r: Response) => void;
    const sent = sendTownChat("a slow one", (() => new Promise<Response>((r) => (answered = r))) as unknown as typeof fetch);
    close();
    const { lines, sink } = log();
    close = openTownFeed(sink);
    answered(Response.json({ ok: true, waitMs: 0, town: { n: 4, lines: [line(4, "me", "a slow one")] } }));
    expect(await sent).toEqual({ ok: true });
    expect(live.rider!.query(), "still asks from its own start").toBe("town=0");
    live.rider!.take({ town: { n: 4, lines: [line(1), line(2), line(3), line(4, "me", "a slow one")] } });
    expect(lines.map((l) => l.n)).toEqual([1, 2, 3, 4]);
  });

  it("sends the name color picked when the town opened with every message, a new one at random each time it opens; a line's color reaches the log (Oct 28, Eric's phone)", async () => {
    vi.useFakeTimers({ now: T0 + 1_000_000 }); // (well past any wait an earlier test left)
    const { lines, sink } = log();
    const rand = vi.spyOn(Math, "random");
    rand.mockReturnValue(0.35);
    close = openTownFeed(sink);
    expect(townColor()).toBe(Math.floor(0.35 * NAME_COLORS.length));
    const bodies: { color?: number; text?: string }[] = [];
    const spy = (async (_url: string, init: RequestInit) => {
      bodies.push(JSON.parse(String(init.body)));
      return new Response(JSON.stringify({ ok: true, waitMs: 15_000, town: { n: 0, lines: [] } }), { status: 200 });
    }) as unknown as typeof fetch;
    await sendTownChat("one", spy);
    vi.setSystemTime(T0 + 1_015_000);
    await sendTownChat("two", spy);
    expect(bodies.map((b) => b.color), "the same all session").toEqual([3, 3]);
    // The town opens again (a new visit): a new pick.
    close();
    rand.mockReturnValue(0.95);
    close = openTownFeed(sink);
    expect(townColor()).toBe(NAME_COLORS.length - 1);
    vi.setSystemTime(T0 + 1_030_000);
    await sendTownChat("three", spy);
    expect(bodies.at(-1)!.color).toBe(NAME_COLORS.length - 1);
    rand.mockRestore();
    // A line from the server carries its sender's color through to the log; an older app's line has none.
    takeTownSlice({ n: 2, lines: [{ ...line(1, "ann"), color: 5 }, line(2, "bo")] });
    expect(lines.map((l) => l.color)).toEqual([5, undefined]);
  });

  it("Report sends fair play's report with the line's number; a moderator's Remove takes it out of the log at once", async () => {
    const { lines, sink } = log();
    close = openTownFeed(sink);
    takeTownSlice({ n: 2, lines: [line(1, "troll"), line(2, "ann")] });
    expect(await reportTownLine(lines[0]!)).toBe("Thanks, we'll look into it.");
    // (The line's number, and no test room: production's town chat.)
    expect(who.reports).toEqual([["troll", "Offensive chat", undefined, 1, undefined]]);
    expect(await removeTownLine(1, answer(200, { ok: true }))).toBe("Removed for everyone.");
    expect(lines.map((l) => l.n)).toEqual([2]);
    expect(await removeTownLine(2, answer(403, { message: "Only a moderator can do that." }))).toBe("Only a moderator can do that.");
  });
});

describe("town chat in the app: who reports a line (the review of #1228, S3)", () => {
  beforeEach(() => {
    who.signedIn = true;
    who.young = false;
    who.reports = [];
  });
  afterEach(() => {
    who.signedIn = true;
    who.young = false;
  });

  it("a too-young device and a guest read chat and report none of it: Report's reason, and nothing is sent", async () => {
    expect(chatReportOff()).toBeNull();
    who.young = true;
    expect(chatReportOff()).toBe("You can't report chat on this device.");
    await expect(reportTownLine({ from: "troll", n: 1 })).rejects.toThrow("You can't report chat on this device.");
    // (A guest on a too-young device: the same words, which never ask a child to sign in.)
    who.signedIn = false;
    expect(chatReportOff()).toBe("You can't report chat on this device.");
    who.young = false;
    expect(chatReportOff()).toBe("Sign in to report chat.");
    await expect(reportTownLine({ from: "troll", n: 1 })).rejects.toThrow("Sign in to report chat.");
    expect(who.reports).toEqual([]);
  });
});

describe("town chat in the app, after the review", () => {
  let close: () => void = () => undefined;
  beforeEach(() => {
    who.chat = true;
    who.signedIn = true;
    who.young = false;
    who.blocked.clear();
    mutes.clear();
  });
  afterEach(() => close());

  it("a new room (the server restarted) or a reset: the players' lines shown go before the new ones come (finding 4)", () => {
    const { lines, sink } = log();
    close = openTownFeed(sink);
    takeTownSlice({ room: "r1", n: 2, lines: [line(1, "ann"), line(2, "bo")] });
    expect(live.rider!.query()).toBe("town=2&room=r1");
    // The restarted room's own line 1: never mistaken for the old line 1 (Remove and Report go by number).
    takeTownSlice({ room: "r2", n: 1, lines: [line(1, "cy", "new room")] });
    expect(lines.map((l) => [l.n, l.from])).toEqual([[1, "cy"]]);
    takeTownSlice({ room: "r2", n: 2, reset: true, lines: [line(1, "cy", "new room"), line(2, "di")] });
    expect(lines.map((l) => l.from)).toEqual(["cy", "di"]);
  });

  it("players' lines leave at once when access ends: the chat paused, or a block (a nit); signed out or marked too young they stay (both read them: Eric, on #542 and Dec 3)", () => {
    const { lines, sink } = log();
    close = openTownFeed(sink);
    const fill = (from: number) => takeTownSlice({ room: "r", n: from + 1, lines: [line(from, "ann"), line(from + 1, "troll")] });
    fill(1);
    who.blocked.add("troll");
    who.friendsHeard.forEach((f) => f());
    expect(lines.map((l) => l.from)).toEqual(["ann"]);
    who.blocked.clear();
    fill(3);
    takeTownSlice({ paused: true });
    expect(lines).toEqual([]);
    takeTownSlice({ room: "r", n: 4, lines: [] });
    fill(5);
    expect(lines).toHaveLength(2);
    who.signedIn = false;
    who.accountHeard.at(-1)!();
    expect(lines).toHaveLength(2);
    who.signedIn = true;
    fill(7);
    who.young = true;
    who.accountHeard.at(-1)!();
    expect(lines).toHaveLength(4);
  });

  it("chat's opt-in off (Dec 3, the town audit's S3): a signed-in account reads the server's own lines alone, and its field says \"Turn on chat to type.\"", () => {
    who.chat = false;
    const { lines, sink } = log();
    close = openTownFeed(sink);
    expect(townChatOff()).toBe("Turn on chat to type.");
    const enter: TownLine = { n: 2, at: T0, from: "", name: "", text: "Ann has entered the town.", sys: "enter" };
    const challenge: TownLine = { n: 3, at: T0, from: "", name: "", text: "Ann challenged Alfil!", sys: "challenge" };
    live.rider!.take({ town: { n: 3, lines: [line(1), enter, challenge] } });
    expect(lines.map((l) => l.text)).toEqual(["Ann has entered the town.", "Ann challenged Alfil!"]);
    // An account change with chat still off (coins, an item, XP): the server's lines stay (the review of #1228, S2: each one emptied the
    // log, and nothing brought them back).
    for (const fn of who.accountHeard) fn();
    expect(lines.map((l) => l.text)).toEqual(["Ann has entered the town.", "Ann challenged Alfil!"]);
    expect(live.rider!.query()).toBe("town=3");
    // (A device too young with chat off: the tap turns it on to read. A guest's field keeps the way to an account.)
    who.young = true;
    expect(townChatOff()).toBe("Turn on chat to read.");
    who.young = false;
    who.signedIn = false;
    expect(townChatOff()).toBe("Make a free account to chat.");
  });

  it("reading ends with an account change (chat turned off elsewhere): every line leaves at once, and the next poll brings the server's own back (the review of #1228, S2)", () => {
    const { lines, sink } = log();
    close = openTownFeed(sink);
    const enter: TownLine = { n: 2, at: T0, from: "", name: "", text: "Ann has entered the town.", sys: "enter" };
    live.rider!.take({ town: { n: 3, lines: [line(1), enter, line(3)] } });
    expect(lines).toHaveLength(3);
    // (An account change that leaves reading as it was: nothing goes.)
    for (const fn of who.accountHeard) fn();
    expect(lines).toHaveLength(3);
    who.chat = false;
    for (const fn of who.accountHeard) fn();
    expect(lines).toEqual([]);
    expect(live.rider!.query()).toBe("town=0");
    live.rider!.take({ town: { n: 3, lines: [line(1), enter, line(3)] } });
    expect(lines.map((l) => l.text)).toEqual(["Ann has entered the town."]);
    // (And again with chat still off: they stay.)
    for (const fn of who.accountHeard) fn();
    expect(lines.map((l) => l.text)).toEqual(["Ann has entered the town."]);
  });

  it("the field's reason for a guest and for a young device (a nit: the field shows to everyone, greyed)", () => {
    who.signedIn = false;
    expect(townChatOff()).toBe("Make a free account to chat.");
    who.signedIn = true;
    who.young = true;
    expect(townChatOff()).toBe("Chat is read-only.");
  });
});

describe("town chat in the app: counting as the server does (the re-review's R4)", () => {
  it("an emoji is one, with its skin tone or joined into one; a huge one counts its parts; the field cuts at 80", () => {
    expect(townChars("👍🏽")).toBe(1);
    expect(townChars("👨\u200D👩\u200D👧\u200D👦")).toBe(1);
    expect(townChars(`👍${"🏽".repeat(300)}`)).toBe(301);
    expect(townChars("😀".repeat(80))).toBe(80);
    expect(cutTownText("😀".repeat(85))).toBe("😀".repeat(80));
    expect(cutTownText("x".repeat(90))).toBe("x".repeat(80));
    // (The tones join the "b": one "character" of 101 parts, which doesn't fit.)
    expect(cutTownText(`ab${"🏽".repeat(100)}`)).toBe("a");
    // At most 240 code points in all: 80 family emoji are cut to 34 (7 parts each).
    const family = "👨\u200D👩\u200D👧\u200D👦";
    expect(cutTownText(family.repeat(80))).toBe(family.repeat(34));
    expect(cutTownText("👍🏽".repeat(80))).toBe("👍🏽".repeat(80));
  });
});
