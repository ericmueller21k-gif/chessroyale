import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { t } from "../src/i18n/index.ts";
import { account, deleteMyAccount, keepSoloResult, loadAccount, recordSoloResult, refreshProfile, retryAccount, saveEmailChoices, saveFlag, savePuzzlesHidden, setPawnColor, signOut, startSoloBossBattle, startSoloGame, updateChatOn, verifyEmailCode } from "../src/account.ts";
import { setChatOn } from "../src/chat-on.ts";
import { clearSaid, saidNow } from "../src/said.ts";
import { siteSignedOut } from "../src/site-gate.ts";
import { CAPACITY, FRONT_DOOR, SOLO_ABANDON } from "@chessroyale/core";
import { testSwitchesAllowed } from "../src/test-switches.ts";
import { beatenNow, refreshUnlocks, unlockedNow } from "../src/unlocks.ts";

/**
 * Loading the account (Oct 25): a server that answers its options but fails your profile once mustn't cost the page its
 * account, and never its test switch (a CI run lost its ?boss= link when /api/me failed and took the switch with it).
 */

const CONFIG = { accounts: true, google: false, email: false, testSwitches: true };
const PROFILE = { user: { id: "u", name: "P", icon: "", signedIn: false, email: null, google: false }, stats: {}, rating: null, recent: [] };

/** The server: its options, then /api/me answering with each status in turn (the last one from then on). */
function server(meStatuses: number[]) {
  const calls: string[] = [];
  vi.stubGlobal("fetch", async (path: string) => {
    calls.push(path);
    if (path.startsWith("/api/auth/config")) return Response.json(CONFIG);
    const status = meStatuses.length > 1 ? meStatuses.shift()! : meStatuses[0]!;
    return status === 200 ? Response.json(PROFILE) : Response.json({ message: "nope" }, { status });
  });
  return calls;
}

