/**
 * The town's drawing layer (Oct 30): what puts pixels on the town's one canvas, with two backends behind one interface.
 *
 * - **Canvas 2D** (the default): `ctx` is the canvas's own CanvasRenderingContext2D, so every call render.ts and
 *   sky-draw.ts make is the call they made before this layer existed (nothing in between, nothing changed).
 * - **WebGL 2** (`?gl=1`; paint-gl.ts): `ctx` is a small stand-in for the same subset of the 2D context, which records the
 *   frame as batched quads and triangles and draws it in a few draw calls.
 *
 * Everything that decides what to draw (the camera, the world, the sprites and their art, the frame caches, the tags)
 * stays in render.ts; only the calls that put pixels on the canvas go through `ctx`. The extras below are the few things a
 * 2D context can't say in one call: a frame's start and end, a light layer, a canvas drawn before being drawn again, and
 * the far softening done the GPU's way.
 */
import type { GroundFrame } from "./ground-gl.ts";
import type { WallPlan } from "./boxes.ts";
import type { WallArt } from "./scene.ts";

/** The part of CanvasRenderingContext2D the town draws with (render.ts, sky-draw.ts). Both backends speak it. */
export type Ctx = Pick<
  CanvasRenderingContext2D,
  | "canvas"
  | "globalAlpha"
  | "globalCompositeOperation"
  | "fillStyle"
  | "strokeStyle"
  | "lineWidth"
  | "lineJoin"
  | "lineCap"
  | "imageSmoothingEnabled"
  | "shadowColor"
  | "shadowBlur"
  | "shadowOffsetX"
  | "shadowOffsetY"
  | "font"
  | "textAlign"
  | "textBaseline"
  | "save"
  | "restore"
  | "setTransform"
  | "transform"
  | "translate"
  | "rotate"
  | "scale"
  | "beginPath"
  | "moveTo"
  | "lineTo"
  | "closePath"
  | "rect"
  | "ellipse"
  | "arc"
  | "quadraticCurveTo"
  | "fill"
  | "stroke"
  | "clip"
  | "fillRect"
  | "clearRect"
  | "drawImage"
  | "measureText"
  | "createLinearGradient"
> & {
  /**
   * (WebGL; Nov 28, the town's structure, phase 3) The ramp step pictures are drawn at from now until it's set back (kit/bake.ts
   * `rampOf`: -1 a step darker, a wall turned from the light or a roof's slope in shade; 1 a step lighter; 0 as painted): worked out
   * in the shader, to the same color the build used to paint into a second copy of the picture. Not part of `save` and `restore`.
   * Set it only around a single picture's draws and back to 0 after them: nothing nests, and a draw made inside would take the step.
   */
  step?: -1 | 0 | 1;
  /**
   * (WebGL; Nov 30, snow.ts) Snow on the pictures drawn from now until it's set back to 0, in the shader toward the painter's snow color
   * (`Painter.snow`; none while that's off): 1 all over (a roof's face, a hedge's top: its darkest texels, the ink edge, kept), 2 its
   * tops (the texels with clear above them). Not part of `save` and `restore`; set around a single picture's draws, as `step`.
   */
  snow?: 0 | 1 | 2;
  /**
   * (WebGL; phase 3) `img`'s pixels inside a convex polygon: its `n` corners (`pts`: x, y each, in the current transform's space), the
   * corner at (x, y) showing the picture's pixel (x + ox, y + oy). A roof's face cut along its diagonal, each half through its own
   * transform, from the face's one picture.
   */
  drawPoly?(img: CanvasImageSource, pts: ArrayLike<number>, n: number, ox: number, oy: number): void;
  /**
   * (WebGL; Dec 6, the town engine: scene.ts, scene-gl.ts) A wall in its strips (render.ts `drawWall`'s), drawn by the GPU from its
   * plan's numbers: the same pixels as its strips drawn one by one through `drawImage`, at the context's alpha, smoothing, composite,
   * step and snow, `scale` device pixels a CSS pixel. False where it can't (a clip on): the caller draws the strips.
   */
  wall?(img: CanvasImageSource, w: WallPlan, ch: WallArt, tall: boolean, seam: boolean, scale: number): boolean;
};

/** A light layer (render.ts's lights at dusk and night): drawn into with `g`, laid on the world with `ctx.drawImage(src, …)`. */
export interface PaintLayer {
  readonly g: Ctx;
  /** What `ctx.drawImage` takes to draw it. */
  readonly src: CanvasImageSource;
  readonly width: number;
  readonly height: number;
  /** Sizes it (device pixels); a new size clears it, as a canvas's does. */
  size(w: number, h: number): void;
  /**
   * (Dec 6, the render pass) Clears all of it in one step (WebGL's `clear`: a tiled GPU need not load what the layer held from memory,
   * as it must for a part cleared by drawing); absent where there's no such step.
   */
  clear?(): void;
}

