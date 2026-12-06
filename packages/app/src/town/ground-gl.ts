/**
 * The ground on the GPU (Dec 6, the town's stutter; docs/decisions/2026-12-06-town-stutter-round2.md).
 *
 * Until now every frame worked out each ground square on the CPU (camera.ts `turnedSquares`: the corners of a grid round the focus
 * projected, each square kept or left out; render.ts `drawSquare`: its color step toward the sky and its face's corners; then about a
 * thousand quads written into the stream twice, its seam and its face): about 2 ms of Eric's 10 on battery. Here the same squares are
 * one mesh made once (a square of the grid round the focus: six corners for its seam, six for its face), and the vertex shader does
 * what those did, number for number: the projection (camera.ts `proj`), the tests that leave a square out (a corner behind the camera,
 * past the rim, past the curve, off the box, a square the rows hide), the haze's step (`hazeMix`), the light or dark and the kind of
 * ground (`groundKindAt`, render.ts), a far square's seam left out (`seamMinPx`) and the face pulled in by half a seam. A frame sets a
 * handful of numbers; the kinds and the rows' sight (a byte a square) are uploaded only when they change.
 *
 * Seams first, then faces, as render.ts's color-sorted fills draw them: no two seams overlap, and a face lies inside its own square, so
 * the order within each doesn't matter. In float32 rather than float64 the corners move by about a thousandth of a pixel: the same
 * picture (`?ground=cpu` draws the CPU's way, to compare).
 */

/** What the ground needs from the frame (render.ts `groundFrame`; one object, filled again each frame). */
export interface GroundFrame {
  /** The camera (camera.ts `View`): its curve, pitch, lens and rim, and the way it faces (cos, sin and the nearest quarter). */
  h: number;
  c: number;
  kx: number;
  back: number;
  cs: number;
  sn: number;
  F: number;
  W: number;
  H: number;
  cx: number;
  cy: number;
  rim: number;
  rimX: number;
  hc: number;
  hs: number;
  quarter: number;
  /** The focus (squares), the grid's south-west square (c0, r0: the focus rounded, less R) and its half size R. */
  camX: number;
  camY: number;
  c0: number;
  r0: number;
  R: number;
  /** Half a seam (CSS px), the smallest square with a seam (px), the haze's numbers (`hazeMix`: near plus the mist, the band). */
  seamHalf: number;
  seamMinPx: number;
  hazeNear: number;
  bandMix: number;
  bandStart: number;
  mixSteps: number;
  /** Leave out the squares the rows hide (`sq`'s bit 4 clear). */
  cull: boolean;
  /** A byte a square of the world (row-major, townW x townD): its kind of ground and light or dark (`kind * 2 + alt`), bit 4 seen. */
  sq: Uint8Array;
  townW: number;
  townD: number;
  wrapEW: boolean;
  wrapNS: boolean;
  /** Each color key's seam and face color (render.ts `sqKeyOf`, `groundColors`): a new list whenever they change. */
  seams: readonly string[];
  fills: readonly string[];
}

/** What the painter adds: the colors as bytes (premultiplied: keys x 2, the seams' row then the faces'), the canvas's transform. */
export interface GroundPaint {
  colors: Uint8Array;
  keys: number;
  /** Bumped whenever `colors` changes (it's uploaded again). */
  colorsGen: number;
  /** The canvas's transform (a, b, c, d, e, f). */
  m: Float64Array;
}

