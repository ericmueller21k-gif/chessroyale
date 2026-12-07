/**
 * The world engine (Dec 6, docs/decisions/2026-12-06-world-engine.md): a world (`types.ts`) drawn with Three.js. The only file that
 * imports Three.js; the town page loads it with a dynamic `import()` behind `?engine=3d`, so home and the games don't pay for it.
 *
 * What it does the standard way, where the old town renderer did it by hand each frame:
 * - a depth buffer, so nothing is sorted and nothing shows through a building;
 * - clipping at the near plane, so a wall running past the camera is cut cleanly;
 * - static geometry merged once at load into one mesh for each chunk and atlas page (`blocks.ts meshes`), culled by chunk;
 * - per frame, only the camera and the moving figures change.
 *
 * Pixel art stays crisp: every texture is sampled nearest, with no mipmaps; cut-outs are alpha-tested, never blended, so the depth
 * buffer holds for them too. Colors pass through as the art's own bytes (no color-space conversion).
 *
 * World: x east, y north, z up, in squares (Three.js doesn't mind which axis is up; the camera's matrices are set from `lens.ts`).
 */
import * as THREE from "three";
import { meshes, type MeshData } from "./blocks.ts";
import { newLens, project, projectionMatrix, toGround, worldMatrix, type Lens } from "./lens.ts";
import type { Color, Light, Page, WorldData } from "./types.ts";

/** A figure this frame: a picture on an upright rectangle facing the camera, its foot at (x, y), lifted `z`. */
export interface FigureDraw {
  x: number;
  y: number;
  z: number;
  /** Its size (squares) and where its foot is in it (0 to 1 from its left, 0 to 1 from its top). */
  w: number;
  h: number;
  ax: number;
  ay: number;
  /** Its picture: an atlas page, or a picture of its own (a canvas), and the part of it shown (0 to 1 across and down). */
  page: number;
  img: TexImageSource | null;
  u0: number;
  v0: number;
  u1: number;
  v1: number;
  /** Mirrored left to right. */
  flip: boolean;
  /** 0 to 1: how much of it shows (a fade is dithered, never blended). */
  alpha: number;
  /** Its ground shadow's radius (squares; 0: none). */
  shadow: number;
}
export const newFigure = (): FigureDraw => ({ x: 0, y: 0, z: 0, w: 1, h: 1, ax: 0.5, ay: 1, page: 0, img: null, u0: 0, v0: 0, u1: 1, v1: 1, flip: false, alpha: 1, shadow: 0 });

const rgb = (c: Color): THREE.Vector3 => new THREE.Vector3(((c >> 16) & 255) / 255, ((c >> 8) & 255) / 255, (c & 255) / 255);

/** The end of every world shader: fog toward the horizon's color by distance from the focus, then the hour's tint. */
const LIT = /* glsl */ `
uniform vec4 uTint;
uniform vec3 uFogColor;
uniform vec2 uFog;
vec3 lit(vec3 c, float dist) {
  c = mix(c, uFogColor, smoothstep(uFog.x, uFog.y, dist));
  return mix(c, uTint.rgb, uTint.a);
}
float dither4(vec2 p) {
  vec2 q = floor(mod(p, 4.0));
  float i = q.x + q.y * 4.0;
  return (mod(i * 7.0 + floor(i / 4.0) * 5.0, 16.0) + 0.5) / 16.0;
}
// A thing standing far off thins out over the fog's last stretch and is gone past it (dithered: no blending), so its top never
// stands as a fog-colored shape against the sky above the horizon.
bool gone(float dist) {
  float f = (dist - mix(uFog.x, uFog.y, 0.7)) / max(0.3 * (uFog.y - uFog.x), 1e-4);
  return f > dither4(gl_FragCoord.xy);
}
`;

