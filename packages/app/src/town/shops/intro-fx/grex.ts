/**
 * Grex's own intro in his warehouse (Nov 4; shops/challenge.ts crewAt, shops/grex-intro-art.ts): his own moves (his call, his wave
 * over, his brag), the crate stack with the board on it where the room's board stand stood (from the walk in), and your lift under
 * you at your mark. His crew stopping work and coming round to watch is their own (shops/grex-crew-scene.ts). The room's loop calls it
 * at its places in the frame (room-kit.ts `IntroFx`); moved out of ShopRoom.tsx's loop as it was, Dec 9.
 */
import { TOWN_FEEL } from "../../feel.ts";
import { TABLE_BOARD } from "../../houses/park.ts";
import { smoothDown } from "../../sharp.ts";
import { frameAt as animFrame } from "../challenge.ts";
import { crewSeen } from "../grex-crew-scene.ts";
import { paintTable } from "../intro.ts";
import type { IntroFx, RoomKit } from "../room-kit.ts";

export default function grexIntro(R: RoomKit): IntroFx {
  const { g, v, pt, pq, P, marks, boss, bossPose, bossHead, hisFoot, bossOx, bossOy, drawShadows } = R;
  const SQ = TOWN_FEEL.housePxPerSquare;
  const ci = R.ci!;
  const art = R.loaded.art;
  /**
   * Grex in his intro: his own move's frame (BOSS_GREX_INTRO: his call, his wave over, his brag), as drawn (not mirrored: he faces
   * you, east), at his town size, his feet where he stands.
   */
  const drawCrewBoss = (now: number, mv: { anim: "call" | "waveOver" | "brag"; frame: number }) => {
    boss!.pose(now, bossPose);
    if (!P(bossPose.x + bossOx(now), bossPose.y + bossOy(now))) return;
    const b = ci.boss;
    const M = ci.crew!.mover;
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
  };
  /**
   * Grex's table (his intro, from the walk in): the crate stack where the room's board stand stood (the same picture, its foot on
   * the marks' line), its slight wobble or its bigger one, and on it the slab and board (`paintTable`), `top` px over its foot (32 higher
   * than a park table's), riding on the top crate (its sway).
   */
  const crewCenter = { c: 0, r: 0 };
  const crewTableAt = () => {
    const st = art.stand ?? { col: marks!.table.c - 0.5, row: marks!.table.r };
    crewCenter.c = st.col + 0.5;
    crewCenter.r = st.row + (art.standDy ?? 0) / SQ;
    return crewCenter;
  };
  const drawCrewCenter = (now: number) => {
    const cr = ci.crew;
    if (!cr || !marks) return;
    const at = crewTableAt();
    if (!P(at.c, at.r)) return;
    const T = cr.table;
    const n = R.introNow?.crew;
    const anim = n?.table.anim ?? "idle";
    const fr = n ? n.table.frame : animFrame(T.ch.anims.idle!.frames.map((x) => x.ms), now, true);
    const img = T.frames[anim][fr]!;
    const s = pt.k / SQ;
    g.imageSmoothingEnabled = false;
    g.drawImage(img, pt.x - T.ch.foot[0] * s, pt.y - T.ch.foot[1] * s, img.width * s, img.height * s);
    const [dx, dy] = T.sway[anim]?.[fr] ?? [0, 0];
    g.save();
    g.translate(dx * s, (dy - (T.top - TABLE_BOARD.top)) * s);
    paintTable(g, v, at.c - R.camX, R.camY - at.r, ci.table.palette, marks.layout);
    g.restore();
  };
  /** Your lift's plate now (px over the floor, Grex's intro: INTRO_GREX_LIFT_H), 0 otherwise. */
  const plateUp = (): number => {
    const n = R.introNow?.crew;
    if (!n || !ci.crew) return 0;
    return ci.crew.lift.h[n.lift.anim]?.[n.lift.frame] ?? 0;
  };
  /** Your lift at your mark (its plate the mark's; Grex's intro), drawn just before you on it. */
  const drawLift = () => {
    const n = R.introNow?.crew;
    const L = ci.crew?.lift;
    if (!n || !L || !marks || !P(marks.you.c, marks.you.r, pq[3])) return;
    const q = pq[3]!;
    const img = L.frames[n.lift.anim][n.lift.frame]!;
    const s = q.k / SQ;
    g.imageSmoothingEnabled = false;
    g.drawImage(img, q.x - L.ch.foot[0] * s, q.y - L.ch.foot[1] * s, img.width * s, img.height * s);
  };
  return {
    // (His intro's crate stack stands in the board stand's place from the walk in, the same picture: drawCrewCenter.)
    hides: (name) => name === "board-stand",
    fromWalkIn: true,
    center: drawCrewCenter,
    boss: (now) => {
      const mv = R.introNow?.crew?.move;
      if (!ci.crew || !mv || R.attackFrame >= 0) return false;
      drawCrewBoss(now, mv);
      return true;
    },
    // (Your lift under you, you standing on its plate, lifted with it.)
    underYou: drawLift,
    youUp: plateUp,
    // (His own: his move, the crew (stopped, walking, each one where and doing what), your lift and its plate's height, the table's
    // wobble, where it stands.)
    hook: () => {
      const z = R.introNow?.crew;
      return {
        crew: z
          ? {
              move: z.move?.anim ?? null,
              stopped: z.stopped,
              walk: z.walk,
              lift: z.lift.anim,
              plate: plateUp(),
              table: z.table.anim,
              tableAt: [Math.round(crewTableAt().c * 1000) / 1000, Math.round(crewTableAt().r * 1000) / 1000],
              figs: crewSeen(R),
            }
          : null,
      };
    },
  };
}
