/**
 * The token dungeon's pictures (Dec 18): a few pieces of Christmas pixel art painted once on one small page as the screen opens (pines,
 * the forest's tall spruces, presents, a candy cane, the big tree at the goal), your pawn and the minions' "!". Kept light: one page of
 * 256 x 300 pixels.
 */
import type { Pic } from "../world/types.ts";

export const ART_W = 256;
export const ART_H = 300;
/** Each picture's place on the page. */
export const ART = {
  pine: { page: 0, x: 0, y: 0, w: 24, h: 36 },
  smallPine: { page: 0, x: 26, y: 0, w: 18, h: 27 },
  presentRed: { page: 0, x: 46, y: 0, w: 12, h: 11 },
  presentGreen: { page: 0, x: 60, y: 0, w: 12, h: 11 },
  cane: { page: 0, x: 74, y: 0, w: 7, h: 18 },
  snowbank: { page: 0, x: 84, y: 0, w: 20, h: 8 },
  bigTree: { page: 0, x: 0, y: 40, w: 40, h: 66 },
  fence: { page: 0, x: 44, y: 40, w: 24, h: 16 },
  presentGold: { page: 0, x: 72, y: 40, w: 14, h: 13 },
  // (The forest, Eric, Dec 18: "bigger trees ... as tall as the eye can see": spruces six to eight tiles tall and two lower ones.)
  spruceA: { page: 0, x: 0, y: 112, w: 34, h: 186 },
  spruceB: { page: 0, x: 38, y: 130, w: 32, h: 168 },
  spruceC: { page: 0, x: 74, y: 148, w: 30, h: 150 },
  spruceMid: { page: 0, x: 108, y: 210, w: 28, h: 88 },
  spruceLow: { page: 0, x: 140, y: 236, w: 26, h: 62 },
  // (Santa's workshop at the end of the last stretch: Eric, Dec 19, "a little workshop that sits at the end of the path".)
  workshop: { page: 0, x: 110, y: 0, w: 72, h: 62 },
  // (The wall of ice the Abominable Snowman waits behind: Eric, Dec 19.)
  iceWall: { page: 0, x: 186, y: 0, w: 24, h: 16 },
  // (The faces of what shuts a tile, solids.ts: each opaque, its edge pixels repeated round it (`FACES`), so no other picture bleeds in.)
  snowTop: { page: 0, x: 172, y: 70, w: 24, h: 24 },
  woodsTop: { page: 0, x: 200, y: 70, w: 24, h: 24 },
  fenceTop: { page: 0, x: 228, y: 70, w: 24, h: 24 },
  iceTop: { page: 0, x: 172, y: 98, w: 24, h: 24 },
  planks: { page: 0, x: 200, y: 98, w: 24, h: 14 },
  iceSide: { page: 0, x: 228, y: 98, w: 24, h: 13 },
  snowSide: { page: 0, x: 200, y: 118, w: 24, h: 8 },
  snowSlope: { page: 0, x: 228, y: 120, w: 24, h: 7 },
  snowStep: { page: 0, x: 172, y: 126, w: 24, h: 6 },
} satisfies Record<string, Pic>;
/** Pixels a tile: a picture `w` pixels wide stands `w / ART_PX` tiles wide. */
export const ART_PX = 24;

type G = CanvasRenderingContext2D;
const px = (g: G, x: number, y: number, w: number, h: number, c: string) => {
  g.fillStyle = c;
  g.fillRect(x, y, w, h);
};

