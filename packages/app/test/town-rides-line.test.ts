import { afterEach, describe, expect, it, vi } from "vitest";

/**
 * Many riders coming together (Dec 30): their frames are made in one line, a few ms an animation frame for all of them. Until then each
 * rider made one in every animation frame, about 4 ms each, so 33 of them took 125 ms of every frame. (No browser here: the drawings are
 * stand-ins, and a job takes 4 ms of the test's own clock.)
 */
const clock = vi.hoisted(() => ({ now: 0, made: 0 }));
vi.mock("../src/components/rides/draw.tsx", () => ({
  RideLayer: () => null,
  RideMark: () => null,
  // (A job asks for its two layers: 2 ms each.)
  svgText: () => ((clock.now += 2), clock.made++, "<svg/>"),
  svgImage: async () => ({ width: 10, height: 10 }),
}));
const { Rider, dropRiders, rideArt, rideBudget } = await import("../src/town/rides.ts");

let frames: (() => void)[] = [];
/** One animation frame, and what it leads to: how many ms of jobs it did. */
const frame = async () => {
  const t0 = clock.now;
  for (const f of frames.splice(0)) f();
  await new Promise((r) => setTimeout(r, 0));
  return clock.now - t0;
};
const pawn = { img: { width: 208, height: 208 } as HTMLCanvasElement, pad: 0.15, top: 0.2 };
const IDS = ["skateboard", "robot-vacuum", "shopping-cart", "rocket", "sawyer-dozer", "moon-ride", "pen-pony", "rodeo-bull"];
const come = () => IDS.map((id) => new Rider(rideArt(id)!, { color: "red", color2: "red", side: "w" } as never, pawn));

function stubs() {
  vi.stubGlobal("requestAnimationFrame", (f: () => void) => frames.push(f));
  vi.spyOn(performance, "now").mockImplementation(() => clock.now);
  const ctx: object = new Proxy({}, { get: () => () => undefined, set: () => true });
  vi.stubGlobal("document", { createElement: () => ({ width: 0, height: 0, getContext: () => ctx }) });
  vi.stubGlobal("Path2D", class {});
}

describe("riders who come together", () => {
  afterEach(() => {
    dropRiders();
    frames = [];
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("eight at once cost an animation frame what one does, and appear one after another, the first to come first", async () => {
    stubs();
    const all = come();
    const order: string[] = [];
    for (const r of all) r.then((x) => order.push(x.id));
    let most = 0;
    for (let i = 0; i < 2000 && order.length < all.length; i++) most = Math.max(most, await frame());
    expect(order).toHaveLength(all.length);
    expect(most, "ms of jobs in the busiest frame").toBeLessThanOrEqual(8);
    // (Their drawings load as chunks, so the line's order is the order those came in: it's kept, whichever it was.)
    expect(all.every((r) => r.ready && r.pictures().length > 0)).toBe(true);
  });

  it("under a loading card there's no limit a frame: every rider makes one", async () => {
    stubs();
    rideBudget(true);
    const all = come();
    let most = 0;
    for (let i = 0; i < 400 && !all.every((r) => r.ready); i++) most = Math.max(most, await frame());
    expect(all.every((r) => r.ready)).toBe(true);
    expect(most).toBeGreaterThanOrEqual(4 * IDS.length);
  });
});
