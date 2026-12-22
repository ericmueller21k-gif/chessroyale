/**
 * The Battle Tower's floor room as a scene (PR 11b, Nov 19; the flow's timing: tower-floor.ts): its side walls with the floor's number
 * (one surface each, as the lobby's), the table and its two stools on the battle circle (the town's park table in HunChess's colors:
 * the art's palettes), the floor's bosses coming out of the elevator one after another to their marks (each his town figure, as the
 * challenge draws him), the pieces coming up on the board, and the elevator's doors open while they come out and after a win. Loaded
 * with the room, given to it as its `fx` (Town.tsx). One canvas, the room's; nothing made a frame.
 */
import type { Pen } from "../../world/pen.ts";
import type { Character } from "../../characters/sprite.ts";
import { spriteCanvas } from "../../characters/sprite-kit.ts";
import { proj, newPt } from "../camera.ts";
import { TOWN_FEEL } from "../feel.ts";
import { PARK_TABLE } from "../houses/park.ts";
import { BOSS_ART } from "../render.ts";
import type { TownBossId } from "../world.ts";
import { paintTable, third } from "./intro.ts";
import type { FxDraw, RoomFx } from "./ShopRoom.tsx";
import { sideWalls } from "./side-walls.ts";
import { SHOP_TOWER_FLOOR_ARROW_PALETTE, SHOP_TOWER_FLOOR_N, SHOP_TOWER_FLOOR_STOOL_PALETTE, SHOP_TOWER_FLOOR_TABLE_PALETTE, SHOP_TOWER_FLOOR_WALL_H, towerFloorWallGrid } from "./tower-floor-art.ts";
import { BOSS_ZEBRA } from "./zebra-don.ts";
import { FLOOR_TABLE, STRANGER_ENTRANCE, TOWER_FLOOR_FEEL, arrowBlink, bossAt, farewellAt, floorArrow, mateAt, piecesAt, type BossNow, type FarewellNow, type FarewellTimes, type FloorMode, type FloorTimes } from "./tower-floor.ts";
import { STRANGER } from "../../characters/stranger.ts";
import { STRANGER_FAREWELL_LINES, STRANGER_FLOOR_LINES, strangerMeeting } from "../../characters/stranger-lines.ts";
import { paintBubble } from "./bubble.ts";
import { PAWN_FOOT } from "../render.ts";
import { SharpPic, fits, putWhole } from "../sharp-you.ts";
import { plainPawn } from "../you-look.ts";
import { PARTY_COLORS } from "../../board/logic.ts";
import type { RunKind } from "../../tower.ts";
import type { PartyFloorEntry } from "../../tower-party.ts";

const SQ = 37;

/** What the town tells the scene as the floor goes (the room's own clock: `t0`, its first frame; null until then). */
export interface FloorScript {
  floor: number;
  mode: FloorMode;
  /** The floor's bosses in turn order (fight), or none. */
  bosses: readonly string[];
  times: FloorTimes | null;
  t0: number | null;
  /** Where the table's board is on screen now (the room's box), for the zoom into it; null until drawn. */
  board: { x: number; y: number } | null;
  /** Which of your runs this floor is (your solo run, or your party copy played alone; Nov 20). */
  kind?: RunKind;
  /** A party's floor (Nov 20): its match room to join after the walk-in. */
  party?: PartyFloorEntry;
  /** The others in your party, in seat order (their pawns in their seat colors walk in after you, to their marks beside yours). */
  mates?: readonly { seat: number }[];
  /** The run's lives (Nov 20): going into the floor, or after it (the room's corner shows them: Town.tsx). */
  lives?: number;
  /** The floor arrow as drawn last (Nov 21; the scene writes it, the tests read it): the door it points at, its middle on the room's canvas; `on` false: not drawn. */
  arrow?: { on: boolean; to: "top" | "front"; x: number; y: number; a: number };
  /**
   * A boss's own entrance as drawn last (the Stranger's; the scene writes it, the tests read it): his line up now (null: none), his
   * animation, and his drawing's box on the room's canvas.
   */
  entrance?: { line: string | null; anim: string; x: number; y: number; w: number; h: number };
  /**
   * His farewell (the Stranger's, the first time he's beaten: tower-floor.ts STRANGER_FAREWELL), while the server has it pending: its own
   * clock (`t0`, from the room's first frame; null until then: he stands on his mark), its beats, and him as drawn last (the scene writes
   * it, the tests read it): his line up, where he stands (squares), how much shows, his drawing's box on the room's canvas, and `at`, his
   * clock then (ms into it), so a test checks him against the clock he was drawn by, at any frame spacing.
   */
  farewell?: { t0: number | null; times: FarewellTimes; drawn?: { line: string | null; c: number; r: number; a: number; at: number; face: number; walking: boolean; x: number; y: number; w: number; h: number } };
}

