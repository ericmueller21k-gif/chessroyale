import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it, vi } from "vitest";
import KEY_SIZES from "../src/sizes/key-sizes.json" with { type: "json" };
import { FIT_WINDOWS } from "../../core/src/settings.ts";
import { fitSize, opensAsIs, zoomedBy } from "../src/fit/fit-size.ts";
import { FIT_TEST_KEY, framesHere } from "../src/fit/page.ts";

/** A computer window that isn't a real size shows one, scaled as one piece (Eric, Dec 29 and 30; docs/decisions/2026-12-30-fit-screens.md). */
const show = (w: number, h: number) => {
  const f = fitSize(w, h);
  return `${f.width}x${f.height} at ${f.scale.toFixed(3)}`;
};

describe("which windows are drawn as they are", () => {
  it("a computer's real sizes, and the windows close to them (FIT_WINDOWS.asIs)", () => {
    for (const s of KEY_SIZES.filter((s) => !s.mobile)) expect(opensAsIs(s.width, s.height), s.name).toBe(true);
    for (const [w, h] of [[1315, 650], [1440, 900], [1536, 730], [1600, 900], [1920, 950], [1920, 1080], [900, 640], [1023, 860]] as const) expect(opensAsIs(w, h), `${w} x ${h}`).toBe(true);
  });
  it("one pixel past the limits, or another shape, is fitted", () => {
    for (const [w, h] of [[1314, 768], [1921, 1080], [1366, 649], [1920, 1081], [1366, 1024], [1536, 650], [899, 700], [1024, 768], [900, 639], [900, 861], [1280, 720], [2560, 1300], [500, 900]] as const)
      expect(opensAsIs(w, h), `${w} x ${h}`).toBe(false);
  });
});

describe("the switch (FIT_WINDOWS.on)", () => {
  it("off: a window that would be fitted opens as it is", () => {
    const the = FIT_WINDOWS as { on: boolean };
    const { on } = the;
    const page = { innerWidth: 1280, innerHeight: 600, location: { pathname: "/" }, matchMedia: () => ({ matches: true }), localStorage: { getItem: (k: string) => (k === FIT_TEST_KEY ? "1" : null) } };
    for (const [k, v] of Object.entries(page)) vi.stubGlobal(k, v);
    const w = { ...page, top: null as unknown };
    w.top = w;
    vi.stubGlobal("window", w);
    try {
      the.on = true;
      expect(framesHere(), "on").toBe(true);
      the.on = false;
      expect(framesHere(), "off").toBe(false);
    } finally {
      the.on = on;
      vi.unstubAllGlobals();
    }
  });
});

describe("the real size a window shows", () => {
  it("a real size shows itself, untouched, whatever it showed before", () => {
    for (const s of KEY_SIZES.filter((s) => s.name !== "tablet across"))
      for (const was of [null, ...KEY_SIZES.map((k) => k.name)]) expect(fitSize(s.width, s.height, was)).toMatchObject({ name: s.name, scale: 1 });
  });

  it("another window shows the one that fills it best, near its own size", () => {
    expect([show(1100, 900), show(1366, 1024), show(1280, 720), show(1280, 600), show(2560, 1300), show(3440, 1440), show(3840, 2000), show(500, 900)]).toEqual([
      "900x700 at 1.222", "1366x768 at 1.000", "1366x768 at 0.937", "1366x768 at 0.781", "1920x1080 at 1.204", "1920x1080 at 1.333", "1920x1080 at 1.852", "430x932 at 0.966",
    ]);
  });

  it("never cuts a size off, and a drag never flips it back and forth", () => {
    const drag = (path: [number, number][]) => {
      let was: string | null = null;
      let switches = 0;
      for (const [w, h] of path) {
        const f = fitSize(w, h, was);
        if (f.width * f.scale > w + 1e-6 || f.height * f.scale > h + 1e-6) throw new Error(`cut off at ${w} x ${h}`);
        if (was !== null && f.name !== was) switches++;
        was = f.name;
      }
      return switches;
    };
    for (const h of [600, 777, 950, 1301]) {
      // Back and forth by a pixel at every width: at most one switch at each (onto a better size, never back).
      for (let w = 320; w < 3000; w++) if (drag([[w, h], [w + 1, h], [w, h], [w + 1, h], [w, h]]) > 1) throw new Error(`flips at ${w} x ${h}`);
      // One slow drag all the way out goes through each size once at most.
      expect(drag(Array.from({ length: 2700 }, (_, i) => [320 + i, h] as [number, number])), `out at ${h}`).toBeLessThanOrEqual(6);
    }
  });
});

