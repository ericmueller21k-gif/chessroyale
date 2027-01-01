import { readFileSync, readdirSync } from "node:fs";
import { TUTORIAL } from "@chessroyale/core";
import { describe, expect, it, vi } from "vitest";
import { MatchLink } from "../src/link.ts";
import { closeTutorial, onMatchStart, openTutorial, showTutorials, tutorialOpen, tutorialsListed } from "../src/tutorial/open.ts";
import { deviceNow, wearClock } from "../src/device-time.ts";
import { TutorialClock } from "../src/tutorial/clock.ts";
import { inARow, type TutorialPiece } from "../src/tutorial/in-a-row.tsx";
import { aboutOf, covers, farFrom, inside, onKey, placeFor, placeUnder, standBy, wayOf, type Area } from "../src/tutorial/light.ts";
import { mumbleLine, syllables } from "../src/tutorial/mumble.ts";
import { Runner, type RunnerHost } from "../src/tutorial/runner.ts";
import type { Step, TutorialContext, TutorialPart } from "../src/tutorial/types.ts";

const settle = () => new Promise((r) => setTimeout(r, 0));

function play(steps: Step<string[]>[]) {
  let now = 0;
  const log: string[] = [];
  const host: RunnerHost = { changed: () => undefined, now: () => now, failed: (e) => void log.push(`failed: ${e}`), typeMs: () => 100, dark: async (on) => void log.push(on ? "dark" : "light") };
  const part = { id: "crowd", steps, open: () => log, View: () => null } as unknown as TutorialPart<string[]>;
  return { run: new Runner(part, log, host), log, later: (ms: number) => void (now += ms) };
}

describe("the tutorial's runner", () => {
  const steps: Step<string[]>[] = [
    { id: "a", before: (l) => void l.push("a before"), say: ["one", "two"] },
    { id: "b", say: "tap it", only: "square:e4", after: (l) => void l.push("b after") },
    { id: "c", skipAhead: true, before: (l) => void l.push("c before"), say: "end" },
  ];

  it("a tap while a line types shows it whole; the next goes on; nothing goes on by itself", async () => {
    const { run, later } = play(steps);
    await run.start();
    expect(run.state).toMatchObject({ kind: "line", line: "one", whole: false, last: false });
    run.tap(false);
    expect(run.state).toMatchObject({ line: "one", whole: true });
    later(60_000);
    await settle();
    expect(run.state).toMatchObject({ line: "one" });
    run.tap(false);
    expect(run.state).toMatchObject({ line: "two", last: true });
  });

  it("only the glow ends a step that has one: a tap elsewhere answers false and changes nothing", async () => {
    const { run, log, later } = play(steps);
    await run.start("b");
    later(200);
    const before = run.state;
    expect(run.tap(false)).toBe(false);
    expect(run.state).toBe(before);
    expect(run.tap(true)).toBe(true);
    await settle();
    expect(log).toEqual(["a before", "b after", "dark", "c before", "light"]);
    expect(run.step?.id).toBe("c");
    later(200);
    run.tap(false);
    await settle();
    expect(run.state.kind).toBe("done");
  });

  it("the glow can be tapped while he's still talking", async () => {
    const { run } = play(steps);
    await run.start("b");
    expect(run.tap(true)).toBe(true);
    await settle();
    expect(run.step?.id).toBe("c");
  });

  it("a step with nothing to say keeps his last words up, with their numbers, and asks for its own tap", async () => {
    const { run } = play([
      { id: "piece", say: { k: "move", vars: { n: 2 } }, vars: () => ({ n: 1, m: 3 }), only: "square:e2" },
      { id: "square", only: "square:e4" },
    ]);
    await run.start();
    run.tap(true);
    await settle();
    expect(run.step?.id).toBe("square");
    expect(run.state).toMatchObject({ kind: "line", said: true, whole: true, last: true, line: { k: "move", vars: { n: 2, m: 3 } } });
    expect(run.tap(false)).toBe(false);
    expect(run.tap(true)).toBe(true);
  });

  it("a step that throws says so, whether it's the first or one a tap plays", async () => {
    const boom = () => {
      throw "boom";
    };
    const one = play([{ id: "a", before: boom, say: "x" }]);
    await one.run.start();
    const two = play([{ id: "a", only: "x", after: boom }]);
    await two.run.start();
    two.run.tap(true);
    await settle();
    expect([one.log, two.log]).toEqual([["failed: boom"], ["failed: boom"]]);
  });

  it("left in the middle of a scene, nothing it was doing goes on", async () => {
    let free = () => undefined as void;
    const { run, log } = play([{ id: "a", before: () => new Promise<void>((r) => (free = r)), say: "x" }, { id: "b", before: (l) => void l.push("b") }]);
    void run.start();
    run.leave();
    free();
    await settle();
    expect(run.state.kind).toBe("scene");
    expect(log).toEqual([]);
  });
});

