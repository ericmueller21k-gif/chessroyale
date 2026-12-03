import { describe, expect, it } from "vitest";
import { BUBBLE_GAP, choosePlace, type Box } from "../src/speech-place.ts";

/** The shared placement of a figure's words (Eric, Dec 2): above his head when the room is there, else beside it, never over it. */
const screen: Box = { left: 4, top: 4, right: 1362, bottom: 764 };
const head: Box = { left: 400, top: 400, right: 460, bottom: 440 };
const overlaps = (a: Box, b: Box) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
const box = (p: { left: number; top: number }, w: number, h: number): Box => ({ left: p.left, top: p.top, right: p.left + w, bottom: p.top + h });

describe("choosePlace", () => {
  it("stands above his head when the room is there, its tail down at his head's middle", () => {
    const p = choosePlace(200, 52, head, screen, [], [])!;
    expect(p.tail).toBe("down");
    expect(p.top + 52).toBe(head.top - BUBBLE_GAP);
    expect(p.left + p.at).toBe(430);
    expect(overlaps(box(p, 200, 52), head)).toBe(false);
  });

  it("slides sideways off a panel above him, its tail still over his head", () => {
    const board: Box = { left: 420, top: 0, right: 1000, bottom: 380 };
    const p = choosePlace(200, 52, head, screen, [board], [])!;
    expect(p.tail).toBe("down");
    expect(p.left + 200).toBeLessThanOrEqual(420);
    expect(p.at).toBeGreaterThan(0);
    expect(p.at).toBeLessThan(200);
  });

  it("goes beside him, on the side with more room, when there's no room above", () => {
    const bar: Box = { left: 0, top: 0, right: 1366, bottom: 395 };
    const p = choosePlace(200, 52, head, screen, [bar], [])!;
    expect(p.tail).toBe("left");
    expect(p.left).toBe(head.right + BUBBLE_GAP);
    expect(overlaps(box(p, 200, 52), head)).toBe(false);
    expect(overlaps(box(p, 200, 52), bar)).toBe(false);
  });

  it("a one-row box beside him: its tail at his head's height (a phone's God King, 34 px)", () => {
    const king: Box = { left: 261, top: 559, right: 356, bottom: 591 };
    const phone: Box = { left: 4, top: 4, right: 386, bottom: 840 };
    const status: Box = { left: 14, top: 521, right: 374, bottom: 555 };
    const moves: Box = { left: 14, top: 561, right: 252, bottom: 838 };
    const p = choosePlace(192, 34, king, phone, [status], [moves])!;
    expect(p.tail).toBe("right");
    expect(p.left + 192).toBeLessThanOrEqual(king.left);
    expect(p.top).toBeGreaterThanOrEqual(status.bottom);
  });

  it("stays on the screen and never over a hard panel; null when nothing fits", () => {
    const all: Box = { left: 0, top: 0, right: 1366, bottom: 768 };
    expect(choosePlace(200, 52, head, screen, [{ ...all, bottom: 399 }, { ...all, top: 441 }, { ...all, right: 399 }, { ...all, left: 461 }], [])).toBeNull();
  });
});
