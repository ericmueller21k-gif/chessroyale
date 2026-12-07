/**
 * The town's scene on the GPU (Dec 6, the town engine, PR 1: walls; scene.ts has the rows and the CPU's copy of the math).
 *
 * How a wall reaches the screen in the same draw as everything else: the painter's vertex buffer (paint-gl.ts) begins with
 * `SCENE_IDS` vertex ids that hold nothing (`CAP` rows of `SLOTS`), the slots. A stream that holds a wall draws its span from its first
 * wall to its last with an index list (`SceneIndex`): its own vertices in order, and where the wall was drawn, its row's slots for its
 * strips (two triangles a strip, the fan the painter's quads use). The vertex shader takes any id below `u_scene` as a slot: its row (id / SLOTS) and its strip and corner
 * (the rest) give it everything (`sceneGlsl`), read from the rows' texture (RGBA float, `ROW_TEXELS` a row, `ROWS_A_LINE` rows a line),
 * sent once a flush, only the rows written since. The fragment shader is the painter's own: the same atlas, step, snow and composite.
 *
 * So a frame of the town is still a handful of draw calls, and a wall costs the CPU one row (24 numbers) and one block copy of its
 * indices, not 24 affines and 144 vertices of 12 floats each (and as many again at night for its cut out of the light layer).
 */
import { TOWN_FEEL } from "./feel.ts";
import { ROWS_A_LINE, ROWS_W, ROW_FLOATS, ROW_TEXELS, SLOTS, SceneRows, W_ } from "./scene.ts";

/** Rows a flush can hold (more: the painter draws what it holds and starts again). */
export const CAP = 512;
/** The vertex ids the slots take at the start of the painter's vertex buffer. */
export const SCENE_IDS = CAP * SLOTS;
/** The texture unit the rows are on (the atlas is on 0, a texture of its own on 1, the ground's on 2 and 3). */
export const ROWS_UNIT = 4;

const glsl = (v: number) => (Number.isInteger(v) ? `${v}.0` : `${v}`);
const t = (k: number) => `R${(k / 4) | 0}.${"xyzw"[k % 4]}`;

/**
 * The vertex shader's part: `sceneVertex(id, …)` turns slot `id` into its corner's place (device pixels), texture point, color and
 * flags, with render.ts's formulas (scene.ts `wallAt`, `wallAffine`, `stripCols`; the painter's `drawImage` and `uvOf`), term for term.
 */
export const sceneGlsl = (): string => `
uniform highp sampler2D u_rows;
uniform int u_scene;
vec4 sceneRow(int r, int k) {
  return texelFetch(u_rows, ivec2((r % ${ROWS_A_LINE}) * ${ROW_TEXELS} + k, r / ${ROWS_A_LINE}), 0);
}
void sceneVertex(int id, out vec2 pos, out vec2 uv, out vec4 col, out uint flags) {
  int r = id / ${SLOTS};
  int l = id - r * ${SLOTS};
  int j = l >> 2;
  int c = l & 3;
  vec4 R0 = sceneRow(r, 0);
  vec4 R1 = sceneRow(r, 1);
  vec4 R2 = sceneRow(r, 2);
  vec4 R3 = sceneRow(r, 3);
  vec4 R4 = sceneRow(r, 4);
  vec4 R5 = sceneRow(r, 5);
  flags = uint(${t(W_.flagsLo)}) | (uint(${t(W_.flagsHi)}) << 16u);
  col = vec4(${t(W_.alpha)} / 255.0);
  float x0 = ${t(W_.x0)}, y0 = ${t(W_.y0)}, k0 = ${t(W_.k0)};
  float x1 = ${t(W_.x1)}, y1 = ${t(W_.y1)}, k1 = ${t(W_.k1)};
  float s0 = ${t(W_.s0)}, s1 = ${t(W_.s1)}, n = ${t(W_.strips)};
  float pw = ${t(W_.pw)}, ph = ${t(W_.ph)}, foot = ${t(W_.foot)};
  // Strip j's two edges, its columns i = j and j + 1 of n (stripCols), each where it stands (wallAt) and its scale. Worked out from
  // the nearer end of the wall (x0 + t (x1 - x0), or back from x1), and a wall's own ends taken as they are, so an end or a strip's edge
  // (a vertical line on screen: a whole column of pixels decided by it) comes out where float64's did, not a float32 division away.
  float p0 = s0 * pw;
  float pr = (s1 - s0) * pw;
  int ni = int(n + 0.5);
  float uE[2];
  vec3 q[2];
  for (int e = 0; e < 2; e++) {
    int i = j + e;
    float fi = float(i);
    uE[e] = i == 0 ? p0 : p0 + (fi * pr) / n;
    // (s: clamp(u / pw, s0, s1) - s0 over s1 - s0, which is i / n.)
    float s = i == 0 ? 0.0 : i == ni ? 1.0 : fi / n;
    float a = (1.0 - s) * k0;
    float cc = s * k1;
    float d = a + cc;
    if (d == 0.0) d = 1.0;
    vec2 at = s <= 0.5 ? vec2(x0, y0) + (cc / d) * vec2(x1 - x0, y1 - y0) : vec2(x1, y1) - (a / d) * vec2(x1 - x0, y1 - y0);
    float kd = (1.0 - s) * k1 + s * k0;
    if (kd == 0.0) kd = 1.0;
    q[e] = vec3(at, i == 0 ? k0 : i == ni ? k1 : (k0 * k1) / kd);
  }
  float lo = s0 * pw;
  float hi = s1 * pw;
  float ua = clamp(uE[0], lo, hi);
  float du = max(1e-3, clamp(uE[1], lo, hi) - ua);
  float sc = (${t(W_.tall)} > 0.5 ? max(q[0].z, q[1].z) : (q[0].z + q[1].z) / 2.0) / ${glsl(TOWN_FEEL.housePxPerSquare)};
  vec2 m = (q[1].xy - q[0].xy) / du;
  float sw = uE[1] - uE[0];
  // (drawT's seam: each strip but the last half a pixel wider on screen, its picture stretched over it.)
  float seam = 0.0;
  if (${t(W_.seam)} > 0.5 && j < ni - 1) seam = 0.6 / max(0.01, length(m));
  bool right = c == 1 || c == 2;
  float Y = c >= 2 ? ph : 0.0;
  // (Its corner: xa + (X - ua) m, X = u0 or u0 + sw + seam; the right one from xb, as xa + du m is xb.)
  vec2 xy = right ? q[1].xy + ((uE[0] - ua) + (sw - du) + seam) * m : q[0].xy + (uE[0] - ua) * m;
  pos = ${t(W_.scale)} * vec2(xy.x, xy.y + sc * (Y - foot));
  float U = right ? uE[1] : uE[0];
  uv = vec2((${t(W_.ox)} + U * ${t(W_.kt)}) / ${t(W_.tw)}, (${t(W_.oy)} + Y * ${t(W_.kt)}) / ${t(W_.th)});
}
`;