/**
 * A boss's town figure (his own; Don Dough's, met in his back room, his intro's; the Stranger's, who has no town figure: his battle's own,
 * Eric, Nov 27: "he needs to come out of the elevator still"), or null: a boss this app doesn't draw (drawn safely: not at all).
 */
const figureOf = (id: string): Character | null => (id === "zebra" ? BOSS_ZEBRA : id === "stranger" ? STRANGER : ((BOSS_ART as Partial<Record<string, Character>>)[id as TownBossId] ?? null));
/** The Stranger's size in the floor room (squares his frame stands tall: his body about 2.3), and his head's top in his frame (art px over his feet). */
const STRANGER_ROOM = { squares: 2.9, head: 104 } as const;
/** An animation's frame at `ms` into it (held on its last when it doesn't loop). */
function frameOf(ch: Character, anim: string, ms: number): number {
  const a = ch.anims[anim]!;
  const total = a.frames.reduce((t, f) => t + Math.max(16, f.ms), 0);
  let u = a.loop ? ((ms % total) + total) % total : Math.min(Math.max(0, ms), total - 1);
  for (let i = 0; i < a.frames.length; i++) {
    u -= Math.max(16, a.frames[i]!.ms);
    if (u < 0) return i;
  }
  return a.frames.length - 1;
}

interface Fig {
  ch: Character;
  frames: HTMLCanvasElement[];
  ends: number[];
  loop: number;
  squares: number;
}
const figs = new Map<string, Fig | null>();
function figOf(id: string): Fig | null {
  if (figs.has(id)) return figs.get(id)!;
  const ch = figureOf(id);
  let f: Fig | null = null;
  if (ch?.anims.idle) {
    let t = 0;
    const ends = ch.anims.idle.frames.map((fr) => (t += Math.max(16, fr.ms)));
    f = { ch, frames: ch.anims.idle.frames.map((_, i) => spriteCanvas(ch, "idle", i)), ends, loop: t, squares: id === "stranger" ? STRANGER_ROOM.squares : TOWN_FEEL.bossSquares * (TOWN_FEEL.bossScale[id] ?? 1) };
  }
  figs.set(id, f);
  return f;
}

/** The park table in the art's slate and gold: its leg and a stool, cut from its picture as the challenge's are. */
let table: { ch: Character; leg: HTMLCanvasElement; stool: HTMLCanvasElement } | null = null;
function tableArt() {
  if (table) return table;
  const ch: Character = { ...PARK_TABLE, id: "tower-floor-table", palette: { ...PARK_TABLE.palette, ...SHOP_TOWER_FLOOR_STOOL_PALETTE } };
  const img = spriteCanvas(ch, "idle", 0);
  return (table = { ch, leg: third(img, 1), stool: third(img, 0) });
}

const pt = newPt();
const at = (d: FxDraw, c: number, r: number) => proj(d.v, c - d.camX, d.camY - r, 0, pt);
const now1: BossNow = { c: 0, r: 0, a: 0, walking: false };
const bye: FarewellNow = { c: 0, r: 0, a: 0, walking: false, face: 1, line: null };

/**
 * The floor arrow's outline (Nov 21): (across, forward) in squares from its middle, forward toward the door: its shaft's tail, the head's
 * shoulders, its tip. From TOWER_FLOOR_FEEL's sizes.
 */
