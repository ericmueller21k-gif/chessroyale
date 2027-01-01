import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DUEL_LINK, WAKE, RANKED_1V1, rankView, votedControl } from "@chessroyale/core";
import { DUEL_PING, DUEL_PONG, type DuelEnd } from "@chessroyale/chess/duel";

/**
 * 1 v 1 in the app: the shared first-time vote hint (once per device, and once per page with no storage), the clocks
 * as the strips read them, the result card's words, and the rank label the home screen's button reads.
 */

/** A device's storage holding `stored` (or none at all: every call throws, as in some private modes). */
function device(stored: Record<string, string> = {}, noStorage = false) {
  const m = new Map(Object.entries(stored));
  const fail = () => {
    throw new Error("no storage");
  };
  vi.stubGlobal("localStorage", noStorage ? { getItem: fail, setItem: fail, removeItem: fail } : { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, String(v)), removeItem: (k: string) => void m.delete(k) });
  return m;
}
const loadHint = async () => {
  vi.resetModules();
  return import("../src/components/VoteHint.tsx");
};

// (The screens' words, as their chunk loads them: lazy.tsx.)
beforeEach(async () => (await import("../src/i18n/index.ts")).loadAllWords());
afterEach(() => vi.unstubAllGlobals());

describe("the first-time vote hint (VoteHint)", () => {
  it("shows on a device that hasn't seen it, then never again there", async () => {
    const m = device();
    const h = await loadHint();
    expect(h.voteHintSeen()).toBe(false);
    h.markVoteHintSeen();
    expect(m.get("brc.voteHintSeen")).toBe("1");
    const again = await loadHint();
    expect(again.voteHintSeen()).toBe(true);
  });

  it("with no storage: once per page load", async () => {
    device({}, true);
    const h = await loadHint();
    expect(h.voteHintSeen()).toBe(false);
    h.markVoteHintSeen();
    expect(h.voteHintSeen()).toBe(true);
  });
});

/** Each search names itself (this opening of the app, then a count: its cancel is its alone); the opening's random part as "TAB". */
const plain = (asked: string[]) => asked.map((u) => u.replace(/search=[0-9a-f]{16}-/, "search=TAB-"));

