import { TUTORIAL } from "@chessroyale/core";
import { beforeEach, expect, it, vi } from "vitest";

/** Whether the Welcome Chest waits, for every screen that offers it (welcome-chest/unseen.ts). */

const kept = new Map<string, string>();
vi.stubGlobal("localStorage", { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v), removeItem: (k: string) => void kept.delete(k) });
let profile: { user: { id: string }; tutorials: string[]; locker: { chest?: "ready" } };
vi.mock("../src/account.ts", () => ({ account: () => ({ profile }) }));
const { chestOpened, chestRefused, chestWaits, setChestUnseen } = await import("../src/welcome-chest/unseen.ts");

beforeEach(() => {
  kept.clear();
  profile = { user: { id: "ann" }, tutorials: [...TUTORIAL.parts], locker: {} };
});

it("waits by the server's word, or while an opening's cards haven't shown, for that account alone", () => {
  expect([chestWaits(), chestOpened()]).toEqual([false, true]);
  profile.locker = { chest: "ready" };
  expect([chestWaits(), chestOpened()]).toEqual([true, false]);
  profile.locker = {};
  setChestUnseen(true);
  expect([chestWaits(), chestOpened()]).toEqual([true, false]);
  profile.user.id = "bo";
  expect(chestWaits()).toBe(false);
});

it("isn't opened with a tutorial left to finish", () => {
  profile.tutorials = TUTORIAL.parts.slice(1);
  expect([chestWaits(), chestOpened()]).toEqual([false, false]);
});

it("takes only the server's own no as a refusal: never a lost answer, a busy server or a limit", () => {
  const of = (status?: number) => chestRefused(Object.assign(new Error("no"), status === undefined ? {} : { status }));
  expect([400, 404].map(of)).toEqual([true, true]);
  expect([undefined, 0, 401, 429, 500, 502, 503].map(of).some(Boolean)).toBe(false);
});
