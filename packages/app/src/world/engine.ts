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
import { GlPen } from "./pen.ts";
import { SHARP_DOWN } from "../town/sharp.ts";
import { AVERAGED } from "./averaged.ts";
import * as THREE from "three";
import { meshes, packAtlas, type Anim, type Atlas, type MeshData } from "./blocks.ts";
import { bakePools, lampsOf } from "./lightmap.ts";
import { newLens, project, projectionMatrix, toGround, worldMatrix, type Lens } from "./lens.ts";
import { NO_LOOK, type Color, type Light, type Look, type P3, type Page, type Pic, type Sprite, type WorldData } from "./types.ts";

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
  /** Its picture: one of the atlas's, or (null) a picture of its own (a canvas) and the part of it shown (0 to 1 across and down). */
  pic: Pic | null;
  img: TexImageSource | null;
  u0: number;
  v0: number;
  u1: number;
  v1: number;
  /** Mirrored left to right. */
  flip: boolean;
  /** 0 to 1: how much of it shows (a fade is dithered, never blended). */
  alpha: number;
  /**
   * (A smooth picture) How much nearer the camera it's ordered than its foot (squares): a picture drawn over another on the same spot
   * (an item's loop frame over its pawn's still) is given a hair, so it always comes after it.
   */
  over: number;
  /** (A picture of its own) Made bigger than it shows, from smooth shapes (your pawn: town/you-figure.ts `yourPx`): each pixel of the
   *  screen is the average of the picture under it, never the nearest of its pixels (SPRITE_FS). Not for pixel art. */
  shrunk?: boolean;
}
/** A sprite of the game's own picture (`Engine.sprites`). */
export interface OwnSprite {
  x: number;
  y: number;
  z: number;
  w: number;
  h: number;
  u0: number;
  v0: number;
  u1: number;
  v1: number;
  ox?: number;
}
/** A set of the game's own sprites: `put` moves slot `i` (null: takes it away). */
export interface SpriteSet {
  put(i: number, q: OwnSprite | null): void;
  /** Drawn in the last frame: a set off the screen needn't be written (it catches up when it's back: `OwnSet`). */
  readonly seen: boolean;
}
export const newFigure = (): FigureDraw => ({ x: 0, y: 0, z: 0, w: 1, h: 1, ax: 0.5, ay: 1, pic: null, img: null, u0: 0, v0: 0, u1: 1, v1: 1, flip: false, alpha: 1, over: 0 });

/**
 * A label this frame (a name tag, a home's name, a speech bubble): a picture at its own size on the screen, over everything, standing
 * at a world point. Never smaller with distance and never hidden behind the world: the game decides which show.
 */
export interface LabelDraw {
  x: number;
  y: number;
  z: number;
  img: TexImageSource;
  /** The part of the picture shown (0 to 1 across and down). */
  u0: number;
  v0: number;
  u1: number;
  v1: number;
  /** Its size on the screen (CSS px), where the world point is in it (0 to 1 from its left and its top), and a nudge (CSS px, down). */
  w: number;
  h: number;
  ax: number;
  ay: number;
  dx: number;
  dy: number;
  alpha: number;
  /** Pixel art (the "zzz"), or a plain color stretched (a one-texel picture): each texel as it is, never filtered. */
  crisp: boolean;
  /** How far what it names is (squares along the view): a nearer one's label is drawn over a farther one's; 0: over all of them. */
  depth: number;
}
export const newLabel = (img: TexImageSource): LabelDraw => ({ x: 0, y: 0, z: 0, img, u0: 0, v0: 0, u1: 1, v1: 1, w: 1, h: 1, ax: 0.5, ay: 1, dx: 0, dy: 0, alpha: 1, crisp: false, depth: 0 });

const rgb = (c: Color): THREE.Vector3 => new THREE.Vector3(((c >> 16) & 255) / 255, ((c >> 8) & 255) / 255, (c & 255) / 255);
/** A color into a vector of the engine's own (nothing made). */
const setRgb = (v: THREE.Vector3, c: Color): THREE.Vector3 => v.set(((c >> 16) & 255) / 255, ((c >> 8) & 255) / 255, (c & 255) / 255);

/** The sky's color at a height on the screen: its stops from the top of the box down to the horizon's line, the horizon's below it. */
const SKY_AT = /* glsl */ `
uniform vec3 uSky[5];
uniform float uStops[5];
uniform vec2 uHorizon;
vec3 skyAt(float y) {
  float t = clamp((uHorizon.y - y) / max(uHorizon.x, 1.0), 0.0, 1.0);
  // (At the horizon's line and below it: the horizon's own color, with nothing to look up.)
  if (t >= 1.0) return uSky[4];
  vec3 c = uSky[4];
  for (int i = 0; i < 4; i++) if (t >= uStops[i] && t <= uStops[i + 1]) c = mix(uSky[i], uSky[i + 1], (t - uStops[i]) / max(uStops[i + 1] - uStops[i], 1e-4));
  return c;
}
`;
/**
 * Where a world point goes (every vertex shader's): its foot on the ground, which may curve down away from the focus, then its
 * height, straight up the screen where heights stand parallel to it (`lens.ts`: the same numbers). It leaves how far the point's
 * foot is from the focus, for the fog: across (less, by the fog's sideways stretch) and ahead.
 */
const PLACE = /* glsl */ `
uniform vec3 uFocus;
uniform vec2 uRight;
uniform vec2 uAhead;
uniform vec4 uBend;
uniform vec4 uFogSet;
uniform vec3 uPoolSet;
varying float vDist;
varying float vAhead;
varying vec3 vPool;
vec4 toView(vec3 p) {
  // (LIT's pools: where on their picture the point's foot is, worked out here rather than per pixel; and how high up it is.)
  vPool = vec3((p.xy + 0.5) * uPoolSet.xy, p.z);
  vec2 e = p.xy - uFocus.xy;
  float across = dot(e, uRight);
  float ahead = dot(e, uAhead);
  vDist = sqrt(across * across / (uFogSet.z * uFogSet.z) + ahead * ahead);
  vAhead = ahead;
  float drop = uBend.x * (uBend.y * across * across + ahead * ahead);
  vec3 up = uBend.z > 0.5 ? vec3(0.0, 1.0, 0.0) : (viewMatrix * vec4(0.0, 0.0, 1.0, 0.0)).xyz;
  vec4 mv = viewMatrix * vec4(p.xy, -drop, 1.0);
  mv.xyz += up * p.z;
  return mv;
}
// On the screen where it stands, but in front of what's up to "nearer" squares nearer the camera than it (a sprite before the wall
// it stands against; of two figures on one spot, the later one). Never brought past the near plane: one that near the camera stays
// on the near plane, drawn, rather than cut away whole.
vec4 toClip(vec4 mv, float nearer) {
  vec4 c = projectionMatrix * mv;
  vec4 b = projectionMatrix * vec4(mv.xy, mv.z + nearer, 1.0);
  c.z = b.w > 0.0 ? max(b.z * c.w / b.w, -c.w) : -c.w;
  return c;
}
`;
/**
 * The near side (`Engine.cut`, `Engine.way`; blocks.ts `nearSide` says the same in words and numbers): nothing stands across the
 * line of sight from the camera to the focus. A block isn't drawn when it reaches the near side of the cut's line within `way`
 * squares of the line of sight: it would cover the focus or what stands right round it. Every other block is drawn whole,
 * however near the camera it stands: a row beside the way runs on to the screen's edge, and a block is never sliced. `aBox`: its
 * block's middle and half its size (blocks.ts `boundsOf`). `show`: 0 left out, 1 drawn; over the last quarter square between, the
 * block dissolves.
 */
const NEAR_SIDE = /* glsl */ `
attribute vec4 aBox;
uniform vec4 uCut;
uniform float uWay;
varying float vShow;
float show() {
  // (A block that stays: a size no camera gets past.)
  if (aBox.z > 1e5) return 1.0;
  vec2 mid = aBox.xy + modelMatrix[3].xy;
  // (Past the cut's line, all of it: it can't be in the way.)
  if (dot(mid, uCut.xy) + uCut.w - abs(aBox.z * uCut.x) - abs(aBox.w * uCut.y) >= 0.0) return 1.0;
  // (How far it stands from the line of sight, which runs across the cut's line.)
  float across = abs(dot(mid - uFocus.xy, vec2(uCut.y, -uCut.x))) - abs(aBox.z * uCut.y) - abs(aBox.w * uCut.x);
  return clamp((across - uWay) * 4.0, 0.0, 1.0);
}
`;
/**
 * The end of every world shader: the haze with distance from the focus, then the hour's tint. A thing fades into the sky's own color
 * at its height on the screen, so a far tower melts into the sky behind it; past the fog's end it's gone (thinned out over its last
 * squares, dithered: no blending).
 */
const LIT = /* glsl */ `
uniform vec4 uTint;
uniform vec4 uFogSet;
// The lights' pools (lightmap.ts): their picture; the ground's size (1 / squares) and how strongly they shine now (0: none); the
// heights a wall's light fades out between.
uniform sampler2D uPools;
uniform vec3 uPoolSet;
uniform vec2 uPoolUp;
varying float vDist;
varying float vAhead;
varying vec3 vPool;
${SKY_AT}
float dither4(vec2 p) {
  vec2 q = floor(mod(p, 4.0));
  float i = q.x + q.y * 4.0;
  return (mod(i * 7.0 + floor(i / 4.0) * 5.0, 16.0) + 0.5) / 16.0;
}
vec3 lit(vec3 c) {
  #ifdef GROUND
  // The ground: a light haze with distance ahead, then the far band's dissolve up to the fog's end.
  float base = uFogSet.w * pow(clamp(vAhead / uFogSet.y, 0.0, 1.0), 1.5);
  float f = base + (0.93 - base) * smoothstep(uFogSet.x, uFogSet.y, vDist);
  #else
  // What stands on it stays crisp up to the far band and fades into the sky there. (Most of a frame has neither.) A block is still
  // there past the fog's end, most of the way into the sky, and melts into it over PAST squares more: a great wall at the world's
  // edge is whole, never half there. A sprite is the sky's color by the fog's end.
  #ifdef PAST
  float f = 0.7 * smoothstep(uFogSet.x, uFogSet.y, vDist) + 0.3 * smoothstep(uFogSet.y, uFogSet.y + PAST, vDist);
  #else
  float f = 0.6 * smoothstep(uFogSet.x, uFogSet.y, vDist) + 0.4 * smoothstep(uFogSet.y - 0.5, uFogSet.y, vDist);
  #endif
  #endif
  vec3 own = c;
  if (f > 0.0) c = mix(c, skyAt(gl_FragCoord.y), f);
  c = mix(c, uTint.rgb, uTint.a);
  // At dusk and night a lamp's or a window's pool lights what stands in it, in its own colors over the tint (a lit patch of ground
  // keeps its checks, a lit wall its bricks): less up a wall, none in the fog, and by the room left to full brightness, so dark
  // ground takes the light and ground still bright at dusk barely changes. One texel; by day, and above the light's reach up a
  // wall, nothing is read.
  // (The ground is all at its foot: no height to fade by.)
  #ifdef GROUND
  if (uPoolSet.z > 0.0) c += (1.0 - c) * own * texture2D(uPools, vPool.xy).rgb * (uPoolSet.z * (1.0 - f));
  #else
  if (uPoolSet.z > 0.0 && vPool.z < uPoolUp.y) c += (1.0 - c) * own * texture2D(uPools, vPool.xy).rgb * (uPoolSet.z * (1.0 - f) * (1.0 - smoothstep(uPoolUp.x, uPoolUp.y, vPool.z)));
  #endif
  return c;
}
// Wholly the sky's color by now: not drawn.
bool gone() {
  #ifdef PAST
  return vDist >= uFogSet.y + PAST;
  #else
  return vDist >= uFogSet.y;
  #endif
}
`;

const BLOCK_VS = /* glsl */ `
attribute vec4 aColor;
attribute float aLayer;
varying vec2 vUv;
varying float vLayer;
varying vec4 vColor;
${PLACE}
${NEAR_SIDE}
void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vUv = uv;
  vLayer = aLayer;
  vColor = aColor;
  vShow = show();
  gl_Position = projectionMatrix * toView(wp.xyz);
  // (On the near side: off the screen, whole, so none of it is even filled.)
  if (vShow <= 0.0) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
}
`;
/**
 * A block's faces. `aColor.a`: 1 is a plain face in `aColor.rgb`; less is a textured one shaded by `aColor.rgb`, and (a roof) how
 * much snow lies on it. `aColor.b` 0: a wall with snow on its tops (a texel with a clear one up to four texels above it), only
 * while it snows. Only faces turned to the camera are drawn: a block has no inside.
 */
const BLOCK_FS = /* glsl */ `
precision highp sampler2DArray;
uniform sampler2DArray map;
uniform vec4 uSnow;
uniform vec3 uSunLit;
uniform vec3 uSunShade;
varying vec2 vUv;
varying float vLayer;
varying vec4 vColor;
varying float vShow;
${LIT}
void main() {
  if (gone() || (vShow < 1.0 && vShow < dither4(gl_FragCoord.xy))) discard;
  vec3 c;
  if (vColor.a > 0.9) c = vColor.rgb;
  else {
    vec4 t = texture(map, vec3(vUv, vLayer));
    if (t.a < 0.5) discard;
    // (Its shade, and the hour's light on its side: the sun's on a wall turned to it, the shade's on one turned away. By day both are 1.)
    c = t.rgb * vColor.r * mix(uSunShade, uSunLit, vColor.g);
    float k = uSnow.a * vColor.a * 1.25;
    if (vColor.b < 0.02 && uSnow.a > 0.0) {
      float up = 1.0 / float(textureSize(map, 0).y);
      float clear = 1.0;
      for (int i = 1; i <= 4; i++) clear = min(clear, texture(map, vec3(vUv.x, vUv.y - float(i) * up, vLayer)).a);
      if (clear < 0.5) k = min(1.0, uSnow.a * 1.1);
    }
    c = mix(c, uSnow.rgb, k);
  }
  gl_FragColor = vec4(lit(c), 1.0);
}
`;

/**
 * A light's sway (`aColor.a`: 0 steady; 128 and its phase, blocks.ts `sway`): like a flame, two slow sways out of step, never a blink
 * (the old town's `flicker`). How much of the light shows now. Wall lights (`GLOW_VS`) and a sprite's lights (`SPRITE_VS` with
 * `FLICKER`: a lamp's flame) alike.
 */
const SWAY = /* glsl */ `
uniform vec3 uFlick;
float sway(float a) {
  if (a < 0.5 || uFlick.y <= 0.0) return 1.0;
  float ph = (a * 255.0 - 128.0) * 0.0495;
  float t = uFlick.x * uFlick.z;
  return 1.0 - uFlick.y * (0.5 + 0.3 * sin(t * 6.2832 + ph) + 0.2 * sin(t * 3.7 + ph * 5.0));
}
`;
/**
 * A sprite: a rectangle that faces the camera, its corners out from its foot across the screen and up. The whole of it stands at its
 * foot's depth, a little nearer (`uNear`, and `aColor.g`: a figure's place in the frame's order, a hair at most, enough to order two
 * figures on one spot and never enough to bring one before a wall or a figure truly nearer): a wall behind its foot never cuts it,
 * and two figures on one spot never stripe through each other.
 */
