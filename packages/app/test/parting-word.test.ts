import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DUEL_LINK, LEAVING } from "@chessroyale/core";
import { DUEL_PING } from "@chessroyale/chess/duel";

/**
 * Leaving with no connection (Dec 24, link.ts `partingWord`): Resign or Leave pressed while the match's or party's socket is down is said, as
 * that seat, once there's a way through, though the screen has long gone. And a party's socket is watched as a match's is.
 */

type Sock = { url: string; readyState: number; sent: { t: string; token?: string }[]; raw: string[]; onopen: () => void; onmessage: (e: { data: string }) => void; onclose: (e: { code: number }) => void };
const made: Sock[] = [];
const kept = new Map<string, string>();

beforeEach(() => {
  made.length = 0;
  kept.clear();
  vi.stubGlobal(
    "WebSocket",
    class {
      static CONNECTING = 0;
      static OPEN = 1;
      readyState = 0;
      sent: object[] = [];
      raw: string[] = [];
      constructor(readonly url: string) {
        made.push(this as never);
      }
      send(m: string) {
        this.raw.push(m);
        if (m !== DUEL_PING) this.sent.push(JSON.parse(m));
      }
      close() {
        this.readyState = 3;
      }
    },
  );
  vi.stubGlobal("location", { protocol: "https:", host: "hunchess.test", search: "", origin: "https://hunchess.test" });
  vi.stubGlobal("document", { addEventListener() {}, removeEventListener() {}, querySelector: () => null, visibilityState: "visible" });
  vi.stubGlobal("matchMedia", () => ({ matches: false }));
  vi.stubGlobal("localStorage", { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v), removeItem: (k: string) => void kept.delete(k) });
  vi.stubGlobal("fetch", vi.fn(async () => new Response("{}", { status: 503 })));
  vi.useFakeTimers({ now: 1_000_000 });
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

const open = (ws: Sock, welcome: object) => {
  ws.readyState = 1;
  ws.onopen();
  ws.onmessage({ data: JSON.stringify({ ...welcome, now: Date.now() }) });
};
const cut = (ws: Sock) => {
  ws.readyState = 3;
  ws.onclose({ code: 1006 });
};
/** Every try refused for `ms`: no way through. */
async function noWay(ms: number) {
  for (let t = 0; t < ms; t += 100) {
    for (const ws of made) if (ws.readyState === 0) cut(ws);
    await vi.advanceTimersByTimeAsync(100);
  }
}

describe("leaving with no connection", () => {
  async function cases() {
    const { NetMatch } = await import("../src/net.ts");
    const { SquadsClient, PartyClient } = await import("../src/squads.ts");
    const { NetDuel } = await import("../src/duel.ts");
    const lobby = { t: "welcome", playerId: "p1", token: "tok", code: "ABCDE" };
    const squads = { ...lobby, v: 7, test: false };
    const party = { t: "welcome", memberId: "m1", token: "tok" };
    const side = (uid: string) => ({ uid, name: uid, look: null });
    const duel = { t: "welcome", you: "w", v: 1, game: { code: "ABCDE", phase: "play", players: { w: side("a"), b: side("b") }, picks: { w: null, b: null }, control: "blitz", canOffer: { w: false, b: false }, drawOffer: null, moves: ["e2e4", "e7e5"], turnAt: 0, end: null } };
    return [
      { name: "a 50 v 50's queue", make: () => new NetMatch("ABCDE", "Ann", async () => []), welcome: lobby, go: (m: { leave(): void }) => m.leave(), last: "leave", url: "/api/lobby/ABCDE/ws" },
      { name: "Squads, resigned", make: () => new SquadsClient("ABCDE"), welcome: squads, go: (m: { resign(): void }) => m.resign(), last: "leave", url: "/api/squads/lobby/ABCDE/ws" },
      { name: "Squads, left", make: () => new SquadsClient("ABCDE"), welcome: squads, go: (m: { leave(): void }) => m.leave(), last: "leave", url: "/api/squads/lobby/ABCDE/ws" },
      { name: "a party", make: () => new PartyClient("ABCDE", () => undefined, "crowd"), welcome: party, go: (m: { leave(): void }) => m.leave(), last: "leave", url: "/api/crowd/party/ABCDE/ws" },
      { name: "a 1 v 1, resigned and the screen left", make: () => new NetDuel("ABCDE"), welcome: duel, go: (m: { resign(): void; dispose(): void }) => (m.resign(), m.dispose()), last: "resign", url: "/api/1v1/game/ABCDE/ws" },
    ] as unknown as { name: string; make: () => { connect(): void }; welcome: object; go: (m: unknown) => void; last: string; url: string }[];
  }

  it("is said once there's a way through, as the same seat, and then no more", async () => {
    for (const c of await cases()) {
      made.length = 0;
      const m = c.make();
      m.connect();
      open(made[0]!, c.welcome);
      cut(made[0]!);
      c.go(m);
      await noWay(30_000);
      for (let t = 0; made.at(-1)!.readyState !== 0 && t < 10_000; t += 100) await vi.advanceTimersByTimeAsync(100);
      const ws = made.at(-1)!;
      expect(ws === made[0], `${c.name}: only the dead socket`).toBe(false);
      expect(ws.url, c.name).toBe(`wss://hunchess.test${c.url}`);
      open(ws, c.welcome);
      ws.onmessage({ data: JSON.stringify({ t: "lobby", now: Date.now() }) });
      expect(ws.sent.map((x) => x.t), c.name).toEqual(["hello", c.last]);
      if (c.last === "leave") expect(ws.sent[0]!.token, c.name).toBe("tok");
      const n = made.length;
      await vi.advanceTimersByTimeAsync(LEAVING.awayMs);
      expect(made.length, c.name).toBe(n);
      // (Nothing of the seat is kept again by that welcome.)
      expect([...kept.values()], c.name).not.toContain("tok");
    }
  });

  it("with a connection goes at once, on the same socket; with none for LEAVING.awayMs it stops trying", async () => {
    for (const c of await cases()) {
      made.length = 0;
      const on = c.make();
      on.connect();
      open(made[0]!, c.welcome);
      c.go(on);
      expect(made[0]!.sent.filter((x) => x.t !== "deviceSpeed").map((x) => x.t), c.name).toContain(c.last);
      expect(made, c.name).toHaveLength(1);
      const off = c.make();
      off.connect();
      open(made[1]!, c.welcome);
      cut(made[1]!);
      c.go(off);
      await noWay(LEAVING.awayMs + 1000);
      const n = made.length;
      await noWay(60_000);
      expect(made.length, c.name).toBe(n);
    }
  });
});

describe("a party's socket", () => {
  it("that goes silent (a phone changing networks) is found by its pings and made again", async () => {
    const { PartyClient } = await import("../src/squads.ts");
    const p = new PartyClient("ABCDE", () => undefined, "squads");
    p.connect();
    open(made[0]!, { t: "welcome", memberId: "m1", token: "tok" });
    await vi.advanceTimersByTimeAsync(DUEL_LINK.pingEveryMs);
    expect(made[0]!.raw).toContain(DUEL_PING);
    await vi.advanceTimersByTimeAsync(DUEL_LINK.deadAfterMs + DUEL_LINK.pingEveryMs + 500);
    expect(made).toHaveLength(2);
    open(made[1]!, { t: "welcome", memberId: "m1", token: "tok" });
    expect(made[1]!.sent[0]).toMatchObject({ t: "hello", token: "tok" });
    p.close();
    await vi.advanceTimersByTimeAsync(60_000);
    expect(made).toHaveLength(2);
  });
});
