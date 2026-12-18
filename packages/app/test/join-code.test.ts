import { describe, expect, it } from "vitest";
import { maskCode } from "../src/components/JoinCode.tsx";

describe("streamer mode's masked join code (Dec 3)", () => {
  it("dots out the code, one dot a letter, so it keeps its length", () => {
    expect(maskCode("AB2CD", "AB2CD")).toBe("•••••");
  });
  it("dots out the code inside a link and leaves the rest", () => {
    expect(maskCode("hunchess.com/squads/AB2CD", "AB2CD")).toBe("hunchess.com/squads/•••••");
    expect(maskCode("x/AB2CD?y=AB2CD", "AB2CD")).toBe("x/•••••?y=•••••");
  });
  it("an empty code leaves the text alone", () => {
    expect(maskCode("hunchess.com", "")).toBe("hunchess.com");
  });
});