describe("the tutorial's clock", () => {
  it("is the device's until it's held; held, it stands, and the screens' time only creeps", () => {
    let device = 1000;
    let drawn = 0;
    const c = new TutorialClock(() => drawn++, () => device);
    device += 5000;
    expect(c.now()).toBe(device);
    const deadline = c.now() + 20_000;
    c.hold();
    device += 9000;
    expect(deadline - c.now()).toBe(20_000);
    expect(c.screen() - c.now()).toBe(9);
    c.skip(16_000);
    expect(deadline - c.now()).toBe(4000);
    c.run();
    device += 3000;
    expect(deadline - c.now()).toBe(1000);
    expect(c.screen()).toBe(c.now());
    expect(drawn).toBe(3);
  });

  it("is Date.now only until its way back is called; the device's own time is kept", () => {
    const real = Date.now;
    const back = wearClock(() => 5);
    expect(Date.now()).toBe(5);
    expect(Math.abs(deviceNow() - real())).toBeLessThan(50);
    // (The next part's clock is on before the last one's way back is called: that one changes nothing.)
    const backToo = wearClock(() => 7);
    back();
    expect(Date.now()).toBe(7);
    backToo();
    expect(Date.now).toBe(real);
    backToo();
    back();
    expect(Date.now).toBe(real);
  });
});

describe("a part made of two pieces", () => {
  it("plays them in a row: the second opens in the dark, once the first is closed", async () => {
    const log: string[] = [];
    const piece = (name: string): TutorialPiece<string> => ({
      words: name,
      open: (ctx) => {
        log.push(`${name} opens`);
        ctx.onLeave(() => log.push(`${name} closes`));
        return name;
      },
      steps: [{ id: `${name}-1`, before: (d) => void log.push(`${d} plays`) }],
      View: () => null as never,
    });
    const part = inARow("sample", [piece("one"), piece("two")]);
    const leaving: (() => void)[] = [];
    const ctx = { clock: new TutorialClock(), redraw: () => undefined, wait: async () => undefined, onLeave: (f: () => void) => leaving.push(f) } as unknown as TutorialContext;
    const run = new Runner(part, part.open(ctx), { changed: () => undefined, now: () => 0, failed: () => undefined, typeMs: () => 0, dark: async (on) => void log.push(on ? "dark" : "light") });
    await run.start();
    await settle();
    expect(run.state.kind).toBe("done");
    for (const f of leaving) f();
    expect(log).toEqual(["one opens", "one plays", "dark", "one closes", "two opens", "two plays", "light", "two closes"]);
    expect(part.words).toEqual(["one", "two"]);
  });

  it("a return into the second passes over the first's steps, but never the kit's own, which lift the opening's black", async () => {
    const log: string[] = [];
    const piece = (name: string): TutorialPiece<string> => ({ words: name, open: () => name, steps: [1, 2].map((n) => ({ id: `${name}-${n}`, say: "x", before: () => void log.push(`${name}-${n}`) })), View: () => null as never });
    const part = inARow("sample", [piece("one"), piece("two")]);
    const kit = { id: "lights", before: () => void log.push("lights") };
    const ctx = { clock: new TutorialClock(), redraw: () => undefined, wait: async () => undefined, onLeave: () => undefined } as unknown as TutorialContext;
    const run = new Runner({ ...part, steps: [kit, ...part.steps] }, part.open(ctx), { changed: () => undefined, now: () => 0, failed: () => undefined, typeMs: () => 0, dark: async () => undefined });
    await run.start("two-2", true);
    expect(log).toEqual(["lights", "two-1", "two-2"]);
    expect(run.step?.id).toBe("two-2");
  });
});