const VS = `#version 300 es
precision highp float;
precision highp int;
in uint a_v;
uniform vec4 u_cam0; // h, c, kx, back
uniform vec4 u_cam1; // cs, sn, F, cy
uniform vec4 u_cam2; // cx, W, H, rim
uniform vec4 u_cam3; // rimX, hc, hs, seamHalf
uniform vec4 u_org;  // the grid's corner (0, 0) from the focus, east and north; its square (0, 0)'s middle
uniform ivec4 u_cr;  // c0, r0, quarter, cull
uniform ivec4 u_world; // townW, townD, wrapEW, wrapNS
uniform vec4 u_haze; // hazeNear (with the mist), bandMix, bandStart, seamMinPx
uniform float u_steps;
uniform vec4 u_m;    // a, b, c, d
uniform vec2 u_mt;   // e, f
uniform vec2 u_size;
uniform float u_flip;
uniform highp usampler2D u_sq;
uniform highp sampler2D u_cols;
flat out vec4 v_col;
invariant gl_Position;

bool proj(vec2 d, out vec2 p) {
  float Y = -u_cam0.x - u_cam0.y * (u_cam0.z * d.x * d.x + d.y * d.y);
  float Z = d.y + u_cam0.w;
  float depth = Z * u_cam1.x - Y * u_cam1.y;
  if (depth < 0.5) return false;
  float up = Y * u_cam1.x + Z * u_cam1.y;
  p = vec2(u_cam2.x + (u_cam1.z * d.x) / depth, u_cam1.w - (u_cam1.z * up) / depth);
  return true;
}
vec2 toCam(vec2 e) {
  return vec2(e.x * u_cam3.y - e.y * u_cam3.z, e.x * u_cam3.z + e.y * u_cam3.y);
}
int wrapTo(int v, int n) {
  return v - n * int(floor(float(v) / float(n)));
}
void main() {
  int i = int(a_v & 255u);
  int j = int((a_v >> 8u) & 255u);
  int e = int((a_v >> 16u) & 3u);
  bool face = ((a_v >> 18u) & 1u) == 1u;
  vec4 OUT = vec4(2.0, 2.0, 2.0, 1.0);
  // The square's four grid corners, NW, NE, SE, SW (camera.ts turnedSquares's ks0 to ks3).
  vec2 g[4];
  float gz[4];
  bool ok = true;
  for (int k = 0; k < 4; k++) {
    int gi = i + ((k == 1 || k == 2) ? 1 : 0);
    int gj = j + (k < 2 ? 1 : 0);
    vec2 d = toCam(vec2(u_org.x + float(gi), u_org.y + float(gj)));
    gz[k] = d.y;
    vec2 p = vec2(0.0);
    ok = proj(d, p) && ok;
    g[k] = p;
  }
  float rim = u_cam2.w;
  float rimX = u_cam3.x;
  vec2 mid = vec2(u_org.z + float(i), u_org.w + float(j));
  vec2 dc = toCam(mid);
  float radial = sqrt((dc.x / rimX) * (dc.x / rimX) + dc.y * dc.y);
  int kf = 0;
  int kn = 0;
  for (int k = 1; k < 4; k++) {
    if (gz[k] > gz[kf]) kf = k;
    if (gz[k] < gz[kn]) kn = k;
  }
  float xmin = min(min(g[0].x, g[1].x), min(g[2].x, g[3].x));
  float xmax = max(max(g[0].x, g[1].x), max(g[2].x, g[3].x));
  float ymin = min(min(g[0].y, g[1].y), min(g[2].y, g[3].y));
  if (!ok || radial > rim + 0.75 || dc.y < -u_cam0.w - 1.0 || g[kf].y >= g[kn].y - 0.15 || xmax < 0.0 || xmin > u_cam2.y || ymin > u_cam2.z) {
    gl_Position = OUT;
    v_col = vec4(0.0);
    return;
  }
  int cu = u_cr.x + i;
  int ru = u_cr.y + j;
  int c = u_world.z == 1 ? wrapTo(cu, u_world.x) : (cu >= 0 && cu < u_world.x ? cu : -1);
  int r = u_world.w == 1 ? wrapTo(ru, u_world.y) : (ru >= 0 && ru < u_world.y ? ru : -1);
  int kind = 4;
  int alt = 0;
  if (r < 0 || c < 0) {
    alt = (cu + ru) & 1;
  } else {
    uint t = texelFetch(u_sq, ivec2(c, r), 0).r;
    if (u_cr.w == 1 && (t & 16u) == 0u) {
      gl_Position = OUT;
      v_col = vec4(0.0);
      return;
    }
    kind = int((t >> 1u) & 7u);
    alt = (c + r) & 1;
  }
  // Its step toward the sky (camera.ts hazeMix, from the square's middle as it lies east and north of the focus).
  vec2 hm = vec2(u_org.z + float(i), u_org.w + float(j)) + vec2(0.0);
  float far = clamp(hm.y / max(1.0, rim), 0.0, 1.0);
  float base = u_haze.x * pow(far, 1.5);
  float rh = sqrt((hm.x / rimX) * (hm.x / rimX) + hm.y * hm.y);
  float bt = clamp((rh / rim - u_haze.z) / (1.0 - u_haze.z), 0.0, 1.0);
  float mixv = base + (u_haze.y - base) * (bt * bt * (3.0 - 2.0 * bt));
  int step = int(floor(clamp(mixv, 0.0, 1.0) * u_steps + 0.5));
  int key = (step * 5 + kind) * 2 + alt;
  // Its corners far left, far right, near right, near left: NW, NE, SE, SW turned by the quarter the camera faces most nearly.
  int qa = u_cr.z;
  vec2 q0 = g[qa & 3];
  vec2 q1 = g[(qa + 1) & 3];
  vec2 q2 = g[(qa + 2) & 3];
  vec2 q3 = g[(qa + 3) & 3];
  bool small = q3.y - q0.y < u_haze.w;
  if (!face && small) {
    gl_Position = OUT;
    v_col = vec4(0.0);
    return;
  }
  vec2 p = e == 0 ? q0 : e == 1 ? q1 : e == 2 ? q2 : q3;
  if (face) {
    vec2 ctr = (q0 + q1 + q2 + q3) / 4.0;
    float s = small ? 0.0 : u_cam3.w;
    vec2 d = ctr - p;
    float len = sqrt(d.x * d.x + d.y * d.y);
    float t = min(0.45, s / (len > 0.0 ? len : 1.0));
    p = p + d * t;
  }
  v_col = texelFetch(u_cols, ivec2(key, face ? 1 : 0), 0);
  vec2 X = vec2(u_m.x * p.x + u_m.z * p.y + u_mt.x, u_m.y * p.x + u_m.w * p.y + u_mt.y);
  vec2 cl = X / u_size * 2.0 - 1.0;
  gl_Position = vec4(cl.x, cl.y * u_flip, 0.0, 1.0);
}`;

