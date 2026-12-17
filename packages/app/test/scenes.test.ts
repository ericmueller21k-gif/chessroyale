import { describe, expect, it } from "vitest";
import { SCENES, sceneOf, scenePath } from "../src/scenes.ts";
import { KEY_SIZES } from "../src/sizes/key-sizes.ts";
import { frameSize } from "../src/sizes/frame-size.ts";
import { screenAsked, touchQuery } from "../src/sizes/device.ts";
import { TABLET_ACROSS } from "@chessroyale/core";

// (viewOfAddress reads the address's query for /boss: none here.)
(globalThis as { location?: unknown }).location ??= { search: "", pathname: "/" };

/**
 * The scenes and the sizes page (Eric, Dec 13; docs/decisions/2026-12-13-sizes-page.md): one list of scenes, each a page the app opens by its
 * address or a drawing of its own, and every key size's frame told what the device would tell the page.
 */
describe("the scenes (scenes.ts)", () => {
  it("every id is unique and fits an address; every name is unique", () => {
    const ids = SCENES.map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(id).toMatch(/^[a-z0-9-]+$/);
    const names = SCENES.map((s) => s.name);
    expect(new Set(names).size).toBe(names.length);
    expect(sceneOf("no-such-scene")).toBeNull();
  });

  it("each opens: a path scene's address is the page it names, a drawn scene's drawing exists", { timeout: 60_000 }, async () => {
    const { viewOfAddress } = await import("../src/front-steps.ts");
    const { handbookPathOf } = await import("../src/handbook/route.ts");
    const { VIEWS } = await import("../src/scene-views.tsx");
    for (const s of SCENES) {
      expect(!!s.path !== !!s.view, `${s.id}: a path or a drawing, one of them`).toBe(true);
      if (s.view) {
        expect(VIEWS[s.view], `${s.id}'s drawing`).toBeTypeOf("function");
        continue;
      }
      const path = scenePath(s, "").split("?")[0]!;
      const page = viewOfAddress(path).page;
      // (Home's address is "/"; every other path scene's page is its own, never home's fallback.)
      expect(page === "home" ? path === "/" : true, `${s.id}: ${path} opens ${page}`).toBe(true);
      if (s.id === "handbook") expect(handbookPathOf(path)).toBe(true);
      if (s.step) expect(s.step.page).toBe(page);
    }
  });

  it("a path scene's address keeps the frame's switches and drops `scene`", () => {
    expect(scenePath(sceneOf("home")!, "?scene=home&theme=dark&device=touch")).toBe("/?nolanding&theme=dark&device=touch");
    expect(scenePath(sceneOf("shop")!, "?scene=shop")).toBe("/shop");
  });
});

describe("the sizes page's frames (sizes/)", () => {
  it("every key size's frame: its own size, but a sideways tablet laid out at the laptop's width and told its screen", () => {
    for (const s of KEY_SIZES) {
      const f = frameSize(s);
      if (s.name === "tablet across") {
        expect(f).toEqual({ width: TABLET_ACROSS.width, height: Math.round((s.height * TABLET_ACROSS.width) / s.width), screen: "1024x768" });
        expect(screenAsked(f.screen)).toEqual({ w: 1024, h: 768 });
      } else expect(f).toEqual({ width: s.width, height: s.height, screen: null });
    }
  });

  it("a touch screen's answers: every pointer and hover query, nothing else", () => {
    const yes = "(min-width: 0px)";
    const no = "(max-width: 0px)";
    expect(touchQuery("(pointer: coarse)")).toBe(yes);
    expect(touchQuery("(hover: hover) and (pointer: fine)")).toBe(`${no} and ${no}`);
    expect(touchQuery("(any-hover: hover)")).toBe(no);
    expect(touchQuery("(hover:none)")).toBe(yes);
    expect(touchQuery("(min-width: 900px) and (orientation: landscape)")).toBe("(min-width: 900px) and (orientation: landscape)");
    expect(touchQuery("(max-width: 899px), (orientation: portrait) and (pointer: coarse)")).toBe(`(max-width: 899px), (orientation: portrait) and ${yes}`);
  });
});
