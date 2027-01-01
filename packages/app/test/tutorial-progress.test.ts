import { TUTORIAL } from "@chessroyale/core";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/** What the app tells the server of the tutorials (tutorial/progress.ts): a start, a finish, and a finish kept until it's taken. */

const kept = new Map<string, string>();
const storage = { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v), removeItem: (k: string) => void kept.delete(k) };
vi.stubGlobal("localStorage", storage);

let profile: { user: { id: string; signedIn: boolean }; admin?: boolean; tutorials?: string[]; tutorialsWaiting?: string[]; towerTutorialBegun?: true } | null;
let calls: string[];
let answer: (what: string, part: string) => unknown;
const refreshed = vi.fn(async () => undefined);
vi.mock("../src/account.ts", () => ({
  account: () => ({ profile }),
  api: async (path: string, init: { body: string }) => {
    const what = path.split("/").pop()!;
    const { part, user } = JSON.parse(init.body) as { part: string; user: string };
    expect(user).toBe(profile!.user.id);
    calls.push(`${what} ${part}`);
    return answer(what, part);
  },
  noteTutorials: (t: string[]) => void (profile = { ...profile!, tutorials: t }),
  noteTutorialTaken: (part: string) => void (profile = { ...profile!, tutorialsWaiting: profile!.tutorialsWaiting?.filter((p) => p !== part) }),
  refreshProfile: () => refreshed(),
}));
let { finishedTutorials, sendFinished, tutorialFinished, tutorialStarted } = await import("../src/tutorial/progress.ts");

const offline = () => {
  throw new Error("offline");
};
/** A page loaded afresh: what it kept in memory is gone. */
const reload = async () => {
  vi.resetModules();
  ({ finishedTutorials, sendFinished, tutorialFinished, tutorialStarted } = await import("../src/tutorial/progress.ts"));
};
beforeEach(async () => {
  await reload();
  vi.useFakeTimers();
  kept.clear();
  calls = [];
  refreshed.mockClear();
  profile = { user: { id: "ann", signedIn: true }, tutorials: [] };
  answer = (what, part) => (what === "finish" ? { finished: [...(profile!.tutorials ?? []), part] } : { ok: true });
});
afterEach(() => vi.useRealTimers());
const settle = () => vi.advanceTimersByTimeAsync(0);

describe("who has tutorials", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.stubGlobal("location", undefined);
  });

  it("on the real site: admins until they're live, then everyone signed in; never a guest, and the address opens none for others", async () => {
    vi.stubEnv("DEV", false);
    vi.stubGlobal("location", { search: "?tutorial=crowd&quick" });
    const { hasTutorials, tutorialAsked } = await import("../src/tutorial/open.ts");
    expect([hasTutorials(), tutorialAsked()]).toEqual([TUTORIAL.live, null]);
    profile!.user.signedIn = false;
    expect([hasTutorials(), tutorialAsked()]).toEqual([false, null]);
    profile = null;
    expect([hasTutorials(), tutorialAsked()]).toEqual([false, null]);
    profile = { user: { id: "ann", signedIn: true }, admin: true };
    expect([hasTutorials(), tutorialAsked()]).toEqual([true, { part: "crowd", at: null }]);
  });
});

