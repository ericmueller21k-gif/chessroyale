import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { QUESTS } from "@chessroyale/core";
import { autoOpenWaits, nextDayIn, noteQuestsClosed, questsClosedAt, QUESTS_CLOSED_KEY } from "../src/quests.ts";
import { bossCratesShown, readShowUnowned, saveShowUnowned, SHOW_UNOWNED_KEY } from "../src/boss-crate-rows.ts";

const H = 3_600_000;
let store: Map<string, string>;
beforeEach(() => {
  store = new Map();
  vi.stubGlobal("localStorage", {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, String(v)),
    removeItem: (k: string) => void store.delete(k),
  });
});
afterEach(() => vi.unstubAllGlobals());

describe("the quests overlay's 48 hours between opening by itself (Eric, Nov 24; 48 since Dec 17)", () => {
  it("is 48 hours", () => expect(QUESTS.autoOpenGapHours).toBe(48));
  it("never closed: it may open by itself", () => expect(autoOpenWaits(null, 1_000)).toBe(false));
  it("closed (or opened by itself) at t: it waits until t + 48 h, then may open again", () => {
    const t = 1_700_000_000_000;
    expect(autoOpenWaits(t, t)).toBe(true);
    expect(autoOpenWaits(t, t + 1 * H)).toBe(true);
    expect(autoOpenWaits(t, t + 24 * H)).toBe(true);
    expect(autoOpenWaits(t, t + 48 * H - 1)).toBe(true);
    expect(autoOpenWaits(t, t + 48 * H)).toBe(false);
    expect(autoOpenWaits(t, t + 72 * H)).toBe(false);
  });
  it("a clock set back before the close doesn't hold it forever", () => expect(autoOpenWaits(10 * H, 1 * H)).toBe(false));
  it("per account on this device: one account's close doesn't hold another's", () => {
    noteQuestsClosed("a", 5_000);
    noteQuestsClosed("b", 9_000);
    expect(questsClosedAt("a")).toBe(5_000);
    expect(questsClosedAt("b")).toBe(9_000);
    expect(questsClosedAt("c")).toBeNull();
    expect(JSON.parse(store.get(QUESTS_CLOSED_KEY)!)).toEqual({ a: 5_000, b: 9_000 });
  });
  it("no storage: never held (as before)", () => {
    const fail = () => {
      throw new Error("no storage");
    };
    vi.stubGlobal("localStorage", { getItem: fail, setItem: fail, removeItem: fail });
    noteQuestsClosed("a");
    expect(questsClosedAt("a")).toBeNull();
  });
});

describe("the day turning with home open (Dec 24)", () => {
  it("counts by the time gone since the answer, whatever date the phone thinks it is", () => {
    const a = { now: 1_000_000, dailyResetAt: 1_000_000 + 2 * H } as Parameters<typeof nextDayIn>[0];
    for (const phone of [0, 1_000_000, 9_000_000_000]) {
      expect(nextDayIn(a, phone, phone)).toBe(2 * H);
      expect(nextDayIn(a, phone, phone + H)).toBe(H);
      expect(nextDayIn(a, phone, phone + 3 * H)).toBe(0);
      expect(nextDayIn(a, phone, phone - H), "a clock set back since").toBe(2 * H);
    }
  });
});

describe("the Crates tab's boss crates: Show unowned (Eric, Nov 24)", () => {
  const crates = [{ id: "x" }, { id: "y" }, { id: "z" }];
  const held: Record<string, number> = { y: 2 };
  const n = (c: { id: string }) => held[c.id] ?? 0;
  it("unchecked: only the ones you hold", () => expect(bossCratesShown(crates, n, false).map((c) => c.id)).toEqual(["y"]));
  it("checked: every one, in order", () => expect(bossCratesShown(crates, n, true).map((c) => c.id)).toEqual(["x", "y", "z"]));
  it("none held, unchecked: none (the tab says so)", () => expect(bossCratesShown(crates, () => 0, false)).toEqual([]));
  it("unchecked by default; the choice is remembered on this device", () => {
    expect(readShowUnowned()).toBe(false);
    saveShowUnowned(true);
    expect(store.get(SHOW_UNOWNED_KEY)).toBe("1");
    expect(readShowUnowned()).toBe(true);
    saveShowUnowned(false);
    expect(readShowUnowned()).toBe(false);
  });
});