const FS = `#version 300 es
precision highp float;
flat in vec4 v_col;
out vec4 o;
void main() {
  o = v_col;
}`;

type U = WebGLUniformLocation | null;

/** The ground's program, mesh and two small textures, on one WebGL 2 context (made again after a lost context: `GroundGL.make`). */
export class GroundGL {
  private prog: WebGLProgram | null = null;
  private vao: WebGLVertexArrayObject | null = null;
  private vbo: WebGLBuffer | null = null;
  private sqTex: WebGLTexture | null = null;
  private colTex: WebGLTexture | null = null;
  private u: Record<string, U> = {};
  /** The mesh's grid side (2R + 1; 0: none yet) and its vertex count. */
  private n = 0;
  private verts = 0;
  private sqUp: Uint8Array | null = null;
  private colGen = -1;
  private sqW = 0;
  private sqD = 0;

  private constructor(private readonly gl: WebGL2RenderingContext) {}

  /** The program compiled and linked, or null (it failed: render.ts draws the ground the CPU's way). */
  static make(gl: WebGL2RenderingContext): GroundGL | null {
    const g = new GroundGL(gl);
    return g.init() ? g : null;
  }

  private init(): boolean {
    const { gl } = this;
    const sh = (type: number, src: string) => {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) console.warn("town ground gl:", gl.getShaderInfoLog(s));
      return s;
    };
    const p = gl.createProgram()!;
    gl.attachShader(p, sh(gl.VERTEX_SHADER, VS));
    gl.attachShader(p, sh(gl.FRAGMENT_SHADER, FS));
    gl.bindAttribLocation(p, 0, "a_v");
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
      if (!gl.isContextLost()) console.warn("town ground gl:", gl.getProgramInfoLog(p));
      return false;
    }
    this.prog = p;
    for (const k of ["u_cam0", "u_cam1", "u_cam2", "u_cam3", "u_org", "u_cr", "u_world", "u_haze", "u_steps", "u_m", "u_mt", "u_size", "u_flip", "u_sq", "u_cols"]) this.u[k] = gl.getUniformLocation(p, k);
    gl.useProgram(p);
    gl.uniform1i(this.u.u_sq!, 2);
    gl.uniform1i(this.u.u_cols!, 3);
    this.vao = gl.createVertexArray();
    gl.bindVertexArray(this.vao);
    this.vbo = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribIPointer(0, 1, gl.UNSIGNED_INT, 4, 0);
    gl.bindVertexArray(null);
    const tex = () => {
      const t = gl.createTexture()!;
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      return t;
    };
    this.sqTex = tex();
    this.colTex = tex();
    return true;
  }

  /** The grid's mesh for side n: a square's seam (6 corners, a fan from its first: 0 1 2, 0 2 3), every square's; then the faces. */
  private mesh(n: number): void {
    const { gl } = this;
    const a = new Uint32Array(n * n * 12);
    let o = 0;
    for (let face = 0; face < 2; face++)
      for (let j = 0; j < n; j++)
        for (let i = 0; i < n; i++)
          for (const e of [0, 1, 2, 0, 2, 3]) a[o++] = i | (j << 8) | (e << 16) | (face << 18);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo);
    gl.bufferData(gl.ARRAY_BUFFER, a, gl.STATIC_DRAW);
    this.n = n;
    this.verts = a.length;
  }

  /** Draws the frame's ground into what's bound (the canvas, its stencil test already set by the painter). */
  draw(f: GroundFrame, gp: GroundPaint, w: number, h: number, flip: number): void {
    const { gl, u } = this;
    const n = 2 * f.R + 1;
    gl.useProgram(this.prog);
    gl.bindVertexArray(this.vao);
    if (n !== this.n) this.mesh(n);
    // The kinds and the sight, a byte a square: uploaded only when one changed.
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, this.sqTex);
    const sq = f.sq;
    if (!this.sqUp || this.sqW !== f.townW || this.sqD !== f.townD) {
      this.sqUp = new Uint8Array(sq.length);
      this.sqW = f.townW;
      this.sqD = f.townD;
      this.sqUp.set(sq);
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8UI, f.townW, f.townD, 0, gl.RED_INTEGER, gl.UNSIGNED_BYTE, sq);
    } else {
      const up = this.sqUp;
      let same = true;
      for (let k = 0; k < sq.length; k++)
        if (up[k] !== sq[k]) {
          same = false;
          break;
        }
      if (!same) {
        up.set(sq);
        gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
        gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, f.townW, f.townD, gl.RED_INTEGER, gl.UNSIGNED_BYTE, sq);
      }
    }
    gl.activeTexture(gl.TEXTURE3);
    gl.bindTexture(gl.TEXTURE_2D, this.colTex);
    if (this.colGen !== gp.colorsGen) {
      this.colGen = gp.colorsGen;
      // (Already premultiplied: no second premultiplying on the way up.)
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gp.keys, 2, 0, gl.RGBA, gl.UNSIGNED_BYTE, gp.colors);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    }
    // (The painter's uploads assume WebGL's default.)
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
    gl.activeTexture(gl.TEXTURE0);
    gl.uniform4f(u.u_cam0!, f.h, f.c, f.kx, f.back);
    gl.uniform4f(u.u_cam1!, f.cs, f.sn, f.F, f.cy);
    gl.uniform4f(u.u_cam2!, f.cx, f.W, f.H, f.rim);
    gl.uniform4f(u.u_cam3!, f.rimX, f.hc, f.hs, f.seamHalf);
    gl.uniform4f(u.u_org!, f.c0 - 0.5 - f.camX, f.r0 - 0.5 - f.camY, f.c0 - f.camX, f.r0 - f.camY);
    gl.uniform4i(u.u_cr!, f.c0, f.r0, f.quarter, f.cull ? 1 : 0);
    gl.uniform4i(u.u_world!, f.townW, f.townD, f.wrapEW ? 1 : 0, f.wrapNS ? 1 : 0);
    gl.uniform4f(u.u_haze!, f.hazeNear, f.bandMix, f.bandStart, f.seamMinPx);
    gl.uniform1f(u.u_steps!, f.mixSteps);
    const m = gp.m;
    gl.uniform4f(u.u_m!, m[0]!, m[1]!, m[2]!, m[3]!);
    gl.uniform2f(u.u_mt!, m[4]!, m[5]!);
    gl.uniform2f(u.u_size!, w, h);
    gl.uniform1f(u.u_flip!, flip);
    gl.drawArrays(gl.TRIANGLES, 0, this.verts);
  }
}
