import { readFileSync } from "node:fs";
import { afterAll, beforeAll, expect, it, vi } from "vitest";
import { CHAMPIONS, SQUARE } from "@chessroyale/chess/rush";
import { Body, DOWN_MS, DROP_MS, drawChampion, JAB_AFTER, type Pose } from "../src/rush/champ-fx/figure.ts";
import { dropHeroes, heroMs, heroStrike, loadHeroes } from "../src/rush/figures/heroes.ts";

/** How far each champion (Rush) is drawn to a side of his feet: he's drawn for real, through everything he does, and every pixel is looked at. */

const SQ = 100;
const WINDUP = 500;
/** The farthest pixel from his feet so far, in squares. */
let most = 0;
/** Each picture on a sheet, by its place: the first and last pixel that's drawn in each of its rows. */
const pictures = new Map<string, [row: number, first: number, last: number][]>();
type Turn = [a: number, b: number, c: number, d: number, e: number, f: number];
let turns: Turn[] = [[1, 0, 0, 1, 0, 0]];
const by = ([a, b, c, d, e, f]: Turn): void => {
  const [A, B, C, D, E, F] = turns.at(-1)!;
  turns[turns.length - 1] = [A * a + C * b, B * a + D * b, A * c + C * d, B * c + D * d, A * e + C * f + E, B * e + D * f + F];
};
const canvas = {
  globalAlpha: 1, imageSmoothingEnabled: false, fillStyle: "", canvas: {},
  save: () => void turns.push([...turns.at(-1)!]), restore: () => void turns.pop(),
  translate: (x: number, y: number) => by([1, 0, 0, 1, x, y]), scale: (x: number, y: number) => by([x, 0, 0, y, 0, 0]),
  rotate: (r: number) => by([Math.cos(r), Math.sin(r), -Math.sin(r), Math.cos(r), 0, 0]),
  drawImage: (page: { n: number }, x: number, y: number, w: number, _h: number, left: number, top: number, wide: number, tall: number) => {
    const [a, , c, , e] = turns.at(-1)!;
    const s = wide / w;
    for (const [row, first, last] of pictures.get(`${page.n} ${x} ${y}`)!)
      for (const X of [first, last + 1]) for (const Y of [row, row + 1]) most = Math.max(most, Math.abs(a * (left + X * s) + c * (top + (Y * tall) / _h) + e) / SQ);
  },
};
const g = canvas as unknown as CanvasRenderingContext2D;

beforeAll(async () => {
  let pages = 0;
  vi.stubGlobal("document", {
    createElement: () => {
      const page = { n: pages++, getContext: () => ({ canvas: page, putImageData: (d: { data: Uint8ClampedArray; width: number }, x: number, y: number) => {
        const rows: [number, number, number][] = [];
        for (let row = 0; row < d.data.length / 4 / d.width; row++) {
          const seen = Array.from({ length: d.width }, (_, i) => i).filter((i) => d.data[(row * d.width + i) * 4 + 3]);
          if (seen.length) rows.push([row, seen[0]!, seen.at(-1)!]);
        }
        pictures.set(`${page.n} ${x} ${y}`, rows);
      } }) };
      return page;
    },
  });
  vi.stubGlobal("ImageData", class {
    data: Uint8ClampedArray;
    width: number;
    constructor(a: number | Uint8ClampedArray, b: number) {
      this.data = typeof a === "number" ? new Uint8ClampedArray(a * b * 4) : a;
      this.width = typeof a === "number" ? a : b;
    }
  });
  vi.stubGlobal("fetch", async (file: string) => ({ ok: true, text: async () => readFileSync(new URL(`../src/rush/figures/heroes/${/([\w-]+)\.txt/.exec(file)![1]}.txt`, import.meta.url), "utf8") }));
  await loadHeroes(CHAMPIONS.map((c) => c.id));
});
afterAll(() => (dropHeroes([]), vi.unstubAllGlobals()));

/** Everything he does, one after the other, looking to each side. */
function reachOf(id: string): Record<string, number> {
  const out: Record<string, number> = {};
  const film = (name: string, ms: number, set: (body: Body, t: number) => Partial<Pose>): void => {
    most = 0;
    for (const face of [1, -1] as const)
      for (let t = 0; t < ms; t += 20) {
        const body = new Body(1, id, 0, -100_000);
        body.face = face;
        drawChampion(g, body, { x: 0, y: 0, sq: SQ, now: t, windup: WINDUP, frozen: false, weak: false, ...set(body, t) });
      }
    out[name] = most;
  };
  film("lands", DROP_MS, (b) => (Object.assign(b, { born: 0 }), {}));
  film("walks", heroMs(id, "walk") * 2, (b, t) => (Object.assign(b, { moving: 1, went: t * 0.00064 }), {}));
  film("fights", 700, (b) => (Object.assign(b, { hurt: 0, blow: 1, jab: { at: JAB_AFTER, x: b.face, y: 0 } }), {}));
  film("passive", heroMs(id, "cast"), (b) => (Object.assign(b, { passive: 0 }), {}));
  film("gathers", WINDUP, (b) => (Object.assign(b, { ult: 0, busy: true }), {}));
  film("ult", heroMs(id, "ult") - heroStrike(id, "ult"), (b) => (Object.assign(b, { ult: -WINDUP, ultLands: 0 }), {}));
  film("goes", DOWN_MS, (_, t) => ({ down: t }));
  return out;
}

it("is as far as his own number says, whatever he does, so all of him is on the board wherever he lands and walks", () => {
  for (const { id, drawn } of CHAMPIONS) {
    const reach = reachOf(id);
    const far = Math.max(...Object.values(reach));
    const said = `${id} is drawn ${far.toFixed(3)} squares to a side: his \`drawn\` is ${Math.ceil(far * 20) * 50} (${JSON.stringify(reach)})`;
    expect(drawn / SQUARE, said).toBeGreaterThanOrEqual(far);
    // (Nor any more than it has to be: each bit of it keeps him farther from the outer files.)
    expect(drawn / SQUARE - far, said).toBeLessThan(0.06);
  }
});
