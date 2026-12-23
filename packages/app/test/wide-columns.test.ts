import { describe, expect, it } from "vitest";
import { FRAME_FROM, bossWide, twoColumnBoard, type BossColumns } from "../src/wide-columns.ts";

const KINDS: Record<string, BossColumns> = {
  alone: { scoreboard: false, row: false, tower: false },
  "a raid with bots": { scoreboard: true, row: false, tower: false },
  "an online raid": { scoreboard: true, row: true, tower: false },
  "a tower floor": { scoreboard: false, row: false, tower: true },
  "a tower party's floor": { scoreboard: true, row: true, tower: true },
};
/** The first width with three columns in a window `h` tall. */
const from = (h: number, b: BossColumns) => {
  for (let w = 900; w <= 2000; w++) if (bossWide(w, h, b)) return w;
  return Infinity;
};

describe("where a boss battle's three columns start (wide-columns.ts)", () => {
  it("in a window 900 px tall: 1312 px for a raid, 1276 for Boss alone; sooner in a short one, never under 1100", () => {
    expect(from(900, KINDS["a raid with bots"]!)).toBe(1312);
    expect(from(900, KINDS["an online raid"]!)).toBe(1312);
    expect(from(900, KINDS.alone!)).toBe(1276);
    expect(from(680, KINDS["an online raid"]!)).toBe(1186);
    expect(from(600, KINDS["an online raid"]!)).toBeGreaterThanOrEqual(FRAME_FROM);
    // (With a chat, never a board under 402 px beside three: the chat under the moves has two whole lines from there.)
    expect(from(600, KINDS["an online raid"]!)).toBe(1178);
    expect(from(600, KINDS["a raid with bots"]!)).toBe(1253);
  });
  it.each(Object.entries(KINDS))("%s: on for good once on, in every window 600 to 1400 px tall, and always at the key sizes from 1366 px", (_, b) => {
    for (let h = 600; h <= 1400; h += 10) {
      const at = from(h, b);
      for (let w = at; w <= at + 400; w++) expect(bossWide(w, h, b)).toBe(true);
      expect(at).toBeLessThanOrEqual(1366);
    }
    expect(twoColumnBoard(b)).toBe(b.scoreboard ? 536 : 600);
  });
});
