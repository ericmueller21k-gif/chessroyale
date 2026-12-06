import { describe, expect, it } from "vitest";
import { GLCtx } from "../src/town/paint-gl.ts";

/**
 * (Dec 6, audit pass 3 item 38) `GLCtx.quads` writes a quad that crosses the clip into the scratch polygon and clips it. The clip swaps
 * its two scratch buffers once an edge, and stops early when a quad lies wholly outside an edge: an odd number of swaps. A quad written
 * after that must still land in the buffer the clip reads, or it draws stale corners (broken ground at the screen's edges).
 */
describe("the town's GPU painter: ground quads cut by a clip (paint-gl.ts GLCtx.quads)", () => {
  const VF = 12;
  const make = () => {
    const f = new Float32Array(VF * 6 * 256);
    const st = { f, u: new Uint32Array(f.buffer), n: 0, modes: 0, atlas: false, big: null, fb: null, w: 1, h: 1, flip: 1 };
    const P = { main: st, room: () => {} };
    const g = new GLCtx(P as never, st as never, {} as HTMLCanvasElement);
    return { g, st };
  };

  it("a quad crossing the clip after one wholly outside it is drawn from its own corners", () => {
    const { g, st } = make();
    g.beginPath();
    g.rect(0, 0, 100, 100);
    g.clip();
    g.fillStyle = "#ff0000";
    // Quad 0 wholly left of the clip (the clip stops after its first edge); quad 1 crosses the clip's right edge.
    const pts = new Float64Array([-50, 10, -10, 10, -10, 20, -50, 20, 90, 10, 110, 10, 110, 20, 90, 20]);
    g.quads(pts, new Int32Array([0, 1]), 0, 2, null);
    expect(st.n).toBe(6);
    for (let i = 0; i < st.n; i++) {
      const x = st.f[i * VF]!;
      const y = st.f[i * VF + 1]!;
      expect(x).toBeGreaterThanOrEqual(90);
      expect(x).toBeLessThanOrEqual(100);
      expect(y).toBeGreaterThanOrEqual(10);
      expect(y).toBeLessThanOrEqual(20);
    }
  });
});
