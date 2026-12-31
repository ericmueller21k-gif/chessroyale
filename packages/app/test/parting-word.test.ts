import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DUEL_LINK, LEAVING, MATCH_LINK } from "@chessroyale/core";
import { DUEL_PING, DUEL_PONG } from "@chessroyale/chess/duel";

/**
 * Leaving with no connection (Dec 24, link.ts `partingWord`): Resign or Leave pressed while the match's or party's socket is down is said, as
 * that seat, once there's a way through, though the screen has long gone. And a party's socket is watched as a match's is.
 */

/** The account on this device. */
const who = vi.hoisted(() => ({ id: "u1" as string | null }));
vi.mock("../src/account.ts", async (real) => {
  const m = await real<typeof import("../src/account.ts")>();
  return { ...m, account: () => ({ ...m.account(), profile: who.id ? { user: { id: who.id } } : null }) };
});

type Sock = { url: string; readyState: number; sent: { t: string; token?: string }[]; raw: string[]; onopen: () => void; onmessage: (e: { data: string }) => void; onclose: (e: { code: number }) => void };
const made: Sock[] = [];
const kept = new Map<string, string>();

beforeEach(() => {
  made.length = 0;
  kept.clear();
  who.id = "u1";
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

  it("Leave is dropped by coming back to the same match or party, before it's said or half way: the seat you're in again is kept", async () => {
    for (const c of (await cases()).filter((x) => x.last === "leave")) for (const halfway of [false, true]) {
      const name = `${c.name}${halfway ? ", its hello out" : ""}`;
      made.length = 0;
      const m = c.make();
      m.connect();
      open(made[0]!, c.welcome);
      cut(made[0]!);
      c.go(m);
      await noWay(5_000);
      for (let t = 0; made.at(-1)!.readyState !== 0 && t < 10_000; t += 100) await vi.advanceTimersByTimeAsync(100);
      const word = made.at(-1)!;
      if (halfway) {
        word.readyState = 1;
        word.onopen();
        expect(word.sent.map((x) => x.t), name).toEqual(["hello"]);
      }
      const back = c.make() as { connect(): void; dispose?(): void; close?(): void };
      back.connect();
      const ws = made.at(-1)!;
      expect(ws, name).not.toBe(word);
      open(ws, c.welcome);
      word.onmessage?.({ data: JSON.stringify({ ...c.welcome, now: Date.now() }) });
      const n = made.length;
      await vi.advanceTimersByTimeAsync(LEAVING.awayMs);
      expect(made.slice(1).flatMap((x) => x.sent.map((y) => y.t)), name).not.toContain(c.last);
      expect(word.readyState, name).toBe(3);
      // (Any socket since is the returned one's own, its pings unanswered here: never a second way in.)
      expect(made.slice(n - 1).filter((x) => x.readyState < 2).length, name).toBeLessThanOrEqual(1);
      (back.dispose ?? back.close)!.call(back);
    }
  });

  it("a Resign isn't dropped by coming back (PLAY goes back into a 1 v 1 still going): you said yes to it", async () => {
    const c = (await cases()).find((x) => x.last === "resign")!;
    const m = c.make();
    m.connect();
    open(made[0]!, c.welcome);
    cut(made[0]!);
    c.go(m);
    await noWay(5_000);
    const back = c.make() as unknown as { connect(): void; dispose(): void };
    back.connect();
    open(made.at(-1)!, c.welcome);
    const mine = made.at(-1)!;
    for (let t = 0; t < 10_000 && !made.some((ws) => ws !== mine && ws.readyState === 0); t += 100) await vi.advanceTimersByTimeAsync(100);
    const word = made.find((ws) => ws !== mine && ws.readyState === 0)!;
    open(word, c.welcome);
    expect(word.sent.map((x) => x.t)).toEqual(["hello", "resign"]);
    back.dispose();
  });

  it("a Leave dropped by coming back is said after all if you back out before you were let in", async () => {
    for (const c of (await cases()).filter((x) => x.last === "leave")) {
      made.length = 0;
      const m = c.make();
      m.connect();
      open(made[0]!, c.welcome);
      cut(made[0]!);
      c.go(m);
      await noWay(5_000);
      // (Twice over: in and out again, with no way through either time.)
      for (let i = 0; i < 2; i++) {
        const back = c.make();
        back.connect();
        await noWay(3_000);
        (back as unknown as { leave(): void }).leave();
      }
      await vi.advanceTimersByTimeAsync(200);
      for (let t = 0; t < 10_000 && made.at(-1)!.readyState !== 0; t += 100) await vi.advanceTimersByTimeAsync(100);
      const tries = made.filter((ws) => ws.readyState === 0);
      expect(tries, c.name).toHaveLength(1);
      open(tries[0]!, c.welcome);
      expect(tries[0]!.sent.map((x) => x.t), c.name).toEqual(["hello", "leave"]);
      expect(tries[0]!.sent[0]!.token, c.name).toBe("tok");
      const n = made.length;
      await vi.advanceTimersByTimeAsync(LEAVING.awayMs);
      expect(made.length, c.name).toBe(n);
    }
  });

  it("isn't dropped by the tries of the match being left, nor by a match or party somewhere else", async () => {
    const { NetMatch } = await import("../src/net.ts");
    const { PartyClient } = await import("../src/squads.ts");
    const [c] = await cases();
    const m = c!.make();
    m.connect();
    open(made[0]!, c!.welcome);
    cut(made[0]!);
    c!.go(m);
    const other = new NetMatch("FGHJK", "Ann", async () => []);
    const party = new PartyClient("ABCDE", () => undefined, "crowd");
    other.connect();
    party.connect();
    for (let t = 0; t < 10_000 && !made.some((ws) => ws !== made[0] && ws.url.endsWith("/api/lobby/ABCDE/ws") && ws.readyState === 0); t += 100) await vi.advanceTimersByTimeAsync(100);
    const ws = made.find((x) => x !== made[0] && x.url.endsWith("/api/lobby/ABCDE/ws") && x.readyState === 0)!;
    open(ws, c!.welcome);
    expect(ws.sent.map((x) => x.t)).toEqual(["hello", "leave"]);
    other.dispose();
    party.close();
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

  it("signing out, or deleting the account, waits till a seat this page only remembers is given up: the session ends after the Leave, or after LEAVING.confirmWaitMs with no way through (Dec 30)", async () => {
    const { beforeSignOut, deleteMyAccount, signOut } = await import("../src/account.ts");
    for (const [name, go, path] of [["sign out", signOut, "/api/auth/logout"], ["delete", deleteMyAccount, "/api/me/delete"]] as const)
      for (const c of (await cases()).filter((x) => x.last === "leave"))
        for (const through of [true, false]) {
          const what = `${name}, ${c.name}, ${through ? "said" : "no way through"}`;
          made.length = 0;
          const asked: string[] = [];
          vi.stubGlobal("fetch", async (url: string) => {
            asked.push(url);
            return Response.json({ message: "No." }, { status: url === path ? 400 : 503 });
          });
          const m = c.make();
          m.connect();
          open(made[0]!, c.welcome);
          cut(made[0]!);
          const off = beforeSignOut(() => c.go(m));
          const done = go().catch(() => undefined);
          await vi.advanceTimersByTimeAsync(500);
          expect(asked, what).not.toContain(path);
          const ws = made.at(-1)!;
          if (through) {
            open(ws, c.welcome);
            expect(ws.sent.map((x) => x.t), what).toEqual(["hello", "leave"]);
            await vi.advanceTimersByTimeAsync(0);
          } else await vi.advanceTimersByTimeAsync(LEAVING.confirmWaitMs - 500);
          expect(asked, what).toContain(path);
          await done;
          off();
          await vi.advanceTimersByTimeAsync(LEAVING.awayMs);
        }
  });

  it("signing out with the page still connected, or nothing remembered, doesn't wait; several remembered seats are said side by side, in one wait; asked twice, it signs out once (Dec 30)", async () => {
    const { beforeSignOut, signOut } = await import("../src/account.ts");
    const asked: string[] = [];
    vi.stubGlobal("fetch", async (url: string) => (asked.push(url), Response.json({ message: "No." }, { status: 400 })));
    const out = () => signOut().catch(() => undefined);
    void out();
    await vi.advanceTimersByTimeAsync(0);
    expect(asked, "nothing remembered").toEqual(["/api/auth/logout"]);
    const all = (await cases()).filter((x) => x.last === "leave");
    for (const c of all) {
      asked.length = made.length = 0;
      const m = c.make();
      m.connect();
      open(made[0]!, c.welcome);
      const off = beforeSignOut(() => c.go(m));
      void out();
      await vi.advanceTimersByTimeAsync(0);
      expect(made[0]!.sent.map((x) => x.t), c.name).toContain("leave");
      expect(asked, c.name).toEqual(["/api/auth/logout"]);
      off();
    }
    asked.length = made.length = 0;
    // (The two that aren't the same seat twice: a 50 v 50's lobby and a party.)
    const offs = [all[0]!, all.at(-1)!].map((c, i) => {
      const m = c.make();
      m.connect();
      open(made[i]!, c.welcome);
      cut(made[i]!);
      return beforeSignOut(() => c.go(m));
    });
    void out();
    void out();
    await vi.advanceTimersByTimeAsync(0);
    expect(made).toHaveLength(4);
    open(made[2]!, all[0]!.welcome);
    await vi.advanceTimersByTimeAsync(0);
    expect(asked).toEqual([]);
    await vi.advanceTimersByTimeAsync(LEAVING.confirmWaitMs);
    expect(asked, "one wait in all, and one sign-out").toEqual(["/api/auth/logout"]);
    offs.forEach((off) => off());
  });

  it("a sign-out or a delete is for the account the page showed as it was asked (Dec 30)", async () => {
    const { beforeSignOut, deleteMyAccount, loadAccount, refreshProfile, signOut } = await import("../src/account.ts");
    const c = (await cases())[0]!;
    let id = "a";
    const asked: string[] = [];
    vi.stubGlobal("fetch", async (url: string) => {
      asked.push(url);
      if (url.startsWith("/api/auth/config")) return Response.json({ accounts: true, google: true, email: true });
      return Response.json({ user: { id, name: id, icon: "", signedIn: true, email: null, google: false }, stats: {}, rating: null, recent: [] });
    });
    await loadAccount();
    for (const go of [signOut, deleteMyAccount]) {
      id = "a";
      await refreshProfile();
      made.length = 0;
      const m = c.make();
      m.connect();
      open(made[0]!, c.welcome);
      cut(made[0]!);
      const off = beforeSignOut(() => c.go(m));
      const end = go().then(() => "done", () => "refused");
      await vi.advanceTimersByTimeAsync(0);
      id = "b";
      await refreshProfile();
      open(made.at(-1)!, c.welcome);
      expect(await end).toBe(go === signOut ? "done" : "refused");
      expect(asked.filter((u) => /logout|delete/.test(u))).toEqual([]);
      off();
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
  it("is live from its welcome to its drop, and says so only once it dropped or its first connection is late", async () => {
    const { PartyClient } = await import("../src/squads.ts");
    const p = new PartyClient("ABCDE", () => undefined, "squads");
    const now = () => ({ live: p.live, down: p.down });
    p.connect();
    await vi.advanceTimersByTimeAsync(MATCH_LINK.lateMs - 100);
    expect(now()).toEqual({ live: false, down: false });
    await vi.advanceTimersByTimeAsync(200);
    expect(now()).toEqual({ live: false, down: true });
    const welcome = { t: "welcome", memberId: "m1", token: "tok" };
    open(made[0]!, welcome);
    expect(now()).toEqual({ live: true, down: false });
    let told = 0;
    p.subscribe(() => told++);
    await vi.advanceTimersByTimeAsync(DUEL_LINK.deadAfterMs + 2 * DUEL_LINK.pingEveryMs);
    expect(now()).toEqual({ live: false, down: true });
    expect(told).toBe(1);
    open(made.at(-1)!, welcome);
    expect(now()).toEqual({ live: true, down: false });
    p.close();
  });
});

describe("a 50 v 50 party on this device (Dec 30)", () => {
  const welcome = { t: "welcome", memberId: "m1", token: "tok" };
  const party = { t: "party", party: { code: "ABCDE", state: "open", leaderId: "m1", members: [{ id: "m1", name: "Ann", connected: true }, { id: "m2", name: "Bo", connected: true }] } };
  const keptNow = () => [...kept.keys()].filter((k) => k.startsWith("brc.crowdparty."));
  const word = (ws: Sock, msg: object) => ws.onmessage({ data: JSON.stringify({ ...msg, now: Date.now() }) });
  const join = async () => {
    const { PartyClient } = await import("../src/squads.ts");
    const p = new PartyClient("ABCDE", () => undefined, "crowd");
    p.connect();
    const ws = made.at(-1)!;
    open(ws, welcome);
    word(ws, party);
    return { p, ws, PartyClient };
  };

  it("its people are remembered while you're in it", async () => {
    const { PartyClient } = await join();
    expect(new PartyClient("ABCDE", () => undefined, "crowd").last).toMatchObject({ me: "m1", party: { members: [{ name: "Ann" }, { name: "Bo" }] } });
  });

  it("and shown to the account that was in it alone: another one on this device never sees its names, nor one not known yet (Dec 30)", async () => {
    const { PartyClient } = await join();
    const [other, unknown] = [new PartyClient("ABCDE", () => undefined, "crowd"), new PartyClient("ABCDE", () => undefined, "crowd")];
    who.id = "u2";
    expect(other.last).toBeNull();
    who.id = null;
    expect(unknown.last).toBeNull();
    // (A reload: its own account is known a moment later.)
    who.id = "u1";
    expect(unknown.last?.party.members).toHaveLength(2);
  });

  it("Find match: greyed from the tap to the party's answer; lost with its connection, it says so and never goes by itself (Dec 30)", async () => {
    const { p, ws } = await join();
    p.queue();
    p.queue();
    expect(ws.sent.filter((x) => x.t === "queue")).toHaveLength(1);
    expect(ws.raw.at(-1), "a ping goes with it, so a dead link is found the sooner").toBe(DUEL_PING);
    // (A friend's news isn't the answer; the search is.)
    word(ws, party);
    expect(p.search).toBe("asked");
    word(ws, { ...party, party: { ...party.party, state: "queueing" } });
    expect(p.search).toBeNull();
    // Back in the party (its last placing still there), again, and the link goes silent.
    const back = { ...party, party: { ...party.party, state: "placed", placed: { lobby: "LBBYA", pass: "x", at: 5 } } };
    word(ws, back);
    p.queue();
    word(ws, back);
    expect(p.search).toBe("asked");
    await vi.advanceTimersByTimeAsync(DUEL_LINK.deadAfterMs + 2 * DUEL_LINK.pingEveryMs);
    // (No answer by MATCH_LINK.answerMs, and then the link found dead: "Connecting…" first, as it's down.)
    expect({ search: p.search, down: p.down }).toEqual({ search: "lost", down: true });
    const again = made.at(-1)!;
    open(again, welcome);
    word(again, back);
    expect(p.search).toBe("lost");
    expect(again.sent.map((x) => x.t)).toEqual(["hello"]);
    // The next tap goes; and one the party did hear before the drop is a search, with nothing to say.
    p.queue();
    expect(again.sent.map((x) => x.t)).toEqual(["hello", "queue"]);
    cut(again);
    expect(p.search).toBe("dropped");
    await vi.advanceTimersByTimeAsync(2_000);
    open(made.at(-1)!, welcome);
    word(made.at(-1)!, { ...party, party: { ...party.party, state: "queueing" } });
    expect(p.search).toBeNull();
    p.close();
  });

  it("Find match with no answer on a healthy link (the party no longer has you): given up in MATCH_LINK.answerMs, and it says so (Dec 30)", async () => {
    const { p, ws } = await join();
    const pong = setInterval(() => ws.onmessage({ data: DUEL_PONG }), 1_000);
    p.queue();
    await vi.advanceTimersByTimeAsync(MATCH_LINK.answerMs - 100);
    expect(p.search).toBe("asked");
    await vi.advanceTimersByTimeAsync(200);
    expect({ search: p.search, live: p.live }).toEqual({ search: "lost", live: true });
    // Its answer after all, late: a search, with nothing more to say.
    word(ws, { ...party, party: { ...party.party, state: "queueing" } });
    await vi.advanceTimersByTimeAsync(MATCH_LINK.answerMs);
    expect(p.search).toBeNull();
    clearInterval(pong);
    p.close();
  });

  it("signing out, here or everywhere, and deleting the account leave its parties first, the connected and the remembered (Dec 30)", async () => {
    const { signOut, deleteMyAccount, refreshProfile } = await import("../src/account.ts");
    for (const [name, out] of [["sign out", () => signOut()], ["everywhere", () => signOut(true)], ["delete", () => deleteMyAccount()]] as const) {
      made.length = 0;
      kept.clear();
      const { p, ws, PartyClient } = await join();
      const placed: string[] = [];
      const tower = new PartyClient("TWRAA", (lobby) => void placed.push(lobby), "tower");
      tower.connect();
      const towerWs = made.at(-1)!;
      open(towerWs, welcome);
      // (A Squads party whose card is closed: only its seat kept.)
      kept.set("brc.party.SQDAA", "sq-tok");
      kept.set("brc.party.current", "SQDAA");
      const said: string[] = [];
      vi.stubGlobal("location", { ...location, replace() {} });
      vi.stubGlobal("fetch", vi.fn(async (url: string) => {
        // (Said before the server is told: the account can still speak.)
        if (/logout|delete/.test(String(url))) said.push(...[ws, towerWs, made.at(-1)!].map((x) => x.sent.at(-1)!.t));
        return new Response(JSON.stringify({ user: /^\/api\/me($|\?)/.test(String(url)) ? { id: "u1", signedIn: true } : { id: "guest" } }), { status: 200, headers: { "content-type": "application/json" } });
      }));
      await refreshProfile();
      const done = out();
      await vi.advanceTimersByTimeAsync(0);
      const squads = made.at(-1)!;
      expect(squads.url, name).toBe("wss://hunchess.test/api/squads/party/SQDAA/ws");
      open(squads, welcome);
      expect(squads.sent.map((x) => [x.t, x.token]), name).toEqual([["hello", "sq-tok"], ["leave", undefined]]);
      await done;
      expect(said, name).toEqual(["leave", "leave", "leave"]);
      expect([p.done, p.left, tower.left], name).toEqual([true, true, true]);
      // The party's search finding a lobby meanwhile takes nobody there.
      word(towerWs, { t: "party", party: { ...party.party, state: "placed", placed: { lobby: "LBBYA", pass: "x", at: 9 } } });
      expect(placed, name).toEqual([]);
      expect([...kept.keys()].filter((k) => /party/.test(k)), name).toEqual([]);
      await vi.advanceTimersByTimeAsync(2_000);
    }
  });

  it("the town's Join on a tower party that never answers says it couldn't be reached, and is out of it (Dec 30)", async () => {
    const { joinTowerPartyAnswer, towerParty } = await import("../src/tower-party.ts");
    const { t } = await import("../src/i18n/index.ts");
    const said = joinTowerPartyAnswer("TWRBB", 5_000);
    await vi.advanceTimersByTimeAsync(5_100);
    expect(await said).toBe(t("tower.partyNoReach"));
    expect(towerParty()).toBeNull();
  });

  it("left: it's forgotten, and the server's word still on its way doesn't bring it back", async () => {
    const { p, ws, PartyClient } = await join();
    p.leave();
    expect(keptNow()).toEqual([]);
    word(ws, welcome);
    word(ws, party);
    expect(keptNow()).toEqual([]);
    expect(new PartyClient("ABCDE", () => undefined, "crowd").last).toBeNull();
  });

  it("the cut grid's rings: your friends in it by account, never you, in the lobby it placed you in and no other", async () => {
    const { crowdMates, rememberCrowdPass } = await import("../src/squads.ts");
    const { ws } = await join();
    word(ws, { ...party, party: { ...party.party, members: [{ id: "m1", uid: "u1", name: "Ann", connected: true }, { id: "m2", uid: "u2", name: "Bo", connected: true }] } });
    expect([...crowdMates("LBBYA")]).toEqual([]);
    rememberCrowdPass("LBBYA", "pass");
    expect([...crowdMates("LBBYA")]).toEqual(["u2"]);
    expect([...crowdMates("LBBYB")]).toEqual([]);
    expect([...crowdMates(undefined)]).toEqual([]);
  });

  it("closed, or turned away: it's forgotten", async () => {
    const a = await join();
    word(a.ws, { t: "closed" });
    expect(keptNow()).toEqual([]);
    const { p } = await join();
    p.close();
    // (Back later: the party's gone, so the server turns this device away.)
    const { PartyClient } = a;
    const again = new PartyClient("ABCDE", () => undefined, "crowd");
    expect(again.last).not.toBeNull();
    again.connect();
    const ws = made.at(-1)!;
    ws.readyState = 1;
    ws.onopen();
    word(ws, { t: "error", message: "That party has closed." });
    expect(keptNow()).toEqual([]);
    expect(again.done).toBe(true);
  });
});

describe("while a sign-out waits for a Leave (Dec 30)", () => {
  const GUEST = { user: { id: "guest", name: "Guest", icon: "", signedIn: false, email: null, google: false }, stats: {}, rating: null, recent: [] };
  const ME = { ...GUEST, user: { ...GUEST.user, id: "me", signedIn: true } };
  const welcome = { t: "welcome", playerId: "p1", token: "tok", code: "ABCDE" };
  /** Signed in, with a seat this page only remembers; the server, whose answers a test may change. */
  async function here() {
    const { beforeSignOut, loadAccount, ...account } = await import("../src/account.ts");
    const { NetMatch } = await import("../src/net.ts");
    const server = { me: ME as object, end: () => Response.json(GUEST), place: () => new Response("{}", { status: 503 }) };
    const ends: { url: string; body: unknown; keepalive?: boolean }[] = [];
    vi.stubGlobal("fetch", async (url: string, init?: RequestInit) => {
      if (url.startsWith("/api/auth/config")) return Response.json({ accounts: true, google: true, email: true });
      if (/logout|delete/.test(url)) return ends.push({ url, body: JSON.parse(String(init!.body)), keepalive: init!.keepalive }), server.end();
      if (url.startsWith("https://")) return server.place();
      const me = await server.me;
      return me instanceof Response ? me.clone() : Response.json(me);
    });
    const listening = new Map<string, Set<() => void>>();
    vi.stubGlobal("addEventListener", (e: string, fn: () => void) => void listening.set(e, (listening.get(e) ?? new Set()).add(fn)));
    vi.stubGlobal("removeEventListener", (e: string, fn: () => void) => void listening.get(e)?.delete(fn));
    vi.stubGlobal("localStorage", new Proxy({} as Record<string, unknown>, {
      get: (_, k) => ({ getItem: (x: string) => kept.get(x) ?? null, setItem: (x: string, v: string) => void kept.set(x, v), removeItem: (x: string) => void kept.delete(x) })[k as string],
      ownKeys: () => [...kept.keys()],
      getOwnPropertyDescriptor: () => ({ enumerable: true, configurable: true }),
    }));
    vi.stubGlobal("location", { ...location, pathname: "/", replace() {} });
    await loadAccount();
    await account.refreshProfile();
    kept.set("brc.lobby.ABCDE", "tok");
    const leavings: (() => void)[] = [() => kept.has("brc.lobby.ABCDE") && new NetMatch("ABCDE", "Ann", async () => []).leave()];
    const off = beforeSignOut(() => leavings.forEach((fn) => fn()));
    const settled = () => vi.advanceTimersByTimeAsync(0);
    return { ...account, NetMatch, server, ends, leavings, off, settled, fire: (e: string) => listening.get(e)?.forEach((fn) => fn()), listening: (e: string) => listening.get(e)?.size ?? 0 };
  }

  it("hidden or closed, the page stops waiting: the sign-out, or the delete, goes at once, and outlives the page", async () => {
    for (const event of ["visibilitychange", "pagehide"])
      for (const what of ["signOut", "deleteMyAccount"] as const) {
        made.length = 0;
        const h = await here();
        void h[what]().catch(() => undefined);
        await h.settled();
        expect(h.ends, `${event}, ${what}`).toEqual([]);
        if (event === "visibilitychange") vi.stubGlobal("document", { ...document, visibilityState: "hidden" });
        h.fire(event);
        await h.settled();
        expect(h.ends, `${event}, ${what}`).toEqual([{ url: what === "signOut" ? "/api/auth/logout" : "/api/me/delete", body: { ...(what === "signOut" ? {} : { confirm: "delete" }), user: "me" }, keepalive: true }]);
        vi.stubGlobal("document", { ...document, visibilityState: "visible" });
        h.off();
        await vi.advanceTimersByTimeAsync(LEAVING.awayMs);
      }
  });

  it("closed while it's still reading whose account is signed in, the sign-out goes at once", async () => {
    const h = await here();
    h.server.me = new Promise(() => {});
    void h.signOut();
    await h.settled();
    expect(h.ends).toEqual([]);
    h.fire("pagehide");
    await h.settled();
    expect(h.ends).toEqual([{ url: "/api/auth/logout", body: { user: "me" }, keepalive: true }]);
    h.off();
  });

  it("hidden while it's still reading that, and back in view after: the read's late answer doesn't show the account signed in again", async () => {
    const h = await here();
    const { account } = await vi.importActual<typeof import("../src/account.ts")>("../src/account.ts");
    let answer!: (me: object) => void;
    h.server.me = new Promise((done) => (answer = done));
    const out = h.signOut();
    await h.settled();
    h.fire("pagehide");
    await out;
    expect(account().profile?.user.id).toBe("guest");
    answer(ME);
    await h.settled();
    expect(account().profile?.user.id).toBe("guest");
    h.off();
  });

  it("the servers can't say whose account is signed in (a 5xx): asked once, and the sign-out, or the delete, goes on; offline or refused, it fails with nothing left", async () => {
    for (const what of ["signOut", "deleteMyAccount"] as const) {
      const url = what === "signOut" ? "/api/auth/logout" : "/api/me/delete";
      for (const body of [{ message: "No." }, { message: "Busy.", busy: true }]) {
        made.length = 0;
        const h = await here();
        h.server.me = Response.json(body, { status: 503 });
        const out = h[what]();
        await h.settled();
        expect(made, `${what}, ${body.message}`).toHaveLength(1);
        open(made[0]!, welcome);
        await out;
        expect(h.ends.map((e) => [e.url, (e.body as { user: string }).user]), `${what}, ${body.message}`).toEqual([[url, "me"]]);
        h.off();
      }
      for (const no of ["offline", "refused"]) {
        made.length = 0;
        const h = await here();
        put();
        h.server.me = no === "refused" ? Response.json({ message: "No." }, { status: 400 }) : Promise.reject(new TypeError("Failed to fetch"));
        await expect(h[what](), `${what}, ${no}`).rejects.toThrow();
        expect([h.ends, made.length, places()], `${what}, ${no}`).toEqual([[], 0, PLACES]);
        h.off();
      }
    }
  });

  it("a game gone into meanwhile is left too, before the session ends", async () => {
    const h = await here();
    void h.signOut();
    await h.settled();
    const next = new h.NetMatch("FGHJK", "Ann", async () => []);
    next.connect();
    open(made[1]!, { ...welcome, code: "FGHJK" });
    h.leavings.push(() => next.leave());
    const { end } = h.server;
    let before: string[] = [];
    h.server.end = () => ((before = made[1]!.sent.map((x) => x.t)), end());
    open(made[0]!, welcome);
    await h.settled();
    expect(h.ends).toHaveLength(1);
    expect(before).toContain("leave");
    h.off();
  });

  it("a lobby that has closed has nobody to tell: no wait, and no more tries", async () => {
    const h = await here();
    h.server.place = () => Response.json({ open: false }, { status: 404 });
    void h.signOut();
    await h.settled();
    cut(made[0]!);
    await h.settled();
    expect(h.ends).toHaveLength(1);
    await vi.advanceTimersByTimeAsync(LEAVING.awayMs);
    expect(made).toHaveLength(1);
    h.off();
  });

  it("Sign out everywhere asked while a plain one waits: everywhere it is, and the next plain one is plain", async () => {
    const h = await here();
    void h.signOut();
    void h.signOut(true);
    await h.settled();
    open(made[0]!, welcome);
    await h.settled();
    expect(h.ends.map((e) => e.url)).toEqual(["/api/auth/logout/everywhere"]);
    h.off();
    await h.refreshProfile();
    await h.signOut();
    expect(h.ends.at(-1)!.url).toBe("/api/auth/logout");
  });

  /** The keys this device goes back to its places by. */
  const places = () => [...kept.keys()].filter((k) => /^brc\.(party\.|current$)/.test(k)).sort();
  const put = () => (kept.set("brc.party.SQDAA", "x"), kept.set("brc.current", "ABCDE"));
  const PLACES = ["brc.current", "brc.party.SQDAA"];
  const failing = () => Response.json({ message: "No." }, { status: 500 });

  it("asked of a page whose account isn't the one signed in: refused with nothing left, said or forgotten; signed out elsewhere, it's done", async () => {
    for (const what of ["signOut", "deleteMyAccount"] as const) {
      made.length = 0;
      const h = await here();
      put();
      h.server.me = { ...ME, user: { ...ME.user, id: "other" } };
      await expect(h[what]()).rejects.toThrow("Another account is signed in.");
      expect([h.ends, made.length, places(), kept.has("brc.lobby.ABCDE")], what).toEqual([[], 0, PLACES, true]);
      h.off();
    }
    const h = await here();
    put();
    h.server.me = GUEST;
    await h.signOut();
    expect([h.ends, places()]).toEqual([[], []]);
    h.off();
  });

  it("the page closed while its request is out: cut off, it looks failed, but nothing is put back; the page still there, it is", async () => {
    for (const [event, want] of [["pagehide", []], [null, PLACES]] as const) {
      made.length = 0;
      const h = await here();
      put();
      let fail!: () => void;
      h.server.end = () => new Promise<Response>((_, no) => (fail = () => no(new TypeError("Load failed")))) as never;
      const out = h.signOut().catch(() => "failed");
      await h.settled();
      open(made[0]!, welcome);
      await h.settled();
      expect(h.ends).toHaveLength(1);
      if (event) h.fire(event);
      fail();
      expect(await out).toBe("failed");
      expect(places(), String(event)).toEqual(want);
      expect(h.listening("pagehide")).toBe(0);
      h.off();
    }
  });

  it("asked again after a sign-out that failed: a Leave still on its way is waited for again, and once in each", async () => {
    const h = await here();
    h.server.end = failing;
    for (let n = 1; n <= 2; n++) {
      const out = h.signOut().catch(() => "failed");
      await h.settled();
      await vi.advanceTimersByTimeAsync(LEAVING.confirmWaitMs - 100);
      expect(h.ends, `sign-out ${n}`).toHaveLength(n - 1);
      await vi.advanceTimersByTimeAsync(200);
      expect(await out).toBe("failed");
      expect(h.ends, `sign-out ${n}`).toHaveLength(n);
    }
    h.off();
  });

  it("the session over by the time it's asked (a 401): it's done, the page reads its account again, and nothing is put back", async () => {
    const h = await here();
    put();
    h.server.end = () => ((h.server.me = GUEST), Response.json({ message: "No account on this device yet." }, { status: 401 }));
    const out = h.signOut();
    await h.settled();
    open(made[0]!, welcome);
    await out;
    const { account } = await vi.importActual<typeof import("../src/account.ts")>("../src/account.ts");
    expect(h.ends).toHaveLength(1);
    expect([account().profile?.user.id, places()]).toEqual(["guest", []]);
    h.off();
  });

  it("a password or an email is for the account its card opened for: refused, the page reads its account again", async () => {
    const h = await here();
    const sent: unknown[] = [];
    const real = globalThis.fetch;
    vi.stubGlobal("fetch", async (url: string, init?: RequestInit) => {
      if (!/me\/(password|email)/.test(url)) return real(url, init);
      sent.push([url, JSON.parse(String(init!.body))]);
      return Response.json({ message: "Another account is signed in." }, { status: 409 });
    });
    h.server.me = { ...ME, user: { ...ME.user, id: "other" } };
    const { account } = await vi.importActual<typeof import("../src/account.ts")>("../src/account.ts");
    await expect(h.savePassword("me", "nine quiet harbors", null)).rejects.toThrow("Another account is signed in.");
    expect(account().profile?.user.id).toBe("other");
    await expect(h.confirmEmail("me", "a@example.com", "123456", null)).rejects.toThrow("Another account is signed in.");
    expect(sent).toEqual([["/api/me/password", { password: "nine quiet harbors", user: "me" }], ["/api/me/email", { email: "a@example.com", code: "123456", user: "me" }]]);
    h.off();
  });

  it("the parties and the lobby this device goes back to are forgotten though the session ended elsewhere meanwhile; a sign-out that failed puts them back", async () => {
    const h = await here();
    put();
    h.server.end = () => Response.json({ message: "No." }, { status: 500 });
    const failed = h.signOut().catch(() => "failed");
    await h.settled();
    open(made[0]!, welcome);
    expect(await failed).toBe("failed");
    expect(places()).toEqual(["brc.current", "brc.party.SQDAA"]);
    kept.set("brc.lobby.ABCDE", "tok");
    h.ends.length = 0;
    const done = h.signOut();
    await h.settled();
    expect(places(), "as the leaving starts").toEqual([]);
    kept.set("brc.party.SQDBB", "x");
    h.server.me = GUEST;
    await h.refreshProfile();
    open(made.at(-1)!, welcome);
    await done;
    expect(h.ends).toEqual([]);
    expect(places()).toEqual([]);
    h.off();
  });
});