const ARROW_SHAPE: readonly (readonly [number, number])[] = (() => {
  const F = TOWER_FLOOR_FEEL;
  const tail = -F.arrowLen / 2;
  const neck = F.arrowLen / 2 - F.arrowHeadLen;
  const s = F.arrowShaft / 2;
  const h = F.arrowHead / 2;
  return [
    [-s, tail],
    [s, tail],
    [s, neck],
    [h, neck],
    [0, F.arrowLen / 2],
    [-h, neck],
    [-s, neck],
  ];
})();
const AN = ARROW_SHAPE.length;
/** The arrow's corners on the floor and on its slab's top, and its top's inset shine, this frame (made once). */
const arrowLo = ARROW_SHAPE.map(() => newPt());
const arrowHi = ARROW_SHAPE.map(() => newPt());
const arrowIn = ARROW_SHAPE.map(() => newPt());
const blink = { a: 1, nudge: 0 };
/** A closed path through the arrow's corners `pts`. */
function arrowPath(g: Pen, pts: readonly { x: number; y: number }[]): void {
  g.beginPath();
  g.moveTo(pts[0]!.x, pts[0]!.y);
  for (let i = 1; i < pts.length; i++) g.lineTo(pts[i]!.x, pts[i]!.y);
  g.closePath();
}