describe("a new account", () => {
  it("has the tutorials' list once: not over an open one, not while a match is on, and not again though the server never heard of it", async () => {
    const { closeTutorial, openTutorial, realMatches, showTutorials, tutorialOpen, tutorialsListed } = await import("../src/tutorial/open.ts");
    const { takeIn, tutorialWaits } = await import("../src/tutorial/progress.ts");
    const waiting = () => (profile = { user: { id: "ann", signedIn: true }, tutorials: [], tutorialsWaiting: ["crowd", "tower"] });
    waiting();
    openTutorial("duel");
    takeIn("crowd");
    expect([tutorialOpen()?.part, tutorialsListed()]).toEqual(["duel", false]);
    closeTutorial();
    const match = { closed: false };
    realMatches.add(match);
    takeIn("crowd");
    expect([tutorialsListed(), tutorialWaits("crowd")]).toEqual([false, false]);
    match.closed = true;
    expect(tutorialWaits("crowd")).toBe(true);
    takeIn("crowd");
    // (The list alone: the first part waits for its Play.)
    expect([tutorialsListed(), tutorialOpen()]).toEqual([true, null]);
    showTutorials(false);
    waiting();
    expect([tutorialWaits("crowd"), tutorialWaits("tower")]).toEqual([false, true]);
    profile = { ...waiting(), user: { id: "bo", signedIn: true } };
    expect(tutorialWaits("crowd")).toBe(true);
  });

  it("that opened the list itself doesn't have it opened again", async () => {
    const { listSeen, tutorialWaits } = await import("../src/tutorial/progress.ts");
    profile = { user: { id: "ann", signedIn: true }, tutorials: [], tutorialsWaiting: ["crowd", "tower"] };
    listSeen();
    expect([tutorialWaits("crowd"), tutorialWaits("tower")]).toEqual([false, true]);
  });
});

describe("a new account that's busy", () => {
  it("isn't taken in during a search, a party or an invite; nothing is spent, and whoever waits is told as it ends", async () => {
    const { busyChanged, setBusy, tutorialOpen, watchTutorials } = await import("../src/tutorial/open.ts");
    const { takeIn, tutorialDue, tutorialWaits } = await import("../src/tutorial/progress.ts");
    profile = { user: { id: "ann", signedIn: true }, tutorials: [], tutorialsWaiting: ["crowd", "tower"] };
    let busy = true;
    setBusy(() => busy);
    busyChanged();
    const told = vi.fn();
    watchTutorials(told);
    takeIn("crowd");
    takeIn("tower");
    expect([tutorialOpen(), tutorialWaits("crowd"), kept.size, profile.tutorialsWaiting]).toEqual([null, false, 0, ["crowd", "tower"]]);
    // (Still to come all the same: what home goes by to stay dark.)
    expect([tutorialDue("crowd"), tutorialDue("duel")]).toEqual([true, false]);
    busyChanged();
    expect(told).not.toHaveBeenCalled();
    busy = false;
    busyChanged();
    expect(told).toHaveBeenCalledTimes(1);
    takeIn("tower");
    expect(tutorialOpen()?.part).toBe("tower");
  });

  it("the tower's door: an older account that has never climbed is taken in, one that has climbed never is, nor one that began it from the list", async () => {
    const { doorAsks, doorSays, takeIn, tutorialStarted, tutorialWaits } = await import("../src/tutorial/progress.ts");
    const { closeTutorial, holdTutorials, tutorialOpen } = await import("../src/tutorial/open.ts");
    const old = (id: string) => void (profile = { user: { id, signedIn: true }, tutorials: [] });
    old("bea");
    expect([doorAsks(), tutorialWaits("tower")]).toEqual([true, false]);
    // (An answer about someone else, signed out meanwhile, says nothing.)
    doorSays("ann", true);
    expect(tutorialWaits("tower")).toBe(false);
    const release = holdTutorials();
    doorSays("bea", true);
    takeIn("tower");
    expect(tutorialOpen()).toBe(null);
    // (Held until a climb began, and back in the lobby since: the next visit asks again, and doesn't open it on the old answer.)
    expect(doorAsks()).toBe(true);
    release();
    expect(tutorialWaits("tower")).toBe(false);
    doorSays("bea", true);
    takeIn("tower");
    expect(tutorialOpen()?.part).toBe("tower");
    closeTutorial();
    expect([doorAsks(), tutorialWaits("tower")]).toEqual([false, false]);
    old("cy");
    doorSays("cy", false);
    expect([doorAsks(), tutorialWaits("tower")]).toEqual([false, false]);
    // (Started on another device, played or skipped there: this one never asks.)
    old("eli");
    profile = { ...profile!, towerTutorialBegun: true };
    expect(doorAsks()).toBe(false);
    old("dee");
    tutorialStarted("tower");
    expect([doorAsks(), tutorialWaits("tower")]).toEqual([false, false]);
  });

  it("a part begun from the list never opens by itself after", async () => {
    const { takeIn, tutorialStarted, tutorialWaits } = await import("../src/tutorial/progress.ts");
    const { tutorialOpen } = await import("../src/tutorial/open.ts");
    profile = { user: { id: "ann", signedIn: true }, tutorials: [], tutorialsWaiting: ["crowd", "tower"] };
    tutorialStarted("crowd");
    // (The account read again before the server has the start: this device's own note holds.)
    profile = { ...profile, tutorialsWaiting: ["crowd", "tower"] };
    takeIn("crowd");
    expect([tutorialWaits("crowd"), tutorialWaits("tower"), tutorialOpen()]).toEqual([false, true, null]);
  });

  it("each hold is let go once, and it's free when the last one is", async () => {
    const { holdTutorials, tutorialsHeld } = await import("../src/tutorial/open.ts");
    const [a, b] = [holdTutorials(), holdTutorials()];
    a();
    a();
    expect(tutorialsHeld()).toBe(true);
    b();
    expect(tutorialsHeld()).toBe(false);
  });

  it("on the real site: has the list only once tutorials are live, whatever the server says", async () => {
    vi.stubEnv("DEV", false);
    vi.stubGlobal("location", { search: "" });
    const { tutorialsListed } = await import("../src/tutorial/open.ts");
    const { takeIn } = await import("../src/tutorial/progress.ts");
    profile = { user: { id: "ann", signedIn: true }, tutorials: [], tutorialsWaiting: ["crowd", "tower"] };
    takeIn("crowd");
    expect(tutorialsListed()).toBe(TUTORIAL.live);
    vi.unstubAllEnvs();
    vi.stubGlobal("location", undefined);
  });
});

