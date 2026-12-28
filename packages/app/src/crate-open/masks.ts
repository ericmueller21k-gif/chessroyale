import { lightMasks } from "../components/recluse-light.ts";

/**
 * The light's masks as CSS images (`--m-ray`, `--m-tinted`, `--m-shaft`, `--m-core`, `--m-round`), made once and colored by CSS in a
 * tier's color: the crate opening's light (crate-open.css) and the end page's rank-up (RankUp.tsx, Dec 16). A few ms the first time.
 */
let masks: Record<string, string> | null = null;
export function maskVars(): Record<string, string> {
  if (!masks) {
    const m = lightMasks();
    const url = (c: HTMLCanvasElement | OffscreenCanvas) => `url(${(c as HTMLCanvasElement).toDataURL()})`;
    masks = { "--m-ray": url(m.ray), "--m-tinted": url(m.tinted), "--m-shaft": url(m.shaft), "--m-core": url(m.core), "--m-round": url(m.round) };
  }
  return masks;
}

/** The masks made and decoded: a browser may draw a picture it hasn't decoded a few frames late. (Dec 27.) */
let decoded: Promise<unknown> | null = null;
export const masksDrawn = (): Promise<unknown> => (decoded ??= Promise.all(Object.values(maskVars()).map((v) => decodePicture(v.slice(4, -1)))));

/** A picture's file here and decoded; one that fails answers too. (Kept, so it stays decoded.) */
const pictures = new Map<string, HTMLImageElement>();
export function decodePicture(src: string): Promise<unknown> {
  let img = pictures.get(src);
  if (!img) {
    pictures.set(src, (img = new Image()));
    img.src = src;
  }
  return img.decode().catch(() => pictures.delete(src));
}

// (Made ahead, once, in the app's first idle moment after a screen that shows the light loads, so its first frames don't wait on them. Dec 2,
// docs/decisions/2026-12-02-crate-open-start.md.)
// (Safari without requestIdleCallback: a few seconds on.)
if (typeof document !== "undefined") {
  if (typeof requestIdleCallback === "function") requestIdleCallback(() => void maskVars());
  else setTimeout(() => void maskVars(), 3000);
}
