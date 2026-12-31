/**
 * The 16 boss homes as boxes (Nov 5, final art; drawn by hand on the weekly plan usage). Their fronts stay the game's
 * (town/houses/*.ts, Timber's and Dash's too since the street town's copy, Nov 5); this gives each its own sides and roof
 * in its own material, replacing the mockup's guessed ones (box.ts, which worked them out from the front's pixels).
 *
 * Each home's body columns, eave and ridge were measured from its front's silhouette (the tallest opaque pixel in each
 * column above its foot), so the roof faces meet the front's outline exactly.
 *
 *   gardener   Puddles' Botanical Garden   glass walls in green frames, a glass gable roof (panes catching the sky)
 *   smudgy     Smudgy's Art Gallery         pale stone, framed pictures for windows, a turf roof garden behind its hedge
 *   folio      Folio's Folded House         folded paper walls, a striped paper gable
 *   alfil      Alfil's Pyramid              sandstone courses, a stepped pyramid running back to its point (no walls)
 *   timber     Timber's Lumber Lodge        logs, a hipped shingle roof along the street
 *   sawyer     Sawyer's Woodshed            logs (its front is a log cabin; the mockup guessed planks), a shingle gable
 *   gingerbread Ginger Igloo                a gingerbread dome iced on top, gumdrops in the crumb (the front is gingerbread;
 *                                           the mockup guessed ice)
 *   grex       Grex's Fireworks        orange-and-yellow striped booth walls, a striped canvas pyramid top (the mockup
 *                                           guessed brick; the front is a painted booth)
 *   clown      Boingo's Funhouse            pink plaster, a striped barrel-vault roof, its blue corner towers carried back
 *   tiger      Babur's Circus               red-and-white canvas walls, a striped tent roof narrowing to its pole
 *   bigboy     Big Boy's Crib               wooden crib slats round, a quilt on the mattress inside, the back rail
 *   blitz      Dash's Kicks                 dark brick, a flat tar roof with its parapet and an air-con box
 *   hopper     Chub & Chirp's Grassland     a turf mound carried back as a dome (the mockup guessed planks)
 *   pig        Wrangler's Stall             a plank counter round, a striped canvas awning roof, posts at the back
 *   moo        Moo & Moon Meadow            a rail fence round a grass paddock, the back fence
 *   hollow     Hollow Peak                  dark crystal rock rising to its peak (no walls)
 *   zebra      Rolling Dough                cream plaster with a brick string course, a flat tar roof behind its parapet and a
 *                                           chimney (Nov 11: the bakery's front is the art's; its box is the director's helper's)
 *   recluse    The Walk-up                  red-brown brick, three rows of arched windows down each side (it's a corner building:
 *                                           its east side faces Seam Avenue), a flat tar roof behind its cornice, a water tank on
 *                                           its bulkhead (Nov 13, the Hidden Boss's)
 *   tower      Battle Tower                 slate glass curtain walls, gold corners, up to where its front melts into the sky (no roof
 *                                           is ever seen: Nov 19, the art's)
 *   birdie     Birdie's Station             warm wooden boards under a low charcoal roof, a window down each side, the big nest of
 *                                           twigs on its ridge (Nov 23)
 *   chandy     Chandy's Swamp               no building: cypresses and brush ringing it (leafy walls on its sides and back, their
 *                                           crowns on top) and the swamp's water filling its middle (Nov 16)
 */
import type { Character } from "../characters/sprite.ts";
import type { LightSpot } from "./houses/kit.ts";
import { HOUSES } from "./houses/index.ts";
import { HOUSE_CHANDY_DOOR } from "./houses/chandy.ts";
import { HOUSE_BIRDIE_DOOR } from "./houses/birdie.ts";
import { HOUSE_BRAMBLE_DOOR } from "./houses/bramble.ts";
import { HOUSE_TOWER_DOOR } from "./houses/tower.ts";
import {
  BASE, blockF, domeRoof, flatRoof, gableRoof, hipRoof, hipWideRoof, quadF, sideArt, SQ, vaultRoof,
  type Face, type SideSpec, type TownBox,
} from "./town-kit.ts";

