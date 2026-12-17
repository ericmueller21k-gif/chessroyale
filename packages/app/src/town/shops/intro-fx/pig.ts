/**
 * Wrangler's own intro in his barn (his lasso, Nov 4; shops/challenge.ts ropeAt, shops/pig-intro-art.ts): he stands where he walked on
 * to all along, his moves as drawn; the lasso flies to the board on its stand, the bale with the board is dragged to the table's
 * place, two ropes go out each way and the buckets tumble in as the stools; his ropes' lines over the room. The room's loop calls it
 * at its places in the frame (room-kit.ts `IntroFx`); moved out of ShopRoom.tsx's loop as it was, Dec 9.
 */
import { TOWN_FEEL } from "../../feel.ts";
import { smoothDown } from "../../sharp.ts";
import { CHALLENGE_FEEL } from "../challenge.ts";
import { paintTable } from "../intro.ts";
import type { IntroFig, IntroFx, RoomKit } from "../room-kit.ts";

export default function wranglerIntro(R: RoomKit): IntroFx {
  const { g, v, pt, P, marks, boss, bossPose, bossHead, hisFoot, bossOx, bossOy, drawShadows } = R;
  const SQ = TOWN_FEEL.housePxPerSquare;
  const C = CHALLENGE_FEEL;
  const ci = R.ci!;
  const art = R.loaded.art;
  const n = R.room.n;
  /** His lasso (his intro's art and timing). */
  const rp = ci.rope;
  /** Where each of his fists holds a rope this frame (screen px; `on` false: no rope in it), and his frame's last grips (his pixels). */
  const fist1 = { x: 0, y: 0, on: false };
  const fist2 = { x: 0, y: 0, on: false };
  let grip1: readonly [number, number] = [15, 47];
  let grip2: readonly [number, number] = [61, 50];
  /** Where the loop's line meets it on the bale this frame (screen px), and each bucket's handle grip. */
  const knot = { x: 0, y: 0, on: false };
  const grips = { b: { x: 0, y: 0, on: false }, w: { x: 0, y: 0, on: false } };
  /**
   * Him in his intro: his own move's frame (BOSS_PIG_INTRO), or his idle, as drawn (not mirrored: his moves throw and haul to our left
   * and right as drawn; his attack, after, faces you as every boss's), at his town size, his feet where he stands; his fists' grips.
   */
  const drawRopeBoss = (now: number) => {
    boss!.pose(now, bossPose);
    if (!P(bossPose.x + bossOx(now), bossPose.y + bossOy(now))) return;
    const b = ci.boss;
    const mv = R.introNow!.rope!.move;
    let img: HTMLCanvasElement;
    if (mv) img = rp!.mover.frames[mv.anim][mv.frame]!;
    else {
      const u = now % b.loop;
      let i = 0;
      while (i < b.ends.length - 1 && u >= b.ends[i]!) i++;
      img = b.frames[i]!;
    }
    const ch = rp!.mover.ch;
    const k = (b.squares * pt.k) / ch.h;
    const x0 = pt.x - ch.foot[0] * k;
    const y0 = pt.y - ch.foot[1] * k;
    drawShadows(pt.x, pt.y, ch.w * k);
    g.imageSmoothingEnabled = smoothDown(k, R.DPR);
    g.drawImage(img, x0, y0, img.width * k, img.height * k);
    g.imageSmoothingEnabled = false;
    // (A fist without a rope's grip this frame keeps its last: the line still runs to it as he stands, or reels in to it.)
    const h1 = mv ? rp!.hands[mv.anim]?.[mv.frame] : null;
    const h2 = mv ? rp!.hands2[mv.anim]?.[mv.frame] : null;
    if (h1) grip1 = h1;
    if (h2) grip2 = h2;
    Object.assign(fist1, { x: x0 + grip1[0] * k, y: y0 + grip1[1] * k, on: true });
    Object.assign(fist2, { x: x0 + grip2[0] * k, y: y0 + grip2[1] * k, on: true });
    Object.assign(bossHead, { x: pt.x, y: y0 + b.ch.h * b.head * k, on: true, px: b.squares * pt.k });
    Object.assign(hisFoot, { x: pt.x, y: pt.y, k, on: true });
  };
  /** The bale's place now (squares): on its stand until it slides, along its curve (control point CHALLENGE_FEEL.rope.bend), then the table's. */
  const baleSq = { c: 0, r: 0 };
  const ropeBale = () => {
    const st = art.stand ?? { col: marks!.table.c, row: marks!.table.r };
    const u = R.introNow?.rope?.bale?.u ?? 0;
    const [qc, qr] = C.rope.bend;
    const T = marks!.table;
    baleSq.c = (1 - u) ** 2 * st.col + 2 * (1 - u) * u * qc + u * u * T.c;
    baleSq.r = (1 - u) ** 2 * st.row + 2 * (1 - u) * u * qr + u * u * T.r;
    return baleSq;
  };
  /**
   * The bale with the board (his table; INTRO_PIG_TABLE) where it's dragged, its slab and board on it (`paintTable`, raised by its
   * slide's lift), and the loop round it (dropping over it, cinched, flicked free: from the stand, before the bale takes its place).
   */
  const drawRopeCenter = () => {
    const n = R.introNow!.rope!;
    knot.on = false;
    const at = ropeBale();
    if (!P(at.c, at.r)) return;
    const s = pt.k / SQ;
    const x = pt.x;
    const y = pt.y;
    g.imageSmoothingEnabled = false;
    let lift = 0;
    if (n.bale) {
      const B = rp!.bale;
      lift = B.lift[n.bale.anim]?.[n.bale.frame] ?? 0;
      const img = B.frames[n.bale.anim][n.bale.frame]!;
      g.drawImage(img, x - B.ch.foot[0] * s, y - B.ch.foot[1] * s, img.width * s, img.height * s);
      g.save();
      g.translate(0, -lift * s);
      paintTable(g, v, at.c - R.camX, R.camY - at.r, ci.table.palette, marks!.layout);
      g.restore();
      P(at.c, at.r);
    }
    const ls = n.lasso;
    if (ls && ls.anim !== "fly") {
      const L = rp!.loop;
      const img = L.frames[ls.anim][ls.frame]!;
      const ly = y - lift * s;
      g.drawImage(img, x - L.ch.foot[0] * s, ly - L.ch.foot[1] * s, img.width * s, img.height * s);
      const kn = L.knot[ls.anim]?.[ls.frame];
      if (kn) Object.assign(knot, { x: x + (kn[0] - L.ch.foot[0]) * s, y: ly + (kn[1] - L.ch.foot[1]) * s, on: true });
    }
  };
  /** A bucket's place (squares): from just off the screen's edge on its side (`offCol`), along the floor, to its stool's place. */
  const bucketSq = { b: { c: 0, r: 0 }, w: { c: 0, r: 0 } };
  const offAt = { b: { c: 0, r: 0 }, w: { c: 0, r: 0 } };
  /**
   * Where a bucket starts (and its rope's thrown to): the nearest column out from the table on its side (our left for the black, right
   * for the white) where the whole bucket is off the screen, `tumbleSouth` in front of the table's row; kept inside the barn's walls.
   */
  const offSq = (side: "b" | "w") => {
    const T = marks!.table;
    const dir = side === "b" ? -1 : 1;
    const r = T.r + C.rope.tumbleSouth;
    const ch = rp!.buckets[side].ch;
    let c = T.c + dir;
    for (let i = 0; i < 60; i++, c += dir * 0.25) {
      if (!P(c, r)) break;
      const s = pt.k / SQ;
      if (dir < 0 ? pt.x + (ch.w - ch.foot[0]) * s < 0 : pt.x - ch.foot[0] * s > R.W) break;
    }
    const o = offAt[side];
    o.c = Math.max(0.6, Math.min(n - 1.6, c));
    o.r = r;
    return o;
  };
  const bucketAt = (side: "b" | "w") => {
    const o = offSq(side);
    const u = R.introNow?.rope?.buckets?.u ?? 0;
    const to = side === "b" ? marks!.bossStool : marks!.youStool;
    const q = bucketSq[side];
    q.c = o.c + (to.c - o.c) * u;
    q.r = o.r + (to.r - o.r) * u;
    return q;
  };
  /** A bucket (INTRO_PIG_BUCKET_B, his, or _W, yours) tumbling in, landing upside down, standing as its stool; its handle's grip. */
  const drawBucket = (side: "b" | "w") => {
    const bk = R.introNow?.rope?.buckets;
    grips[side].on = false;
    if (!bk) return;
    const at = bucketAt(side);
    if (!P(at.c, at.r)) return;
    const B = rp!.buckets[side];
    const s = pt.k / SQ;
    const img = B.frames[bk.anim][bk.frame]!;
    g.imageSmoothingEnabled = false;
    g.drawImage(img, pt.x - B.ch.foot[0] * s, pt.y - B.ch.foot[1] * s, img.width * s, img.height * s);
    const gp = rp!.handle[`${side}:${bk.anim === "drop" ? "land" : "tumble"}`]?.[bk.frame];
    if (gp && bk.anim !== "stool") Object.assign(grips[side], { x: pt.x + (gp[0] - B.ch.foot[0]) * s, y: pt.y + (gp[1] - B.ch.foot[1]) * s, on: true });
  };
  /** A rope's line from (ax, ay) to (bx, by), bowing down `sag` px at its middle (INTRO_PIG_ROPE_INK: an outline, the cord, a twist tick every `twist` art px). */
  const ropeLine = (ax: number, ay: number, bx: number, by: number, sag: number, s: number) => {
    const I = rp!.ink;
    g.beginPath();
    g.moveTo(ax, ay);
    g.quadraticCurveTo((ax + bx) / 2, (ay + by) / 2 + 2 * sag, bx, by);
    g.lineCap = "round";
    g.strokeStyle = I.outline;
    g.lineWidth = (I.width + 1.6) * s;
    g.stroke();
    g.strokeStyle = I.mid;
    g.lineWidth = I.width * s;
    g.stroke();
    g.setLineDash([s, I.twist * s - s]);
    g.strokeStyle = I.dark;
    g.stroke();
    g.setLineDash([]);
  };
  /** A loop in flight (its `fly` frame `f`), its middle at (x, y), `s` a room pixel: and where its knot is, into `fly`. */
  const fly = { x: 0, y: 0 };
  const drawFly = (f: number, x: number, y: number, s: number) => {
    const L = rp!.loop;
    const img = L.frames.fly[f % L.frames.fly.length]!;
    g.drawImage(img, x - L.ch.foot[0] * s, y - L.ch.foot[1] * s, img.width * s, img.height * s);
    const kn = L.knot.fly?.[f % L.frames.fly.length] ?? L.ch.foot;
    fly.x = x + (kn[0] - L.ch.foot[0]) * s;
    fly.y = y + (kn[1] - L.ch.foot[1]) * s;
  };
  /**
   * His ropes' lines, over the room (as the art's mockup draws them): the lasso flying to the bale on the stand (its loop with it,
   * arcing up), then taut to its knot through the catch and the drag, reeled in once it's free; the two ropes thrown out each way
   * (the black bucket's from his other fist, to our left, the white's from his lasso fist, to our right: crossed), taut to just off the
   * screen, then to the buckets' handles as they tumble in, reeled in once untied.
   */
  const drawRopeLines = () => {
    const n = R.introNow!.rope!;
    if (!fist1.on || !hisFoot.on || !marks) return;
    const s = hisFoot.k * (ci.boss.ch.h / (ci.boss.squares * SQ));
    const RF = C.rope;
    const I = rp!.ink;
    g.imageSmoothingEnabled = false;
    const ls = n.lasso;
    if (ls?.anim === "fly") {
      const st = art.stand ?? { col: marks.table.c, row: marks.table.r };
      if (P(st.col, st.row)) {
        const ss = pt.k / SQ;
        const u = Math.min(1, ls.u);
        const tx = pt.x;
        const ty = pt.y - 4 * ss;
        const x = fist1.x + (tx - fist1.x) * u;
        const y = fist1.y + (ty - fist1.y) * u - Math.sin(Math.PI * u) * RF.flyArc * pt.k;
        drawFly(ls.frame, x, y, ss);
        ropeLine(fist1.x, fist1.y, fly.x, fly.y, I.sag * Math.hypot(fly.x - fist1.x, fly.y - fist1.y), s);
      }
    } else if (ls && knot.on) {
      ropeLine(fist1.x, fist1.y, knot.x, knot.y, ls.anim === "catch" ? 3 * s : 0, s);
      Object.assign(reelFrom, { x: knot.x, y: knot.y });
    } else if (n.reel >= 0) {
      ropeLine(fist1.x, fist1.y, reelFrom.x + (fist1.x - reelFrom.x) * n.reel, reelFrom.y + (fist1.y - reelFrom.y) * n.reel, 2 * s * (1 - n.reel), s);
    }
    for (const side of ["b", "w"] as const) {
      const fist = side === "b" ? fist2 : fist1;
      const gp = grips[side];
      if (n.tied && n.buckets && gp.on) {
        ropeLine(fist.x, fist.y, gp.x, gp.y, 1.5 * s, s);
        Object.assign(reelTo[side], { x: gp.x, y: gp.y });
      } else if (n.reel2 >= 0) {
        const e = reelTo[side];
        ropeLine(fist.x, fist.y, e.x + (fist.x - e.x) * n.reel2, e.y + (fist.y - e.y) * n.reel2, 2 * s * (1 - n.reel2), s);
      } else if (n.out >= 0 && !n.buckets) {
        const o = offSq(side);
        if (!P(o.c, o.r)) continue;
        const ss = pt.k / SQ;
        const ex = pt.x;
        const ey = pt.y - 14 * ss;
        const u = n.out;
        const x = fist.x + (ex - fist.x) * u;
        const y = fist.y + (ey - fist.y) * u - Math.sin(Math.PI * u) * RF.offArc * pt.k;
        if (u < 1) {
          drawFly(Math.floor(R.introT / 60), x, y, ss);
          ropeLine(fist.x, fist.y, fly.x, fly.y, I.sag * Math.hypot(fly.x - fist.x, fly.y - fist.y) * (1 - u), s);
        } else ropeLine(fist.x, fist.y, x, y, 0, s);
        Object.assign(reelTo[side], { x, y });
      }
    }
  };
  /** Where a reeling line starts from: the loop's knot as it was freed, each bucket's grip as it came untied. */
  const reelFrom = { x: 0, y: 0 };
  const reelTo = { b: { x: 0, y: 0 }, w: { x: 0, y: 0 } };
  /** The set between you in place of the room's table and stools: the bale, then with the buckets. */
  const bale: IntroFig = { z: 0, draw: drawRopeCenter };
  const bucketB: IntroFig = { z: 0, draw: () => drawBucket("b") };
  const bucketW: IntroFig = { z: 0, draw: () => drawBucket("w") };
  const setBale = [bale];
  const setAll = [bale, bucketB, bucketW];
  return {
    // (From the yank, the board on its stand is his bale, drawn as it's dragged: drawRopeCenter.)
    hides: (name) => !!R.introNow?.rope?.bale && name === "board-stand",
    // (The bale where it's dragged (the loop on the stand before), the buckets where they tumble: each by its row.)
    set: () => {
      const z = R.introNow;
      if (!z) return null;
      bale.z = ropeBale().r - 0.01;
      if (!z.rope?.buckets) return setBale;
      bucketB.z = bucketAt("b").r;
      bucketW.z = bucketAt("w").r;
      return setAll;
    },
    boss: (now) => {
      fist1.on = fist2.on = false;
      if (!rp || !R.introNow?.rope || R.attackFrame >= 0) return false;
      drawRopeBoss(now);
      return true;
    },
    over: () => {
      if (rp && R.introNow?.rope) drawRopeLines();
    },
    // (His own: his move, the lasso's loop, the bale (how far along its drag; the stand hidden from the yank), the ropes out, the
    // buckets.)
    hook: () => {
      const z = R.introNow?.rope;
      return {
        rope: z
          ? {
              move: z.move?.anim ?? null,
              lasso: z.lasso?.anim ?? null,
              bale: z.bale ? Math.round(z.bale.u * 100) / 100 : null,
              baleAt: z.bale ? [Math.round(ropeBale().c * 100) / 100, Math.round(ropeBale().r * 100) / 100] : null,
              standHidden: !!z.bale,
              out: z.out,
              buckets: z.buckets?.anim ?? null,
            }
          : null,
      };
    },
  };
}