/** A pine of `tiers` tiers in a `w` x `h` box at (x0, y0): dark green, lit on its left, snow on each tier's edge, a trunk. */
function pine(g: G, x0: number, y0: number, w: number, h: number, tiers: number, star = false) {
  const trunkH = Math.round(h * 0.13);
  const cx = x0 + w / 2;
  px(g, Math.round(cx - w * 0.09), y0 + h - trunkH, Math.max(2, Math.round(w * 0.18)), trunkH, "#6b4426");
  const body = h - trunkH;
  const tierH = Math.round(body / (tiers * 0.72));
  for (let t = 0; t < tiers; t++) {
    const top = y0 + Math.round((t * (body - tierH)) / Math.max(1, tiers - 1)) + (star ? 3 : 0);
    const half = (w / 2) * (0.55 + (0.45 * (t + 1)) / tiers);
    const th = Math.min(tierH, y0 + body - top);
    for (let y = 0; y < th; y++) {
      const hw = Math.max(0.5, (half * (y + 1)) / th);
      const l = Math.round(cx - hw);
      const r = Math.round(cx + hw);
      px(g, l, top + y, r - l, 1, "#1d6136");
      px(g, l, top + y, Math.max(1, Math.round((r - l) * 0.4)), 1, "#2f8a4c");
      // (Snow along the tier's lower edge, every other pixel, and its tip.)
      if (y === th - 1) for (let x = l; x < r; x += 2) px(g, x, top + y, 1, 1, "#eef6fb");
      if (y === 0) px(g, Math.round(cx) - 1, top, 2, 1, "#eef6fb");
    }
  }
  if (star) {
    px(g, Math.round(cx) - 1, y0, 2, 5, "#ffd84a");
    px(g, Math.round(cx) - 3, y0 + 2, 6, 1, "#ffd84a");
    // (Baubles.)
    const balls = ["#e0483c", "#ffd84a", "#4aa3e0", "#e0483c", "#f2f2f2", "#ffd84a"];
    balls.forEach((c, i) => px(g, Math.round(cx - w * 0.3 + ((i * 37) % Math.round(w * 0.6))), y0 + 12 + i * 8, 2, 2, c));
  }
}

/**
 * A tall spruce in a `w` x `h` box at (x0, y0): a narrow crown of drooping layers, each wider at its foot (a saw edge), dark green with
 * its left side lit and its right in shade, snow along each layer's lower edge and on its tip, a short trunk. `seed` varies the edges.
 */
function spruce(g: G, x0: number, y0: number, w: number, h: number, seed: number) {
  let s = seed * 9301 + 49297;
  const rnd = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
  const trunkH = Math.max(4, Math.round(h * 0.06));
  const cx = x0 + w / 2;
  px(g, Math.round(cx - w * 0.08), y0 + h - trunkH, Math.max(3, Math.round(w * 0.16)), trunkH, "#5a3a20");
  px(g, Math.round(cx - w * 0.08), y0 + h - trunkH, 1, trunkH, "#7a5230");
  const body = h - trunkH;
  const layerH = Math.max(6, Math.round(w * 0.3));
  const jag: number[] = [];
  for (let y = 0; y < body; y++) {
    const t = (y % layerH) / layerH;
    if (y % layerH === 0) {
      jag.length = 0;
      jag.push(Math.round(rnd() * 2) - 1, Math.round(rnd() * 2) - 1);
    }
    // (The crown widens toward its foot; each layer starts narrow and droops out wide.)
    const base = (w / 2) * (0.1 + 0.9 * Math.pow((y + 2) / body, 0.85));
    const hw = Math.max(0.6, base * (0.62 + 0.38 * t));
    const l = Math.round(cx - hw) + (t > 0.7 ? jag[0]! : 0);
    const r = Math.round(cx + hw) + (t > 0.7 ? jag[1]! : 0);
    const n = Math.max(1, r - l);
    px(g, l, y0 + y, n, 1, "#1d6136");
    px(g, l, y0 + y, Math.max(1, Math.round(n * 0.38)), 1, "#2f8a4c");
    px(g, r - Math.max(1, Math.round(n * 0.28)), y0 + y, Math.max(1, Math.round(n * 0.28)), 1, "#154a29");
    // (Snow along each layer's lower edge: its left two thirds, every other pixel on the row above.)
    if (y % layerH === layerH - 1) px(g, l, y0 + y, Math.max(1, Math.round(n * 0.66)), 1, "#eef6fb");
    if (y % layerH === layerH - 2) for (let x = l + (y & 1); x < l + n * 0.5; x += 2) px(g, x, y0 + y, 1, 1, "#d6e6f0");
  }
  px(g, Math.round(cx) - 1, y0, 2, 2, "#eef6fb");
}