describe("the 1 v 1 queue and game in the app", () => {
  it("the game kept to go back into is under your own account: White or Black, whichever of the welcome and the game comes first, a rematch with the colors swapped too", async () => {
    vi.resetModules();
    const { NetDuel, keptDuel } = await import("../src/duel.ts");
    for (const gameFirst of [false, true]) {
      device();
      for (const [code, you] of [["WHTAA", "w"], ["BLKAA", "b"], ["WHTBB", "w"]] as const) {
        const d = new NetDuel(code) as unknown as { onMessage(m: unknown): void; resign(): void };
        const side = (c: "w" | "b") => ({ uid: c === you ? "me" : "them", name: c, look: null });
        const game = { code, phase: "vote", players: { w: side("w"), b: side("b") }, moves: [], turnAt: 0, end: null };
        const said = [{ t: "welcome", you, game }, { t: "game", game }];
        if (gameFirst) said.reverse();
        d.onMessage(said[0]);
        if (gameFirst) expect(keptDuel()?.code, "not before it's known who you are").not.toBe(code);
        d.onMessage(said[1]);
        expect(keptDuel(), `${code}, ${gameFirst ? "the game first" : "the welcome first"}`).toEqual({ code, uid: "me" });
      }
      // Over: forgotten.
      const d = new NetDuel("WHTBB") as unknown as { onMessage(m: unknown): void };
      const over = { code: "WHTBB", phase: "over", players: { w: { uid: "me" }, b: { uid: "them" } }, moves: [], turnAt: 0, end: { result: "w", reason: "resign", at: 0 } };
      d.onMessage({ t: "welcome", you: "w", game: over });
      expect(keptDuel()).toBeNull();
    }
  });

  it("a ticket the server no longer knows (expired): dropped, and it asks afresh, still searching", async () => {
    const asked: string[] = [];
    const answers = [{ searching: true, ticket: "t-old-ticket", botRating: 1500 }, { expired: true }, { code: "ABCDE" }];
    vi.stubGlobal("fetch", async (url: string) => {
      asked.push(url);
      return new Response(JSON.stringify(answers.shift() ?? {}), { status: 200 });
    });
    vi.stubGlobal("location", { search: "" });
    vi.resetModules();
    const { DuelQueue } = await import("../src/duel.ts");
    const q = new DuelQueue();
    await q.start();
    expect(plain(asked)).toEqual(["/api/1v1/play?search=TAB-1", "/api/1v1/play?ticket=t-old-ticket", "/api/1v1/play?search=TAB-1"]);
    expect(q.state).toEqual({ kind: "found", code: "ABCDE" });
  });

  it("the server too busy (D1 overloaded): the search goes on and asks again when told, with the ticket it has", async () => {
    vi.stubGlobal("location", { search: "" });
    const busy = { busy: true, message: "Servers are busy. Try again in a moment.", retryMs: 1 };
    const answers: object[] = [busy, { searching: true, ticket: "t-1" }, busy, { code: "ABCDE" }];
    const asked: string[] = [];
    vi.stubGlobal("fetch", async (url: string) => (asked.push(url), new Response(JSON.stringify(answers.shift()), { status: 200 })));
    vi.resetModules();
    const { DuelQueue } = await import("../src/duel.ts");
    const q = new DuelQueue();
    await q.start();
    expect(plain(asked)).toEqual(["/api/1v1/play?search=TAB-1", "/api/1v1/play?search=TAB-1", "/api/1v1/play?ticket=t-1", "/api/1v1/play?ticket=t-1"]);
    expect(q.state).toEqual({ kind: "found", code: "ABCDE" });
  });

  it("a good answer that isn't ours (a Wi-Fi sign-in page's, or empty): Reconnecting, and asked again after 2 s, not in a tight loop (Dec 30)", async () => {
    vi.stubGlobal("location", { search: "" });
    vi.useFakeTimers();
    try {
      const answers = ["<html>Sign in to Wi-Fi</html>", "", "null", "{}", '{"status":"ok"}', JSON.stringify({ code: "ABCDE" })];
      let asked = 0;
      // (Past the answers it hangs, so a loop with no wait in it ends here instead of running the test out of memory.)
      vi.stubGlobal("fetch", (_url: string) => (++asked > 20 ? new Promise(() => undefined) : Promise.resolve(new Response(answers[Math.min(asked, answers.length) - 1]!, { status: 200 }))));
      vi.resetModules();
      const { DuelQueue } = await import("../src/duel.ts");
      const q = new DuelQueue();
      void q.start();
      for (const n of [1, 2, 3, 4, 5]) {
        await vi.advanceTimersByTimeAsync(n === 1 ? 1900 : 2000);
        expect(asked).toBe(n);
        expect(q.state).toMatchObject({ kind: "searching", lost: true });
      }
      await vi.advanceTimersByTimeAsync(2000);
      expect(q.state).toEqual({ kind: "found", code: "ABCDE" });
    } finally {
      vi.useRealTimers();
    }
  });

  it("the server failing mid-search (an update restarts the matchmaker under the ask it's holding): asked again, the first ask too; a paused mode and a server that stays down are said", async () => {
    vi.stubGlobal("location", { search: "" });
    vi.useFakeTimers();
    try {
      const down = [500, { message: "Couldn't find a match. Try again." }] as const;
      const on = [200, { searching: true, ticket: "t-1" }] as const;
      const { RANKED_1V1 } = await import("@chessroyale/core");
      const run = async (answers: (readonly [number, object])[]) => {
        const asked: string[] = [];
        vi.stubGlobal("fetch", async (url: string) => {
          asked.push(url);
          const [status, body] = answers.shift() ?? down;
          return new Response(JSON.stringify(body), { status });
        });
        vi.resetModules();
        const { DuelQueue } = await import("../src/duel.ts");
        const q = new DuelQueue();
        void q.start();
        await vi.advanceTimersByTimeAsync(120_000);
        return { asked: plain(asked), state: q.state };
      };
      const back = await run([on, down, [502, {}], [200, { expired: true }], down, on, [200, { code: "ABCDE" }]]);
      expect(back.asked).toEqual(["search=TAB-1", "ticket=t-1", "ticket=t-1", "ticket=t-1", "search=TAB-1", "search=TAB-1", "ticket=t-1"].map((q) => `/api/1v1/play?${q}`));
      expect(back.state).toEqual({ kind: "found", code: "ABCDE" });
      // (The first ask is held as every other is, the screen already searching: the same search, by its name.)
      const first = await run([down, on, [200, { code: "ABCDE" }]]);
      expect(first.asked).toEqual(["search=TAB-1", "search=TAB-1", "ticket=t-1"].map((q) => `/api/1v1/play?${q}`));
      expect(first.state).toEqual({ kind: "found", code: "ABCDE" });
      // (A 503 that says why is the server's own answer: a paused mode, ranked off.)
      const paused = await run([on, [503, { message: "Paused." }], on]);
      expect([paused.asked.length, paused.state.kind]).toEqual([2, "refused"]);
      const gone = await run([on]);
      expect([gone.asked.length, gone.state.kind]).toEqual([2 + RANKED_1V1.searchRetries, "refused"]);
      // ("Reconnecting…" while it asks again, however many fail, until an answer comes.)
      const answers: (readonly [number, object])[] = [on, down, down, on];
      vi.stubGlobal("fetch", async () => {
        const next = answers.shift();
        return next ? new Response(JSON.stringify(next[1]), { status: next[0] }) : new Promise(() => undefined);
      });
      const { DuelQueue } = await import("../src/duel.ts");
      const q = new DuelQueue();
      void q.start();
      for (const lost of [true, true, undefined]) {
        await vi.advanceTimersByTimeAsync(lost ? 1500 : 2000);
        expect([q.state.kind, (q.state as { lost?: boolean }).lost]).toEqual(["searching", lost]);
      }
      q.cancel();
    } finally {
      vi.useRealTimers();
    }
  });

  it("no answer from the server: the search goes on, and says so until one comes (Dec 24: it looked like waiting for a player)", async () => {
    vi.stubGlobal("location", { search: "" });
    vi.useFakeTimers();
    try {
      let down = true;
      vi.stubGlobal("fetch", async () => {
        if (down) throw new TypeError("Failed to fetch");
        return new Promise(() => undefined);
      });
      vi.resetModules();
      const { DuelQueue } = await import("../src/duel.ts");
      const { DUEL_LINK } = await import("@chessroyale/core");
      const q = new DuelQueue();
      const seen: boolean[] = [];
      q.subscribe(() => seen.push(q.state.kind === "searching" && !!q.state.lost));
      void q.start();
      await vi.advanceTimersByTimeAsync(5000);
      expect(q.state).toMatchObject({ kind: "searching", lost: true });
      expect(seen, "said once, however many asks are lost").toEqual([true]);
      down = false;
      vi.stubGlobal("fetch", async () => new Response(JSON.stringify({ busy: true, ticket: "t-1", retryMs: 60_000 }), { status: 200 }));
      await vi.advanceTimersByTimeAsync(2500);
      expect(q.state).toMatchObject({ kind: "searching" });
      expect(q.state).not.toHaveProperty("lost");
      // (An answer that never comes, given up by the search itself after DUEL_LINK.askMs, is lost too.)
      vi.stubGlobal("fetch", (_url: string, init?: RequestInit) => new Promise((_, no) => init?.signal?.addEventListener("abort", () => no(init.signal!.reason))));
      await vi.advanceTimersByTimeAsync(60_000 + DUEL_LINK.askMs);
      expect(q.state).toMatchObject({ kind: "searching", lost: true });
      q.cancel();
    } finally {
      vi.useRealTimers();
    }
  });

  it("an ask that never gets its answer (a phone changing networks) is given up in time to still make the game, and asked again with its ticket", async () => {
    vi.stubGlobal("location", { search: "" });
    vi.resetModules();
    const { DUEL_LINK, RANKED_1V1, CAPACITY } = await import("@chessroyale/core");
    // (Paired the moment the ask went out, both players are due within joinSeconds: given up, asked again and connected by then.)
    expect(DUEL_LINK.askMs).toBeGreaterThan(CAPACITY.queue.holdMs + 2_000);
    expect(DUEL_LINK.askMs).toBeLessThanOrEqual(RANKED_1V1.joinSeconds * 1000 - 3_000);
    DUEL_LINK.askMs = 40;
    const asked: string[] = [];
    let hung = 0;
    vi.stubGlobal("fetch", (url: string, init?: RequestInit) => {
      asked.push(url);
      if (asked.length === 1) return Promise.resolve(new Response(JSON.stringify({ searching: true, ticket: "t-1" })));
      if (asked.length === 4) return Promise.resolve(new Response(JSON.stringify({ code: "ABCDE" })));
      hung++;
      return new Promise<Response>((_, no) => init?.signal?.addEventListener("abort", () => no(init.signal!.reason)));
    });
    const { DuelQueue } = await import("../src/duel.ts");
    const q = new DuelQueue();
    const from = Date.now();
    void q.start();
    await vi.waitFor(() => expect(q.state).toEqual({ kind: "found", code: "ABCDE" }), { timeout: 1500 });
    expect(hung).toBe(2);
    expect(plain(asked).slice(1)).toEqual(Array(3).fill("/api/1v1/play?ticket=t-1"));
    // (Each one given up is waited on twice as long the next time: a slow server's answer gets through in the end.)
    expect(Date.now() - from).toBeGreaterThanOrEqual(110);
  });

  it("an ask is never waited on longer than DUEL_LINK.askMaxMs, however many went unanswered", async () => {
    vi.stubGlobal("location", { search: "" });
    vi.resetModules();
    const { DUEL_LINK } = await import("@chessroyale/core");
    expect(DUEL_LINK.askMaxMs).toBe(24_000);
    vi.useFakeTimers({ now: 1_000_000 });
    const at: number[] = [];
    vi.stubGlobal("fetch", (_url: string, init?: RequestInit) => {
      at.push(Date.now());
      return new Promise<Response>((_, no) => init?.signal?.addEventListener("abort", () => no(init.signal!.reason)));
    });
    const { DuelQueue } = await import("../src/duel.ts");
    const q = new DuelQueue();
    void q.start();
    await vi.advanceTimersByTimeAsync(100_000);
    expect(at.slice(1).map((t, i) => t - at[i]!)).toEqual([6_000, 12_000, 24_000, 24_000, 24_000]);
    q.stop?.();
    vi.useRealTimers();
  });

  it("a search is saved for a reload after every ask, carried on with its ticket and wait, and forgotten once found", async () => {
    const saved = new Map<string, string>();
    vi.stubGlobal("sessionStorage", { getItem: (k: string) => saved.get(k) ?? null, setItem: (k: string, v: string) => void saved.set(k, v), removeItem: (k: string) => void saved.delete(k) });
    vi.stubGlobal("location", { search: "" });
    let answers: object[] = [{ searching: true, ticket: "t-1" }];
    const asked: string[] = [];
    vi.stubGlobal("fetch", async (url: string) => {
      asked.push(url);
      const a = answers.shift();
      // (No answer left: the search goes on, as it would while you browse; the test cancels it.)
      return a ? new Response(JSON.stringify(a), { status: 200 }) : new Promise<Response>(() => undefined);
    });
    vi.resetModules();
    const { DuelQueue, savedDuelQueue } = await import("../src/duel.ts");
    const q = new DuelQueue();
    void q.start();
    await vi.waitFor(() => expect(savedDuelQueue()?.ticket).toBe("t-1"));
    const since = (q.state as { since: number }).since;
    expect(savedDuelQueue()!.since).toBe(since);
    // A reload: the same ticket, the same wait.
    answers = [{ code: "ABCDE" }];
    asked.length = 0;
    const again = new DuelQueue(savedDuelQueue());
    expect(again.state).toEqual({ kind: "searching", since });
    await again.start();
    expect(asked).toEqual(["/api/1v1/play?ticket=t-1"]);
    expect(again.state).toEqual({ kind: "found", code: "ABCDE" });
    expect(savedDuelQueue()).toBeNull();
    // Too old (no ask for 2 minutes): not carried on.
    saved.set("brc.duelQueue", JSON.stringify({ ticket: "t-2", since: 0, at: Date.now() - 3 * 60_000, test: {} }));
    expect(savedDuelQueue()).toBeNull();
  });

  it("Cancel while the first ask is still out: its ticket, once it comes, is cancelled too", async () => {
    vi.stubGlobal("location", { search: "" });
    const asked: string[] = [];
    let answer: (r: Response) => void = () => undefined;
    vi.stubGlobal("fetch", (url: string) => {
      asked.push(url);
      return url.startsWith("/api/1v1/play") ? new Promise<Response>((r) => (answer = r)) : Promise.resolve(new Response("{}"));
    });
    vi.resetModules();
    const { DuelQueue } = await import("../src/duel.ts");
    const q = new DuelQueue();
    const run = q.start();
    q.cancel();
    expect(plain(asked)).toEqual(["/api/1v1/play?search=TAB-1"]);
    // (Another search begun meanwhile: the late cancel still names this one.)
    new DuelQueue();
    answer(new Response(JSON.stringify({ searching: true, ticket: "t-late" }), { status: 200 }));
    await run;
    expect(plain(asked)).toEqual(["/api/1v1/play?search=TAB-1", "/api/1v1/cancel?ticket=t-late&search=TAB-1"]);
    expect(q.state).toEqual({ kind: "cancelled" });
  });

  it("Cancel while the first ask is out, which comes back already paired: the game isn't joined, and the server is told with its ticket (audit pass 3, item 36)", async () => {
    vi.stubGlobal("location", { search: "" });
    const asked: string[] = [];
    let answer: (r: Response) => void = () => undefined;
    vi.stubGlobal("fetch", (url: string) => {
      asked.push(url);
      return url.startsWith("/api/1v1/play") ? new Promise<Response>((r) => (answer = r)) : Promise.resolve(new Response("{}"));
    });
    vi.resetModules();
    const { DuelQueue } = await import("../src/duel.ts");
    const q = new DuelQueue();
    const run = q.start();
    q.cancel();
    // (The server's answer with a game always names its ticket: matchmaker.ts ask.)
    answer(new Response(JSON.stringify({ code: "ABCDE", ticket: "t-paired" }), { status: 200 }));
    await run;
    expect(plain(asked)).toEqual(["/api/1v1/play?search=TAB-1", "/api/1v1/cancel?ticket=t-paired&search=TAB-1"]);
    expect(q.state).toEqual({ kind: "cancelled" });
  });

  it("Auto chess's queue is asked at its own address, its Cancel too, and is never the 1 v 1 search a reload carries on with", async () => {
    vi.stubGlobal("location", { search: "" });
    const store = new Map<string, string>();
    vi.stubGlobal("sessionStorage", { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k) });
    const asked: string[] = [];
    vi.stubGlobal("fetch", async (url: string) => {
      asked.push(url);
      return asked.length === 1 ? new Response(JSON.stringify({ searching: true, ticket: "t-auto" })) : url.includes("/play") ? new Promise<Response>(() => undefined) : new Response("{}");
    });
    vi.resetModules();
    const { DuelQueue, savedDuelQueue } = await import("../src/duel.ts");
    const mine = new DuelQueue();
    void (mine as unknown as { save(): void }).save();
    const saved = savedDuelQueue();
    expect(saved).toBeTruthy();
    const q = new DuelQueue(null, false, "autochess");
    void q.start();
    await vi.waitFor(() => expect(plain(asked)).toEqual(["/api/autochess/play?search=TAB-2", "/api/autochess/play?ticket=t-auto"]));
    q.cancel();
    expect(plain(asked).at(-1)).toBe("/api/autochess/cancel?ticket=t-auto&search=TAB-2");
    expect(savedDuelQueue()).toEqual(saved);
  });

  it("a game you were already in is told from one just found: leaving it asks first (AutoChess.tsx)", async () => {
    vi.stubGlobal("location", { search: "" });
    const { DuelQueue } = await import("../src/duel.ts");
    for (const back of [true, undefined]) {
      vi.stubGlobal("fetch", async () => new Response(JSON.stringify({ code: "ABCDE", back })));
      const q = new DuelQueue(null, false, "autochess");
      await q.start();
      expect(q.state).toEqual({ kind: "found", code: "ABCDE", ...(back ? { back } : {}) });
    }
  });

  it("the server's clock: the quickest message's sample is kept, not the latest", async () => {
    const { NetDuel } = await import("../src/duel.ts");
    const d = new NetDuel("ABCDE") as unknown as { onMessage(m: unknown): void; clock: { offset: number } };
    vi.useFakeTimers();
    vi.setSystemTime(1_000_000);
    d.onMessage({ t: "presence", connected: { w: true, b: true }, now: 1_000_000 + 4_950 }); // 50 ms on the way
    d.onMessage({ t: "presence", connected: { w: true, b: true }, now: 1_000_000 + 4_700 }); // 300 ms: slower
    expect(d.clock.offset).toBe(4_950);
    d.onMessage({ t: "presence", connected: { w: true, b: true }, now: 1_000_000 + 4_990 }); // 10 ms: quicker
    expect(d.clock.offset).toBe(4_990);
    vi.useRealTimers();
  });

  it("the server's clock: this device's own clock set forward or back starts it over at once, not in 5 minutes", async () => {
    const { ServerClock } = await import("../src/link.ts");
    vi.useFakeTimers({ now: 1_000_000, toFake: ["Date", "performance", "setTimeout", "clearTimeout", "setInterval", "clearInterval"] });
    const c = new ServerClock();
    // (The server is 5 s ahead, each message 20 ms on its way.)
    let ahead = 5_000;
    const say = () => c.heard(Date.now() + ahead - 20, Date.now());
    say();
    vi.advanceTimersByTime(10_000);
    say();
    expect(c.offset).toBe(4_980);
    for (const by of [60_000, -90_000, 3_000]) {
      vi.setSystemTime(Date.now() + by);
      ahead -= by;
      vi.advanceTimersByTime(1_000);
      say();
      expect(c.offset, `set ${by} ms`).toBe(ahead - 20);
    }
    // (A small correction, as phones make all day, isn't one: a late message still changes nothing.)
    vi.setSystemTime(Date.now() + 200);
    c.heard(Date.now() + ahead - 700, Date.now());
    expect(c.offset).toBe(ahead - 20);
    vi.useRealTimers();
  });

  it("the 50 v 50's and Squads' clocks the same (Dec 24): a message heard 8 s late (the app was put away) shows the time that's really left", async () => {
    const { NetMatch } = await import("../src/net.ts");
    const { SquadsClient } = await import("../src/squads.ts");
    vi.useFakeTimers({ now: 1_000_000, toFake: ["Date", "performance", "setTimeout", "clearTimeout", "setInterval", "clearInterval"] });
    const inside = (m: unknown) => m as { onMessage(x: object): void; local(t: number): number };
    for (const [name, m, hello] of [
      ["50 v 50", inside(new NetMatch("ABCDE", "Ann", async () => [])), { t: "welcome", playerId: "me", token: "t", code: "ABCDE" }],
      ["Squads", inside(new SquadsClient("ABCDE")), { t: "welcome", v: 7, playerId: "me", token: "t", code: "ABCDE", test: false }],
    ] as const) {
      m.onMessage({ ...hello, now: Date.now() + 5_000 });
      const sent = Date.now() + 5_000;
      vi.advanceTimersByTime(8_000);
      m.onMessage({ t: "extraTime", key: "k", playerId: "me", until: 0, left: 0, now: sent });
      // (A turn that ends 15 s after it was said has 7 s left, not 15.)
      expect(m.local(sent + 15_000) - Date.now(), name).toBe(7_000);
    }
    vi.useRealTimers();
  });

  it("back after a dropped socket with your move unanswered: sent again only if the game still waits for it", async () => {
    const { NetDuel } = await import("../src/duel.ts");
    const { START_FEN } = await import("@chessroyale/chess");
    const sent: unknown[] = [];
    const d = new NetDuel("ABCDE") as unknown as NetDuelInside;
    d.send = (m: unknown) => void sent.push(m);
    const view = (moves: string[]) => ({
      code: "ABCDE", phase: "play", players: { w: { uid: "a", name: "Ann", look: null, rank: rankView(null) }, b: { uid: "b", name: "Bo", look: null, rank: rankView(null) } },
      versusAt: 0, voteAt: 0, voteEndsAt: 0, picks: { w: null, b: null }, control: "blitz", clock: { baseSeconds: 180, incrementSeconds: 2 }, startsAt: 0,
      fen: moves.length ? "rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1" : START_FEN, moves, sans: moves.map(() => "e4"),
      clocks: { w: 180_000, b: 180_000 }, turnAt: 0, running: false, firstMoveBy: null, drawOffer: null, canOffer: { w: false, b: false }, connected: { w: true, b: true }, end: null,
    });
    d.onMessage({ t: "welcome", you: "w", game: view([]), v: 1 });
    d.move("e2e4");
    expect(sent).toEqual([{ t: "move", uci: "e2e4", ply: 0 }]);
    // The socket drops before the answer; back, the game still waits for ply 0: sent again.
    d.onMessage({ t: "welcome", you: "w", game: view([]), v: 1 });
    expect(sent).toEqual([{ t: "move", uci: "e2e4", ply: 0 }, { t: "move", uci: "e2e4", ply: 0 }]);
    // (Each move's time joins the game's, from a server that sends them; Focus mode's list has none from an older one, Dec 30.)
    const n = new NetDuel("ABCDE") as unknown as NetDuelInside & { snapshot(): { times?: readonly number[] } };
    const played = { t: "move", ply: 1, uci: "e7e5", san: "e5", fen: START_FEN, clocks: { w: 1, b: 1 }, turnAt: 0, running: true, firstMoveBy: null, drawOffer: null, canOffer: { w: false, b: false } };
    n.onMessage({ t: "welcome", you: "w", game: view(["e2e4"]), v: 1 });
    n.onMessage(played);
    expect(n.snapshot().times).toBeUndefined();
    n.onMessage({ t: "welcome", you: "w", game: { ...view(["e2e4"]), times: [900] }, v: 1 });
    n.onMessage({ ...played, took: 2_100 });
    expect(n.snapshot().times).toEqual([900, 2_100]);
    // Dropped again; back, the move was played meanwhile: nothing more.
    d.onMessage({ t: "welcome", you: "w", game: view(["e2e4"]), v: 1 });
    expect(sent).toHaveLength(2);
  });
  it("the vote closes by the clock: past its close, the \"Timer\" line shows from the picks before the server's word (a late alarm once skipped it, Nov 28)", async () => {
    const { NetDuel } = await import("../src/duel.ts");
    const d = new NetDuel("ABCDE") as unknown as NetDuelInside & { snapshot(): { phase: string; control: string | null; clock: unknown } };
    vi.useFakeTimers();
    vi.setSystemTime(1_000_000);
    const vote = {
      code: "ABCDE", phase: "vote", players: { w: { uid: "a", name: "Ann", look: null, rank: rankView(null) }, b: { uid: "b", name: "Bo", look: null, rank: rankView(null) } },
      versusAt: 0, voteAt: 990_000, voteEndsAt: 1_001_000, picks: { w: "rapid", b: "bullet" }, control: null, clock: null, startsAt: null,
      fen: "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1", moves: [], sans: [],
      clocks: { w: 0, b: 0 }, turnAt: 0, running: false, firstMoveBy: null, drawOffer: null, canOffer: { w: false, b: false }, connected: { w: true, b: true }, end: null,
    };
    d.onMessage({ t: "welcome", you: "w", game: vote, v: 1 });
    expect(d.snapshot()).toMatchObject({ phase: "vote", control: null, clock: null });
    // Its close passes and the server says nothing yet: Rapid and Bullet meet on Blitz; play after the result and the countdown (Dec 13).
    vi.setSystemTime(1_001_000);
    expect(d.snapshot()).toMatchObject({ phase: "overlay", control: "blitz-rapid", clock: { baseSeconds: 300, incrementSeconds: 3 }, startsAt: 1_001_000 + RANKED_1V1.overlayMs + RANKED_1V1.countdownMs });
    // The server's play, late: the game.
    d.onMessage({ t: "game", game: { ...vote, phase: "play", control: "blitz-rapid", clock: { baseSeconds: 300, incrementSeconds: 3 }, startsAt: 1_002_500 } });
    expect(d.snapshot().phase).toBe("play");
    vi.useRealTimers();
  });
  it("a slow first message (Dec 30): every time on screen is put right by the next quicker one, whatever it says; the result stays one object", async () => {
    device();
    const { NetDuel, clockAt } = await import("../src/duel.ts");
    const T = 1_800_000_000_000;
    vi.useFakeTimers({ now: T, toFake: ["Date", "performance", "setTimeout", "clearTimeout", "setInterval", "clearInterval"] });
    const until = (at: number) => vi.advanceTimersByTime(at - Date.now());
    try {
      const vote = {
        code: "ABCDE", phase: "vote", players: { w: { uid: "a", name: "Ann", look: null, rank: rankView(null) }, b: { uid: "b", name: "Bo", look: null, rank: rankView(null) } },
        versusAt: T - 2500, voteAt: T, voteEndsAt: T + 10_000, picks: { w: null, b: null }, control: null, clock: null, startsAt: null as number | null,
        fen: "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1", moves: [] as string[], sans: [] as string[],
        clocks: { w: 0, b: 0 }, turnAt: T, running: false, firstMoveBy: null as number | null, drawOffer: null, canOffer: { w: false, b: false }, connected: { w: true, b: true }, end: null as DuelEnd | null,
      };
      // The welcome was 1.5 s on its way; the presence after it, nothing.
      const back = (game: typeof vote) => {
        const d = new NetDuel("ABCDE");
        const hear = (m: object, now: number) => (d as unknown as { onMessage(m: object): void }).onMessage({ ...m, now });
        vi.setSystemTime(T);
        until(T + 1500);
        hear({ t: "welcome", you: "w", game, v: 1 }, T);
        until(T + 2000);
        hear({ t: "presence", connected: { w: true, b: true } }, T + 2000);
        return { d, hear };
      };
      // The vote: its times the server's, and it closes with it: a pick after that is never taken.
      const v = back(vote).d;
      expect(v.snapshot()).toMatchObject({ versusAt: T - 2500, voteAt: T, voteEndsAt: T + 10_000 });
      until(T + 10_001);
      expect(v.snapshot()).toMatchObject({ phase: "overlay", startsAt: T + 10_000 + RANKED_1V1.overlayMs + RANKED_1V1.countdownMs });
      v.pick("rapid");
      expect(v.snapshot().picks.w).toBeNull();
      // The countdown and the first move's time.
      expect(back({ ...vote, phase: "overlay", control: "blitz", startsAt: T + 5000 } as typeof vote).d.snapshot().startsAt).toBe(T + 5000);
      expect(back({ ...vote, phase: "play", control: "blitz", firstMoveBy: T + 20_000 } as typeof vote).d.snapshot().firstMoveBy).toBe(T + 20_000);
      // Your clock on your turn: zero as the server's flag falls, and a move's own turn counts from when the server had it.
      const play = { ...vote, phase: "play", control: "bullet", moves: ["e2e4", "e7e5"], sans: ["e4", "e5"], clocks: { w: 5000, b: 60_000 }, turnAt: T, running: true };
      const p = back(play);
      until(T + 5000);
      expect(clockAt(p.d.snapshot(), "w", Date.now())).toBe(0);
      const slow = back(play);
      until(T + 4300);
      slow.hear({ t: "move", uci: "g1f3", san: "Nf3", ply: 2, fen: vote.fen, clocks: { w: 3000, b: 60_000 }, turnAt: T + 3000, running: true, firstMoveBy: null, drawOffer: null, canOffer: { w: false, b: false } }, T + 3000);
      expect(clockAt(slow.d.snapshot(), "b", Date.now())).toBe(58_700);
      // The end: once, the same object at every drawing.
      const over = back({ ...play, phase: "over", running: false, end: { result: "0-1", reason: "timeout", by: "w", at: T - 1000 } } as typeof vote).d;
      expect(over.snapshot().end!.at).toBe(T - 1000);
      expect(over.snapshot().end).toBe(over.snapshot().end);
    } finally {
      vi.useRealTimers();
    }
  });
  it("a turn on screen never gets time back from a message heard late; the page shown again asks for the game afresh (the review of Dec 30)", async () => {
    vi.stubGlobal("location", { protocol: "https:", host: "hunchess.test", search: "" });
    vi.stubGlobal("document", { addEventListener() {}, removeEventListener() {}, visibilityState: "visible" });
    vi.stubGlobal("WebSocket", { OPEN: 1, CONNECTING: 0 });
    vi.resetModules();
    const T = 1_800_000_000_000;
    vi.useFakeTimers({ now: T, toFake: ["Date", "performance", "setTimeout", "clearTimeout", "setInterval", "clearInterval"] });
    try {
      const { NetDuel, clockAt } = await import("../src/duel.ts");
      const side = (uid: string) => ({ uid, name: uid, look: null, rank: rankView(null) });
      const start = () => {
        vi.setSystemTime(T);
        const game = {
          code: "ABCDE", phase: "play", players: { w: side("a"), b: side("b") }, versusAt: null, voteAt: T - 9e4, voteEndsAt: T - 8e4, picks: { w: null, b: null }, control: "rapid", clock: { baseSeconds: 600, incrementSeconds: 0 }, startsAt: T - 7e4,
          fen: "rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2", moves: ["e2e4", "e7e5"], sans: ["e4", "e5"], clocks: { w: 600_000, b: 600_000 }, turnAt: T, running: true, firstMoveBy: null, drawOffer: null, canOffer: { w: true, b: true }, connected: { w: true, b: true }, end: null,
        };
        const d = new NetDuel("ABCDE");
        const sent: string[] = [];
        const link = (d as unknown as { link: { onVisibility(): void } }).link;
        Object.assign(link, { ws: { readyState: 1, send: (m: string) => sent.push(m), close() {} } });
        const hear = (m: object, now: number) => (d as unknown as { onMessage(m: object): void }).onMessage({ ...m, now });
        hear({ t: "welcome", you: "w", game, v: 1 }, T);
        return { d, game, sent, link, hear, clock: () => clockAt(d.snapshot(), "w", Date.now()) };
      };
      const presence = { t: "presence", connected: { w: true, b: false } };
      // Asleep for two minutes on your turn (the wall clock goes on, the page's steady one doesn't), a word queued a second into it.
      const a = start();
      vi.advanceTimersByTime(10_000);
      vi.setSystemTime(Date.now() + 120_000);
      expect(a.clock()).toBe(470_000);
      a.hear(presence, T + 11_000);
      expect(a.clock()).toBe(470_000);
      // Shown again: asked for, and answered with the game as it is.
      a.sent.length = 0;
      a.link.onVisibility();
      expect(a.sent.filter((m) => m.includes('"sync"'))).toHaveLength(1);
      a.hear({ t: "game", game: a.game }, Date.now());
      expect(a.clock()).toBe(470_000);
      // Your opponent's move queued through the sleep gives your clock too much until that answer comes, which puts it right.
      const c = start();
      vi.setSystemTime(T + 120_000);
      const moved = { ...c.game, moves: [...c.game.moves, "g1f3", "b8c6"], sans: [...c.game.sans, "Nf3", "Nc6"], turnAt: T + 1000 };
      c.hear({ t: "game", game: moved }, T + 1000);
      c.hear({ t: "game", game: moved }, T + 120_000);
      expect(c.clock()).toBe(481_000);
      // No sleep, the kept sample over five minutes old: a word 1.5 s late.
      const b = start();
      vi.advanceTimersByTime(301_000);
      b.hear(presence, Date.now() - 1500);
      expect(b.clock()).toBe(299_000);
      for (const x of [a, b, c]) x.d.dispose();
    } finally {
      vi.useRealTimers();
    }
  });

  it("the game comes before its chat (Dec 30): the chat's panel is there at once, greyed until the chat so far has come; back after a drop it stays open; a watcher has none", async () => {
    device();
    vi.stubGlobal("location", { protocol: "https:", host: "hunchess.test", search: "" });
    vi.stubGlobal("document", { addEventListener() {}, removeEventListener() {}, visibilityState: "visible" });
    vi.resetModules();
    const { NetDuel } = await import("../src/duel.ts");
    const state = (await import("../src/account.ts")).account() as { profile: unknown };
    state.profile = { user: { id: "me", name: "Ann", signedIn: true }, chatOn: true };
    const game = { code: "ABCDE", phase: "play", players: { w: { uid: "me", name: "Ann" }, b: { uid: "them", name: "Bo" } }, moves: [], turnAt: 0, end: null };
    const open = (watch: boolean) => {
      const d = new NetDuel("ABCDE", watch);
      const sent: { t: string; text?: string }[] = [];
      Object.assign((d as unknown as { link: object }).link, { ws: { readyState: 1, send: (m: string) => sent.push(JSON.parse(m)), close() {} } });
      return { d, sent, hear: (m: object) => (d as unknown as { onMessage(m: object): void }).onMessage(m) };
    };
    vi.stubGlobal("WebSocket", { OPEN: 1, CONNECTING: 0 });
    const { d, sent, hear } = open(false);
    const said = () => sent.filter((m) => m.t === "chat").length;
    hear({ t: "welcome", you: "w", game });
    expect([d.chat.enabled, d.chat.typeLock()]).toEqual([true, "wait"]);
    expect([d.chat.canSay("good-luck"), d.talk.canSay("good-luck"), d.chat.type("hello"), said()]).toEqual([false, false, false, 0]);
    hear({ t: "chatLog", lines: [], packs: [] });
    expect([d.chat.typeLock(), d.chat.canSay("good-luck"), d.chat.type("hello"), said()]).toEqual([null, true, true, 1]);
    hear({ t: "welcome", you: "w", game });
    expect(d.chat.typeLock(), "back after a drop: a line said now waits on the server").toBeNull();
    d.dispose();
    const w = open(true);
    w.hear({ t: "welcome", you: "w", game, watch: true });
    expect(w.d.chat.enabled).toBe(false);
    w.d.dispose();
    state.profile = null;
  });

  it("the chat's messages go as they are (Nov 25: a typed line went without its text, an empty line the server refused unseen)", async () => {
    const { NetDuel } = await import("../src/duel.ts");
    const sent: unknown[] = [];
    const d = new NetDuel("ABCDE") as unknown as NetDuelInside & { chat: { host: { send(m: unknown): void } } };
    d.send = (m: unknown) => void sent.push(m);
    d.chat.host.send({ t: "chat", say: "", text: "hello", to: "team" });
    d.chat.host.send({ t: "chat", say: "gg", to: "all" });
    d.chat.host.send({ t: "chatPrefs", typed: true });
    d.chat.host.send({ t: "chatPrefs", off: true, muted: ["b"] });
    expect(sent).toEqual([{ t: "chat", say: "", text: "hello" }, { t: "chat", say: "gg" }, { t: "chatPrefs", typed: true }, { t: "chatPrefs", off: true, muted: ["b"] }]);
  });
});