export type Backend = "2d" | "webgl";

/**
 * The WebGL atlas's layout (paint-gl.ts), which the baked town's files are packed to (keep-pictures.ts `packPictures`, Nov 25): pages
 * `page` px square, each picture with `pad` clear pixels round it; one bigger than `big` either way has a texture (and a page) of its own.
 */
export const ATLAS = { page: 2048, pad: 2, big: 1024 } as const;

/**
 * A whole page of pictures, packed as the atlas packs (`ATLAS`): one of the build's baked files (baked.ts: a district's page, as wide and
 * tall as its pictures reach, or its far copy). Its `id` (the file's, the same each time it's handed over), its decoded pixels, its
 * size, and each picture on it (the canvas standing in for it, drawn by as any other, and its top left on the page; two may share a
 * place). `far`: a far copy, each picture on it at half its width and height (rounded up).
 */
export interface AtlasPage {
  readonly id: number;
  readonly img: TexImageSource;
  readonly width: number;
  readonly height: number;
  readonly far?: boolean;
  readonly pics: readonly { readonly src: HTMLCanvasElement; readonly x: number; readonly y: number }[];
}

/**
 * The 2D context of a picture the town makes (a frame, a tag, a sign, text, a cloud, the bubble). Once the street town's WebGL is
 * drawing (`artInMemory`, Nov 11), kept in memory rather than on the GPU (`willReadFrequently`): WebGL uploading a picture drawn on
 * the GPU first waits for the GPU to finish what it's drawing (measured: 30 to 120 ms an upload, headless; on Eric's iPhone, the
 * frame report's "Outside our code" and gaps), while one in memory is a plain copy. Today's town (Canvas 2D) draws its pictures on its
 * own canvas: as before.
 */
export function art2d(c: HTMLCanvasElement): CanvasRenderingContext2D {
  return c.getContext("2d", ART)!;
}
const ART: CanvasRenderingContext2DSettings = {};
/** (paint-gl.ts, as the street town's WebGL starts) The town's pictures are made in memory from now on (`art2d`). */
export function artInMemory(): void {
  ART.willReadFrequently = true;
}