export type HomeId = "tiger" | "gingerbread" | "grex" | "hollow" | "moo" | "clown" | "bigboy" | "sawyer" | "pig" | "smudgy" | "hopper" | "gardener" | "alfil" | "folio" | "timber" | "blitz" | "zebra" | "recluse" | "chandy" | "birdie" | "bramble" | "tower";

/** A home's box: its sides (null: its roof runs to the ground there), roof, palette, and where its door is on its front. */
interface HomeSpec {
  body: [number, number];
  eave: [number, number] | null;
  side?: SideSpec;
  back?: { h: number; side: SideSpec };
  roof: Face[];
  pal: Record<string, string>;
  taper?: number;
  /** The door's middle on the front (px): the door square is the sidewalk square in front of it. */
  door: number;
}
const ramp = (a: string, b: string, c: string) => ({ a, b, c });
/** Ginger Igloo's dome: its faces high up iced, the rest gingerbread crumb. */
const iced = (faces: Face[]): Face[] => faces.map((f) => (f.pts.reduce((s, p) => s + p[2], 0) / f.pts.length > 62 ? { ...f, tex: "icing" as const } : f));
const roofRamp = (d: string, e: string, f: string) => ({ d, e, f });

export const HOME_SPECS: Record<HomeId, HomeSpec> = {
  gardener: {
    body: [24, 120], eave: [84, 84], door: 70,
    side: { mat: "glass", corner: true, plinth: 6 },
    roof: gableRoof(22, 122, 84, 70, 118, "glass"),
    pal: { ...ramp("#3f6b48", "#bfe3ea", "#e6f6f8"), j: "#bfe3ea", I: "#f2fbfc", g: "#5d8f5f", G: "#3f6b48" },
  },
  smudgy: {
    body: [20, 124], eave: [68, 68], door: 72,
    side: { mat: "stone", rows: [{ y: 22, h: 18, w: 16 }], every: 34, trim: [0], plinth: 5 },
    roof: [...blockF(14, 130, 0, 0.3, 64, 94, "hedge"), ...flatRoof(20, 124, 68, "turf", 0.3, 1), ...blockF(26, 46, 0.55, 0.85, 68, 80, "hedge")],
    pal: { ...ramp("#9c9384", "#cfc6b4", "#ece6d8") },
  },
  folio: {
    body: [16, 112], eave: [52, 62], door: 47,
    side: { mat: "paper", rows: [{ y: 14, h: 14 }], every: 36, corner: false },
    roof: gableRoof(14, 112, 54, 60, 128, "paper"),
    pal: { ...ramp("#c9b89a", "#efe4cf", "#faf5ea"), g: "#faf5ea", G: "#c9b89a" },
  },
  alfil: {
    body: [34, 176], eave: null, door: 104, taper: 0.3,
    roof: hipRoof(30, 180, 0, 104, 142, 0.5, "sand"),
    pal: { ...ramp("#a77a3c", "#d6a95e", "#ecca88") },
  },
  timber: {
    body: [26, 118], eave: [62, 62], door: 66,
    side: { mat: "log", rows: [{ y: 14, h: 14 }], every: 32, corner: false },
    roof: hipWideRoof(20, 122, 60, 58, 98, 95, 0.35, "shingle"),
    pal: { ...ramp("#5a3518", "#8a5428", "#b27a40"), ...roofRamp("#4f3520", "#6e4a2c", "#8f6640") },
  },
  sawyer: {
    body: [20, 114], eave: [62, 62], door: 58,
    side: { mat: "log", rows: [{ y: 16, h: 14 }], every: 34, corner: false },
    roof: [...gableRoof(16, 118, 62, 65, 104, "shingle"), ...blockF(84, 92, 0.25, 0.35, 90, 112, "metal")],
    pal: { ...ramp("#5a3518", "#8a5428", "#b27a40"), ...roofRamp("#4f3520", "#6e4a2c", "#8f6640") },
  },
  gingerbread: {
    body: [28, 104], eave: null, door: 71,
    roof: iced(domeRoof(28, 104, 4, 89, "crumb", 10, 5)),
    pal: { ...ramp("#7a4320", "#a8622f", "#c9884a"), t: "#ff6f9a", u: "#7fd36a", j: "#9fd4ff", G: "#e9e1f0" },
  },
  grex: {
    body: [18, 122], eave: [74, 74], door: 72,
    side: { mat: "stripe", corner: false, trim: [0] },
    roof: hipRoof(16, 124, 74, 72, 124, 0.5, "canvas"),
    pal: { ...ramp("#b8461c", "#ef7a1f", "#f7c23a"), n: "#ef6b1f", o: "#f8c43c" },
  },
  clown: {
    body: [28, 116], eave: [90, 90], door: 72,
    side: { mat: "plaster", rows: [{ y: 24, h: 14, w: 12, arch: true }], every: 30, trim: [0] },
    roof: [
      ...vaultRoof(28, 116, 90, 111, "canvas"),
      ...blockF(14, 28, 0, 0.22, 0, 104, "slate"),
      ...blockF(116, 130, 0, 0.22, 0, 104, "slate"),
    ],
    pal: { ...ramp("#b0365a", "#e8577f", "#f58aa6"), ...roofRamp("#2f4f9a", "#4a6fc8", "#7c9be6"), n: "#e8577f", o: "#f7b2c6", g: "#f7d24a", G: "#c99a2a" },
  },
  tiger: {
    body: [28, 116], eave: [60, 60], door: 70, taper: 0.7,
    side: { mat: "canvas", corner: false, trim: [0] },
    roof: hipRoof(26, 118, 62, 71, 108, 0.5, "canvas"),
    pal: { ...ramp("#9e2a2a", "#d63a3a", "#f6efe4"), n: "#d63a3a", o: "#f6efe4" },
  },
  bigboy: {
    body: [18, 126], eave: [86, 86], door: 72,
    side: { mat: "slat", corner: false, trim: [0, 1, 2, 80] },
    back: { h: 86, side: { mat: "slat", corner: false, trim: [0, 1, 2, 80] } },
    roof: [
      quadF([22, 0.08, 30], [122, 0.08, 30], [122, 0.92, 30], [22, 0.92, 30], "quilt", "u"),
      ...blockF(16, 22, 0.92, 1, 0, 94, "plank"),
      ...blockF(122, 128, 0.92, 1, 0, 94, "plank"),
    ],
    pal: { ...ramp("#5e3b22", "#8f5a32", "#b47a45"), n: "#9fc3e6", o: "#f2f6fb", g: "#b47a45", G: "#8f5a32" },
  },
  blitz: {
    body: [22, 122], eave: [98, 98], door: 95,
    side: { mat: "brick", rows: [{ y: 22, h: 14 }, { y: 50, h: 14 }], every: 30, trim: [0, 3] },
    roof: [...flatRoof(22, 122, 98), ...blockF(100, 116, 0.06, 0.3, 98, 109, "metal", "tar")],
    pal: { ...ramp("#1f2030", "#33354a", "#4a4d66"), g: "#2fd6c8", G: "#1a8f86" },
  },
  hopper: {
    body: [4, 140], eave: null, door: 87,
    roof: domeRoof(4, 140, 0, 68, "turf", 10, 5),
    pal: {},
  },
  pig: {
    body: [12, 128], eave: [40, 40], door: 72,
    side: { mat: "plank", corner: false, trim: [0] },
    back: { h: 70, side: { mat: "plank", corner: false } },
    roof: [
      quadF([10, 0, 95], [130, 0, 95], [130, 1, 82], [10, 1, 82], "canvas", "t"),
      ...blockF(12, 16, 0.9, 0.95, 0, 84, "plank"),
      ...blockF(124, 128, 0.9, 0.95, 0, 84, "plank"),
    ],
    pal: { ...ramp("#5e3b22", "#8c5a33", "#ad7744"), n: "#f1e6cf", o: "#c8423a" },
  },
  moo: {
    body: [8, 136], eave: [22, 22], door: 72, taper: 0.8,
    side: { mat: "log", corner: false, trim: [0] },
    back: { h: 22, side: { mat: "log", corner: false } },
    roof: flatRoof(10, 134, 12, "grass").map((f) => ({ ...f, rim: false })),
    pal: { ...ramp("#5e3b22", "#8a5a33", "#b07a48") },
  },
  // (Rolling Dough, Nov 11: its parapet stands 121 px over its foot from x 9 to 134; the walls run 12 to 132; its door's middle at 91.)
  zebra: {
    body: [12, 132], eave: [118, 118], door: 91,
    side: { mat: "plaster", rows: [{ y: 40, h: 22 }, { y: 76, h: 22 }], every: 34, trim: [0, 14] },
    roof: [...flatRoof(12, 132, 118), ...blockF(98, 114, 0.2, 0.42, 118, 134, "clay", "tar")],
    pal: { ...ramp("#c9b38c", "#efe2c4", "#fbf3df"), g: "#a8483a", G: "#7a2e26" },
  },
  // (The Walk-up, Nov 13: its cornice's cap 10 px under the picture's top, 208 px over its foot (218), from x 4 to 140; the walls 8 to
  // 136; the stair bulkhead and its water tank on the roof; the front door's middle at 90 (houses/recluse.ts HOUSE_RECLUSE_DOOR).)
  recluse: {
    body: [8, 136], eave: [208, 208], door: 90,
    side: { mat: "brick", rows: [{ y: 33, h: 25, arch: true }, { y: 77, h: 25, arch: true }, { y: 121, h: 25, arch: true }], every: 28, trim: [0, 18, 154], plinth: 49 },
    roof: [...flatRoof(8, 136, 208), ...blockF(96, 122, 0.25, 0.6, 208, 222, "clay", "tar"), ...blockF(100, 118, 0.3, 0.55, 222, 236, "plank", "plank")],
    pal: { ...ramp("#6e4a3c", "#93412f", "#a8523b"), g: "#87684f", G: "#5d4636" },
  },
  // (Chandy's Swamp, Nov 16: no building. Its sides and back are the trees and brush ringing it, under its front cypresses' crowns (118 px),
  // their crowns along the top; inside, the water, low (6 px over the sidewalk). Its door is its boardwalk (houses/chandy.ts).)
  // (Birdie's Station, Nov 23: its walls x 10 to 133, 103 px over its foot (244), the red stripe and fascia to 107; a low roof, its ridge
  // 130 over the foot from x 26 to 118; the nest on the ridge, x 3 to 141, up to about 174 (houses/birdie.ts's notes). The nest's twigs
  // in the hedge's keys (r s S), the roof's shingles in its ramp.)
  birdie: {
    body: [10, 133], eave: [105, 105], door: HOUSE_BIRDIE_DOOR,
    side: { mat: "plank", rows: [{ y: 30, h: 18 }], every: 34, trim: [0], plinth: 8 },
    roof: [...hipWideRoof(6, 137, 105, 26, 118, 130, 0.5, "shingle"), ...blockF(8, 136, 0.08, 0.62, 118, 168, "hedge")],
    pal: { ...ramp("#7a4a26", "#a8683a", "#c98a52"), ...roofRamp("#25272c", "#34373e", "#4a4e57"), r: "#c9a46a", s: "#7a5530", S: "#5a3c20", g: "#f6e7c4", G: "#c9b48a" },
  },
  // (Bramble's Honey Tree, Dec 28: the trunk x 40 to 110, bark (planks in its colors) up its sides to its crown, a box of leaves from 118 to
  // 168 px over its foot.)
  bramble: {
    body: [40, 110], eave: [120, 120], door: HOUSE_BRAMBLE_DOOR,
    side: { mat: "plank", corner: false },
    roof: blockF(34, 110, 0.05, 0.6, 118, 168, "hedge"),
    pal: { ...ramp("#2f1c10", "#6f4727", "#926238"), r: "#86b04a", s: "#56893a", S: "#33602b" },
  },
  chandy: {
    body: [4, 140], eave: [118, 118], door: HOUSE_CHANDY_DOOR,
    side: { mat: "foliage", corner: false },
    back: { h: 118, side: { mat: "foliage", corner: false } },
    roof: flatRoof(4, 140, 6, "water").map((f) => ({ ...f, rim: false })),
    pal: { ...ramp("#1f3d1f", "#2f5a2a", "#4f8a3c"), ...roofRamp("#1d3a2c", "#284c37", "#4b7d5d"), r: "#7aae4c", s: "#4f8a3c", S: "#2f5a2a" },
  },
  // (The Battle Tower, Nov 19: its shaft x 12 to 131, solid up to 458 px over its foot (houses/tower.ts); its base, 8 px wider each side,
  // stands out as a front only. The sides are slate glass in gold corners; no roof: its front dissolves into the sky from there.)
  tower: {
    body: [12, 132], eave: [458, 458], door: HOUSE_TOWER_DOOR,
    side: { mat: "glass", trim: [0] },
    roof: [],
    pal: { ...ramp("#20232a", "#2a3446", "#5a6a84"), g: "#c8860d", G: "#8a5c08" },
  },
  hollow: {
    body: [28, 124], eave: null, door: 81, taper: 0.55,
    roof: hipRoof(28, 124, 0, 56, 128, 0.4, "crystal"),
    pal: { ...ramp("#1d1530", "#3a2b57", "#8a78c8") },
  },
};

