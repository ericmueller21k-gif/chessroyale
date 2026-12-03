import { describe, expect, it } from "vitest";
import { media } from "../src/media.ts";

/** An upright tablet works like the phone (media.ts; Eric, Dec 2): the rule every stylesheet and every width query gets. */
describe("media: the upright-tablet rule", () => {
  it("a computer's width needs a window on its side or a mouse", () => {
    expect(media("(min-width: 900px) and (min-height: 600px)")).toBe(
      "(min-width: 900px) and (min-height: 600px) and (orientation: landscape), (min-width: 900px) and (min-height: 600px) and (pointer: fine)",
    );
    expect(media("(min-width: 1024px)")).toBe("(min-width: 1024px) and (orientation: landscape), (min-width: 1024px) and (pointer: fine)");
  });
  it("a phone's width also holds on an upright touch screen", () => {
    expect(media("(max-width: 899px) and (min-height: 520px)")).toBe(
      "(max-width: 899px) and (min-height: 520px), (orientation: portrait) and (pointer: coarse) and (min-height: 520px)",
    );
    expect(media("(max-width: 899px), (max-height: 599px)")).toBe("(max-width: 899px), (orientation: portrait) and (pointer: coarse), (max-height: 599px)");
    expect(media("(max-width: 1023px)")).toBe("(max-width: 1023px), (orientation: portrait) and (pointer: coarse)");
  });
  it("leaves alone what already asks for a mouse, a shape, or only a phone's sizes", () => {
    for (const q of [
      "(min-width: 900px) and (min-height: 600px) and (hover: hover) and (pointer: fine)",
      "(orientation: portrait) and (pointer: coarse) and (min-width: 700px)",
      "(max-width: 359px)",
      "(min-width: 600px)",
      "(prefers-reduced-motion: reduce)",
    ])
      expect(media(q)).toBe(q);
  });
});