/** The floor room's scene for `floor` (its walls' number), driven by `s`. */
export function towerFloorFx(s: FloorScript): RoomFx {
  const walls = { z: 0.01, draw: sideWalls((west, run) => towerFloorWallGrid(west, run, s.floor), SHOP_TOWER_FLOOR_N, SHOP_TOWER_FLOOR_WALL_H) };
  const t = (now: number) => (s.t0 === null ? 0 : now - s.t0);
  const T = tableArt();
  const stool = (r: number) => ({
    z: r,
    draw: (d: FxDraw) => {
      if (!at(d, FLOOR_TABLE.c, r)) return;
      const k = pt.k / SQ;
      d.g.imageSmoothingEnabled = false;
      d.g.drawImage(T.stool, pt.x - (T.stool.width / 2) * k, pt.y - T.ch.foot[1] * k, T.stool.width * k, T.stool.height * k);
    },
  });
  const north = stool(FLOOR_TABLE.r - 1);
  const south = stool(FLOOR_TABLE.r + 1);
  const desk = {
    z: FLOOR_TABLE.r,
    draw: (d: FxDraw, now: number) => {
      if (!at(d, FLOOR_TABLE.c, FLOOR_TABLE.r)) return;
      const k = pt.k / SQ;
      d.g.imageSmoothingEnabled = false;
      d.g.drawImage(T.leg, pt.x - (T.ch.foot[0] - T.leg.width) * k, pt.y - T.ch.foot[1] * k, T.leg.width * k, T.leg.height * k);
      s.board = { x: pt.x, y: pt.y - (T.ch.foot[1] - 8) * k };
      // (The pieces come up as everyone's on their marks (none before the walk-in: his farewell first); after a match the board's set again.)
      const pieces = s.mode !== "fight" ? 1 : s.times ? piecesAt(t(now), s.times) : 0;
      paintTable(d.g, d.v, FLOOR_TABLE.c - d.camX, d.camY - FLOOR_TABLE.r, SHOP_TOWER_FLOOR_TABLE_PALETTE, "facing", 1, pieces);
    },
  };
  /** Boss `i`'s figure this frame (none: not out yet, or a boss this app doesn't draw). */
  const bossFig = (i: number) => ({
    z: 0,
    draw: (d: FxDraw, now: number) => {
      const f = figOf(s.bosses[i]!);
      if (!f || !s.times) return;
      const b = bossAt(i, s.bosses.length, t(now), s.times, now1);
      if (b.a <= 0 || !at(d, b.c, b.r)) return;
      const u = now % f.loop;
      let j = 0;
      while (j < f.ends.length - 1 && u >= f.ends[j]!) j++;
      // (His own entrance, the Stranger's: at his draw's time his blades come out (his own draw animation), then held at the ready.)
      const E = s.times.entrance;
      const since = E ? t(now) - E.draw : -1;
      const anim = since < 0 ? "idle" : since < STRANGER_ENTRANCE.drawMs ? "draw" : "ready";
      const img = anim === "idle" ? f.frames[j]! : spriteCanvas(f.ch, anim, frameOf(f.ch, anim, anim === "draw" ? since : since - STRANGER_ENTRANCE.drawMs));
      const h = f.squares * pt.k;
      const w = (h * f.ch.w) / f.ch.h;
      // (A step's little lift as he walks, the town walkers' bob.)
      const hop = b.walking ? Math.abs(Math.sin((now / TOWN_FEEL.youStepMs) * Math.PI)) * 0.06 * pt.k : 0;
      const g = d.g;
      if (E) {
        // His two worlds under him, a small touch (never the storm): a warm pool at his left foot and a cold one at his right, soft,
        // breathing, from his first step out; brighter as his blades come out, with one ring swept out round his feet, fire one
        // side and ice the other.
        const glow = b.a * (since < 0 ? 0.5 + 0.1 * Math.sin(now / 420) : 0.8);
        const flat = 0.38;
        g.save();
        g.translate(0, pt.y * (1 - flat));
        g.scale(1, flat);
        for (const [dx, color] of [[-0.3, "255, 122, 42"], [0.3, "110, 200, 255"]] as const) {
          const gx = pt.x + dx * w * 0.5;
          const rx = w * 0.4;
          const pool = g.createRadialGradient(gx, pt.y, 0, gx, pt.y, rx);
          pool.addColorStop(0, `rgba(${color}, ${glow.toFixed(3)})`);
          pool.addColorStop(1, `rgba(${color}, 0)`);
          g.fillStyle = pool;
          g.fillRect(gx - rx, pt.y - rx, rx * 2, rx * 2);
        }
        const swept = since / STRANGER_ENTRANCE.drawMs;
        if (swept >= 0 && swept < 1.6) {
          const u = swept / 1.6;
          g.lineWidth = Math.max(1.5, pt.k * 0.07 * (1 - u));
          g.globalAlpha = b.a * (1 - u);
          for (const [from, color] of [[Math.PI / 2, "#ff7a2a"], [-Math.PI / 2, "#7fdcff"]] as const) {
            g.strokeStyle = color;
            g.beginPath();
            g.arc(pt.x, pt.y, w * (0.15 + 0.55 * u), from, from + Math.PI);
            g.stroke();
          }
        }
        g.restore();
        const line = E.say.findIndex(([from, to]) => t(now) >= from && t(now) < to);
        const top = pt.y - (f.ch.foot[1] / f.ch.h) * h - hop;
        s.entrance = { line: line < 0 ? null : STRANGER_FLOOR_LINES[strangerMeeting(s.floor)]![line]!, anim, x: pt.x - (f.ch.foot[0] / f.ch.w) * w, y: top, w, h };
      }
      g.save();
      g.globalAlpha = b.a;
      g.fillStyle = "rgba(14,16,20,0.28)";
      g.beginPath();
      g.ellipse(pt.x, pt.y, w * 0.28, pt.k * 0.12, 0, 0, Math.PI * 2);
      g.fill();
      g.imageSmoothingEnabled = false;
      g.drawImage(img, pt.x - (f.ch.foot[0] / f.ch.w) * w, pt.y - (f.ch.foot[1] / f.ch.h) * h - hop, w, h);
      g.restore();
    },
  });
  const bosses = [0, 1, 2].map(bossFig);
  /** Party member `i`'s pawn this frame (Nov 20): the plain pawn in their seat's color, walking in after you to their mark. */
  const matePics = [0, 1, 2].map((i) => new SharpPic((px) => plainPawn({ side: "light", tint: PARTY_COLORS[s.mates?.[i]?.seat ?? 0] ?? PARTY_COLORS[0] }, px)));
  const mateFig = (i: number) => ({
    z: 0,
    draw: (d: FxDraw, now: number) => {
      const m = s.mates?.[i];
      if (!m) return;
      const b = mateAt(i, s.mode === "fight" ? (s.times ?? null) : null, t(now), now1);
      if (b.a <= 0 || !at(d, b.c, b.r)) return;
      const h = TOWN_FEEL.youSquares * pt.k;
      const hop = b.walking ? Math.abs(Math.sin((now / TOWN_FEEL.youStepMs) * Math.PI)) * 0.06 * pt.k : 0;
      const g = d.g;
      g.save();
      g.fillStyle = "rgba(14,16,20,0.28)";
      g.beginPath();
      g.ellipse(pt.x, pt.y, h * 0.22, pt.k * 0.1, 0, 0, Math.PI * 2);
      g.fill();
      // (From its shape, at the size it shows.)
      const got = matePics[i]!.at(h * d.dpr, now);
      if (got) {
        const { img, pad } = got.pic;
        const w = fits(got.px, h * d.dpr) ? img.width / d.dpr : h * (1 + 2 * pad);
        const [x, y] = [pt.x - w / 2, pt.y - (w * (pad + PAWN_FOOT)) / (1 + 2 * pad) - hop];
        g.imageSmoothingEnabled = true;
        if (fits(got.px, h * d.dpr)) putWhole(g, img, d.dpr, x, y);
        else g.drawImage(img, x, y, w, w);
      }
      g.restore();
    },
  });
  const mates = [0, 1, 2].map(mateFig);
  // His farewell: his figure loaded with the room (made now, never as he first shows), his place this frame by its clock.
  if (s.farewell) figOf("stranger");
  const byeAt = (now: number) => {
    const f = s.farewell!;
    return farewellAt(f.t0 === null ? 0 : now - f.t0, f.times, bye);
  };
  /** His figure this frame (his farewell): at rest, his turn (flipped through his middle), his walk out with the walkers' bob, fading at the door. */
  const farewellFig = {
    z: 0,
    draw: (d: FxDraw, now: number) => {
      const f = figOf("stranger");
      if (!f || !s.farewell) return;
      const b = byeAt(now);
      const drawn = (s.farewell.drawn ??= { line: null, c: 0, r: 0, a: 0, at: 0, face: 1, walking: false, x: 0, y: 0, w: 0, h: 0 });
      drawn.a = b.a;
      drawn.at = s.farewell.t0 === null ? 0 : now - s.farewell.t0;
      if (b.a <= 0 || !at(d, b.c, b.r)) return void (drawn.line = null);
      const u = now % f.loop;
      let j = 0;
      while (j < f.ends.length - 1 && u >= f.ends[j]!) j++;
      const h = f.squares * pt.k;
      const w = (h * f.ch.w) / f.ch.h;
      const hop = b.walking ? Math.abs(Math.sin((now / TOWN_FEEL.youStepMs) * Math.PI)) * 0.06 * pt.k : 0;
      const g = d.g;
      g.save();
      g.globalAlpha = b.a;
      g.fillStyle = "rgba(14,16,20,0.28)";
      g.beginPath();
      g.ellipse(pt.x, pt.y, w * 0.28, pt.k * 0.12, 0, 0, Math.PI * 2);
      g.fill();
      g.imageSmoothingEnabled = false;
      // (His turn: his figure narrowed through his middle and flipped, held flipped as he walks.)
      g.translate(pt.x, 0);
      g.scale(Math.abs(b.face) < 0.3 ? Math.sign(b.face || 1) * 0.3 : b.face, 1);
      g.drawImage(f.frames[j]!, -(f.ch.foot[0] / f.ch.w) * w, pt.y - (f.ch.foot[1] / f.ch.h) * h - hop, w, h);
      g.restore();
      Object.assign(drawn, { line: b.line === null ? null : STRANGER_FAREWELL_LINES[strangerMeeting(s.floor)]![b.line]!, c: b.c, r: b.r, face: b.face, walking: b.walking, x: pt.x - (f.ch.foot[0] / f.ch.w) * w, y: pt.y - (f.ch.foot[1] / f.ch.h) * h - hop, w, h });
    },
  };
  /** Reduced motion asked for as the room loads: the arrow held, full, not blinking. */
  const still = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
  const shown = (s.arrow ??= { on: false, to: "top", x: 0, y: 0, a: 0 });
  /**
   * The floor arrow (Eric, Nov 21: "a little like 3D blinking arrow that points after you go back and after you win ... right on the
   * floor, right in front of the door"): a gold slab lying on the floor before the next door, pointing at it, blinking. Drawn before every
   * figure and upright piece but the back wall's (z 0.02, under you and your party standing on it): a mark on the floor.
   */
  const arrowFig = {
    z: 0.02,
    draw: (d: FxDraw, now: number) => {
      const A = floorArrow(s.mode);
      shown.on = false;
      if (!A) return;
      const F = TOWER_FLOOR_FEEL;
      arrowBlink(t(now), still, blink);
      for (let i = 0; i < AN; i++) {
        const [x, w] = ARROW_SHAPE[i]!;
        const c = A.c + x;
        const r = A.r + A.dir * (w + blink.nudge);
        const ri = A.r + A.dir * (w * 0.5 + blink.nudge);
        if (!proj(d.v, c - d.camX, d.camY - r, 0, arrowLo[i]!) || !proj(d.v, c - d.camX, d.camY - r, F.arrowLift, arrowHi[i]!)) return;
        if (!proj(d.v, A.c + x * 0.5 - d.camX, d.camY - ri, F.arrowLift, arrowIn[i]!)) return;
      }
      const P = SHOP_TOWER_FLOOR_ARROW_PALETTE;
      const g = d.g;
      g.save();
      g.globalAlpha = blink.a;
      // (Its slab's sides: each edge's its own fill (in one path, sides wound opposite ways would cancel); the top covers those facing away.)
      g.fillStyle = P.side;
      for (let i = 0; i < AN; i++) {
        const j = (i + 1) % AN;
        g.beginPath();
        g.moveTo(arrowLo[i]!.x, arrowLo[i]!.y);
        g.lineTo(arrowLo[j]!.x, arrowLo[j]!.y);
        g.lineTo(arrowHi[j]!.x, arrowHi[j]!.y);
        g.lineTo(arrowHi[i]!.x, arrowHi[i]!.y);
        g.closePath();
        g.fill();
      }
      arrowPath(g, arrowHi);
      g.fillStyle = P.top;
      g.fill();
      g.lineWidth = Math.max(1, arrowHi[0]!.k * 0.03);
      g.lineJoin = "round";
      g.strokeStyle = P.edge;
      g.stroke();
      arrowPath(g, arrowIn);
      g.globalAlpha = blink.a * 0.45;
      g.fillStyle = P.rim;
      g.fill();
      g.restore();
      if (!at(d, A.c, A.r)) return;
      shown.on = true;
      shown.to = A.to;
      shown.x = pt.x;
      shown.y = pt.y;
      shown.a = blink.a;
    },
  };
  const list: { z: number; draw: (d: FxDraw, now: number) => void }[] = [];
  return {
    // (His own entrance's line, in the town's speech bubble just over his head: over the room, as a challenge's line is.)
    over: (d) => {
      // (His farewell's line, the same bubble over his head as he stands and as he walks out.)
      const fw = s.farewell?.drawn;
      if (fw?.line && fw.a > 0) {
        const k = fw.h / STRANGER.h;
        paintBubble(d.g, d.W, fw.line, fw.x + STRANGER.foot[0] * k, fw.y + (STRANGER.foot[1] - STRANGER_ROOM.head) * k, STRANGER_ROOM.head * k);
      }
      const e = s.mode === "fight" && s.times?.entrance ? s.entrance : null;
      if (!e?.line) return;
      const k = e.h / STRANGER.h;
      paintBubble(d.g, d.W, e.line, e.x + STRANGER.foot[0] * k, e.y + (STRANGER.foot[1] - STRANGER_ROOM.head) * k, STRANGER_ROOM.head * k);
    },
    figures: (now) => {
      list.length = 0;
      list.push(walls, arrowFig, north, desk, south);
      if (s.mode === "fight" && s.times)
        for (let i = 0; i < s.bosses.length && i < 3; i++) {
          const b = bossAt(i, s.bosses.length, t(now), s.times, now1);
          bosses[i]!.z = b.r;
          list.push(bosses[i]!);
        }
      // (Never beside a floor's bosses: once its walk-in has begun (its times set), he isn't drawn.)
      if (s.farewell && !s.times && byeAt(now).a > 0) {
        farewellFig.z = bye.r;
        list.push(farewellFig);
      } else if (s.farewell?.drawn) {
        // (Gone: as drawn last, nothing.)
        s.farewell.drawn.a = 0;
        s.farewell.drawn.line = null;
      }
      for (let i = 0; i < (s.mates?.length ?? 0) && i < 3; i++) {
        mates[i]!.z = mateAt(i, s.mode === "fight" ? (s.times ?? null) : null, t(now), now1).r;
        list.push(mates[i]!);
      }
      return list;
    },
    // (The elevator's doors: open while the bosses come out, and after a win (the way up); shut otherwise.)
    swap: (name) => {
      if (name !== "elevator") return null;
      if (s.mode === "won") return "elevator-open";
      if (s.mode === "fight" && s.times && s.t0 !== null) {
        const tt = performance.now() - s.t0;
        if (tt >= s.times.doorsOpen && tt < s.times.doorsShut) return "elevator-open";
      }
      return null;
    },
  };
}