describe("the start (Eric, Dec 13): the vote's result, the countdown, your lines from your pawn", () => {
  it("its steps by the clock: the result for RANKED_1V1.overlayMs, then 5, 4, 3, 2, 1, each a second; the zone a control belongs to", async () => {
    const { duelStartStep, duelResultZone } = await import("../src/components/DuelVote.tsx");
    const close = 10_000;
    const starts = close + RANKED_1V1.overlayMs + RANKED_1V1.countdownMs;
    expect(duelStartStep(close - 1, close, starts)).toEqual({ closed: false, counting: false, secs: null });
    expect(duelStartStep(close, close, starts)).toEqual({ closed: true, counting: false, secs: null });
    expect(duelStartStep(close + RANKED_1V1.overlayMs - 1, close, starts).counting).toBe(false);
    expect(duelStartStep(close + RANKED_1V1.overlayMs, close, starts)).toEqual({ closed: true, counting: true, secs: 5 });
    const secs = [0, 999, 1000, 2500, 3999, 4000, 4999].map((t) => duelStartStep(close + RANKED_1V1.overlayMs + t, close, starts).secs);
    expect(secs).toEqual([5, 5, 4, 3, 2, 1, 1]);
    expect(duelStartStep(starts, close, starts).secs).toBeNull();
    // (The server's start not known yet: the result only.)
    expect(duelStartStep(close + 9000, close, null)).toEqual({ closed: true, counting: false, secs: null });
    // Eric's game: Bullet against Rapid meets on Blitz, the middle zone. Neighbors meet on the slower one's (Dec 28: 3+2 is Blitz, 7+2 Rapid).
    expect(duelResultZone(votedControl("bullet", "rapid"))).toBe("blitz");
    expect(duelResultZone(votedControl("bullet", "blitz"))).toBe("blitz");
    expect(duelResultZone(votedControl("blitz", "rapid"))).toBe("rapid");
    expect(duelResultZone(votedControl("rapid", null))).toBe("rapid");
  });
  it("online, the pawns' lines are the game's chat: the players' own (quick or typed), from the vote's close, never a server line", async () => {
    const { pawnLines } = await import("../src/duel.ts");
    const line = (n: number, from: string, at: number, say: string, text?: string) => ({ n, from, say, ...(text ? { text } : {}), to: "all" as const, team: null, at });
    const lines = [line(1, "w", 900, "gg"), line(2, "w", 1000, "good-luck"), line(3, "b", 1500, "", "hi Ann"), line(4, "server", 1600, "x"), line(5, "b", 1700, "no-such-line")];
    expect(pawnLines(lines, 1000)).toEqual([
      { key: "2", from: "w", text: "Good luck!", at: 1000 },
      { key: "3", from: "b", text: "hi Ann", at: 1500 },
    ]);
  });
});

