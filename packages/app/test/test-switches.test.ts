import { afterEach, describe, expect, it, vi } from "vitest";
import type { AccountState, Profile } from "../src/account.ts";
import { PREVIEW_TOWN, RIDES } from "@chessroyale/core";
import { TOWN_ASKED, bannerPlusFor, drawAsked, rideScaleFor, rideScaleValue, testParams, testSwitchesFor, timingSeconds } from "../src/test-switches.ts";

/**
 * The address's test switches (?debug, ?win=1, ?rounds=2, ?pool=, …; docs/areas/ops.md, "Test switches"): only for an
 * admin, where the server has TEST_SWITCHES on, or on Vite's dev server. For anyone else they're ignored.
 */

const config = { accounts: true, google: true, email: true };
const profile = (admin?: boolean) => ({ user: { id: "u", name: "P", icon: "", signedIn: true, email: null, google: false }, stats: {}, rating: null, recent: [], ...(admin ? { admin } : {}) }) as unknown as Profile;
const state = (s: Partial<AccountState>): AccountState => ({ config: null, profile: null, ...s });

describe("who may use them", () => {
  it("a player on the real site: never", () => {
    expect(testSwitchesFor(false, state({}))).toBe(false);
    expect(testSwitchesFor(false, state({ config, profile: profile() }))).toBe(false);
    expect(testSwitchesFor(false, state({ config: { ...config, testSwitches: false }, profile: profile(false) }))).toBe(false);
  });
  it("an admin, a server with TEST_SWITCHES on (local, e2e, staging), or the dev server", () => {
    expect(testSwitchesFor(false, state({ config, profile: profile(true) }))).toBe(true);
    expect(testSwitchesFor(false, state({ config: { ...config, testSwitches: true }, profile: profile() }))).toBe(true);
    expect(testSwitchesFor(true, state({}))).toBe(true);
  });
});

describe("reading them", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });
  it("the address's query when allowed; an empty one when not, so every switch reads as absent", () => {
    vi.stubGlobal("location", { search: "?debug&win=1&rounds=2&pool=x" });
    vi.stubEnv("DEV", true);
    expect(testParams().get("win")).toBe("1");
    expect(testParams().get("rounds")).toBe("2");
    vi.stubEnv("DEV", false);
    expect([...testParams().keys()]).toEqual([]);
  });
  it("no address (Node): none", () => {
    vi.stubGlobal("location", undefined);
    expect([...testParams().keys()]).toEqual([]);
  });
});

describe("?bannerplus= and ?talkplus= (Eric, Oct 24: a URL to try the lengths)", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.resetModules();
  });
  it("seconds, 0 to 3, as ms; anything else is ignored", () => {
    expect(timingSeconds("0")).toBe(0);
    expect(timingSeconds("0.5")).toBe(500);
    expect(timingSeconds("0.75")).toBe(750);
    expect(timingSeconds("1")).toBe(1000);
    expect(timingSeconds("3")).toBe(3000);
    for (const bad of [null, "", " ", "-1", "3.5", "abc", "1s", "Infinity", "NaN"]) expect(timingSeconds(bad), String(bad)).toBeNull();
  });
  it("counts only where the test switches do, and only for a game on this device (online: the server's default)", () => {
    expect(bannerPlusFor(1000, () => true, true)).toBe(1000);
    expect(bannerPlusFor(0, () => true, true)).toBe(0);
    expect(bannerPlusFor(1000, () => false, true)).toBeNull();
    expect(bannerPlusFor(1000, () => true, false)).toBeNull();
    expect(bannerPlusFor(null, () => true, true)).toBeNull();
  });
  it("read from the address once, as the page opens; whether it counts, each time", async () => {
    vi.stubGlobal("location", { search: "?bannerplus=1&talkplus=0.5" });
    vi.resetModules();
    const sw = await import("../src/test-switches.ts");
    vi.stubEnv("DEV", true);
    expect(sw.bannerPlusAsked()).toBe(1000);
    expect(sw.talkPlusMs()).toBe(500);
    // (A link that drops the query later keeps them for the page.)
    vi.stubGlobal("location", { search: "" });
    expect(sw.bannerPlusAsked()).toBe(1000);
    sw.timingOnDevice(false);
    expect(sw.bannerPlusAsked()).toBeNull();
    expect(sw.talkPlusMs()).toBe(500);
    sw.timingOnDevice(true);
    vi.stubEnv("DEV", false);
    expect(sw.bannerPlusAsked()).toBeNull();
    expect(sw.talkPlusMs()).toBe(0);
  });
});

