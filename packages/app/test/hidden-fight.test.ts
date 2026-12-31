import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { account } from "../src/account.ts";
import { forgetSeat } from "../src/net.ts";
import { HIDDEN_FIGHT_KEY, keepHiddenFight, keptHiddenFight } from "../src/town/hidden-fight.ts";

/** The Hidden Boss's fight kept on the device (Dec 30: a page loaded again during the summoning or the fight goes on as his room's). */
beforeEach(() => {
  const m = new Map<string, string>();
  vi.stubGlobal("localStorage", { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) });
});
afterEach(() => vi.unstubAllGlobals());

it("is kept by its lobby's code, however it's typed, and no other's", () => {
  keepHiddenFight({ uid: "me", lobby: "ab2cd", pass: "p", seat: 2 });
  for (const code of [undefined, "AB2CD", "ab2cd"]) expect(keptHiddenFight(code)).toEqual({ uid: "me", lobby: "AB2CD", pass: "p", seat: 2 });
  expect(keptHiddenFight("ZZZZZ")).toBeNull();
});

it("goes with the device's seat, however you left (resigned, put out, over), and stays when another lobby's goes", () => {
  keepHiddenFight({ uid: "me", lobby: "AB2CD", pass: "p", seat: 0 });
  forgetSeat("ZZZZZ");
  expect(keptHiddenFight()).not.toBeNull();
  forgetSeat("ab2cd");
  expect(keptHiddenFight()).toBeNull();
});

it("is its account's: another account on the device neither sees it nor drops it", () => {
  keepHiddenFight({ uid: "me", lobby: "AB2CD", pass: "p", seat: 0 });
  const state = account() as { profile: unknown };
  const was = state.profile;
  try {
    state.profile = { user: { id: "someone" } };
    expect(keptHiddenFight()).toBeNull();
    forgetSeat("AB2CD");
    state.profile = { user: { id: "me" } };
    expect(keptHiddenFight()).toMatchObject({ uid: "me", lobby: "AB2CD" });
  } finally {
    state.profile = was;
  }
});

it("reads anything else there as none", () => {
  for (const v of ["", "{", "null", "[]", '{"lobby":"AB2CD"}', '{"uid":"me","lobby":5,"pass":"p","seat":1}', '{"lobby":"AB2CD","pass":"p","seat":1}']) {
    localStorage.setItem(HIDDEN_FIGHT_KEY, v);
    expect(keptHiddenFight(), v).toBeNull();
  }
});

it("signing out in his room leaves it, before the account goes; once out of the room, nothing is said (Dec 30)", async () => {
  const { signOut } = await import("../src/account.ts");
  const { HiddenRoomClient } = await import("../src/town/hidden-net.ts");
  const state = account() as { profile: unknown };
  const was = state.profile;
  const said: string[] = [];
  vi.stubGlobal("document", { hidden: false });
  vi.stubGlobal("location", { search: "", hostname: "localhost" });
  vi.stubGlobal("fetch", async (url: string, init?: { body?: string }) => {
    if (url.startsWith("/api/me")) return Response.json({ user: { id: "me", signedIn: true } });
    said.push(url === "/api/town/hidden" ? (JSON.parse(init!.body!) as { action: string }).action : url);
    return new Response(JSON.stringify({ in: false, people: 0, max: 4, count: 0, yours: false, names: [], others: [], bots: false, user: { id: "guest", signedIn: false } }), { status: 200, headers: { "content-type": "application/json" } });
  });
  try {
    for (const [out, want] of [[false, ["leave", "/api/auth/logout"]], [true, ["/api/auth/logout"]]] as const) {
      (account() as { profile: unknown }).profile = { user: { id: "me", signedIn: true } };
      const c = new HiddenRoomClient(() => null, () => undefined, () => undefined);
      c.start();
      if (out) c.leave();
      said.length = 0;
      await signOut();
      expect(said).toEqual(want);
    }
  } finally {
    state.profile = was;
  }
});

it("the session ends only once his room has answered the leave (Dec 30)", async () => {
  const { signOut } = await import("../src/account.ts");
  const { HiddenRoomClient } = await import("../src/town/hidden-net.ts");
  const state = account() as { profile: unknown };
  const was = state.profile;
  const said: string[] = [];
  let answer!: () => void;
  vi.stubGlobal("document", { hidden: false });
  vi.stubGlobal("location", { search: "", hostname: "localhost" });
  vi.stubGlobal("fetch", async (url: string) => {
    if (url.startsWith("/api/me")) return Response.json({ user: { id: "me", signedIn: true } });
    said.push(url);
    if (url === "/api/town/hidden") await new Promise<void>((done) => (answer = done));
    return Response.json({ user: { id: "guest", signedIn: false } });
  });
  try {
    state.profile = { user: { id: "me", signedIn: true } };
    new HiddenRoomClient(() => null, () => undefined, () => undefined).start();
    const out = signOut();
    await new Promise((r) => setTimeout(r, 20));
    expect(said).toEqual(["/api/town/hidden"]);
    answer();
    await out;
    expect(said).toEqual(["/api/town/hidden", "/api/auth/logout"]);
  } finally {
    state.profile = was;
  }
});
