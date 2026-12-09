/**
 * Dash's own intro in his room (his dashes, Nov 6; shops/challenge.ts blitzAt, shops/blitz-intro-art.ts): his dust trail at his spot,
 * his own moves (or none of him while he's off), the shoe-box table and its stools landing, the board falling onto it, the pieces'
 * pop. The room's loop calls it at its places in the frame (room-kit.ts `IntroFx`); moved out of ShopRoom.tsx's loop as it was, Dec 9.
 */
import type { Character } from "../../../characters/sprite.ts";
import { TOWN_FEEL } from "../../feel.ts";
import { smoothDown } from "../../sharp.ts";
import type { BlitzNow, IntroNow } from "../challenge.ts";
import { paintTable } from "../intro.ts";
import type { IntroFx, RoomKit } from "../room-kit.ts";

export default function dashIntro(R: RoomKit): IntroFx {
  const { g, v, pt, pq, P, marks, boss, bossPose, bossHead, hisFoot, bossOx, bossOy, drawShadows } = R;
  const SQ = TOWN_FEEL.housePxPerSquare;
  const ci = R.ci!;
  /**
   * Dash's dust trail in his intro (INTRO_BLITZ_DUST, its foot at his spot, at his pixels: it runs off to our left behind him), drawn
   * just before him.
   */
  const drawBlitzDust = (now: number, n: BlitzNow) => {
    if (n.dust < 0) return;
    boss!.pose(now, bossPose);
    if (!P(bossPose.x + bossOx(now), bossPose.y + bossOy(now))) return;
    const b = ci.boss;
    const D = ci.dash!.dust;
    const k = (b.squares * pt.k) / b.ch.h;
    const img = D.frames[n.dust]!;
    g.imageSmoothingEnabled = smoothDown(k, R.DPR);
    g.drawImage(img, pt.x - D.ch.foot[0] * k, pt.y - D.ch.foot[1] * k, img.width * k, img.height * k);
    g.imageSmoothingEnabled = false;
  };
  /**
   * Dash in his intro (his dashes): his own move's frame (BOSS_BLITZ_INTRO, facing you as drawn: his bolt running off and his arrive
   * racing back are in its frames), at his town figure's pixels, his foot on his spot; or none of him while he's off. The town's
   * shadows only while he's on his spot (his frames mid-run carry their own).
   */
  const drawBlitzBoss = (now: number, n: BlitzNow) => {
    if (n.gone || !n.move) return;
    boss!.pose(now, bossPose);
    if (!P(bossPose.x + bossOx(now), bossPose.y + bossOy(now))) return;
    const b = ci.boss;
    const k = (b.squares * pt.k) / b.ch.h;
    const M = ci.dash!.mover;
    const img = M.frames[n.move.anim][n.move.frame]!;
    const x0 = pt.x - M.ch.foot[0] * k;
    const y0 = pt.y - M.ch.foot[1] * k;
    if (n.here) drawShadows(pt.x, pt.y, b.ch.w * k);
    g.imageSmoothingEnabled = smoothDown(k, R.DPR);
    g.drawImage(img, x0, y0, img.width * k, img.height * k);
    g.imageSmoothingEnabled = false;
    if (n.here) {
      Object.assign(bossHead, { x: pt.x, y: pt.y - (b.ch.foot[1] - b.ch.h * b.head) * k, on: true, px: b.squares * pt.k });
      Object.assign(hisFoot, { x: pt.x, y: pt.y, k, on: true });
    }
  };
  /**
   * Dash's table (his intro), the table's foot at (x, y), `s` a room pixel: the shoe-box stack as it lands (its `land`, then its `idle`:
   * its top box's own teal lid until the board comes), both stools at their places as they land, the slab and board on it
   * (`paintTable`, falling on from `board` squares up; its pieces from the pop's own frame), and the pop over it.
   */
  const drawBlitzCenter = (n: IntroNow, x: number, y: number, s: number) => {
    const z = n.blitz;
    const D = ci.dash;
    if (!z || !D || !marks) return;
    const put = (img: HTMLCanvasElement, ch: Character, px: number, py: number, k: number) => g.drawImage(img, px - ch.foot[0] * k, py - ch.foot[1] * k, img.width * k, img.height * k);
    g.imageSmoothingEnabled = false;
    if (z.table) put(D.table.frames[z.table.anim][z.table.frame]!, D.table.ch, x, y, s);
    if (z.stools) {
      const img = D.stool.frames[z.stools.anim][z.stools.frame]!;
      for (const at of [marks.bossStool, marks.youStool]) if (P(at.c, at.r, pq[0])) put(img, D.stool.ch, pq[0]!.x, pq[0]!.y, pq[0]!.k / SQ);
    }
    if (z.board !== null) {
      g.save();
      g.translate(0, -z.board * s * SQ);
      paintTable(g, v, marks.table.c - R.camX, R.camY - marks.table.r, ci.table.palette, marks.layout, 1, z.pieces ? 1 : 0);
      g.restore();
    }
    if (z.pop >= 0) put(D.pop.frames[z.pop]!, D.pop.ch, x, y, s);
  };
  return {
    // (His dust trail at his spot, under him; his own moves, or none of him while he's off. His attack, after, is the room's.)
    boss: (now) => {
      const bz = R.introNow?.blitz;
      if (!bz || R.attackFrame >= 0) return false;
      drawBlitzDust(now, bz);
      if (!bz.move && !bz.gone) return false;
      drawBlitzBoss(now, bz);
      return true;
    },
    center: () => {
      const n = R.introNow;
      if (!marks || !n || !P(marks.table.c, marks.table.r)) return;
      g.imageSmoothingEnabled = false;
      drawBlitzCenter(n, pt.x, pt.y, pt.k / SQ);
    },
    // (His own: his move, whether he's off or on his spot, his dust trail, the shoe-box table, the board (how far over the table: 0 on
    // it), the pieces, the pop, the stools.)
    hook: () => {
      const z = R.introNow?.blitz;
      return {
        blitz: z
          ? {
              move: z.move?.anim ?? null,
              frame: z.move?.frame ?? -1,
              gone: z.gone,
              here: z.here,
              dust: z.dust >= 0,
              table: z.table?.anim ?? null,
              board: z.board === null ? null : Math.round(z.board * 100) / 100,
              pieces: z.pieces,
              pop: z.pop >= 0,
              stools: z.stools?.anim ?? null,
            }
          : null,
      };
    },
  };
}
