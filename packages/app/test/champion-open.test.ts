import { describe, expect, it } from "vitest";
import { CHROMAS, TIERS } from "@chessroyale/core";
import { OPEN, SHOW, chromaTier, openCues } from "../src/champion-open/timeline.ts";
import { crateSound } from "../src/crate-open/sounds.ts";
import { TIER_POWER } from "../src/crate-open/timeline.ts";

/** Opening a champion (Dec 21; docs/decisions/2026-12-21-champion-reveal.md): its beats, its light and its sounds. */
describe("a champion's opening", () => {
  it("every color's sounds are made, and none is silent", () => {
    for (const name of new Set(CHROMAS.flatMap((c) => openCues(c.id).map((q) => q.sound)))) {
      const peak = crateSound(name, 22050).reduce((m, x) => Math.max(m, Math.abs(x)), 0);
      expect(peak, name).toBeGreaterThan(0.02);
      expect(peak, name).toBeLessThanOrEqual(1);
    }
  });

  it("a rarer color never has a smaller light, and the colors span the tiers", () => {
    const byChance = [...CHROMAS].sort((a, b) => b.weight - a.weight).map((c) => TIER_POWER[chromaTier(c.id)]);
    expect(byChance).toEqual([...byChance].sort((a, b) => a - b));
    expect(new Set(CHROMAS.map((c) => chromaTier(c.id))).size).toBe(TIERS.filter((t) => t.id !== "transcendent").length);
  });

  it("he's lit before he moves, his show is over by the end, and it's about 4 to 5 s", () => {
    expect(OPEN.raiseAt).toBeGreaterThanOrEqual(OPEN.litAt);
    expect(OPEN.raiseAt + SHOW.reduce((n, s) => n + s.ms, 0)).toBeLessThanOrEqual(OPEN.endAt);
    expect(OPEN.leadMs + OPEN.endAt).toBeGreaterThan(4000);
    expect(OPEN.leadMs + OPEN.endAt).toBeLessThan(5000);
  });
});