const SPRITE_VS = /* glsl */ `
attribute vec2 aCorner;
attribute vec4 aColor;
attribute float aLayer;
uniform vec4 uCut;
uniform float uNear;
varying vec2 vUv;
varying float vLayer;
varying float vAlpha;
varying float vShow;
#ifdef FLICKER
${SWAY}
#endif
${PLACE}
void main() {
  vLayer = aLayer;
  vShow = 1.0;
  #ifdef FLICKER
  vShow = sway(aColor.a);
  #endif
  vec4 base = modelMatrix * vec4(position, 1.0);
  vec4 mv = toView(base.xyz);
  // (It stands in its foot's light, less the higher up it: LIT's pools.)
  vPool.z += aCorner.y;
  vec3 up = uBend.z > 0.5 ? vec3(0.0, 1.0, 0.0) : (viewMatrix * vec4(0.0, 0.0, 1.0, 0.0)).xyz;
  mv.x += aCorner.x;
  mv.xyz += up * aCorner.y;
  vUv = uv;
  vAlpha = aColor.a;
  gl_Position = toClip(mv, uNear + aColor.g * 0.02);
  // (Between the camera and the focus, and marked to be left out there: off the screen, whole.)
  if (aColor.r > 0.5 && dot(base.xy, uCut.xy) + uCut.w < 0.0) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
  // (Its foot past the fog's end: every pixel of it would be left out (gone(), GLOW_FS), so none is drawn. vDist is its foot's, the
  // same at all four corners.)
  if (vDist >= uFogSet.y) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
}
`;
/** (A fade is dithered against a 4 x 4 pattern: no blending, so no sorting, and the depth buffer holds.) */
const SPRITE_FS = /* glsl */ `
precision highp sampler2DArray;
#ifdef OWN
uniform sampler2D map;
#else
uniform sampler2DArray map;
#endif
varying vec2 vUv;
varying float vLayer;
varying float vAlpha;
// (A pixel is solid from this alpha up. The static sprites' softer pixels are drawn by the soft pass; a figure has none.)
#ifndef SOLID
#define SOLID 0.5
#endif
${LIT}
${AVERAGED}
void main() {
  #ifndef NO_TEST
  if (gone()) discard;
  #endif
  #if defined(OWN) && defined(SMOOTH)
  // (A figure (a pawn, a ride's frame): sharp by town/sharp.ts's one rule, SHARP_DOWN its define. Drawn at SHARP_DOWN of its pixels
  // or bigger, its nearest texel (level 0 is the magnifying filter's, nearest); smaller, filtered from its smaller copies. The GPU's own
  // choice switched to filtering just under its size (Dec 17: Eric's 2000 px window, zoomed out, drew his pawn 0.94 times and blurred).)
  vec2 tsz = vec2(textureSize(map, 0));
  float rho = max(length(dFdx(vUv) * tsz), length(dFdy(vUv) * tsz));
  vec4 t;
  if (vLayer > 0.5) {
    vec2 reach = max(abs(vec2(dFdx(vUv.x), dFdy(vUv.y))) * tsz, 1e-3) * 0.5;
    t = averaged(map, vUv * tsz, reach, vec4(0.0, 0.0, tsz));
  } else t = textureLod(map, vUv, log2(max(rho * SHARP_DOWN, 1.0)));
  #elif defined(OWN)
  vec4 t = texture(map, vUv);
  #else
  vec4 t = texture(map, vec3(vUv, vLayer));
  #endif
  #ifdef SMOOTH
  // (A smooth picture, its color already times its alpha: blended over the frame, its edge as soft as it was drawn, and a fade
  // a true one.)
  if (t.a < 0.02) discard;
  // (Its color held to 0..1: a faint edge's color divided back out can overshoot, and the pools' light would make it brighter still.)
  gl_FragColor = vec4(lit(clamp(t.rgb / t.a, 0.0, 1.0)) * t.a, t.a) * vAlpha;
  return;
  #endif
  #ifdef SOFT
  // (The art's see-through pixels, a prop's soft shadow or a fountain's spray: blended over the frame, after everything solid.)
  if (t.a < 0.02 || t.a >= 0.9) discard;
  gl_FragColor = vec4(lit(t.rgb), t.a);
  #else
  #ifndef NO_TEST
  if (t.a < SOLID) discard;
  #endif
  #ifdef FADES
  if (vAlpha < dither4(gl_FragCoord.xy)) discard;
  #endif
  gl_FragColor = vec4(lit(t.rgb), 1.0);
  #endif
}
`;
/** A light: its picture added over the world, as strong as the hour's lights. */
const GLOW_FS = /* glsl */ `
precision highp sampler2DArray;
uniform sampler2DArray map;
uniform float uGlow;
uniform vec4 uFogSet;
varying vec2 vUv;
varying float vLayer;
varying float vDist;
varying float vShow;
void main() {
  // (What would add nothing isn't blended at all: past the fog's end, a clear texel.)
  if (vDist >= uFogSet.y || vShow <= 0.0) discard;
  vec4 t = texture(map, vec3(vUv, vLayer));
  if (t.a <= 0.0) discard;
  // (A wall's light goes as its block does.)
  float k = uGlow * vShow * (1.0 - smoothstep(uFogSet.x, uFogSet.y, vDist));
  gl_FragColor = vec4(t.rgb * t.a * k, 1.0);
}
`;
/**
 * (A wall's light: on the wall, a hair nearer.) A light marked to sway (`aColor.a`: 128 and its phase) flickers like a flame: two
 * slow sways out of step, never a blink (the old town's `flicker`). `HALO`: its soft glow in the air round it (blocks.ts): each
 * corner's place from the light's middle and the light's half size, its tone.
 */
const GLOW_VS = /* glsl */ `
attribute float aLayer;
attribute vec4 aColor;
uniform float uGlowSpan;
${SWAY}
varying vec2 vUv;
varying float vLayer;
#ifdef HALO
attribute vec2 aCorner;
varying vec2 vHalf;
varying vec3 vTone;
#endif
${PLACE}
${NEAR_SIDE}
void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vUv = uv;
  vLayer = aLayer;
  vShow = show();
  gl_Position = toClip(toView(wp.xyz), 0.05);
  // (Off the screen, whole: on the near side, or past the fog's end by more than any light spans (uGlowSpan, blocks.ts span), so
  // all its corners are, and none of it is even filled.)
  if (vShow <= 0.0 || vDist >= uFogSet.y + uGlowSpan) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
  vShow *= sway(aColor.a);
  #ifdef HALO
  vHalf = aCorner;
  vTone = aColor.rgb;
  #endif
}
`;
/** A light's soft glow in the air: its tone, full over the light itself and fading to nothing `uHalo.x` squares out from its edge. */
const HALO_FS = /* glsl */ `
uniform float uGlow;
uniform vec4 uFogSet;
uniform vec2 uHalo;
varying vec2 vUv;
varying vec2 vHalf;
varying vec3 vTone;
varying float vDist;
varying float vShow;
void main() {
  if (vDist >= uFogSet.y || vShow <= 0.0) discard;
  float a = 1.0 - min(length(max(abs(vUv) - vHalf, 0.0)) / uHalo.x, 1.0);
  if (a <= 0.0) discard;
  gl_FragColor = vec4(vTone * (a * a * uHalo.y * uGlow * vShow * (1.0 - smoothstep(uFogSet.x, uFogSet.y, vDist))), 1.0);
}
`;

/**
 * The ground: a grid of squares round the focus (it goes where the focus goes, a whole square at a time), each corner placed on the
 * curve. A texel a square gives its color, light or dark like a board, and its seam.
 */
const GROUND_VS = /* glsl */ `
uniform vec2 uGrid;
varying vec2 vAt;
${PLACE}
void main() {
  vec2 at = position.xy + uGrid;
  vAt = at;
  gl_Position = projectionMatrix * toView(vec3(at, 0.0));
}
`;
const GROUND_FS = /* glsl */ `
uniform sampler2D uSquares;
uniform vec2 uSize;
uniform vec3 uBeyond;
uniform float uSeamPx;
uniform float uWrap;
varying vec2 vAt;
${LIT}
void main() {
  // (The ground ends at the fog's end: the sky from there.)
  if (vDist > uFogSet.y) discard;
  vec2 p = vAt + 0.5;
  vec2 sq = floor(p);
  vec3 c = uBeyond;
  float cx = uWrap > 0.5 ? mod(sq.x, uSize.x) : sq.x;
  if (sq.y >= 0.0 && sq.y < uSize.y && cx >= 0.0 && cx < uSize.x) {
    // (A texel a square: its color, light or dark already, and in its alpha how dark its seam is.)
    vec4 t = texture2D(uSquares, (vec2(cx, sq.y) + 0.5) / uSize);
    // The seam: a line of uSeamPx on screen along each square's edge, gone where the squares are small.
    vec2 f = fract(p);
    vec2 w = fwidth(p);
    vec2 e = min(f, 1.0 - f) / max(w, vec2(1e-6));
    float line = 1.0 - smoothstep(uSeamPx - 0.5, uSeamPx + 0.5, min(e.x, e.y));
    line *= smoothstep(6.0, 14.0, 1.0 / max(max(w.x, w.y), 1e-6));
    c = t.rgb * mix(1.0, t.a, line);
  }
  gl_FragColor = vec4(lit(c), 1.0);
}
`;

/** The sky: one triangle over the box, drawn only where nothing else was. */
const SKY_VS = /* glsl */ `
void main() {
  gl_Position = vec4(position.xy, 1.0, 1.0);
}
`;
const SKY_FS = /* glsl */ `
uniform vec4 uTint;
${SKY_AT}
void main() {
  gl_FragColor = vec4(mix(skyAt(gl_FragCoord.y), uTint.rgb, uTint.a), 1.0);
}
`;

/**
 * What lies flat on the ground, blended over it: a figure's soft shadow, and the game's marks (a pressed square, a ring where you're
 * headed). `aLayer`'s whole part is which (0 a shadow, 1 a square's face dimmed with a border on its edge, 2 the border alone, 3 a
 * ring, 4 a droplet), its fraction how wide the border is (of the mark's half size).
 */
const FLAT_VS = /* glsl */ `
attribute vec2 aCorner;
attribute vec4 aColor;
attribute float aLayer;
varying vec2 vAt;
varying vec4 vColor;
varying float vMode;
varying float vBorder;
${PLACE}
void main() {
  vAt = uv;
  vColor = aColor;
  vMode = floor(aLayer);
  vBorder = fract(aLayer);
  // (A mark's corners are on the ground; a shadow's are out from its foot across the screen and up it.)
  vec4 mv = toView((modelMatrix * vec4(position, 1.0)).xyz);
  mv.xy += aCorner;
  gl_Position = projectionMatrix * mv;
}
`;
const FLAT_FS = /* glsl */ `
uniform vec4 uTint;
uniform vec4 uFogSet;
varying vec2 vAt;
varying vec4 vColor;
varying float vMode;
varying float vBorder;
varying float vDist;
void main() {
  float r = length(vAt);
  // (A shadow: a warm dark of one strength under the hour's tint, its rim a pixel soft; it fades with the fog as its figure does (Dec 8,
  // neon's second audit, section 4; Eric: yes), never left dark on the hazy ground under a figure gone into the sky.)
  if (vMode < 0.5) gl_FragColor = vec4(mix(vec3(0.235, 0.137, 0.039), uTint.rgb, uTint.a), vColor.a * (1.0 - smoothstep(1.0 - 1.5 * fwidth(r), 1.0, r)) * (1.0 - smoothstep(uFogSet.x, uFogSet.y, vDist)));
  else if (vMode < 2.5) {
    float edge = step(1.0 - vBorder, max(abs(vAt.x), abs(vAt.y)));
    if (vMode > 1.5 && edge < 0.5) discard;
    gl_FragColor = vec4(mix(vec3(0.157, 0.094, 0.031), vColor.rgb, edge), mix(0.12, 1.0, edge) * vColor.a);
  } else if (vMode < 3.5) {
    if (r > 1.0) discard;
    gl_FragColor = vec4(vColor.rgb, mix(0.35, 1.0, step(1.0 - vBorder, r)) * vColor.a);
  } else {
    // (A droplet: a bright middle in a soft rim, over a faint warm shadow that shows on the light squares too.)
    if (r > 1.0) discard;
    vec4 c = mix(vec4(0.431, 0.275, 0.118, 0.22), vec4(vColor.rgb, 0.55), step(r, 0.933));
    c = mix(c, vec4(vColor.rgb, 1.0), step(r, 0.667));
    gl_FragColor = vec4(c.rgb, c.a * vColor.a);
  }
}
`;

/** A decal: a picture of the game's own lying on a wall (a sign's lettering) or standing on its own (a table's top), fogged and tinted as the world is. */
const DECAL_VS = /* glsl */ `
uniform float uNear;
varying vec2 vUv;
varying float vLayer;
varying float vAlpha;
${PLACE}
${NEAR_SIDE}
void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vUv = uv;
  vLayer = 0.0;
  // (A sign goes as the block it's on does.)
  vAlpha = vShow = show();
  gl_Position = toClip(toView(wp.xyz), uNear);
  if (vShow <= 0.0) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
}
`;

/** A label: its world point on the screen, snapped to a whole device pixel, its corners out from there in screen pixels. */
const LABEL_VS = /* glsl */ `
attribute vec2 aCorner;
attribute vec4 aColor;
attribute float aLayer;
uniform vec2 uView;
varying vec2 vUv;
varying float vAlpha;
varying float vCrisp;
${PLACE}
void main() {
  vec4 c = projectionMatrix * toView((modelMatrix * vec4(position, 1.0)).xyz);
  vec2 px = floor((c.xy / max(c.w, 1e-6) * 0.5 + 0.5) * uView + 0.5) + aCorner;
  vUv = uv;
  vAlpha = aColor.a;
  vCrisp = aLayer;
  gl_Position = c.w > 0.0 ? vec4(px / uView * 2.0 - 1.0, 0.0, 1.0) : vec4(2.0, 2.0, 2.0, 1.0);
}
`;
const LABEL_FS = /* glsl */ `
uniform sampler2D map;
varying vec2 vUv;
varying float vAlpha;
varying float vCrisp;
void main() {
  // (Its color is stored times its alpha, as every smooth picture's. Crisp (pixel art, the "zzz"): the texel under it, as it is.)
  if (vCrisp > 0.5) {
    vec2 n = vec2(textureSize(map, 0));
    gl_FragColor = textureLod(map, (floor(vUv * n) + 0.5) / n, 0.0) * vAlpha;
    return;
  }
  gl_FragColor = texture2D(map, vUv) * vAlpha;
}
`;
/**
 * A picture in the sky (the sun, the moon, a cloud): at its own place on the screen (`position`: its top left, device px; `aCorner`:
 * its corners from there), drawn only where the sky shows, under the hour's tint as the sky is.
 */
const SKY_PIC_VS = /* glsl */ `
attribute vec2 aCorner;
attribute vec4 aColor;
uniform vec2 uView;
varying vec2 vUv;
varying float vAlpha;
void main() {
  vec2 px = position.xy + aCorner;
  vUv = uv;
  vAlpha = aColor.a;
  gl_Position = vec4(px.x / uView.x * 2.0 - 1.0, 1.0 - px.y / uView.y * 2.0, 0.0, 1.0);
}
`;
const SKY_PIC_FS = /* glsl */ `
uniform sampler2D map;
uniform vec4 uTint;
varying vec2 vUv;
varying float vAlpha;
void main() {
  vec4 c = texture2D(map, vUv) * vAlpha;
  gl_FragColor = vec4(mix(c.rgb, uTint.rgb * c.a, uTint.a), c.a);
}
`;
/**
 * The stars: one set of points made once a box size (each its place in CSS px, its size, brightness and twinkle's phase), shown by
 * the night's weight; a twinkling one's brightness is worked out here from the time, so a frame writes nothing.
 */
const STAR_VS = /* glsl */ `
attribute vec4 aStar;
uniform vec2 uView;
uniform vec3 uStars;
varying float vA;
void main() {
  // (uStars: the night's weight, the time (s), device px a CSS px.)
  vec2 px = (position.xy + aStar.x * 0.5) * uStars.z;
  gl_Position = vec4(px.x / uView.x * 2.0 - 1.0, 1.0 - px.y / uView.y * 2.0, 0.0, 1.0);
  gl_PointSize = aStar.x * uStars.z;
  vA = uStars.x * (aStar.z < 0.0 ? aStar.y : 0.35 + 0.65 * (0.5 + 0.5 * sin(uStars.y * 1.6 + aStar.z)));
  if (vA <= 0.004) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
}
`;
const STAR_FS = /* glsl */ `
uniform vec4 uTint;
varying float vA;
void main() {
  gl_FragColor = vec4(mix(vec3(1.0), uTint.rgb, uTint.a), vA);
}
`;

/**
 * Snow: one set of points, moved wholly in the vertex shader (a seed a flake; the time is the only number a frame). The flakes
 * fill a box that follows the focus: one leaving a side comes in at the other.
 */