function present(g: G, x0: number, y0: number, box: string, ribbon: string) {
  px(g, x0, y0 + 3, 12, 8, box);
  px(g, x0, y0 + 3, 12, 1, "rgba(255,255,255,0.35)");
  px(g, x0 + 5, y0 + 3, 2, 8, ribbon);
  px(g, x0, y0 + 6, 12, 2, ribbon);
  px(g, x0 + 3, y0, 3, 3, ribbon);
  px(g, x0 + 6, y0, 3, 3, ribbon);
}

function cane(g: G, x0: number, y0: number) {
  for (let y = 4; y < 18; y++) px(g, x0 + 4, y0 + y, 2, 1, (y >> 1) % 2 ? "#e0483c" : "#f7f7f7");
  const hook = [
    [1, 0], [2, 0], [3, 0], [4, 1], [5, 2], [5, 3], [0, 1], [0, 2], [0, 3],
  ];
  hook.forEach(([x, y], i) => px(g, x0 + x!, y0 + y!, 1, 1, i % 2 ? "#e0483c" : "#f7f7f7"));
  px(g, x0 + 4, y0 + 2, 2, 2, "#f7f7f7");
  // (Its side in shade, so its white stripes read against the snow.)
  px(g, x0 + 6, y0 + 3, 1, 15, "#a8342a");
}

function snowbank(g: G, x0: number, y0: number) {
  for (let x = 0; x < 20; x++) {
    const hgt = Math.round(3 + 4 * Math.sin((Math.PI * (x + 0.5)) / 20));
    px(g, x0 + x, y0 + 8 - hgt, 1, hgt, "#f4f8fc");
    px(g, x0 + x, y0 + 7, 1, 1, "#cbd9e6");
  }
}

function fence(g: G, x0: number, y0: number) {
  for (const x of [1, 11, 21]) {
    px(g, x0 + x, y0 + 2, 2, 14, "#7a5230");
    px(g, x0 + x, y0 + 1, 2, 1, "#eef6fb");
  }
  for (const y of [5, 10]) {
    px(g, x0, y0 + y, 24, 2, "#8f6239");
    px(g, x0, y0 + y - 1, 24, 1, "#eef6fb");
  }
}

/**
 * The wall of ice in front of the Abominable Snowman (24 by 16, a tile wide and two thirds of one tall, so your pawn behind it shows
 * over it): two courses of ice blocks laid like bricks, each block with a glint on its top edge, under a cap of snow.
 */
function iceWall(g: G, x0: number, y0: number) {
  const ICE = "#a9d8f0";
  const LIGHT = "#e4f6fd";
  const LINE = "#4b8db8";
  px(g, x0, y0 + 4, 24, 12, ICE);
  for (const [y, off] of [[4, 0], [10, 4]] as const) {
    px(g, x0, y0 + y, 24, 1, LINE);
    for (let x = off; x < 24; x += 8) {
      px(g, x0 + x, y0 + y, 1, 6, LINE);
      px(g, x0 + x + 2, y0 + y + 2, 3, 1, LIGHT);
    }
  }
  px(g, x0, y0 + 15, 24, 1, LINE);
  for (let x = 0; x < 24; x++) {
    const h = 2 + Math.round(2 * Math.sin((Math.PI * (x + 0.5)) / 24));
    px(g, x0 + x, y0 + 5 - h, 1, h, "#f4f8fc");
  }
}

/**
 * Santa's little workshop, seen from the path (72 by 62): a log cabin under a snowed-in red roof, a brick chimney, a green door with a
 * wreath between two candy-cane posts, a lit window each side, a string of lights under the eave, and snow drifted against its foot.
 */