describe("the browser's own zoom (Ctrl +) against a resize", () => {
  const at = { w: 1280, h: 720, outer: 1280, dpr: 1 };
  it("a zoom, as Chrome, Firefox and Safari tell it", () => {
    expect(zoomedBy(at, { w: 1024, h: 576, outer: 1280, dpr: 1.25 })).toBe(1.25);
    expect(zoomedBy(at, { w: 1164, h: 655, outer: 1164, dpr: 1.1 })).toBe(1.1);
    expect(zoomedBy(at, { w: 1024, h: 576, outer: 1280, dpr: 1 })).toBe(1.25);
    expect(zoomedBy({ w: 1024, h: 576, outer: 1280, dpr: 1.25 }, at)).toBe(0.8);
  });
  it("a resize, a side panel, another monitor and nothing at all are none", () => {
    expect(zoomedBy(at, { w: 1024, h: 576, outer: 1024, dpr: 1 })).toBe(1);
    expect(zoomedBy(at, { w: 1000, h: 720, outer: 1280, dpr: 1 })).toBe(1);
    expect(zoomedBy(at, { w: 1280, h: 720, outer: 1280, dpr: 2 })).toBe(1);
    expect(zoomedBy(at, at)).toBe(1);
  });
});

describe("in the frame", () => {
  const SRC = fileURLToPath(new URL("../src", import.meta.url));
  it("everything that leaves or reloads the page goes by the page's own address (fit/page.ts, pageLocation)", () => {
    const files = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(join(dir, e.name)) : /\.tsx?$/.test(e.name) ? [join(dir, e.name)] : []));
    const bare = files(SRC).flatMap((f) =>
      readFileSync(f, "utf8").split("\n").flatMap((line, i) => (/(?<!pageLocation\(\)\.|contentWindow!\.)\blocation(\.(reload|assign|replace)\(|(\.href)? = )/.test(line) && !/^\s*(\*|\/\/)/.test(line) ? [`${f.slice(SRC.length + 1)}:${i + 1}: ${line.trim()}`] : [])),
    );
    expect(bare).toEqual([]);
  });
  it("only a build made for tests waits to be asked: a deploy's never has the switch", () => {
    const config = readFileSync(new URL("../vite.config.ts", import.meta.url), "utf8");
    expect(config).toContain('__FIT_ASKED__: JSON.stringify(command === "serve" || process.env.FIT_ASKED === "1")');
    const root = JSON.parse(readFileSync(new URL("../../../package.json", import.meta.url), "utf8")) as { scripts: Record<string, string> };
    const app = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8")) as { scripts: Record<string, string> };
    expect(root.scripts.build + app.scripts.build + readFileSync(new URL("../../../wrangler.jsonc", import.meta.url), "utf8")).not.toContain("FIT_ASKED");
  });
});

describe("looking away in the frame (lookaway.ts)", () => {
  afterEach(() => vi.unstubAllGlobals());
  /** A game in the frame and the page round it; `focus` is where the focus is: the game, the page's blank, or another program. */
  async function framed() {
    const at = { focus: "game" as "game" | "blank" | "gone", hidden: false };
    const make = () => Object.assign(new EventTarget(), {});
    const page = Object.assign(make(), { document: Object.assign(make(), { hasFocus: () => at.focus !== "gone" }) });
    const doc = Object.assign(make(), { hasFocus: () => at.focus === "game", get visibilityState() { return at.hidden ? "hidden" : "visible"; } });
    vi.stubGlobal("window", Object.assign(make(), { frameElement: { id: "fit" }, parent: page }));
    vi.stubGlobal("document", doc);
    vi.resetModules();
    const { LookAways } = await import("../src/lookaway.ts");
    const looks = new LookAways();
    const move = (to: typeof at.focus) => {
      const from = at.focus;
      at.focus = to;
      if (from === "game") window.dispatchEvent(new Event("blur"));
      if (from === "blank") page.dispatchEvent(new Event("blur"));
      if (to === "game") window.dispatchEvent(new Event("focus"));
      if (to === "blank") page.dispatchEvent(new Event("focus"));
    };
    looks.start();
    return { looks, move, at, doc };
  }
  it("focus that goes to the page round the game is still here", async () => {
    const { looks, move } = await framed();
    move("blank");
    move("game");
    expect(looks.stop()).toBe(0);
  });
  it("another program counts once each time, from the game or from the blank, and so does another tab", async () => {
    const { looks, move, at, doc } = await framed();
    move("gone");
    move("game");
    expect(looks.peek()).toBe(1);
    move("blank");
    move("gone");
    expect(looks.peek()).toBe(2);
    move("game");
    at.hidden = true;
    doc.dispatchEvent(new Event("visibilitychange"));
    move("gone");
    expect(looks.stop()).toBe(3);
  });
});
