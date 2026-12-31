import { readFileSync, readdirSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FIRST_DIFFICULTY, bossLevelBase } from "@chessroyale/core";
import { difficultyMaia } from "../src/boss-difficulty.ts";
import { SoloMatch } from "../src/solo.ts";
import { TutorialClock } from "../src/tutorial/clock.ts";
import { FIND, HollowFight, PLY, SETTINGS } from "../src/tutorial/boss/fight.ts";
import { steps } from "../src/tutorial/boss/steps.ts";
import { Runner, linesOf, litNames } from "../src/tutorial/runner.ts";
import type { Step, TutorialContext } from "../src/tutorial/types.ts";

/** The Boss Battle tutorial's script (packages/app/src/tutorial/boss), played without a screen: his real rules on the battle's own seed. */
const asked: string[] = [];
let fight: HollowFight;
beforeEach(() => {
  asked.length = 0;
  vi.useFakeTimers();
  vi.stubGlobal("location", { search: "" });
  vi.stubGlobal("fetch", (url: unknown) => (asked.push(`fetch ${String(url)}`), Promise.reject(new Error("offline"))));
  vi.stubGlobal("Worker", class { constructor(url: unknown) { asked.push(`worker ${String(url)}`); } postMessage() {} terminate() {} });
  // (The champion's menu: its "Play move" is all a script without a screen needs of it.)
  vi.stubGlobal("document", { querySelector: (q: string) => ({ click: () => void (q.includes("cmd-move") && fight.match.callKing(false)) }) });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

/** `busy`: a device so slow that even a wait of no time takes 60 ms. */
function open(busy = false) {
  // (A return: in the dark until its step's scene is set, Stage.tsx.)
  let unseen = false;
  const leaving: (() => void)[] = [];
  let run: Runner<HollowFight> | null = null;
  const ctx = {
    you: { name: "Ann" },
    reduced: false,
    clock: Object.assign(new TutorialClock(), { skip: (ms: number) => void vi.setSystemTime(Date.now() + ms) }),
    pawn: { flyTo: async () => undefined, off: () => undefined },
    redraw: () => undefined,
    wait: (ms: number) => {
      if (run?.fast && !busy) return Promise.resolve();
      return new Promise<void>((r) => setTimeout(() => r(run?.fast ? void vi.setSystemTime(Date.now() + 60) : undefined), run?.fast ? 1 : ms));
    },
    ahead: () => !!run?.fast,
    unseen: () => unseen,
    onLeave: (f: () => void) => leaving.push(f),
  } as unknown as TutorialContext;
  fight = new HollowFight(ctx, (demo) => new SoloMatch([], "Ann", SETTINGS, false, false, demo));
  const part = { id: "boss" as const, steps, open: () => fight, View: () => null as never };
  run = new Runner(part, fight, { changed: () => undefined, now: Date.now, typeMs: () => 0, dark: async (on) => void (unseen &&= on) });
  return { run, back: (id: string) => ((unseen = true), run!.start(id, true)), leave: () => (run!.leave(), leaving.forEach((f) => f())) };
}
const upTo = async (so: () => boolean) => {
  for (let i = 0; i < 1200 && !so(); i++) await vi.advanceTimersByTimeAsync(50);
  expect(so(), `step ${fight && String(fight.match.phase.kind)}`).toBe(true);
};
const stands = () => {
  const p = fight.match.phase;
  const b = fight.match.boss;
  return { history: b?.board.history.length, found: p.kind === "boss" && p.lights ? p.lights.mine.flatMap((r) => r.found).length : 0, bulbs: b?.powers?.strand?.out, over: !!b?.result };
};

describe("the Boss Battle tutorial", () => {
  it("plays from black to the mate by its own taps, asks nothing of the server or an engine, and `&at=` any step finds the battle as played", async () => {
    const { run, leave } = open();
    void run.start();
    const at: Record<string, ReturnType<typeof stands>> = {};
    while (run.state.kind !== "done") {
      await upTo(() => run.state.kind !== "scene");
      const s = run.state;
      if (s.kind !== "line") break;
      at[run.step!.id] ??= stands();
      run.tap(s.last && !!run.step!.only);
      await vi.advanceTimersByTimeAsync(1);
    }
    // (His level is the one a new player's first real battle gives him.)
    expect(fight.match.boss!.level).toBe(bossLevelBase(difficultyMaia(FIRST_DIFFICULTY), fight.match.runner.state.boss!.powers!.seed));
    expect(at["dark"]).toMatchObject({ history: 2, bulbs: 0 });
    expect(at["careful"]).toMatchObject({ history: 4, bulbs: 1 });
    // (Your move is played as he says "do nothing", and Lights Out hasn't begun.)
    expect(at["nothing"]).toMatchObject({ history: PLY.lights + 1, found: 0 });
    // (Nobody answered the first Lights Out, so he moved twice; all found in the second, once.)
    expect(at["fast"]!.history).toBe(PLY.lights + 3);
    expect(at["held"]).toMatchObject({ history: PLY.lights + 2, bulbs: 1 });
    expect(at["won"]).toMatchObject({ history: PLY.mate, over: true });
    expect(fight.match.boss!.result).toBe("crowd");
    // (The save, by the game's own rule: before it every dark square is lit; your queen is back, your champion spent, and the winning move yours.)
    expect(at["bad"]).toMatchObject({ history: PLY.end });
    expect(at["mate"]).toMatchObject({ history: PLY.end, over: false });
    expect(fight.match.boss!.lastStand).toMatchObject({ move: "e2g4", reply: "d7g4" });
    expect(fight.match.kept).toBeNull();
    leave();
    for (const id of Object.keys(at)) {
      const one = open();
      void one.run.start(id);
      await upTo(() => one.run.state.kind === "line");
      expect(one.run.step!.id).toBe(id);
      expect({ id, ...stands() }).toEqual({ id, ...at[id] });
      one.leave();
    }
    expect(asked).toEqual([]);
  }, 60_000);

  it("`&at=` a late step plays none of the steps before it, however busy the device", async () => {
    const { run, leave } = open(true);
    void run.start("late");
    await vi.advanceTimersByTimeAsync(5000);
    expect([run.step!.id, run.state.kind, stands().history]).toEqual(["late", "line", PLY.late]);
    leave();
  });

  it("coming back to his entrance, or a step in or after Lights Out, plays none of it out in the dark (Dec 31: up to 30 s of it)", async () => {
    for (const id of ["hollow", "fast", "smashed", "king", "two-2", "three-3"]) {
      const { run, leave, back } = open();
      void back(id);
      let ms = 0;
      for (; run.state.kind !== "line" && ms < 60_000; ms += 50) await vi.advanceTimersByTimeAsync(50);
      expect(ms, id).toBeLessThan(3500);
      leave();
    }
  });

  it("left in the middle of a skip or of his move, nothing of the battle goes on", async () => {
    for (const id of ["late", "e4-to"]) {
      const { run, leave } = open();
      void run.start(id);
      if (id === "e4-to") {
        await upTo(() => run.state.kind === "line");
        run.tap(true);
      }
      await vi.advanceTimersByTimeAsync(1);
      leave();
      expect(fight.black).toBe(true);
      // (A stopped match has no phase of its own to come: only the script's own 50 ms look is left, and it ends.)
      await vi.advanceTimersByTimeAsync(200);
      const at = [fight.match.phase, stands()];
      await vi.advanceTimersByTimeAsync(30_000);
      expect([fight.match.phase, stands()]).toEqual(at);
    }
  });

  it("in the slow Lights Out, each square to tap holds the piece he asks for", async () => {
    const { run, leave } = open();
    void run.start("king");
    await upTo(() => run.state.kind === "line");
    const rounds = fight.match.runner.state.boss!.powers!.lightsOut!.rounds;
    expect(rounds.map((r) => r.pieces.length)).toEqual(FIND.map((f) => f.length));
    FIND.forEach((squares, i) => expect(rounds[i]!.answers).toEqual(expect.arrayContaining([...squares])));
    leave();
  });

  it("each name a step lights is on a real screen, and each line has its words, all of them used", () => {
    const src = new URL("../src/", import.meta.url).pathname;
    const code = ["components", "screens", "board", "tutorial/boss"].flatMap((d) => readdirSync(src + d).filter((f) => f.endsWith(".tsx")).map((f) => readFileSync(`${src}${d}/${f}`, "utf8"))).join("\n");
    const all = steps as readonly Step<never>[];
    for (const name of new Set(all.flatMap((s) => [...litNames(s), ...(s.only ? [s.only] : []), ...(s.clear ?? [])]))) {
      if (name.startsWith("square:")) expect(name).toMatch(/^square:[a-h][1-8]$/);
      else expect(code.includes(`data-tut="${name}"`) || (name.startsWith("cmd-") && code.includes(`"${name}"`)), name).toBe(true);
    }
    const words = JSON.parse(readFileSync(`${src}tutorial/boss/words/en.json`, "utf8")) as Record<string, string>;
    expect(all.flatMap((s) => linesOf(s)).sort()).toEqual(Object.keys(words).sort());
    expect(new Set(all.map((s) => s.id)).size).toBe(all.length);
  });
});