beforeEach(() => {
  vi.stubGlobal("localStorage", { getItem: () => null, setItem: () => undefined, removeItem: () => undefined });
  vi.stubEnv("DEV", false);
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("an account that didn't load comes back by itself (Dec 24)", () => {
  afterEach(() => void vi.useRealTimers());
  it("a server down as the page opens, then back: the account loads with no tap and no reload, asked less and less often meanwhile", async () => {
    vi.useFakeTimers();
    vi.resetModules();
    const a = await import("../src/account.ts");
    const seen: boolean[] = [];
    a.onAccountChange(() => seen.push(!!a.account().config?.accounts && !a.account().profile));
    const calls = server([500]);
    const loading = a.loadAccount();
    await vi.advanceTimersByTimeAsync(1_000);
    await loading;
    expect(a.account()).toMatchObject({ failed: "server", profile: null });
    seen.length = 0;
    const first = calls.length;
    await vi.advanceTimersByTimeAsync(10 * 60_000);
    // (Two asks of /api/me and one of the options each time, at most one time in 45 s once it has settled.)
    expect(calls.length - first).toBeGreaterThan(20);
    expect(calls.length - first).toBeLessThan(3 * 17);
    server([200]);
    await vi.advanceTimersByTimeAsync(FRONT_DOOR.askAgain.maxMs * 1.25 + 1_000);
    expect(a.account().profile?.user.id).toBe("u");
    expect(a.account().failed).toBeNull();
    // (Home never went back to the splash while it was asked.)
    expect(seen).not.toContain(true);
    const back = server([200]);
    await vi.advanceTimersByTimeAsync(5 * 60_000);
    expect(back).toEqual([]);
  });
});

describe("the end page's etchings (Dec 30)", () => {
  it("the line has what the server recorded for that game, whatever your profile had and whatever else was added; an etching this app doesn't know is left out", async () => {
    vi.resetModules();
    const a = await import("../src/account.ts");
    const { scoresheetsMovedBy } = await import("../src/scoresheets/EndScoresheets.tsx");
    let count = 90;
    const etchings = () => ({ crown: [{ id: "e1", etching: "pieces", tier: "gold", slot: 0, count, moves: 0, checks: 0, madeAt: 0 }, { id: "e2", etching: "from-a-newer-app", tier: "gold", slot: 1, count, moves: 0, checks: 0, madeAt: 0 }] });
    const plus = { count: 2, moves: 0, checks: 0 };
    const later = { count: 9, moves: 0, checks: 0 };
    const asked: string[] = [];
    vi.stubGlobal("fetch", async (path: string) => {
      if (path.startsWith("/api/auth/config")) return Response.json(CONFIG);
      if (path.startsWith("/api/scoresheets")) return asked.push(path), Response.json({ etchings: etchings(), ...(path.endsWith("?game=GAME2") ? { added: { e1: { plus, later }, e2: { plus, later } } } : {}) });
      return Response.json({ ...PROFILE, locker: { items: [{ id: "crown", def: "fire-ice-crown", color: "pearl" }], equipped: { head: "crown" }, scoresheets: { etchings: etchings(), forges: [] } } });
    });
    await a.loadAccount();
    // (An earlier game left before its end page, or another device: 100 more. Then this game's 2, a later game's 9, and the profile read
    // again first.)
    count = 201;
    await a.refreshProfile();
    expect((await scoresheetsMovedBy({}, "GAME2")).map((m) => [m.plus, m.on.map((e) => [e.id, e.count])])).toEqual([[{ e1: plus }, [["e1", 192]]]]);
    expect(await scoresheetsMovedBy({}, "GAME3"), "a game that added nothing (or an older server): no line").toEqual([]);
    expect(asked).toEqual(["/api/scoresheets?game=GAME2", "/api/scoresheets?game=GAME3"]);
  });
});

describe("an account or its options answered without what they hold (Dec 24)", () => {
  afterEach(() => void vi.useRealTimers());
  it.each(["/api/me", "/api/auth/config"])("%s answering {}: it says why, and the account loads by itself once the answer is right", async (bad) => {
    vi.useFakeTimers();
    vi.resetModules();
    const a = await import("../src/account.ts");
    let junk = true;
    vi.stubGlobal("fetch", async (path: string) => Response.json(junk && path.startsWith(bad) ? {} : path.startsWith("/api/auth/config") ? CONFIG : PROFILE));
    const loading = a.loadAccount();
    await vi.advanceTimersByTimeAsync(2_000);
    await loading;
    expect(a.account()).toMatchObject({ failed: "server", profile: null });
    junk = false;
    await vi.advanceTimersByTimeAsync(FRONT_DOOR.askAgain.maxMs);
    expect(a.account()).toMatchObject({ failed: null, profile: { user: { id: "u" } } });
  });
  it("your account read again as {}: the one shown stays", async () => {
    server([200]);
    await loadAccount();
    vi.stubGlobal("fetch", async () => Response.json({}));
    await refreshProfile().catch(() => undefined);
    expect(account().profile?.user.id).toBe("u");
  });
});

describe("loading the account", () => {
  it("your profile failing once on the server's side: asked again, and the account loads", async () => {
    const calls = server([503, 200]);
    await loadAccount();
    expect(calls.filter((c) => c.startsWith("/api/me"))).toHaveLength(2);
    expect(account().config?.accounts).toBe(true);
    expect(account().profile?.user.id).toBe("u");
    expect(testSwitchesAllowed()).toBe(true);
  });

  it("your profile failing twice: no account for now, but the server's test switch stays", async () => {
    const calls = server([500]);
    await loadAccount();
    expect(calls.filter((c) => c.startsWith("/api/me"))).toHaveLength(2);
    expect(account().config?.accounts).toBe(false);
    expect(testSwitchesAllowed()).toBe(true);
  });

  it("a phone's clock set ahead or behind: a lockout ends when the server's does, in every mode (Dec 24)", async () => {
    const min = 60_000;
    for (const off of [-3 * 3_600_000, 0, 40 * min]) {
      // The server's clock is `off` behind the phone's; the lockouts have 20, 10 and no minutes to run.
      const now = Date.now() - off;
      const l = (left: number) => ({ count: 3, lockedUntil: left ? now + left * min : null });
      vi.stubGlobal("fetch", async (path: string) =>
        Response.json(path.startsWith("/api/auth/config") ? CONFIG : { ...PROFILE, now, leaves: l(20), modeLeaves: { crowd: l(10), squads: l(0) } }),
      );
      await loadAccount();
      const p = account().profile!;
      const left = (x: { lockedUntil: number | null } | null | undefined) => Math.round((x!.lockedUntil! - Date.now()) / min);
      expect(left(p.leaves), `off by ${off / min} minutes`).toBe(20);
      expect(left(p.modeLeaves!.crowd)).toBe(10);
      expect(p.modeLeaves!.squads!.lockedUntil).toBeNull();
      expect(p.now, "read once").toBeUndefined();
    }
  });

  it("your profile is asked for beside the options, not after them (Nov 10: a round trip less before home knows you)", async () => {
    let meAsked = false;
    let meBeforeConfig = false;
    vi.stubGlobal("fetch", async (path: string) => {
      if (path.startsWith("/api/me")) {
        meAsked = true;
        return Response.json(PROFILE);
      }
      // (The options answer only after a moment, by when the profile has been asked for if it goes beside them.)
      await new Promise((r) => setTimeout(r, 20));
      meBeforeConfig = meAsked;
      return Response.json(CONFIG);
    });
    await loadAccount("Ann");
    expect(meBeforeConfig).toBe(true);
    expect(account().profile?.user.id).toBe("u");
  });

  it("an answer cut off on the way (a 2xx that isn't JSON): asked again like a server error, never `{}` taken for your profile (Nov 11)", async () => {
    const calls: string[] = [];
    let me = 0;
    vi.stubGlobal("fetch", async (path: string) => {
      calls.push(path);
      if (path.startsWith("/api/auth/config")) return Response.json(CONFIG);
      return ++me === 1 ? new Response('{"user":{"id":', { status: 200, headers: { "content-type": "application/json" } }) : Response.json(PROFILE);
    });
    await loadAccount();
    expect(calls.filter((c) => c.startsWith("/api/me"))).toHaveLength(2);
    expect(account().profile?.user.id).toBe("u");
  });

  it("an answer cut off twice: no account for now, never a profile without its user", async () => {
    vi.stubGlobal("fetch", async (path: string) =>
      path.startsWith("/api/auth/config") ? Response.json(CONFIG) : new Response("", { status: 200, headers: { "content-type": "application/json" } }),
    );
    await loadAccount();
    expect(account().config?.accounts).toBe(false);
    const p = account().profile;
    expect(p === null || !!p.user).toBe(true);
  });

  it("a refusal (a 4xx) isn't asked again", async () => {
    const calls = server([403]);
    await loadAccount();
    expect(calls.filter((c) => c.startsWith("/api/me"))).toHaveLength(1);
  });
});

describe("the account's load failing: it knows why (Nov 20: Profile on \"Loading…\" for good, Eric signed out of the site's gate)", () => {
  // (A load whose options failed returns before your profile's second try, 400 ms on: let it finish here, not in the next test.)
  afterEach(() => new Promise((ok) => setTimeout(ok, 600)));
  /** The gate's answer to a script's request, as `redirect: "manual"` gives it: an opaque redirect (not constructible: a stand-in). */
  const gateRedirect = () => ({ type: "opaqueredirect", status: 0, ok: false, headers: new Headers(), json: async () => null }) as unknown as Response;

  it("signed out of the site's gate (a redirect to its login): \"gate\", noticed app-wide, and not asked again", async () => {
    const calls: { path: string; redirect?: string }[] = [];
    vi.stubGlobal("fetch", async (path: string, init?: RequestInit) => {
      calls.push({ path, redirect: init?.redirect });
      return gateRedirect();
    });
    await loadAccount();
    expect(account().failed).toBe("gate");
    expect(account().config?.accounts).toBe(false);
    expect(siteSignedOut()).toBe(true);
    // (Asked with redirect "manual", so the gate's answer is read, not followed into a failure like being offline.)
    expect(calls.every((c) => c.redirect === "manual")).toBe(true);
    expect(calls.filter((c) => c.path.startsWith("/api/me"))).toHaveLength(1);
  });

  it("the gate's 401 for a script's request (naming Cloudflare Access): \"gate\" too", async () => {
    vi.stubGlobal("fetch", async () => new Response("", { status: 401, headers: { "www-authenticate": 'Cloudflare-Access resource_metadata="x"' } }));
    await loadAccount();
    expect(account().failed).toBe("gate");
  });

  it("let in again, Try again loads the account, and the app-wide notice goes", async () => {
    vi.stubGlobal("fetch", async () => gateRedirect());
    await loadAccount();
    expect(siteSignedOut()).toBe(true);
    server([200]);
    await retryAccount();
    expect(account().failed).toBeNull();
    expect(account().profile?.user.id).toBe("u");
    expect(account().config?.accounts).toBe(true);
    expect(siteSignedOut()).toBe(false);
  });

  it("no answer at all (offline): \"offline\"", async () => {
    vi.stubGlobal("fetch", async () => {
      throw new TypeError("Failed to fetch");
    });
    await loadAccount();
    expect(account().failed).toBe("offline");
    expect(siteSignedOut()).toBe(false);
  });

  it("the server's own error twice: \"server\"", async () => {
    server([500]);
    await loadAccount();
    expect(account().failed).toBe("server");
  });

  it("a request that never answers is given up in time (FRONT_DOOR.accountTimeoutMs), never waited on for good", async () => {
    vi.stubGlobal("fetch", (_path: string, init?: RequestInit) => new Promise((_ok, fail) => init?.signal?.addEventListener("abort", () => fail(init.signal!.reason))));
    const timing = FRONT_DOOR as { accountTimeoutMs: number };
    const was = timing.accountTimeoutMs;
    timing.accountTimeoutMs = 30;
    try {
      await loadAccount();
    } finally {
      timing.accountTimeoutMs = was;
    }
    expect(account().failed).toBe("offline");
  });
});

describe("never waiting for good (Dec 3, the app audit: a silent connection)", () => {
  /** A fetch that answers only when told (`answer()`), or once its time limit gives it up. */
  function silent(profile: object = PROFILE) {
    const waiting: Array<{ path: string; ok: (r: Response) => void }> = [];
    vi.stubGlobal("fetch", (path: string, init?: RequestInit) =>
      new Promise<Response>((ok, fail) => {
        waiting.push({ path, ok });
        init?.signal?.addEventListener("abort", () => fail(init.signal!.reason));
      }),
    );
    return {
      answer: () => {
        for (const w of waiting.splice(0)) w.ok(w.path.startsWith("/api/auth/config") ? Response.json(CONFIG) : Response.json(profile));
      },
    };
  }
  /** account.ts loaded afresh (no account loaded yet), with its own settings, `timing`, to shorten. */
  async function fresh() {
    vi.resetModules();
    const core = await import("@chessroyale/core");
    return { ...(await import("../src/account.ts")), timing: core.FRONT_DOOR as { splashWaitMs: number; apiTimeoutMs: number } };
  }

  it("the splash waits FRONT_DOOR.splashWaitMs, then home shows as offline; a late answer still fills the account in", async () => {
    const a = await fresh();
    a.timing.splashWaitMs = 20;
    const net = silent();
    const loading = a.loadAccount();
    expect(a.account().config).toBeNull();
    await new Promise((ok) => setTimeout(ok, 40));
    expect(a.account().config?.accounts, "home, past the splash").toBe(false);
    expect(a.account().failed).toBe("offline");
    net.answer();
    await loading;
    expect(a.account().failed).toBeNull();
    expect(a.account().config?.accounts).toBe(true);
    expect(a.account().profile?.user.id).toBe("u");
  });

  it("chat's switch isn't known until the account is, past the splash's give-up too (Dec 24: \"Chat is off\" to a player who has it on)", async () => {
    const past = async () => {
      const a = await fresh();
      const { chatOn } = await import("../src/chat-on.ts");
      a.timing.splashWaitMs = 20;
      return { a, chatOn };
    };
    // It answers late: on, as the account has it. (Try again meanwhile is waited for too.)
    let { a, chatOn } = await past();
    const net = silent({ ...PROFILE, chatOn: true, user: { ...PROFILE.user, signedIn: true } });
    let loading = a.loadAccount();
    expect(chatOn()).toBeNull();
    await new Promise((ok) => setTimeout(ok, 40));
    expect(a.account().failed, "past the splash").toBe("offline");
    expect(chatOn()).toBeNull();
    void a.retryAccount();
    expect(chatOn()).toBeNull();
    net.answer();
    await loading;
    expect(chatOn()).toBe(true);
    // It fails in the end: this device's own switch, off.
    ({ a, chatOn } = await past());
    let fail = (_: unknown) => {};
    const failed = new Promise<Response>((_, no) => (fail = no));
    failed.catch(() => undefined);
    // (Your profile's ask never answers: failed, it would be asked again after this test.)
    vi.stubGlobal("fetch", (path: string) => (path.startsWith("/api/auth/config") ? failed : new Promise<Response>(() => undefined)));
    loading = a.loadAccount();
    await new Promise((ok) => setTimeout(ok, 40));
    expect(chatOn()).toBeNull();
    fail(new TypeError("Failed to fetch"));
    await loading;
    expect(chatOn()).toBe(false);
  });

  it("a stale load failing after a later one loaded never writes over it (audit pass 3, item 29: Try again signed you in, then the first load's failure showed you offline)", async () => {
    const a = await fresh();
    a.timing.splashWaitMs = 10_000;
    // The first load's two requests hang until ended by hand; every later request answers.
    const held: Array<{ ok: (r: Response) => void; fail: (e: unknown) => void }> = [];
    vi.stubGlobal("fetch", (path: string) => {
      if (held.length < 2) return new Promise<Response>((ok, fail) => held.push({ ok, fail }));
      return Promise.resolve(path.startsWith("/api/auth/config") ? Response.json(CONFIG) : Response.json(PROFILE));
    });
    const first = a.loadAccount();
    await a.retryAccount();
    expect(a.account().profile?.user.id).toBe("u");
    // The stale load's options fail as offline (its profile, asked first, refused: so it isn't asked again after this test).
    held[0]!.ok(Response.json({ message: "nope" }, { status: 404 }));
    held[1]!.fail(new TypeError("Failed to fetch"));
    await first;
    expect(a.account().failed, "the stale load's failure").toBeNull();
    expect(a.account().config?.accounts).toBe(true);
    expect(a.account().profile?.user.id).toBe("u");
  });

  it("a stale load's success still fills the account in while a later one is out, and the later one's failure doesn't empty it (audit pass 3, item 29's review)", async () => {
    const a = await fresh();
    a.timing.splashWaitMs = 10_000;
    // Every request hangs until ended by hand: the first load's profile and options (asked in that order), then Try again's.
    const held: Array<{ ok: (r: Response) => void; fail: (e: unknown) => void }> = [];
    vi.stubGlobal("fetch", () => new Promise<Response>((ok, fail) => held.push({ ok, fail })));
    const first = a.loadAccount();
    const again = a.retryAccount();
    expect(held).toHaveLength(4);
    // The first load answers while Try again is still out: the account fills in.
    held[1]!.ok(Response.json(CONFIG));
    held[0]!.ok(Response.json(PROFILE));
    await first;
    expect(a.account().failed).toBeNull();
    expect(a.account().profile?.user.id).toBe("u");
    // Try again's options then fail as offline: said so, with the profile still shown (as before item 29).
    held[3]!.fail(new TypeError("Failed to fetch"));
    await again;
    expect(a.account().failed).toBe("offline");
    expect(a.account().profile?.user.id).toBe("u");
  });

  it("the splash isn't held by its wait: an answer in time shows the account straight away, and the wait does nothing after", async () => {
    const a = await fresh();
    a.timing.splashWaitMs = 20;
    server([200]);
    await a.loadAccount();
    await new Promise((ok) => setTimeout(ok, 40));
    expect(a.account().failed).toBeNull();
    expect(a.account().profile?.user.id).toBe("u");
  });

  it("api() gives up a request with no answer after FRONT_DOOR.apiTimeoutMs: no answer (\"offline\"), in words a player can read", async () => {
    const { api, failureOf, timing } = await fresh();
    timing.apiTimeoutMs = 20;
    silent();
    const e = await api("/api/quests").catch((e: unknown) => e);
    expect((e as Error).message).toBe("HunChess didn't answer. Check your connection and try again.");
    expect(failureOf(e)).toBe("offline");
  });

  it("a connection that drops: the same words, never the browser's (Dec 23); a request its caller called off keeps its error", async () => {
    const { api, failureOf, NO_ANSWER } = await fresh();
    for (const said of ["Failed to fetch", "Load failed"]) {
      vi.stubGlobal("fetch", async () => Promise.reject(new TypeError(said)));
      const e = await api("/api/buy/checkout", { method: "POST", body: "{}" }).catch((e: unknown) => e);
      expect([(e as Error).message, failureOf(e)]).toEqual([t(NO_ANSWER), "offline"]);
    }
    const off = new AbortController();
    off.abort();
    vi.stubGlobal("fetch", async () => Promise.reject(off.signal.reason));
    expect(await api("/api/quests", { signal: off.signal }).catch((e: unknown) => (e as Error).name)).toBe("AbortError");
  });

  it("a caller's own signal is its limit, not the default", async () => {
    const { api, timing } = await fresh();
    timing.apiTimeoutMs = 20;
    const net = silent();
    const asked = api<{ accounts: boolean }>("/api/auth/config", { signal: new AbortController().signal });
    await new Promise((ok) => setTimeout(ok, 40));
    net.answer();
    expect((await asked).accounts).toBe(true);
  });
});

describe("a solo boss battle's start (Nov 10)", () => {
  it("lost on the way once: asked again, and the battle's id comes back (a start that failed earned no token, and a town challenge said nothing in the chat)", async () => {
    server([200]);
    await loadAccount();
    const starts: string[] = [];
    vi.stubGlobal("fetch", async (path: string, init?: RequestInit) => {
      starts.push(`${path} ${init?.body}`);
      if (starts.length === 1) throw new TypeError("Failed to fetch");
      return Response.json({ battle: "b2" });
    });
    expect(await startSoloBossBattle("alfil")).toBe("b2");
    expect(starts).toEqual(['/api/boss/solo/start {"town":"alfil"}', '/api/boss/solo/start {"town":"alfil"}']);
  });

  it("refused (a 4xx): not asked again", async () => {
    server([200]);
    await loadAccount();
    let n = 0;
    vi.stubGlobal("fetch", async () => (n++, Response.json({ message: "no" }, { status: 403 })));
    await expect(startSoloBossBattle()).rejects.toThrow("no");
    expect(n).toBe(1);
  });
});

describe("the account's load and a solo game left (SOLO_ABANDON, Nov 22)", () => {
  /**
   * Storage holding these keys; the server answers everything, noting each request (and a POST's body, and `keepalive`): a result's
   * post as `results` says (200 by default).
   */
  function device(stored: Record<string, string>, results: () => Response | Promise<Response> = () => Response.json({ ok: true, xp: null })) {
    const store = new Map(Object.entries(stored));
    vi.stubGlobal("localStorage", { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k) });
    const calls: string[] = [];
    vi.stubGlobal("fetch", async (path: string, init?: RequestInit) => {
      calls.push(`${path}${init?.body ? ` ${String(init.body)}` : ""}${init?.keepalive ? " (keepalive)" : ""}`);
      if (path.startsWith("/api/auth/config")) return Response.json(CONFIG);
      if (path.startsWith("/api/results")) return results();
      if (path.startsWith("/api/xp/solo/start")) return Response.json({ game: "0123456789abcdef02" });
      return Response.json(PROFILE);
    });
    return { calls, store, me: () => calls.find((c) => c.startsWith("/api/me"))!, kept: () => store.has("brc.soloUnsent") };
  }
  const live = (minutesAgo: number) => JSON.stringify({ game: "abc", at: Date.now() - minutesAgo * 60_000 });
  const GAME = "0123456789abcdef01";
  const result = { mode: "boss" as const, placement: 1, players: 1, evalBar: true, game: GAME };
  /** A kept result (`at`: its post went that many ms ago, maybe still on its way; none: no post on its way). */
  const kept = (user = "u", at?: number) => ({ "brc.soloUnsent": JSON.stringify({ user, result, ...(at === undefined ? {} : { at: Date.now() - at }) }) });
  const resent = `/api/results ${JSON.stringify({ ...result, resent: true })} (keepalive)`;
  /** An answer with this status (0: none at all, offline). */
  const answer = (status: number) => () => (status ? Response.json({ message: "nope" }, { status }) : Promise.reject(new TypeError("Failed to fetch")));
  /** Every status a result's post can meet: kept (sent again later) or final. */
  const KEPT = [0, 429, 500, 502, 503];
  const FINAL = [200, 400, 403, 409];

  it("asks for it to be recorded (settle) unless another tab played a turn of one within SOLO_ABANDON.liveMinutes", async () => {
    let d = device({});
    await loadAccount("Ann");
    expect(d.me()).toBe("/api/me?name=Ann&settle=1");
    d = device({ "brc.soloLive": live(1) });
    await loadAccount();
    expect(d.me()).toBe("/api/me");
    d = device({ "brc.soloLive": live(SOLO_ABANDON.liveMinutes + 1) });
    await loadAccount();
    expect(d.me()).toBe("/api/me?settle=1");
  });

  it("a finished game's result: kept on the device before its post (keepalive), taken off only once the server answered it", async () => {
    for (const status of [...KEPT, ...FINAL]) {
      let d = device({});
      await loadAccount();
      let keptAtPost = false;
      d = device({}, () => ((keptAtPost = d.kept()), status === 200 ? Response.json({ ok: true, xp: null }) : answer(status)()));
      await recordSoloResult(result);
      expect(keptAtPost, `status ${status}`).toBe(true);
      expect(d.calls[0], `status ${status}`).toBe(`/api/results ${JSON.stringify(result)} (keepalive)`);
      expect(d.kept(), `status ${status}`).toBe(KEPT.includes(status));
    }
    // (No game id (no account when it began): nothing on the server to record as left, so nothing kept.)
    const d = device({}, answer(503));
    await recordSoloResult({ ...result, game: null });
    expect(d.kept()).toBe(false);
  });

  it("the review's case: a page gone mid-post keeps the result; the next load doesn't settle and names its game, and sends it again once its post can't still be on its way (D2)", async () => {
    let d = device({});
    await loadAccount();
    // (The post never answers: the page was closed or reloaded.)
    d = device({}, () => new Promise<Response>(() => undefined));
    void recordSoloResult(result);
    await vi.waitFor(() => expect(d.calls).toHaveLength(1));
    const store = Object.fromEntries(d.store);
    expect(JSON.parse(store["brc.soloUnsent"]!).at).toBeGreaterThan(Date.now() - 1000);
    // A fresh load at once: the profile read spares the kept game (`unsent`, never settled or stale), but nothing goes again yet: its
    // post (keepalive) may still land, and a re-send overtaking it would take the game and its XP (the delta review, D2).
    d = device(store);
    await loadAccount();
    expect(d.me()).toBe(`/api/me?unsent=${GAME}`);
    await new Promise((r) => setTimeout(r, 0));
    expect(d.calls.some((c) => c.startsWith("/api/results"))).toBe(false);
    expect(d.kept()).toBe(true);
    // (Nor a start: it names the game instead.)
    await startSoloGame({});
    expect(d.calls.filter((c) => c.startsWith("/api/xp") || c.startsWith("/api/results"))).toEqual([`/api/xp/solo/start ${JSON.stringify({ unsent: GAME })}`]);
    // SOLO_ABANDON.resendAfterMs on: the load sends it again (`resent`), and it's taken off on the answer.
    d = device(kept("u", SOLO_ABANDON.resendAfterMs + 1));
    await loadAccount();
    expect(d.me()).toBe(`/api/me?unsent=${GAME}`);
    await vi.waitFor(() => expect(d.calls).toContain(resent));
    await vi.waitFor(() => expect(d.kept()).toBe(false));
  });

  it("a post that failed (D2): kept with no post on its way, so the next load or start sends it again at once", async () => {
    let d = device({});
    await loadAccount();
    d = device({}, answer(503));
    await recordSoloResult(result);
    const store = Object.fromEntries(d.store);
    expect(JSON.parse(store["brc.soloUnsent"]!)).toEqual({ user: "u", result });
    d = device(store);
    await startSoloGame({});
    expect(d.calls.filter((c) => !c.startsWith("/api/me"))).toEqual([resent, `/api/xp/solo/start {}`]);
    expect(d.kept()).toBe(false);
  });

  it("the review's P1: a game decided, its result kept at once (keepSoloResult) and the page gone in its end moment: the next load sends it", async () => {
    let d = device({});
    await loadAccount();
    keepSoloResult(GAME, { mode: "boss", placement: 1, players: 1, evalBar: true });
    const store = Object.fromEntries(d.store);
    expect(JSON.parse(store["brc.soloUnsent"]!)).toEqual({ user: "u", result });
    d = device(store);
    await loadAccount();
    expect(d.me()).toBe(`/api/me?unsent=${GAME}`);
    await vi.waitFor(() => expect(d.calls).toContain(resent));
    await vi.waitFor(() => expect(d.kept()).toBe(false));
  });

  it("signing out sends a kept result first, even one whose post may be on its way (the delta review, D3): else the guest drops it and the game is recorded as left", async () => {
    let d = device({});
    await loadAccount();
    for (const at of [undefined, 0]) {
      d = device(kept("u", at));
      await signOut();
      expect(d.calls.map((c) => c.split(" ")[0])).toEqual(["/api/results", "/api/me", "/api/auth/logout"]);
      expect(d.kept()).toBe(false);
      d = device({});
      await loadAccount();
    }
  });

  it("sent again at the load: kept again on the same failures as the first post, taken off on an answer", async () => {
    for (const status of [...KEPT, ...FINAL]) {
      const d = device(kept(), status === 200 ? undefined : answer(status));
      await loadAccount();
      await vi.waitFor(() => expect(d.calls.some((c) => c.startsWith("/api/results"))).toBe(true));
      await new Promise((r) => setTimeout(r, 0));
      expect(d.kept(), `status ${status}`).toBe(KEPT.includes(status));
    }
  });

  it("a start sends a kept result first; one that still can't be sent is named (`unsent`), so the start never records it as left", async () => {
    let d = device(kept());
    await loadAccount();
    await vi.waitFor(() => expect(d.kept()).toBe(false));
    d = device(kept(), answer(503));
    await startSoloGame({});
    expect(d.calls.filter((c) => !c.startsWith("/api/me"))).toEqual([resent, `/api/xp/solo/start ${JSON.stringify({ unsent: GAME })}`]);
    d = device({});
    await startSoloGame({ xpgame: 3 });
    expect(d.calls).toEqual([`/api/xp/solo/start ${JSON.stringify({ xpgame: 3 })}`]);
  });

  it("an email sign-in sends a kept result first, even one whose post may be on its way (a guest's open game is recorded as left as it joins an account)", async () => {
    let d = device({});
    await loadAccount();
    d = device(kept("u", 0));
    await verifyEmailCode("ann@example.com", "123456");
    expect(d.calls.map((c) => c.split(" ")[0])).toEqual(["/api/results", "/api/auth/email/verify"]);
    expect(d.kept()).toBe(false);
  });

  it("a new game's result taking the slot sends another game's kept one first, even one whose post may be on its way (the second delta review, N2): else it's overwritten, and that game has no result at all", async () => {
    const NEXT = "0123456789abcdef09";
    const next = { mode: "boss" as const, placement: 2, players: 1, evalBar: true };
    const results = (d: { calls: string[] }) => d.calls.filter((c) => c.startsWith("/api/results"));
    for (const how of ["decided", "posted"] as const) {
      let d = device({});
      await loadAccount();
      // (Its post went just now and never landed: the load and a start sent nothing, naming its game instead.)
      d = device(kept("u", 0));
      if (how === "decided") keepSoloResult(NEXT, next);
      else void recordSoloResult({ ...next, game: NEXT });
      await vi.waitFor(() => expect(results(d)).toHaveLength(how === "decided" ? 1 : 2));
      expect(results(d)[0], how).toBe(resent);
      await new Promise((r) => setTimeout(r, 0));
      // (Its answer leaves the new game's be: kept as it was decided, or taken off on its own post's answer.)
      if (how === "decided") expect(JSON.parse(d.store.get("brc.soloUnsent")!)).toEqual({ user: "u", result: { ...next, game: NEXT } });
      else await vi.waitFor(() => expect(d.kept()).toBe(false));
    }
    // (The same game's result again: nothing sent first.)
    const d = device(kept("u", 0));
    keepSoloResult(GAME, { mode: "boss", placement: 1, players: 1, evalBar: true });
    await new Promise((r) => setTimeout(r, 0));
    expect(d.calls).toEqual([]);
  });

  it("another account's kept result: dropped, never sent as this one's, so the next load settles again", async () => {
    const other = device(kept("someone else"));
    await loadAccount();
    await vi.waitFor(() => expect(other.kept()).toBe(false));
    expect(other.calls.some((c) => c.startsWith("/api/results"))).toBe(false);
    await loadAccount();
    expect(other.calls.filter((c) => c.startsWith("/api/me")).at(-1)).toBe("/api/me?settle=1");
  });
});

describe("Delete account", () => {
  it("this device forgets the account too: every key the app keeps, the maze's run and its record among them (#1522's review, S2)", async () => {
    // (Its own keys as a page's storage has them, the methods beside them.)
    const store = Object.create({
      getItem(this: Record<string, string>, k: string) {
        return Object.hasOwn(this, k) ? this[k]! : null;
      },
      removeItem(this: Record<string, string>, k: string) {
        delete this[k];
      },
    }) as Record<string, string>;
    Object.assign(store, { "hunchess.tokenMaze.holiday.v1": "{}", "hunchess.tokenMaze.holiday.save.v1": "{}", "hunchess.quests.shown": "1", "hunchess-hint": "1", "brc.name": "Ann", "other.site": "x" });
    vi.stubGlobal("localStorage", store);
    const replace = vi.fn();
    vi.stubGlobal("location", { replace });
    vi.stubGlobal("fetch", async () => Response.json({ ok: true, user: account().profile?.user }));
    await deleteMyAccount();
    expect(Object.keys(store).sort()).toEqual(["other.site"]);
    expect(replace).toHaveBeenCalledWith("/");
  });
});

it("an answer without what the screen reads is a failure, never the answer (Dec 24: quests and a profile broke the whole app)", async () => {
  vi.stubGlobal("fetch", async () => Response.json({}));
  const { fetchProfile, fetchQuests, rerollQuestNow } = await import("../src/account.ts");
  const { loadBuy, loadPurchases } = await import("../src/payments.ts");
  for (const ask of [fetchQuests, () => rerollQuestNow("q"), () => fetchProfile("someone"), loadBuy, loadPurchases]) await expect(ask()).rejects.toThrow(t("notices.badAnswer"));
});

describe("a change the server didn't save says so (Dec 24: Settings' switches and the locker's pawn color went back without a word)", () => {
  it("the flag, the email choices, the hidden puzzles and the pawn color go back to what's stored, each with why", async () => {
    const flag = { show: true, country: "US" };
    const SIGNED = { ...PROFILE, user: { ...PROFILE.user, signedIn: true, pawn: "white" }, flag, emails: { updates: false, offers: false }, puzzlesHidden: false };
    vi.stubGlobal("fetch", async (path: string, init?: RequestInit) => {
      if (path.startsWith("/api/auth/config")) return Response.json(CONFIG);
      if (init?.method === "PATCH" || path === "/api/me/flag" || path === "/api/me/puzzles") throw new TypeError("Failed to fetch");
      return Response.json(SIGNED);
    });
    await loadAccount();
    clearSaid();
    await saveFlag({ show: false });
    expect(account().profile?.flag).toEqual(flag);
    expect(saidNow()?.line).toBe(t("notices.noAnswer"));
    clearSaid();
    await saveEmailChoices({ updates: true });
    expect(account().profile?.emails?.updates).toBe(false);
    expect(saidNow()?.line).toBe(t("notices.noAnswer"));
    clearSaid();
    await savePuzzlesHidden(true);
    expect(account().profile?.puzzlesHidden).toBe(false);
    expect(saidNow()?.line).toBe(t("notices.noAnswer"));
    clearSaid();
    // (The locker has a line of its own for a pick that wasn't saved.)
    await expect(setPawnColor("black")).rejects.toThrow(t("notices.noAnswer"));
    expect(account().profile?.user.pawn).toBe("white");
    expect(account().lookSave).toBe("failed");
    expect(saidNow()).toBeNull();
  });

  it("chat turned on and not saved: the switch is off again (it stayed on, and every message was refused); on, then a save lost, it stays on", async () => {
    let server = false;
    let down = true;
    vi.stubGlobal("fetch", async (path: string, init?: RequestInit) => {
      if (path.startsWith("/api/auth/config")) return Response.json(CONFIG);
      if (init?.method === "PATCH") {
        if (down) throw new TypeError("Failed to fetch");
        server = (JSON.parse(String(init.body)) as { chatOn: boolean }).chatOn;
      }
      return Response.json({ ...PROFILE, user: { ...PROFILE.user, signedIn: true }, chatOn: server });
    });
    await loadAccount();
    clearSaid();
    await setChatOn(true);
    expect(account().profile?.chatOn).toBe(false);
    expect(saidNow()?.line).toBe(t("notices.noAnswer"));
    down = false;
    const on = setChatOn(true);
    await vi.waitFor(() => expect(server).toBe(true));
    down = true;
    await Promise.all([on, setChatOn(false)]);
    expect(account().profile?.chatOn).toBe(true);
  });

  it("the hidden puzzles: two quick changes that both failed go back to before the first; a first choice that wasn't saved goes back to hidden (Dec 30)", async () => {
    let profile: object = { ...PROFILE, puzzlesHidden: false };
    let up = true;
    vi.stubGlobal("fetch", async (path: string) => {
      if (path.startsWith("/api/auth/config")) return Response.json(CONFIG);
      if (path === "/api/me/puzzles" && !up) throw new TypeError("Failed to fetch");
      return Response.json(path === "/api/me/puzzles" ? {} : profile);
    });
    await loadAccount();
    up = false;
    await Promise.all([savePuzzlesHidden(true), savePuzzlesHidden(false)]);
    expect(account().profile?.puzzlesHidden).toBe(false);
    // (The first saved, the second not: what the server has.)
    up = true;
    const first = savePuzzlesHidden(true);
    await first;
    up = false;
    await savePuzzlesHidden(false);
    expect(account().profile?.puzzlesHidden).toBe(true);
    // (Never chosen, on the account or here: hidden.)
    profile = PROFILE;
    await loadAccount();
    expect(account().profile?.puzzlesHidden).toBeUndefined();
    await savePuzzlesHidden(false);
    expect(account().profile?.puzzlesHidden).toBe(true);
    clearSaid();
  });
});

describe("the chat switch", () => {
  it("off then on before the off's save is answered: the server gets them in that order, and chat stays on whatever order the answers come in (main ec5b415, Nov 27)", async () => {
    const SIGNED = { ...PROFILE, user: { ...PROFILE.user, signedIn: true }, chatOn: true };
    let server = true;
    const sent: boolean[] = [];
    const held: (() => void)[] = [];
    vi.stubGlobal("fetch", async (path: string, init?: RequestInit) => {
      if (path.startsWith("/api/auth/config")) return Response.json(CONFIG);
      if (init?.method === "PATCH") {
        const on = (JSON.parse(String(init.body)) as { chatOn: boolean }).chatOn;
        sent.push(on);
        server = on;
        const answer = { ...SIGNED, chatOn: on };
        // (The first save's answer held back until the test lets it go: a slow runner.)
        if (sent.length === 1) await new Promise<void>((go) => held.push(go));
        return Response.json(answer);
      }
      return Response.json({ ...SIGNED, chatOn: server });
    });
    await loadAccount();
    expect(account().profile?.chatOn).toBe(true);
    const off = updateChatOn(false);
    expect(account().profile?.chatOn).toBe(false);
    const on = updateChatOn(true);
    expect(account().profile?.chatOn, "shown at once").toBe(true);
    await vi.waitFor(() => expect(held).toHaveLength(1));
    // The second waits for the first: never two at once at the server.
    expect(sent).toEqual([false]);
    held[0]!();
    await off;
    expect(account().profile?.chatOn, "the off's late answer doesn't turn it back off").toBe(true);
    await on;
    expect(sent).toEqual([false, true]);
    expect(server).toBe(true);
    expect(account().profile?.chatOn).toBe(true);
  });
});

describe("the servers busy (Dec 21: 1,000 arriving at once overloaded the database)", () => {
  const BUSY = { busy: true, message: "Servers are busy. Try again in a moment.", retryMs: 2000 };
  const lines: string[] = [];
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "Date"] });
    lines.length = 0;
    vi.stubGlobal("hcLoad", (_to: number, line: string) => void lines.push(line));
  });
  afterEach(() => void vi.useRealTimers());
  /** account.ts afresh, and a server whose /api/me is busy until told; `asked`: when each ask came. */
  async function busyServer() {
    vi.resetModules();
    const a = await import("../src/account.ts");
    const s = { busy: true, asked: [] as number[] };
    vi.stubGlobal("fetch", async (path: string) => {
      if (path.startsWith("/api/auth/config")) return Response.json(CONFIG);
      if (path.startsWith("/api/me")) s.asked.push(Date.now());
      return s.busy ? Response.json(BUSY, { status: 503 }) : Response.json(path.startsWith("/api/me") ? PROFILE : { quests: [] });
    });
    return { a, s };
  }

  it("your account is asked for again by itself, less and less often, the splash's line saying so, and never home without it", async () => {
    const { a, s } = await busyServer();
    const loading = a.loadAccount();
    await vi.advanceTimersByTimeAsync(60_000);
    expect(a.account()).toMatchObject({ failed: null, profile: null, config: { accounts: true } });
    expect(lines.at(-1)).toBe("Servers are busy. You're in line…");
    expect(lines).not.toContain("Almost there…");
    const waits = s.asked.slice(1).map((t, i) => t - s.asked[i]!);
    const { firstMs, maxMs } = CAPACITY.overload.retry;
    waits.forEach((w, i) => {
      const about = Math.min(maxMs, firstMs * 2 ** i);
      expect(w).toBeGreaterThanOrEqual(about * 0.5);
      expect(w).toBeLessThanOrEqual(about * 1.5 + 1);
    });
    // (Under the shell's own limit, so the bar never says "taking too long" between two asks.)
    expect(maxMs * 1.5).toBeLessThan(FRONT_DOOR.loadBarStallMs);
    s.busy = false;
    await vi.advanceTimersByTimeAsync(maxMs * 1.5);
    await loading;
    expect(a.account().profile?.user.id).toBe("u");
    expect(a.account().failed).toBeNull();
  });
  it("two players turned away together don't come back together", async () => {
    const first: number[] = [];
    for (let i = 0; i < 12; i++) {
      const { a, s } = await busyServer();
      void a.loadAccount();
      await vi.advanceTimersByTimeAsync(3_100);
      first.push(s.asked[1]! - s.asked[0]!);
    }
    expect(new Set(first).size).toBeGreaterThan(9);
  });
  it("busy for CAPACITY.overload.retry.accountMs: it couldn't load, with Try again", async () => {
    const { a } = await busyServer();
    const loading = a.loadAccount();
    await vi.advanceTimersByTimeAsync(CAPACITY.overload.retry.accountMs + 20_000);
    await loading;
    expect(a.account()).toMatchObject({ failed: "server", config: { accounts: false } });
  });
  it("a newer load ends the older one's asking", async () => {
    const { a, s } = await busyServer();
    const old = a.loadAccount();
    await vi.advanceTimersByTimeAsync(10_000);
    s.busy = false;
    await a.retryAccount();
    await vi.advanceTimersByTimeAsync(60_000);
    await old;
    const asked = s.asked.length;
    await vi.advanceTimersByTimeAsync(60_000);
    expect(s.asked.length).toBe(asked);
    expect(a.account().profile?.user.id).toBe("u");
  });
  it("Try again waits in line for its whole time: the page's own ask, on while it failed, never takes its place (Dec 24)", async () => {
    const { a, s } = await busyServer();
    const busy = globalThis.fetch;
    vi.stubGlobal("fetch", async (path: string) => (path.startsWith("/api/me") ? Response.json({ message: "nope" }, { status: 500 }) : busy(path)));
    const first = a.loadAccount();
    await vi.advanceTimersByTimeAsync(1_000);
    await first;
    expect(a.account().failed).toBe("server");
    vi.stubGlobal("fetch", busy);
    let over = false;
    const again = a.retryAccount().then(() => (over = true));
    await vi.advanceTimersByTimeAsync(CAPACITY.overload.retry.accountMs * 0.9);
    expect(over).toBe(false);
    s.busy = false;
    await vi.advanceTimersByTimeAsync(CAPACITY.overload.retry.maxMs * 1.5);
    await again;
    expect(a.account()).toMatchObject({ failed: null, profile: { user: { id: "u" } } });
  });
  it("each ask says how this device stands now: a game another tab began while it waited is never settled as left", async () => {
    const kept = new Map<string, string>();
    vi.stubGlobal("localStorage", { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v), removeItem: (k: string) => void kept.delete(k) });
    const { a, s } = await busyServer();
    const calls: string[] = [];
    const real = globalThis.fetch;
    vi.stubGlobal("fetch", (path: string, init?: RequestInit) => (path.startsWith("/api/me") && calls.push(`${init?.method ?? "GET"} ${path}`), real(path, init)));
    const loading = a.loadAccount();
    await vi.advanceTimersByTimeAsync(10);
    expect(calls).toEqual(["POST /api/me?settle=1"]);
    kept.set("brc.soloLive", JSON.stringify({ at: Date.now() }));
    await vi.advanceTimersByTimeAsync(10_000);
    expect(calls.length).toBeGreaterThan(1);
    expect(new Set(calls.slice(1))).toEqual(new Set(["GET /api/me"]));
    s.busy = false;
    await vi.advanceTimersByTimeAsync(CAPACITY.overload.retry.maxMs * 1.5);
    await loading;
  });
  it("a sign-in whose account couldn't be read waits in line for it, the code sent once", async () => {
    const { a, s } = await busyServer();
    s.busy = false;
    await a.loadAccount();
    s.busy = true;
    let codes = 0;
    const real = globalThis.fetch;
    vi.stubGlobal("fetch", (path: string, init?: RequestInit) => {
      if (path === "/api/auth/email/verify") return codes++, Promise.resolve(Response.json(BUSY, { status: 503 }));
      return path.startsWith("/api/me") && !s.busy ? Promise.resolve(Response.json({ ...PROFILE, user: { ...PROFILE.user, signedIn: true } })) : real(path, init);
    });
    const signing = a.verifyEmailCode("ann@example.com", "123456");
    await vi.advanceTimersByTimeAsync(20_000);
    expect(a.account().profile?.user.signedIn).toBeFalsy();
    // (The sign-in box says so meanwhile: the splash has gone.)
    expect(a.account().inLine).toBe(true);
    s.busy = false;
    await vi.advanceTimersByTimeAsync(CAPACITY.overload.retry.maxMs * 1.5);
    await signing;
    expect([codes, a.account().profile?.user.signedIn]).toEqual([1, true]);
    expect(a.account().inLine).toBe(false);
  });
  it("a sign-in to another account whose wait runs out fails, and the account from before isn't shown for it", async () => {
    const { a, s } = await busyServer();
    const other = { ...PROFILE, user: { ...PROFILE.user, id: "before", signedIn: true } };
    const real = globalThis.fetch;
    vi.stubGlobal("fetch", (path: string, init?: RequestInit) => {
      if (path === "/api/auth/email/verify") return Promise.resolve(Response.json(BUSY, { status: 503 }));
      return path.startsWith("/api/me") && !s.busy ? Promise.resolve(Response.json(other)) : real(path, init);
    });
    s.busy = false;
    await a.loadAccount();
    expect(a.account().profile?.user.id).toBe("before");
    s.busy = true;
    const signing = a.verifyEmailCode("ann@example.com", "123456").then(
      () => "signed in",
      (e: Error) => e.message,
    );
    await vi.advanceTimersByTimeAsync(CAPACITY.overload.retry.accountMs + 20_000);
    expect(await signing).toBe(BUSY.message);
    expect(a.account()).toMatchObject({ profile: null, failed: "server", inLine: false });
    // (Try again: the account it signed in to.)
    other.user = { ...other.user, id: "ann" };
    s.busy = false;
    await a.retryAccount();
    expect(a.account()).toMatchObject({ profile: { user: { id: "ann" } }, failed: null });
  });
  it("another read is asked again a few times; an action never", async () => {
    const { a, s } = await busyServer();
    // (Only its own two: another load's reads can still be on their way.)
    const calls: string[] = [];
    const real = globalThis.fetch;
    vi.stubGlobal("fetch", (path: string, init?: RequestInit) => (/quests|buy/.test(path) && calls.push(init?.method ?? "GET"), real(path, init)));
    const read = a.api("/api/quests").catch((e: Error) => e.message);
    await vi.advanceTimersByTimeAsync(60_000);
    expect(await read).toBe(BUSY.message);
    expect(calls).toHaveLength(CAPACITY.overload.retry.tries);
    const act = a.api("/api/shop/buy", { method: "POST" }).catch((e: Error) => e.message);
    await vi.advanceTimersByTimeAsync(60_000);
    expect(await act).toBe(BUSY.message);
    expect(calls.filter((m) => m === "POST")).toHaveLength(1);
    expect(s.busy).toBe(true);
  });
});