export function workshop(g: G, x0: number, y0: number) {
  const LOG = "#7a5230";
  const SEAM = "#5e3d22";
  const SNOW = "#f4f8fc";
  const SHADE = "#cbd9e6";
  // The chimney, behind the roof, with its cap of snow.
  px(g, x0 + 50, y0 + 5, 8, 18, "#8f4a3a");
  for (let y = 8; y < 22; y += 4) px(g, x0 + 50, y0 + y, 8, 1, "#6e372b");
  px(g, x0 + 49, y0 + 3, 10, 3, SNOW);
  px(g, x0 + 49, y0 + 5, 10, 1, SHADE);
  // The walls: logs, a seam between each.
  px(g, x0 + 6, y0 + 30, 60, 30, LOG);
  for (let y = 34; y < 60; y += 5) px(g, x0 + 6, y0 + y, 60, 1, SEAM);
  px(g, x0 + 6, y0 + 30, 2, 30, SEAM);
  px(g, x0 + 64, y0 + 30, 2, 30, SEAM);
  // The roof: a gable, red under a thick cap of snow, its eave hanging past the walls.
  for (let y = 8; y <= 32; y++) {
    const half = Math.round(2 + ((y - 8) * 34) / 24);
    px(g, x0 + 36 - half, y0 + y, half * 2, 1, "#a33a2e");
    // (The snow lies on the slope: the outer pixels of each row, and the whole top.)
    const cap = y < 15 ? half : 5;
    px(g, x0 + 36 - half, y0 + y, cap, 1, SNOW);
    px(g, x0 + 36 + half - cap, y0 + y, cap, 1, SNOW);
    if (y >= 15) {
      px(g, x0 + 36 - half + cap, y0 + y, 1, 1, SHADE);
      px(g, x0 + 36 + half - cap - 1, y0 + y, 1, 1, SHADE);
    }
  }
  px(g, x0 + 2, y0 + 32, 68, 2, SNOW);
  px(g, x0 + 2, y0 + 34, 68, 1, SHADE);
  // Icicles and a string of lights under the eave.
  for (const [x, h] of [[5, 3], [13, 2], [22, 4], [47, 3], [57, 2], [65, 4]] as const) px(g, x0 + x, y0 + 35, 1, h, "#dcecf7");
  ["#e0483c", "#ffd84a", "#2f8a4c"].forEach((c, k) => {
    for (let x = 9 + k * 4; x < 64; x += 12) px(g, x0 + x, y0 + 36, 2, 2, c);
  });
  // The windows, lit from inside.
  for (const x of [12, 50]) {
    px(g, x0 + x - 1, y0 + 41, 12, 12, SEAM);
    px(g, x0 + x, y0 + 42, 10, 10, "#ffd84a");
    px(g, x0 + x + 2, y0 + 44, 6, 6, "#fff2b0");
    px(g, x0 + x + 4, y0 + 42, 2, 10, SEAM);
    px(g, x0 + x, y0 + 46, 10, 2, SEAM);
    px(g, x0 + x - 1, y0 + 53, 12, 1, SNOW);
  }
  // The door, its wreath, and a candy-cane post each side.
  px(g, x0 + 30, y0 + 39, 12, 21, SEAM);
  px(g, x0 + 31, y0 + 40, 10, 20, "#1f6b45");
  px(g, x0 + 31, y0 + 40, 10, 1, "#2f8a4c");
  px(g, x0 + 39, y0 + 51, 1, 2, "#ffd84a");
  px(g, x0 + 34, y0 + 43, 4, 4, "#2f8a4c");
  px(g, x0 + 35, y0 + 44, 2, 2, "#1f6b45");
  px(g, x0 + 35, y0 + 46, 2, 1, "#e0483c");
  for (const x of [27, 44]) for (let y = 40; y < 60; y++) px(g, x0 + x, y0 + y, 2, 1, (y >> 1) % 2 ? "#e0483c" : "#f7f7f7");
  // Snow drifted against its foot.
  for (let x = 0; x < 72; x++) {
    const h = 2 + Math.round(1.5 + 1.5 * Math.sin(x * 0.55) * Math.cos(x * 0.17));
    // (The doorstep is swept.)
    if (x >= 30 && x < 42) continue;
    px(g, x0 + x, y0 + 62 - h, 1, h, SNOW);
  }
  px(g, x0 + 30, y0 + 60, 12, 2, "#c9ad8a");
}