describe("watching a game from the town (#1027's review, S5)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it("a refused watch (a guest, a full game, one not from the town): its reason on the watch screen, and no more tries; a dropped one tries again", async () => {
    const made: { url: string; onopen?: () => void; onclose?: (e: { code: number; reason: string }) => void }[] = [];
    vi.stubGlobal(
      "WebSocket",
      class {
        static OPEN = 1;
        readyState = 0;
        constructor(readonly url: string) {
          made.push(this as never);
        }
        send() {}
        close() {}
      },
    );
    vi.stubGlobal("location", { protocol: "https:", host: "hunchess.test" });
    vi.stubGlobal("document", { addEventListener() {}, removeEventListener() {}, visibilityState: "visible" });
    const asked = vi.fn(async () => new Response(JSON.stringify({ open: true, phase: "play" })));
    vi.stubGlobal("fetch", asked);
    vi.useFakeTimers();
    const { NetDuel } = await import("../src/duel.ts");
    for (const [code, reason, line] of [
      [4029, "Too many are watching this game.", "Too many are watching this game."],
      [4003, "Make a free account to watch.", "Make a free account to watch."],
      [4003, "", "This game can't be watched."],
    ] as const) {
      const d = new NetDuel("ABCDE", true);
      d.connect();
      const ws = made.at(-1)!;
      expect(ws.url).toBe("wss://hunchess.test/api/1v1/game/ABCDE/ws?watch=1");
      ws.onopen!();
      ws.onclose!({ code, reason });
      expect(d.snapshot().gone).toBe(line);
      const sockets = made.length;
      await vi.advanceTimersByTimeAsync(60_000);
      expect(made.length, `${code}: never tried again`).toBe(sockets);
    }
    expect(asked).not.toHaveBeenCalled();
    // (A watch that dropped for any other reason comes back.)
    const d = new NetDuel("ABCDE", true);
    d.connect();
    made.at(-1)!.onopen!();
    made.at(-1)!.onclose!({ code: 1006, reason: "" });
    await vi.advanceTimersByTimeAsync(1000);
    expect(made.at(-1)!.url).toContain("?watch=1");
    expect(d.snapshot().gone).toBeNull();
    // (Told to update, or refused any other way: said, and never tried again.)
    made.at(-1)!.onopen!();
    made.at(-1)!.onmessage!({ data: JSON.stringify({ t: "error", message: "Reload for the new version.", now: Date.now() }) });
    made.at(-1)!.onclose!({ code: 1008, reason: "" });
    expect(d.snapshot().gone).toBe("Reload for the new version.");
    const sockets = made.length;
    await vi.advanceTimersByTimeAsync(60_000);
    expect(made.length).toBe(sockets);
    d.dispose();
  });
});