describe("the bosses an account has unlocked (unlocks.ts; the Handbook tells of them, Eric, Dec 26)", () => {
  it("signed out, they're let go at once; an answer still on its way for the account that left changes nothing", async () => {
    const GUEST = { ...PROFILE, user: { ...PROFILE.user, id: "guest" } };
    let late: ((r: Response) => void) | null = null;
    let wait = false;
    const tower = () => Response.json({ unlocked: ["stranger"], beaten: [{ boss: "stranger", difficulty: null }], best: { solo: 10 } });
    vi.stubGlobal("fetch", async (path: string) => {
      if (path.startsWith("/api/auth/config")) return Response.json(CONFIG);
      if (path === "/api/auth/logout") return Response.json(GUEST);
      if (path === "/api/tower") return wait ? new Promise<Response>((ok) => (late = ok)) : tower();
      return Response.json(PROFILE);
    });
    await loadAccount();
    refreshUnlocks();
    await vi.waitFor(() => expect(unlockedNow()).toEqual(["stranger"]));
    wait = true;
    refreshUnlocks();
    await vi.waitFor(() => expect(late).not.toBeNull());
    await signOut();
    expect(unlockedNow()).toEqual([]);
    expect(beatenNow().size).toBe(0);
    late!(tower());
    await new Promise((r) => setTimeout(r, 20));
    expect(unlockedNow()).toEqual([]);
  });

  it("this device's parties go with it: their seats, names and lobbies, and the lobby home goes back to, and nothing else it keeps (Dec 30)", async () => {
    const theirs = ["brc.crowdparty.ABCDE", "brc.crowdparty.ABCDE.last", "brc.crowdparty.current", "brc.crowdparty.screen", "brc.crowdparty.pass", "brc.party.FGHJK", "brc.party.FGHJK.last", "brc.towerparty.current", "brc.current", "brc.squads.current"];
    const kept: Record<string, string> = Object.fromEntries([...theirs, "brc.matchmaking", "brc.name"].map((k) => [k, "x"]));
    const own = (v: unknown) => ({ value: v, enumerable: false });
    vi.stubGlobal("localStorage", Object.defineProperties(kept, { getItem: own((k: string) => kept[k] ?? null), setItem: own((k: string, v: string) => void (kept[k] = v)), removeItem: own((k: string) => void delete kept[k]) }));
    vi.stubGlobal("fetch", async (path: string) => Response.json(path.startsWith("/api/auth/config") ? CONFIG : PROFILE));
    await loadAccount();
    await signOut();
    expect(Object.keys(kept).filter((k) => theirs.includes(k))).toEqual([]);
    expect(kept).toMatchObject({ "brc.matchmaking": "x", "brc.name": "x" });
  });
});

