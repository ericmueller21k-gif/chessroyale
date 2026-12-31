/**
 * The engine's ordered layer (Dec 9; Eric: "Every single thing should be built on the new engine in the entire open world."): a world
 * seen from inside (a room) is drawn far to near, in the order its pieces are handed over, by the GPU. Each picture is a textured
 * rectangle or triangle on WebGL 2, its pixels on shared pages (2048 a side; a big picture on a page of its own), so a frame of some
 * hundreds of pictures is a handful of draw calls and nothing is rasterized on the CPU (Safari's 2D canvas rasterizes there: a room's
 * 2D frame cost Eric's iPhone 20 ms outside our code, docs/decisions/2026-12-09-rooms-on-engine.md).
 *
 * It takes the calls a 2D canvas takes (`Pen`: the part of `CanvasRenderingContext2D` a room's frame uses), so every room, scene and
 * intro draws through it as it drew on the 2D canvas, in the same order, with the same numbers; a room opened with no engine (the
 * Battle Tower tutorial's lobby, the hidden-room preview) hands the same code a 2D canvas. Beyond those calls: `tri` (a picture's triangle onto a screen triangle: the floor), `touch` (a canvas drawn on again after
 * it was first shown), `begin` / `end` (a frame) and `pixels` (tests).
 *
 * What it draws: pictures (nearest or smooth, each kept inside its own source rectangle), flat fills, paths (filled: any simple
 * outline; stroked: butt or round ends, dashes), radial and linear gradients (a row of a small page each), text (each line made once
 * as a picture). Blends: source-over, lighter, multiply. A clip is a rectangle square to the screen. Not here (a room's frame uses
 * none): shadows, patterns, filters, a clip of another shape, a path with holes.
 *
 * Edges: the engine's context has no smoothing of its own (MSAA: a third of a frame on a software GPU, measured Dec 9); a shape's
 * edge is feathered over one screen pixel in its own triangles, and a picture's edge is its own pixels'.
 *
 * No Three.js, and no canvas or context of its own: it draws on the world engine's (`Engine.pen()`), one program and one vertex
 * buffer written a frame, and tells the engine's renderer after each frame that the context's state is no longer what it left.
 */

import { AVERAGED } from "./averaged.ts";

/** The calls a room's frame makes: the same on a 2D canvas (a room with no engine) and on the pen. */
export type Pen = Pick<
  CanvasRenderingContext2D,
  | "drawImage"
  | "save"
  | "restore"
  | "translate"
  | "scale"
  | "rotate"
  | "transform"
  | "setTransform"
  | "globalAlpha"
  | "globalCompositeOperation"
  | "imageSmoothingEnabled"
  | "imageSmoothingQuality"
  | "fillStyle"
  | "strokeStyle"
  | "lineWidth"
  | "lineCap"
  | "lineJoin"
  | "setLineDash"
  | "fillRect"
  | "beginPath"
  | "closePath"
  | "moveTo"
  | "lineTo"
  | "rect"
  | "roundRect"
  | "arc"
  | "ellipse"
  | "quadraticCurveTo"
  | "bezierCurveTo"
  | "fill"
  | "stroke"
  | "clip"
  | "font"
  | "textAlign"
  | "textBaseline"
  | "fillText"
  | "measureText"
  | "createRadialGradient"
  | "createLinearGradient"
>;

const VS = `#version 300 es
in vec2 aPos;
in vec2 aUV;
in vec4 aRect;
in vec4 aColor;
in float aMode;
uniform vec2 uView;
out vec2 vUV;
out vec4 vRect;
out vec4 vColor;
out float vMode;
void main() {
  gl_Position = vec4(aPos.x / uView.x * 2.0 - 1.0, 1.0 - aPos.y / uView.y * 2.0, 0.0, 1.0);
  vUV = aUV;
  vRect = aRect;
  vColor = aColor;
  vMode = aMode;
}`;
// (Modes: -1 a picture averaged (smoothing's quality "high": yours, town/you-figure.ts `yourPx`), 0 a picture smoothed, 1 a picture's nearest pixel, 2 a flat color, 3 a radial gradient (its row in vRect.x, vUV its place
// in the gradient's own space, 1 at its edge), 4 a linear one (vUV.x along it).)
const FS = `#version 300 es
precision highp float;
uniform sampler2D uTex;
uniform vec2 uSize;
in vec2 vUV;
in vec4 vRect;
in vec4 vColor;
in float vMode;
out vec4 o;
${AVERAGED}
void main() {
  if (vMode > 1.5 && vMode < 2.5) { o = vColor; return; }
  vec2 uv;
  if (vMode > 2.5) {
    float t = clamp(vMode > 3.5 ? vUV.x : length(vUV), 0.0, 1.0);
    uv = vec2(0.5 + t * 255.0, vRect.x + 0.5);
  } else {
    if (vMode < -0.5) {
      // (fwidth: a turned picture's reach too.)
      o = averaged(uTex, vUV, fwidth(vUV) * 0.5, vec4(floor(vRect.xy), ceil(vRect.zw))) * vColor;
      return;
    }
    uv = clamp(vUV, vRect.xy, vRect.zw);
    if (vMode > 0.5) uv = floor(uv) + 0.5;
  }
  o = texture(uTex, uv / uSize) * vColor;
}`;

const PAGE = 2048;
/** A picture wider or taller than this gets a page of its own. */
const SHARED_MOST = 1024;
const GAP = 2;
/** Past this many shared pages, every picture is placed again from the first (a long stay's bubbles and tags used up and let go). */
const PAGES_MOST = 8;
/** Past this many big pictures on pages of their own (some let go since, their pages still held), likewise. */
const OWN_MOST = 48;
const GRAD_ROWS = 256;
/** Floats a vertex: x, y, u, v, the source rectangle (4), the color (4 bytes as one float's bits), the mode. */
const STRIDE = 10;
const VERTS_MOST = 65535;
/**
 * EDGES. A picture square to the screen has its edges put on whole pixels before the GPU sees them, as a 2D canvas rounds them: a
 * pixel is the picture's when its middle is inside, and an edge exactly on a middle goes on to the next pixel (measured: a picture
 * drawn at x = 10.5 starts at pixel 11). Left to the GPU, an edge is first rounded to a sixteenth of a pixel or so (a software GPU's;
 * others keep more), so one just past a pixel's middle (10.53) became exactly the middle and the GPU, which keeps that pixel, drew the
 * picture a pixel early: a keeper's name tag at a part-square sat a pixel left or up of the old room's (measured Dec 9: Ginger's at
 * 262.53, Birdie's at 109.53). With whole-pixel corners no pixel's middle is near an edge, so every GPU fills the same pixels; what
 * each pixel shows is unchanged (the picture's place at each corner is moved by as much as the corner was).
 * `TIE`: where the edge is exactly on a middle, the picture is read this far on (pixels), so its first pixel lands on the next one too.
 */
const TIE = 1 / 8;

type Blend = 0 | 1 | 2;
const BLENDS: Record<string, Blend> = { "source-over": 0, lighter: 1, multiply: 2 };

interface PageTex {
  tex: WebGLTexture;
  w: number;
  h: number;
  /** A shared page's shelves: each `[y, height, x used]`. */
  shelves: number[][] | null;
  low: number;
}
interface Spot {
  page: PageTex;
  x: number;
  y: number;
  w: number;
  h: number;
  /** Its pixels are to go up (again) before it's next drawn. */
  dirty: boolean;
  gen: number;
}
interface Run {
  tex: WebGLTexture | null;
  tw: number;
  th: number;
  blend: Blend;
  /** The clip: x, y, w, h in device pixels from the top-left, or -1: none. */
  cx: number;
  cy: number;
  cw: number;
  ch: number;
  first: number;
  count: number;
}

/** A gradient as the pen keeps it: its stops, its shape in the space it was made in, its row on the gradients' page this frame. */
class PenGradient implements CanvasGradient {
  readonly stops: [number, string][] = [];
  row = -1;
  frame = -1;
  constructor(
    readonly radial: boolean,
    readonly x0: number,
    readonly y0: number,
    readonly x1: number,
    readonly y1: number,
    readonly r1: number,
    /** The transform it was made under isn't kept: a canvas gradient lies in the space of whatever is filled with it. */
  ) {}
  addColorStop(offset: number, color: string): void {
    this.stops.push([offset, color]);
  }
}

interface State {
  a: number;
  b: number;
  c: number;
  d: number;
  e: number;
  f: number;
  alpha: number;
  blend: Blend;
  comp: GlobalCompositeOperation;
  smooth: boolean;
  quality: ImageSmoothingQuality;
  fill: string | CanvasGradient | CanvasPattern;
  stroke: string | CanvasGradient | CanvasPattern;
  lineWidth: number;
  lineCap: CanvasLineCap;
  lineJoin: CanvasLineJoin;
  dash: number[];
  font: string;
  align: CanvasTextAlign;
  baseline: CanvasTextBaseline;
  cx: number;
  cy: number;
  cw: number;
  ch: number;
}
const newState = (): State => ({ a: 1, b: 0, c: 0, d: 1, e: 0, f: 0, alpha: 1, blend: 0, comp: "source-over", smooth: true, quality: "low", fill: "#000", stroke: "#000", lineWidth: 1, lineCap: "butt", lineJoin: "miter", dash: [], font: "10px sans-serif", align: "start", baseline: "alphabetic", cx: -1, cy: 0, cw: 0, ch: 0 });

