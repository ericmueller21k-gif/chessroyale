import { TUTORIAL, type TutorialPartId } from "@chessroyale/core";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

/** Which finished part's free crate waits, and which is the first (tutorial/crates.ts). */

const kept = new Map<string, string>();
vi.stubGlobal("localStorage", { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v), removeItem: (k: string) => void kept.delete(k) });
let profile: { user: { id: string; signedIn?: boolean }; tutorials: TutorialPartId[]; locker: { items: { id: string; def: string }[]; tutorialCrates?: { part: TutorialPartId; item: string }[] } };
vi.mock("../src/account.ts", () => ({ account: () => ({ profile }) }));
let tests = false;
vi.mock("../src/test-switches.ts", () => ({ testSwitchesAllowed: () => tests, testParams: () => new URLSearchParams() }));
const { anyCrateWaits, crateComing, crateItems, crateToEarn, crateWaits, firstCrate, setCrateUnseen } = await import("../src/tutorial/crates.ts");

beforeEach(() => {
  kept.clear();
  tests = false;
  profile = { user: { id: "ann" }, tutorials: ["crowd", "duel"], locker: { items: [], tutorialCrates: [] } };
});
afterEach(() => void ((TUTORIAL as { crates: boolean }).crates = true));

it("waits for each finished part the server hasn't opened one for, and for none that isn't finished", () => {
  expect(TUTORIAL.parts.filter(crateWaits)).toEqual(["crowd", "duel"]);
  profile.locker.tutorialCrates = [{ part: "crowd", item: "a" }];
  expect(TUTORIAL.parts.filter(crateWaits)).toEqual(["duel"]);
  profile.tutorials = [];
  expect(anyCrateWaits()).toBe(false);
});

it("still waits while its item hasn't shown on this device, for that account alone", () => {
  profile.locker.tutorialCrates = [{ part: "crowd", item: "a" }, { part: "duel", item: "b" }];
  setCrateUnseen("crowd", true);
  setCrateUnseen("duel", true);
  setCrateUnseen("duel", false);
  expect(TUTORIAL.parts.filter(crateWaits)).toEqual(["crowd"]);
  profile.user.id = "bo";
  expect(anyCrateWaits()).toBe(false);
});

it("the walk follows the first crate whose item is shown, whichever part's: one that never showed isn't it", () => {
  expect(firstCrate("duel")).toBe(true);
  profile.locker.tutorialCrates = [{ part: "duel", item: "b" }];
  setCrateUnseen("duel", true);
  expect([firstCrate("duel"), firstCrate("crowd")]).toEqual([true, true]);
  setCrateUnseen("duel", false);
  expect(firstCrate("crowd")).toBe(false);
});

it("walks again through the items you still have whose card has shown, the first opened first; deleted, there are none", () => {
  profile.locker = { items: [{ id: "b", def: "skateboard" }, { id: "a", def: "top-hat" }, { id: "x", def: "newer-than-this-page" }], tutorialCrates: ["a", "gone", "x", "b"].map((item, i) => ({ part: TUTORIAL.parts[i]!, item })) };
  expect(crateItems().map((i) => i.id)).toEqual(["a", "b"]);
  setCrateUnseen(TUTORIAL.parts[0]!, true);
  expect(crateItems().map((i) => i.id)).toEqual(["b"]);
  profile.locker.items = [];
  expect(crateItems()).toEqual([]);
});

it("a part the server hasn't got the finish of has its crate on the way, not waiting", () => {
  expect([crateComing("boss"), crateWaits("boss")]).toEqual([true, false]);
  expect([crateComing("duel"), crateWaits("duel")]).toEqual([false, true]);
  (TUTORIAL as { crates: boolean }).crates = false;
  expect(crateComing("boss")).toBe(false);
});

it("nothing waits with the switch off, or from a server that says nothing of crates", () => {
  delete profile.locker.tutorialCrates;
  expect(anyCrateWaits()).toBe(false);
  profile.locker.tutorialCrates = [];
  (TUTORIAL as { crates: boolean }).crates = false;
  expect([anyCrateWaits(), crateItems()]).toEqual([false, []]);
});

it("a part not finished yet still has its crate to earn; a finished one, the locker's walk, or with the crates off, none", () => {
  profile.user.signedIn = true;
  expect([...TUTORIAL.parts, "chest"].filter(crateToEarn)).toEqual(TUTORIAL.parts.filter((p) => p !== "crowd" && p !== "duel"));
  (TUTORIAL as { crates: boolean }).crates = false;
  expect(TUTORIAL.parts.some(crateToEarn)).toBe(false);
});