export interface Painter {
  readonly kind: Backend;
  readonly ctx: Ctx;
  /** A frame starts (before anything is drawn) and ends (after the last draw: the WebGL backend draws what it holds). */
  frame(): void;
  done(): void;
  /** A new light layer (one canvas's size, sized by the caller). */
  layer(): PaintLayer;
  /**
   * `src` handed over to be uploaded and kept (WebGL; the street town's loading screen since Nov 11, and since Nov 28, phase 2, the only
   * way a picture reaches the GPU: the picture service's, picture-service.ts). It waits for `kept`, which uploads it onto the atlas
   * pages of its `group` (`PIC_GROUP`: 0, the town's own; the others have pages of their own, their room set by `reserve`). Never
   * uploaded as it's drawn: a picture not handed over is not drawn at all. Canvas 2D has nothing to upload: none.
   */
  keep?(src: CanvasImageSource, group?: number): void;
  /**
   * (With `keep`) Uploads what it was handed, a slice of up to `budgetMs` at a time, between frames only (inside one it does nothing);
   * says how much is done (0 to 1). Its first call (and the first after a lost context) makes the atlas, once, as deep as every
   * group needs.
   */
  kept?(budgetMs: number): number;
  /**
   * (With `keep`, before the first `kept`) Group `group`'s pages: room for what it's handed on the loading screen and `px` texels more.
   * The town's own (group 0, the baked files: `adopt`): room for `px` texels in all, or what the loading screen hands it if that's more.
   */
  reserve?(group: number, px: number): void;
  /** (With `keep`) Whether `src` is on the GPU now: uploaded, and its place not lost with the context. */
  holds?(src: CanvasImageSource): boolean;
  /** (With `keep`) Lets `src` go: its place on its page is free for another picture (a big one's own texture is deleted). */
  free?(src: CanvasImageSource): void;
  /** (With `keep`) Whether letting `held` go could make room for `src`: its place is on a shelf that takes `src`'s height. */
  fits?(src: CanvasImageSource, held: CanvasImageSource): boolean;
  /** (WebGL, tests) Pictures placed where another had been, and the texels of the clear pixels round them that aren't clear (none). */
  padding?(): { reused: number; dirty: number };
  /**
   * (With `keep`) Whole pages (the build's baked files) placed on the town's own layers of the atlas, each picture on them kept where
   * its page put it, never uploaded alone. Handed over before the first `kept` (the loading screen; again after a lost context), `kept`
   * uploads each whole; handed over later, a strip of rows a slice, between frames, and its pictures are drawn from it only once all of
   * it is up. A picture is drawn from its full page where that's on the GPU, else from its far copy, stretched (phase 4: a district in
   * from afar). False: no room for them all (`reserve` sets the town's room), and none is placed. A page handed over again: nothing.
   * `now` (between frames, for a far copy taking the place its district's full page just left: up to 2048 x 221 today, about 3.5
   * strips): uploaded at once, in one go outside the slice's budget, so its pictures are never without a copy for a frame.
   */
  adopt?(pages: readonly AtlasPage[], now?: boolean): boolean;
  /** (With `adopt`) Whether every one of these pages (their ids) is on the GPU now: placed, and all of it uploaded. */
  placed?(ids: readonly number[]): boolean;
  /** (With `adopt`) Lets these pages go: their room is the next page's, and their pictures are drawn from their other copy, if it's there. */
  drop?(ids: readonly number[]): void;
  /**
   * (WebGL) What the GPU holds for `src` now, as a canvas would give its pixels: a baked picture's, its decoded page let go, for a 2D
   * context that asks (a tap's hit test, a chip's face); from its far copy, each pixel four, where only that is there. Null: nothing of
   * it is there just now (a lost context).
   */
  read?(src: object): ImageData | null;
  /**
   * (WebGL, the loading screen's warm-up, Nov 28) Waits until the GPU has done everything sent so far (one pixel read back): a frame drawn
   * under the loading card pays its textures' and shaders' first use there, not in the first frames you see.
   */
  settle?(): void;
  /**
   * The far softening (render.ts's `blitSoft`) in one draw, or undefined where render.ts does it its own way (Canvas 2D:
   * a scratch canvas). `k`: the shrunk copy's pixels a CSS pixel; `haze`: how far toward `horizon` (a CSS color).
   */
  readonly soft?: (img: CanvasImageSource, x: number, y: number, w: number, h: number, f: number, haze: number, horizon: string) => void;
  /**
   * (Nov 27) Quads filled in the fill style, as one path of them filled: quad `order[i]` (8 floats from `pts[order[i] * 8]`) for i from
   * `from` to `to - 1`, those with `only[order[i]]` set (null: all). WebGL writes them straight in (the ground's squares); undefined:
   * render.ts builds the path.
   */
  readonly quads?: (pts: Float64Array, order: Int32Array, from: number, to: number, only: Uint8Array | null) => void;
  /**
   * (WebGL; Dec 6, the town's stutter) The ground's squares drawn on the GPU (ground-gl.ts): one mesh made once, the camera's numbers
   * a frame; inside the canvas's clip, after what's drawn before it. False (or undefined): render.ts works the squares out itself.
   */
  readonly ground?: (f: GroundFrame) => boolean;
  /**
   * (WebGL; Nov 30) The color the shader takes the pictures drawn with `Ctx.snow` toward (0 to 255 each), or null: no snow (those
   * draws as painted). `snowColor`: what it holds now (the tests' hook).
   */
  snow?(rgb: readonly number[] | null): void;
  readonly snowColor?: readonly number[] | null;
  /** Draw calls in the last frame (WebGL: the GPU's; Canvas 2D: not counted, 0). */
  readonly drawCalls: number;
  /** Lost (WebGL's context): nothing is drawn until it's back. */
  readonly lost: boolean;
  /** (Tests) The pixels of `x, y, w, h` (device pixels, from the top left) as the last frame drew them; call right after a draw. */
  pixels(x: number, y: number, w: number, h: number): ImageData;
  /** (Tests, WebGL) A hash of what the textures hold for each of `list` (keep-pictures' pictures): its size and texels; 0 for none. */
  texels?(list: readonly object[]): Uint32Array;
  /** Lets go of what it holds (a backend swapped out). */
  dispose(): void;
}

/** The Canvas 2D backend: the canvas's own context, unchanged. */
export function painter2d(cv: HTMLCanvasElement): Painter {
  const ctx = cv.getContext("2d")!;
  return {
    kind: "2d",
    ctx,
    frame() {},
    done() {},
    layer() {
      const c = document.createElement("canvas");
      const g = c.getContext("2d")!;
      return {
        g,
        src: c,
        get width() {
          return c.width;
        },
        get height() {
          return c.height;
        },
        size(w: number, h: number) {
          c.width = w;
          c.height = h;
        },
      };
    },
    drawCalls: 0,
    lost: false,
    pixels: (x, y, w, h) => ctx.getImageData(x, y, w, h),
    dispose() {},
  };
}
