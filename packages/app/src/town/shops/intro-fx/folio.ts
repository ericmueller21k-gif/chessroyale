/**
 * Folio's own intro in its room (Nov 5; shops/challenge.ts folioAt, shops/folio-intro-art.ts, characters/folio-intro.ts): its own
 * moves, the three flat sheets on the clean page folding up into its stools and table, the paper plane, the board's packet falling
 * and unfolding, then the game's own board; its crumple's layer taken as its quiet line goes. The room's loop calls it at its places
 * in the frame (room-kit.ts `IntroFx`); moved out of ShopRoom.tsx's loop as it was, Dec 9.
 */
import type { Character } from "../../../characters/sprite.ts";
import { newPt, proj, type Pt } from "../../camera.ts";
import { TOWN_FEEL } from "../../feel.ts";
import { TABLE_BOARD } from "../../houses/park.ts";
import { smoothDown } from "../../sharp.ts";
import { frameAt as animFrame, folioTimes, isFolio, type FoldNow } from "../challenge.ts";
import { prepareCrumple } from "../crumple-gl.ts";
import { paintTable } from "../intro.ts";
import type { IntroFx, RoomKit } from "../room-kit.ts";

export default function folioIntro(R: RoomKit): IntroFx {
  const { g, v, pt, pq, P, marks, boss, bossPose, bossHead, hisFoot, bossOx, bossOy, tri } = R;
  const SQ = TOWN_FEEL.housePxPerSquare;
  const ci = R.ci!;
  /** Its folding (its intro's art and timing: the sheets, the stools and table, the plane, the board). */
  const fo = ci.folio;
  const foT = fo && ci.anims && isFolio(ci.anims) ? folioTimes(ci.anims) : null;
  /** Its crumple's DOM layer has been started (as its quiet line goes: crumple-gl.ts prepareCrumple). */
  let crumpleReady = false;
  /** A flat picture laid on the room, its middle at (c, r), `w` x `d` squares, `h` squares up: its whole picture on that rectangle. */
  const flatAt = (img: HTMLCanvasElement, c: number, r: number, w: number, d: number, h: number) => {
    const [a, b, cc, dd] = pq as [Pt, Pt, Pt, Pt];
    const L = (x: number, y: number, o: Pt) => proj(v, x - R.camX, R.camY - y, h, o);
    if (!L(c - w / 2, r - d / 2, a) || !L(c + w / 2, r - d / 2, b) || !L(c + w / 2, r + d / 2, cc) || !L(c - w / 2, r + d / 2, dd)) return;
    const iw = img.width;
    const ih = img.height;
    tri(img, 0, 0, iw, ih, 0, 0, iw, 0, iw, ih, a.x, a.y, b.x, b.y, cc.x, cc.y);
    tri(img, 0, 0, iw, ih, 0, 0, iw, ih, 0, ih, a.x, a.y, cc.x, cc.y, dd.x, dd.y);
  };
  /** The three sheets lying flat on the clean page (the art's top views, at their size in squares), each until its fold starts. */
  const drawFolioSheets = () => {
    const z = R.introNow?.folio;
    const F = fo!;
    const lying = (k: FoldNow | undefined) => !k || k.anim === "sheet";
    g.imageSmoothingEnabled = false;
    const [sw, sd] = F.sheets.squares.stool;
    if (lying(z?.stools[0])) flatAt(F.sheets.stool, marks!.bossStool.c, marks!.bossStool.r, sw, sd, 0);
    if (lying(z?.stools[1])) flatAt(F.sheets.stool, marks!.youStool.c, marks!.youStool.r, sw, sd, 0);
    const [tw, td] = F.sheets.squares.table;
    if (lying(z?.table)) flatAt(F.sheets.table, marks!.table.c, marks!.table.r, tw, td, 0);
  };
  /**
   * Folio itself through its challenge (BOSS_FOLIO_INTRO, at its town figure's size, drawn facing our left: mirrored to face east): its
   * glide walking on and stepping back, its bow, its idle. Its own warm see-through shadow is in its frames (the art's note 14: FOLIO's
   * near-black one cut a hard bar on the pale paper), so the town's dark shadows aren't drawn under it.
   */
  const drawFolioBoss = (now: number) => {
    boss!.pose(now, bossPose);
    if (!P(bossPose.x + bossOx(now), bossPose.y + bossOy(now))) return;
    const b = ci.boss;
    const M = fo!.mover;
    const k = (b.squares * pt.k) / b.ch.h;
    const z = R.introNow?.folio;
    const fa = ci.anims && isFolio(ci.anims) ? ci.anims : null;
    const walking = boss!.moving();
    const anim = z ? z.move.anim : walking ? "glide" : "idle";
    const frame = z ? z.move.frame : fa ? animFrame(fa.moves[anim], now, true) : 0;
    const img = M.frames[anim][frame]!;
    g.save();
    if (boss!.facing > 0) {
      g.translate(pt.x, 0);
      g.scale(-1, 1);
      g.translate(-pt.x, 0);
    }
    g.imageSmoothingEnabled = smoothDown(k, R.DPR);
    g.drawImage(img, pt.x - M.ch.foot[0] * k, pt.y - M.ch.foot[1] * k, img.width * k, img.height * k);
    g.restore();
    g.imageSmoothingEnabled = false;
    Object.assign(bossHead, { x: pt.x, y: pt.y - (b.ch.foot[1] - b.ch.h * b.head) * k, on: true, px: b.squares * pt.k });
    Object.assign(hisFoot, { x: pt.x, y: pt.y, k, on: true });
  };
  /**
   * Folio's table and stools (its intro), the table's foot at (x, y), `s` a room pixel: each stool folding up and standing at its place,
   * the table folding up and standing; on its top (`top` px up) the board's top view as the packet falls flat onto it, lies and unfolds
   * (`INTRO_FOLIO_BOARD_SQUARES` across), then the game's own board (`paintTable`, its squares as wide as the unfolded sheet's).
   */
  const foC = newPt();
  const drawFolioCenter = (x: number, y: number, s: number) => {
    const z = R.introNow?.folio;
    const F = fo;
    if (!z || !F || !marks) return;
    const put = (img: HTMLCanvasElement, ch: Character, px: number, py: number, k: number) => g.drawImage(img, px - ch.foot[0] * k, py - ch.foot[1] * k, img.width * k, img.height * k);
    g.imageSmoothingEnabled = false;
    z.stools.forEach((st, i) => {
      if (st.anim === "sheet") return;
      const at = i ? marks.youStool : marks.bossStool;
      if (P(at.c, at.r, foC)) put(F.stool.frames[st.anim][st.frame]!, F.stool.ch, foC.x, foC.y, foC.k / SQ);
    });
    if (z.table.anim !== "sheet") put(F.table.frames[z.table.anim][z.table.frame]!, F.table.ch, x, y, s);
    const sq = F.board.squares;
    const top = F.table.top / SQ;
    const T = marks.table;
    // (Falling flat from the plane's height to the top, faster and faster, swaying a hair: the art's 280 ms.)
    if (z.packet) flatAt(F.board.frames.packet[0]!, T.c + Math.sin(z.packet.u * 6) * 0.05, T.r, sq, sq, top + (z.packet.from - top) * (1 - z.packet.u * z.packet.u));
    if (z.board) {
      g.globalAlpha = 1 - z.swap;
      flatAt(F.board.frames[z.board.anim][z.board.frame]!, T.c, T.r, sq, sq, top);
      g.globalAlpha = 1;
    }
    if (z.real) {
      // (The game's own board, as on every boss's table, lifted to this table's top: it comes in over the unfolded sheet.)
      g.save();
      g.translate(0, -(F.table.top - TABLE_BOARD.top) * s);
      paintTable(g, v, T.c - R.camX, R.camY - T.r, ci.table.palette, marks.layout, z.swap);
      g.restore();
    }
  };
  /** The paper plane (its intro), `lift` squares up over its place on the room, at the room's scale, flying west as drawn. */
  const drawFolioPlane = (pl: { anim: string; frame: number; c: number; r: number; lift: number }) => {
    const F = fo!;
    if (!proj(v, pl.c - R.camX, R.camY - pl.r, pl.lift, foC)) return;
    const img = F.plane.frames[pl.anim as "fly"][pl.frame]!;
    const k = foC.k / SQ;
    g.imageSmoothingEnabled = false;
    g.drawImage(img, foC.x - F.plane.ch.foot[0] * k, foC.y - F.plane.ch.foot[1] * k, img.width * k, img.height * k);
  };
  return {
    // (Once its quiet line has gone nothing on the page changes until the crumple, so its DOM layer is taken now.)
    step: (_now, t) => {
      if (foT && !crumpleReady && t >= foT.quietEnd) {
        crumpleReady = true;
        prepareCrumple();
      }
    },
    // (The three flat sheets on the clean page, each until it starts folding up; from the walk in.)
    floor: () => {
      if (marks) drawFolioSheets();
    },
    boss: (now) => {
      drawFolioBoss(now);
      return true;
    },
    center: () => {
      const n = R.introNow;
      if (!marks || !n || !P(marks.table.c, marks.table.r)) return;
      g.imageSmoothingEnabled = false;
      drawFolioCenter(pt.x, pt.y, pt.k / SQ);
    },
    over: () => {
      const pl = R.introNow?.folio?.plane;
      if (pl) drawFolioPlane(pl);
    },
    // (Once its intro hands over to the crumple, the room is under the crumple's cover, its last frame what the crumple took: the room
    // stops drawing, so the crumple has the page's thread to itself.)
    stopsWhenDone: true,
    // (Its own: its move, the stools' and table's folding (sheet, fold, idle), the plane, the packet, the board on the table, the
    // game's own board.)
    hook: () => {
      const z = R.introNow?.folio;
      return {
        folio: z
          ? {
              move: z.move.anim,
              stools: z.stools.map((x) => x.anim),
              table: z.table.anim,
              plane: z.plane ? { anim: z.plane.anim, at: [Math.round(z.plane.c * 100) / 100, Math.round(z.plane.r * 100) / 100], lift: Math.round(z.plane.lift * 100) / 100 } : null,
              packet: !!z.packet,
              board: z.board?.anim ?? null,
              real: z.real,
            }
          : null,
      };
    },
  };
}