/** A CSS color as premultiplied bytes packed little-endian (r, g, b, a), and its alpha; made once a color. */
const colors = new Map<string, readonly [number, number, number, number]>();
let colorCtx: CanvasRenderingContext2D | null = null;
export function rgbaOf(css: string): readonly [number, number, number, number] {
  let c = colors.get(css);
  if (c) return c;
  let r = 0;
  let g = 0;
  let b = 0;
  let a = 1;
  const hex = /^#([0-9a-f]{3,8})$/i.exec(css);
  const fn = /^rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)\s*(?:,\s*([\d.]+)\s*)?\)$/i.exec(css);
  if (hex && (hex[1]!.length === 6 || hex[1]!.length === 8)) {
    const h = hex[1]!;
    r = parseInt(h.slice(0, 2), 16);
    g = parseInt(h.slice(2, 4), 16);
    b = parseInt(h.slice(4, 6), 16);
    if (h.length === 8) a = parseInt(h.slice(6, 8), 16) / 255;
  } else if (hex && (hex[1]!.length === 3 || hex[1]!.length === 4)) {
    const h = hex[1]!;
    r = parseInt(h[0]! + h[0]!, 16);
    g = parseInt(h[1]! + h[1]!, 16);
    b = parseInt(h[2]! + h[2]!, 16);
    if (h.length === 4) a = parseInt(h[3]! + h[3]!, 16) / 255;
  } else if (fn) {
    r = +fn[1]!;
    g = +fn[2]!;
    b = +fn[3]!;
    a = fn[4] === undefined ? 1 : +fn[4];
  } else {
    // (Any other CSS color: as a 2D canvas reads it.)
    colorCtx ??= document.createElement("canvas").getContext("2d")!;
    colorCtx.fillStyle = "#000";
    colorCtx.fillStyle = css;
    const read = colorCtx.fillStyle as string;
    if (read !== css) return rgbaOf(read);
  }
  c = [r, g, b, Math.max(0, Math.min(1, a))];
  if (colors.size > 4000) colors.clear();
  colors.set(css, c);
  return c;
}

const sizeOf = (img: CanvasImageSource): [number, number] => {
  const i = img as { naturalWidth?: number; naturalHeight?: number; videoWidth?: number; videoHeight?: number; width: number | SVGAnimatedLength; height: number | SVGAnimatedLength };
  if (i.naturalWidth) return [i.naturalWidth, i.naturalHeight!];
  if (i.videoWidth) return [i.videoWidth, i.videoHeight!];
  return [i.width as number, i.height as number];
};

/** An outline in its own space: its points (x, y each), whether it's closed, and its triangles once they've been worked out. */
interface Outline {
  pts: number[];
  closed: boolean;
  tris?: number[];
}
/**
 * A path from an SVG path's words (`M L C Q A Z`, absolute) that both a 2D canvas and the pen fill and stroke: a `Path2D` that keeps its
 * words, since a `Path2D` can't be read back.
 */
export function pathOf(d: string): Path2D {
  return Object.assign(new Path2D(d), { d });
}
const outlines = new Map<string, Outline[]>();
/** The outlines of an SVG path's words, each curve in straight pieces, worked out once. */
function outlinesOf(d: string): Outline[] {
  const have = outlines.get(d);
  if (have) return have;
  const out: Outline[] = [];
  let cur: Outline | null = null;
  let x = 0;
  let y = 0;
  const to = (nx: number, ny: number) => {
    cur!.pts.push(nx, ny);
    x = nx;
    y = ny;
  };
  const tok = d.match(/[a-zA-Z]|-?(?:\d+\.?\d*|\.\d+)(?:e-?\d+)?/g) ?? [];
  let i = 0;
  const num = () => Number(tok[i++]);
  let cmd = "";
  while (i < tok.length) {
    if (/[a-zA-Z]/.test(tok[i]!)) cmd = tok[i++]!;
    if (cmd === "M") {
      cur = { pts: [], closed: false };
      out.push(cur);
      to(num(), num());
      cmd = "L";
    } else if (cmd === "L" && cur) to(num(), num());
    else if (cmd === "C" && cur) {
      const [x0, y0, x1, y1, x2, y2, x3, y3] = [x, y, num(), num(), num(), num(), num(), num()];
      for (let k = 1; k <= 12; k++) {
        const t = k / 12;
        const m = 1 - t;
        to(m * m * m * x0 + 3 * m * m * t * x1 + 3 * m * t * t * x2 + t * t * t * x3, m * m * m * y0 + 3 * m * m * t * y1 + 3 * m * t * t * y2 + t * t * t * y3);
      }
    } else if (cmd === "Q" && cur) {
      const [x0, y0, x1, y1, x2, y2] = [x, y, num(), num(), num(), num()];
      for (let k = 1; k <= 10; k++) {
        const t = k / 10;
        const m = 1 - t;
        to(m * m * x0 + 2 * m * t * x1 + t * t * x2, m * m * y0 + 2 * m * t * y1 + t * t * y2);
      }
    } else if (cmd === "A" && cur) {
      // (An arc given by its two ends: its middle and angles worked out, the SVG way.)
      let rx = Math.abs(num());
      let ry = Math.abs(num());
      const phi = (num() * Math.PI) / 180;
      const large = num() !== 0;
      const sweep = num() !== 0;
      const [x0, y0, x1, y1] = [x, y, num(), num()];
      const co = Math.cos(phi);
      const si = Math.sin(phi);
      const dx = (x0 - x1) / 2;
      const dy = (y0 - y1) / 2;
      const px = co * dx + si * dy;
      const py = -si * dx + co * dy;
      const lam = (px * px) / (rx * rx) + (py * py) / (ry * ry);
      if (lam > 1) ((rx *= Math.sqrt(lam)), (ry *= Math.sqrt(lam)));
      const den = rx * rx * py * py + ry * ry * px * px;
      const f = (large === sweep ? -1 : 1) * Math.sqrt(Math.max(0, (rx * rx * ry * ry - den) / (den || 1)));
      const cxp = (f * rx * py) / ry;
      const cyp = (-f * ry * px) / rx;
      const cx = co * cxp - si * cyp + (x0 + x1) / 2;
      const cy = si * cxp + co * cyp + (y0 + y1) / 2;
      const a0 = Math.atan2((py - cyp) / ry, (px - cxp) / rx);
      let da = Math.atan2((-py - cyp) / ry, (-px - cxp) / rx) - a0;
      if (sweep && da < 0) da += Math.PI * 2;
      if (!sweep && da > 0) da -= Math.PI * 2;
      const n = Math.max(4, Math.ceil(Math.abs(da) / (Math.PI / 12)));
      for (let k = 1; k <= n; k++) {
        const t = a0 + (da * k) / n;
        to(cx + rx * Math.cos(t) * co - ry * Math.sin(t) * si, cy + rx * Math.cos(t) * si + ry * Math.sin(t) * co);
      }
    } else if ((cmd === "Z" || cmd === "z") && cur) {
      cur.closed = true;
      cur = null;
    } else {
      console.warn(`pen: a path's "${cmd}" isn't drawn`);
      break;
    }
  }
  outlines.set(d, out);
  return out;
}

/** The text's lines made once as pictures: by font, color, alignment, size on the screen and the words. */
interface TextPic {
  cv: HTMLCanvasElement;
  /** Where the text's own anchor lies in the picture (its pixels), and the picture's pixels a unit of the text's space. */
  ax: number;
  ay: number;
  k: number;
}

const pens = new WeakMap<HTMLCanvasElement, GlPen>();
/**
 * `canvas`'s frame drawn again now, if the pen draws it: a WebGL canvas keeps its pixels only until the browser has shown them, so
 * whoever copies the canvas (a picture of the screen: shops/snap.ts) asks for them first, and copies before yielding.
 */
export function freshen(canvas: HTMLCanvasElement): void {
  const p = pens.get(canvas);
  if (p && !p.lost) p.redraw?.();
}

export class GlPen implements Pen {
  readonly gl: WebGL2RenderingContext;
  /** The owner's way to draw its frame again now (`freshen`), or none. */
  redraw: (() => void) | null = null;
  /** The biggest picture this GPU takes (a side, pixels). */
  private most = 4096;
  /** The context is lost (until it's back): nothing is drawn. */
  lost = false;
  /** The last frame: rectangles and triangles drawn, draw calls, pictures sent to the GPU; the pages held. */
  readonly stats = { quads: 0, tris: 0, calls: 0, uploads: 0, pages: 0, own: 0, resets: 0 };
  /** Calls the pen can't draw, each named once (a room's frame is meant to make none). */
  readonly missed = new Set<string>();

  private prog: WebGLProgram | null = null;
  private vao: WebGLVertexArrayObject | null = null;
  private vbo: WebGLBuffer | null = null;
  private ibo: WebGLBuffer | null = null;
  private uView: WebGLUniformLocation | null = null;
  private uSize: WebGLUniformLocation | null = null;
  private vcap = 4096;
  private f32 = new Float32Array(this.vcap * STRIDE);
  private u32 = new Uint32Array(this.f32.buffer);
  private idx = new Uint16Array(this.vcap * 2);
  private vn = 0;
  private in_ = 0;
  private bufCap = 0;
  private idxCap = 0;
  private runs: Run[] = [];
  private runN = 0;
  private run: Run | null = null;

  private spots = new WeakMap<object, Spot>();
  private gen = 1;
  private pages: PageTex[] = [];
  private owns = new Set<PageTex>();
  private grad: PageTex | null = null;
  private gradRow = 0;
  private gradPx = new Uint8Array(256 * 4);
  private frame = 0;

  private W = 1;
  private H = 1;
  private s: State = newState();
  private stack: State[] = [];
  private depth = 0;
  /** The path: each outline's points on the screen (x, y each), and whether it's closed. */
  private subs: { pts: number[]; closed: boolean }[] = [];
  private sub: { pts: number[]; closed: boolean } | null = null;
  private texts = new Map<string, TextPic>();
  private measure: CanvasRenderingContext2D | null = null;
  private readonly onLost: (e: Event) => void;
  private readonly onBack: () => void;

