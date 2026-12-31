import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { championDef } from "../../chess/src/rush/champions/index.ts";
import type { Part } from "../../chess/src/rush/champions/types.ts";
import type { Fx, Look } from "../src/rush/champ-fx/types.ts";

/** The champions who throw, trap and trick (Rush): every look their data names is drawn, at every moment, for either side. */

const WHO = ["clown", "chandy"];
interface File { LOOKS: Record<string, Look>; CAST: { passive?: string; ult?: string }; STEPS: readonly (() => void)[] }

let copies = 0;
const canvas = () => ({ getContext: () => ctx });
const ctx = new Proxy({ globalAlpha: 1, imageSmoothingEnabled: false, canvas: {} } as Record<string, unknown>, {
  get: (t, k) => (k in t ? t[k as string] : k === "drawImage" ? (...a: unknown[]) => { copies++; expect(a.every((v) => typeof v !== "number" || Number.isFinite(v))).toBe(true); } : () => {}),
  set: (t, k, v) => ((t[k as string] = v), true),
}) as unknown as CanvasRenderingContext2D;
beforeAll(() => {
  vi.stubGlobal("document", { createElement: canvas });
  vi.stubGlobal("ImageData", class { constructor(readonly data: Uint8ClampedArray, readonly width: number, readonly height: number) {} });
});
afterAll(() => vi.unstubAllGlobals());

/** Each look with what it's named by. */
const named = (p: Part): [string, "touch" | "field" | "wall" | "shot"][] =>
  p.do === "oneOf" ? p.of.flatMap(([, q]) => (q ? named(q) : [])) : [...(p.do !== "send" && p.look ? [[p.look, p.do] as [string, "touch"]] : []), ...(p.do === "field" ? (p.then ?? []).flatMap(named) : [])];

describe.each(WHO)("%s", (id) => {
  it("has every look his data names, each drawn from its first moment to its last", async () => {
    const { LOOKS, STEPS } = (await import(`../src/rush/champ-fx/${id}.ts`)) as File;
    for (const paint of STEPS) paint();
    const def = championDef(id);
    for (const [look, as] of [...def.passive.parts, ...def.ult.parts].flatMap(named)) expect(LOOKS[look]?.[as], `${look} as a ${as}`).toBeDefined();
    const at = { x: 140, y: 140 };
    for (const [name, look] of Object.entries(LOOKS))
      for (const side of [0, 1] as const) {
        copies = 0;
        for (let ms = 0; ms < 2000; ms += 45) {
          const fx: Fx = { ctx, sq: 40, ms, side, seed: 7, up: side ? -1 : 1, board: { x: 0, y: 0 } };
          const left = 1 - ms / 2000;
          if (look.touch && ms < look.touch.ms) look.touch.draw(fx, { x: 60, y: 260 }, [at, { x: 20, y: 60 }]);
          look.shot?.(fx, at);
          look.field?.draw(fx, at, { w: 18, h: 18 }, left);
          look.wall?.(fx, at, 40, left);
          look.worn?.draw(fx, at, left);
          for (const why of ["hit", "used", "time", "broken"] as const) if (look.end && ms < look.end.ms) look.end.draw(fx, at, why);
        }
        expect(copies, `${name} draws`).toBeGreaterThan(5);
      }
  });
});