describe("?pool= (a queue of its own)", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.resetModules();
  });
  it("kept after the address drops it (leaving a queue puts it back to /): the next PLAY still queues in the test's own pool", async () => {
    vi.stubGlobal("location", { search: "?debug&pool=raidscreen-desktop-abc" });
    vi.resetModules();
    const sw = await import("../src/test-switches.ts");
    vi.stubEnv("DEV", true);
    expect(sw.queuePool()).toBe("raidscreen-desktop-abc");
    // (App's leave: history.replaceState(null, "", "/").)
    vi.stubGlobal("location", { search: "" });
    expect(sw.queuePool()).toBe("raidscreen-desktop-abc");
    // One in the address now wins.
    vi.stubGlobal("location", { search: "?pool=other" });
    expect(sw.queuePool()).toBe("other");
    // Never where the test switches don't count.
    vi.stubEnv("DEV", false);
    expect(sw.queuePool()).toBeNull();
  });
});

describe("?rideScale= (Eric, Nov 1: \"I wanna see it at 75%\")", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.resetModules();
  });
  it("a size from 0.5 to 1.25; anything else is ignored", () => {
    expect(rideScaleValue("0.75")).toBe(0.75);
    expect(rideScaleValue("0.5")).toBe(0.5);
    expect(rideScaleValue("1.25")).toBe(1.25);
    expect(rideScaleValue("1")).toBe(1);
    for (const bad of [null, "", " ", "0.4", "1.3", "-1", "abc", "75%", "Infinity", "NaN"]) expect(rideScaleValue(bad), String(bad)).toBeNull();
  });
  it("counts only where the test switches do; read from the address once, as the page opens; over every ride's own size", async () => {
    expect(rideScaleFor(0.75, () => true)).toBe(0.75);
    expect(rideScaleFor(0.75, () => false)).toBeNull();
    expect(rideScaleFor(null, () => true)).toBeNull();
    vi.stubGlobal("location", { search: "?rideScale=0.75" });
    vi.resetModules();
    const { rideScale } = await import("../src/components/rides/scale.ts");
    vi.stubEnv("DEV", true);
    vi.stubGlobal("location", { search: "" });
    expect(rideScale("riding-chirp")).toBe(0.75);
    expect(rideScale("moon-ride")).toBe(0.75);
    // Not allowed: each ride's own (RIDES.scale), else every ride's (RIDES.defaultScale: 0.75 since Nov 1, Eric: "0.75 is good").
    vi.stubEnv("DEV", false);
    expect(RIDES.defaultScale).toBe(0.75);
    expect(rideScale("riding-chirp")).toBe(RIDES.scale["riding-chirp"] ?? RIDES.defaultScale);
    expect(rideScale("moon-ride")).toBe(RIDES.scale["moon-ride"] ?? RIDES.defaultScale);
    expect(rideScale("not-a-ride")).toBe(RIDES.defaultScale);
  });
});

describe("?ride= (Dec 7: your pawn on a ride in the town, to check it in either renderer)", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.resetModules();
  });
  it("read from the address once, as the page opens; counts only where the test switches do; absent without it", async () => {
    vi.stubGlobal("location", { search: "?engine=3d&ride=riding-chirp" });
    vi.resetModules();
    const sw = await import("../src/test-switches.ts");
    vi.stubGlobal("location", { search: "" });
    vi.stubEnv("DEV", true);
    expect(sw.townRideAsked()).toBe("riding-chirp");
    vi.stubEnv("DEV", false);
    expect(sw.townRideAsked()).toBeNull();
    vi.resetModules();
    vi.stubEnv("DEV", true);
    expect((await import("../src/test-switches.ts")).townRideAsked()).toBeNull();
  });
});