  /**
   * On the world engine's own canvas and context (`Engine.pen()`: the pen makes none of its own). `after`: called once the pen has
   * touched the context outside the engine's renderer (each frame's end, its set-up), so the renderer takes its own state as unknown.
   */
  constructor(
    readonly canvas: HTMLCanvasElement,
    gl: WebGL2RenderingContext,
    private readonly after: () => void = () => {},
  ) {
    this.gl = gl;
    this.onLost = (e) => {
      e.preventDefault();
      this.lost = true;
    };
    this.onBack = () => {
      this.lost = false;
      this.setUp();
    };
    pens.set(canvas, this);
    canvas.addEventListener("webglcontextlost", this.onLost);
    canvas.addEventListener("webglcontextrestored", this.onBack);
    this.setUp();
  }

  /** Everything of the GPU's made (again, once a lost context is back): the pictures go up again as they're next drawn. */
  private setUp(): void {
    const gl = this.gl;
    const sh = (type: number, src: string) => {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      return s;
    };
    const p = gl.createProgram()!;
    const vs = sh(gl.VERTEX_SHADER, VS);
    const fs = sh(gl.FRAGMENT_SHADER, FS);
    gl.attachShader(p, vs);
    gl.attachShader(p, fs);
    ["aPos", "aUV", "aRect", "aColor", "aMode"].forEach((n, i) => gl.bindAttribLocation(p, i, n));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(`pen: ${gl.getProgramInfoLog(p) ?? ""} ${gl.getShaderInfoLog(vs) ?? ""} ${gl.getShaderInfoLog(fs) ?? ""}`);
    this.prog = p;
    this.uView = gl.getUniformLocation(p, "uView");
    this.uSize = gl.getUniformLocation(p, "uSize");
    this.vao = gl.createVertexArray();
    this.vbo = gl.createBuffer();
    this.ibo = gl.createBuffer();
    gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.ibo);
    const B = STRIDE * 4;
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, B, 0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 2, gl.FLOAT, false, B, 8);
    gl.enableVertexAttribArray(2);
    gl.vertexAttribPointer(2, 4, gl.FLOAT, false, B, 16);
    gl.enableVertexAttribArray(3);
    gl.vertexAttribPointer(3, 4, gl.UNSIGNED_BYTE, true, B, 32);
    gl.enableVertexAttribArray(4);
    gl.vertexAttribPointer(4, 1, gl.FLOAT, false, B, 36);
    gl.bindVertexArray(null);
    this.most = (gl.getParameter(gl.MAX_TEXTURE_SIZE) as number) || 4096;
    this.bufCap = this.idxCap = 0;
    this.pages = [];
    this.owns.clear();
    this.grad = null;
    this.gen++;
    gl.bindBuffer(gl.ARRAY_BUFFER, null);
    this.after();
  }

  private newTex(w: number, h: number): WebGLTexture {
    const gl = this.gl;
    const t = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, w, h);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  }

  /** Where `img`'s pixels lie on the GPU, sent there if they aren't (or were drawn on again: `touch`); null: a picture with no size. */
  private spotOf(img: CanvasImageSource): Spot | null {
    const [w, h] = sizeOf(img);
    if (!(w > 0 && h > 0)) return null;
    if (w > this.most || h > this.most) {
      this.miss("a picture bigger than this GPU's textures");
      return null;
    }
    let s = this.spots.get(img as object);
    if (s && (s.gen !== this.gen || s.w !== w || s.h !== h)) {
      // (Another size now: a page of its own is let go; a place on a shared page is left, as nothing on it moves.)
      if (s.gen === this.gen && this.owns.delete(s.page)) this.gl.deleteTexture(s.page.tex);
      s = undefined;
    }
    if (!s) {
      s = this.place(w, h);
      this.spots.set(img as object, s);
    }
    if (s.dirty) {
      const gl = this.gl;
      gl.bindTexture(gl.TEXTURE_2D, s.page.tex);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, s.x, s.y, gl.RGBA, gl.UNSIGNED_BYTE, img as TexImageSource);
      s.dirty = false;
      this.stats.uploads++;
    }
    return s;
  }
  private place(w: number, h: number): Spot {
    if (w > SHARED_MOST || h > SHARED_MOST) {
      const page: PageTex = { tex: this.newTex(w, h), w, h, shelves: null, low: 0 };
      this.owns.add(page);
      return { page, x: 0, y: 0, w, h, dirty: true, gen: this.gen };
    }
    for (let i = this.pages.length - 1; i >= 0; i--) {
      const at = this.fit(this.pages[i]!, w, h);
      if (at) return { page: this.pages[i]!, x: at[0], y: at[1], w, h, dirty: true, gen: this.gen };
    }
    const page: PageTex = { tex: this.newTex(PAGE, PAGE), w: PAGE, h: PAGE, shelves: [], low: 0 };
    this.pages.push(page);
    const at = this.fit(page, w, h)!;
    return { page, x: at[0], y: at[1], w, h, dirty: true, gen: this.gen };
  }
  /** A place for `w` x `h` on a shared page's shelves (the lowest shelf tall enough and not too tall, else a new one), or null: full. */
  private fit(p: PageTex, w: number, h: number): [number, number] | null {
    const need = h + GAP;
    let best: number[] | null = null;
    for (const sh of p.shelves!) if (sh[1]! >= need && sh[1]! <= need * 1.5 + 4 && sh[2]! + w + GAP <= p.w && (!best || sh[1]! < best[1]!)) best = sh;
    if (!best) {
      if (p.low + need > p.h) return null;
      best = [p.low, need, 0];
      p.shelves!.push(best);
      p.low += need;
    }
    const x = best[2]!;
    best[2] = x + w + GAP;
    return [x, best[0]!];
  }

  /** `img` (a canvas) was drawn on again: its pixels go up again before it's next drawn. */
  touch(img: CanvasImageSource): void {
    const s = this.spots.get(img as object);
    if (s) s.dirty = true;
  }

  // ---- A frame.
  /** A frame of `w` x `h` device pixels begins: cleared, every setting as a new 2D canvas has it. */
  begin(w: number, h: number): void {
    this.W = w;
    this.H = h;
    this.frame++;
    this.vn = this.in_ = this.runN = 0;
    this.run = null;
    this.depth = 0;
    Object.assign(this.s, newState());
    this.subs.length = 0;
    this.sub = null;
    this.gradRow = 0;
    const st = this.stats;
    st.quads = st.tris = st.calls = st.uploads = 0;
    if (this.lost) return;
    if (this.pages.length > PAGES_MOST || this.owns.size > OWN_MOST) {
      // (Used up by pictures long let go: every picture is placed again as it's next drawn.)
      for (const p of this.pages) this.gl.deleteTexture(p.tex);
      for (const p of this.owns) this.gl.deleteTexture(p.tex);
      this.pages = [];
      this.owns.clear();
      this.gen++;
      st.resets++;
    }
    // (The context is the engine's: whatever its renderer left set, everything the pen's drawing reads is set here.)
    const gl = this.gl;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, w, h);
    gl.disable(gl.SCISSOR_TEST);
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.STENCIL_TEST);
    gl.disable(gl.CULL_FACE);
    gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE);
    gl.colorMask(true, true, true, true);
    gl.enable(gl.BLEND);
    gl.blendEquation(gl.FUNC_ADD);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindBuffer(gl.PIXEL_UNPACK_BUFFER, null);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
    gl.clearColor(0, 0, 0, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
  }
  /** The frame ends: everything handed over is drawn. */
  end(): void {
    this.flush();
    this.stats.pages = this.pages.length;
    this.stats.own = this.owns.size;
    if (this.lost) return;
    // (The engine's renderer draws on this context next: the upload settings as a new context has them, nothing of the pen's bound.)
    const gl = this.gl;
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.BROWSER_DEFAULT_WEBGL);
    gl.bindTexture(gl.TEXTURE_2D, null);
    gl.bindBuffer(gl.ARRAY_BUFFER, null);
    gl.useProgram(null);
    this.after();
  }
  private flush(): void {
    const gl = this.gl;
    if (this.lost || !this.runN || gl.isContextLost()) {
      this.vn = this.in_ = this.runN = 0;
      this.run = null;
      return;
    }
    gl.useProgram(this.prog);
    gl.uniform2f(this.uView, this.W, this.H);
    gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo);
    if (this.bufCap < this.vcap) {
      gl.bufferData(gl.ARRAY_BUFFER, this.f32.byteLength, gl.DYNAMIC_DRAW);
      this.bufCap = this.vcap;
    }
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.f32, 0, this.vn * STRIDE);
    if (this.idxCap < this.idx.length) {
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, this.idx.byteLength, gl.DYNAMIC_DRAW);
      this.idxCap = this.idx.length;
    }
    gl.bufferSubData(gl.ELEMENT_ARRAY_BUFFER, 0, this.idx, 0, this.in_);
    gl.activeTexture(gl.TEXTURE0);
    let blend = -1;
    let clip = false;
    for (let i = 0; i < this.runN; i++) {
      const r = this.runs[i]!;
      if (!r.count) continue;
      if (r.blend !== blend) {
        blend = r.blend;
        if (blend === 0) gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        else if (blend === 1) gl.blendFunc(gl.ONE, gl.ONE);
        else gl.blendFunc(gl.DST_COLOR, gl.ONE_MINUS_SRC_ALPHA);
      }
      if (r.cx >= 0) {
        if (!clip) gl.enable(gl.SCISSOR_TEST);
        clip = true;
        gl.scissor(r.cx, this.H - r.cy - r.ch, r.cw, r.ch);
      } else if (clip) {
        gl.disable(gl.SCISSOR_TEST);
        clip = false;
      }
      gl.bindTexture(gl.TEXTURE_2D, r.tex);
      gl.uniform2f(this.uSize, r.tw, r.th);
      gl.drawElements(gl.TRIANGLES, r.count, gl.UNSIGNED_SHORT, r.first * 2);
      this.stats.calls++;
    }
    if (clip) gl.disable(gl.SCISSOR_TEST);
    gl.bindVertexArray(null);
    this.vn = this.in_ = this.runN = 0;
    this.run = null;
  }
  /** The canvas's pixels as drawn (rows from the top), right after `end` (tests). */
  pixels(): Uint8ClampedArray<ArrayBuffer> {
    const gl = this.gl;
    const w = this.W;
    const h = this.H;
    const raw = new Uint8Array(w * h * 4);
    gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, raw);
    const out = new Uint8ClampedArray(w * h * 4);
    for (let y = 0; y < h; y++) out.set(raw.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), y * w * 4);
    return out;
  }
  /** A room is done: its pictures leave the GPU (the next room's go up as it's first drawn, under its black). */
  release(): void {
    this.redraw = null;
    this.texts.clear();
    if (this.lost) return;
    const gl = this.gl;
    for (const p of this.pages) gl.deleteTexture(p.tex);
    for (const p of this.owns) gl.deleteTexture(p.tex);
    if (this.grad) gl.deleteTexture(this.grad.tex);
    this.pages = [];
    this.owns.clear();
    this.grad = null;
    this.gen++;
  }
  /** Let go with its engine: everything of the GPU's the pen made, its listeners off. The context is the engine's to give back. */
  dispose(): void {
    this.release();
    this.canvas.removeEventListener("webglcontextlost", this.onLost);
    this.canvas.removeEventListener("webglcontextrestored", this.onBack);
    pens.delete(this.canvas);
    if (!this.lost) {
      const gl = this.gl;
      gl.deleteProgram(this.prog);
      gl.deleteVertexArray(this.vao);
      gl.deleteBuffer(this.vbo);
      gl.deleteBuffer(this.ibo);
    }
    this.lost = true;
  }

  // ---- Vertices.
  /** Room for `v` vertices and `i` indices in a run on `tex` with the blend and clip now; the first vertex's number. */
  private need(page: PageTex | null, v: number, i: number): number {
    if (this.vn + v > VERTS_MOST) this.flush();
    if (this.vn + v > this.vcap) {
      while (this.vn + v > this.vcap) this.vcap *= 2;
      const f = new Float32Array(this.vcap * STRIDE);
      f.set(this.f32.subarray(0, this.vn * STRIDE));
      this.f32 = f;
      this.u32 = new Uint32Array(f.buffer);
    }
    if (this.in_ + i > this.idx.length) {
      const n = new Uint16Array(Math.max(this.idx.length * 2, this.in_ + i));
      n.set(this.idx.subarray(0, this.in_));
      this.idx = n;
    }
    const s = this.s;
    let r = this.run;
    // (A flat fill goes in whatever run is open: it reads no picture.)
    const tex = page ? page.tex : (r?.tex ?? null);
    if (!r || r.tex !== tex || r.blend !== s.blend || r.cx !== s.cx || r.cy !== s.cy || r.cw !== s.cw || r.ch !== s.ch) {
      r = this.runs[this.runN] ??= { tex: null, tw: 1, th: 1, blend: 0, cx: -1, cy: 0, cw: 0, ch: 0, first: 0, count: 0 };
      this.runN++;
      r.tex = tex;
      r.tw = page ? page.w : (this.run?.tw ?? 1);
      r.th = page ? page.h : (this.run?.th ?? 1);
      r.blend = s.blend;
      r.cx = s.cx;
      r.cy = s.cy;
      r.cw = s.cw;
      r.ch = s.ch;
      r.first = this.in_;
      r.count = 0;
      this.run = r;
    }
    r.count += i;
    return this.vn;
  }
  private vert(x: number, y: number, u: number, v: number, r0: number, r1: number, r2: number, r3: number, color: number, mode: number): void {
    const o = this.vn++ * STRIDE;
    const f = this.f32;
    f[o] = x;
    f[o + 1] = y;
    f[o + 2] = u;
    f[o + 3] = v;
    f[o + 4] = r0;
    f[o + 5] = r1;
    f[o + 6] = r2;
    f[o + 7] = r3;
    this.u32[o + 8] = color;
    f[o + 9] = mode;
  }
  /** A picture's color: white at the alpha now (its pixels are stored times their own alpha). */
  private tint(k = 1): number {
    const a = Math.max(0, Math.min(255, Math.round(this.s.alpha * k * 255)));
    return ((a << 24) | (a << 16) | (a << 8) | a) >>> 0;
  }
  /** A CSS color at the alpha now, times its alpha, as a vertex's bytes. */
  private flatColor(css: string): number {
    const c = rgbaOf(css);
    const a = c[3] * Math.max(0, Math.min(1, this.s.alpha));
    return ((Math.round(a * 255) << 24) | (Math.round(c[2] * a) << 16) | (Math.round(c[1] * a) << 8) | Math.round(c[0] * a)) >>> 0;
  }

  // ---- The transform and the settings, as a 2D canvas's.
  save(): void {
    const t = (this.stack[this.depth] ??= newState());
    Object.assign(t, this.s);
    t.dash = this.s.dash;
    this.depth++;
  }
  restore(): void {
    if (!this.depth) return;
    Object.assign(this.s, this.stack[--this.depth]!);
  }
  translate(x: number, y: number): void {
    const s = this.s;
    s.e += s.a * x + s.c * y;
    s.f += s.b * x + s.d * y;
  }
  scale(x: number, y: number): void {
    const s = this.s;
    s.a *= x;
    s.b *= x;
    s.c *= y;
    s.d *= y;
  }
  rotate(r: number): void {
    const co = Math.cos(r);
    const si = Math.sin(r);
    this.transform(co, si, -si, co, 0, 0);
  }
  transform(a: number, b: number, c: number, d: number, e: number, f: number): void {
    const s = this.s;
    const na = s.a * a + s.c * b;
    const nb = s.b * a + s.d * b;
    const nc = s.a * c + s.c * d;
    const nd = s.b * c + s.d * d;
    s.e += s.a * e + s.c * f;
    s.f += s.b * e + s.d * f;
    s.a = na;
    s.b = nb;
    s.c = nc;
    s.d = nd;
  }
  setTransform(a?: number | DOMMatrix2DInit, b?: number, c?: number, d?: number, e?: number, f?: number): void {
    const s = this.s;
    if (typeof a === "object" || a === undefined) {
      const m = a ?? {};
      [s.a, s.b, s.c, s.d, s.e, s.f] = [m.a ?? m.m11 ?? 1, m.b ?? m.m12 ?? 0, m.c ?? m.m21 ?? 0, m.d ?? m.m22 ?? 1, m.e ?? m.m41 ?? 0, m.f ?? m.m42 ?? 0];
    } else [s.a, s.b, s.c, s.d, s.e, s.f] = [a, b!, c!, d!, e!, f!];
  }
  get globalAlpha(): number {
    return this.s.alpha;
  }
  set globalAlpha(v: number) {
    if (v >= 0 && v <= 1) this.s.alpha = v;
  }
  get globalCompositeOperation(): GlobalCompositeOperation {
    return this.s.comp;
  }
  set globalCompositeOperation(v: GlobalCompositeOperation) {
    const b = BLENDS[v];
    if (b === undefined) {
      this.miss(`blend ${v}`);
      return;
    }
    this.s.comp = v;
    this.s.blend = b;
  }
  get imageSmoothingQuality(): ImageSmoothingQuality {
    return this.s.quality;
  }
  set imageSmoothingQuality(v: ImageSmoothingQuality) {
    this.s.quality = v;
  }
  get imageSmoothingEnabled(): boolean {
    return this.s.smooth;
  }
  set imageSmoothingEnabled(v: boolean) {
    this.s.smooth = v;
  }
  get fillStyle(): string | CanvasGradient | CanvasPattern {
    return this.s.fill;
  }
  set fillStyle(v: string | CanvasGradient | CanvasPattern) {
    this.s.fill = v;
  }
  get strokeStyle(): string | CanvasGradient | CanvasPattern {
    return this.s.stroke;
  }
  set strokeStyle(v: string | CanvasGradient | CanvasPattern) {
    this.s.stroke = v;
  }
  get lineWidth(): number {
    return this.s.lineWidth;
  }
  set lineWidth(v: number) {
    if (v > 0) this.s.lineWidth = v;
  }
  get lineCap(): CanvasLineCap {
    return this.s.lineCap;
  }
  set lineCap(v: CanvasLineCap) {
    this.s.lineCap = v;
  }
  get lineJoin(): CanvasLineJoin {
    return this.s.lineJoin;
  }
  set lineJoin(v: CanvasLineJoin) {
    this.s.lineJoin = v;
  }
  setLineDash(d: Iterable<number>): void {
    this.s.dash = [...d];
  }
  get font(): string {
    return this.s.font;
  }
  set font(v: string) {
    this.s.font = v;
  }
  get textAlign(): CanvasTextAlign {
    return this.s.align;
  }
  set textAlign(v: CanvasTextAlign) {
    this.s.align = v;
  }
  get textBaseline(): CanvasTextBaseline {
    return this.s.baseline;
  }
  set textBaseline(v: CanvasTextBaseline) {
    this.s.baseline = v;
  }
  private miss(what: string): void {
    if (this.missed.has(what)) return;
    this.missed.add(what);
    console.warn(`pen: not drawn: ${what}`);
  }

  // ---- Pictures.
  drawImage(img: CanvasImageSource, a: number, b: number, c?: number, d?: number, e?: number, f?: number, g?: number, h?: number): void {
    const sp = this.spotOf(img);
    if (!sp) return;
    let sx = 0;
    let sy = 0;
    let sw = sp.w;
    let sh = sp.h;
    let dx = a;
    let dy = b;
    let dw = c ?? sp.w;
    let dh = d ?? sp.h;
    if (e !== undefined) {
      sx = a;
      sy = b;
      sw = c!;
      sh = d!;
      dx = e;
      dy = f!;
      dw = g!;
      dh = h!;
      // (A source rectangle past the picture's edge: only the part on it is drawn, where it would have been.)
      if (sx < 0 || sy < 0 || sx + sw > sp.w || sy + sh > sp.h) {
        const x0 = Math.max(0, sx);
        const y0 = Math.max(0, sy);
        const x1 = Math.min(sp.w, sx + sw);
        const y1 = Math.min(sp.h, sy + sh);
        if (x1 <= x0 || y1 <= y0) return;
        const kx = dw / sw;
        const ky = dh / sh;
        dx += (x0 - sx) * kx;
        dy += (y0 - sy) * ky;
        dw = (x1 - x0) * kx;
        dh = (y1 - y0) * ky;
        sx = x0;
        sy = y0;
        sw = x1 - x0;
        sh = y1 - y0;
      }
    }
    if (!sw || !sh || !dw || !dh || this.s.alpha <= 0) return;
    const s = this.s;
    const v0 = this.need(sp.page, 4, 6);
    const u0 = sp.x + sx;
    const t0 = sp.y + sy;
    const u1 = u0 + sw;
    const t1 = t0 + sh;
    const r0 = u0 + 0.5;
    const r1 = t0 + 0.5;
    const r2 = Math.max(r0, u1 - 0.5);
    const r3 = Math.max(r1, t1 - 0.5);
    const m = s.smooth ? (s.quality === "high" ? -1 : 0) : 1;
    const x1 = dx + dw;
    const y1 = dy + dh;
    // Its four corners on the screen.
    let ax = s.a * dx + s.c * dy + s.e;
    let ay = s.b * dx + s.d * dy + s.f;
    let bx = s.a * x1 + s.c * dy + s.e;
    let by = s.b * x1 + s.d * dy + s.f;
    let cx = s.a * x1 + s.c * y1 + s.e;
    let cy = s.b * x1 + s.d * y1 + s.f;
    let ex = s.a * dx + s.c * y1 + s.e;
    let ey = s.b * dx + s.d * y1 + s.f;
    // (Thinner than a pixel one way (a wall seen edge on, a far sliver): the GPU would draw it whole where it crosses a pixel's
    // middle and not at all where it doesn't. Drawn a pixel thick and as much fainter instead, as a 2D canvas's own smoothing shows it.)
    let faint = 1;
    const ux = bx - ax;
    const uy = by - ay;
    const vx = ex - ax;
    const vy = ey - ay;
    const cr = ux * vy - uy * vx;
    const lu = Math.hypot(ux, uy);
    const lv = Math.hypot(vx, vy);
    if (cr !== 0 && lu > 0 && lv > 0) {
      const sg = cr > 0 ? 1 : -1;
      const across = Math.abs(cr) / lv;
      if (across < 1) {
        const k = ((1 - across) / 2) * sg;
        const nx = (vy / lv) * k;
        const ny = (-vx / lv) * k;
        ax -= nx;
        ay -= ny;
        ex -= nx;
        ey -= ny;
        bx += nx;
        by += ny;
        cx += nx;
        cy += ny;
        faint *= across;
      }
      const down = Math.abs(cr) / lu;
      if (down < 1) {
        const k = ((1 - down) / 2) * sg;
        const nx = (-uy / lu) * k;
        const ny = (ux / lu) * k;
        ax -= nx;
        ay -= ny;
        bx -= nx;
        by -= ny;
        ex += nx;
        ey += ny;
        cx += nx;
        cy += ny;
        faint *= down;
      }
    }
    let ua = u0;
    let ub = u1;
    let ta = t0;
    let tb = t1;
    if (s.b === 0 && s.c === 0 && faint === 1 && bx !== ax && ey !== ay) {
      // (Square to the screen: its edges are put on whole pixels here, as a 2D canvas rounds them (a half goes on to the next pixel),
      // and each pixel still shows the part of the picture it would have: `EDGES`.)
      const wx = bx - ax;
      const hy = ey - ay;
      const l = Math.floor(ax + 0.5);
      const t = Math.floor(ay + 0.5);
      if (m && wx > 0 && hy > 0 && Math.abs(wx - sw) < 1e-6 && Math.abs(hy - sh) < 1e-6 && Number.isInteger(sw) && Number.isInteger(sh)) {
        // (Its own size and sharp: a pixel of the picture a pixel of the screen, from the rounded corner.)
        ax = ex = l;
        bx = cx = l + sw;
        ay = by = t;
        cy = ey = t + sh;
      } else {
        // (An edge exactly on a pixel's middle: the picture is read from `TIE` further on, so the pixel it lands on is the canvas's.)
        const tx = Math.abs(Math.min(ax, bx) - Math.floor(Math.min(ax, bx)) - 0.5) < 1e-3 ? TIE : 0;
        const ty = Math.abs(Math.min(ay, ey) - Math.floor(Math.min(ay, ey)) - 0.5) < 1e-3 ? TIE : 0;
        const ku = (u1 - u0) / wx;
        const kv = (t1 - t0) / hy;
        const r = Math.floor(bx + tx + 0.5);
        const d = Math.floor(ey + ty + 0.5);
        const l2 = Math.floor(ax + tx + 0.5);
        const t2 = Math.floor(ay + ty + 0.5);
        ua = u0 + (l2 - ax - tx) * ku;
        ub = u1 + (r - bx - tx) * ku;
        ta = t0 + (t2 - ay - ty) * kv;
        tb = t1 + (d - ey - ty) * kv;
        ax = ex = l2;
        bx = cx = r;
        ay = by = t2;
        cy = ey = d;
      }
    }
    const col = this.tint(faint);
    this.vert(ax, ay, ua, ta, r0, r1, r2, r3, col, m);
    this.vert(bx, by, ub, ta, r0, r1, r2, r3, col, m);
    this.vert(cx, cy, ub, tb, r0, r1, r2, r3, col, m);
    this.vert(ex, ey, ua, tb, r0, r1, r2, r3, col, m);
    this.quadIdx(v0);
    this.stats.quads++;
  }
  private quadIdx(v0: number): void {
    const ix = this.idx;
    let i = this.in_;
    ix[i++] = v0;
    ix[i++] = v0 + 1;
    ix[i++] = v0 + 2;
    ix[i++] = v0;
    ix[i++] = v0 + 2;
    ix[i++] = v0 + 3;
    this.in_ = i;
  }
  /**
   * A triangle of `img` (its pixels (u, v) at each corner) onto the triangle (x, y) of the space now: the picture stretched straight
   * across it, kept inside the picture's rectangle (sx, sy, sw, sh). The floor's squares.
   */
  tri(img: CanvasImageSource, sx: number, sy: number, sw: number, sh: number, u0: number, v0: number, u1: number, v1: number, u2: number, v2: number, x0: number, y0: number, x1: number, y1: number, x2: number, y2: number): void {
    const sp = this.spotOf(img);
    if (!sp || this.s.alpha <= 0) return;
    const s = this.s;
    const n = this.need(sp.page, 3, 3);
    const r0 = sp.x + Math.max(0, sx) + 0.5;
    const r1 = sp.y + Math.max(0, sy) + 0.5;
    const r2 = sp.x + Math.min(sp.w, sx + sw) - 0.5;
    const r3 = sp.y + Math.min(sp.h, sy + sh) - 0.5;
    const col = this.tint();
    const m = s.smooth ? (s.quality === "high" ? -1 : 0) : 1;
    this.vert(s.a * x0 + s.c * y0 + s.e, s.b * x0 + s.d * y0 + s.f, sp.x + u0, sp.y + v0, r0, r1, r2, r3, col, m);
    this.vert(s.a * x1 + s.c * y1 + s.e, s.b * x1 + s.d * y1 + s.f, sp.x + u1, sp.y + v1, r0, r1, r2, r3, col, m);
    this.vert(s.a * x2 + s.c * y2 + s.e, s.b * x2 + s.d * y2 + s.f, sp.x + u2, sp.y + v2, r0, r1, r2, r3, col, m);
    const ix = this.idx;
    ix[this.in_++] = n;
    ix[this.in_++] = n + 1;
    ix[this.in_++] = n + 2;
    this.stats.tris++;
  }

  // ---- Fills: a flat color, or a gradient (its row on the gradients' page, each point's place in the gradient's own space).
  /** This frame's row of `g` on the gradients' page, made now if it isn't. */
  private gradOf(g: PenGradient): PageTex {
    const gl = this.gl;
    if (!this.grad) this.grad = { tex: this.newTex(256, GRAD_ROWS), w: 256, h: GRAD_ROWS, shelves: null, low: 0 };
    if (g.frame !== this.frame || g.row < 0) {
      if (this.gradRow >= GRAD_ROWS) {
        // (More gradients than rows in a frame: what's drawn so far goes out, and the rows start again.)
        this.flush();
        this.gradRow = 0;
      }
      g.frame = this.frame;
      g.row = this.gradRow++;
      const stops = [...g.stops].sort((p, q) => p[0] - q[0]);
      const px = this.gradPx;
      let k = 0;
      for (let i = 0; i < 256; i++) {
        const t = i / 255;
        while (k < stops.length - 2 && t > stops[k + 1]![0]) k++;
        const A = stops[Math.min(k, stops.length - 1)] ?? [0, "rgba(0,0,0,0)"];
        const B = stops[Math.min(k + 1, stops.length - 1)] ?? A;
        const span = B[0] - A[0];
        const u = t <= A[0] ? 0 : t >= B[0] ? 1 : span > 0 ? (t - A[0]) / span : 1;
        const ca = rgbaOf(A[1]);
        const cb = rgbaOf(B[1]);
        // (Blended as a 2D canvas blends: each color times its alpha first.)
        const al = ca[3] + (cb[3] - ca[3]) * u;
        px[i * 4] = Math.round(ca[0] * ca[3] + (cb[0] * cb[3] - ca[0] * ca[3]) * u);
        px[i * 4 + 1] = Math.round(ca[1] * ca[3] + (cb[1] * cb[3] - ca[1] * ca[3]) * u);
        px[i * 4 + 2] = Math.round(ca[2] * ca[3] + (cb[2] * cb[3] - ca[2] * ca[3]) * u);
        px[i * 4 + 3] = Math.round(al * 255);
      }
      gl.bindTexture(gl.TEXTURE_2D, this.grad.tex);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, g.row, 256, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    }
    return this.grad;
  }
  /**
   * The points `pts` (x, y each, in the space the style lies in: `user` true, or on the screen with `inv` to take them back) as the
   * triangles `tris` (their numbers), filled with `style`.
   */
  private fillTris(style: string | CanvasGradient | CanvasPattern, pts: readonly number[], tris: readonly number[], onScreen: boolean, wts?: readonly number[]): void {
    const s = this.s;
    if (s.alpha <= 0) return;
    const n = pts.length / 2;
    let page: PageTex | null = null;
    let mode = 2;
    let col: number;
    let g: PenGradient | null = null;
    if (typeof style === "string") col = this.flatColor(style);
    else if (style instanceof PenGradient) {
      g = style;
      page = this.gradOf(g);
      mode = g.radial ? 3 : 4;
      col = this.tint();
    } else {
      this.miss("a pattern or another canvas's gradient");
      return;
    }
    const v0 = this.need(page, n, tris.length);
    // (A gradient lies in the space now: a point on the screen is taken back into it.)
    const det = s.a * s.d - s.b * s.c;
    const ia = s.d / det;
    const ib = -s.b / det;
    const ic = -s.c / det;
    const id = s.a / det;
    const lx = g ? g.x1 - g.x0 : 0;
    const ly = g ? g.y1 - g.y0 : 0;
    const ll = lx * lx + ly * ly || 1;
    for (let i = 0; i < n; i++) {
      let x = pts[i * 2]!;
      let y = pts[i * 2 + 1]!;
      let ux = x;
      let uy = y;
      if (onScreen) {
        if (g) {
          ux = ia * (x - s.e) + ic * (y - s.f);
          uy = ib * (x - s.e) + id * (y - s.f);
        }
      } else {
        x = s.a * ux + s.c * uy + s.e;
        y = s.b * ux + s.d * uy + s.f;
      }
      let gu = 0;
      let gv = 0;
      if (g?.radial) {
        gu = (ux - g.x1) / (g.r1 || 1);
        gv = (uy - g.y1) / (g.r1 || 1);
      } else if (g) gu = ((ux - g.x0) * lx + (uy - g.y0) * ly) / ll;
      // (A feathered edge: its outer points fade to nothing; every channel, as colors are stored times their alpha.)
      let c = col;
      const w = wts ? wts[i]! : 1;
      if (w < 1) c = ((Math.round((col >>> 24) * w) << 24) | (Math.round(((col >>> 16) & 255) * w) << 16) | (Math.round(((col >>> 8) & 255) * w) << 8) | Math.round((col & 255) * w)) >>> 0;
      this.vert(x, y, gu, gv, g ? g.row : 0, 0, 0, 0, c, mode);
    }
    const ix = this.idx;
    for (let i = 0; i < tris.length; i++) ix[this.in_++] = v0 + tris[i]!;
    this.stats.tris += tris.length / 3;
  }
  private static readonly QUAD = [0, 1, 2, 0, 2, 3];
  private readonly q8 = [0, 0, 0, 0, 0, 0, 0, 0];
  fillRect(x: number, y: number, w: number, h: number): void {
    const q = this.q8;
    q[0] = x;
    q[1] = y;
    q[2] = x + w;
    q[3] = y;
    q[4] = x + w;
    q[5] = y + h;
    q[6] = x;
    q[7] = y + h;
    this.fillTris(this.s.fill, q, GlPen.QUAD, false);
  }
  createRadialGradient(x0: number, y0: number, r0: number, x1: number, y1: number, r1: number): CanvasGradient {
    if (r0 !== 0 || x0 !== x1 || y0 !== y1) this.miss("a radial gradient that doesn't start at its own middle");
    return new PenGradient(true, x0, y0, x1, y1, r1);
  }
  createLinearGradient(x0: number, y0: number, x1: number, y1: number): CanvasGradient {
    return new PenGradient(false, x0, y0, x1, y1, 0);
  }

  // ---- Paths: each point put on the screen as it's given, as a 2D canvas does.
  beginPath(): void {
    this.subs.length = 0;
    this.sub = null;
  }
  private pt(x: number, y: number): void {
    const s = this.s;
    this.sub!.pts.push(s.a * x + s.c * y + s.e, s.b * x + s.d * y + s.f);
  }
  moveTo(x: number, y: number): void {
    this.sub = { pts: [], closed: false };
    this.subs.push(this.sub);
    this.pt(x, y);
  }
  lineTo(x: number, y: number): void {
    if (!this.sub) this.moveTo(x, y);
    else this.pt(x, y);
  }
  closePath(): void {
    if (!this.sub) return;
    this.sub.closed = true;
    // (What's drawn next starts where this outline began.)
    const p = this.sub.pts;
    const nx = p[0]!;
    const ny = p[1]!;
    this.sub = { pts: [nx, ny], closed: false };
    this.subs.push(this.sub);
  }
  rect(x: number, y: number, w: number, h: number): void {
    this.moveTo(x, y);
    this.lineTo(x + w, y);
    this.lineTo(x + w, y + h);
    this.lineTo(x, y + h);
    this.closePath();
  }
  /** How many straight pieces a curve of about `r` (in the space now) takes to look round on the screen. */
  private steps(r: number, sweep: number): number {
    const s = this.s;
    const k = Math.sqrt(Math.max(Math.abs(s.a * s.d - s.b * s.c), 1e-12));
    return Math.max(4, Math.min(96, Math.ceil((Math.abs(sweep) / (Math.PI * 2)) * (8 + Math.sqrt(Math.abs(r) * k) * 4))));
  }
  ellipse(x: number, y: number, rx: number, ry: number, rot: number, a0: number, a1: number, ccw = false): void {
    let sweep = a1 - a0;
    const T = Math.PI * 2;
    if (!ccw) sweep = sweep >= T ? T : ((sweep % T) + T) % T || (a1 !== a0 ? T : 0);
    else sweep = sweep <= -T ? -T : -((((-sweep % T) + T) % T) || (a1 !== a0 ? T : 0));
    const n = this.steps(Math.max(rx, ry), sweep);
    const co = Math.cos(rot);
    const si = Math.sin(rot);
    for (let i = 0; i <= n; i++) {
      const t = a0 + (sweep * i) / n;
      const px = Math.cos(t) * rx;
      const py = Math.sin(t) * ry;
      this.lineTo(x + px * co - py * si, y + px * si + py * co);
    }
  }
  arc(x: number, y: number, r: number, a0: number, a1: number, ccw = false): void {
    this.ellipse(x, y, r, r, 0, a0, a1, ccw);
  }
  roundRect(x: number, y: number, w: number, h: number, radii: number | DOMPointInit | Iterable<number | DOMPointInit> = 0): void {
    const first = typeof radii === "number" ? radii : typeof (radii as Iterable<number>)[Symbol.iterator] === "function" ? [...(radii as Iterable<number | DOMPointInit>)][0] : radii;
    const r = Math.max(0, Math.min(typeof first === "number" ? first : ((first as DOMPointInit | undefined)?.x ?? 0), Math.abs(w) / 2, Math.abs(h) / 2));
    if (!r) return this.rect(x, y, w, h);
    const H = Math.PI / 2;
    this.moveTo(x + r, y);
    this.lineTo(x + w - r, y);
    this.ellipse(x + w - r, y + r, r, r, 0, -H, 0);
    this.lineTo(x + w, y + h - r);
    this.ellipse(x + w - r, y + h - r, r, r, 0, 0, H);
    this.lineTo(x + r, y + h);
    this.ellipse(x + r, y + h - r, r, r, 0, H, 2 * H);
    this.lineTo(x, y + r);
    this.ellipse(x + r, y + r, r, r, 0, 2 * H, 3 * H);
    this.closePath();
  }
  /** Where the path is now, taken back into the space now (a curve starts there). */
  private last(): [number, number] {
    const p = this.sub!.pts;
    const s = this.s;
    const det = s.a * s.d - s.b * s.c || 1;
    const x = p[p.length - 2]! - s.e;
    const y = p[p.length - 1]! - s.f;
    return [(s.d * x - s.c * y) / det, (-s.b * x + s.a * y) / det];
  }
  quadraticCurveTo(cx: number, cy: number, x: number, y: number): void {
    if (!this.sub) this.moveTo(cx, cy);
    const [x0, y0] = this.last();
    const n = this.steps(Math.hypot(x - x0, y - y0) / 2, Math.PI);
    for (let i = 1; i <= n; i++) {
      const t = i / n;
      const m = 1 - t;
      this.pt(m * m * x0 + 2 * m * t * cx + t * t * x, m * m * y0 + 2 * m * t * cy + t * t * y);
    }
  }
  bezierCurveTo(c1x: number, c1y: number, c2x: number, c2y: number, x: number, y: number): void {
    if (!this.sub) this.moveTo(c1x, c1y);
    const [x0, y0] = this.last();
    const n = this.steps(Math.hypot(x - x0, y - y0) / 2, Math.PI * 1.5);
    for (let i = 1; i <= n; i++) {
      const t = i / n;
      const m = 1 - t;
      this.pt(m * m * m * x0 + 3 * m * m * t * c1x + 3 * m * t * t * c2x + t * t * t * x, m * m * m * y0 + 3 * m * m * t * c1y + 3 * m * t * t * c2y + t * t * t * y);
    }
  }
  private readonly trisOut: number[] = [];
  /** A simple outline's triangles (a fan where it bulges out everywhere; else ears cut off one by one). */
  private triangulate(p: readonly number[]): number[] {
    const out = this.trisOut;
    out.length = 0;
    let n = p.length / 2;
    // (A last point on the first: one point.)
    if (n > 2 && Math.abs(p[0]! - p[n * 2 - 2]!) < 1e-6 && Math.abs(p[1]! - p[n * 2 - 1]!) < 1e-6) n--;
    if (n < 3) return out;
    let area = 0;
    for (let i = 0, j = n - 1; i < n; j = i++) area += p[j * 2]! * p[i * 2 + 1]! - p[i * 2]! * p[j * 2 + 1]!;
    const sgn = area >= 0 ? 1 : -1;
    const cross = (a: number, b: number, c: number) => ((p[b * 2]! - p[a * 2]!) * (p[c * 2 + 1]! - p[a * 2 + 1]!) - (p[b * 2 + 1]! - p[a * 2 + 1]!) * (p[c * 2]! - p[a * 2]!)) * sgn;
    let convex = true;
    for (let i = 0; i < n && convex; i++) if (cross(i, (i + 1) % n, (i + 2) % n) < -1e-9) convex = false;
    if (convex) {
      for (let i = 1; i < n - 1; i++) out.push(0, i, i + 1);
      return out;
    }
    const left: number[] = [];
    for (let i = 0; i < n; i++) left.push(i);
    let guard = n * n;
    while (left.length > 3 && guard-- > 0) {
      let cut = false;
      for (let i = 0; i < left.length; i++) {
        const a = left[(i + left.length - 1) % left.length]!;
        const b = left[i]!;
        const c = left[(i + 1) % left.length]!;
        if (cross(a, b, c) <= 0) continue;
        let clear = true;
        for (const q of left) {
          if (q === a || q === b || q === c) continue;
          if (cross(a, b, q) >= 0 && cross(b, c, q) >= 0 && cross(c, a, q) >= 0) {
            clear = false;
            break;
          }
        }
        if (!clear) continue;
        out.push(a, b, c);
        left.splice(i, 1);
        cut = true;
        break;
      }
      if (!cut) break;
    }
    if (left.length === 3) out.push(left[0]!, left[1]!, left[2]!);
    return out;
  }
  /** A kept path's outlines (`pathOf`), or null: the path being drawn; undefined: a `Path2D` whose words weren't kept (not drawn). */
  private kept(path: unknown): Outline[] | null | undefined {
    if (typeof path !== "object" || path === null) return null;
    const d = (path as { d?: unknown }).d;
    if (typeof d === "string") return outlinesOf(d);
    this.miss("a Path2D without its words (pen.ts pathOf)");
    return undefined;
  }
  private readonly fp: number[] = [];
  private readonly fw: number[] = [];
  private readonly ft: number[] = [];
  /**
   * A simple outline on the screen (`p`, its triangles `tris`) filled, its edge feathered over one pixel: each point drawn half a
   * pixel inside its place at full strength and half a pixel outside at none, as a 2D canvas smooths a shape's edge.
   */
  private fillShape(style: string | CanvasGradient | CanvasPattern, p: readonly number[], tris: readonly number[]): void {
    let n = p.length / 2;
    if (n > 2 && Math.abs(p[0]! - p[n * 2 - 2]!) < 1e-6 && Math.abs(p[1]! - p[n * 2 - 1]!) < 1e-6) n--;
    if (n < 3) return;
    let area = 0;
    for (let i = 0, j = n - 1; i < n; j = i++) area += p[j * 2]! * p[i * 2 + 1]! - p[i * 2]! * p[j * 2 + 1]!;
    const sgn = area >= 0 ? 1 : -1;
    const P = this.fp;
    const Wt = this.fw;
    const T = this.ft;
    P.length = n * 4;
    Wt.length = n * 2;
    T.length = 0;
    for (let i = 0; i < n; i++) {
      const a = (i + n - 1) % n;
      const b = (i + 1) % n;
      const x = p[i * 2]!;
      const y = p[i * 2 + 1]!;
      let e1x = x - p[a * 2]!;
      let e1y = y - p[a * 2 + 1]!;
      let e2x = p[b * 2]! - x;
      let e2y = p[b * 2 + 1]! - y;
      const l1 = Math.hypot(e1x, e1y) || 1;
      const l2 = Math.hypot(e2x, e2y) || 1;
      e1x /= l1;
      e1y /= l1;
      e2x /= l2;
      e2y /= l2;
      // (Each edge's way out, and the corner's: far enough along both that each edge moves half a pixel; a sharp corner held to 1.5.)
      const k = Math.min(3, 1 / Math.max(1e-3, 1 + (e1y * e2y + e1x * e2x)));
      const mx = (e1y + e2y) * sgn * k * 0.5;
      const my = (-e1x - e2x) * sgn * k * 0.5;
      P[i * 2] = x - mx;
      P[i * 2 + 1] = y - my;
      P[(n + i) * 2] = x + mx;
      P[(n + i) * 2 + 1] = y + my;
      Wt[i] = 1;
      Wt[n + i] = 0;
    }
    for (let i = 0; i < tris.length; i++) T.push(tris[i]!);
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      T.push(i, j, n + j, i, n + j, n + i);
    }
    this.fillTris(style, P, T, true, Wt);
  }
  private readonly kp: number[] = [];
  fill(path?: Path2D | CanvasFillRule): void {
    const k = this.kept(path);
    if (k === undefined) return;
    if (k) {
      // (Its triangles are worked out once, in its own space: the space now only moves its points.)
      const s = this.s;
      const q = this.kp;
      for (const o of k) {
        if (o.pts.length < 6) continue;
        o.tris ??= [...this.triangulate(o.pts)];
        q.length = 0;
        for (let i = 0; i < o.pts.length; i += 2) q.push(s.a * o.pts[i]! + s.c * o.pts[i + 1]! + s.e, s.b * o.pts[i]! + s.d * o.pts[i + 1]! + s.f);
        this.fillShape(s.fill, q, o.tris);
      }
      return;
    }
    for (const sub of this.subs) {
      if (sub.pts.length < 6) continue;
      this.fillShape(this.s.fill, sub.pts, this.triangulate(sub.pts));
    }
  }
  private readonly strokePts: number[] = [];
  private readonly strokeTris: number[] = [];
  private readonly strokeW: number[] = [];
  /**
   * A line's piece from (x0, y0) to (x1, y1) on the screen, `hw` to each side, into the stroke's mesh: full strength to half a pixel
   * inside its edge, fading to nothing half a pixel outside (a line thinner than a pixel is that much fainter).
   */
  private seg(x0: number, y0: number, x1: number, y1: number, hw: number): void {
    const dx = x1 - x0;
    const dy = y1 - y0;
    const l = Math.hypot(dx, dy);
    if (l < 1e-6) return;
    const ux = -dy / l;
    const uy = dx / l;
    const inn = Math.max(0, hw - 0.5);
    const out = hw + 0.5;
    const w = Math.min(1, hw * 2);
    const P = this.strokePts;
    const W = this.strokeW;
    const k = P.length / 2;
    P.push(x0 + ux * inn, y0 + uy * inn, x1 + ux * inn, y1 + uy * inn, x1 - ux * inn, y1 - uy * inn, x0 - ux * inn, y0 - uy * inn);
    P.push(x0 + ux * out, y0 + uy * out, x1 + ux * out, y1 + uy * out, x1 - ux * out, y1 - uy * out, x0 - ux * out, y0 - uy * out);
    W.push(w, w, w, w, 0, 0, 0, 0);
    const T = this.strokeTris;
    if (inn > 0) T.push(k, k + 1, k + 2, k, k + 2, k + 3);
    T.push(k + 4, k + 5, k + 1, k + 4, k + 1, k, k + 3, k + 2, k + 6, k + 3, k + 6, k + 7);
  }
  /** A round dot on the screen (a round end or joint), into the stroke's mesh, its edge feathered as a line's. */
  private dot(x: number, y: number, r: number): void {
    const n = Math.max(6, Math.min(24, Math.ceil(r * 2.5)));
    const inn = Math.max(0, r - 0.5);
    const out = r + 0.5;
    const w = Math.min(1, r * 2);
    const P = this.strokePts;
    const W = this.strokeW;
    const T = this.strokeTris;
    const k = P.length / 2;
    P.push(x, y);
    W.push(w);
    for (let i = 0; i < n; i++) {
      const co = Math.cos((i / n) * Math.PI * 2);
      const si = Math.sin((i / n) * Math.PI * 2);
      P.push(x + co * inn, y + si * inn, x + co * out, y + si * out);
      W.push(w, 0);
    }
    for (let i = 0; i < n; i++) {
      const a = k + 1 + i * 2;
      const b = k + 1 + ((i + 1) % n) * 2;
      if (inn > 0) T.push(k, a, b);
      T.push(a, a + 1, b + 1, a, b + 1, b);
    }
  }
  private readonly scratch: { pts: number[]; closed: boolean }[] = [];
  stroke(path?: Path2D): void {
    const s = this.s;
    const kp = this.kept(path);
    if (kp === undefined) return;
    let subs = this.subs;
    if (kp) {
      // (A kept path: its points put on the screen now.)
      subs = this.scratch;
      subs.length = 0;
      for (const o of kp) {
        const pts: number[] = [];
        for (let i = 0; i < o.pts.length; i += 2) pts.push(s.a * o.pts[i]! + s.c * o.pts[i + 1]! + s.e, s.b * o.pts[i]! + s.d * o.pts[i + 1]! + s.f);
        subs.push({ pts, closed: o.closed });
      }
    }
    const k = Math.sqrt(Math.max(Math.abs(s.a * s.d - s.b * s.c), 1e-12));
    const hw = (s.lineWidth * k) / 2;
    const round = s.lineCap === "round";
    const dash = s.dash.length ? s.dash.map((d) => d * k) : null;
    this.strokePts.length = 0;
    this.strokeTris.length = 0;
    this.strokeW.length = 0;
    for (const sub of subs) {
      const p = sub.pts;
      const n = p.length / 2;
      if (n < 2) continue;
      const last = sub.closed ? n : n - 1;
      let di = 0;
      let pux = 0;
      let puy = 0;
      let left = dash ? dash[0]! : Infinity;
      let on = true;
      for (let i = 0; i < last; i++) {
        let x0 = p[i * 2]!;
        let y0 = p[i * 2 + 1]!;
        const x1 = p[((i + 1) % n) * 2]!;
        const y1 = p[((i + 1) % n) * 2 + 1]!;
        let l = Math.hypot(x1 - x0, y1 - y0);
        if (l < 1e-6) continue;
        const ux = (x1 - x0) / l;
        const uy = (y1 - y0) / l;
        // (The joints: a round dot where two pieces meet at a bend, so it has no notch; skipped for a hairline, and where the line
        // barely turns (a curve's own pieces): the notch there is a small part of a pixel.)
        if (!dash && hw > 0.75 && (i > 0 || sub.closed) && (i === 0 || hw * Math.abs(pux * uy - puy * ux) > 0.3 || pux * ux + puy * uy < 0)) this.dot(x0, y0, hw);
        pux = ux;
        puy = uy;
        while (l > 0) {
          const take = Math.min(l, left);
          if (on) {
            this.seg(x0, y0, x0 + ux * take, y0 + uy * take, hw);
            if (dash && round) (this.dot(x0, y0, hw), this.dot(x0 + ux * take, y0 + uy * take, hw));
          }
          x0 += ux * take;
          y0 += uy * take;
          l -= take;
          left -= take;
          if (dash && left <= 1e-9) {
            di = (di + 1) % dash.length;
            left = dash[di]! || 1e-3;
            on = !on;
          }
        }
      }
      if (!dash && round && !sub.closed) (this.dot(p[0]!, p[1]!, hw), this.dot(p[n * 2 - 2]!, p[n * 2 - 1]!, hw));
    }
    if (this.strokeTris.length) this.fillTris(s.stroke, this.strokePts, this.strokeTris, true, this.strokeW);
  }
  /** The clip: the path's one rectangle, square to the screen (crossed with the clip already set). */
  clip(): void {
    const sub = this.subs.find((q) => q.pts.length >= 8);
    const s = this.s;
    if (!sub) return;
    const p = sub.pts;
    let x0 = Infinity;
    let y0 = Infinity;
    let x1 = -Infinity;
    let y1 = -Infinity;
    for (let i = 0; i < p.length; i += 2) {
      x0 = Math.min(x0, p[i]!);
      x1 = Math.max(x1, p[i]!);
      y0 = Math.min(y0, p[i + 1]!);
      y1 = Math.max(y1, p[i + 1]!);
    }
    for (let i = 0; i < p.length; i += 2)
      if ((Math.abs(p[i]! - x0) > 0.01 && Math.abs(p[i]! - x1) > 0.01) || (Math.abs(p[i + 1]! - y0) > 0.01 && Math.abs(p[i + 1]! - y1) > 0.01)) {
        this.miss("a clip that isn't a rectangle square to the screen");
        return;
      }
    let cx = Math.max(0, Math.round(x0));
    let cy = Math.max(0, Math.round(y0));
    let cr = Math.min(this.W, Math.round(x1));
    let cb = Math.min(this.H, Math.round(y1));
    if (s.cx >= 0) {
      cx = Math.max(cx, s.cx);
      cy = Math.max(cy, s.cy);
      cr = Math.min(cr, s.cx + s.cw);
      cb = Math.min(cb, s.cy + s.ch);
    }
    s.cx = cx;
    s.cy = cy;
    s.cw = Math.max(0, cr - cx);
    s.ch = Math.max(0, cb - cy);
  }

  // ---- Text: each line made once as a picture, at its size on the screen.
  measureText(text: string): TextMetrics {
    this.measure ??= document.createElement("canvas").getContext("2d")!;
    if (this.measure.font !== this.s.font) this.measure.font = this.s.font;
    return this.measure.measureText(text);
  }
  fillText(text: string, x: number, y: number): void {
    const s = this.s;
    if (typeof s.fill !== "string" || !text) return;
    if (s.b === 0 && s.c === 0 && s.a > 0 && s.d > 0) {
      // Words square to the screen (every sign, tag and bubble; a sign's words squeezed to fit its face too): made as a picture at their
      // own size on the screen's pixels, at their place to a quarter of a pixel, and put down pixel for pixel: as sharp as a 2D canvas
      // writes them, at any pixel ratio.
      const k = s.a;
      const ky = s.d;
      const X = s.a * x + s.e;
      const Y = s.d * y + s.f;
      let px = Math.floor(X);
      let py = Math.floor(Y);
      let qx = Math.round((X - px) * 4) / 4;
      let qy = Math.round((Y - py) * 4) / 4;
      if (qx >= 1) ((qx = 0), px++);
      if (qy >= 1) ((qy = 0), py++);
      const key = `=${s.font}|${s.fill}|${s.align}|${s.baseline}|${k.toFixed(4)}|${ky.toFixed(4)}|${qx}|${qy}|${text}`;
      let t = this.texts.get(key);
      if (!t) {
        const m = this.measureText(text);
        const size = parseFloat(/(\d+(?:\.\d+)?)px/.exec(s.font)?.[1] ?? "16");
        const pad = 3;
        const left = Math.ceil(Math.max(m.actualBoundingBoxLeft ?? 0, s.align === "center" ? m.width / 2 : s.align === "right" || s.align === "end" ? m.width : 0) * k) + pad;
        const right = Math.ceil(Math.max(m.actualBoundingBoxRight ?? 0, s.align === "center" ? m.width / 2 : s.align === "right" || s.align === "end" ? 0 : m.width) * k) + pad;
        const up = Math.ceil(Math.max(m.actualBoundingBoxAscent ?? 0, size * 1.2) * ky) + pad;
        const down = Math.ceil(Math.max(m.actualBoundingBoxDescent ?? 0, size * 0.8) * ky) + pad;
        const cv = document.createElement("canvas");
        cv.width = left + right;
        cv.height = up + down;
        const g = cv.getContext("2d")!;
        g.setTransform(k, 0, 0, ky, left + qx, up + qy);
        g.font = s.font;
        g.fillStyle = s.fill;
        g.textAlign = s.align;
        g.textBaseline = s.baseline;
        g.fillText(text, 0, 0);
        t = { cv, ax: left, ay: up, k: 1 };
        if (this.texts.size > 300) this.texts.clear();
        this.texts.set(key, t);
      }
      const keep = [s.a, s.d, s.e, s.f, s.smooth] as const;
      s.a = s.d = 1;
      s.e = s.f = 0;
      s.smooth = false;
      this.drawImage(t.cv, px - t.ax, py - t.ay);
      [s.a, s.d, s.e, s.f] = [keep[0], keep[1], keep[2], keep[3]];
      s.smooth = keep[4];
      return;
    }
    const k = Math.round(Math.sqrt(Math.max(Math.abs(s.a * s.d - s.b * s.c), 1e-12)) * 100) / 100;
    const key = `${s.font}|${s.fill}|${s.align}|${s.baseline}|${k}|${text}`;
    let t = this.texts.get(key);
    if (!t) {
      const m = this.measureText(text);
      const px = parseFloat(/(\d+(?:\.\d+)?)px/.exec(s.font)?.[1] ?? "16");
      const pad = 4;
      const left = Math.ceil(Math.max(m.actualBoundingBoxLeft ?? 0, s.align === "center" ? m.width / 2 : s.align === "right" || s.align === "end" ? m.width : 0)) + pad;
      const right = Math.ceil(Math.max(m.actualBoundingBoxRight ?? 0, s.align === "center" ? m.width / 2 : s.align === "right" || s.align === "end" ? 0 : m.width)) + pad;
      const up = Math.ceil(Math.max(m.actualBoundingBoxAscent ?? 0, px * 1.2)) + pad;
      const down = Math.ceil(Math.max(m.actualBoundingBoxDescent ?? 0, px * 0.8)) + pad;
      const cv = document.createElement("canvas");
      cv.width = Math.max(1, Math.ceil((left + right) * k));
      cv.height = Math.max(1, Math.ceil((up + down) * k));
      const g = cv.getContext("2d")!;
      g.scale(k, k);
      g.font = s.font;
      g.fillStyle = s.fill;
      g.textAlign = s.align;
      g.textBaseline = s.baseline;
      g.fillText(text, left, up);
      t = { cv, ax: left, ay: up, k };
      if (this.texts.size > 300) this.texts.clear();
      this.texts.set(key, t);
    }
    const smooth = s.smooth;
    s.smooth = true;
    this.drawImage(t.cv, x - t.ax, y - t.ay, t.cv.width / t.k, t.cv.height / t.k);
    s.smooth = smooth;
  }
}