/** What a home's palette falls back to (wood for posts and planks, a red-and-cream canvas). */
const HOME_DEFAULTS = { a: "#8a6a4a", b: "#a8875f", c: "#c8aa7e", d: "#5e3b22", e: "#8a5a33", f: "#b07a48", n: "#d84545", o: "#fbf3e6", l: "#7a4a2c" };
/** The homes' depth from the front line back (squares) and the front's inset on its lot. */
export const HOME_DEPTH = 2.3;
export const HOME_INSET = 0.45;

// (Copied in for the street town, Nov 5: Timber's and Dash's fronts are the game's own copies of the drafts, town/houses/timber.ts and
// blitz.ts, the same pictures with their signs' faces added, so their names show on their signs; the game's home id for Dash's is "dash".)
function frontOf(id: HomeId): { ch: Character; lights: readonly LightSpot[]; sign?: TownBox["sign"] } {
  const h = HOUSES[id === "blitz" ? "dash" : id];
  return { ch: h.ch, lights: h.lights, sign: h.sign };
}
const cache = new Map<string, TownBox>();
/** A home as a box (its lot is 4 squares across, Alfil's 6; 3 deep). */
export function homeBox(id: HomeId): TownBox {
  const hit = cache.get(id);
  if (hit) return hit;
  const s = HOME_SPECS[id];
  const f = frontOf(id);
  const pal = { ...BASE, ...HOME_DEFAULTS, ...s.pal };
  const L = Math.round(HOME_DEPTH * SQ);
  const side = s.side ?? { mat: "plaster" };
  // A tapered home's sides run in toward the back, so each is a little longer than the depth.
  const slant = s.taper && s.taper < 1 ? Math.hypot(L, ((s.body[1] - s.body[0]) / 2) * (1 - s.taper)) : L;
  const b: TownBox = {
    id: `home-${id}`,
    front: f.ch,
    lights: f.lights,
    sign: f.sign,
    lot: { w: id === "alfil" ? 6 : 4, d: 3 },
    inset: HOME_INSET,
    depth: HOME_DEPTH,
    body: { x0: s.body[0], x1: s.body[1] },
    left: s.eave ? sideArt(`home-${id}-L`, pal, side, Math.round(slant), s.eave[0], true) : null,
    right: s.eave ? sideArt(`home-${id}-R`, pal, side, Math.round(slant), s.eave[1], false) : null,
    back: s.back ? sideArt(`home-${id}-B`, pal, s.back.side, Math.round((s.body[1] - s.body[0]) * (s.taper ?? 1)), s.back.h, false) : undefined,
    roof: s.roof,
    roofPal: pal,
    taper: s.taper ?? 1,
  };
  cache.set(id, b);
  return b;
}
export const HOME_DOOR_PX: Record<HomeId, number> = Object.fromEntries(Object.entries(HOME_SPECS).map(([k, v]) => [k, v.door])) as Record<HomeId, number>;
