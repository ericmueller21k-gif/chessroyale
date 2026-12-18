import { describe, expect, it } from "vitest";
import { STRANGER_FAREWELL_LINES, STRANGER_FLOOR_LINES, strangerMeeting } from "../src/characters/stranger-lines.ts";

describe("the Stranger's meetings (Eric, Dec 13)", () => {
  it("counts a meeting per tenth floor, from the first, and holds the fifth set from the sixth on", () => {
    expect(strangerMeeting(10)).toBe(0);
    expect(strangerMeeting(20)).toBe(1);
    expect(strangerMeeting(30)).toBe(2);
    expect(strangerMeeting(40)).toBe(3);
    expect(strangerMeeting(50)).toBe(4);
    expect(strangerMeeting(60)).toBe(4);
    expect(strangerMeeting(90)).toBe(4);
  });

  it("never goes below the first set", () => {
    expect(strangerMeeting(0)).toBe(0);
    expect(strangerMeeting(5)).toBe(0);
  });

  it("has five pairs of lines, one per meeting, each set short enough for the bubble", () => {
    expect(STRANGER_FLOOR_LINES.map((set) => set.length)).toEqual([2, 2, 2, 2, 2]);
    expect(STRANGER_FAREWELL_LINES.map((set) => set.length)).toEqual([2, 2, 2, 2, 2]);
    expect(STRANGER_FLOOR_LINES[1]![0]).toBe("You again? I was expecting someone else.");
    expect(STRANGER_FAREWELL_LINES[4]![1]).toBe("But I'll be stronger the next time we meet.");
  });
});