describe("?engine= (Dec 7: the world engine draws everyone's town; `?engine=old` the old one, our own switch for now)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.resetModules();
  });
  it("the world engine unless the page opened with `?engine=old`; `?engine=3d` asks for the default", async () => {
    for (const [q, on] of [["", true], ["?engine=3d", true], ["?sky=night&engine=old", false], ["?engine=x", true]] as const) {
      vi.stubGlobal("location", { search: q });
      vi.resetModules();
      expect((await import("../src/test-switches.ts")).TOWN_ASKED.engine3d, q).toBe(on);
    }
  });
});

describe("the preview's town (Eric, Dec 7: a busy town on the preview only; settings.ts PREVIEW_TOWN)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.resetModules();
  });
  it("only the preview's host: chessroyale-preview on workers.dev; never hunchess.com or any other", async () => {
    const { previewHost } = await import("../src/test-switches.ts");
    expect(previewHost("chessroyale-preview.eric.workers.dev")).toBe(true);
    for (const h of ["hunchess.com", "www.hunchess.com", "chessroyale.eric.workers.dev", "chessroyale-preview.hunchess.com", "localhost", "chessroyale-preview.eric.workers.dev.evil.com", ""])
      expect(previewHost(h), h).toBe(false);
  });
  it("there, 25 more guests by default; `?crowd=N` overrides (0: none); elsewhere none unless asked", async () => {
    const crowd = async (hostname: string, search: string) => {
      vi.stubGlobal("location", { hostname, search });
      vi.resetModules();
      const sw = await import("../src/test-switches.ts");
      return [sw.TOWN_ASKED.crowd, sw.PREVIEW];
    };
    expect(await crowd("chessroyale-preview.eric.workers.dev", "")).toEqual([PREVIEW_TOWN.crowd, true]);
    expect(await crowd("chessroyale-preview.eric.workers.dev", "?crowd=52")).toEqual([52, true]);
    expect(await crowd("chessroyale-preview.eric.workers.dev", "?crowd=0")).toEqual([0, true]);
    expect(await crowd("hunchess.com", "")).toEqual([0, false]);
    expect(await crowd("hunchess.com", "?crowd=50")).toEqual([50, false]);
    expect(PREVIEW_TOWN).toMatchObject({ crowd: 25, riders: 12, ride: "riding-chirp" });
  });
});

describe("the town's pixel changes (Dec 6, the render pass: ?opaque, ?msaa=0, ?dpr=, ?lighthalf, ?snowcap=)", () => {
  it("none of them without its switch: the town draws as it always has", () => {
    const none = { opaque: false, msaa: true, dpr: 2, lightHalf: false, snowCap: null };
    expect(drawAsked(new URLSearchParams(""))).toEqual(none);
    expect(drawAsked(new URLSearchParams("sky=day&report&fps&msaa=1"))).toEqual(none);
    expect(TOWN_ASKED.draw).toEqual(none);
  });
  it("each with its switch; a value out of its range is ignored", () => {
    expect(drawAsked(new URLSearchParams("opaque&msaa=0&dpr=1.5&lighthalf&snowcap=1"))).toEqual({ opaque: true, msaa: false, dpr: 1.5, lightHalf: true, snowCap: 1 });
    for (const q of ["dpr=0.5", "dpr=3", "dpr=x", "dpr="]) expect(drawAsked(new URLSearchParams(q)).dpr).toBe(2);
    for (const q of ["snowcap=0", "snowcap=5", "snowcap=1.5", "snowcap="]) expect(drawAsked(new URLSearchParams(q)).snowCap).toBe(null);
  });
});
