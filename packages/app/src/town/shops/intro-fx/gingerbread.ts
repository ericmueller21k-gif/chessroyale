/**
 * Ginger's own intro in his igloo (Nov 5; shops/challenge.ts iceAt, shops/ginger-intro-art.ts, characters/ginger-intro.ts): his own
 * moves, the blast from his hook, the icicle forming, falling and stabbing in as his table, the crack round its foot, the stockroom
 * door open while his two carriers bring the board out, the light on it, their call. The room's loop calls it at its places in the
 * frame (room-kit.ts `IntroFx`); moved out of ShopRoom.tsx's loop as it was, Dec 9.
 */
import { TOWN_FEEL } from "../../feel.ts";
import { TABLE_BOARD } from "../../houses/park.ts";
import { smoothDown } from "../../sharp.ts";
import { CHALLENGE_FEEL, iceAt, isIce, type IceNow } from "../challenge.ts";
import { paintTable } from "../intro.ts";
import type { IntroFx, RoomKit } from "../room-kit.ts";

export default function gingerIntro(R: RoomKit): IntroFx {
  const { g, v, pt, P, marks, boss, bossPose, bossHead, hisFoot, bossOx, bossOy, drawShadows, flat } = R;
  const SQ = TOWN_FEEL.housePxPerSquare;
  const C = CHALLENGE_FEEL;
  const ci = R.ci!;
  /** His intro now (his props, the carriers, the board), or null: not on the marks yet. */
  let iceNow: IceNow | null = null;
  /** Ginger in his intro: his own move's frame (BOSS_GINGER_INTRO: his charge, blast, cast, brag), as drawn, at his town size. */
  const drawIceBoss = (now: number, mv: { anim: "charge" | "blast" | "cast" | "brag"; frame: number }) => {
    boss!.pose(now, bossPose);
    if (!P(bossPose.x + bossOx(now), bossPose.y + bossOy(now))) return;
    const b = ci.boss;
    const M = ci.ice!.mover;
    const img = M.frames[mv.anim][mv.frame]!;
    const k = (b.squares * pt.k) / M.ch.h;
    const x0 = pt.x - M.ch.foot[0] * k;
    const y0 = pt.y - M.ch.foot[1] * k;
    drawShadows(pt.x, pt.y, M.ch.w * k);
    g.imageSmoothingEnabled = smoothDown(k, R.DPR);
    g.drawImage(img, x0, y0, img.width * k, img.height * k);
    g.imageSmoothingEnabled = false;
    Object.assign(bossHead, { x: pt.x, y: y0 + b.ch.h * b.head * k, on: true, px: b.squares * pt.k });
    Object.assign(hisFoot, { x: pt.x, y: pt.y, k, on: true });
    // (Where his hook is on screen: the blast leaves it.)
    Object.assign(hisHook, { x: x0 + M.blastFrom[0] * k, y: y0 + M.blastFrom[1] * k, on: true });
  };
  const hisHook = { x: 0, y: 0, on: false };
  /** A prop's frame at its foot on screen (x, y), `s` screen px a room px, mirrored or not. */
  const putProp = (img: CanvasImageSource & { width: number; height: number }, foot: readonly number[], x: number, y: number, s: number) =>
    g.drawImage(img, x - foot[0]! * s, y - foot[1]! * s, img.width * s, img.height * s);
  /**
   * Ginger's table (his intro): the icicle forming over the table's spot, falling and stabbing in, then the table (its round flat top
   * 27 px up) with the board on it once it lands (`paintTable`, its pieces coming in as the light fades), the white light on it, and
   * the puff of snow at its foot.
   */
  const drawIceCenter = (now: number) => {
    const n = iceNow;
    const I = ci.ice;
    if (!n || !I || !marks || !P(I.at.table[0], I.at.table[1])) return;
    const s = pt.k / SQ;
    const x = pt.x;
    const y = pt.y;
    g.imageSmoothingEnabled = false;
    if (n.shard) {
      const pr = I.props[n.shard.anim];
      putProp(pr.frames[n.shard.frame]!, pr.ch.foot, x, y - n.shard.lift * s, s);
    }
    if (n.table >= 0) {
      const pr = I.props.tableIdle;
      putProp(pr.frames[n.table]!, pr.ch.foot, x, y, s);
      if (n.onTable) {
        // (On its round top, 27 px up: the park table's 26 and a pixel.)
        g.save();
        g.translate(0, -(I.at.top - TABLE_BOARD.top) * s);
        paintTable(g, v, I.at.table[0] - R.camX, R.camY - I.at.table[1], ci.table.palette, marks.layout, 1, n.pieces);
        g.restore();
      }
    }
    if (n.light) {
      const pr = I.props[n.light.anim];
      putProp(pr.frames[n.light.frame]!, pr.ch.foot, x, y - (I.at.top + 4) * s, s);
    }
    if (n.puff >= 0) putProp(I.props.puff.frames[n.puff]!, I.props.puff.ch.foot, x, y + 2 * s, s);
  };
  /** Ginger's blast (his intro): flying from his hook to over the table's spot on a little arc, then bursting there. Over everything. */
  const drawIceBlast = () => {
    const n = iceNow;
    const I = ci.ice;
    if (!n?.blast || !I || !P(I.blastTo.at[0], I.blastTo.at[1])) return;
    const s = pt.k / SQ;
    const tx = pt.x;
    const ty = pt.y - I.blastTo.lift * s;
    const pr = I.props[n.blast.anim];
    const u = n.blast.u;
    const fx = hisHook.on ? hisHook.x : tx;
    const fy = hisHook.on ? hisHook.y : ty;
    const x = fx + (tx - fx) * u;
    const y = fy + (ty - fy) * u - Math.sin(Math.PI * u) * C.ice.flyArc * s;
    g.imageSmoothingEnabled = false;
    putProp(pr.frames[n.blast.frame]!, pr.ch.foot, x, y, s);
  };
  return {
    // (His props and his board carriers, from his art's places.)
    step: (_now, t) => {
      iceNow = ci.ice && ci.anims && isIce(ci.anims) ? iceAt(ci.anims, t, ci.ice.at) : null;
    },
    // (The stockroom door open while the board carriers come out.)
    swap: (name) => (iceNow?.door && name === "bay-door" ? "bay-door-open" : null),
    // (The crack round the icicle's foot, flat on the ice, 3 squares by 2, centred on the table's spot.)
    floor: () => {
      if (iceNow?.crack && ci.ice) {
        const fr = ci.ice.props.crack.frames;
        const img = iceNow.crack.anim === "crack" ? fr[iceNow.crack.frame]! : fr[fr.length - 1]!;
        flat(img, 0, 0, ci.ice.at.table[0] - 1, ci.ice.at.table[1] - 0.5, 3, 2, 1);
      }
    },
    // (The board carriers and the board, each by its row among the room's pieces.)
    collect: () => {
      const I = ci.ice;
      if (I && iceNow?.carriers) {
        for (const [i, cn] of iceNow.carriers.entries()) {
          const fg = R.fig();
          if (!fg) break;
          const ca = i === 0 ? I.carriers.a : I.carriers.b;
          const img = ca.frames[cn.anim][cn.frame]!;
          Object.assign(fg, { img, elf: true, sx: 0, sy: 0, w: img.width, h: img.height, fx: ca.ch.foot[0], fy: ca.ch.foot[1], k: 1, c: cn.c, r: cn.r, z: cn.r, flip: cn.face < 0, up: 0 });
        }
      }
      const fg = I && iceNow?.board ? R.fig() : null;
      if (I && iceNow?.board && fg) {
        const bd = iceNow.board;
        const img = bd.anim === "spin" ? I.props.spin.frames[bd.frame]! : I.board.carry;
        // (Just in front of them; over the table's top as it lands.)
        Object.assign(fg, { img, elf: false, sx: 0, sy: 0, w: img.width, h: img.height, fx: I.board.ch.foot[0], fy: I.board.ch.foot[1], k: 1, c: bd.c, r: bd.r, z: bd.r + 0.02, flip: false, up: bd.lift });
      }
    },
    boss: (now) => {
      hisHook.on = false;
      if (!ci.ice || !iceNow?.move || R.attackFrame >= 0) return false;
      drawIceBoss(now, iceNow.move);
      return true;
    },
    center: drawIceCenter,
    over: () => {
      if (iceNow) drawIceBlast();
    },
    // (His board carriers call out as they come: over them, their size.)
    labels: () => {
      const cl = ci.def.crewLine;
      if (cl && iceNow?.line && iceNow.carriers) {
        const [a, b] = iceNow.carriers;
        if (P((a.c + b.c) / 2, (a.r + b.r) / 2)) R.drawBubble(cl, pt.x, pt.y - 28 * (pt.k / SQ), 25 * (pt.k / SQ));
      }
    },
    // (His own: his move, the blast, the icicle, the table, the crack, the door, the carriers, the board, the light, the pieces.)
    hook: () => ({
      ice: iceNow
        ? {
            move: iceNow.move?.anim ?? null,
            blast: iceNow.blast?.anim ?? null,
            shard: iceNow.shard ? { anim: iceNow.shard.anim, lift: Math.round(iceNow.shard.lift) } : null,
            table: iceNow.table >= 0,
            crack: iceNow.crack?.anim ?? null,
            door: iceNow.door,
            carriers: iceNow.carriers?.map((c) => ({ at: [Math.round(c.c * 100) / 100, Math.round(c.r * 100) / 100], anim: c.anim })) ?? null,
            board: iceNow.board ? { at: [Math.round(iceNow.board.c * 100) / 100, Math.round(iceNow.board.r * 100) / 100], lift: Math.round(iceNow.board.lift) } : null,
            onTable: iceNow.onTable,
            light: iceNow.light?.anim ?? null,
            pieces: Math.round(iceNow.pieces * 100) / 100,
            crewLine: !!iceNow.line,
          }
        : null,
    }),
  };
}