describe("the narrator", () => {
  it("his box keeps its own place unless it would cover what's lit", () => {
    const foot = { left: 0, top: 700, right: 390, bottom: 822 };
    const top = { left: 0, top: 52, right: 390, bottom: 174 };
    const spot = (y: number) => [{ left: 20, top: y, width: 100, height: 40, radius: 0, scale: 1 }];
    expect(placeFor([foot, top], [])).toBe(foot);
    expect(placeFor([foot, top], spot(300))).toBe(foot);
    expect(placeFor([foot, top], spot(680))).toBe(top);
  });

  it("his box keeps clear of what a step says it must, but never by covering what's lit", () => {
    const [foot, top, over] = [700, 52, 400].map((y) => ({ left: 0, top: y, right: 390, bottom: y + 122 })) as [Area, Area, Area];
    const at = (y: number, height = 40) => [{ left: 20, top: y, width: 100, height, radius: 0, scale: 1 }];
    expect(placeFor([foot, top, over], at(680), at(100))).toBe(over);
    expect(placeFor([foot, top], at(680), at(100))).toBe(top);
  });

  describe("on a computer", () => {
    const at = (left: number, top: number, width: number, height: number) => ({ left, top, width, height, radius: 0, scale: 1 });
    /** A button or a clock there. */
    const thing = (s: ReturnType<typeof at>) => ({ left: s.left, top: s.top, right: s.left + s.width, bottom: s.top + s.height, cost: 1000, px: 0 });
    const square = (col: number, row: number) => at(300 + col * 82, 60 + row * 82, 82, 82);
    const board = at(300, 60, 656, 656);
    const [W, H] = [1536, 760];
    const stand = (lit: ReturnType<typeof at>[], more: { was?: Area; clear?: ReturnType<typeof at>[]; W?: number } = {}) =>
      standBy(more.W ?? W, H, { lit, about: aboutOf(more.W ?? W, H, lit, null, [board]), boards: [board], things: (more.clear ?? []).map(thing), was: more.was ?? null });

    it("his box stands right beside what's lit, off the board when that's close, else over it", () => {
      // (The h file: off the board, beside it.)
      expect(stand([square(7, 5)])).toMatchObject({ left: 972, right: 1312 });
      // (The middle: over the board, 16 px from the square, on the side where he covers less of it.)
      const mid = stand([square(3, 4)]);
      expect(mid).toMatchObject({ right: 300 + 3 * 82 - 16 });
      expect(stand([square(4, 4)])).toMatchObject({ left: 300 + 5 * 82 + 16 });
      expect(covers(mid, [square(3, 4)])).toBe(false);
    });

    it("nothing lit or the whole board: at the board's top right, narrower before he'd go to its left; no room there, off the board all the same", () => {
      expect(stand([])).toMatchObject({ left: 972, top: 60, right: 1312 });
      expect(stand([board])).toEqual(stand([]));
      expect(stand([], { W: 1250 })).toMatchObject({ left: 972, right: 972 + 260 });
      expect(covers(stand([], { W: 980 }), [board])).toBe(false);
    });

    it("a step's `under`: right under it, left edges in one line, narrower where that keeps clear; no room there, null", () => {
      const small = at(252, 172, 244, 244);
      expect(placeUnder(1366, 768, small, [small])).toMatchObject({ left: 252, top: 432, right: 592 });
      expect(placeUnder(1366, 768, small, [small, at(580, 440, 200, 30)])).toMatchObject({ left: 252, right: 552 });
      expect(placeUnder(1366, 768, small, [small, at(300, 440, 200, 30)])).toBeNull();
      expect(placeUnder(1366, 480, small, [small])).toBeNull();
    });

    it("the screen's top right in a narrower shape before its top left", () => {
      expect(standBy(1024, 768, { lit: [], about: null, boards: [], things: [thing(at(400, 20, 275, 40))], was: null })).toMatchObject({ right: 1008, left: 708 });
    });

    it("he stays where he was while that's beside the next lit thing and covers nothing", () => {
      const was = stand([square(3, 6)]);
      expect(stand([square(3, 5)], { was })).toBe(was);
      expect(stand([square(2, 6)], { was })).not.toBe(was);
      expect(farFrom(was, square(0, 0))).toBe(true);
      expect(stand([square(0, 0)], { was })).not.toBe(was);
    });

    it("the glow never slides under him on its way to the next square", () => {
      const [from, to] = [square(3, 7), square(1, 5)];
      const was = stand([from]);
      const way = wayOf(from, to);
      expect(way[0]).toMatchObject({ left: from.left, top: from.top });
      expect(covers(was, way)).toBe(true);
      expect(covers(stand([to], { was, clear: way }), [...way, to])).toBe(false);
    });

    it("a button or a clock is never covered while there's room farther off", () => {
      const clock = at(972, 60 + 5 * 82, 200, 60);
      const by = stand([square(7, 5)], { clear: [clock] });
      expect(onKey(by, [thing(clock)])).toBe(false);
      expect(farFrom(by, square(7, 5))).toBe(false);
      // (Keys all round it: the board's own corner, or the screen's.)
      const round = [at(200, 200, 1000, 560)];
      expect(onKey(stand([square(4, 4)], { clear: round }), round.map(thing))).toBe(false);
    });

    it("he keeps off what a step names, and never covers what's lit even so", () => {
      const choices = [square(1, 3), square(3, 3), square(5, 3)];
      const under = stand([choices[1]!], { clear: choices });
      expect(covers(under, choices)).toBe(false);
      expect(under.top).toBe(60 + 4 * 82 + 16);
      const lit = [at(0, 30, 290, 730), at(970, 30, 566, 730)];
      expect(covers(stand(lit, { clear: [board] }), lit)).toBe(false);
    });
  });

  it("a lit thing that runs off the screen is lit up to its edge, the glow's line whole", () => {
    const low = { left: 1500, top: 900, width: 200, height: 188, radius: 8, scale: 1 };
    expect(inside(low, 1920, 1080)).toMatchObject({ left: 1500, top: 900, width: 200, height: 180 });
    expect(inside(low, 1920, 1080, 4)).toMatchObject({ height: 176 });
    expect(inside({ ...low, top: 100 }, 1920, 1080, 4)).toMatchObject({ top: 100, height: 188 });
  });

  it("the mumble is the same for the same words, a few syllables a word, and never clips", () => {
    const text = "This mode is 50 v 50. Shall we have a look?";
    const notes = mumbleLine(text, TUTORIAL.typeMs);
    expect(notes).toEqual(mumbleLine(text, TUTORIAL.typeMs));
    expect(notes.length).toBeGreaterThanOrEqual(11);
    expect(notes.at(-1)!.at).toBeLessThan(text.length * TUTORIAL.typeMs);
    const loud = Math.max(...notes.map((n) => n.level));
    for (const sound of syllables(22_050)) {
      const peak = loud * sound.reduce((m, x) => Math.max(m, Math.abs(x)), 0);
      expect(peak).toBeGreaterThan(0.05);
      expect(peak).toBeLessThan(0.95);
    }
  });
});