/** NetDuel's insides a test drives (its socket's messages, and what it sends). */
interface NetDuelInside {
  onMessage(m: unknown): void;
  send(m: unknown): void;
  move(uci: string): void;
}

describe("a dropped socket and your move waiting on the server (the Dec 17 playtest's F04)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });
  const AFTER_E4_E5 = "rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2";
  /** White to move after 1. e4 e5, the clocks running since `turnAt` (this device's time: no `now` on these messages, so no offset). */
  const play = (turnAt: number, patch: object = {}) => ({
    code: "ABCDE", phase: "play", players: { w: { uid: "a", name: "Ann", look: null, rank: rankView(null) }, b: { uid: "b", name: "Bo", look: null, rank: rankView(null) } },
    versusAt: 0, voteAt: 0, voteEndsAt: 0, picks: { w: null, b: null }, control: "blitz", clock: { baseSeconds: 180, incrementSeconds: 2 }, startsAt: 0,
    fen: AFTER_E4_E5, moves: ["e2e4", "e7e5"], sans: ["e4", "e5"],
    clocks: { w: 60_000, b: 70_000 }, turnAt, running: true, firstMoveBy: null, drawOffer: null, canOffer: { w: true, b: true }, connected: { w: true, b: true }, end: null,
    ...patch,
  });

  it("Accept pressed just after your own move, which lapses their offer, is sent as an accept, never as an offer of yours (Dec 30)", async () => {
    const { NetDuel } = await import("../src/duel.ts");
    const sent: unknown[] = [];
    const d = new NetDuel("ABCDE") as unknown as NetDuelInside & { draw(): void };
    d.send = (m: unknown) => void sent.push(m);
    d.onMessage({ t: "welcome", you: "w", game: play(Date.now(), { drawOffer: "b" }), v: 1 });
    d.move("g1f3");
    d.draw();
    d.onMessage({ t: "draw", drawOffer: null, canOffer: { w: true, b: false } });
    d.draw();
    expect(sent.slice(1)).toEqual([{ t: "draw", accept: true }, { t: "draw" }]);
  });

  it("your move is drawn at once but the server still has you to move: your clock runs on and the board takes no other move; its answer plays it with the server's numbers", async () => {
    const { NetDuel, clockAt, linkShown } = await import("../src/duel.ts");
    const sent: unknown[] = [];
    const d = new NetDuel("ABCDE") as unknown as NetDuelInside & { snapshot(): import("../src/duel.ts").DuelSnapshot };
    d.send = (m: unknown) => void sent.push(m);
    vi.useFakeTimers();
    vi.setSystemTime(1_000_000);
    d.onMessage({ t: "welcome", you: "w", game: play(990_000, { drawOffer: "b" }), v: 1 });
    d.move("g1f3");
    expect(sent).toEqual([{ t: "move", uci: "g1f3", ply: 2 }]);
    let s = d.snapshot();
    // Drawn: the knight on f3, its squares the last move's, Bo's offer lapsed with it (as the server will say).
    expect(s.fen).toBe("rnbqkbnr/pppp1ppp/8/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R b KQkq - 1 2");
    expect(s.lastMove).toBe("g1f3");
    expect(s.drawOffer).toBeNull();
    // Not played: the moves, the turn and the clocks are the server's, so your clock is still the one running (it stopped at the tap before).
    expect(s.moves).toEqual(["e2e4", "e7e5"]);
    expect(s.pending).toEqual({ move: "g1f3", at: 1_000_000 });
    expect(clockAt(s, "w", 1_005_000)).toBe(60_000 - 15_000);
    expect(clockAt(s, "b", 1_005_000)).toBe(70_000);
    // A quick answer shows nothing more; one slower than pendingShowMs shows it waiting ("Sending your move…", the premove color).
    expect(linkShown(s, 1_000_000 + DUEL_LINK.pendingShowMs - 1)).toEqual({ down: false, waiting: false, line: null });
    expect(linkShown(s, 1_000_000 + DUEL_LINK.pendingShowMs)).toEqual({ down: false, waiting: true, line: "Sending your move…" });
    // One move at a time: another before the answer is never sent.
    d.move("b1c3");
    expect(sent).toHaveLength(1);
    // The server's answer: played, with its own clocks (Bo's running from the server's turnAt).
    d.onMessage({ t: "move", ply: 2, uci: "g1f3", san: "Nf3", fen: "rnbqkbnr/pppp1ppp/8/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R b KQkq - 1 2", clocks: { w: 46_000, b: 70_000 }, turnAt: 1_000_300, running: true, firstMoveBy: null, drawOffer: null, canOffer: { w: true, b: true } });
    s = d.snapshot();
    expect(s.pending).toBeUndefined();
    expect(s.moves).toEqual(["e2e4", "e7e5", "g1f3"]);
    expect(s.sans).toEqual(["e4", "e5", "Nf3"]);
    expect(clockAt(s, "w", 1_005_000)).toBe(46_000);
    expect(clockAt(s, "b", 1_005_000)).toBe(70_000 - 4_700);
    expect(linkShown(s, 1_005_000).line).toBeNull();
  });

  it("a refused move puts the board back to the server's game; a game that ends meanwhile drops the waiting move", async () => {
    const { NetDuel } = await import("../src/duel.ts");
    const d = new NetDuel("ABCDE") as unknown as NetDuelInside & { snapshot(): import("../src/duel.ts").DuelSnapshot };
    d.send = () => undefined;
    d.onMessage({ t: "welcome", you: "w", game: play(Date.now()), v: 1 });
    d.move("g1f3");
    expect(d.snapshot().lastMove).toBe("g1f3");
    d.onMessage({ t: "moveNo", reason: "late", game: play(Date.now()) });
    expect(d.snapshot()).toMatchObject({ fen: AFTER_E4_E5, lastMove: "e7e5", moves: ["e2e4", "e7e5"] });
    expect(d.snapshot().pending).toBeUndefined();
    d.move("g1f3");
    // (White flagged before the move reached the server.)
    d.onMessage({ t: "game", game: play(Date.now(), { phase: "over", running: false, end: { result: "0-1", reason: "timeout", by: "w", at: Date.now() } }) });
    expect(d.snapshot()).toMatchObject({ fen: AFTER_E4_E5, lastMove: "e7e5" });
    expect(d.snapshot().pending).toBeUndefined();
  });

  it("a dropped socket says \"Reconnecting…\" at once; a move made meanwhile waits, drawn as waiting; back, it goes on the new socket; the tries again are at most reconnectMaxMs apart", async () => {
    type Sock = { url: string; readyState: number; sent: unknown[]; onopen?: () => void; onmessage?: (e: { data: string }) => void; onclose?: (e: { code: number; reason: string }) => void };
    const made: Sock[] = [];
    vi.stubGlobal(
      "WebSocket",
      class {
        static OPEN = 1;
        readyState = 0;
        sent: unknown[] = [];
        constructor(readonly url: string) {
          made.push(this as never);
        }
        send(m: string) {
          this.sent.push(JSON.parse(m));
        }
        close() {}
      },
    );
    vi.stubGlobal("location", { protocol: "https:", host: "hunchess.test" });
    vi.stubGlobal("document", { addEventListener() {}, removeEventListener() {}, visibilityState: "visible" });
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ open: true, phase: "play" }))));
    vi.useFakeTimers();
    vi.setSystemTime(1_000_000);
    const { NetDuel, linkShown } = await import("../src/duel.ts");
    const d = new NetDuel("ABCDE");
    const open = (ws: Sock, moves: string[] = ["e2e4", "e7e5"]) => {
      ws.readyState = 1;
      ws.onopen!();
      ws.onmessage!({ data: JSON.stringify({ t: "welcome", you: "w", game: play(990_000, { moves, fen: AFTER_E4_E5 }), v: 1 }) });
    };
    d.connect();
    // (Before the first welcome: the stage, not "Reconnecting…".)
    expect(d.snapshot().reconnecting).toBeUndefined();
    open(made[0]!);
    expect(d.snapshot().reconnecting).toBeUndefined();
    // Dropped: said at once, nothing else changed.
    made[0]!.readyState = 3;
    made[0]!.onclose!({ code: 1006, reason: "" });
    expect(d.snapshot().reconnecting).toBe(true);
    expect(linkShown(d.snapshot(), Date.now())).toEqual({ down: true, waiting: false, line: "Reconnecting…" });
    // A move made while cut off: drawn as waiting at once (not after pendingShowMs), never sent to the closed socket.
    d.move("g1f3");
    expect(made[0]!.sent).toEqual([{ t: "hello", v: 1 }]);
    expect(linkShown(d.snapshot(), Date.now())).toEqual({ down: true, waiting: true, line: "Reconnecting…" });
    // Back (0.5 s later): the hello, then the move again on the new socket, and no more "Reconnecting…".
    await vi.advanceTimersByTimeAsync(500);
    expect(made).toHaveLength(2);
    open(made[1]!);
    expect(made[1]!.sent).toEqual([{ t: "hello", v: 1 }, { t: "move", uci: "g1f3", ply: 2 }]);
    expect(d.snapshot().reconnecting).toBeUndefined();
    expect(d.snapshot().pending?.move).toBe("g1f3");
    // Down for longer (each try refused before it opens: the game asked about, then tried again): the tries never wait more than
    // reconnectMaxMs for the first quickTries (the other modes: MATCH_LINK.quickTries).
    let at = Date.now();
    for (let i = 0; i < DUEL_LINK.quickTries - 2; i++) {
      made.at(-1)!.onclose!({ code: 1006, reason: "" });
      const n = made.length;
      await vi.advanceTimersByTimeAsync(DUEL_LINK.reconnectMaxMs);
      expect(made.length, `try ${i + 2} within reconnectMaxMs`).toBe(n + 1);
      expect(Date.now() - at).toBeLessThanOrEqual(DUEL_LINK.reconnectMaxMs);
      at = Date.now();
    }
    expect(d.snapshot().reconnecting).toBe(true);
    // Refused for minutes (a server turning everyone away; Dec 22): the tries come further apart, at most MATCH_LINK.slowMs.
    const before = made.length;
    for (let i = 0; i < 3000; i++) {
      const ws = made.at(-1)!;
      if (ws.readyState === 0) {
        ws.readyState = 3;
        ws.onclose!({ code: 1006, reason: "" });
      }
      await vi.advanceTimersByTimeAsync(100);
    }
    expect(made.length - before).toBeLessThan(90);
    expect(made.length - before).toBeGreaterThan(40);
    // Back after the move was played meanwhile (it reached the server before the drop): nothing sent again, nothing waiting.
    open(made.at(-1)!, ["e2e4", "e7e5", "g1f3"]);
    expect(made.at(-1)!.sent).toEqual([{ t: "hello", v: 1 }]);
    expect(d.snapshot().pending).toBeUndefined();
    // Over: nothing shown about the link.
    expect(linkShown({ reconnecting: true, pending: { move: "g1f3", at: 0 }, end: { result: "1-0", reason: "resign", by: "b", at: 0 } }, Date.now())).toEqual({ down: false, waiting: false, line: null });
    d.dispose();
  });

  it("a silent socket (open, nothing getting through; Dec 18): pinged while linked and shown; one ping unanswered for deadAfterMs drops it and reconnects; back on the page, a ping at once and never a second socket", async () => {
    type Sock = { url: string; readyState: number; sent: string[]; closed: number; onopen: (() => void) | null; onmessage: ((e: { data: string }) => void) | null; onclose: ((e: { code: number; reason: string }) => void) | null };
    const made: Sock[] = [];
    vi.stubGlobal(
      "WebSocket",
      class {
        static OPEN = 1;
        readyState = 0;
        sent: string[] = [];
        closed = 0;
        constructor(readonly url: string) {
          made.push(this as never);
        }
        send(m: string) {
          this.sent.push(m);
        }
        close() {
          this.closed++;
        }
      },
    );
    let onVisible: (() => void) | null = null;
    const doc = { visibilityState: "visible", addEventListener: (_: string, f: () => void) => void (onVisible = f), removeEventListener() {} };
    vi.stubGlobal("location", { protocol: "https:", host: "hunchess.test" });
    vi.stubGlobal("document", doc);
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ open: true, phase: "play" }))));
    vi.useFakeTimers();
    vi.setSystemTime(1_000_000);
    const { NetDuel } = await import("../src/duel.ts");
    const d = new NetDuel("ABCDE");
    const open = (ws: Sock) => {
      ws.readyState = 1;
      ws.onopen!();
      ws.onmessage!({ data: JSON.stringify({ t: "welcome", you: "w", game: play(990_000), v: 1 }) });
    };
    const pings = (ws: Sock) => ws.sent.filter((m) => m === DUEL_PING).length;
    const { pingEveryMs, deadAfterMs } = DUEL_LINK;
    d.connect();
    // Before the welcome: no pings.
    await vi.advanceTimersByTimeAsync(pingEveryMs * 2);
    expect(pings(made[0]!)).toBe(0);
    open(made[0]!);
    // Linked: a ping each pingEveryMs while each is answered (its pong, or anything else heard).
    await vi.advanceTimersByTimeAsync(pingEveryMs);
    expect(pings(made[0]!)).toBe(1);
    made[0]!.onmessage!({ data: DUEL_PONG });
    await vi.advanceTimersByTimeAsync(pingEveryMs);
    expect(pings(made[0]!)).toBe(2);
    made[0]!.onmessage!({ data: JSON.stringify({ t: "presence", connected: { w: true, b: true } }) });
    await vi.advanceTimersByTimeAsync(pingEveryMs);
    expect(pings(made[0]!)).toBe(3);
    // Silent from here. No second ping while one waits, still linked; deadAfterMs after the ping, dropped: closed, its handlers off (its
    // late close is never read), "Reconnecting…", and a new socket.
    await vi.advanceTimersByTimeAsync(deadAfterMs - pingEveryMs);
    expect(pings(made[0]!)).toBe(3);
    expect(d.snapshot().reconnecting).toBeUndefined();
    await vi.advanceTimersByTimeAsync(pingEveryMs);
    expect(d.snapshot().reconnecting).toBe(true);
    expect(made[0]).toMatchObject({ closed: 1, onclose: null, onmessage: null });
    await vi.advanceTimersByTimeAsync(500);
    expect(made).toHaveLength(2);
    open(made[1]!);
    expect(d.snapshot().reconnecting).toBeUndefined();
    // A move sends a ping with it (none waiting), so a link that dies with it is found deadAfterMs after the move.
    (d as unknown as NetDuelInside).move("g1f3");
    expect(made[1]!.sent.slice(-2)).toEqual([JSON.stringify({ t: "move", uci: "g1f3", ply: 2 }), DUEL_PING]);
    made[1]!.onmessage!({ data: DUEL_PONG });
    // (And the move answered: one that isn't reconnects after answerMs, Dec 30; duel-drops.test.ts.)
    made[1]!.onmessage!({ data: JSON.stringify({ t: "move", ply: 2, uci: "g1f3", san: "Nf3", fen: "rnbqkbnr/pppp1ppp/8/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R b KQkq - 1 2", clocks: { w: 46_000, b: 70_000 }, turnAt: Date.now(), running: true, firstMoveBy: null, drawOffer: null, canOffer: { w: true, b: true } }) });
    // Hidden: no pings (timers are slowed then), however long.
    doc.visibilityState = "hidden";
    onVisible!();
    const before = pings(made[1]!);
    await vi.advanceTimersByTimeAsync(deadAfterMs * 3);
    expect(pings(made[1]!)).toBe(before);
    expect(d.snapshot().reconnecting).toBeUndefined();
    // Back on the page: a ping at once (a phone's socket is often dead after it slept), and no second socket (before Dec 18, a reconnect's
    // spent timer opened one beside the live one at every return to the page).
    doc.visibilityState = "visible";
    onVisible!();
    expect(pings(made[1]!)).toBe(before + 1);
    expect(made).toHaveLength(2);
    // Gone: no more pings.
    d.dispose();
    await vi.advanceTimersByTimeAsync(pingEveryMs * 3);
    expect(pings(made[1]!)).toBe(before + 1);
  });

  it("back on the page with the socket gone (Dec 31): a quick reconnect never says \"Reconnecting…\", a slower one says it from WAKE.quietMs on", async () => {
    type Sock = { readyState: number; onopen: () => void; onmessage: (e: { data: string }) => void; onclose: (e: { code: number }) => void };
    const made: Sock[] = [];
    vi.stubGlobal(
      "WebSocket",
      class {
        static OPEN = 1;
        readyState = 0;
        constructor() {
          made.push(this as never);
        }
        send() {}
        close() {}
      },
    );
    const seen = new Set<() => void>();
    const doc = { visibilityState: "visible", addEventListener: (_: string, f: () => void) => void seen.add(f), removeEventListener() {} };
    vi.stubGlobal("location", { protocol: "https:", host: "hunchess.test" });
    vi.stubGlobal("document", doc);
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ open: true, phase: "play" }))));
    vi.useFakeTimers({ now: 1_000_000, toFake: ["Date", "performance", "setTimeout", "clearTimeout", "setInterval", "clearInterval"] });
    const { NetDuel } = await import("../src/duel.ts");
    const d = new NetDuel("ABCDE");
    const open = (ws: Sock) => {
      ws.readyState = 1;
      ws.onopen();
      ws.onmessage({ data: JSON.stringify({ t: "welcome", you: "w", game: play(990_000), v: 1 }) });
    };
    const turn = (to: "hidden" | "visible") => {
      doc.visibilityState = to;
      for (const f of seen) f();
    };
    const said: boolean[] = [];
    d.subscribe(() => said.push(!!d.snapshot().reconnecting));
    d.connect();
    open(made[0]!);
    for (const quick of [true, false]) {
      turn("hidden");
      made.at(-1)!.onclose({ code: 1006 });
      const n = made.length;
      said.length = 0;
      turn("visible");
      expect(made.length, "tried again at once").toBe(n + 1);
      expect(d.snapshot().reconnecting).toBeUndefined();
      await vi.advanceTimersByTimeAsync(quick ? 400 : WAKE.quietMs + 50);
      expect(!!d.snapshot().reconnecting).toBe(!quick);
      expect(said.includes(true), "the screen is drawn again to say it").toBe(!quick);
      open(made.at(-1)!);
      expect(d.snapshot().reconnecting).toBeUndefined();
    }
    d.dispose();
  });

  it("the shared link (Dec 21, link.ts): every match's drop is known at once, the waits differ, and back online it tries at once, not at the end of a wait", async () => {
    type Sock = { readyState: number; sent: string[]; onopen: (() => void) | null; onmessage: ((e: { data: string }) => void) | null; onclose: ((e: { code: number }) => void) | null };
    const made: Sock[] = [];
    vi.stubGlobal(
      "WebSocket",
      class {
        static CONNECTING = 0;
        static OPEN = 1;
        readyState = 0;
        sent: string[] = [];
        constructor() {
          made.push(this as never);
        }
        send(m: string) {
          this.sent.push(m);
        }
        close() {}
      },
    );
    const on: Record<string, () => void> = {};
    vi.stubGlobal("addEventListener", (t: string, f: () => void) => void (on[t] = f));
    vi.stubGlobal("removeEventListener", (t: string) => void delete on[t]);
    vi.stubGlobal("location", { protocol: "https:", host: "hunchess.test" });
    vi.stubGlobal("document", { addEventListener: (t: string, f: () => void) => void (on[t] = f), removeEventListener() {}, visibilityState: "visible" });
    vi.stubGlobal("matchMedia", () => ({ matches: false }));
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ open: true }))));
    vi.useFakeTimers();
    vi.setSystemTime(1_000_000);
    const kept = new Map<string, string>();
    vi.stubGlobal("localStorage", { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v), removeItem: (k: string) => void kept.delete(k) });
    const { NetMatch } = await import("../src/net.ts");
    const { SquadsClient } = await import("../src/squads.ts");
    for (const [name, m, welcome] of [
      ["50 v 50", new NetMatch("ABCDE", "Ann", async () => []), { t: "welcome", playerId: "p1", token: "t", code: "ABCDE" }],
      ["Squads", new SquadsClient("ABCDE"), { t: "welcome", v: 7, playerId: "p1", token: "t", code: "ABCDE", test: false }],
    ] as const) {
      made.length = 0;
      const open = (ws: Sock) => {
        ws.readyState = 1;
        ws.onopen!();
        ws.onmessage!({ data: JSON.stringify({ ...welcome, now: Date.now() }) });
      };
      m.connect();
      expect(m.reconnecting, name).toBe(false);
      open(made[0]!);
      // The browser says it's offline: said at once, and the socket put down.
      on.offline!();
      expect(m.reconnecting, name).toBe(true);
      // The tries go on, each refused before it opens.
      for (let i = 0; i < 4; i++) {
        await vi.advanceTimersByTimeAsync(DUEL_LINK.reconnectMaxMs);
        made.at(-1)!.onclose!({ code: 1006 });
        await vi.advanceTimersByTimeAsync(0);
      }
      // Back online: a new socket now, before any time passes.
      const n = made.length;
      on.online!();
      expect(made.length, name).toBe(n + 1);
      open(made.at(-1)!);
      expect(m.reconnecting, name).toBe(false);
      // Silent (nothing answers its ping): dropped, as the 1 v 1's.
      await vi.advanceTimersByTimeAsync(DUEL_LINK.pingEveryMs * 2 + DUEL_LINK.deadAfterMs);
      expect(made[n]!.sent, name).toContain(DUEL_PING);
      expect(m.reconnecting, name).toBe(true);
      // A try that opens and is never welcomed (its hello lost) is given up as one stuck opening is.
      const hung = made.at(-1)!;
      expect(hung, name).not.toBe(made[n]);
      hung.readyState = 1;
      hung.onopen!();
      await vi.advanceTimersByTimeAsync(DUEL_LINK.deadAfterMs + DUEL_LINK.pingEveryMs * 2 + DUEL_LINK.reconnectMaxMs);
      expect(made.at(-1), name).not.toBe(hung);
      // Back in the app with a try stuck (it began as the phone slept): a new one now, not once it's given up.
      await vi.advanceTimersByTimeAsync(DUEL_LINK.reconnectMaxMs);
      const stuck = made.length;
      on.visibilitychange!();
      expect(made.length, name).toBe(stuck + 1);
      // Tries that open only to be closed wait longer each time, as ones that never open do (it was about 150 a minute).
      const before = made.length;
      for (let i = 0; i < 600; i++) {
        const ws = made.at(-1)!;
        if (ws.readyState === 0 && ws.onopen) {
          ws.readyState = 1;
          ws.onopen!();
          ws.readyState = 3;
          ws.onclose!({ code: 1008 });
        }
        await vi.advanceTimersByTimeAsync(100);
      }
      expect(made.length - before, name).toBeLessThan(30);
      // Refused as it comes back: over, never "Reconnecting…" for good.
      if (m instanceof SquadsClient) {
        on.online!();
        const ws = made.at(-1)!;
        ws.readyState = 1;
        ws.onopen!();
        expect(m.reconnecting).toBe(true);
        ws.onmessage!({ data: JSON.stringify({ t: "error", message: "No way back in.", now: Date.now() }) });
        expect(m.gone).toBe("No way back in.");
        // (The seat is kept, so a reload can still return to it.)
        expect(kept.get("brc.squads.current")).toBe("ABCDE");
        expect([...kept.values()]).toContain("t");
        expect(m.reconnecting).toBe(false);
        const n = made.length;
        await vi.advanceTimersByTimeAsync(60_000);
        expect(made.length).toBe(n);
      }
      m.dispose();
      expect(m.reconnecting, name).toBe(false);
    }
    // (Two drops in the same moment don't try again in the same moment.)
    const waits = new Set<number>();
    const timer = vi.spyOn(globalThis, "setTimeout");
    for (let i = 0; i < 8; i++) {
      const m = new NetMatch("ABCDE", "Ann", async () => []);
      m.connect();
      made.at(-1)!.readyState = 1;
      made.at(-1)!.onopen!();
      timer.mockClear();
      made.at(-1)!.onclose!({ code: 1006 });
      waits.add(timer.mock.calls.at(-1)![1] as number);
      m.dispose();
    }
    expect(waits.size).toBeGreaterThan(4);
    for (const w of waits) expect(w).toBeLessThanOrEqual(500);
  });
});

