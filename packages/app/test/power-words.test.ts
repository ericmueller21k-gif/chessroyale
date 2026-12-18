import { describe, expect, it } from "vitest";
import { BOSS_ROSTER, POWER_IDS, playableBosses, ultimatesWon } from "@chessroyale/core";
import { POWER_WORDS, SECOND_ULTIMATE, powersLine } from "../src/power-words.ts";

describe("the boss menu's cards: each boss's powers in words", () => {
  it("has words for every power there is", () => {
    for (const id of POWER_IDS) expect(POWER_WORDS[id]?.trim(), id).toBeTruthy();
  });

  it("reads 'passive · ultimate' for every boss with powers, never 'undefined'", () => {
    for (const b of BOSS_ROSTER) {
      if (!b.powers) continue;
      const line = powersLine(b);
      expect(line, b.name).not.toMatch(/undefined|null/);
      const parts = line.split(" · ");
      expect(parts, b.name).toHaveLength(2);
      expect(parts[0], `${b.name}: ${b.powers.passive}`).toBe(POWER_WORDS[b.powers.passive]);
      // (A boss whose ultimates take turns, Boingo's since Dec 14: both, "Funhouse or Big Top Tower".)
      const second = SECOND_ULTIMATE[b.id];
      expect(parts[1], `${b.name}: ${b.powers.ultimate}`).toBe(second ? `${POWER_WORDS[b.powers.ultimate]} or ${POWER_WORDS[second]}` : POWER_WORDS[b.powers.ultimate]);
    }
  });

  it("the Stranger's line names the ultimates your tower climbs have won, each once a battle (Eric, Dec 17)", () => {
    const b = BOSS_ROSTER.find((x) => x.id === "stranger")!;
    const frost = POWER_WORDS.frostfire;
    expect(powersLine(b, ultimatesWon("stranger", 10))).toBe(`${frost} · Storm of Two Worlds`);
    expect(powersLine(b, ultimatesWon("stranger", 20))).toBe(`${frost} · Storm of Two Worlds and Gravity Well`);
    expect(powersLine(b, ultimatesWon("stranger", 30))).toBe(`${frost} · Storm of Two Worlds, Gravity Well and Soul Blade`);
    expect(powersLine(b, [])).toBe(frost);
    // (Any other boss: its line as ever.)
    const hollow = BOSS_ROSTER.find((x) => x.id === "hollow")!;
    expect(powersLine(hollow, ["storm"])).toBe(powersLine(hollow));
  });

  it("gives every boss the menu lists a line (Hollow's included)", () => {
    const listed = playableBosses();
    expect(listed.map((b) => b.id)).toContain("hollow");
    for (const b of listed) expect(powersLine(b), b.name).toMatch(/^\S.* · \S.*$/);
    expect(powersLine(listed.find((b) => b.id === "hollow")!)).toBe("darkens a square · Lights Out");
  });
});