describe("a finished tutorial", () => {
  it("is told to the server, and once taken nothing is kept", async () => {
    tutorialStarted("duel");
    tutorialFinished("duel");
    await settle();
    expect(calls).toEqual(["start duel", "finish duel"]);
    expect(finishedTutorials()).toEqual(["duel"]);
    expect(kept.size).toBe(0);
    // (Played again: nothing to tell.)
    tutorialFinished("duel");
    await settle();
    expect(calls).toHaveLength(2);
  });

  it("with no connection it still counts here, and goes at the next load; never to another account", async () => {
    answer = offline;
    tutorialFinished("boss");
    await settle();
    expect(finishedTutorials()).toEqual(["boss"]);
    profile = { user: { id: "bo", signedIn: true }, tutorials: [] };
    await sendFinished();
    expect(finishedTutorials()).toEqual([]);
    expect(calls).toEqual(["finish boss"]);
    profile = { user: { id: "ann", signedIn: true }, tutorials: ["crowd"] };
    expect(finishedTutorials()).toEqual(["crowd", "boss"]);
    answer = () => ({ finished: ["crowd", "boss"] });
    await sendFinished();
    expect(profile.tutorials).toEqual(["crowd", "boss"]);
    expect(kept.size).toBe(0);
  });

  it("two accounts on one device each keep their own", async () => {
    answer = offline;
    tutorialFinished("boss");
    await settle();
    profile = { user: { id: "bo", signedIn: true }, tutorials: [] };
    tutorialFinished("duel");
    await settle();
    expect(finishedTutorials()).toEqual(["duel"]);
    answer = () => ({ finished: ["duel"] });
    await sendFinished();
    await reload();
    profile = { user: { id: "ann", signedIn: true }, tutorials: [] };
    expect(finishedTutorials()).toEqual(["boss"]);
    answer = () => ({ finished: ["boss"] });
    await sendFinished();
    expect(calls).toEqual(["finish boss", "finish duel", "finish duel", "finish boss"]);
    expect(kept.size).toBe(0);
  });

  it("an answer that comes after another account signed in changes nothing of theirs", async () => {
    let arrive = (_: unknown) => undefined as void;
    answer = () => new Promise((r) => (arrive = r));
    tutorialFinished("boss");
    await settle();
    profile = { user: { id: "bo", signedIn: true }, tutorials: [] };
    arrive({ finished: ["boss"] });
    await settle();
    expect(profile.tutorials).toEqual([]);
  });

  it("the fifth finished with no connection: played again once it's back, it's sent and its card waits for the chest", async () => {
    profile!.tutorials = TUTORIAL.parts.slice(0, 4);
    const online = answer;
    answer = offline;
    await tutorialFinished("tower");
    expect(finishedTutorials()).toHaveLength(5);
    expect(refreshed).not.toHaveBeenCalled();
    answer = online;
    await tutorialFinished("tower");
    expect(calls).toEqual(["finish tower", "finish tower"]);
    expect(refreshed).toHaveBeenCalledTimes(1);
  });

  it("two tabs on one account: what one kept is still there after the other keeps its own", async () => {
    answer = offline;
    tutorialFinished("crowd");
    await settle();
    const first = tutorialFinished;
    // (The second tab, its own page over the same storage; then it's closed.)
    await reload();
    tutorialFinished("duel");
    await settle();
    first("boss");
    await settle();
    await reload();
    expect([...finishedTutorials()].sort()).toEqual(["boss", "crowd", "duel"]);
  });

  it("on a device that keeps nothing (storage full or off) it's still sent, and sent once", async () => {
    const full = () => {
      throw new Error("full");
    };
    vi.stubGlobal("localStorage", { getItem: () => null, setItem: full, removeItem: full });
    tutorialFinished("duel");
    await settle();
    await sendFinished();
    vi.stubGlobal("localStorage", storage);
    expect(calls).toEqual(["finish duel"]);
    expect(profile!.tutorials).toEqual(["duel"]);
  });

  it("sooner than the server allows, it's sent again after the wait the server gave", async () => {
    const wait = answer;
    answer = () => ({ finished: [], waitMs: 5000 });
    tutorialFinished("duel");
    await settle();
    expect(calls).toEqual(["finish duel"]);
    answer = wait;
    await vi.advanceTimersByTimeAsync(5000);
    expect(calls).toHaveLength(1);
    await vi.advanceTimersByTimeAsync(300);
    expect(calls).toHaveLength(2);
    expect(kept.size).toBe(0);
  });

  it.each([true, false])("two finished one after the other both arrive, and the fifth asks for the account again (its chest); free crates on: %s", async (crates) => {
    // (The one the page loaded afresh reads.)
    ((await import("@chessroyale/core")).TUTORIAL as { crates: boolean }).crates = crates;
    profile!.tutorials = TUTORIAL.parts.slice(0, 3);
    // (Its end card waits for the answer; the ones before do only for their free crate.)
    let up = "";
    void tutorialFinished("squads").then(() => (up += "squads "));
    const five = tutorialFinished("tower").then(() => (up += `tower, asked ${refreshed.mock.calls.length} `));
    await Promise.resolve();
    await Promise.resolve();
    expect(up).toBe(crates ? "" : "squads ");
    await five;
    expect(up).toBe("squads tower, asked 1 ");
    expect(profile!.tutorials).toEqual(TUTORIAL.parts);
    expect(kept.size).toBe(0);
    expect(refreshed).toHaveBeenCalledTimes(1);
  });

  it("the kit's sample and a guest tell nothing", async () => {
    tutorialStarted("sample");
    tutorialFinished("sample");
    profile = { user: { id: "g", signedIn: false } };
    tutorialStarted("duel");
    tutorialFinished("duel");
    await settle();
    expect(calls).toEqual([]);
    expect(finishedTutorials()).toEqual([]);
  });
});