/** The pictures of a solid tile's faces: opaque to their edges. */
const FACES = ["snowTop", "woodsTop", "fenceTop", "iceTop", "planks", "iceSide", "snowSide", "snowSlope", "snowStep"] as const;
/** The faces of what shuts a tile (solids.ts): snow, planks and ice, drawn plain; the engine shades each side. */
function faces(g: G) {
  const SNOW = "#f7fafd";
  const SOFT = "#e3edf5";
  const BLUE = "#c6d7e6";
  const fill = (p: Pic, c: string) => px(g, p.x, p.y, p.w, p.h, c);
  const dots = (p: Pic, c: string, n: number, seed: number) => {
    for (let i = 0; i < n; i++) px(g, p.x + ((i * 7 + seed * 5) % (p.w - 2)), p.y + ((i * 11 + seed * 3) % p.h), 2, 1, c);
  };
  // Tops: fresh snow with a few soft dimples; the woods' edge a shade under it, so a snowbank stands out from it.
  fill(ART.snowTop, SNOW);
  dots(ART.snowTop, SOFT, 9, 1);
  fill(ART.woodsTop, SOFT);
  dots(ART.woodsTop, SNOW, 10, 2);
  dots(ART.woodsTop, "#d3e0eb", 8, 5);
  // A fence's top: the planks' ends round snow packed inside them.
  const f = ART.fenceTop;
  fill(f, "#7a5230");
  px(g, f.x + 2, f.y + 2, 20, 20, SNOW);
  px(g, f.x + 2, f.y + 2, 20, 1, BLUE);
  for (let x = 3; x < 22; x += 6) for (const y of [0, 22]) px(g, f.x + x, f.y + y, 4, 2, "#a3754a");
  for (let y = 3; y < 22; y += 6) for (const x of [0, 22]) px(g, f.x + x, f.y + y, 2, 4, "#a3754a");
  // Planks side by side, two rails across them, a line of snow along the top.
  const p = ART.planks;
  fill(p, "#8f6239");
  for (let x = 0; x < 24; x += 6) {
    px(g, p.x + x, p.y, 1, 14, "#5a3a20");
    px(g, p.x + x + 1, p.y, 1, 14, "#a97a4c");
  }
  for (const y of [4, 10]) {
    px(g, p.x, p.y + y, 24, 2, "#6b4426");
    px(g, p.x, p.y + y - 1, 24, 1, "#b98856");
  }
  px(g, p.x, p.y, 24, 1, SNOW);
  for (let x = 1; x < 24; x += 5) px(g, p.x + x, p.y + 1, 3, 1, SNOW);
  // Ice: three courses laid like bricks, a glint on each; its top the same ice under a dusting of snow.
  const s = ART.iceSide;
  fill(s, "#93cdec");
  for (const [y, off] of [[0, 0], [6, 4]] as const) {
    px(g, s.x, s.y + y, 24, 1, "#4b8db8");
    for (let x = off; x < 24; x += 8) {
      px(g, s.x + x, s.y + y, 1, 6, "#4b8db8");
      px(g, s.x + x + 2, s.y + y + 2, 3, 1, "#e4f6fd");
      px(g, s.x + x + 2, s.y + y + 3, 1, 1, "#e4f6fd");
    }
  }
  px(g, s.x, s.y + 12, 24, 1, "#4b8db8");
  px(g, s.x, s.y, 24, 1, SNOW);
  const t = ART.iceTop;
  fill(t, "#c9ebf9");
  for (const y of [0, 12]) px(g, t.x, t.y + y, 24, 1, "#7fbcdc");
  for (const [x, y] of [[8, 0], [16, 0], [4, 12], [12, 12], [20, 12]] as const) px(g, t.x + x, t.y + y, 1, 12, "#7fbcdc");
  dots(t, SNOW, 16, 3);
  // The sides of packed snow: bright at the top, blue in the shade at the foot.
  const sd = ART.snowSide;
  fill(sd, SOFT);
  px(g, sd.x, sd.y + 5, 24, 3, BLUE);
  for (let x = 1; x < 24; x += 6) px(g, sd.x + x, sd.y + 4, 3, 1, BLUE);
  const sl = ART.snowSlope;
  fill(sl, SNOW);
  px(g, sl.x, sl.y + 5, 24, 2, SOFT);
  for (let x = 2; x < 24; x += 7) px(g, sl.x + x, sl.y + 4, 4, 1, SOFT);
  const st = ART.snowStep;
  fill(st, "#d3e0eb");
  px(g, st.x, st.y, 24, 1, SNOW);
  for (let x = 0; x < 24; x += 6) px(g, st.x + x, st.y + 1, 4, 1, SNOW);
  px(g, st.x, st.y + 4, 24, 2, "#a9bfd3");
  // (Each face's edge pixels once more round it.)
  for (const k of FACES) {
    const { x, y, w, h } = ART[k];
    g.drawImage(g.canvas, x, y, 1, h, x - 1, y, 1, h);
    g.drawImage(g.canvas, x + w - 1, y, 1, h, x + w, y, 1, h);
    g.drawImage(g.canvas, x - 1, y, w + 2, 1, x - 1, y - 1, w + 2, 1);
    g.drawImage(g.canvas, x - 1, y + h - 1, w + 2, 1, x - 1, y + h, w + 2, 1);
  }
}

