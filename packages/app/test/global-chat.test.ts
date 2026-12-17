import { afterEach, describe, expect, it, vi } from "vitest";
import { GLOBAL_CHAT } from "@chessroyale/core";
import { GlobalChatStore, type GlobalLine } from "../src/global-chat.ts";
import { chatBlockNow, mutes, setChatBlock } from "../src/chat-mod.ts";
import { setChatOn } from "../src/chat-on.ts";

// (Only the chat switch's save is held here, for "a line waits for chat's switch to be saved"; everything else is the real account.)
const gate = vi.hoisted(() => ({ signedIn: false, release: null as null | (() => void) }));
vi.mock("../src/account.ts", async (orig) => {
  const real = await orig<typeof import("../src/account.ts")>();
  return {
    ...real,
    account: () => (gate.signedIn ? { ...real.account(), profile: { user: { id: "me", name: "Me", signedIn: true } } } : real.account()),
    updateChatOn: () => new Promise<void>((done) => (gate.release = done)),
  };
});

const T0 = 1_800_000_000_000;
const line = (n: number, patch: Partial<GlobalLine> = {}): GlobalLine => ({ n, at: T0 + n, from: `p${n}`, name: `P${n}`, rating: null, icon: "♟", say: "gg", ...patch });
const answer = (status: number, body: unknown) => (async () => new Response(JSON.stringify(body), { status })) as unknown as typeof fetch;