const SNOW_VS = /* glsl */ `
attribute vec4 aSeed;
uniform float uTime;
uniform vec3 uBox;
uniform vec4 uFall;
uniform vec3 uSize;
uniform float uShow;
varying float vA;
${PLACE}
void main() {
  // (Only a share of the flakes shows, each by its own seed: a storm builds as the share rises, with no flake made again.)
  if (fract(aSeed.w * 97.0 + aSeed.x) > uShow) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    gl_PointSize = 0.0;
    vA = 0.0;
    return;
  }
  vec3 p = aSeed.xyz * uBox;
  float sp = mix(uFall.x, uFall.y, aSeed.w);
  p.z -= uTime * sp;
  p.x += uTime * uFall.z + sin(uTime * 1.57 + aSeed.w * 40.0) * uFall.w;
  p.y += cos(uTime * 1.1 + aSeed.x * 40.0) * uFall.w;
  vec3 lo = uFocus - 0.5 * uBox;
  p = mod(p - lo, uBox) + lo;
  p.z = mod(p.z, uBox.z);
  vec4 mv = toView(p);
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

/**
 * The figures of one texture: one mesh, written again each frame. It starts with room for `cap` rectangles and doubles its room
 * whenever a frame needs more (up to `MAX`, what 16-bit indices reach), so a crowd never loses a shadow or a figure. Each frame
 * uploads only the rectangles it wrote.
 */
export class Batch {
  /** (Four corners a rectangle, each a 16-bit index.) */
  static readonly MAX = 16383;
  geo = new THREE.BufferGeometry();
  readonly mesh: THREE.Mesh;
  private position = new Float32Array(0);
  private corner = new Float32Array(0);
  private uv = new Float32Array(0);
  private layer = new Float32Array(0);
  private color = new Uint8Array(0);
  private attrs: THREE.BufferAttribute[] = [];
  /** (`sorts`) Each rectangle's depth this frame, the rectangles' order to write, and the indices they're written in. */
  private depth = new Float32Array(0);
  private order = new Uint16Array(0);
  private idx = new Uint16Array(0);
  /** (`sorts`) The indices aren't in the rectangles' own order: the last frame wrote them sorted. */
  private sorted = false;
  private cap = 0;
  n = 0;
  /** `sorts`: its rectangles are drawn the farthest first (blended pictures sharing one texture: the smooth figures', the labels'). */
  constructor(material: THREE.Material, order: number, cap: number, readonly sorts = false) {
    this.mesh = new THREE.Mesh(this.geo, material);
    this.grow(cap);
    this.mesh.frustumCulled = false;
    this.mesh.matrixAutoUpdate = false;
    this.mesh.renderOrder = order;
  }
  /** Room for `cap` rectangles: new arrays holding what's written so far, and a new geometry for them (the old one let go). */
  private grow(cap: number): void {
    const move = <T extends Float32Array | Uint8Array>(old: T, make: (n: number) => T, per: number): T => {
      const a = make(cap * per);
      a.set(old.subarray(0, Math.min(old.length, cap * per)));
      return a;
    };
    this.position = move(this.position, (n) => new Float32Array(n), 12);
    this.corner = move(this.corner, (n) => new Float32Array(n), 8);
    this.uv = move(this.uv, (n) => new Float32Array(n), 8);
    this.layer = move(this.layer, (n) => new Float32Array(n), 4);
    this.color = move(this.color, (n) => new Uint8Array(n), 16);
    this.depth = move(this.depth, (n) => new Float32Array(n), 1);
    this.order = new Uint16Array(cap);
    const idx = (this.idx = new Uint16Array(cap * 6));
    for (let i = 0; i < cap; i++) this.quadAt(i, i);
    this.sorted = false;
    const old = this.cap ? this.geo : null;
    const geo = new THREE.BufferGeometry();
    const dyn = (a: THREE.BufferAttribute) => a.setUsage(THREE.DynamicDrawUsage);
    this.attrs = [dyn(new THREE.BufferAttribute(this.position, 3)), dyn(new THREE.BufferAttribute(this.corner, 2)), dyn(new THREE.BufferAttribute(this.uv, 2)), dyn(new THREE.BufferAttribute(this.layer, 1)), dyn(new THREE.BufferAttribute(this.color, 4, true))];
    ["position", "aCorner", "uv", "aLayer", "aColor"].forEach((k, i) => geo.setAttribute(k, this.attrs[i]!));
    geo.setIndex(this.sorts ? dyn(new THREE.BufferAttribute(idx, 1)) : new THREE.BufferAttribute(idx, 1));
    this.geo = geo;
    this.mesh.geometry = geo;
    this.cap = cap;
    old?.dispose();
  }
  /** (`grow`, `end`) Slot `at` of the indices draws rectangle `q`: its two triangles. */
  private quadAt(at: number, q: number): void {
    const I = this.idx;
    const o = at * 6;
    const v = q * 4;
    I[o] = v;
    I[o + 1] = v + 1;
    I[o + 2] = v + 2;
    I[o + 3] = v;
    I[o + 4] = v + 2;
    I[o + 5] = v + 3;
  }
  /** (`add`, `addShadow`, `addFlat`) The next rectangle's index, room made for it; -1: none (past `MAX`). */
  private next(): number {
    if (this.n >= this.cap) {
      if (this.cap >= Batch.MAX) return -1;
      this.grow(Math.min(Batch.MAX, Math.max(1, this.cap) * 2));
    }
    return this.n++;
  }
  /** (Tests) How many rectangles it has room for now. */
  get room(): number {
    return this.cap;
  }
  dispose(): void {
    this.geo.dispose();
    (this.mesh.material as THREE.Material).dispose();
  }
  /**
   * A rectangle standing at (x, y, z): corners x0..x1 across and z0..z1 up from it, texture u0..u1, v0 (top)..v1. `front`: 0 to 1,
   * how far it's brought before the others at its depth (the later of two figures on one spot).
   */
  add(x: number, y: number, z: number, x0: number, x1: number, z0: number, z1: number, u0: number, v0: number, u1: number, v1: number, alpha: number, layer = 0, front = 0, depth = 0): void {
    const i = this.next();
    if (i < 0) return;
    this.depth[i] = depth;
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
      this.layer[i * 4 + k] = layer;
      K[i * 16 + k * 4] = 0;
      K[i * 16 + k * 4 + 1] = Math.round(front * 255);
      K[i * 16 + k * 4 + 3] = Math.round(alpha * 255);
    }
  }
  /** (A mesh of smooth pictures) The farthest of this frame's figures in it (squares along the view): `Engine.draw` orders the meshes by it. */
  far = 0;
  /** (A mesh of labels) The nearest of this frame's labels in it, the same way: `Engine.draw` draws the mesh with it last. */
  near = Infinity;
  /** A figure's shadow under its foot at (x, y): an ellipse flat to the screen, `rx` squares across and `ry` up, at its foot's size. */
  addShadow(x: number, y: number, rx: number, ry: number, alpha: number): void {
    const i = this.next();
    if (i < 0) return;
    for (let k = 0; k < 4; k++) {
      const sx = k === 0 || k === 3 ? -1 : 1;
      const sy = k < 2 ? -1 : 1;
      this.position[i * 12 + k * 3] = x;
      this.position[i * 12 + k * 3 + 1] = y;
      this.position[i * 12 + k * 3 + 2] = 0;
      this.corner[i * 8 + k * 2] = sx * rx;
      this.corner[i * 8 + k * 2 + 1] = sy * ry;
      this.uv[i * 8 + k * 2] = sx;
      this.uv[i * 8 + k * 2 + 1] = sy;
      this.layer[i * 4 + k] = 0;
      this.color[i * 16 + k * 4 + 3] = Math.round(Math.min(1, alpha) * 255);
    }
  }
  /** (Marks) A flat rectangle on the ground round (x, y): its corners written out; its color, and its kind and border (`FLAT_VS`). */
  addFlat(x: number, y: number, z: number, rx: number, ry: number, alpha: number, color = 0, mode = 0): void {
    const i = this.next();
    if (i < 0) return;
    const P = this.position;
    const C = this.corner;
    const K = this.color;
    for (let k = 0; k < 4; k++) {
      const sx = k === 0 || k === 3 ? -1 : 1;
      const sy = k < 2 ? -1 : 1;
      P[i * 12 + k * 3] = x + sx * rx;
      P[i * 12 + k * 3 + 1] = y + sy * ry;
      P[i * 12 + k * 3 + 2] = z;
      C[i * 8 + k * 2] = 0;
      C[i * 8 + k * 2 + 1] = 0;
      this.uv[i * 8 + k * 2] = sx;
      this.uv[i * 8 + k * 2 + 1] = sy;
      K[i * 16 + k * 4] = (color >> 16) & 255;
      K[i * 16 + k * 4 + 1] = (color >> 8) & 255;
      K[i * 16 + k * 4 + 2] = color & 255;
      this.layer[i * 4 + k] = mode;
      K[i * 16 + k * 4 + 3] = Math.round(alpha * 255);
    }
  }
  /** The frame's rectangles drawn: only they are uploaded. */
  end(): void {
    this.mesh.visible = this.n > 0;
    if (!this.n) return;
    this.geo.setDrawRange(0, this.n * 6);
    // (Sorted: the farthest first, by insertion (a handful at most share a picture), its indices written in that order. One alone
    // after a sorted frame: its own indices back.)
    if (this.sorts && (this.n > 1 || this.sorted)) {
      const O = this.order;
      const D = this.depth;
      for (let i = 0; i < this.n; i++) {
        let j = i;
        while (j > 0 && D[O[j - 1]!]! < D[i]!) (O[j] = O[j - 1]!), j--;
        O[j] = i;
      }
      for (let i = 0; i < this.n; i++) this.quadAt(i, O[i]!);
      this.sorted = this.n > 1;
      const ix = this.geo.index!;
      ix.clearUpdateRanges();
      ix.addUpdateRange(0, this.n * 6);
      ix.needsUpdate = true;
    }
    // (Each buffer's one part to upload, the same object every frame: Three.js lets go of the list once it has uploaded it.)
    for (let i = 0; i < this.attrs.length; i++) {
      const a = this.attrs[i]!;
      const r = (this.ranges[i] ??= { start: 0, count: 0 });
      r.count = this.n * 4 * a.itemSize;
      a.updateRanges.length = 0;
      a.updateRanges.push(r);
      a.needsUpdate = true;
    }
  }
  private readonly ranges: { start: number; count: number }[] = [];
}

/**
 * The most parts of one buffer waiting to go to the GPU (Dec 8, neon's second audit, #1): Three.js keeps each part asked for until it
 * draws the mesh, so writes to a mesh off the screen piled up for as long as it stayed off (and all went up the frame it came back).
 * The engine writes a static mesh only while it's drawn (`Anims`, `OwnSet`); past this many parts waiting, they're one.
 */
export const RANGES = 8;
/** Items `first` to `first + count` of a mesh's buffer sent to the GPU with its next draw: never more than `RANGES` parts waiting. */
export function upload(a: THREE.BufferAttribute, first: number, count: number): void {
  const r = a.updateRanges;
  let lo = first * a.itemSize;
  let hi = lo + count * a.itemSize;
  if (r.length >= RANGES) {
    for (const x of r) ((lo = Math.min(lo, x.start)), (hi = Math.max(hi, x.start + x.count)));
    a.clearUpdateRanges();
  }
  a.addUpdateRange(lo, hi - lo);
  a.needsUpdate = true;
}
/** (Anything drawn: a mesh, or a test's stand-in.) Whether any of these is drawn this frame. */
const anyShown = (ms: readonly { visible: boolean }[]): boolean => {
  for (const m of ms) if (m.visible) return true;
  return false;
};

/**
 * The static world's moving pictures (blocks.ts `Anim`: a fountain's water, a moving front): each its mesh's texture points, the
 * frame it shows now, and the meshes drawing it (a chunk's, in each copy of the world). One whose meshes are all off the screen isn't
 * written: it catches up the frame it's drawn again.
 */
export class Anims {
  private readonly list: { a: Anim; uv: THREE.BufferAttribute; layer: THREE.BufferAttribute; at: number; on: readonly { visible: boolean }[] }[] = [];
  add(a: Anim, uv: THREE.BufferAttribute, layer: THREE.BufferAttribute, on: readonly { visible: boolean }[]): void {
    this.list.push({ a, uv, layer, at: 0, on });
  }
  /** The frames at `ms`: one whose frame has turned gets its four corners' texture points again; the others cost a comparison. */
  step(ms: number): void {
    for (const x of this.list) {
      if (!anyShown(x.on)) continue;
      const a = x.a;
      const t = ms % a.loop;
      let k = 0;
      while (k < a.ends.length - 1 && t >= a.ends[k]!) k++;
      if (k === x.at) continue;
      x.at = k;
      (x.uv.array as Float32Array).set(a.uv[k]!, a.first * 2);
      (x.layer.array as Float32Array).fill(a.layer[k]!, a.first, a.first + 4);
      // (Only its four corners are uploaded, not the whole mesh's.)
      upload(x.uv, a.first, 4);
      upload(x.layer, a.first, 4);
    }
  }
}

/**
 * A set of the game's own sprites (`Engine.sprites`): `put` writes one slot (four corners) at once and marks it; what's marked goes to
 * the GPU as one part with the next frame that draws the set (`flush`), so a set off the screen (the park's tables, far away) piles up
 * nothing, and catches up all it missed in one part the frame it's back.
 */
export class OwnSet implements SpriteSet {
  private lo = Infinity;
  private hi = -Infinity;
  /** Its meshes: one in each copy of the world (`Engine.standing`). */
  on: readonly { visible: boolean }[] = [];
  constructor(
    private readonly n: number,
    private readonly attrs: readonly THREE.BufferAttribute[],
    private readonly write: (i: number, q: OwnSprite | null) => void,
  ) {}
  put(i: number, q: OwnSprite | null): void {
    if (i < 0 || i >= this.n) return;
    this.write(i, q);
    this.lo = Math.min(this.lo, i);
    this.hi = Math.max(this.hi, i + 1);
  }
  get seen(): boolean {
    return anyShown(this.on);
  }
  /** (`Engine.draw`, once its meshes' places are known) What was written since its last drawn frame, to the GPU as one part. */
  flush(): void {
    if (this.lo >= this.hi || !this.seen) return;
    for (const a of this.attrs) upload(a, this.lo * 4, (this.hi - this.lo) * 4);
    this.lo = Infinity;
    this.hi = -Infinity;
  }
}

/**
 * Shelves on a square page (the game's own pictures' pages, `Engine`): each picture's cell is its size rounded up to `gap` and a gap
 * more, at a place a whole number of gaps in, so the page's smaller copies (its mipmaps) never mix two pictures down to a copy `gap`
 * times smaller. A shelf takes a picture up to its own height and no less than half of it, the lowest such first.
 */
export class Shelves {
  private rows: { y: number; h: number; x: number }[] = [];
  private bottom = 0;
  constructor(
    readonly size: number,
    readonly gap: number,
  ) {}
  /** Room for a w x h picture: its top left, or null (no room left). */
  fit(w: number, h: number): { x: number; y: number } | null {
    const G = this.gap;
    const S = this.size;
    const cw = Math.ceil(w / G) * G + G;
    const ch = Math.ceil(h / G) * G + G;
    if (w <= 0 || h <= 0 || cw - G > S || ch - G > S) return null;
    let best: { y: number; h: number; x: number } | null = null;
    for (const r of this.rows) if (r.h >= ch && r.h <= 2 * ch && r.x + cw - G <= S && (!best || r.h < best.h)) best = r;
    if (!best && this.bottom + ch - G <= S) {
      this.rows.push((best = { y: this.bottom, h: ch, x: 0 }));
      this.bottom += ch;
    }
    if (!best) for (const r of this.rows) if (r.h >= ch && r.x + cw - G <= S && (!best || r.h < best.h)) best = r;
    if (!best) return null;
    const at = { x: best.x, y: best.y };
    best.x += cw;
    return at;
  }
  clear(): void {
    this.rows = [];
    this.bottom = 0;
  }
}
/** The game's own pictures' pages (Dec 8, neon's second audit, section 2 #1): this many texels a side, at most this many pages. */
const OWN_PAGE = 2048;
const OWN_GAP = 8;
const OWN_PAGES = 12;
/** A page of the game's own pictures: its texture, its shelves, the pictures on it, the room let go, the pictures still to copy onto it. */
interface OwnPage {
  tex: THREE.DataTexture;
  shelves: Shelves;
  live: Set<Spot>;
  dead: number;
  queued: Spot[];
}
/** A picture of the game's own on a page: where (texels), and its part of the page (0 to 1); whether its copy is waiting. */
interface Spot {
  page: OwnPage;
  img: TexImageSource;
  x: number;
  y: number;
  w: number;
  h: number;
  u0: number;
  v0: number;
  u1: number;
  v1: number;
  queued: boolean;
}
/**
 * Three.js's `copyTextureToTexture` reads two unpack settings back before each copy (UNPACK_ROW_LENGTH, UNPACK_IMAGE_HEIGHT), to put
 * them back after it. Chrome doesn't keep those two on the page's side, so each read waits for the GPU process to answer: a page of the
 * atlas or a picture copied onto a page waited twice. With other pages drawing on a software GPU, each wait is a turn behind their
 * frames (Dec 8, #1333's full run: a fourth town's 130 reads waited 13 s at load, and it wasn't ready in 90 s). This context answers
 * them from its own record of what was set (both start at 0, and a lost context's comes back at 0, as everything that sets them
 * puts them back before it returns).
 */
export function keepUnpackState(gl: WebGL2RenderingContext): void {
  const kept = new Map<number, number | GLboolean>([
    [gl.UNPACK_ROW_LENGTH, 0],
    [gl.UNPACK_IMAGE_HEIGHT, 0],
  ]);
  const store = gl.pixelStorei.bind(gl);
  const read = gl.getParameter.bind(gl);
  gl.pixelStorei = (p: GLenum, v: GLint | GLboolean) => {
    if (kept.has(p)) kept.set(p, v);
    store(p, v);
  };
  gl.getParameter = (p: GLenum) => (kept.has(p) ? kept.get(p) : read(p));
}

/** A picture's size, whatever kind it is. */
const sizeOf = (img: TexImageSource): [number, number] => {
  const i = img as { width?: number; height?: number; displayWidth?: number; displayHeight?: number };
  return [i.width ?? i.displayWidth ?? 0, i.height ?? i.displayHeight ?? 0];
};

/**
 * What each thing leaves in the stencil, so the ground and the sky are drawn only where nothing stands: the blocks, sprites and
 * figures set the first bit; the ground is drawn where that bit is clear and sets the second; the shadows and marks are drawn on
 * the ground alone; the sky where nothing is. The ground then never cuts into a sprite's foot, and no pixel is drawn twice.
 */
const STANDS = { stencilWrite: true, stencilRef: 1, stencilFuncMask: 0xff, stencilWriteMask: 1, stencilFunc: THREE.AlwaysStencilFunc, stencilZPass: THREE.ReplaceStencilOp } as const;
const GROUND = { stencilWrite: true, stencilRef: 2, stencilFuncMask: 1, stencilWriteMask: 2, stencilFunc: THREE.EqualStencilFunc, stencilZPass: THREE.ReplaceStencilOp, depthTest: false, depthWrite: false } as const;
const ON_GROUND = { stencilWrite: true, stencilRef: 2, stencilFuncMask: 3, stencilWriteMask: 0, stencilFunc: THREE.EqualStencilFunc, depthTest: false, depthWrite: false } as const;
const NOTHING = { stencilWrite: true, stencilRef: 0, stencilFuncMask: 3, stencilWriteMask: 0, stencilFunc: THREE.EqualStencilFunc, depthTest: false, depthWrite: false } as const;
/**
 * Blended over the frame by its alpha. (The frame's own alpha stays 1: Three.js always makes the drawing buffer with an alpha
 * channel, and a pixel left under 1 lets the page show through the canvas, lighter than what was drawn.)
 */
const OVER = { blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor } as const;
/** The same for a color already times its alpha (a smooth picture's). */
const OVER_PRE = { blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor } as const;
/**
 * The order things are drawn in: what stands first, then the ground under it, the sky, and what's blended over them. The lights'
 * glows go before the smooth figures (Dec 8, the audit's section 6): they're static and behind or beside a pawn, so a pawn in front
 * of a lamp is blended over its glow, never lit through by it.
 */
const ORDER = { block: 1, solid: 1.5, sprite: 2, figure: 3, ground: 4, sky: 5, stars: 5.3, skyPic: 5.6, flat: 6, soft: 7, halo: 8, glow: 9, spriteGlow: 10, smooth: 11, snow: 20, label: 30 } as const;
/** A mesh of the game's own standing with the static world in one copy of it, and the box on the ground it stands in. */
interface Stand {
  mesh: THREE.Mesh;
  x0: number;
  x1: number;
  y0: number;
  y1: number;
}
/**
 * How much nearer the camera a sprite or a figure stands than its foot (squares), so the wall it stands against never cuts it (Dec 8,
 * the audit's section 6 #4: 0.3 until then, which brought a tree or a pawn standing a quarter square behind a corner or a fence in
 * front of it). A figure's foot is half a square from a wall behind its square; this clears that wall's own thickness of art and no more.
 */
export const SPRITE_NEAR = 0.12;
/** (`draw`) The near side's plane, `back` squares behind the focus across the view (null: none), into `v`. */
const cutPlane = (v: THREE.Vector4, l: Lens, back: number | null): THREE.Vector4 => {
  const ax = l.ahead[0]!;
  const ay = l.ahead[1]!;
  return back === null ? v.set(0, 0, 0, 1) : v.set(ax, ay, 0, -((l.x - ax * back) * ax + (l.y - ay * back) * ay));
};
/** The ground's grid reaches this many squares from the focus each way. */
const GRID = 30;

/**
 * (`meshes`) Which sprites have see-through pixels (an alpha from 0.02 up to under 0.9, what the solid pass leaves out and the soft pass
 * blends: SPRITE_FS), in their picture or any frame of it: read once from the decoded pages as the world loads (every picture laid out
 * on one canvas, read back once). Only those are drawn again, blended (Dec 8, neon's second audit, #2: every sprite chunk was drawn
 * twice). No canvas to read with (a test): all of them.
 */
export function softOf(world: WorldData, pages: readonly Page[]): (s: Sprite) => boolean {
  const key = (p: Pic) => `${p.page}|${p.x}|${p.y}|${p.w}|${p.h}`;
  const pics = new Map<string, { p: Pic; x: number; y: number; soft: boolean }>();
  // (A solid sprite has no see-through pixels by its mark, and its picture may start between texels: not read.)
  for (const s of world.sprites) if (!s.solid) for (const p of [s.pic, ...(s.frames?.pics ?? [])]) if (!pics.has(key(p))) pics.set(key(p), { p, x: 0, y: 0, soft: true });
  const g = typeof document === "undefined" || !pics.size ? null : document.createElement("canvas").getContext("2d", { willReadFrequently: true });
  if (!g) return () => true;
  // (Shelves on one canvas, a texel apart.)
  const W = Math.max(1024, ...[...pics.values()].map((q) => q.p.w + 1));
  let x = 0;
  let y = 0;
  let row = 0;
  for (const q of pics.values()) {
    if (x + q.p.w > W) ((x = 0), (y += row + 1), (row = 0));
    q.x = x;
    q.y = y;
    x += q.p.w + 1;
    row = Math.max(row, q.p.h);
  }
  g.canvas.width = W;
  g.canvas.height = y + row;
  g.clearRect(0, 0, W, y + row);
  for (const q of pics.values()) g.drawImage(pages[q.p.page]!.img as CanvasImageSource, q.p.x, q.p.y, q.p.w, q.p.h, q.x, q.y, q.p.w, q.p.h);
  const d = g.getImageData(0, 0, W, y + row).data;
  for (const q of pics.values()) {
    q.soft = false;
    for (let j = 0; j < q.p.h && !q.soft; j++)
      for (let i = 0, o = ((q.y + j) * W + q.x) * 4 + 3; i < q.p.w; i++, o += 4) {
        // (0.02 to under 0.9 of 255: 6 to 229.)
        if (d[o]! >= 6 && d[o]! <= 229) {
          q.soft = true;
          break;
        }
      }
  }
  g.canvas.width = g.canvas.height = 0;
  return (s) => [s.pic, ...(s.frames?.pics ?? [])].some((p) => pics.get(key(p))?.soft ?? true);
}

/**
 * Every shader program of `scene` asked for, and waited for without blocking until each is linked or `over` says the engine is gone. In
 * place of Three.js's `compileAsync`, whose own wait goes on after the renderer is let go: leaving the town as it loaded threw "Cannot
 * read properties of undefined (reading 'isReady')" (Dec 24, the tapper).
 */
export async function programsReady(r: Pick<THREE.WebGLRenderer, "compile" | "properties" | "extensions">, scene: THREE.Scene, camera: THREE.Camera, over: () => boolean): Promise<void> {
  const left = r.compile(scene, camera);
  const pause = () => new Promise((ok) => setTimeout(ok, 10));
  // (Without the extension, asking whether one is done waits for it: a moment first, as Three.js gives.)
  if (!r.extensions.has("KHR_parallel_shader_compile")) await pause();
  while (!over()) {
    for (const m of left) if ((r.properties.get(m) as { currentProgram: { isReady(): boolean } }).currentProgram.isReady()) left.delete(m);
    if (!left.size) return;
    await pause();
  }
}

/**
 * (The game's loading card) A step of `load` or `warmUp` begun (`within` 0) or `within` of the way through (0 to 1), or a new line of
 * it (`line`: the shader it's compiling).
 */
export type EngineStep = (part: "upload" | "soft" | "meshes" | "pools" | "scene" | "shaders", within: number, line?: string) => void;

export class Engine {
  /** The camera: set it (`lens.ts setLens`) before each `draw`. */
  readonly lens: Lens = newLens();
  /**
   * The near side begins this many squares behind the focus, along the way the camera faces: a block that reaches it within `way`
   * squares of the line of sight isn't drawn. Null: every block is drawn.
   */
  cut: number | null = null;
  /**
   * The way kept clear: how near the line of sight (camera to focus) a block on the near side may come before it's left out
   * (squares; 0: only a block the line of sight itself crosses). Every other block is drawn whole.
   */
  way = 0;
  /** The same for the sprites marked `cut` (a tree in front of you). */
  cutSprites: number | null = null;
  /** The horizon's line on the screen (CSS px from the top), where the sky's colors end. Null: where a level ray lands. */
  skyline: number | null = null;
  readonly renderer: THREE.WebGLRenderer;
  /** Where each page lies on the atlas, and the atlas: one texture array. */
  atlas!: Atlas;
  private map!: THREE.DataArrayTexture;
  private squares!: THREE.DataTexture;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.Camera();
  private readonly own = new WeakMap<object, THREE.Texture>();
  /** The static world's meshes, a chunk each (and each copy of the world where the ground wraps): where its middle is. */
  private readonly chunks: { mesh: THREE.Mesh; x: number; y: number; glow: boolean; kind: MeshData["kind"]; reach: number }[] = [];
  /** The game's own meshes standing with the static world (`decals`, `sprites`), in each copy of it: the box they lie in on the ground. */
  private readonly stands: Stand[] = [];
  private readonly copies: THREE.Group[] = [];
  private atlasFigures!: Batch;
  private readonly batches = new Map<THREE.Texture, Batch>();
  private readonly labels = new Map<THREE.Texture, Batch>();
  /** The sky's pictures by texture (`skyPic`), and the stars (`setStars`). */
  private readonly skyPics = new Map<THREE.Texture, Batch>();
  private stars: THREE.Points | null = null;
  private readonly starU = { uStars: { value: new THREE.Vector3(0, 0, 1) } };
  private flats!: Batch;
  /** The static world's moving pictures, written only while drawn (`Anims`); the game's sprite sets (`sprites`), likewise. */
  private readonly anims = new Anims();
  private readonly ownSets: OwnSet[] = [];
  private snow: THREE.Points | null = null;
  /** Everything of the GPU's the engine made, let go with it (`dispose`); a picture the game is done with leaves it (`forget`). */
  private readonly disposables = new Set<{ dispose(): void }>();
  private W = 1;
  private H = 1;
  private DPR = 1;
  private time = 0;
  private figures = 0;
  /** What every material reads: set once a frame. */
  private readonly u = {
    uFocus: { value: new THREE.Vector3() },
    uRight: { value: new THREE.Vector2(1, 0) },
    uAhead: { value: new THREE.Vector2(0, 1) },
    uBend: { value: new THREE.Vector4(0, 1, 0, 0) },
    // (The fog: where it starts and ends, from the focus; its sideways stretch; the haze's strength before it.)
    uFogSet: { value: new THREE.Vector4(1e6, 2e6, 1, 0) },
    uCut: { value: new THREE.Vector4(0, 0, 0, 1) },
    uWay: { value: 0 },
    uCutS: { value: new THREE.Vector4(0, 0, 0, 1) },
    uTint: { value: new THREE.Vector4(0, 0, 0, 0) },
    uGlow: { value: 0 },
    uSnow: { value: new THREE.Vector4(1, 1, 1, 0) },
    // (A sprite is drawn before whatever stands up to this many squares nearer than its foot: the wall it stands against.)
    uNear: { value: SPRITE_NEAR },
    uSky: { value: [0, 1, 2, 3, 4].map(() => new THREE.Vector3(0.5, 0.7, 1)) },
    uStops: { value: [0, 0.3, 0.6, 0.85, 1] },
    uHorizon: { value: new THREE.Vector2(1, 1) },
    uView: { value: new THREE.Vector2(1, 1) },
    // (The look pass: the pools' picture, the ground's size and their strength now, the heights a wall's light fades between; the
    // flames' sway: the time (s), how deep, sways a second; a light's soft glow: its reach and strength.)
    uPools: { value: null as THREE.Texture | null },
    uPoolSet: { value: new THREE.Vector3(1, 1, 0) },
    uPoolUp: { value: new THREE.Vector2(1, 3) },
    uFlick: { value: new THREE.Vector3(0, 0, 1) },
    uHalo: { value: new THREE.Vector2(1, 0) },
    // (The hour's two lights: on a wall turned to the sun, and on one turned away.)
    uSunLit: { value: new THREE.Vector3(1, 1, 1) },
    uSunShade: { value: new THREE.Vector3(1, 1, 1) },
    // (The most a light's rectangle spans on the ground, squares, and a hair: GLOW_VS.)
    uGlowSpan: { value: 1 },
  };
  private groundU!: Record<string, THREE.IUniform>;

  /** The world it draws (`setWorld`); none yet for an engine started for a room alone (opened straight into a building). */
  world!: WorldData;
  /** The ordered layer (`pen`), once a room has asked for it. */
  private layer: GlPen | null = null;

  /**
   * `world` null: the engine with no world yet (Dec 9: the town opened straight into a building, its room drawn by the engine's
   * ordered layer, `pen`); the street's goes in with `setWorld` as you walk out, under its card.
   */
  constructor(
    canvas: HTMLCanvasElement,
    world: WorldData | null,
    pages: readonly Page[],
    /** The look pass's switches (types.ts `Look`); none: the engine as it was before them. */
    readonly look: Look = NO_LOOK,
  ) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, stencil: true });
    keepUnpackState(this.renderer.getContext() as WebGL2RenderingContext);
    this.renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
    this.renderer.autoClear = true;
    this.renderer.sortObjects = true;
    // (Three.js's own check of each program as it's first used asks the GPU process three questions more, each a wait (Dec 8: 51 at a
    // town's load, 6 s with three other towns drawing on a software GPU). Each program's link is checked once instead, `warmUp`.)
    this.renderer.debug.checkShaderErrors = false;
    this.camera.matrixAutoUpdate = false;
    this.scene.matrixWorldAutoUpdate = false;
    // (A lost context: nothing is drawn until it's back. Back: Three.js makes its own things again; the atlas's pages are the game's to
    // hand over again, `refill`. Three.js's own listeners, added as the renderer was made, run first.)
    canvas.addEventListener("webglcontextlost", this.onContextLost);
    canvas.addEventListener("webglcontextrestored", this.onContextBack);
    if (world) this.setWorld(world, pages);
  }

  /**
   * The ordered layer on this engine's canvas and context (world/pen.ts): a world seen from inside (a room) is drawn through it,
   * far to near, while the static world isn't drawn. Its raw drawing leaves the context's state unknown to Three.js, which is told
   * after each of its frames.
   */
  pen(): GlPen {
    return (this.layer ??= new GlPen(this.renderer.domElement, this.renderer.getContext() as WebGL2RenderingContext, () => this.renderer.resetState()));
  }
  /** A room is done with the canvas (it drew at its own size): the canvas the static world's size again. */
  fit(): void {
    if (this.W <= 1 && this.H <= 1) return;
    this.renderer.setPixelRatio(this.DPR);
    this.renderer.setSize(this.W, this.H, false);
  }

  /**
   * The world this engine draws, given once (in the constructor, or later for an engine started for a room alone): its atlas's room,
   * its sky, ground and figures' meshes. `load` then builds its static world.
   */
  setWorld(world: WorldData, pages: readonly Page[]): void {
    if (this.world) throw new Error("engine: it has its world");
    this.world = world;
    // The atlas: every page on the layers of one texture array, each put there straight from its decoded picture.
    this.atlas = packAtlas(pages);
    {
      const A = this.atlas;
      // (Past what this GPU's texture arrays can hold, the town can't be drawn right: it doesn't start, as without a context.)
      const gl = this.renderer.getContext();
      const most = gl.getParameter(gl.MAX_TEXTURE_SIZE) as number;
      const deep = gl.getParameter((gl as WebGL2RenderingContext).MAX_ARRAY_TEXTURE_LAYERS) as number;
      // (A lost context tells nothing of the GPU.)
      if (!this.lost && (A.W > most || A.H > most || A.layers > deep)) {
        this.renderer.dispose();
        throw new Error(`atlas ${A.W} x ${A.H} x ${A.layers} past the GPU's ${most} x ${most} x ${deep}`);
      }
      const arr = new THREE.DataArrayTexture(null, A.W, A.H, A.layers);
      arr.format = THREE.RGBAFormat;
      arr.type = THREE.UnsignedByteType;
      arr.magFilter = arr.minFilter = THREE.NearestFilter;
      arr.generateMipmaps = false;
      arr.flipY = false;
      arr.premultiplyAlpha = false;
      arr.colorSpace = THREE.NoColorSpace;
      // (Its room is made with no pixels handed over; the pages go in below.)
      arr.source.dataReady = false;
      arr.needsUpdate = true;
      this.map = arr;
      this.keep(arr);
      // (Its pages go in as the world loads, one a step: `load`.)
    }
    const u = this.u;
    const map = { value: this.map };

    // The sky: one triangle over the box, drawn only where nothing else was.
    {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
      const mat = new THREE.ShaderMaterial({ name: "sky", vertexShader: SKY_VS, fragmentShader: SKY_FS, uniforms: { uSky: u.uSky, uStops: u.uStops, uHorizon: u.uHorizon, uTint: u.uTint }, ...NOTHING });
      this.add(new THREE.Mesh(geo, mat), ORDER.sky);
      this.keep(geo, mat);
    }

    // The ground: a grid of squares that goes where the focus goes, a texel a square for its color.
    const g = world.ground;
    {
      this.squares = new THREE.DataTexture(new Uint8Array(new ArrayBuffer(g.w * g.d * 4)), g.w, g.d, THREE.RGBAFormat, THREE.UnsignedByteType);
      this.squares.magFilter = this.squares.minFilter = THREE.NearestFilter;
      this.groundU = { ...this.lit(), uGrid: { value: new THREE.Vector2() }, uSquares: { value: this.squares }, uSize: { value: new THREE.Vector2(g.w, g.d) }, uBeyond: { value: rgb(g.beyond) }, uSeamPx: { value: 1 }, uWrap: { value: g.wrapX ? 1 : 0 } };
      this.setGround(g.colors, g.beyond);
      const n = 2 * GRID + 1;
      const position = new Float32Array((n + 1) * (n + 1) * 3);
      const index = new Uint16Array(n * n * 6);
      for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) position.set([i - GRID - 0.5, j - GRID - 0.5, 0], (j * (n + 1) + i) * 3);
      for (let j = 0; j < n; j++)
        for (let i = 0; i < n; i++) {
          const a = j * (n + 1) + i;
          index.set([a, a + 1, a + n + 2, a, a + n + 2, a + n + 1], (j * n + i) * 6);
        }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.BufferAttribute(position, 3));
      geo.setIndex(new THREE.BufferAttribute(index, 1));
      const mat = new THREE.ShaderMaterial({ name: "ground", vertexShader: GROUND_VS, fragmentShader: GROUND_FS, defines: { GROUND: 1 }, uniforms: this.groundU, ...GROUND });
      this.add(new THREE.Mesh(geo, mat), ORDER.ground);
      this.keep(geo, mat, this.squares);
    }

    // The figures whose pictures are the atlas's (the bosses, the sidekicks): one mesh, written again each frame.
    {
      const mat = new THREE.ShaderMaterial({ name: "bosses and sidekicks", vertexShader: SPRITE_VS, fragmentShader: SPRITE_FS, defines: { FADES: 1 }, uniforms: { ...this.lit(), map, uCut: u.uCutS, uNear: u.uNear }, side: THREE.DoubleSide, ...STANDS });
      this.atlasFigures = new Batch(mat, ORDER.figure, 128);
      this.scene.add(this.atlasFigures.mesh);
      this.keep(this.atlasFigures);
    }
    // The figures' shadows and the game's marks, on the ground.
    {
      const mat = new THREE.ShaderMaterial({ name: "shadows", vertexShader: FLAT_VS, fragmentShader: FLAT_FS, uniforms: { ...this.placed(), uTint: u.uTint }, ...OVER, ...ON_GROUND });
      this.flats = new Batch(mat, ORDER.flat, 128);
      this.scene.add(this.flats.mesh);
      this.keep(this.flats);
    }
  }

  /**
   * The static world built, as the world loads (under its loading card), a step at a time with `pause` between (Dec 8, neon's second
   * audit, #5: all of it in one task froze the card for about 1.4 s on a slowed phone): the atlas's pages on the GPU (`pages`, the
   * decoded pages, one a step), which sprites have see-through pixels (read from them before they're let go), the meshes, the lights'
   * pools, and their GPU things. Nothing of the static world is drawn before it's done. The context lost meanwhile: all of it but the
   * pages, which `refill` puts on the GPU once it's back.
   */
  async load(pages: readonly Page[], pause: () => Promise<void> = async () => {}, step: EngineStep = () => {}): Promise<void> {
    const world = this.world;
    const look = this.look;
    const g = world.ground;
    const u = this.u;
    const map = { value: this.map };
    // (The atlas's pages on the GPU, one a step: a big page's upload is a task of its own.)
    step("upload", 0);
    await pause();
    if (!this.lost) this.renderer.initTexture(this.map);
    for (let i = 0; i < pages.length; i++) {
      if (this.disposed) return;
      if (!this.lost) this.fillPage(pages[i]!, i);
      step("upload", (i + 1) / pages.length);
      await pause();
    }
    step("soft", 0);
    const soft = softOf(world, pages);
    step("meshes", 0);
    await pause();
    const built = meshes(world, this.atlas, look, soft);
    step("pools", 0);
    await pause();
    if (this.disposed) return;
    u.uGlowSpan.value = 0.5 + Math.max(0, ...built.map((d) => d.span));
    // The lights' pools: baked once from the world's own glows, read by every world shader at dusk and night.
    {
      const lamps = look.pools ? lampsOf(world, look.pools) : [];
      this.lamps = lamps.length;
      const baked = look.pools ? bakePools(world, lamps, look.pools.texels) : { w: 1, h: 1, data: new Uint8Array(new ArrayBuffer(4)) };
      const tex = new THREE.DataTexture(baked.data, baked.w, baked.h, THREE.RGBAFormat, THREE.UnsignedByteType);
      tex.magFilter = tex.minFilter = THREE.LinearFilter;
      tex.wrapS = g.wrapX ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
      tex.needsUpdate = true;
      u.uPools.value = tex;
      u.uPoolSet.value.set(1 / g.w, 1 / g.d, 0);
      if (look.pools) u.uPoolUp.value.set(look.pools.wallFrom, look.pools.wallTo);
      if (look.flicker) u.uFlick.value.set(0, look.flicker.depth, 1000 / look.flicker.ms);
      if (look.halo) u.uHalo.value.set(look.halo.reach, look.halo.strength);
      this.keep(tex);
    }
    step("scene", 0);
    await pause();
    if (this.disposed) return;
    // The static world: one mesh a chunk and kind, all from the one atlas; where the ground wraps, three copies of it side by side
    // (the same geometry).
    const added = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor } as const;
    const spriteU = { ...this.lit(), map, uCut: u.uCutS, uNear: u.uNear };
    const mats: Record<MeshData["kind"], THREE.ShaderMaterial> = {
      // (A block is seen from outside only: its faces turned away are never drawn.)
      block: new THREE.ShaderMaterial({ name: "walls and roofs", vertexShader: BLOCK_VS, fragmentShader: BLOCK_FS, defines: { PAST: "4.0" }, uniforms: { ...this.lit(), map, uCut: u.uCut, uWay: u.uWay, uSnow: u.uSnow, uSunLit: u.uSunLit, uSunShade: u.uSunShade }, side: THREE.FrontSide, ...STANDS }),
      sprite: new THREE.ShaderMaterial({ name: "trees, hedges and lamps", vertexShader: SPRITE_VS, fragmentShader: SPRITE_FS, defines: { SOLID: "0.9" }, uniforms: spriteU, side: THREE.DoubleSide, ...STANDS }),
      // (A sprite marked `solid`, its picture opaque in every pixel: no alpha test, so the depth test drops its hidden pixels before
      // they're shaded. Drawn before the others, nearest first like them.)
      solid: new THREE.ShaderMaterial({ name: "solid sprites", vertexShader: SPRITE_VS, fragmentShader: SPRITE_FS, defines: { NO_TEST: 1 }, uniforms: spriteU, side: THREE.DoubleSide, ...STANDS }),
      // (The see-through pixels of the sprites that have any (a prop's soft shadow, a fountain's spray): blended, after the ground.)
      soft: new THREE.ShaderMaterial({ name: "soft shadows", vertexShader: SPRITE_VS, fragmentShader: SPRITE_FS, defines: { SOFT: 1 }, uniforms: spriteU, side: THREE.DoubleSide, transparent: true, depthWrite: false, ...OVER }),
      // (A wall's light faces the way its wall does: seen from inside a cut block, it isn't there.)
      glow: new THREE.ShaderMaterial({ name: "window lights", vertexShader: GLOW_VS, fragmentShader: GLOW_FS, uniforms: { ...this.placed(), map, uGlow: u.uGlow, uCut: u.uCut, uWay: u.uWay, uFlick: u.uFlick, uGlowSpan: u.uGlowSpan }, side: THREE.FrontSide, ...added }),
      halo: new THREE.ShaderMaterial({ name: "glow round the lamps", vertexShader: GLOW_VS, fragmentShader: HALO_FS, defines: { HALO: 1 }, uniforms: { ...this.placed(), uGlow: u.uGlow, uCut: u.uCut, uWay: u.uWay, uFlick: u.uFlick, uHalo: u.uHalo, uGlowSpan: u.uGlowSpan }, side: THREE.FrontSide, ...added }),
      spriteGlow: new THREE.ShaderMaterial({ name: "flickering lights", vertexShader: SPRITE_VS, fragmentShader: GLOW_FS, defines: { FLICKER: 1 }, uniforms: { ...this.placed(), map, uGlow: u.uGlow, uCut: u.uCutS, uNear: u.uNear, uFlick: u.uFlick }, side: THREE.DoubleSide, ...added }),
    };
    this.keep(...Object.values(mats));
    const geos = built.map((d) => {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.BufferAttribute(d.position, 3));
      geo.setAttribute("uv", new THREE.BufferAttribute(d.uv, 2));
      geo.setAttribute("aLayer", new THREE.BufferAttribute(d.layer, 1));
      geo.setAttribute("aColor", new THREE.BufferAttribute(d.color, 4, true));
      const sprite = d.kind === "sprite" || d.kind === "solid" || d.kind === "soft" || d.kind === "spriteGlow";
      if (sprite || d.kind === "halo") geo.setAttribute("aCorner", new THREE.BufferAttribute(d.corner, 2));
      if (!sprite) geo.setAttribute("aBox", new THREE.BufferAttribute(d.box, 4));
      geo.setIndex(new THREE.BufferAttribute(d.index, 1));
      this.keep(geo);
      this.statics.push(geo);
      return geo;
    });
    // (Each geometry's meshes, in every copy of the world: its moving pictures are written only while one is drawn.)
    const users: THREE.Mesh[][] = built.map(() => []);
    for (const k of g.wrapX ? [-1, 0, 1] : [0]) {
      const group = new THREE.Group();
      group.position.x = k * g.w;
      group.updateMatrix();
      group.matrixAutoUpdate = false;
      built.forEach((d, i) => {
        const put = (mat: THREE.ShaderMaterial, order: number) => {
          const m = new THREE.Mesh(geos[i]!, mat);
          users[i]!.push(m);
          m.matrixAutoUpdate = false;
          // (Which meshes are drawn is worked out here each frame, from where the focus is: `draw`.)
          m.frustumCulled = false;
          m.renderOrder = order;
          group.add(m);
          // (Its chunk's middle in this copy of the world, and how far from it what's in it may reach: the chunk's own corners.)
          this.chunks.push({ mesh: m, x: (d.cx + 0.5) * d.size + k * g.w, y: (d.cy + 0.5) * d.size, glow: d.kind === "glow" || d.kind === "spriteGlow" || d.kind === "halo", kind: d.kind, reach: d.size * 0.75 });
        };
        put(mats[d.kind], ORDER[d.kind]);
      });
      group.updateMatrixWorld(true);
      this.scene.add(group);
      this.copies.push(group);
    }
    built.forEach((d, i) => {
      for (const a of d.anims) this.anims.add(a, geos[i]!.getAttribute("uv") as THREE.BufferAttribute, geos[i]!.getAttribute("aLayer") as THREE.BufferAttribute, users[i]!);
    });

  }

  /** (`disposables`) Kept, to be let go with the engine. */
  private keep(...xs: { dispose(): void }[]): void {
    for (const x of xs) this.disposables.add(x);
  }
  private add(m: THREE.Mesh | THREE.Points, order: number): void {
    m.frustumCulled = false;
    m.matrixAutoUpdate = false;
    m.renderOrder = order;
    this.scene.add(m);
  }
  /** The game's meter round each frame's drawing, if it has one (a GPU timer, a fence): called just before and just after. */
  meter: { start(gl: WebGL2RenderingContext): void; end(gl: WebGL2RenderingContext): void } | null = null;
  /** The WebGL context is lost: nothing can be drawn until it's back. */
  lost = false;
  /** How many times it's been lost. */
  losses = 0;
  /** Let go (`dispose`): it draws nothing and takes nothing on the GPU from then on. */
  disposed = false;
  private readonly onContextLost = () => {
    this.lost = true;
    this.losses++;
    this.onLost?.(true);
  };
  private readonly onContextBack = () => {
    this.lost = false;
    // (The game's own pictures' pages came back empty: every picture on them copied again with the next frame.)
    for (const p of this.pages) for (const s of p.live) this.queue(s);
    this.onLost?.(false);
  };
  /** Called as the WebGL context is lost (true) and as it's back (false): then the game loads the pages again and hands them to `refill`. */
  onLost: ((lost: boolean) => void) | null = null;
  /** The atlas's pages put on the GPU (as the engine is made, and again after a lost context): each straight from its decoded picture. */
  refill(pages: readonly Page[]): void {
    if (this.disposed || this.lost) return;
    this.renderer.initTexture(this.map);
    pages.forEach((p, i) => this.fillPage(p, i));
  }
  /** (`refill`, `load`) Page `i` put on the atlas, straight from its decoded picture. */
  private fillPage(p: Page, i: number): void {
    const A = this.atlas;
    const src = new THREE.Texture(p.img as HTMLCanvasElement);
    src.flipY = false;
    src.premultiplyAlpha = false;
    this.renderer.copyTextureToTexture(src, this.map, null, new THREE.Vector3(A.at[i]!.x, A.at[i]!.y, A.at[i]!.layer));
    src.dispose();
  }

  /** What placing a point reads (`PLACE`), and with it what the fog and the tint read (`LIT`). */
  private placed(): Record<string, THREE.IUniform> {
    const u = this.u;
    return { uFocus: u.uFocus, uRight: u.uRight, uAhead: u.uAhead, uBend: u.uBend, uFogSet: u.uFogSet };
  }
  private lit(): Record<string, THREE.IUniform> {
    const u = this.u;
    return { ...this.placed(), uTint: u.uTint, uSky: u.uSky, uStops: u.uStops, uHorizon: u.uHorizon, uPools: u.uPools, uPoolSet: u.uPoolSet, uPoolUp: u.uPoolUp };
  }

  /** A texture of pixel art: sampled nearest, no mipmaps, its bytes as they are. */
  private textureOf(img: TexImageSource, smooth = false): THREE.Texture {
    const t = new THREE.Texture(img as HTMLCanvasElement);
    // (Smooth: a picture drawn smooth at one size and shown at another, a label's text or a pawn. Shown smaller than its pixels it's
    // filtered, with smaller copies of itself, and its color is stored times its alpha, so a soft edge never takes a dark fringe from
    // the clear pixels beside it; shown bigger, nearest: never smoothed up (Eric, Dec 9: "the pawn should always be sharp"; town/sharp.ts).
    // (A figure's shader picks its level itself since Dec 17: nearest down to SHARP_DOWN of its size, SPRITE_FS.)
    // Everything else is pixel art: each texel as it is.)
    t.magFilter = THREE.NearestFilter;
    t.minFilter = smooth ? THREE.LinearMipmapLinearFilter : THREE.NearestFilter;
    t.generateMipmaps = smooth;
    t.flipY = false;
    t.premultiplyAlpha = smooth;
    t.colorSpace = THREE.NoColorSpace;
    t.needsUpdate = true;
    this.keep(t);
    return t;
  }

  /** A picture of the game's own (a canvas: a pawn, an outfit) as a texture, made once; `again`: its pixels changed. */
  private ownTexture(img: TexImageSource, again = false, smooth = false): THREE.Texture {
    let t = this.own.get(img as object);
    if (!t) this.own.set(img as object, (t = this.textureOf(img, smooth)));
    else if (again) t.needsUpdate = true;
    return t;
  }
  /**
   * A picture of the game's own put on the GPU ahead of the frame that first shows it (a ride's frames, a few a frame as it loads): on
   * a page, copied with the next frame drawn, before it's drawn; a figure's first frame with a new picture then costs nothing. True: it
   * was put there now (false: it already was).
   */
  warm(img: TexImageSource): boolean {
    if (this.spots.has(img as object) || this.own.has(img as object)) return false;
    if (!this.spotOf(img)) this.renderer.initTexture(this.ownTexture(img, false, true));
    return true;
  }
  /** A picture of the game's own is on the GPU now (copied onto its page, or a texture of its own). */
  has(img: TexImageSource): boolean {
    const s = this.spots.get(img as object);
    return s ? !s.queued : this.own.has(img as object);
  }
  /** (The game changed a picture of its own: put on the GPU again before the next frame.) */
  touch(img: TexImageSource): void {
    const s = this.spots.get(img as object);
    if (!s) return void (this.own.has(img as object) && this.ownTexture(img, true));
    const [w, h] = sizeOf(img);
    // (A new size: a new place.)
    if (w !== s.w || h !== s.h) return void (this.forget(img), this.spotOf(img));
    this.queue(s);
  }

  /**
   * The game's own pictures (a name tag, a pawn dressed, a ride's frame, the sun, a cloud) on shared pages (Dec 8, neon's second audit,
   * section 2 #1: each had a texture, a material and a draw of its own, so a crowd was a draw a figure): one page holds many, and
   * everything on one page is one draw of its kind (the labels, the smooth figures, the sky's pictures). Smooth (filtered, with smaller
   * copies for when it's shown small, its color times its alpha); a crisp label's texels are read as they are (LABEL_FS). A picture
   * bigger than a page, or with every page full: a texture of its own, as before.
   */
  private readonly pages: OwnPage[] = [];
  private readonly spots = new WeakMap<object, Spot>();
  /** (`copies`) The picture being copied onto a page: never put on the GPU itself. */
  private readonly copySrc = new THREE.Texture();
  private readonly copyAt = new THREE.Vector2();
  /** A picture's spot on a page, made now if it has none (its copy waiting for the next frame drawn); null: none to be had. */
  private spotOf(img: TexImageSource): Spot | null {
    let s = this.spots.get(img as object) ?? null;
    if (s) return s;
    const [w, h] = sizeOf(img);
    if (!w || !h) return null;
    for (const p of this.pages) if ((s = this.place(p, img, w, h))) break;
    // (Every page full: one mostly let go is packed again with what's still on it; else a new page.)
    if (!s) {
      const p = this.pages.find((q) => q.dead > (OWN_PAGE * OWN_PAGE) / 2);
      if (p) s = (this.repack(p), this.place(p, img, w, h));
    }
    if (!s && this.pages.length < OWN_PAGES) s = this.place(this.newPage(), img, w, h);
    if (s) this.spots.set(img as object, s);
    else this.unplaced++;
    return s;
  }
  private place(p: OwnPage, img: TexImageSource, w: number, h: number): Spot | null {
    const at = p.shelves.fit(w, h);
    if (!at) return null;
    const s: Spot = { page: p, img, x: at.x, y: at.y, w, h, u0: at.x / OWN_PAGE, v0: at.y / OWN_PAGE, u1: (at.x + w) / OWN_PAGE, v1: (at.y + h) / OWN_PAGE, queued: false };
    p.live.add(s);
    this.queue(s);
    return s;
  }
  private queue(s: Spot): void {
    if (s.queued) return;
    s.queued = true;
    s.page.queued.push(s);
  }
  /** Page `p` packed again with the pictures still on it (each copied again); one that no longer fits goes, and is placed again when next shown. */
  private repack(p: OwnPage): void {
    this.repacks++;
    p.shelves.clear();
    p.dead = 0;
    for (const s of [...p.live]) {
      const at = p.shelves.fit(s.w, s.h);
      if (!at) {
        p.live.delete(s);
        this.spots.delete(s.img as object);
        continue;
      }
      Object.assign(s, { x: at.x, y: at.y, u0: at.x / OWN_PAGE, v0: at.y / OWN_PAGE, u1: (at.x + s.w) / OWN_PAGE, v1: (at.y + s.h) / OWN_PAGE });
      this.queue(s);
    }
  }
  private newPage(): OwnPage {
    const tex = new THREE.DataTexture(null, OWN_PAGE, OWN_PAGE, THREE.RGBAFormat, THREE.UnsignedByteType);
    // (Smaller than its pixels: filtered, from smaller copies; bigger: nearest, never smoothed up (Dec 9, town/sharp.ts). A figure's
    // shader picks the level itself: nearest down to SHARP_DOWN of its size, Dec 17.)
    tex.magFilter = THREE.NearestFilter;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.generateMipmaps = true;
    tex.flipY = false;
    tex.premultiplyAlpha = true;
    tex.colorSpace = THREE.NoColorSpace;
    // (Its room made with no pixels handed over: the pictures are copied in.)
    tex.source.dataReady = false;
    tex.needsUpdate = true;
    this.keep(tex);
    this.renderer.initTexture(tex);
    const p: OwnPage = { tex, shelves: new Shelves(OWN_PAGE, OWN_GAP), live: new Set(), dead: 0, queued: [] };
    this.pages.push(p);
    return p;
  }
  /**
   * The pictures waiting copied onto their pages, each page's smaller copies made once after its last: with each frame drawn, and by the
   * game ahead of one (under a loading card).
   */
  copyPictures(inFrame = false): number {
    const c0 = this.copied;
    for (const p of this.pages) {
      const q = p.queued;
      if (!q.length) continue;
      let last = -1;
      for (let i = 0; i < q.length; i++) if (p.live.has(q[i]!) && sizeOf(q[i]!.img)[0] > 0) last = i;
      for (let i = 0; i <= last; i++) {
        const s = q[i]!;
        // (Let go meanwhile, or its canvas emptied: rides.ts frees a ride's frames so.)
        if (!p.live.has(s) || sizeOf(s.img)[0] <= 0) continue;
        // (The page's smaller copies made once, after its last picture.)
        p.tex.generateMipmaps = i === last;
        this.copied++;
        this.copySrc.image = s.img;
        this.renderer.copyTextureToTexture(this.copySrc, p.tex, null, this.copyAt.set(s.x, s.y));
      }
      for (const s of q) s.queued = false;
      q.length = 0;
      p.tex.generateMipmaps = true;
    }
    this.copySrc.image = null;
    if (inFrame) this.peak = Math.max(this.peak, this.copied - c0);
    return this.copied - c0;
  }
  /** (Tests) How many of the game's own pictures were copied onto their pages, ever; and how many found no page (each a texture of its own). */
  copied = 0;
  unplaced = 0;
  /** (Tests) The most pictures copied onto pages inside one frame (`draw`), and how many times a page was packed again. */
  peak = 0;
  repacks = 0;
  /** (Tests) The game's own pictures' pages: how many, the pictures on them, how many were copied onto them and how many found none. */
  ownPages(): { pages: number; pictures: number; copied: number; unplaced: number; peak: number; repacks: number } {
    return { pages: this.pages.length, pictures: this.pages.reduce((n, p) => n + p.live.size, 0), copied: this.copied, unplaced: this.unplaced, peak: this.peak, repacks: this.repacks };
  }
  /**
   * (Tests) A hash of what the GPU holds on the atlas, every texel of every layer read back (FNV-1a over the bytes), and its layers: a
   * later visit's must be the first's. Allocates and stalls: a test asks, never a frame.
   */
  atlasSum(): { layers: number; hash: string } | null {
    if (this.lost || this.disposed) return null;
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const tex = (this.renderer.properties.get(this.map) as { __webglTexture?: WebGLTexture }).__webglTexture;
    if (!tex) return null;
    const A = this.atlas;
    const was = gl.getParameter(gl.FRAMEBUFFER_BINDING) as WebGLFramebuffer | null;
    const fb = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    const buf = new Uint8Array(A.W * A.H * 4);
    let h = 0x811c9dc5;
    for (let l = 0; l < A.layers; l++) {
      gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, tex, 0, l);
      gl.readPixels(0, 0, A.W, A.H, gl.RGBA, gl.UNSIGNED_BYTE, buf);
      for (let i = 0; i < buf.length; i += 4) h = Math.imul(h ^ (buf[i]! | (buf[i + 1]! << 8) | (buf[i + 2]! << 16) | (buf[i + 3]! << 24)), 16777619);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, was);
    gl.deleteFramebuffer(fb);
    return { layers: A.layers, hash: (h >>> 0).toString(16) };
  }

  cssW = 1;
  cssH = 1;
  resize(W: number, H: number, DPR: number): void {
    this.W = W;
    this.H = H;
    this.DPR = DPR;
    this.renderer.setPixelRatio(DPR);
    // (Whole device pixels, the last one past the box's edge: `cssW`, `cssH` are the size its canvas is laid out at, so the page shows
    // each of its pixels on one of the screen's. Dec 22: 730 px at a ratio of 1.25 is 912.5, and the browser stretched 912 over it.)
    this.cssW = Math.ceil(W * DPR - 1e-6) / DPR;
    this.cssH = Math.ceil(H * DPR - 1e-6) / DPR;
    this.renderer.setSize(this.cssW + 1e-7, this.cssH + 1e-7, false);
  }

  /**
   * The hour's look: the sky's colors, the tint, the fog, how strongly the lights shine. The first is taken as it is; with
   * `look.easeS`, a later one's colors (the sky, the tint, the haze, the lights' strength) are eased to (`draw`), so the hour turns
   * without a step. The fog's distances are the camera's and always taken at once.
   */
  setLight(l: Light): void {
    const to = this.lightTo;
    for (let i = 0; i < 5 && i < l.sky.length; i++) setRgb(to.sky[i]!, l.sky[i]!);
    for (let i = 0; i < 5 && i < l.stops.length; i++) this.u.uStops.value[i] = l.stops[i]!;
    // (A tint of no strength has no color of its own: the one on screen is kept, so a tint coming on doesn't pass through black.)
    if (l.tintA > 0) {
      const t = setRgb(TINT, l.tint);
      to.tint.set(t.x, t.y, t.z, l.tintA);
    } else to.tint.w = 0;
    to.glow = l.glow;
    to.haze = l.haze;
    if (this.look.sun && l.lit) to.lit.fromArray(l.lit);
    else to.lit.setScalar(1);
    if (this.look.sun && l.shade) to.shade.fromArray(l.shade);
    else to.shade.setScalar(1);
    this.setFog(l.fogNear, l.fogFar, l.fogWide);
    if (!this.lit0 || this.look.easeS <= 0) this.easeLight(1);
    else this.easing = true;
    this.lit0 = true;
  }
  /**
   * The fog alone (the camera's reach changed: a zoom): where it starts and ends from the focus, and its sideways stretch. Taken at
   * once; the hour's colors aren't touched.
   */
  setFog(near: number, far: number, wide: number): void {
    const f = this.u.uFogSet.value;
    f.set(near, far, wide, f.w);
  }
  /** The hour's colors, where they're easing to; and whether any were ever set. */
  private readonly lightTo = { sky: [0, 1, 2, 3, 4].map(() => new THREE.Vector3(0.5, 0.7, 1)), tint: new THREE.Vector4(0, 0, 0, 0), glow: 0, haze: 0, lit: new THREE.Vector3(1, 1, 1), shade: new THREE.Vector3(1, 1, 1) };
  private lit0 = false;
  private easing = false;
  /** Moves the hour's colors a share `k` (0 to 1) of the way to where they're going. */
  private easeLight(k: number): void {
    const u = this.u;
    const to = this.lightTo;
    // (A tint coming on from nothing starts in its own color.)
    if (u.uTint.value.w <= 0) u.uTint.value.set(to.tint.x, to.tint.y, to.tint.z, 0);
    for (let i = 0; i < u.uSky.value.length; i++) u.uSky.value[i]!.lerp(to.sky[i]!, k);
    u.uTint.value.lerp(to.tint, k);
    u.uSunLit.value.lerp(to.lit, k);
    u.uSunShade.value.lerp(to.shade, k);
    u.uGlow.value += (to.glow - u.uGlow.value) * k;
    u.uFogSet.value.w += (to.haze - u.uFogSet.value.w) * k;
    // (There, within a step of a color's byte: it stops.)
    this.easing = k < 1 && (Math.abs(to.glow - u.uGlow.value) > 1e-3 || Math.abs(to.haze - u.uFogSet.value.w) > 1e-3 || dist4(u.uTint.value, to.tint) > 1e-6 || u.uSunLit.value.distanceToSquared(to.lit) > 1e-6 || u.uSunShade.value.distanceToSquared(to.shade) > 1e-6 || this.skyEasing());
    if (k < 1 && !this.easing) this.easeLight(1);
  }

  private skyEasing(): boolean {
    const sky = this.u.uSky.value;
    for (let i = 0; i < sky.length; i++) if (sky[i]!.distanceToSquared(this.lightTo.sky[i]!) > 1e-6) return true;
    return false;
  }

  /** The ground's colors (again: snow lying, or gone): each square's texel painted from its kind, light and dark like a board. */
  setGround(colors: WorldData["ground"]["colors"], beyond: Color): void {
    const g = this.world.ground;
    const d = this.squares.image.data as Uint8Array;
    for (let r = 0; r < g.d; r++)
      for (let c = 0; c < g.w; c++) {
        const k = colors[Math.min(g.kind[r * g.w + c]!, colors.length - 1)]!;
        const col = (c + r) & 1 ? k.dark : k.light;
        const i = (r * g.w + c) * 4;
        d[i] = (col >> 16) & 255;
        d[i + 1] = (col >> 8) & 255;
        d[i + 2] = col & 255;
        d[i + 3] = Math.round(k.seam * 255);
      }
    this.squares.needsUpdate = true;
    (this.groundU.uBeyond!.value as THREE.Vector3).copy(rgb(beyond));
  }

  /**
   * Snow falling (`flakes` of them in a box round the focus; 0: none) and lying on the roofs (`cover`, 0 to 1, in `color`).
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
      name: "snow",
      vertexShader: SNOW_VS,
      fragmentShader: SNOW_FS,
      uniforms: { ...this.placed(), uShow: { value: 1 }, uTime: { value: 0 }, uBox: { value: new THREE.Vector3(18, 18, 9) }, uFall: { value: new THREE.Vector4(fall[0], fall[1], 0.12, 0.15) }, uSize: { value: new THREE.Vector3(1, 1, 4) }, uColor: { value: c } },
      transparent: true,
      depthWrite: false,
    });
    this.snow = new THREE.Points(geo, mat);
    this.add(this.snow, ORDER.snow);
  }
  /**
   * How much of the snowfall shows: `share` (0 to 1) of the flakes `setSnow` made, which starts at all of them. One number on the
   * snow's material, so a storm can build or ease (the token maze's blizzard) with nothing made again.
   */
  snowShow(share: number): void {
    if (this.snow) (this.snow.material as THREE.ShaderMaterial).uniforms.uShow!.value = Math.min(1, Math.max(0, share));
  }
  /**
   * The stars for this box (made again only when it changes): each its place (CSS px from the top left), its size (px), how bright
   * (0 to 1) and its twinkle's phase (-1: it doesn't). Shown by `starShine`, only where the sky shows.
   */
  setStars(list: readonly { x: number; y: number; s: number; a: number; p: number }[]): void {
    if (this.stars) {
      this.scene.remove(this.stars);
      this.stars.geometry.dispose();
      this.disposables.delete(this.stars.geometry);
    } else {
      const mat = new THREE.ShaderMaterial({ name: "stars", vertexShader: STAR_VS, fragmentShader: STAR_FS, uniforms: { uView: this.u.uView, uTint: this.u.uTint, ...this.starU }, ...OVER, ...NOTHING });
      this.keep(mat);
      this.stars = new THREE.Points(new THREE.BufferGeometry(), mat);
      this.stars.frustumCulled = false;
      this.stars.renderOrder = ORDER.stars;
    }
    const pos = new Float32Array(list.length * 3);
    const star = new Float32Array(list.length * 4);
    list.forEach((st, i) => {
      pos[i * 3] = st.x;
      pos[i * 3 + 1] = st.y;
      star.set([st.s, st.a, st.p, 0], i * 4);
    });
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    geo.setAttribute("aStar", new THREE.BufferAttribute(star, 4));
    this.keep(geo);
    this.stars.geometry = geo;
    this.scene.add(this.stars);
  }
  /** How strongly the stars shine (the night's weight, 0 to 1). */
  starShine(a: number): void {
    this.starU.uStars.value.x = a;
  }
  /**
   * A picture in the sky for this frame (the sun, the moon, a cloud): its top left (x, y) and size on the screen (CSS px), `alpha`
   * strong. Drawn over the sky's colors and only where the sky shows, so the world stands in front of it.
   */
  skyPic(img: TexImageSource, x: number, y: number, w: number, h: number, alpha: number): void {
    if (alpha <= 0.004) return;
    const sp = this.spotOf(img);
    const tex = sp ? sp.page.tex : this.ownTexture(img, false, true);
    const b = this.skyBatch(tex);
    // (Whole device pixels: a cloud's cells land pixel for pixel, as the old renderer drew them.)
    const d = this.DPR;
    const x0 = Math.round(x * d);
    const y0 = Math.round(y * d);
    b.add(x0, y0, 0, 0, Math.round((x + w) * d) - x0, Math.round((y + h) * d) - y0, 0, sp?.u0 ?? 0, sp?.v0 ?? 0, sp?.u1 ?? 1, sp?.v1 ?? 1, alpha);
  }
  /** (Tests) How many flakes fall. */
  get flakes(): number {
    return this.snow ? this.snow.geometry.getAttribute("aSeed").count : 0;
  }
  /** (Tests) The share of them that shows (`snowShow`). */
  get snowShare(): number {
    return this.snow ? ((this.snow.material as THREE.ShaderMaterial).uniforms.uShow!.value as number) : 0;
  }

  /** Where the ground wraps: `x` in the copy of the world nearest the focus. */
  private near(x: number): number {
    const g = this.world.ground;
    return g.wrapX ? this.lens.x + ((((x - this.lens.x + g.w / 2) % g.w) + g.w) % g.w) - g.w / 2 : x;
  }

  /** The figures, marks and labels of a frame: `begin`, then each, then `draw`. */
  begin(): void {
    for (const b of this.batches.values()) b.n = 0;
    for (const b of this.labels.values()) b.n = 0;
    for (const b of this.skyPics.values()) b.n = 0;
    this.atlasFigures.n = 0;
    this.flats.n = 0;
    this.figures = 0;
  }
  /**
   * A mark on the ground for this frame: round (x, y), `half` squares to each side. "press": a square's face dimmed, a border on its
   * edge; "edge": the border alone; "ring": a round with a line round it; "drop": a droplet, a bright round in a soft rim over a faint
   * shadow. `border`: the line's width, of `half` (under 1).
   */
  mark(kind: "press" | "edge" | "ring" | "drop", x: number, y: number, half: number, border: number, color: Color, alpha: number): void {
    if (alpha <= 0.004) return;
    this.flats.addFlat(this.near(x), y, 0, half, half, alpha, color, (kind === "press" ? 1 : kind === "edge" ? 2 : kind === "ring" ? 3 : 4) + Math.min(0.99, Math.max(0.01, border)));
  }
  /**
   * Decals: one picture of the game's own (a canvas) and the flat four-cornered patches of the world that show parts of it (each its
   * corners, bottom left, bottom right, top right, top left, and the part of the picture: 0 to 1 across and down). Made once; they
   * stand with the static world (in each copy of it where the ground wraps). Lying on a wall (a sign's lettering), or `solid`: things
   * of their own that hide what's behind them (a table's top).
   */
  decals(img: TexImageSource, quads: readonly { pts: readonly [P3, P3, P3, P3]; u0: number; v0: number; u1: number; v1: number; box?: readonly number[] }[], solid = false): void {
    if (!quads.length) return;
    const position = new Float32Array(quads.length * 12);
    const uv = new Float32Array(quads.length * 8);
    const box = new Float32Array(quads.length * 16);
    const index = new Uint16Array(quads.length * 6);
    quads.forEach((q, i) => {
      q.pts.forEach((p, k) => position.set(p, i * 12 + k * 3));
      // (`box`: the block it's on, blocks.ts `boundsOf`: it goes when the block does. None: it always stands.)
      for (let k = 0; k < 4; k++) box.set(q.box ?? [0, 0, 1e6, 1e6], i * 16 + k * 4);
      uv.set([q.u0, q.v1, q.u1, q.v1, q.u1, q.v0, q.u0, q.v0], i * 8);
      index.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3], i * 6);
    });
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(position, 3));
    geo.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
    geo.setAttribute("aBox", new THREE.BufferAttribute(box, 4));
    geo.setIndex(new THREE.BufferAttribute(index, 1));
    // (On a wall: before it by a hair, seen from its front only, and it hides nothing. Solid: a thing of its own.)
    const mat = new THREE.ShaderMaterial({ name: "signs", vertexShader: DECAL_VS, fragmentShader: SPRITE_FS, defines: { OWN: 1, FADES: 1 }, uniforms: { ...this.lit(), map: { value: this.ownTexture(img) }, uCut: this.u.uCut, uWay: this.u.uWay, uNear: solid ? { value: 0 } : { value: 0.05 } }, side: solid ? THREE.DoubleSide : THREE.FrontSide, ...(solid ? STANDS : { depthWrite: false }) });
    this.keep(geo, mat);
    this.standing(geo, mat);
  }
  /**
   * Small things that face the camera, all from one picture of the game's own (the pieces on the park's tables): each its foot
   * (x, y, z), its size (squares), its part of the picture, and `ox`: how far across the screen from its foot it's drawn (squares; a
   * clock's digits side by side over one spot). One mesh, one draw. A slot may start empty (null). The set that comes back puts one
   * of them somewhere else, or takes it away: the game calls it when something changes, and nothing is written in a frame otherwise.
   */
  sprites(img: TexImageSource, list: readonly (OwnSprite | null)[]): SpriteSet {
    const n = list.length;
    const position = new Float32Array(n * 12);
    const corner = new Float32Array(n * 8);
    const uv = new Float32Array(n * 8);
    const index = new Uint16Array(n * 6);
    const write = (i: number, q: OwnSprite | null) => {
      for (let k = 0; k < 4; k++) {
        const left = k === 0 || k === 3;
        position[i * 12 + k * 3] = q?.x ?? 0;
        position[i * 12 + k * 3 + 1] = q?.y ?? 0;
        position[i * 12 + k * 3 + 2] = q?.z ?? 0;
        // (None: its four corners on one point, nothing drawn.)
        corner[i * 8 + k * 2] = q ? (q.ox ?? 0) + (left ? -q.w / 2 : q.w / 2) : 0;
        corner[i * 8 + k * 2 + 1] = q && k >= 2 ? q.h : 0;
        uv[i * 8 + k * 2] = q ? (left ? q.u0 : q.u1) : 0;
        uv[i * 8 + k * 2 + 1] = q ? (k < 2 ? q.v1 : q.v0) : 0;
      }
    };
    list.forEach((q, i) => {
      write(i, q);
      index.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3], i * 6);
    });
    const geo = new THREE.BufferGeometry();
    const attrs = [new THREE.BufferAttribute(position, 3), new THREE.BufferAttribute(corner, 2), new THREE.BufferAttribute(uv, 2)];
    for (const a of attrs) a.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute("position", attrs[0]!);
    geo.setAttribute("aCorner", attrs[1]!);
    geo.setAttribute("uv", attrs[2]!);
    geo.setAttribute("aLayer", new THREE.BufferAttribute(new Float32Array(n * 4), 1));
    geo.setAttribute("aColor", new THREE.BufferAttribute(new Uint8Array(n * 16), 4, true));
    geo.setIndex(new THREE.BufferAttribute(index, 1));
    const mat = new THREE.ShaderMaterial({ name: "tables", vertexShader: SPRITE_VS, fragmentShader: SPRITE_FS, defines: { OWN: 1 }, uniforms: { ...this.lit(), map: { value: this.ownTexture(img) }, uCut: this.u.uCutS, uNear: this.u.uNear }, side: THREE.DoubleSide, ...STANDS });
    this.keep(geo, mat);
    this.statics.push(geo);
    // (The box its sprites stand in, grown as one is put farther out: an empty slot stands nowhere.)
    const box = { x0: Infinity, x1: -Infinity, y0: Infinity, y1: -Infinity };
    const grow = (q: OwnSprite) => {
      for (const st of boxes) {
        const k = st.mesh.parent?.position.x ?? 0;
        st.x0 = Math.min(st.x0, q.x - 1 + k);
        st.x1 = Math.max(st.x1, q.x + 1 + k);
        st.y0 = Math.min(st.y0, q.y - 1);
        st.y1 = Math.max(st.y1, q.y + 1);
      }
    };
    const boxes = n ? this.standing(geo, mat, box) : [];
    for (const q of list) if (q) grow(q);
    // (Only the slots written are uploaded, as one part, with the next frame that draws the set: `OwnSet`.)
    const set = new OwnSet(n, attrs, (i, q) => {
      write(i, q);
      if (q) grow(q);
    });
    set.on = boxes.map((st) => st.mesh);
    this.ownSets.push(set);
    return set;
  }
  /** (`decals`, `sprites`) A mesh of the game's own standing with the static world, in each copy of it. */
  private standing(geo: THREE.BufferGeometry, mat: THREE.Material, box?: { x0: number; x1: number; y0: number; y1: number }): Stand[] {
    // (The box its corners' feet lie in on the ground; `box`: the game's, for a set whose empty slots lie nowhere.)
    let bb = box;
    if (!bb) {
      geo.computeBoundingBox();
      const b = geo.boundingBox!;
      bb = { x0: b.min.x, x1: b.max.x, y0: b.min.y, y1: b.max.y };
    }
    const out: Stand[] = [];
    for (const group of this.copies) {
      const m = new THREE.Mesh(geo, mat);
      m.matrixAutoUpdate = false;
      m.frustumCulled = false;
      m.renderOrder = ORDER.sprite;
      group.add(m);
      m.updateMatrixWorld(true);
      const k = group.position.x;
      const st = { mesh: m, x0: bb.x0 + k, x1: bb.x1 + k, y0: bb.y0, y1: bb.y1 };
      this.stands.push(st);
      out.push(st);
    }
    return out;
  }
  /** A label for this frame (after `begin`, before `draw`). */
  label(l: LabelDraw): void {
    if (l.alpha <= 0.004) return;
    // (On a page, or a texture of its own. A crisp picture's texels are whole or clear, so its color times its alpha is its color.)
    const sp = this.spotOf(l.img);
    const tex = sp ? sp.page.tex : this.ownTexture(l.img, false, true);
    const b = this.labelBatch(tex);
    // (Its corners in device pixels from its world point, up the screen: whole ones, so its text lands pixel for pixel.)
    const d = this.DPR;
    const x0 = Math.round((l.dx - l.ax * l.w) * d);
    const top = Math.round((l.dy - l.ay * l.h) * d);
    const [u0, u1, v0, v1] = sp ? [sp.u0 + l.u0 * (sp.u1 - sp.u0), sp.u0 + l.u1 * (sp.u1 - sp.u0), sp.v0 + l.v0 * (sp.v1 - sp.v0), sp.v0 + l.v1 * (sp.v1 - sp.v0)] : [l.u0, l.u1, l.v0, l.v1];
    b.add(this.near(l.x), l.y, l.z, x0, x0 + Math.round(l.w * d), -(top + Math.round(l.h * d)), -top, u0, v0, u1, v1, l.alpha, l.crisp ? 1 : 0, 0, l.depth);
    b.near = Math.min(b.near, l.depth);
  }
  /** (The game is done with a picture of its own, a label's or a figure's: its texture is let go.) */
  forget(img: TexImageSource): void {
    // (On a page: its room let go; a page with nothing left on it starts again empty.)
    const sp = this.spots.get(img as object);
    if (sp) {
      this.spots.delete(img as object);
      const p = sp.page;
      if (p.live.delete(sp)) p.dead += sp.w * sp.h;
      if (!p.live.size) (p.shelves.clear(), (p.dead = 0));
      return;
    }
    const t = this.own.get(img as object);
    if (!t) return;
    // (Its mesh, geometry and material go with it, and the engine keeps no hold on any of them: the picture itself can go.)
    for (const m of [this.labels, this.batches, this.skyPics]) {
      const b = m.get(t);
      if (!b) continue;
      this.scene.remove(b.mesh);
      b.dispose();
      this.disposables.delete(b);
      m.delete(t);
    }
    t.dispose();
    this.disposables.delete(t);
    this.own.delete(img as object);
  }
  /** The labels drawn from texture `tex` (a page of the game's own pictures, or a picture's own): one mesh, one draw. */
  private labelBatch(tex: THREE.Texture): Batch {
    let b = this.labels.get(tex);
    if (!b) {
      const mat = new THREE.ShaderMaterial({ name: "name tags", vertexShader: LABEL_VS, fragmentShader: LABEL_FS, uniforms: { ...this.placed(), map: { value: tex }, uView: this.u.uView }, depthTest: false, depthWrite: false, transparent: true, ...OVER_PRE });
      b = new Batch(mat, ORDER.label, 16, true);
      this.labels.set(tex, b);
      this.scene.add(b.mesh);
      this.keep(b);
    }
    return b;
  }
  /**
   * The smooth figures drawn from texture `tex`: one mesh. No depth written (Dec 8, the audit's section 6): a nearer pawn's soft edge
   * never cuts a hole in one behind it. Its figures are written the farthest first (`Batch` sorted), and the meshes the farthest first
   * (`draw`, by `far`).
   */
  private smoothBatch(tex: THREE.Texture): Batch {
    let b = this.batches.get(tex);
    if (!b) {
      const mat = new THREE.ShaderMaterial({ name: "pawns", vertexShader: SPRITE_VS, fragmentShader: SPRITE_FS, defines: { SMOOTH: 1, OWN: 1, SHARP_DOWN: SHARP_DOWN.toFixed(4) }, uniforms: { ...this.lit(), map: { value: tex }, uCut: this.u.uCutS, uNear: this.u.uNear }, side: THREE.DoubleSide, transparent: true, depthWrite: false, ...OVER_PRE });
      b = new Batch(mat, ORDER.smooth, 16, true);
      this.batches.set(tex, b);
      this.scene.add(b.mesh);
      this.keep(b);
    }
    return b;
  }
  /** The sky's pictures drawn from texture `tex`: one mesh. */
  private skyBatch(tex: THREE.Texture): Batch {
    let b = this.skyPics.get(tex);
    if (!b) {
      const mat = new THREE.ShaderMaterial({ name: "sun, moon and clouds", vertexShader: SKY_PIC_VS, fragmentShader: SKY_PIC_FS, uniforms: { map: { value: tex }, uView: this.u.uView, uTint: this.u.uTint }, ...OVER_PRE, ...NOTHING });
      b = new Batch(mat, ORDER.skyPic, 4);
      this.skyPics.set(tex, b);
      this.scene.add(b.mesh);
      this.keep(b);
    }
    return b;
  }
  /**
   * Readies the first frame, under the loading card (Dec 8: the first frame took about 2 s on a slowed phone, nearly all of it work
   * done once): the game's pictures handed over so far copied onto their pages, a page and its draws made, and every shader program
   * compiled (all asked for at once, so a GPU that can compiles them side by side) and used once, each in a frame drawn and never shown,
   * one after another after one `pause` (Dec 8: a pause between each was a frame a program, 3 s at a fourth town's load beside three
   * others on a software GPU); then each program's link checked, and one that failed said (Three.js's own check is off: the constructor).
   * The first frame shown then costs a frame.
   */
  async warmUp(pause: () => Promise<void> = async () => {}, step: EngineStep = () => {}, sliceMs = 40): Promise<void> {
    if (this.disposed || this.lost) return;
    step("shaders", 0);
    this.copyPictures();
    const p = (this.pages[0] ?? this.newPage()).tex;
    this.labelBatch(p);
    this.smoothBatch(p);
    this.skyBatch(p);
    // (One thing drawn with each material: drawing it alone uses its program, its uniforms looked up. What it shows is whatever its
    // buffers hold, nothing yet: the next frame, the first shown, draws over all of it.)
    const all: THREE.Object3D[] = [];
    const one = new Map<THREE.Material, THREE.Object3D>();
    this.scene.traverse((o) => {
      const m = (o as THREE.Mesh).material;
      if (!m || Array.isArray(m)) return;
      all.push(o);
      if (!one.has(m)) one.set(m, o);
    });
    const was = all.map((o) => o.visible);
    // (Dec 9) Every program asked for at once, and waited for without blocking: where the GPU offers KHR_parallel_shader_compile, `isReady`
    // reads each one's COMPLETION_STATUS_KHR, so the links (on Windows, HLSL compiled by ANGLE on D3D11, often 100 ms or more each) go
    // side by side in the GPU process while the card's bar moves. Without it, as before. A context lost or the engine let go meanwhile
    // stops the wait (a lost program never reports done).
    await programsReady(this.renderer, this.scene, this.camera, () => this.disposed || this.lost);
    if (this.disposed || this.lost) return;
    await pause();
    const list = [...one.values()];
    let t = performance.now();
    for (let i = 0; i < list.length; i++) {
      if (this.disposed || this.lost) break;
      const o = list[i]!;
      const name = ((o as THREE.Mesh).material as THREE.Material).name;
      step("shaders", i / list.length, name ? `Compiling the ${name}…` : undefined);
      for (const x of all) x.visible = x === o;
      this.renderer.render(this.scene, this.camera);
      // (A frame every `sliceMs`: the GPU compiles what was used as that frame goes out, the card naming the last. A frame after
      // each one cost about 0.7 s more on a slowed phone, Dec 8.)
      if (performance.now() - t > sliceMs) {
        all.forEach((x, k) => (x.visible = was[k]!));
        await pause();
        t = performance.now();
      }
    }
    all.forEach((o, i) => (o.visible = was[i]!));
    if (this.disposed || this.lost) return;
    // (Each answered from what the GPU process already said of the program as it was used: no wait.)
    const gl = this.renderer.getContext();
    for (const p of this.renderer.info.programs ?? []) if (!gl.getProgramParameter(p.program, gl.LINK_STATUS)) console.error(`world engine: shader ${p.name} didn't link: ${gl.getProgramInfoLog(p.program)}`);
  }
  /** The meshes that stand with the world, written now and then (the moving pictures', the game's sprite sets'): `waiting`. */
  private readonly statics: THREE.BufferGeometry[] = [];
  /**
   * (Tests) The parts of those meshes' buffers waiting to go to the GPU: all of them, and the most on one buffer. A mesh off the screen is
   * never written, so this stays small however long it stays off (Dec 8, neon's second audit, #1).
   */
  waiting(): { parts: number; most: number } {
    let parts = 0;
    let most = 0;
    for (const g of this.statics)
      for (const a of Object.values(g.attributes) as THREE.BufferAttribute[]) {
        parts += a.updateRanges.length;
        most = Math.max(most, a.updateRanges.length);
      }
    return { parts, most };
  }
  /** (Tests) What the engine holds on the GPU: geometries, textures and shader programs, as Three.js counts them; and the game's own pictures it keeps. */
  held(): { geometries: number; textures: number; programs: number; kept: number } {
    const i = this.renderer.info;
    return { geometries: i.memory.geometries, textures: i.memory.textures, programs: i.programs?.length ?? 0, kept: this.disposables.size };
  }
  /** A figure for this frame. Of two on one spot, the one given later is in front. */
  figure(f: FigureDraw): void {
    if (f.alpha <= 0.004) return;
    let b = this.atlasFigures;
    let u0 = f.u0;
    let v0 = f.v0;
    let u1 = f.u1;
    let v1 = f.v1;
    let layer = 0;
    let depth = 0;
    if (f.pic) {
      // One of the atlas's pictures: its place there.
      const A = this.atlas;
      const pl = A.at[f.pic.page];
      if (!pl) return;
      u0 = (pl.x + f.pic.x) / A.W;
      u1 = (pl.x + f.pic.x + f.pic.w) / A.W;
      v0 = (pl.y + f.pic.y) / A.H;
      v1 = (pl.y + f.pic.y + f.pic.h) / A.H;
      layer = pl.layer;
    } else {
      // A picture of the game's own (a pawn, a ride's frame: drawn smooth, shown at any size): a mesh for each, filtered and
      // blended, after everything solid. They're drawn the farthest first (`draw` orders the meshes by `far`).
      if (!f.img) return;
      const sp = this.spotOf(f.img);
      const tex = sp ? sp.page.tex : this.ownTexture(f.img, false, true);
      if (sp) ((u0 = sp.u0 + f.u0 * (sp.u1 - sp.u0)), (u1 = sp.u0 + f.u1 * (sp.u1 - sp.u0)), (v0 = sp.v0 + f.v0 * (sp.v1 - sp.v0)), (v1 = sp.v0 + f.v1 * (sp.v1 - sp.v0)));
      const own = this.smoothBatch(tex);
      b = own;
      if (project(this.lens, this.near(f.x), f.y, 0, SPOT)) ((depth = SPOT.depth - f.over), (own.far = Math.max(own.far, depth)));
    }
    const x = this.near(f.x);
    const x0 = -f.ax * f.w;
    const z1 = f.ay * f.h;
    if (f.shrunk && f.img) layer = 1;
    b.add(x, f.y, f.z, x0, x0 + f.w, z1 - f.h, z1, f.flip ? u1 : u0, v0, f.flip ? u0 : u1, v1, f.alpha, layer, Math.min(1, ++this.figures / 255), depth);
  }
  /**
   * A shadow on the ground under a foot at (x, y), for this frame: an ellipse flat to the screen, `rx` squares across and `ry` up
   * at the foot's size, `alpha` dark. Drawn on the ground only, under every figure.
   */
  shadow(x: number, y: number, rx: number, ry: number, alpha: number): void {
    if (alpha > 0.004 && rx > 0 && ry > 0) this.flats.addShadow(this.near(x), y, rx, ry, alpha);
  }

  /** Draws the frame: the camera as `lens` has it, the figures, marks and labels given since `begin`. `dt`: seconds since the last. */
  draw(dt = 0): void {
    // (Nothing can be drawn on a lost context, or by an engine let go.)
    if (this.lost || this.disposed) return;
    const l = this.lens;
    const u = this.u;
    this.time += dt;
    // (The hour turning: its colors a step nearer, about `easeS` to arrive; the pools as strong as the lights; the flames' time.)
    if (this.easing && dt > 0) this.easeLight(1 - Math.exp((-3 * dt) / this.look.easeS));
    u.uPoolSet.value.z = this.look.pools ? this.look.pools.strength * u.uGlow.value : 0;
    u.uFlick.value.x = this.time;
    const m: number[] = SCRATCH;
    worldMatrix(l, m);
    this.camera.matrix.fromArray(m);
    this.camera.matrixWorld.fromArray(m);
    this.camera.matrixWorldInverse.copy(this.camera.matrixWorld).invert();
    projectionMatrix(l, m);
    this.camera.projectionMatrix.fromArray(m);
    this.camera.projectionMatrixInverse.copy(this.camera.projectionMatrix).invert();
    u.uFocus.value.set(l.x, l.y, 0);
    u.uRight.value.set(l.right[0]!, l.right[1]!);
    u.uAhead.value.set(l.ahead[0]!, l.ahead[1]!);
    u.uBend.value.set(l.curve, l.curveX, l.upright ? 1 : 0, 0);
    u.uView.value.set(Math.round(this.cssW * this.DPR), Math.round(this.cssH * this.DPR));
    const ax = l.ahead[0]!;
    const ay = l.ahead[1]!;
    cutPlane(u.uCut.value, l, this.cut);
    u.uWay.value = this.cut === null ? -1e6 : this.way;
    cutPlane(u.uCutS.value, l, this.cutSprites);
    // The sky's line (device px, from the bottom): the game's, or where a level ray lands.
    const hy = this.skyline ?? l.cy - l.F * Math.tan((l.pitch * Math.PI) / 180);
    u.uHorizon.value.set(Math.max(1, hy) * this.DPR, this.H * this.DPR);
    (this.groundU.uSeamPx!.value as number) = 0.5 * this.DPR;
    (this.groundU.uGrid!.value as THREE.Vector2).set(Math.round(l.x), Math.round(l.y));
    // Only the chunks the camera can show: nearer than the fog's end, ahead of the camera, and not off to a side of the box (each
    // with a chunk's own reach to spare). By day no light shines, and its meshes aren't drawn at all.
    // (The blocks are there up to four squares past the fog's end, the shader's PAST.)
    const fog = Math.min(u.uFogSet.value.y, 1e5) + 4;
    const wide = Math.max(1, u.uFogSet.value.z);
    const side = (1.15 * this.W) / (2 * l.F);
    const lit = u.uGlow.value > 0.004;
    for (const c of this.chunks) {
      const reach = c.reach;
      const far = fog + reach;
      const ex = c.x - l.x;
      const ey = c.y - l.y;
      const ahead = ex * ax + ey * ay;
      const across = ex * l.right[0]! + ey * l.right[1]!;
      c.mesh.visible = (lit || !c.glow) && ahead > -l.back - reach && (across * across) / (wide * wide) + ahead * ahead < far * far && Math.abs(across) - reach < (ahead + l.back + reach) * side;
      // (The blocks nearest first: what's behind them fails the depth test before it's shaded.)
      if (c.kind === "block") c.mesh.renderOrder = ORDER.block + Math.min(0.9, Math.max(0, ahead + l.back + reach) / 400);
    }
    // The game's own meshes standing with the world: a copy whose box is past the fog's end isn't drawn.
    for (const st of this.stands) {
      const dx = Math.max(st.x0 - l.x, 0, l.x - st.x1);
      const dy = Math.max(st.y0 - l.y, 0, l.y - st.y1);
      st.mesh.visible = (dx * dx) / (wide * wide) + dy * dy < (fog + 1) * (fog + 1);
    }
    // The moving pictures, and the game's sprites written since their last drawn frame: only what's drawn now goes to the GPU.
    this.anims.step(this.time * 1000);
    for (const s of this.ownSets) s.flush();
    for (const b of this.batches.values()) {
      // (The farthest first: a nearer one's soft edge is blended over it.)
      b.mesh.renderOrder = ORDER.smooth + Math.max(0, 0.9 - b.far / 500);
      b.far = 0;
      b.end();
    }
    for (const b of this.labels.values()) {
      b.mesh.renderOrder = ORDER.label + Math.max(0, 0.9 - b.near / 500);
      b.near = Infinity;
      b.end();
    }
    for (const b of this.skyPics.values()) b.end();
    if (this.stars) {
      const su = this.starU.uStars.value;
      su.y = this.time;
      su.z = this.DPR;
      this.stars.visible = su.x > 0.004;
    }
    this.atlasFigures.end();
    this.flats.end();
    if (this.snow) {
      const su = (this.snow.material as THREE.ShaderMaterial).uniforms;
      su.uTime!.value = this.time;
      (su.uSize!.value as THREE.Vector3).set(0.06 * l.F * this.DPR, 2.2 * this.DPR, 4.5 * this.DPR);
    }
    // (The game's own pictures new this frame, onto their pages: a game hands them over between frames (`copyPictures`), so most frames
    // copy none.)
    this.copyPictures(true);
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    this.meter?.start(gl);
    this.renderer.render(this.scene, this.camera);
    this.meter?.end(gl);
  }

  /** A world point on the screen (CSS px). False: behind the camera. */
  project(x: number, y: number, z: number, out: { x: number; y: number; depth: number; k: number }): boolean {
    return project(this.lens, this.near(x), y, z, out);
  }
  /** The ground point under a screen point (CSS px). False: the sky. */
  ground(sx: number, sy: number, out: { x: number; y: number }): boolean {
    return toGround(this.lens, sx, sy, out);
  }

  /** What the last frame cost the GPU's driver: draw calls and triangles; the static world's meshes; the lights whose pools were baked. */
  stats(): { calls: number; triangles: number; meshes: number; drawn: Record<string, number>; lamps: number } {
    const r = this.renderer.info.render;
    const drawn: Record<string, number> = {};
    for (const c of this.chunks) if (c.mesh.visible) drawn[c.kind] = (drawn[c.kind] ?? 0) + 1;
    return { calls: r.calls, triangles: r.triangles, meshes: this.chunks.length, drawn, lamps: this.lamps };
  }
  /** (Tests) How many lights' pools were baked. */
  private lamps = 0;

  /**
   * (Tests) The frame's pixels, RGBA, rows from the top, in the canvas's own pixels as a 2D context's `getImageData` takes them (Dec 7:
   * until then CSS pixels, so the town's specs read the wrong rows on a screen of 2 or 3): drawn again and read at once. Outside the
   * canvas: transparent black, as `getImageData` gives.
   */
  pixels(x: number, y: number, w: number, h: number): Uint8ClampedArray<ArrayBuffer> {
    this.draw(0);
    const gl = this.renderer.getContext();
    const cw = gl.drawingBufferWidth;
    const ch = gl.drawingBufferHeight;
    w = Math.max(1, Math.round(w));
    h = Math.max(1, Math.round(h));
    x = Math.round(x);
    y = Math.round(y);
    const out = new Uint8ClampedArray(new ArrayBuffer(w * h * 4));
    // (The part inside the canvas, read in one go; GL's rows run from the bottom.)
    const x0 = Math.max(0, x);
    const y0 = Math.max(0, y);
    const x1 = Math.min(cw, x + w);
    const y1 = Math.min(ch, y + h);
    if (x1 <= x0 || y1 <= y0) return out;
    const rw = x1 - x0;
    const rh = y1 - y0;
    const buf = new Uint8Array(new ArrayBuffer(rw * rh * 4));
    gl.readPixels(x0, ch - y1, rw, rh, gl.RGBA, gl.UNSIGNED_BYTE, buf);
    for (let j = 0; j < rh; j++) out.set(buf.subarray((rh - 1 - j) * rw * 4, (rh - j) * rw * 4), ((y0 - y + j) * w + (x0 - x)) * 4);
    return out;
  }

  /**
   * Lets everything of the GPU's go, and the WebGL context itself: the browser holds only so many (Safari's are few), and one let
   * go only when the canvas is collected could run them out over a long session of visits.
   */
  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    const canvas = this.renderer.domElement;
    canvas.removeEventListener("webglcontextlost", this.onContextLost);
    canvas.removeEventListener("webglcontextrestored", this.onContextBack);
    this.onLost = null;
    this.setSnow(0);
    for (const d of this.disposables) d.dispose();
    this.disposables.clear();
    this.layer?.dispose();
    this.layer = null;
    this.renderer.dispose();
    // (A context lost already has nothing to give back.)
    if (!this.lost) this.renderer.forceContextLoss();
  }
}
const SCRATCH: number[] = new Array<number>(16).fill(0);
const SPOT = { x: 0, y: 0, depth: 0, k: 0 };
const TINT = new THREE.Vector3();
/** (Vector4 has no distance of its own) How far apart two, squared: nothing made. */
const dist4 = (a: THREE.Vector4, b: THREE.Vector4): number => (a.x - b.x) ** 2 + (a.y - b.y) ** 2 + (a.z - b.z) ** 2 + (a.w - b.w) ** 2;
