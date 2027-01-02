import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FRONT_DOOR, LEAVES, type RankedLeaves } from "@chessroyale/core";

/** An information pop-up shows once (Eric, Jan 1; app/src/seen-once.ts). Its hook on real screens: e2e/home-ranked.spec.ts. */

let uid = "ann";
vi.mock("../src/account.ts", () => ({ account: () => ({ profile: { user: { id: uid } } }) }));

let kept: Map<string, string>;
let broken = false;
beforeEach(() => {
  uid = "ann";
  broken = false;
  kept = new Map();
  const storage = (f: () => unknown) => {
    if (broken) throw new Error("no storage");
    return f();
  };
  vi.stubGlobal("localStorage", { getItem: (k: string) => storage(() => kept.get(k) ?? null), setItem: (k: string, v: string) => storage(() => kept.set(k, v)) });
  vi.useFakeTimers();
  vi.resetModules();
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

/** The module as a page just loaded has it: nothing remembered but what the device keeps. */
const load = async () => {
  vi.resetModules();
  return import("../src/seen-once.ts");
};
const S = FRONT_DOOR.noticeSeenMs;

describe("seen once", () => {
  it("closed with its X: seen, after a reload too; a new event after it isn't", async () => {
    const page = await load();
    expect(page.wasSeen("leave:1v1:1")).toBe(false);
    page.markSeen("leave:1v1:1");
    expect(page.wasSeen("leave:1v1:1")).toBe(true);
    const again = await load();
    expect(again.wasSeen("leave:1v1:1")).toBe(true);
    expect(again.wasSeen("leave:1v1:2")).toBe(false);
    expect(again.pickNotice(["leave:1v1:1", "leave:crowd:5"], null)).toBe("leave:crowd:5");
  });

  it("three seconds on the screen: seen, and it stays up where it is until the screen is drawn again", async () => {
    const { afterSeenFor, markSeen, pickNotice } = await load();
    const done = vi.fn(() => markSeen("a"));
    afterSeenFor(() => true, done);
    vi.advanceTimersByTime(S - 1);
    expect(done).not.toHaveBeenCalled();
    expect(pickNotice(["a"], null)).toBe("a");
    vi.advanceTimersByTime(1);
    expect(done).toHaveBeenCalledOnce();
    vi.advanceTimersByTime(10 * S);
    expect(done).toHaveBeenCalledOnce();
    expect(pickNotice(["a"], "a"), "still up").toBe("a");
    expect(pickNotice(["a"], null), "the next time").toBe(null);
    // (One that matters more takes its place; one that matters less waits.)
    expect(pickNotice(["new", "a"], "a")).toBe("new");
    expect(pickNotice(["a", "new"], "a")).toBe("a");
  });

  it("gone after two seconds: not seen, and its count starts over", async () => {
    const { afterSeenFor } = await load();
    const done = vi.fn();
    const stop = afterSeenFor(() => true, done);
    vi.advanceTimersByTime(2_000);
    stop();
    vi.advanceTimersByTime(S);
    expect(done).not.toHaveBeenCalled();
    afterSeenFor(() => true, done);
    vi.advanceTimersByTime(2_000);
    expect(done).not.toHaveBeenCalled();
    vi.advanceTimersByTime(S - 2_000);
    expect(done).toHaveBeenCalledOnce();
  });

  it("counts only while it could be seen: not in a hidden tab, nor under something else", async () => {
    const { afterSeenFor, inSight } = await load();
    const text = {};
    const el = { getBoundingClientRect: () => ({ left: 0, top: 0, width: 10, height: 10 }), contains: (e: unknown) => e === text } as unknown as Element;
    const doc = { visibilityState: "visible", elementFromPoint: (): unknown => text };
    vi.stubGlobal("document", doc);
    const done = vi.fn();
    afterSeenFor(() => inSight(el), done);
    vi.advanceTimersByTime(2_000);
    doc.visibilityState = "hidden";
    vi.advanceTimersByTime(60_000);
    doc.visibilityState = "visible";
    doc.elementFromPoint = () => ({});
    vi.advanceTimersByTime(60_000);
    doc.elementFromPoint = () => null;
    vi.advanceTimersByTime(60_000);
    expect(done).not.toHaveBeenCalled();
    doc.elementFromPoint = () => text;
    vi.advanceTimersByTime(S - 2_000);
    expect(done).toHaveBeenCalledOnce();
    expect(inSight(null)).toBe(false);
  });

  it("two accounts on one device each have their own, in one short list", async () => {
    const { SEEN_ONCE_KEY, markSeen, wasSeen } = await load();
    markSeen("leave:1v1:1");
    uid = "bo";
    expect(wasSeen("leave:1v1:1")).toBe(false);
    for (let i = 0; i < 200; i++) markSeen(`leave:1v1:${i}`);
    expect((JSON.parse(kept.get(SEEN_ONCE_KEY)!) as string[]).length).toBeLessThanOrEqual(60);
  });

  it("no storage, or something else in it: this page remembers", async () => {
    const { SEEN_ONCE_KEY, markSeen, wasSeen } = await load();
    kept.set(SEEN_ONCE_KEY, '{"not":"a list"}');
    expect(wasSeen("a")).toBe(false);
    broken = true;
    markSeen("a");
    expect(wasSeen("a")).toBe(true);
    expect(wasSeen("b")).toBe(false);
  });

  it("an error stays until its X; what just happened here is this page's alone", async () => {
    const { SEEN_ONCE_KEY, STAYS, markSeen, newEvent, wasSeen } = await load();
    markSeen(`${STAYS}note`);
    expect(wasSeen(`${STAYS}note`)).toBe(false);
    const [one, two] = [newEvent(), newEvent()];
    markSeen(one);
    expect([wasSeen(one), wasSeen(two)]).toEqual([true, false]);
    expect(kept.has(SEEN_ONCE_KEY)).toBe(false);
  });
});

describe("home's notes from your leaves", () => {
  const l = (o: Partial<RankedLeaves>): RankedLeaves => ({ marks: 0, level: 0, lockedUntil: null, lock: null, delaySec: 0, nextDodge: { rp: 0, lockoutMin: 0 }, dodged: null, lastAt: null, ...o });

  it("each is named by its leave: the same one whatever it says by then, a new one for the next leave, each mode its own", async () => {
    const { leaveNotices } = await import("../src/ranked.ts");
    const ids = (one: RankedLeaves | null, crowd: RankedLeaves | null = null) => leaveNotices({ leaves: one, modeLeaves: { crowd, squads: null } }).map((n) => n.id);
    expect(ids(null)).toEqual([]);
    expect(ids(l({ marks: 1, lastAt: 7 }))).toEqual([]);
    const dodged = l({ marks: LEAVES.noteAt, lastAt: 7, dodged: { at: 7, rp: 10 } });
    expect(ids(dodged)).toEqual(["leave:1v1:7"]);
    // (Half an hour on, it says to finish games instead: the same leave.)
    expect(ids({ ...dodged, dodged: null })).toEqual(["leave:1v1:7"]);
    expect(ids({ ...dodged, dodged: { at: 9, rp: 10 }, lastAt: 9 })).toEqual(["leave:1v1:9"]);
    expect(ids(dodged, l({ marks: LEAVES.noteAt, lastAt: 8 }))).toEqual(["leave:1v1:7", "leave:crowd:8"]);
  });
});
