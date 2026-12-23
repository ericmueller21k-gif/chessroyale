/**
 * The figure who walks you to Hollow: a child's own drawing and walk (characters/recluse-ages.ts), seen only as a dark shape. Nobody
 * names him or says who he is (Eric, Dec 23), so nothing a player sees or reads does either. Each frame is painted once as the town loads.
 */
import { RECLUSE_CHILD_SIDE, RECLUSE_CHILD_SIT, playLayers, sideLayers } from "../../characters/recluse-ages.ts";
import { renderFrame, type Character, type Layer } from "../../characters/sprite.ts";

export type ShadowView = "front" | "back" | "side";
type Step = -1 | 0 | 1 | 2 | 3;
const STEPS: readonly Step[] = [-1, 0, 1, 2, 3];
/** The shape's color, and its lighter edge on the evening's side, so it reads against a dark wall. */
const INK = [18, 15, 30] as const;
const EDGE = [74, 62, 112] as const;
/** How long a step of his walk shows (ms). */
export const STEP_MS = 130;
/** His height in his drawing, foot to head (pixels). */
export const SHADOW_PX = 82;

/** A pose's drawing as the dark shape: its own ground shadow left out (nothing is drawn under a figure here), every other pixel inked. */
function shape(ch: Character, layers: readonly Layer[]): HTMLCanvasElement {
  const r = renderFrame({ ...ch, halo: undefined }, { ms: 1000, layers: layers.filter((l) => !l.part.startsWith("shadow:")) });
  const d = new Uint8ClampedArray(r.data);
  const on = (x: number, y: number) => x >= 0 && y >= 0 && x < r.w && y < r.h && r.data[(y * r.w + x) * 4 + 3]! > 40;
  for (let y = 0; y < r.h; y++)
    for (let x = 0; x < r.w; x++) {
      if (!on(x, y)) continue;
      const c = on(x, y - 1) && on(x + 1, y) ? INK : EDGE;
      d.set([c[0], c[1], c[2], 255], (y * r.w + x) * 4);
    }
  const cv = document.createElement("canvas");
  cv.width = r.w;
  cv.height = r.h;
  cv.getContext("2d")!.putImageData(new ImageData(d, r.w, r.h), 0, 0);
  return cv;
}

/** One view's pictures: standing, then the walk's four steps; its foot in them (0 to 1 across and down). */
export interface ShadowFrames {
  stand: HTMLCanvasElement;
  walk: HTMLCanvasElement[];
  ax: number;
  ay: number;
}
export function shadowFrames(): Record<ShadowView, ShadowFrames> {
  const view = (ch: Character, layers: (step: Step) => Layer[]): ShadowFrames => {
    const [stand, ...walk] = STEPS.map((s) => shape(ch, layers(s)));
    return { stand: stand!, walk, ax: ch.foot[0] / ch.w, ay: ch.foot[1] / ch.h };
  };
  const front = (v: "f" | "b") => view(RECLUSE_CHILD_SIT, (step) => playLayers({ view: v, stance: "stand", step, lean: 0, side: "" }));
  return { front: front("f"), back: front("b"), side: view(RECLUSE_CHILD_SIDE, (step) => sideLayers({ stance: "stand", step, lean: 0, dip: 0, reach: false, eyes: "down", mouth: "stern" })) };
}