/** The page every static picture is on (and the presents, drawn as figures so an opened one goes). */
export function paintArt(): HTMLCanvasElement {
  const cv = document.createElement("canvas");
  cv.width = ART_W;
  cv.height = ART_H;
  const g = cv.getContext("2d")!;
  pine(g, ART.pine.x, ART.pine.y, ART.pine.w, ART.pine.h, 3);
  pine(g, ART.smallPine.x, ART.smallPine.y, ART.smallPine.w, ART.smallPine.h, 2);
  present(g, ART.presentRed.x, ART.presentRed.y, "#c9332b", "#ffd84a");
  present(g, ART.presentGreen.x, ART.presentGreen.y, "#2f8a4c", "#e0483c");
  cane(g, ART.cane.x, ART.cane.y);
  snowbank(g, ART.snowbank.x, ART.snowbank.y);
  pine(g, ART.bigTree.x, ART.bigTree.y, ART.bigTree.w, ART.bigTree.h, 4, true);
  fence(g, ART.fence.x, ART.fence.y);
  [ART.spruceA, ART.spruceB, ART.spruceC, ART.spruceMid, ART.spruceLow].forEach((p, i) => spruce(g, p.x, p.y, p.w, p.h, i + 1));
  // (The golden present: bigger, gold with a red ribbon and a sparkle.)
  present(g, ART.presentGold.x + 1, ART.presentGold.y + 2, "#e8b923", "#c9332b");
  px(g, ART.presentGold.x + 12, ART.presentGold.y, 1, 3, "#fff7c2");
  px(g, ART.presentGold.x + 11, ART.presentGold.y + 1, 3, 1, "#fff7c2");
  workshop(g, ART.workshop.x, ART.workshop.y);
  iceWall(g, ART.iceWall.x, ART.iceWall.y);
  faces(g);
  return cv;
}

/** Your pawn: the boards' own pawn (town/render.ts `PAWN_PATH`, HunChess's), white with its dark outline, 90 px square. */
const PAWN_PATH =
  "M 22.5,9 A 4,4 0 0 1 25.7,15.4 C 27.8,16.4 29.1,18.4 29.1,20.6 C 29.1,22.8 28,24.6 26.5,25.7 C 29.6,27.2 32.6,31 33,36 L 33.8,36.5 C 34.3,36.8 34.4,37.2 34.4,37.7 L 34.4,38.9 C 34.4,39.3 34.1,39.5 33.7,39.5 L 22.5,39.5 L 11.3,39.5 C 10.9,39.5 10.6,39.3 10.6,38.9 L 10.6,37.7 C 10.6,37.2 10.7,36.8 11.2,36.5 L 12,36 C 12.4,31 15.4,27.2 18.5,25.7 C 17,24.6 15.9,22.8 15.9,20.6 C 15.9,18.4 17.2,16.4 19.3,15.4 A 4,4 0 0 1 22.5,9 Z";