const BLOCK_VS = /* glsl */ `
attribute vec4 aColor;
attribute vec4 aFill;
uniform vec3 uFocus;
uniform vec4 uCut;
varying vec2 vUv;
varying vec4 vColor;
varying vec4 vFill;
varying float vDist;
varying float vCut;
void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vUv = uv;
  vColor = aColor;
  vFill = aFill;
  vDist = length(wp.xy - uFocus.xy);
  vCut = dot(wp.xy, uCut.xy) + uCut.w;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;
/**
 * A block's faces. `aColor.a`: 1 is a plain face in `aColor.rgb`; less is a textured one shaded by `aColor.rgb`, and (a roof) how
 * much snow lies on it. A filled block's faces seen from behind (its inside) are its fill color: cut open, it reads as solid.
 */
const BLOCK_FS = /* glsl */ `
uniform sampler2D map;
uniform vec4 uSnow;
varying vec2 vUv;
varying vec4 vColor;
varying vec4 vFill;
varying float vCut;
varying float vDist;
${LIT}
void main() {
  if (vCut < 0.0 || gone(vDist)) discard;
  vec3 c;
  if (vColor.a > 0.9) c = vColor.rgb;
  else {
    vec4 t = texture2D(map, vUv);
    if (t.a < 0.5) discard;
    c = t.rgb * vColor.rgb;
    c = mix(c, uSnow.rgb, uSnow.a * vColor.a * 1.25);
  }
  if (!gl_FrontFacing && vFill.a > 0.5) c = vFill.rgb;
  gl_FragColor = vec4(lit(c, vDist), 1.0);
}
`;

/** A sprite's corner: out from its foot across the camera's right (or its own fixed way) and up. */
const SPRITE_VS = /* glsl */ `
attribute vec2 aCorner;
attribute vec2 aDir;
attribute vec4 aColor;
uniform vec3 uFocus;
uniform vec4 uCut;
uniform vec2 uRight;
varying vec2 vUv;
varying float vAlpha;
varying float vDist;
void main() {
  vec4 base = modelMatrix * vec4(position, 1.0);
  bool turns = aDir.x == 0.0 && aDir.y == 0.0;
  vec2 d = turns ? uRight : aDir;
  vec3 wp = base.xyz + vec3(d * aCorner.x, aCorner.y);
  vUv = uv;
  vAlpha = aColor.a;
  vDist = length(base.xy - uFocus.xy);
  gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
  // (Between the camera and the focus, and marked to be left out there: off the screen, whole.)
  if (aColor.r > 0.5 && dot(base.xy, uCut.xy) + uCut.w < 0.0) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
}
`;
/** (A fade is dithered against a 4 x 4 pattern: no blending, so no sorting, and the depth buffer holds.) */
const SPRITE_FS = /* glsl */ `
uniform sampler2D map;
varying vec2 vUv;
varying float vAlpha;
varying float vDist;
${LIT}
void main() {
  vec4 t = texture2D(map, vUv);
  if (t.a < 0.5 || gone(vDist)) discard;
  #ifdef FADES
  if (vAlpha < dither4(gl_FragCoord.xy)) discard;
  #endif
  gl_FragColor = vec4(lit(t.rgb, vDist), 1.0);
}
`;
/** A light: its picture added over the world, as strong as the hour's lights. */
const GLOW_FS = /* glsl */ `
uniform sampler2D map;
uniform float uGlow;
uniform vec2 uFog;
varying vec2 vUv;
varying float vDist;
void main() {
  vec4 t = texture2D(map, vUv);
  float k = uGlow * (1.0 - smoothstep(uFog.x, uFog.y, vDist));
  gl_FragColor = vec4(t.rgb * t.a * k, 1.0);
}
`;
/** (The block shader's varyings a glow doesn't use are left out: its own small vertex shader.) */
const GLOW_VS = /* glsl */ `
uniform vec3 uFocus;
varying vec2 vUv;
varying float vDist;
void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vUv = uv;
  vDist = length(wp.xy - uFocus.xy);
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