describe("a room's status that doesn't say (Dec 22, the review of #1630)", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("a passing 429, 500 or 503, or a page in place of an answer, is \"can't tell\" in every mode, never \"it's over\"; the room's own word is heard", async () => {
    const { duelStatus } = await import("../src/duel.ts");
    const { lobbyStatus } = await import("../src/net.ts");
    const { partyStatus, squadsStatus } = await import("../src/squads.ts");
    let answer = () => new Response("");
    const asked = vi.fn(async (_: string, _init?: RequestInit) => answer());
    vi.stubGlobal("fetch", asked);
    const all = () => Promise.all([duelStatus("ABCDE"), lobbyStatus("ABCDE"), squadsStatus("ABCDE"), partyStatus("ABCDE", "tower")]);
    for (const [status, body] of [[429, '{"message":"Too many","retryMs":900}'], [500, "{}"], [503, '{"message":"Busy"}'], [404, '{"message":"Not found"}'], [200, "{}"], [200, "<html>"]] as const) {
      answer = () => new Response(body, { status });
      expect(await all(), `${status} ${body}`).toEqual([null, null, null, null]);
    }
    answer = () => new Response('{"open":false,"message":"Over."}', { status: 404 });
    expect((await all()).map((s) => (typeof s === "object" ? s?.open : s))).toEqual([false, false, false, false]);
    // (Each gives up on a server that never answers.)
    for (const [url, init] of asked.mock.calls) expect(init?.signal, url).toBeInstanceOf(AbortSignal);
    answer = () => new Response('{"open":true}');
    expect((await all()).map((s) => (typeof s === "object" ? s?.open : s))).toEqual([true, true, true, true]);
  });

  it("a party's tries that open only to be closed wait longer each time, until a welcome", async () => {
    const made: { readyState: number; onopen: () => void; onclose: () => void; onmessage: (e: { data: string }) => void }[] = [];
    vi.stubGlobal(
      "WebSocket",
      class {
        static OPEN = 1;
        readyState = 0;
        constructor() {
          made.push(this as never);
        }
        send() {}
        close() {}
      },
    );
    vi.stubGlobal("location", { protocol: "https:", host: "hunchess.test" });
    vi.stubGlobal("matchMedia", () => ({ matches: false }));
    vi.stubGlobal("document", { addEventListener() {}, removeEventListener() {}, visibilityState: "visible" });
    vi.useFakeTimers();
    const { PartyClient } = await import("../src/squads.ts");
    const p = new PartyClient("ABCDE", () => {}, "tower");
    p.connect();
    made[0]!.onopen();
    made[0]!.onmessage({ data: JSON.stringify({ t: "welcome", memberId: "m1", token: "t", now: Date.now() }) });
    // (`live`, Dec 24: its card says "Connecting…" while the connection is down.)
    expect(p.live).toBe(true);
    for (let i = 0; i < 600; i++) {
      const ws = made.at(-1)!;
      if (ws.readyState === 0) {
        ws.readyState = 1;
        ws.onopen();
        ws.readyState = 3;
        ws.onclose();
      }
      await vi.advanceTimersByTimeAsync(100);
    }
    expect(made.length).toBeLessThan(25);
    expect([p.live, p.down], "down, and turned away at every hello since").toEqual([false, true]);
    p.close();
    // (Each wait is partly random: a restart doesn't bring every party back at the same moment.)
    for (const [r, ms] of [[0, 250], [0.999, 499]] as const) {
      vi.spyOn(Math, "random").mockReturnValue(r);
      const q = new PartyClient("ABCDE", () => {}, "tower");
      q.connect();
      const ws = made.at(-1)!;
      const n = made.length;
      ws.onopen();
      ws.onclose();
      await vi.advanceTimersByTimeAsync(ms - 2);
      expect(made.length, `random ${r}`).toBe(n);
      await vi.advanceTimersByTimeAsync(4);
      expect(made.length, `random ${r}`).toBe(n + 1);
      q.close();
    }
  });
});

