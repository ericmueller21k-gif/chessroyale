/** The town's pictures' canvases, and the layout the baked town's files are packed to. */

/**
 * The baked town's pages (keep-pictures.ts `packPictures`, Nov 25): `page` px square, each picture with `pad` clear pixels round it; one
 * bigger than `big` either way has a page of its own.
 */
export const ATLAS = { page: 2048, pad: 2, big: 1024 } as const;

/** The 2D context of a picture the town makes (a frame, a tag, a sign, text, a cloud, the bubble). */
export function art2d(c: HTMLCanvasElement): CanvasRenderingContext2D {
  return c.getContext("2d")!;
}