describe("a real match", () => {
  it("closes a tutorial, the tutorials' list and the Welcome Chest open over it as its socket is made, and lets no tutorial open while it goes on", () => {
    vi.stubGlobal("WebSocket", class {});
    vi.stubGlobal("document", { visibilityState: "visible", addEventListener: () => undefined, removeEventListener: () => undefined });
    vi.stubGlobal("window", { addEventListener: () => undefined, removeEventListener: () => undefined });
    openTutorial("duel");
    showTutorials(true);
    const chest = vi.fn();
    const off = onMatchStart(chest);
    expect(tutorialOpen()).toEqual({ part: "duel", at: null });
    const link = new MatchLink({ url: () => "ws://test", opened: () => undefined, message: () => undefined } as never);
    link.connect();
    expect([tutorialOpen(), tutorialsListed()]).toEqual([null, false]);
    expect(chest).toHaveBeenCalledTimes(1);
    // (The list asked for during it stays through a reconnect.)
    showTutorials(true);
    link.connect();
    expect(tutorialsListed()).toBe(true);
    expect(chest).toHaveBeenCalledTimes(1);
    showTutorials(false);
    off();
    // (And none opens over it, until it's over or left.)
    openTutorial("duel");
    expect(tutorialOpen()).toBeNull();
    link.closed = true;
    openTutorial("duel");
    expect(tutorialOpen()).not.toBeNull();
    closeTutorial();
    vi.unstubAllGlobals();
  });
});

describe("the tutorials' words", () => {
  const root = new URL("../src/tutorial/", import.meta.url).pathname;
  const read = (f: string) => JSON.parse(readFileSync(root + f, "utf8")) as Record<string, string>;
  const holes = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
  for (const folder of ["", "sample/", "chest/", ...TUTORIAL.parts.map((p) => `${p}/`)]) {
    it(`${folder || "the kit's "}words: keyed by the part, and each language has only English's keys with the same placeholders`, () => {
      const en = read(`${folder}words/en.json`);
      const prefix = `tutorial.${folder ? folder.slice(0, -1) : "kit"}.`;
      expect(Object.keys(en).filter((k) => !k.startsWith(prefix))).toEqual([]);
      for (const f of readdirSync(`${root}${folder}words`)) {
        const own = read(`${folder}words/${f}`);
        expect(Object.keys(own).filter((k) => !(k in en)), f).toEqual([]);
        for (const [k, v] of Object.entries(own)) expect(holes(v), `${f} ${k}`).toEqual(holes(en[k]!));
      }
    });
  }
});
