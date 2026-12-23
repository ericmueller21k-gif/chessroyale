import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { TOWN_OPENING, townSteps } from "../src/tutorial/town/steps.ts";

const read = (f: string) => readFileSync(new URL(`../src/tutorial/town/${f}`, import.meta.url), "utf8");
const words = JSON.parse(read("words/en.json")) as Record<string, string>;
const list = (v: string | readonly string[] | undefined): readonly string[] => (v === undefined ? [] : typeof v === "string" ? [v] : v);

describe("the tutorial's small town", () => {
  const steps = townSteps();

  it("every line a step says is written, and every line written is said", () => {
    const said = [...TOWN_OPENING, ...steps.flatMap((s) => list(s.say)), ...["1", "2"].map((n) => `tutorial.boss.town-hollow-says-${n}`)];
    expect([...said].sort()).toEqual(Object.keys(words).sort());
  });

  it("everything lit or tapped is a thing the town's screen marks", () => {
    const named = /NAMED: readonly Named\[\] = \[([^\]]+)\]/.exec(read("TownView.tsx"))![1]!.match(/\w+/g)!.map((n) => `town-${n}`);
    for (const s of steps) for (const n of [...list(s.light), ...list(s.only)]) expect(named, s.id).toContain(n);
  });

  it("nobody says who the shadow figure is, and no line is longer than its box", () => {
    for (const [key, line] of Object.entries(words)) {
      expect(line, key).not.toMatch(/hidden boss|recluse|child|kid\b|boy/i);
      expect(line.length, key).toBeLessThanOrEqual(90);
    }
  });
});