describe("the 1 v 1 screens' words and clocks", () => {
  it("a clock runs only for the side to move, once the clocks run", async () => {
    const { clockAt } = await import("../src/duel.ts");
    const s = { clocks: { w: 60_000, b: 50_000 }, turnAt: 1000, running: true, moves: ["e2e4", "e7e5"] };
    expect(clockAt(s, "w", 11_000)).toBe(50_000);
    expect(clockAt(s, "b", 11_000)).toBe(50_000);
    expect(clockAt({ ...s, running: false }, "w", 11_000)).toBe(60_000);
    expect(clockAt(s, "w", 100_000)).toBe(0);
  });

  it("the result card: who won, and why (a sentence of its own, by name), from your side", async () => {
    const { resultReason, resultTitle } = await import("../src/screens/Duel.tsx");
    const end = (patch: Partial<DuelEnd>): DuelEnd => ({ result: "1-0", reason: "checkmate", by: "b", at: 0, ...patch });
    expect(resultTitle(end({}), "w")).toBe("You won");
    expect(resultTitle(end({}), "b")).toBe("You lost");
    expect(resultTitle(end({ result: "1/2-1/2", reason: "repetition" }), "b")).toBe("Draw");
    expect(resultTitle(end({ result: "aborted", reason: "no_first_move" }), "w")).toBe("Game aborted");
    expect(resultReason(end({}), "w", "Bob")).toBe("Checkmate.");
    expect(resultReason(end({ reason: "resign" }), "w", "Bob")).toBe("Bob resigned.");
    expect(resultReason(end({ reason: "timeout", by: "w", result: "0-1" }), "w", "Bob")).toBe("You ran out of time.");
    expect(resultReason(end({ reason: "timeout_vs_insufficient", by: "b", result: "1/2-1/2" }), "w", "Bob")).toBe("Bob ran out of time, but you couldn't checkmate.");
    expect(resultReason(end({ reason: "timeout_vs_insufficient", by: "w", result: "1/2-1/2" }), "w", "Bob")).toBe("You ran out of time, but Bob couldn't checkmate.");
    expect(resultReason(end({ reason: "agreement", by: null, result: "1/2-1/2" }), "w", "Bob")).toBe("Draw agreed.");
    // Every reason a sentence: never run into the headline.
    for (const reason of ["checkmate", "resign", "timeout", "timeout_vs_insufficient", "stalemate", "repetition", "fifty_moves", "insufficient_material", "agreement", "abort", "no_first_move", "no_show"] as const)
      expect(resultReason(end({ reason }), "w", "Bob")).toMatch(/^[A-Z0-9].*\.$/);
    // (Ranked's leave rules, L1: the words follow who the room charged (`left`). Your own dodge: no "No rank change." (the rank
    // line under it says what it cost); the other player's: "No rank change." for you.)
    const aborted = (reason: DuelEnd["reason"], by: "w" | "b" | null) => end({ reason, by, result: "aborted" });
    expect(resultReason(aborted("no_first_move", "w"), "w", "Bob", { w: "dodge" })).toBe("Your first move didn't come in time.");
    expect(resultReason(aborted("no_first_move", "w"), "b", "Ann", { w: "dodge" })).toBe("Ann's first move didn't come in time. No rank change.");
    expect(resultReason(aborted("abort", "w"), "w", "Bob", { w: "dodge" })).toBe("You left before the first moves.");
    expect(resultReason(aborted("abort", "w"), "b", "Ann", { w: "dodge" })).toBe("Ann left before the first moves. No rank change.");
    // You pressed Abort after Bob had been gone past the grace: Bob's dodge, not yours (and the other way round).
    expect(resultReason(aborted("abort", "w"), "w", "Bob", { b: "dodge" })).toBe("Bob left before the first moves. No rank change.");
    expect(resultReason(aborted("abort", "w"), "b", "Ann", { b: "dodge" })).toBe("You left before the first moves.");
    // Your first move was due, but Bob had gone: his.
    expect(resultReason(aborted("no_first_move", "w"), "w", "Bob", { b: "dodge" })).toBe("Bob left before the first moves. No rank change.");
    // Nobody charged (both gone, or the queue's Cancel before you could see it), or the recording came back without a charge
    // (the kill switch): "No rank change." for both.
    expect(resultReason(aborted("abort", "w"), "w", "Bob", {})).toBe("You left before the first moves. No rank change.");
    expect(resultReason(aborted("abort", "w"), "w", "Bob", { w: "dodge" }, { change: null, coins: 0 })).toBe("You left before the first moves. No rank change.");
    expect(resultReason(aborted("abort", "w"), "w", "Bob", { w: "dodge" }, { change: null, coins: 0, conduct: { kind: "dodge", rp: 10 } })).toBe("You left before the first moves.");
    // A no-show: to the one who came, and to the one who didn't (coming late).
    expect(resultReason(aborted("no_show", "b"), "w", "Bob", { b: "dodge" })).toBe("Your opponent didn't arrive. No rank change.");
    expect(resultReason(aborted("no_show", "b"), "b", "Ann", { b: "dodge" })).toBe("You didn't arrive in time.");
    expect(resultReason(aborted("no_show", null), "w", "Bob", {})).toBe("Your opponent didn't arrive. No rank change.");
    // A bot's game (no `left`): "No rank change." either way.
    expect(resultReason(aborted("abort", "w"), "w", "Bot")).toBe("You left before the first moves. No rank change.");
  }, 20_000);

  it("the home screen's label: your rank from your profile (placements before any game), nothing before it loads", async () => {
    device();
    vi.resetModules();
    const acc = await import("../src/account.ts");
    const { ranked1v1Label } = await import("../src/ranked.ts");
    expect(ranked1v1Label()).toBeNull();
    const state = acc.account() as { profile: unknown };
    state.profile = { user: { id: "u", name: "Ann" }, ranked1v1: { rank: rankView({ games: 9, ladder: 1245 }), games: 9, wins: 5, losses: 4, draws: 0 } };
    expect(ranked1v1Label()).toBe("Paragon V – 45");
    state.profile = { user: { id: "u", name: "Ann" } };
    expect(ranked1v1Label()).toBe("Placement 0/5");
  });
});