/** The rows on the GPU: their texture (made again after a lost context), and the frame's rows on the CPU. */
export class SceneGL {
  readonly rows = new SceneRows(CAP);
  private tex: WebGLTexture | null = null;
  /** (Tests, the report) Rows taken in the last frame, and the most in one flush so far. */
  last = 0;
  peak = 0;

  /** Makes the rows' texture (after `init`: a new context, or the old one back). */
  make(gl: WebGL2RenderingContext): void {
    this.tex = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + ROWS_UNIT);
    gl.bindTexture(gl.TEXTURE_2D, this.tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32F, ROWS_W, CAP / ROWS_A_LINE);
    gl.activeTexture(gl.TEXTURE0);
    this.rows.reset();
    this.rows.sent();
  }

  /** The rows written since they were last sent, sent (whole lines of the texture), and the texture bound on its unit. */
  send(gl: WebGL2RenderingContext): void {
    const R = this.rows;
    gl.activeTexture(gl.TEXTURE0 + ROWS_UNIT);
    gl.bindTexture(gl.TEXTURE_2D, this.tex);
    if (R.hi > R.lo) {
      const l0 = Math.floor(R.lo / ROWS_A_LINE);
      const l1 = Math.ceil(R.hi / ROWS_A_LINE);
      // (Numbers, not colors: the painter's premultiplying of what it uploads (paint-gl.ts `init`) off for them.)
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, l0, ROWS_W, l1 - l0, gl.RGBA, gl.FLOAT, R.f, l0 * ROWS_A_LINE * ROW_FLOATS);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      R.sent();
    }
    if (R.used > this.peak) this.peak = R.used;
    gl.activeTexture(gl.TEXTURE0);
  }
}

/**
 * A stream's index lists, built by block copies (`copyWithin`: nothing made, no loop a vertex). One array holds three regions: every
 * vertex id of the painter's buffer in order (`iota`: id p at p), each row's slots as two triangles a strip (`tmpl`, 0 1 2, 0 2 3: the
 * painter's fan for a quad), and the list being built (`out`). A run of the stream's own vertices is a slice of `iota`; a wall, a slice
 * of its row's `tmpl`.
 */
export class SceneIndex {
  a = new Uint32Array(0);
  /** Where the templates and the list start (`iota` is the ids 0 to `tmplAt` - 1). */
  tmplAt = 0;
  outAt = 0;
  /** Room for ids up to `ids` (the vertex buffer's size in vertices) and a list of `k`. */
  room(ids: number, k: number): void {
    if (ids <= this.tmplAt && this.outAt + k <= this.a.length) return;
    const iota = Math.max(ids, this.tmplAt);
    const T = CAP * STRIPS6;
    const a = new Uint32Array(iota + T + Math.max(k, this.a.length - this.outAt, 1 << 15));
    for (let p = 0; p < iota; p++) a[p] = p;
    for (let r = 0; r < CAP; r++)
      for (let j = 0; j < STRIPS6 / 6; j++) {
        const o = iota + r * STRIPS6 + j * 6;
        const b = r * SLOTS + j * 4;
        a[o] = b;
        a[o + 1] = b + 1;
        a[o + 2] = b + 2;
        a[o + 3] = b;
        a[o + 4] = b + 2;
        a[o + 5] = b + 3;
      }
    this.a = a;
    this.tmplAt = iota;
    this.outAt = iota + T;
  }
  /**
   * The list for the span from a stream's first wall to its last (from `outAt`; returns how many): its vertices between them in order
   * (at `at` in the vertex buffer) and each wall's slots where it was drawn (`segs`: the vertex count when each was drawn, its row, its
   * strips; `nSeg` of them). What comes before the first wall and after the last is drawn without a list (paint-gl.ts `flush`).
   */
  build(segs: Int32Array, nSeg: number, at: number): number {
    const a = this.a;
    let o = this.outAt;
    let v = segs[0]!;
    for (let s = 0; s < nSeg * 3; s += 3) {
      const pos = segs[s]!;
      if (pos > v) {
        a.copyWithin(o, at + v, at + pos);
        o += pos - v;
        v = pos;
      }
      const t = this.tmplAt + segs[s + 1]! * STRIPS6;
      const k = segs[s + 2]! * 6;
      a.copyWithin(o, t, t + k);
      o += k;
    }
    return o - this.outAt;
  }
}
const STRIPS6 = (SLOTS / 4) * 6;