/** Where the pawn's base stands in its box (of 1, from the top), as the town has it (render.ts `PAWN_FOOT`). */
export const PAWN_FOOT = (39.5 + 0.75) / 45;
export function paintPawn(): HTMLCanvasElement {
  const cv = document.createElement("canvas");
  cv.width = cv.height = 90;
  const g = cv.getContext("2d")!;
  g.scale(2, 2);
  const p = new Path2D(PAWN_PATH);
  g.fillStyle = "#ffffff";
  g.fill(p);
  g.lineWidth = 1.5;
  g.lineJoin = "round";
  g.strokeStyle = "#000000";
  g.stroke(p);
  return cv;
}

/** The "!" over a minion that spots you: a gold round with a dark mark, at the screen's pixels (`dpr`). */
export function paintBang(dpr: number): HTMLCanvasElement {
  const s = Math.round(30 * dpr);
  const cv = document.createElement("canvas");
  cv.width = cv.height = s;
  const g = cv.getContext("2d")!;
  g.fillStyle = "#ffd84a";
  g.strokeStyle = "#3a2a10";
  g.lineWidth = 2 * dpr;
  g.beginPath();
  g.arc(s / 2, s / 2, s / 2 - dpr * 1.5, 0, Math.PI * 2);
  g.fill();
  g.stroke();
  g.fillStyle = "#3a2a10";
  g.font = `900 ${Math.round(20 * dpr)}px system-ui, sans-serif`;
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText("!", s / 2, s / 2 + dpr);
  return cv;
}

/** A piece of a picture (pixels from the picture's top left) and whether every pixel of it is opaque. */
export interface Piece {
  x: number;
  y: number;
  w: number;
  h: number;
  solid: boolean;
}
/** A band's solid middle must be at least this share of its width; a band is at most this tall (pixels). */
const CORE_SHARE = 0.6;
const BAND_MOST = 40;
/**
 * A tree's picture cut into pieces (Dec 18; Eric: "if somehow it's rendering all these trees as separate things, that's just going to be
 * horrendous on performance"): bands down the picture, each its solid middle (every pixel opaque) and the two see-through strips at its
 * sides. A band grows down while its middle stays `CORE_SHARE` of its width (measured Dec 18: narrower bands cut more alpha-tested
 * pixels but cost more triangles than they save). The middles are drawn with no alpha test, so the GPU skips their hidden pixels; only
 * the sides are alpha-tested. A row's middle is its first run of opaque pixels; its outline reaches its last. The side strips reach one
 * pixel into the middle, so no seam can open between them.
 */
export function piecesOf(page: HTMLCanvasElement, pic: Pic): Piece[] {
  const a = page.getContext("2d", { willReadFrequently: true })!.getImageData(pic.x, pic.y, pic.w, pic.h).data;
  const solid = (x: number, y: number) => a[(y * pic.w + x) * 4 + 3]! >= 230;
  /** A row's outline [l, r) and its first opaque run [l, m). */
  const row = (y: number): [number, number, number] => {
    let l = 0;
    while (l < pic.w && !solid(l, y)) l++;
    let m = l;
    while (m < pic.w && solid(m, y)) m++;
    let r = pic.w;
    while (r > m && !solid(r - 1, y)) r--;
    return [l, Math.max(m, r), m];
  };
  const out: Piece[] = [];
  let y = 0;
  while (y < pic.h) {
    let [L, R, cr] = row(y);
    // (A row with nothing in it: not drawn.)
    if (L >= R && ++y) continue;
    let cl = L;
    let y1 = y + 1;
    while (y1 < pic.h && y1 - y < BAND_MOST) {
      const [l, r, m] = row(y1);
      const nl = Math.max(cl, l);
      const nr = Math.min(cr, m);
      const nL = Math.min(L, l);
      const nR = Math.max(R, r);
      if (l >= r || nr - nl < CORE_SHARE * (nR - nL)) break;
      [L, R, cl, cr] = [nL, nR, nl, nr];
      y1++;
    }
    const h = y1 - y;
    if (cr - cl < 2) out.push({ x: L, y, w: R - L, h, solid: false });
    else {
      out.push({ x: cl, y, w: cr - cl, h, solid: true });
      if (cl > L) out.push({ x: L, y, w: cl + 1 - L, h, solid: false });
      if (R > cr) out.push({ x: cr - 1, y, w: R - cr + 1, h, solid: false });
    }
    y = y1;
  }
  return out;
}
