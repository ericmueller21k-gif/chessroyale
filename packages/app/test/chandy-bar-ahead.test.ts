import { afterEach, expect, test, vi } from "vitest";
import { CHANDY, CHANDY_BAR } from "../src/characters/chandy.ts";
import { bossUp } from "../src/characters/drawn.ts";
import type { Frame } from "../src/characters/sprite.ts";
import { frameImage } from "../src/components/BossEffect.tsx";
import { prewarmChandy } from "../src/components/Chandy.tsx";

afterEach(() => void vi.unstubAllGlobals());

// (Dec 24: drawings are kept by the character's id. A phone's boss bar draws CHANDY_BAR, which shares CHANDY's frames under its own id, so
// the warm-up drew his figure's and the bar found none ready.)
test("Chandy's warm-up on a phone draws his boss bar's frames, the ones it shows, and only once", async () => {
  let made = 0;
  vi.stubGlobal("ImageData", class {
    constructor(public data: Uint8ClampedArray, public width: number, public height: number) {
      made++;
    }
  });
  const g = new Proxy({}, { get: () => () => ({ data: new Uint8ClampedArray(4) }), set: () => true });
  vi.stubGlobal("document", { createElement: () => ({ getContext: () => g }) });
  vi.stubGlobal("window", globalThis);
  vi.stubGlobal("requestAnimationFrame", (fn: () => void) => setTimeout(fn, 0));
  vi.stubGlobal("cancelAnimationFrame", (id: number) => clearTimeout(id));
  const own = new Set<Frame>(Object.values(CHANDY.anims).flatMap((a) => a.frames));
  const staged = Object.entries(CHANDY_BAR.anims).flatMap(([name, a]) => (/_s\d$/.test(name) ? a.frames.filter((f) => own.has(f)) : []));
  expect(staged.length).toBeGreaterThan(200);

  bossUp("Chandy");
  prewarmChandy(CHANDY_BAR);
  // (Done once nothing new has been drawn for a while.)
  let last = -1;
  await vi.waitFor(() => {
    const was = last;
    last = made;
    expect(made).toBeGreaterThan(staged.length);
    expect(made).toBe(was);
  }, { timeout: 100_000, interval: 500 });
  for (const f of staged) frameImage(CHANDY_BAR, f);
  expect(made - last, "frames the bar still had to draw").toBe(0);
}, 110_000);
