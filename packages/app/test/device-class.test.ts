// Tablets check Maia like computers when fast enough (Eric, Nov 30; docs/decisions/2026-11-30-tablets-check-maia.md).
import { describe, expect, it } from "vitest";
import { BOSS_CHECK } from "@chessroyale/core";
import { fastTablet, tabletScreen } from "../src/device-class.ts";

describe("tablets (BOSS_CHECK.tabletSide, tabletNps)", () => {
  it("a touchscreen whose screen's short side reaches tabletSide is a tablet, either way round; a phone or a mouse isn't", () => {
    expect(tabletScreen(true, 744, 1133)).toBe(true); // an iPad mini
    expect(tabletScreen(true, 1366, 1024)).toBe(true); // a big tablet, sideways
    expect(tabletScreen(true, BOSS_CHECK.tabletSide, 900)).toBe(true);
    expect(tabletScreen(true, BOSS_CHECK.tabletSide - 1, 900)).toBe(false);
    expect(tabletScreen(true, 430, 932)).toBe(false); // a big phone
    expect(tabletScreen(false, 1280, 800)).toBe(false); // a computer
  });

  it("a tablet checks like a computer only from tabletNps (rounded as the lobby keeps it); a phone never", () => {
    expect(fastTablet(true, BOSS_CHECK.tabletNps)).toBe(true);
    expect(fastTablet(true, BOSS_CHECK.tabletNps - 0.4)).toBe(true);
    expect(fastTablet(true, BOSS_CHECK.tabletNps - 1)).toBe(false);
    expect(fastTablet(true, 350_000)).toBe(false);
    expect(fastTablet(false, 3_000_000)).toBe(false);
  });
});
