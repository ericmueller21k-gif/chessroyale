import { TUTORIAL } from "@chessroyale/core";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/** What the app tells the server of the tutorials (tutorial/progress.ts): a start, a finish, and a finish kept until it's taken. */

const kept = new Map<string, string>();
vi.stubGlobal("localStorage", { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v), removeItem: (k: string) => void kept.delete(k) });

let profile: { user: { id: string; signedIn: boolean }; tutorials?: string[] } | null;
let calls: string[];
let answer: (what: string, part: string) => unknown;
const refreshed = vi.fn(async () => undefined);
vi.mock("../src/account.ts", () => ({
  account: () => ({ profile }),
  api: async (path: string, init: { body: string }) => {
    const what = path.split("/").pop()!;
    const { part } = JSON.parse(init.body) as { part: string };
    calls.push(`${what} ${part}`);
    return answer(what, part);
  },
  noteTutorials: (t: string[]) => void (profile = { ...profile!, tutorials: t }),
  refreshProfile: () => refreshed(),
}));
const { finishedTutorials, sendFinished, tutorialFinished, tutorialStarted } = await import("../src/tutorial/progress.ts");

const offline = () => {
  throw new Error("offline");
};
beforeEach(() => {
  vi.useFakeTimers();
  kept.clear();
  calls = [];
  refreshed.mockClear();
  profile = { user: { id: "ann", signedIn: true }, tutorials: [] };
  answer = (what, part) => (what === "finish" ? { finished: [...(profile!.tutorials ?? []), part] } : { ok: true });
});
afterEach(() => vi.useRealTimers());
const settle = () => vi.advanceTimersByTimeAsync(0);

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
    profile = { user: { id: "ann", signedIn: true }, tutorials: [] };
    expect(finishedTutorials()).toEqual(["boss"]);
    answer = () => ({ finished: ["boss"] });
    await sendFinished();
    expect(calls).toEqual(["finish boss", "finish duel", "finish duel", "finish boss"]);
    expect(kept.size).toBe(0);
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

  it("two finished one after the other both arrive, and the fifth asks for the account again (its chest)", async () => {
    profile!.tutorials = TUTORIAL.parts.slice(0, 3);
    // (Its end card waits for the answer; the ones before don't.)
    let up = "";
    void tutorialFinished("squads").then(() => (up += "squads "));
    const five = tutorialFinished("tower").then(() => (up += `tower, asked ${refreshed.mock.calls.length} `));
    await Promise.resolve();
    await Promise.resolve();
    expect(up).toBe("squads ");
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