describe("global chat in the app", () => {
  afterEach(() => vi.useRealTimers());

  it("holds at most GLOBAL_CHAT.keep lines, skips ones it has, and starts over when the server's count went back", () => {
    const c = new GlobalChatStore();
    c.take({ n: 3, lines: [line(1), line(2), line(3)] });
    c.take({ n: 3, lines: [line(2), line(3)] });
    expect(c.lines().map((l) => l.n)).toEqual([1, 2, 3]);
    c.take({ n: 80, lines: Array.from({ length: 77 }, (_, i) => line(i + 4)) });
    expect(c.lines()).toHaveLength(GLOBAL_CHAT.keep);
    expect(c.lines()[0]!.n).toBe(31);
    c.take({ n: 2, reset: true, lines: [line(1), line(2)] });
    expect(c.lines().map((l) => l.n)).toEqual([1, 2]);
    // Lines it doesn't know (an old app) and junk are dropped.
    c.take({ n: 4, lines: [line(3, { say: "free text" }), line(4)] });
    c.take("nonsense");
    expect(c.lines().map((l) => l.n)).toEqual([1, 2, 4]);
  });

  it("a line the server took out (a moderator's Remove, Dec 3) leaves the list, and isn't taken again", () => {
    const c = new GlobalChatStore();
    c.take({ n: 3, lines: [line(1), line(2), line(3)] });
    c.take({ n: 3, lines: [], gone: [2] });
    expect(c.lines().map((l) => l.n)).toEqual([1, 3]);
    c.take({ n: 4, reset: true, lines: [line(1), line(2), line(4)], gone: [2] });
    expect(c.lines().map((l) => l.n)).toEqual([1, 4]);
  });

  it("mirrors the server's limit: 5 s after a line goes, or when the server says", async () => {
    vi.useFakeTimers({ now: T0 });
    const c = new GlobalChatStore();
    expect(c.readyAt("me")).toBeLessThanOrEqual(T0);
    await c.say("l-hey", answer(200, { ok: true, chat: { n: 1, lines: [line(1, { from: "me", at: T0 })] }, waitMs: 30_000 }));
    expect(c.readyAt("me")).toBe(T0 + 30_000);
    expect(c.lines().map((l) => l.from)).toEqual(["me"]);
    // Over the limit (another tab, say): the server's answer sets the wait.
    const d = new GlobalChatStore();
    await d.say("gg", answer(429, { ok: false, message: "One message every 30 s.", retryMs: 12_000, chat: { n: 0, lines: [] } }));
    expect(d.readyAt("me")).toBe(T0 + 12_000);
    expect(d.error).toBe("One message every 30 s.");
    // A reload: your own last line in the chat says when you can post again.
    const e = new GlobalChatStore();
    e.take({ n: 1, lines: [line(1, { from: "me", at: T0 - 2_000 })] });
    expect(e.readyAt("me")).toBe(T0 - 2_000 + GLOBAL_CHAT.gapMs);
    expect(e.readyAt("someone else")).toBeLessThanOrEqual(T0);
  });

  it("typed lines (Nov 7): kept and shown as typed; a send says whether it went, keeps the server's reason, and notes a line waiting in a busy chat", async () => {
    vi.useFakeTimers({ now: T0 });
    const c = new GlobalChatStore();
    c.take({ n: 2, lines: [line(1, { say: undefined, text: "hello :crown:" }), line(2)] });
    expect(c.lines().map((l) => l.text ?? l.say)).toEqual(["hello :crown:", "gg"]);
    const sent: unknown[] = [];
    const spy = (async (_u: string, init: RequestInit) => {
      sent.push(JSON.parse(String(init.body)));
      return new Response(JSON.stringify({ ok: true, chat: { n: 2, lines: [] }, waitMs: 5_000, delayMs: 3_000 }), { status: 200 });
    }) as unknown as typeof fetch;
    expect(await c.type("hi all", spy)).toBe(true);
    expect(sent).toEqual([{ text: "hi all", since: 2 }]);
    expect(c.late).toBe(true);
    expect(c.readyAt("me")).toBe(T0 + 5_000);
    const d = new GlobalChatStore();
    expect(await d.type("add me on discord", answer(400, { ok: false, message: "No links or contact details in chat.", chat: { n: 0, lines: [] } }))).toBe(false);
    expect(d.error).toBe("No links or contact details in chat.");
    expect(await d.type("hi", answer(503, { ok: false, busy: true, message: "Chat is busy, try again.", chat: { n: 0, lines: [] } }))).toBe(false);
    expect(d.error).toBe("Chat is busy, try again.");
    // (A busy refusal doesn't start the wait.)
    expect(d.readyAt("me")).toBeLessThanOrEqual(T0);
  });

  it("a line sent the moment chat was turned on waits for the switch's save (the server refuses a post until chat_on is saved: Nov 18)", async () => {
    gate.signedIn = true;
    try {
      const turningOn = setChatOn(true);
      const c = new GlobalChatStore();
      const asked: string[] = [];
      const spy = (async (u: string) => {
        asked.push(u);
        return new Response(JSON.stringify({ ok: true, chat: { n: 0, lines: [] }, waitMs: 5_000 }), { status: 200 });
      }) as unknown as typeof fetch;
      const went = c.type("typed hello", spy);
      await new Promise((r) => setTimeout(r, 20));
      expect(asked).toEqual([]);
      expect(c.sending).toBe(true);
      gate.release!();
      await turningOn;
      expect(await went).toBe(true);
      expect(asked).toEqual(["/api/chat"]);
    } finally {
      gate.signedIn = false;
    }
  });

  it("mutes a player's lines on this device", () => {
    const c = new GlobalChatStore();
    c.take({ n: 3, lines: [line(1, { from: "ann" }), line(2, { from: "bo" }), line(3, { from: "ann" })] });
    c.mute("ann", true);
    expect(c.lines().map((l) => l.from)).toEqual(["bo"]);
    expect(c.mutedCount()).toBe(1);
    c.unmuteAll();
    expect(c.lines()).toHaveLength(3);
  });

  it("mutes from before every chat shared one list are kept (read once from the global chat's old key)", () => {
    const m = new Map<string, string>([["brc.globalChatMuted", JSON.stringify(["ann"])]]);
    vi.stubGlobal("localStorage", { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) });
    try {
      mutes.reload();
      const c = new GlobalChatStore();
      c.take({ n: 2, lines: [line(1, { from: "ann" }), line(2, { from: "bo" })] });
      expect(c.lines().map((l) => l.from)).toEqual(["bo"]);
      expect([...m.keys()]).toEqual(["brc.muted"]);
      expect(JSON.parse(m.get("brc.muted")!)).toEqual(["ann"]);
    } finally {
      vi.unstubAllGlobals();
      mutes.reload();
    }
  });

  it("a chat ban: the server's answer stops the panel and says why", async () => {
    vi.useFakeTimers({ now: T0 });
    setChatBlock(null);
    const c = new GlobalChatStore();
    await c.say("gg", answer(403, { message: "Your chat is off: a moderator's decision.", block: { until: T0 + 86_400_000 } }));
    expect(chatBlockNow()).toEqual({ until: T0 + 86_400_000 });
    expect(c.error).toMatch(/^Your chat is off until .+: a moderator's decision\.$/);
    setChatBlock(null);
  });
});
