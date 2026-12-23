import { readFileSync, readdirSync } from "node:fs";
import { TUTORIAL } from "@chessroyale/core";
import { describe, expect, it } from "vitest";
import { TutorialClock } from "../src/tutorial/clock.ts";
import { placeFor } from "../src/tutorial/light.ts";
import { MUMBLES, mumbleLine, renderMumble } from "../src/tutorial/mumble.ts";
import { Runner, type RunnerHost } from "../src/tutorial/runner.ts";
import type { Step, TutorialPart } from "../src/tutorial/types.ts";

const settle = () => new Promise((r) => setTimeout(r, 0));

function play(steps: Step<string[]>[]) {
  let now = 0;
  const log: string[] = [];
  const host: RunnerHost = { changed: () => undefined, now: () => now, typeMs: () => 100, dark: async (on) => void log.push(on ? "dark" : "light") };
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
    expect(run.state).toMatchObject({ kind: "line", key: "one", whole: false, last: false });
    run.tap(false);
    expect(run.state).toMatchObject({ key: "one", whole: true });
    later(60_000);
    await settle();
    expect(run.state).toMatchObject({ key: "one" });
    run.tap(false);
    expect(run.state).toMatchObject({ key: "two", last: true });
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

describe("the tutorial's stand-in clock", () => {
  it("stands still until it's run, and gives a screen the device's time for a moment of its own", () => {
    let device = 1000;
    const c = new TutorialClock(() => device);
    const deadline = c.now() + 20_000;
    device += 5000;
    expect(c.real(deadline) - device).toBe(20_000);
    c.run();
    device += 3000;
    expect(c.real(deadline) - device).toBe(17_000);
    c.hold();
    device += 9000;
    expect(c.real(deadline) - device).toBe(17_000);
    c.skip(16_000);
    expect(c.real(deadline) - device).toBe(1000);
  });
});

describe("the narrator", () => {
  it("his box keeps its own place unless it would cover what's lit", () => {
    const foot = { left: 0, top: 700, right: 390, bottom: 822 };
    const top = { left: 0, top: 52, right: 390, bottom: 174 };
    const spot = (y: number) => [{ left: 20, top: y, width: 100, height: 40, radius: 0, scale: 1 }];
    expect(placeFor([foot, top], [])).toBe(0);
    expect(placeFor([foot, top], spot(300))).toBe(0);
    expect(placeFor([foot, top], spot(680))).toBe(1);
  });

  it("each mumble is the same for the same words, a few syllables a word, and never clips", () => {
    const text = "This mode is 50 v 50. Shall we have a look?";
    for (const id of MUMBLES) {
      const notes = mumbleLine(id, text, TUTORIAL.typeMs);
      expect(notes).toEqual(mumbleLine(id, text, TUTORIAL.typeMs));
      expect(notes.length).toBeGreaterThanOrEqual(11);
      expect(notes.at(-1)!.at).toBeLessThan(text.length * TUTORIAL.typeMs);
      const sound = renderMumble(id, text, TUTORIAL.typeMs, 22_050);
      const peak = sound.reduce((m, x) => Math.max(m, Math.abs(x)), 0);
      expect(peak).toBeGreaterThan(0.1);
      expect(peak).toBeLessThan(0.95);
    }
  });
});

describe("the tutorials' words", () => {
  const root = new URL("../src/tutorial/", import.meta.url).pathname;
  const read = (f: string) => JSON.parse(readFileSync(root + f, "utf8")) as Record<string, string>;
  const holes = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
  for (const folder of ["", ...TUTORIAL.parts.map((p) => `${p}/`)]) {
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
