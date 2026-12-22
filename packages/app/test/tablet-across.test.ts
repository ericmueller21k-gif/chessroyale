import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { TABLET_ACROSS } from "@chessroyale/core";
import { acrossWidth, DEVICE_VIEWPORT } from "../src/tablet-across.ts";

/** A tablet held sideways lays the page out at the laptop's width (tablet-across.ts; Eric, Dec 7). */
describe("tablet across: the laptop's layout, scaled to fit", () => {
  const touch = (screenW: number, screenH: number, landscape = true) => acrossWidth({ touchNoHover: true, landscape, screenW, screenH });
  it("a sideways tablet narrower than the laptop takes the laptop's width", () => {
    expect(TABLET_ACROSS.width).toBe(1366);
    expect(touch(1024, 768)).toBe(1366); // an Android tablet's screen turns with it
    expect(touch(768, 1024)).toBe(1366); // an iPad's screen stays upright
    expect(touch(820, 1180)).toBe(1366);
    expect(touch(744, 1133)).toBe(1366); // the iPad mini
  });
  it("its page is the laptop's height too, with bars above and below (Eric, Dec 13): styles.css draws it TABLET_ACROSS.height tall", () => {
    expect(TABLET_ACROSS.height).toBe(768);
    const css = readFileSync(new URL("../src/styles.css", import.meta.url), "utf8");
    expect(css).toContain(`--app-h: calc(${TABLET_ACROSS.height}px - var(--banner-h));`);
    // (On the page itself since Dec 22, so a window opened on a scrolled page is on the screen: its frame's transform is <html>'s now.)
    expect(css).toMatch(new RegExp(`:root\\.tablet-across \\{[^}]*\\n  height: ${TABLET_ACROSS.height}px;`));
  });
  it("upright tablets, phones, big screens and mice keep the device's own width", () => {
    expect(touch(768, 1024, false)).toBeNull();
    expect(touch(390, 844)).toBeNull(); // a phone held sideways: index.html's panel covers it
    expect(touch(1024, 1366)).toBeNull(); // already the laptop's width
    expect(acrossWidth({ touchNoHover: false, landscape: true, screenW: 1024, screenH: 768 })).toBeNull();
  });
  it("index.html starts at the device's width, the viewport tablet-across.ts goes back to", () => {
    const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
    expect(html).toContain(`<meta name="viewport" content="${DEVICE_VIEWPORT}" />`);
  });
});