/** The ground: each square's color from its kind (a byte a square), light and dark like a board, a seam between squares. */
const GROUND_VS = /* glsl */ `
varying vec2 vAt;
void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vAt = wp.xy;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;
const GROUND_FS = /* glsl */ `
uniform sampler2D uKinds;
uniform vec2 uSize;
uniform vec3 uLight[8];
uniform vec3 uDark[8];
uniform float uSeam[8];
uniform vec3 uBeyond;
uniform float uSeamPx;
uniform float uWrap;
uniform vec3 uFocus;
varying vec2 vAt;
${LIT}
void main() {
  vec2 p = vAt + 0.5;
  vec2 sq = floor(p);
  vec3 c = uBeyond;
  float cx = uWrap > 0.5 ? mod(sq.x, uSize.x) : sq.x;
  if (sq.y >= 0.0 && sq.y < uSize.y && cx >= 0.0 && cx < uSize.x) {
    int k = int(texture2D(uKinds, (vec2(cx, sq.y) + 0.5) / uSize).r * 255.0 + 0.5);
    float alt = mod(cx + sq.y, 2.0);
    vec3 face = uLight[0];
    float seam = 1.0;
    for (int i = 0; i < 8; i++) if (i == k) { face = alt < 0.5 ? uLight[i] : uDark[i]; seam = uSeam[i]; }
    // The seam: a line of uSeamPx on screen along each square's edge, gone where the squares are small.
    vec2 f = fract(p);
    vec2 w = fwidth(p);
    vec2 e = min(f, 1.0 - f) / max(w, vec2(1e-6));
    float line = 1.0 - smoothstep(uSeamPx - 0.5, uSeamPx + 0.5, min(e.x, e.y));
    line *= smoothstep(6.0, 14.0, 1.0 / max(max(w.x, w.y), 1e-6));
    c = face * mix(1.0, seam, line);
  }
  // (Its distance worked out here: the ground is one big rectangle, and a distance doesn't interpolate across it.)
  gl_FragColor = vec4(lit(c, length(vAt - uFocus.xy)), 1.0);
}
`;

/** The sky: its colors from the top of the box down to the horizon's line; the horizon's own color below it. */
const SKY_VS = /* glsl */ `
void main() {
  gl_Position = vec4(position.xy, 1.0, 1.0);
}
`;
const SKY_FS = /* glsl */ `
uniform vec3 uSky[5];
uniform float uStops[5];
uniform vec4 uTint;
uniform vec2 uHorizon;
void main() {
  float t = clamp((uHorizon.y - gl_FragCoord.y) / max(uHorizon.x, 1.0), 0.0, 1.0);
  vec3 c = uSky[4];
  for (int i = 0; i < 4; i++) if (t >= uStops[i] && t <= uStops[i + 1]) c = mix(uSky[i], uSky[i + 1], (t - uStops[i]) / max(uStops[i + 1] - uStops[i], 1e-4));
  gl_FragColor = vec4(mix(c, uTint.rgb, uTint.a), 1.0);
}
`;

/** The figures' ground shadows: a soft dark round on the ground. */
const SHADOW_VS = /* glsl */ `
attribute vec2 aCorner;
attribute vec4 aColor;
varying vec2 vAt;
varying float vAlpha;
void main() {
  vAt = aCorner;
  vAlpha = aColor.a;
  gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.0);
}
`;
const SHADOW_FS = /* glsl */ `
varying vec2 vAt;
varying float vAlpha;
void main() {
  float r = length(vAt);
  gl_FragColor = vec4(0.0, 0.0, 0.0, vAlpha * (1.0 - smoothstep(0.55, 1.0, r)));
}
`;

/**
 * Snow: one set of points, moved wholly in the vertex shader (a seed a flake; the time is the only number a frame). The flakes
 * fill a box that follows the camera: one leaving a side comes in at the other.
 */
const SNOW_VS = /* glsl */ `
attribute vec4 aSeed;
uniform float uTime;
uniform vec3 uAt;
uniform vec3 uBox;
uniform vec4 uFall;
uniform vec3 uSize;
varying float vA;
void main() {
  vec3 p = aSeed.xyz * uBox;
  float sp = mix(uFall.x, uFall.y, aSeed.w);
  p.z -= uTime * sp;
  p.x += uTime * uFall.z + sin(uTime * 1.57 + aSeed.w * 40.0) * uFall.w;
  p.y += cos(uTime * 1.1 + aSeed.x * 40.0) * uFall.w;
  vec3 lo = uAt - 0.5 * uBox;
  p = mod(p - lo, uBox) + lo;
  p.z = mod(p.z, uBox.z);
  vec4 mv = viewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  float s = mix(0.6, 1.4, fract(aSeed.w * 7.0));
  gl_PointSize = clamp(uSize.x * s / max(-mv.z, 0.3), uSize.y, uSize.z);
  vA = mix(0.5, 0.95, fract(aSeed.w * 13.0));
}
`;
const SNOW_FS = /* glsl */ `
uniform vec3 uColor;
varying float vA;
void main() {
  float r = length(gl_PointCoord - 0.5) * 2.0;
  if (r > 1.0) discard;
  gl_FragColor = vec4(uColor, vA * (1.0 - smoothstep(0.5, 1.0, r)));
}
`;

/** The figures of one texture: one mesh, written again each frame. */
class Batch {
  static readonly CAP = 96;
  readonly geo = new THREE.BufferGeometry();
  readonly mesh: THREE.Mesh;
  private readonly position = new Float32Array(Batch.CAP * 12);
  private readonly corner = new Float32Array(Batch.CAP * 8);
  private readonly uv = new Float32Array(Batch.CAP * 8);
  private readonly color = new Uint8Array(Batch.CAP * 16);
  n = 0;
  constructor(material: THREE.Material, order: number) {
    const idx = new Uint16Array(Batch.CAP * 6);
    for (let i = 0; i < Batch.CAP; i++) idx.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3], i * 6);
    const dyn = (a: THREE.BufferAttribute) => a.setUsage(THREE.DynamicDrawUsage);
    this.geo.setAttribute("position", dyn(new THREE.BufferAttribute(this.position, 3)));
    this.geo.setAttribute("aCorner", dyn(new THREE.BufferAttribute(this.corner, 2)));
    this.geo.setAttribute("aDir", new THREE.BufferAttribute(new Float32Array(Batch.CAP * 8), 2));
    this.geo.setAttribute("uv", dyn(new THREE.BufferAttribute(this.uv, 2)));
    this.geo.setAttribute("aColor", dyn(new THREE.BufferAttribute(this.color, 4, true)));
    this.geo.setIndex(new THREE.BufferAttribute(idx, 1));
    this.mesh = new THREE.Mesh(this.geo, material);
    this.mesh.frustumCulled = false;
    this.mesh.matrixAutoUpdate = false;
    this.mesh.renderOrder = order;
  }
  /** A rectangle standing at (x, y, z): corners x0..x1 across and z0..z1 up from it, texture u0..u1, v0 (top)..v1. */
  add(x: number, y: number, z: number, x0: number, x1: number, z0: number, z1: number, u0: number, v0: number, u1: number, v1: number, alpha: number): void {
    if (this.n >= Batch.CAP) return;
    const i = this.n++;
    const P = this.position;
    const C = this.corner;
    const U = this.uv;
    const K = this.color;
    for (let k = 0; k < 4; k++) {
      P[i * 12 + k * 3] = x;
      P[i * 12 + k * 3 + 1] = y;
      P[i * 12 + k * 3 + 2] = z;
      C[i * 8 + k * 2] = k === 0 || k === 3 ? x0 : x1;
      C[i * 8 + k * 2 + 1] = k < 2 ? z0 : z1;
      U[i * 8 + k * 2] = k === 0 || k === 3 ? u0 : u1;
      U[i * 8 + k * 2 + 1] = k < 2 ? v1 : v0;
      K[i * 16 + k * 4 + 3] = Math.round(alpha * 255);
    }
  }
  /** (Shadows) A flat rectangle on the ground round (x, y): its corners written out. */
  addFlat(x: number, y: number, z: number, rx: number, ry: number, alpha: number): void {
    if (this.n >= Batch.CAP) return;
    const i = this.n++;
    const P = this.position;
    const C = this.corner;
    const K = this.color;
    for (let k = 0; k < 4; k++) {
      const sx = k === 0 || k === 3 ? -1 : 1;
      const sy = k < 2 ? -1 : 1;
      P[i * 12 + k * 3] = x + sx * rx;
      P[i * 12 + k * 3 + 1] = y + sy * ry;
      P[i * 12 + k * 3 + 2] = z;
      C[i * 8 + k * 2] = sx;
      C[i * 8 + k * 2 + 1] = sy;
      K[i * 16 + k * 4 + 3] = Math.round(alpha * 255);
    }
  }
  end(): void {
    this.mesh.visible = this.n > 0;
    if (!this.n) return;
    this.geo.setDrawRange(0, this.n * 6);
    for (const k of ["position", "aCorner", "uv", "aColor"]) (this.geo.getAttribute(k) as THREE.BufferAttribute).needsUpdate = true;
  }
}

export class Engine {
  /** The camera: set it (`lens.ts setLens`) before each `draw`. */
  readonly lens: Lens = newLens();
  /**
   * The cut: blocks (and the sprites marked `cut`) are left out nearer the camera than this many squares behind the focus, along the
   * way the camera faces. Null: no cut but the camera's own near plane.
   */
  cut: number | null = null;
  /** The same for the sprites marked `cut` (a tree in front of you). */
  cutSprites: number | null = null;
  readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.Camera();
  private readonly textures: THREE.Texture[];
  private readonly own = new WeakMap<object, THREE.Texture>();
  private readonly copies: { k: number; group: THREE.Group }[] = [];
  private readonly batches = new Map<THREE.Texture, Batch>();
  private readonly shadows: Batch;
  private readonly figureMats = new Map<THREE.Texture, THREE.ShaderMaterial>();
  private snow: THREE.Points | null = null;
  private readonly disposables: { dispose(): void }[] = [];
  private W = 1;
  private H = 1;
  private DPR = 1;
  private time = 0;
  /** What every material reads: set once a frame. */
  private readonly u = {
    uFocus: { value: new THREE.Vector3() },
    uCut: { value: new THREE.Vector4(0, 0, 0, 1) },
    uCutS: { value: new THREE.Vector4(0, 0, 0, 1) },
    uRight: { value: new THREE.Vector2(1, 0) },
    uTint: { value: new THREE.Vector4(0, 0, 0, 0) },
    uFogColor: { value: new THREE.Vector3(1, 1, 1) },
    uFog: { value: new THREE.Vector2(1e6, 2e6) },
    uGlow: { value: 0 },
    uSnow: { value: new THREE.Vector4(1, 1, 1, 0) },
  };
  private readonly skyU = {
    uSky: { value: [0, 1, 2, 3, 4].map(() => new THREE.Vector3(0.5, 0.7, 1)) },
    uStops: { value: [0, 0.3, 0.6, 0.85, 1] },
    uTint: this.u.uTint,
    uHorizon: { value: new THREE.Vector2(1, 1) },
  };
  private readonly groundU: Record<string, THREE.IUniform>;

  constructor(
    canvas: HTMLCanvasElement,
    readonly world: WorldData,
    pages: readonly Page[],
    built: readonly MeshData[] = meshes(world, pages),
  ) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, stencil: false, powerPreference: "high-performance" });
    this.renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
    this.renderer.autoClear = true;
    this.renderer.sortObjects = true;
    this.camera.matrixAutoUpdate = false;
    this.textures = pages.map((p) => this.textureOf(p.img));

    // The sky, behind everything.
    {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
      const mat = new THREE.ShaderMaterial({ vertexShader: SKY_VS, fragmentShader: SKY_FS, uniforms: this.skyU, depthTest: false, depthWrite: false });
      const m = new THREE.Mesh(geo, mat);
      m.frustumCulled = false;
      m.renderOrder = -10;
      this.scene.add(m);
      this.disposables.push(geo, mat);
    }

    // The ground: one rectangle, three worlds wide where it wraps, a margin past its north and south edges.
    const g = world.ground;
    {
      const kinds = new THREE.DataTexture(new Uint8Array(g.kind), g.w, g.d, THREE.RedFormat, THREE.UnsignedByteType);
      kinds.magFilter = kinds.minFilter = THREE.NearestFilter;
      kinds.needsUpdate = true;
      const pad = (n: number, f: (i: number) => THREE.Vector3) => Array.from({ length: 8 }, (_, i) => f(Math.min(i, n - 1)));
      this.groundU = {
        ...this.lit(),
        uKinds: { value: kinds },
        uSize: { value: new THREE.Vector2(g.w, g.d) },
        uLight: { value: pad(g.colors.length, (i) => rgb(g.colors[i]!.light)) },
        uDark: { value: pad(g.colors.length, (i) => rgb(g.colors[i]!.dark)) },
        uSeam: { value: Array.from({ length: 8 }, (_, i) => g.colors[Math.min(i, g.colors.length - 1)]!.seam) },
        uBeyond: { value: rgb(g.beyond) },
        uSeamPx: { value: 1 },
        uWrap: { value: g.wrapX ? 1 : 0 },
      };
      const x0 = g.wrapX ? -g.w - 0.5 : -40.5;
      const x1 = g.wrapX ? 2 * g.w - 0.5 : g.w + 39.5;
      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array([x0, -40.5, 0, x1, -40.5, 0, x1, g.d + 39.5, 0, x0, g.d + 39.5, 0]), 3));
      geo.setIndex([0, 1, 2, 0, 2, 3]);
      const mat = new THREE.ShaderMaterial({ vertexShader: GROUND_VS, fragmentShader: GROUND_FS, uniforms: this.groundU });
      const m = new THREE.Mesh(geo, mat);
      m.frustumCulled = false;
      m.matrixAutoUpdate = false;
      m.renderOrder = 0;
      this.scene.add(m);
      this.disposables.push(geo, mat, kinds);
    }

    // The static world: a mesh a chunk and page; where the ground wraps, three copies of it side by side (the same geometry).
    const mats = new Map<string, THREE.ShaderMaterial>();
    const matOf = (kind: MeshData["kind"], page: number): THREE.ShaderMaterial => {
      const key = `${kind}|${page}`;
      let m = mats.get(key);
      if (!m) {
        const map = { value: this.textures[page] ?? null };
        if (kind === "block") m = new THREE.ShaderMaterial({ vertexShader: BLOCK_VS, fragmentShader: BLOCK_FS, uniforms: { ...this.lit(), map, uCut: this.u.uCut, uSnow: this.u.uSnow }, side: THREE.DoubleSide });
        else if (kind === "sprite") m = new THREE.ShaderMaterial({ vertexShader: SPRITE_VS, fragmentShader: SPRITE_FS, uniforms: { ...this.lit(), map, uCut: this.u.uCutS, uRight: this.u.uRight }, side: THREE.DoubleSide });
        else {
          const glow = { map, uGlow: this.u.uGlow, uFog: this.u.uFog, uFocus: this.u.uFocus, uCut: this.u.uCutS, uRight: this.u.uRight };
          m = new THREE.ShaderMaterial({ vertexShader: kind === "glow" ? GLOW_VS : SPRITE_VS, fragmentShader: GLOW_FS, uniforms: glow, side: THREE.DoubleSide, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor });
        }
        mats.set(key, m);
        this.disposables.push(m);
      }
      return m;
    };
    const order = { block: 1, sprite: 3, glow: 10, spriteGlow: 11 } as const;
    const geos = built.map((d) => {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.BufferAttribute(d.position, 3));
      geo.setAttribute("uv", new THREE.BufferAttribute(d.uv, 2));
      geo.setAttribute("aColor", new THREE.BufferAttribute(d.color, 4, true));
      if (d.kind === "block") geo.setAttribute("aFill", new THREE.BufferAttribute(d.fill, 4, true));
      if (d.kind === "sprite" || d.kind === "spriteGlow") {
        geo.setAttribute("aCorner", new THREE.BufferAttribute(d.corner, 2));
        geo.setAttribute("aDir", new THREE.BufferAttribute(d.dir, 2));
      }
      geo.setIndex(new THREE.BufferAttribute(d.position.length / 3 > 65535 ? d.index : new Uint16Array(d.index), 1));
      geo.computeBoundingSphere();
      // (A sprite's corners all stand at its foot: its bounds grow by its size.)
      if (d.kind === "sprite" || d.kind === "spriteGlow") geo.boundingSphere!.radius += d.reach * 1.5;
      this.disposables.push(geo);
      return geo;
    });
    for (const k of g.wrapX ? [-1, 0, 1] : [0]) {
      const group = new THREE.Group();
      group.position.x = k * g.w;
      group.updateMatrix();
      group.matrixAutoUpdate = false;
      built.forEach((d, i) => {
        const m = new THREE.Mesh(geos[i]!, matOf(d.kind, d.page));
        m.matrixAutoUpdate = false;
        m.renderOrder = order[d.kind];
        group.add(m);
      });
      group.updateMatrixWorld(true);
      this.scene.add(group);
      this.copies.push({ k, group });
    }
    this.scene.matrixWorldAutoUpdate = false;

    // The figures' shadows.
    {
      const mat = new THREE.ShaderMaterial({ vertexShader: SHADOW_VS, fragmentShader: SHADOW_FS, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor });
      this.shadows = new Batch(mat, 2);
      this.scene.add(this.shadows.mesh);
      this.disposables.push(mat, this.shadows.geo);
    }
  }

  private lit(): Record<string, THREE.IUniform> {
    return { uFocus: this.u.uFocus, uTint: this.u.uTint, uFogColor: this.u.uFogColor, uFog: this.u.uFog };
  }

  /** A texture of pixel art: sampled nearest, no mipmaps, its bytes as they are. */
  private textureOf(img: TexImageSource): THREE.Texture {
    const t = new THREE.Texture(img as HTMLCanvasElement);
    t.magFilter = t.minFilter = THREE.NearestFilter;
    t.generateMipmaps = false;
    t.flipY = false;
    t.premultiplyAlpha = false;
    t.colorSpace = THREE.NoColorSpace;
    t.needsUpdate = true;
    this.disposables.push(t);
    return t;
  }

  /** A picture of the game's own (a canvas: a pawn, an outfit) as a texture, made once; `again`: its pixels changed. */
  private ownTexture(img: TexImageSource, again = false): THREE.Texture {
    let t = this.own.get(img as object);
    if (!t) this.own.set(img as object, (t = this.textureOf(img)));
    else if (again) t.needsUpdate = true;
    return t;
  }
  /** (The game changed a picture of its own: uploaded again before the next frame.) */
  touch(img: TexImageSource): void {
    this.ownTexture(img, true);
  }

  resize(W: number, H: number, DPR: number): void {
    this.W = W;
    this.H = H;
    this.DPR = DPR;
    this.renderer.setPixelRatio(DPR);
    this.renderer.setSize(W, H, false);
  }

  /** The hour's look: the sky's colors, the tint, the fog, how strongly the lights shine. */
  setLight(l: Light): void {
    l.sky.forEach((c, i) => i < 5 && this.skyU.uSky.value[i]!.copy(rgb(c)));
    l.stops.forEach((s, i) => i < 5 && (this.skyU.uStops.value[i] = s));
    const t = rgb(l.tint);
    this.u.uTint.value.set(t.x, t.y, t.z, l.tintA);
    this.u.uFogColor.value.copy(rgb(l.sky[l.sky.length - 1]!));
    this.u.uFog.value.set(l.fogNear, l.fogFar);
    this.u.uGlow.value = l.glow;
  }

  /** The ground's colors again (snow lying, or gone). */
  setGround(colors: WorldData["ground"]["colors"], beyond: Color): void {
    const n = colors.length;
    for (let i = 0; i < 8; i++) {
      const c = colors[Math.min(i, n - 1)]!;
      (this.groundU.uLight!.value as THREE.Vector3[])[i]!.copy(rgb(c.light));
      (this.groundU.uDark!.value as THREE.Vector3[])[i]!.copy(rgb(c.dark));
      (this.groundU.uSeam!.value as number[])[i] = c.seam;
    }
    (this.groundU.uBeyond!.value as THREE.Vector3).copy(rgb(beyond));
  }

  /**
   * Snow falling (`flakes` of them in a box round the camera; 0: none) and lying on the roofs (`cover`, 0 to 1, in `color`).
   * The flakes fall `fall[0]` to `fall[1]` squares a second.
   */
  setSnow(flakes: number, color: Color = 0xf4f8fc, cover = 0, fall: readonly [number, number] = [0.5, 1.2]): void {
    const c = rgb(color);
    this.u.uSnow.value.set(c.x, c.y, c.z, cover);
    if (this.snow) {
      this.scene.remove(this.snow);
      this.snow.geometry.dispose();
      (this.snow.material as THREE.Material).dispose();
      this.snow = null;
    }
    if (flakes <= 0) return;
    const seed = new Float32Array(flakes * 4);
    // (A fixed sequence: the same snowfall every visit.)
    let s = 20261206;
    const rnd = () => ((s = (Math.imul(s, 1664525) + 1013904223) | 0) >>> 0) / 4294967296;
    for (let i = 0; i < seed.length; i++) seed[i] = rnd();
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(flakes * 3), 3));
    geo.setAttribute("aSeed", new THREE.BufferAttribute(seed, 4));
    const mat = new THREE.ShaderMaterial({
      vertexShader: SNOW_VS,
      fragmentShader: SNOW_FS,
      uniforms: { uTime: { value: 0 }, uAt: { value: new THREE.Vector3() }, uBox: { value: new THREE.Vector3(18, 18, 9) }, uFall: { value: new THREE.Vector4(fall[0], fall[1], 0.12, 0.15) }, uSize: { value: new THREE.Vector3(1, 1, 4) }, uColor: { value: c } },
      transparent: true,
      depthWrite: false,
    });
    this.snow = new THREE.Points(geo, mat);
    this.snow.frustumCulled = false;
    this.snow.renderOrder = 20;
    this.scene.add(this.snow);
  }
  /** (Tests) How many flakes fall. */
  get flakes(): number {
    return this.snow ? this.snow.geometry.getAttribute("aSeed").count : 0;
  }

  /** The figures: `begin`, then `figure` for each, then `draw`. */
  begin(): void {
    for (const b of this.batches.values()) b.n = 0;
    this.shadows.n = 0;
  }
  figure(f: FigureDraw): void {
    if (f.alpha <= 0.004) return;
    const tex = f.img ? this.ownTexture(f.img) : this.textures[f.page];
    if (!tex) return;
    let b = this.batches.get(tex);
    if (!b) {
      let mat = this.figureMats.get(tex);
      if (!mat) {
        mat = new THREE.ShaderMaterial({ vertexShader: SPRITE_VS, fragmentShader: SPRITE_FS, defines: { FADES: 1 }, uniforms: { ...this.lit(), map: { value: tex }, uCut: this.u.uCutS, uRight: this.u.uRight }, side: THREE.DoubleSide });
        this.figureMats.set(tex, mat);
        this.disposables.push(mat);
      }
      b = new Batch(mat, 4);
      this.batches.set(tex, b);
      this.scene.add(b.mesh);
      this.disposables.push(b.geo);
    }
    // (Where the ground wraps: the copy of it nearest the focus.)
    const g = this.world.ground;
    let x = f.x;
    if (g.wrapX) x = this.lens.x + ((((f.x - this.lens.x + g.w / 2) % g.w) + g.w) % g.w) - g.w / 2;
    const x0 = -f.ax * f.w;
    const z1 = f.ay * f.h;
    b.add(x, f.y, f.z, x0, x0 + f.w, z1 - f.h, z1, f.flip ? f.u1 : f.u0, f.v0, f.flip ? f.u0 : f.u1, f.v1, f.alpha);
    if (f.shadow > 0) this.shadows.addFlat(x, f.y, 0.012, f.shadow, f.shadow * 0.62, 0.22 * f.alpha);
  }

  /** Draws the frame: the camera as `lens` has it, the figures given since `begin`. `dt`: seconds since the last. */
  draw(dt = 0): void {
    const l = this.lens;
    this.time += dt;
    const m: number[] = SCRATCH;
    worldMatrix(l, m);
    this.camera.matrix.fromArray(m);
    this.camera.matrixWorld.fromArray(m);
    this.camera.matrixWorldInverse.copy(this.camera.matrixWorld).invert();
    projectionMatrix(l, m);
    this.camera.projectionMatrix.fromArray(m);
    this.camera.projectionMatrixInverse.copy(this.camera.projectionMatrix).invert();
    this.u.uFocus.value.set(l.x, l.y, 0);
    this.u.uRight.value.set(l.right[0]!, l.right[1]!);
    // (The way the camera faces along the ground.)
    const fl = Math.hypot(l.fwd[0]!, l.fwd[1]!) || 1;
    const ax = l.fwd[0]! / fl;
    const ay = l.fwd[1]! / fl;
    const plane = (u: THREE.Vector4, back: number | null) => (back === null ? u.set(0, 0, 0, 1) : u.set(ax, ay, 0, -((l.x - ax * back) * ax + (l.y - ay * back) * ay)));
    plane(this.u.uCut.value, this.cut);
    plane(this.u.uCutS.value, this.cutSprites);
    // The sky's line: where a level ray lands on the screen (device px, from the bottom).
    const hy = l.cy - l.F * Math.tan((l.pitch * Math.PI) / 180);
    this.skyU.uHorizon.value.set(Math.max(1, hy) * this.DPR, this.H * this.DPR);
    (this.groundU.uSeamPx!.value as number) = 0.5 * this.DPR;
    // Where the ground wraps: only the copies of the world the camera can reach.
    const g = this.world.ground;
    const reach = this.u.uFog.value.y + l.back + 4;
    for (const c of this.copies) c.group.visible = c.k * g.w - 0.5 < l.pos[0]! + reach && (c.k + 1) * g.w - 0.5 > l.pos[0]! - reach;
    for (const b of this.batches.values()) b.end();
    this.shadows.end();
    if (this.snow) {
      const su = (this.snow.material as THREE.ShaderMaterial).uniforms;
      su.uTime!.value = this.time;
      (su.uAt!.value as THREE.Vector3).set(l.x, l.y, 0);
      (su.uSize!.value as THREE.Vector3).set(0.05 * l.F * this.DPR, 1.4 * this.DPR, 4.5 * this.DPR);
    }
    this.renderer.render(this.scene, this.camera);
  }

  /** A world point on the screen (CSS px). False: behind the camera. */
  project(x: number, y: number, z: number, out: { x: number; y: number; depth: number; k: number }): boolean {
    const g = this.world.ground;
    if (g.wrapX) x = this.lens.x + ((((x - this.lens.x + g.w / 2) % g.w) + g.w) % g.w) - g.w / 2;
    return project(this.lens, x, y, z, out);
  }
  /** The ground point under a screen point (CSS px). False: the sky. */
  ground(sx: number, sy: number, out: { x: number; y: number }): boolean {
    return toGround(this.lens, sx, sy, 0, out);
  }

  /** What the last frame cost the GPU's driver: draw calls and triangles. */
  stats(): { calls: number; triangles: number; meshes: number } {
    const r = this.renderer.info.render;
    return { calls: r.calls, triangles: r.triangles, meshes: this.copies.reduce((n, c) => n + c.group.children.length, 0) };
  }

  /** (Tests) The frame's pixels, RGBA, rows from the top, one for each CSS pixel asked for: drawn again and read at once. */
  pixels(x: number, y: number, w: number, h: number): Uint8ClampedArray<ArrayBuffer> {
    this.draw(0);
    const gl = this.renderer.getContext();
    const d = this.DPR;
    const wd = Math.max(1, Math.round(w * d));
    const hd = Math.max(1, Math.round(h * d));
    const buf = new Uint8Array(new ArrayBuffer(wd * hd * 4));
    gl.readPixels(Math.round(x * d), Math.round(this.H * d) - Math.round(y * d) - hd, wd, hd, gl.RGBA, gl.UNSIGNED_BYTE, buf);
    const out = new Uint8ClampedArray(new ArrayBuffer(w * h * 4));
    for (let j = 0; j < h; j++)
      for (let i = 0; i < w; i++) {
        const k = ((hd - 1 - Math.min(hd - 1, Math.round(j * d))) * wd + Math.min(wd - 1, Math.round(i * d))) * 4;
        out.set(buf.subarray(k, k + 4), (j * w + i) * 4);
      }
    return out;
  }

  dispose(): void {
    this.setSnow(0);
    for (const d of this.disposables) d.dispose();
    this.renderer.dispose();
  }
}
const SCRATCH: number[] = new Array<number>(16).fill(0);