describe("what you close stays closed (Dec 30)", () => {
  it("every \"seen\" and \"don't show this again\" outlives a page reloaded or left right after (keepalive), and so does chat's switch", async () => {
    const notices = {
      chatMod: { notice: { id: 1, kind: "warn", at: 1, until: null, note: null } },
      pointsBack: { modes: [{ mode: "1v1", points: 18 }], upTo: 7 },
      locker: { welcome: { notice: true }, scoresheets: { crate: { notice: true } } },
    };
    const sent = new Map<string, boolean>();
    vi.stubGlobal("fetch", async (path: string, init?: RequestInit) => {
      if (init?.method && init.method !== "GET" && !path.startsWith("/api/me?")) sent.set(path, !!init.keepalive);
      return Response.json(path.startsWith("/api/auth/config") ? CONFIG : { ...PROFILE, ...notices });
    });
    // (One account for all of them: a test above starts the modules over, so this file's own import may be another.)
    const a = await import("../src/account.ts");
    await a.loadAccount();
    const { chargebackSeen, headsUpOff } = await import("../src/payments.ts");
    const { seenPrizes } = await import("../src/events.ts");
    const { squadHeadsUp } = await import("../src/tower.ts");
    sent.clear();
    await Promise.all([a.pointsBackSeen(), a.chatNoticeSeen(), a.forgerNoticeSeen(), a.welcomeNoticeSeen(), a.updateChatOn(true), chargebackSeen(), headsUpOff(), seenPrizes().catch(() => undefined)]);
    squadHeadsUp.no(true);
    await vi.waitFor(() => expect(sent.size).toBe(9));
    expect(Object.fromEntries(sent)).toEqual(
      Object.fromEntries(
        ["/api/me/points-back", "/api/chat/notice", "/api/locker/forge-crate/seen", "/api/locker/welcome/seen", "/api/me", "/api/buy/notice", "/api/buy/heads-up", "/api/events/prizes/seen", "/api/tower/notice"].map((p) => [p, true]),
      ),
    );
  });
});
