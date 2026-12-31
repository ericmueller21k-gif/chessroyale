import { describe, expect, it } from "vitest";
import { twoLines } from "../src/components/CrowdGhosts.tsx";
import { nameEms } from "../src/components/Fit.tsx";

describe("a name on the reveal's tag (Dec 31: its letters shrink to fit two lines before it's cut)", () => {
  it("is as wide as its wider line, broken between the words where that's narrowest", () => {
    expect(twoLines("Good Knight Gia")).toBe(nameEms("Knight Gia"));
    expect(twoLines("Prophylaxis Pia")).toBe(nameEms("Prophylaxis"));
    expect(twoLines("King's Indian Kip")).toBe(nameEms("Indian Kip"));
  });
  it("one word: its own width", () => expect(twoLines("Coffeehouse")).toBe(nameEms("Coffeehouse")));
});
