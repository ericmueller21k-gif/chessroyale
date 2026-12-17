/**
 * Hollow's own intro in his cave (the dark, Nov 3; shops/challenge.ts darkAt, shops/hollow-intro-art.ts): he drinks the cave's light.
 * The lanterns gutter and go out, the string's bulbs go dark one by one, the tree of presents drains, your pawn's light too, each
 * sending its motes to the ball he holds; the dark comes down over the room, a dim pool left round the table closing on the board;
 * the lights still lit and his eyes are drawn over the dark. The room's loop calls it at its places in the frame (room-kit.ts
 * `IntroFx`); moved out of ShopRoom.tsx's loop as it was, Dec 9.
 */
import { HOLLOW, HOLLOW_HEART, hollowBuild } from "../../../characters/hollow.ts";
import { TOWN_FEEL } from "../../feel.ts";
import { TABLE_BOARD } from "../../houses/park.ts";
import { smoothDown } from "../../sharp.ts";
import { CHALLENGE_FEEL, caveLight, drainAt, frameAt as animFrame, isDark, type DarkNow } from "../challenge.ts";
import { playCue, type Emis } from "../intro.ts";
import type { IntroFx, RoomKit, Up } from "../room-kit.ts";

export default function hollowIntro(R: RoomKit): IntroFx {
  const { g, pt, P, ups, marks, boss, bossPose, bossHead, hisFoot, youFoot, bossOx, bossOy, drawShadows, glow, litAt, lit, drawGlows, frameIdx } = R;
  const SQ = TOWN_FEEL.housePxPerSquare;
  const C = CHALLENGE_FEEL;
  const ci = R.ci!;
  /** His dark (his intro's art and timing). */
  const dk = ci.dark;
  const da = ci.anims && isDark(ci.anims) ? ci.anims : null;
  /** His intro now (null: not yet on the marks). */
  let darkNow: DarkNow | null = null;
  let lastSip = -Infinity;
  // Which cave pieces go out, and how. Made once.
  const DK = C.dark;
  /** Each upright piece's part in it, by its place in `ups`: a lantern (its place in `dark.lanterns`' order), -1 none. */
  const lanternOf = new Int8Array(ups.length).fill(-1);
  /** A bulb piece: its first bulb in the string's run (-1 none) and how many of the run's are its. */
  const runFirst = new Int16Array(ups.length).fill(-1);
  const runCount = new Uint8Array(ups.length);
  if (dk) {
    for (const u of ups) {
      const li = DK.lanterns.findIndex(([c, r]) => u.name.startsWith("lantern") && u.col === c && u.r === r);
      if (li >= 0) lanternOf[u.i] = li;
      dk.art.INTRO_HOLLOW_BULB_RUN.forEach((b, i) => {
        if (b.piece !== u.name || b.col !== u.col || b.row !== u.r) return;
        if (runFirst[u.i]! < 0) runFirst[u.i] = i;
        runCount[u.i]!++;
      });
    }
  }
  /** How many of a bulb piece's own bulbs have gone dark now. */
  const runOut = (u: Up) => (runFirst[u.i]! < 0 || !darkNow ? 0 : Math.min(runCount[u.i]!, Math.max(0, darkNow.run - runFirst[u.i]!)));
  const gutterMs = da ? da.gutter.reduce((a, b) => a + b, 0) : 0;
  /** The lit pixels of the piece `darkPiece` looked at last (for over the dark), or null. */
  let pieceEmis: Emis | null = null;
  /**
   * In Hollow's intro, an upright piece's frame now if it differs from the cave's own (a lantern going out or out, bulbs gone dark,
   * the tree draining or dark), else null (the cave's own); its lit pixels into `pieceEmis` either way.
   */
  const darkPiece = (u: Up, now: number): HTMLCanvasElement | null => {
    pieceEmis = null;
    if (!dk || !da || !darkNow) return null;
    const idx = () => frameIdx(u.name, now);
    const li = lanternOf[u.i]!;
    if (li >= 0) {
      const st = darkNow.lanterns[li]!;
      if (st.since < 0) {
        pieceEmis = dk.lit[u.name]![idx()] ?? null;
        return null;
      }
      const P = dk.pieces[u.name]!;
      // (Its going out starts on its sway frame then, `gutter<k>`, and keeps the room's clock; then its dark idle on it.)
      const lt = st.since < gutterMs ? P[`gutter${frameIdx(u.name, now - st.since)}`]![animFrame(da.gutter, st.since, false)]! : P.idle![idx()]!;
      pieceEmis = lt.emis;
      return lt.img;
    }
    if (runFirst[u.i]! >= 0) {
      const n = runOut(u);
      if (!n) {
        pieceEmis = dk.lit[u.name]![idx()] ?? null;
        return null;
      }
      // (One on the way to the last has its first flicker frame alone: it shows for a bulb's turn.)
      const fr = dk.pieces[u.name]![`${u.flip ? "r" : "l"}${n}`]!;
      const lt = fr[idx()] ?? fr[0]!;
      pieceEmis = lt.emis;
      return lt.img;
    }
    if (u.name === "showpiece") {
      const f = darkNow.tree.frame;
      if (f < 0) {
        pieceEmis = dk.lit.showpiece![idx()] ?? null;
        return null;
      }
      const P = dk.pieces.showpiece!;
      const lt = f < P.drain!.length ? P.drain![f]! : P.idle![0]!;
      pieceEmis = lt.emis;
      return lt.img;
    }
    return null;
  };
  /**
   * A light's strength now in Hollow's intro (1 otherwise): its lantern's, its bulbs' share still lit (the backdrop's all gone with its
   * first, its candle too), the tree's; none from the blackout on.
   */
  const lightMul = (u: Up): number => {
    if (!darkNow) return 1;
    const li = lanternOf[u.i]!;
    return caveLight(darkNow, li >= 0 ? { lantern: li } : runFirst[u.i]! >= 0 ? { out: runOut(u), of: runCount[u.i]!, backdrop: u.name === "backdrop" } : u.name === "showpiece" ? "tree" : null);
  };

  /** The lit pixels drawn this frame, to draw again over the dark (each its picture, place, size, mirrored, alpha). */
  let emN = 0;
  const emImg: HTMLCanvasElement[] = [];
  const emX = new Float64Array(ups.length + 4);
  const emY = new Float64Array(ups.length + 4);
  const emS = new Float64Array(ups.length + 4);
  const emFlip = new Uint8Array(ups.length + 4);
  const emA = new Float64Array(ups.length + 4);
  /** Queues `e` (the lit pixels of a picture `w` pixels wide drawn at (x, y), `s` a pixel, mirrored or not) for over the dark. */
  const addEmis = (e: Emis | null, x: number, y: number, s: number, w: number, flip: boolean, a: number) => {
    if (!e || a <= 0 || emN >= emX.length) return;
    const i = emN++;
    emImg[i] = e.img;
    emX[i] = flip ? x + (w - e.x - e.img.width) * s : x + e.x * s;
    emY[i] = y + e.y * s;
    emS[i] = s;
    emFlip[i] = flip ? 1 : 0;
    emA[i] = a;
  };

  /**
   * The motes of light (CHALLENGE_FEEL.dark.mote), made once: each its kind, when it leaves (ms into the intro), and where from: a
   * piece's pixel at its place (`u`, `lx`, `ly`), one of his own bulbs (`who` 1: his pixels), or your pawn (`who` 2: squares from your
   * feet). Each lands once (`landed`: ms into the intro; -1 not yet).
   */
  interface Mote {
    kind: string;
    at: number;
    who: 0 | 1 | 2;
    u: Up | null;
    lx: number;
    ly: number;
    landed: number;
  }
  const motes: Mote[] = [];
  /** The tree's lights in its pixels, bottom to top (as the art's mockup): from `x0` across `w` (narrowing by `narrow` to the top, drifting `drift` right), from `y0` up `h`. */
  const TREE_LIGHTS = { x0: 15, w: 80, narrow: 0.7, drift: 25, y0: 150, h: 110 } as const;
  /** A lantern's motes leave its glass: round this pixel (its ring's middle, a few pixels down), `spread` pixels across. */
  const LANTERN_GLASS = { x: 18, y: 59, spread: 5 } as const;
  if (dk && da && ci) {
    const M = DK.mote;
    const d = drainAt();
    const drink = ci.beats.find((b) => b.step === "drink")!.at;
    const hash = (n: number) => (((Math.sin(n * 127.1) * 43758.5453) % 1) + 1) % 1;
    const upAt = (name: string, col: number, row: number) => ups.find((u) => u.name === name && u.col === col && u.r === row) ?? null;
    const G = LANTERN_GLASS;
    d.lanterns.forEach((ms, li) => {
      const [c, r] = DK.lanterns[li]!;
      const u = ups.find((x) => x.name.startsWith("lantern") && x.col === c && x.r === r) ?? null;
      for (let j = 0; j < M.perLantern; j++)
        motes.push({ kind: j < 2 ? "warm-l" : j < 5 ? "warm-m" : "warm-s", at: drink + ms + M.lead + j * M.every, who: 0, u, lx: G.x + (hash(li * 9 + j) - 0.5) * G.spread, ly: G.y + (hash(li * 7 + j + 3) - 0.5) * G.spread, landed: -1 });
    });
    const run = dk.art.INTRO_HOLLOW_BULB_RUN;
    run.forEach((b, i) => {
      const kind = dk.runMote[i];
      if (kind) motes.push({ kind: kind + (i % 3 === 1 ? "-s" : ""), at: drink + d.string + (i * d.stringMs) / run.length, who: 0, u: upAt(b.piece, b.col, b.row), lx: b.at[0], ly: b.at[1], landed: -1 });
    });
    const tree = ups.find((u) => u.name === "showpiece") ?? null;
    const cols = ["red", "green", "blue", "gold", "orange", "pink"];
    const T = TREE_LIGHTS;
    for (let i = 0; i < M.tree; i++) {
      const v = i / (M.tree - 1);
      motes.push({ kind: cols[i % 6]! + (i % 2 ? "-s" : ""), at: drink + d.tree + i * M.treeEvery, who: 0, u: tree, lx: T.x0 + hash(i + 50) * T.w * (1 - v * T.narrow) + v * T.drift, ly: T.y0 - v * T.h, landed: -1 });
    }
    const star = dk.art.INTRO_HOLLOW_STAR_AT;
    for (let i = 0; i < M.star; i++) motes.push({ kind: i === 0 ? "star" : "gold", at: drink + d.tree + M.starAt + i * M.starEvery, who: 0, u: tree, lx: star[0], ly: star[1], landed: -1 });
    // His own strand, a third at a time, from where his bulbs hang as he drinks.
    const bulbs = hollowBuild({ crouch: 2, feet: "wide", free: "out", arm: "low", mood: "roar" }).bulbs;
    d.strand.forEach((ms, third) =>
      bulbs.forEach((b, n) => {
        if (n % 3 === 2 - third) motes.push({ kind: ["red", "gold", "blue"][n % 3]!, at: drink + ms + n * M.strandEvery, who: 1, u: null, lx: b[0] + 1.5, ly: b[1] + 3, landed: -1 });
      }),
    );
    for (let i = 0; i < M.pawn; i++) motes.push({ kind: i % 2 ? "pawn-s" : "pawn", at: drink + d.pawn + M.pawnLead + i * M.pawnEvery, who: 2, u: null, lx: (hash(i + 90) - 0.5) * 0.4, ly: -(0.45 + hash(i + 70) * 0.5), landed: -1 });
  }
  /**
   * Hollow in his intro (the dark): his own move's frame (BOSS_HOLLOW_INTRO, his strand's bulbs as lit as the drain has left them), or
   * once he has settled his idle with his strand dark; at his town size, his feet where he stands, as his town figure is drawn. His lit
   * pixels queued for over the dark, and his eyes alone in the black.
   */
  const drawDarkBoss = (now: number, dn: DarkNow) => {
    boss!.pose(now, bossPose);
    if (!P(bossPose.x + bossOx(now), bossPose.y + bossOy(now))) return;
    const b = ci.boss;
    const k = (b.squares * pt.k) / b.ch.h;
    let img: HTMLCanvasElement;
    let emis: Emis | null = null;
    let eyes: Emis | null = null;
    if (dn.move) {
      const by = dk!.him[dn.move.anim];
      // (At the strand's count now; a frame not drawn at it (never shown there) from the nearest count that has it.)
      const f = dn.move.frame;
      let lt = by[dn.bulbs]?.[f];
      for (let n = 0; !lt && n <= 3; n++) lt = by[dn.bulbs - n]?.[f] ?? by[dn.bulbs + n]?.[f];
      img = lt!.img;
      emis = lt!.emis;
      if (dn.move.anim === "full" || dn.move.anim === "settle") eyes = dk!.eyes[dn.move.anim][dn.move.frame] ?? null;
    } else {
      const u = now % b.loop;
      let i = 0;
      while (i < b.ends.length - 1 && u >= b.ends[i]!) i++;
      img = dk!.idle0[i]!;
    }
    const x0 = pt.x - b.ch.foot[0] * k;
    const y0 = pt.y - b.ch.foot[1] * k;
    drawShadows(pt.x, pt.y, b.ch.w * k);
    g.imageSmoothingEnabled = smoothDown(k, R.DPR);
    g.drawImage(img, x0, y0, img.width * k, img.height * k);
    g.imageSmoothingEnabled = false;
    if (dn.level > 0) addEmis(emis, x0, y0, k, img.width, false, 1 - dn.black);
    if (dn.eyes > 0) addEmis(eyes, x0, y0, k, img.width, false, dn.eyes);
    Object.assign(hisFoot, { x: pt.x, y: pt.y, k, on: true });
    Object.assign(bossHead, { x: pt.x, y: y0 + b.ch.h * b.head * k, on: true, px: b.squares * pt.k });
  };
  /** His void's radius, his pixels (the ball's when it isn't out: the art's notes). */
  const VOID_R = 5.5;
  /** Your pawn's light gathering, as the art's mockup draws it: a pale glow `r` squares round a point `up` squares over your feet, at `a` at its strongest. */
  const PAWN_GLOW = { color: "#e4e0ff", r: 0.9, up: 0.75, a: 0.55 } as const;
  /** The ball's middle on screen now and its radius (screen pixels), as drawn this frame. */
  const heart = { x: 0, y: 0, r: 0 };
  const heartNow = (dn: DarkNow) => {
    const m = dn.move;
    const hp = m ? dk!.art.HOLLOW_INTRO_HEART[m.anim]![m.frame]! : HOLLOW_HEART;
    heart.x = hisFoot.x + (hp[0] - HOLLOW.foot[0]) * hisFoot.k;
    heart.y = hisFoot.y + (hp[1] - HOLLOW.foot[1]) * hisFoot.k;
    heart.r = ((m ? dk!.art.HOLLOW_INTRO_BALL_R[m.anim]![m.frame]! : 0) || VOID_R) * hisFoot.k;
  };
  const moteMs = dk ? dk.art.INTRO_HOLLOW_MOTE.anims.red!.frames.map((x) => x.ms) : [];
  const sipMs = dk ? dk.art.INTRO_HOLLOW_MOTE.anims.sip!.frames.map((x) => x.ms) : [];
  const moteHash = (n: number) => (((Math.sin(n * 127.1) * 43758.5453) % 1) + 1) % 1;
  /** A mote's flight from (sx, sy) to the ball, `el` ms after it left: into `mp`; true once it's in (at its end, or at the ball's rim). */
  const mp = { x: 0, y: 0 };
  const flight = (sx: number, sy: number, el: number): boolean => {
    const M = DK.mote;
    const dx = heart.x - sx;
    const dy = heart.y - sy;
    const dist = Math.hypot(dx, dy) || 1;
    const dur = Math.max(M.minMs, Math.min(M.maxMs, M.ms + dist * M.msPerPx));
    const u = Math.max(0, Math.min(1, el / dur));
    const e = u ** M.ease;
    // (A curve bowing upward by `bow` of its length.)
    const nx = -dy / dist;
    const ny = dx / dist;
    const side = ny < 0 ? 1 : -1;
    const cx = (sx + heart.x) / 2 + nx * side * dist * M.bow;
    const cy = (sy + heart.y) / 2 + ny * side * dist * M.bow;
    mp.x = (1 - e) ** 2 * sx + 2 * (1 - e) * e * cx + e * e * heart.x;
    mp.y = (1 - e) ** 2 * sy + 2 * (1 - e) * e * cy + e * e * heart.y;
    return u >= 1 || Math.hypot(mp.x - heart.x, mp.y - heart.y) < heart.r * 0.9;
  };
  /** The motes in flight now (and each one's sip as it lands, every other one; its sound at most one a `sipGapMs`). */
  const drawMotes = (t: number) => {
    if (!dk || !hisFoot.on) return;
    const M = DK.mote;
    const art = dk.motes;
    for (let n = 0; n < motes.length; n++) {
      const m = motes[n]!;
      if (t < m.at) continue;
      if (m.landed >= 0) {
        const since = t - m.landed;
        if (n % 2 || since >= M.sipMs) continue;
        const img = art.sip![animFrame(sipMs, since, false)]!;
        const s = Math.max(hisFoot.k, M.minScale);
        g.drawImage(img, heart.x + (moteHash(n) - 0.5) * heart.r - 6 * s, heart.y + (moteHash(n + 1) - 0.5) * heart.r - 6 * s, img.width * s, img.height * s);
        continue;
      }
      let sx: number;
      let sy: number;
      let s: number;
      if (m.who === 0) {
        if (!m.u || !P(m.u.c, m.u.r)) continue;
        litAt(m.u, m.lx, m.ly);
        [sx, sy, s] = [lit.x, lit.y, pt.k / SQ];
      } else if (m.who === 1) [sx, sy, s] = [hisFoot.x + (m.lx - HOLLOW.foot[0]) * hisFoot.k, hisFoot.y + (m.ly - HOLLOW.foot[1]) * hisFoot.k, hisFoot.k];
      else {
        if (!youFoot.on) continue;
        [sx, sy, s] = [youFoot.x + m.lx * youFoot.k, youFoot.y + m.ly * youFoot.k, youFoot.k / SQ];
      }
      if (flight(sx, sy, t - m.at)) {
        m.landed = t;
        if (t - lastSip >= DK.sipGapMs) {
          lastSip = t;
          playCue(ci!, "sip");
        }
        continue;
      }
      const x = mp.x;
      const y = mp.y;
      const color = dk.art.INTRO_HOLLOW_MOTE_GLOW[m.kind] ?? "#ffffff";
      const ms = Math.max(s, M.minScale);
      g.globalCompositeOperation = "lighter";
      g.globalAlpha = M.glowA;
      const r = M.glowPx * ms;
      g.drawImage(glow(color), x - r, y - r, 2 * r, 2 * r);
      for (let i = 0; i < M.trail.length; i++) {
        flight(sx, sy, Math.max(0, t - m.at - M.trail[i]!));
        g.globalAlpha = M.trailA[i]!;
        const rr = (2.2 - i * 0.4) * ms;
        g.drawImage(glow(color), mp.x - rr, mp.y - rr, 2 * rr, 2 * rr);
      }
      g.globalCompositeOperation = "source-over";
      g.globalAlpha = 1;
      const img = art[m.kind]![animFrame(moteMs, t - m.at + n * 23, true)]!;
      g.drawImage(img, x - 6 * ms, y - 6 * ms, img.width * ms, img.height * ms);
    }
  };
  /**
   * Hollow's dark over the room (his intro; the art's mockup's order): the dark laid over everything at its level, the dim light's pool
   * cut out of it and tinted (closing in on the board as the iris), then the lights still lit (their glows, the ball's violet glow, your
   * pawn's), their lit pixels over that, his eyes in the black, and the motes. Before he's on his mark: the glows only (drawn over the
   * room in his challenge throughout, as the mockup draws them).
   */
  const drawDarkPass = (now: number) => {
    const dn = darkNow;
    if (dn && dn.level > 0 && !(marks && P(marks.table.c - dk!.art.INTRO_HOLLOW_DIMPOOL.west, marks.table.r))) {
      // (The table's place out of the view: the dark alone.)
      g.globalAlpha = dn.level;
      g.fillStyle = dk!.art.INTRO_HOLLOW_DARK.tone;
      g.fillRect(0, 0, R.W, R.H);
      g.globalAlpha = 1;
    } else if (dn && dn.level > 0 && marks) {
      const D = dk!.art.INTRO_HOLLOW_DARK;
      const Q = dk!.art.INTRO_HOLLOW_DIMPOOL;
      const tone = D.tone;
      let cx = pt.x;
      let cy = pt.y - Q.lift * pt.k;
      let rx = Q.rx * pt.k;
      let ry = Q.ry * pt.k;
      if (dn.iris > 0 && P(marks.table.c, marks.table.r)) {
        // (The iris: the pool closing in on the board, the table's top.)
        const bx = pt.x;
        const by = pt.y - (TABLE_BOARD.top * pt.k) / SQ;
        cx += (bx - cx) * dn.iris;
        cy += (by - cy) * dn.iris;
        rx *= 1 - dn.iris;
        ry *= 1 - dn.iris;
      }
      const [tr, tg, tb] = [1, 3, 5].map((j) => parseInt(tone.slice(j, j + 2), 16));
      if (dn.pool > 0 && rx > 0.5 && ry > 0.5) {
        // The dark, the pool cut out of it: the room at `level` in its middle out to `inner`, then smoothly to the black at its edge.
        g.save();
        g.translate(cx, cy);
        g.scale(rx, ry);
        const gr = g.createRadialGradient(0, 0, 0, 0, 0, 1);
        for (let i = 0; i <= 10; i++) {
          const u = i / 10;
          const v = u <= Q.inner ? 1 : 1 - ((u - Q.inner) / (1 - Q.inner)) ** 2 * (3 - 2 * ((u - Q.inner) / (1 - Q.inner)));
          gr.addColorStop(u, `rgba(${tr},${tg},${tb},${(dn.level * (1 - Q.level * dn.pool * v)).toFixed(3)})`);
        }
        g.fillStyle = gr;
        g.fillRect(-cx / rx, -cy / ry, R.W / rx, R.H / ry);
        // Its cool tint.
        g.globalCompositeOperation = "multiply";
        const tint = g.createRadialGradient(0, 0, 0, 0, 0, 1);
        tint.addColorStop(0, Q.tint);
        tint.addColorStop(1, "#ffffff");
        g.globalAlpha = dn.pool;
        g.fillStyle = tint;
        g.beginPath();
        g.arc(0, 0, 1, 0, Math.PI * 2);
        g.fill();
        g.restore();
      } else {
        g.globalAlpha = dn.level;
        g.fillStyle = tone;
        g.fillRect(0, 0, R.W, R.H);
        g.globalAlpha = 1;
      }
    }
    drawGlows(now);
    if (!dn) return;
    g.globalCompositeOperation = "lighter";
    if (hisFoot.on) {
      heartNow(dn);
      const BG = dk!.art.INTRO_HOLLOW_BALL_GLOW as Readonly<Record<string, { r: number; a: number } | string>>;
      const bg = dn.move ? BG[dn.move.anim] : undefined;
      if (bg && typeof bg !== "string" && dn.black < 1) {
        const r = bg.r * hisFoot.k + heart.r;
        g.globalAlpha = Math.min(1, bg.a * (0.85 + 0.15 * Math.sin(now / DK.pulseMs)) * (1 - dn.black));
        g.drawImage(glow(dk!.art.INTRO_HOLLOW_BALL_GLOW.color), heart.x - r, heart.y - r * 0.9, 2 * r, 2 * r * 0.9);
      }
    }
    if (dn.pawn.glow > 0 && youFoot.on) {
      g.globalAlpha = PAWN_GLOW.a * dn.pawn.glow;
      const r = youFoot.k * PAWN_GLOW.r;
      g.drawImage(glow(PAWN_GLOW.color), youFoot.x - r, youFoot.y - youFoot.k * PAWN_GLOW.up - r, 2 * r, 2 * r);
    }
    g.globalCompositeOperation = "source-over";
    // The lights' own lit pixels over the dark (and his eyes in the black).
    for (let i = 0; i < emN; i++) {
      const img = emImg[i]!;
      const s = emS[i]!;
      g.globalAlpha = Math.min(1, emA[i]!);
      if (emFlip[i]) {
        g.save();
        g.translate(emX[i]! + img.width * s, emY[i]!);
        g.scale(-1, 1);
        g.drawImage(img, 0, 0, img.width * s, img.height * s);
        g.restore();
      } else g.drawImage(img, emX[i]!, emY[i]!, img.width * s, img.height * s);
    }
    g.globalAlpha = 1;
    drawMotes(R.introT);
  };

  return {
    step: () => {
      darkNow = R.introNow?.dark ?? null;
    },
    begin: () => {
      emN = 0;
    },
    // (A lantern going out, bulbs gone dark, the tree draining: its own frame, and its lit pixels for over the dark.)
    piece: darkPiece,
    drawn: (_u, x, y, s, w, flip, a) => {
      if (pieceEmis && darkNow && darkNow.level > 0) addEmis(pieceEmis, x, y, s, w, flip, a * (1 - darkNow.black));
    },
    light: lightMul,
    // (The glows over the room, with his dark: drawDarkPass.)
    holdsGlows: true,
    boss: (now) => {
      if (!dk || !darkNow || !(darkNow.move || darkNow.bulbs < 3)) return false;
      drawDarkBoss(now, darkNow);
      return true;
    },
    // (Its light drawn off, your plain pawn greys a touch; your tag fades as the drain starts, so the dark isn't broken by a bright label.)
    youTint: () => darkNow?.pawn.tint ?? 0,
    youTag: () => darkNow?.tag ?? 1,
    over: drawDarkPass,
    // (His own: the dark: his move, his strand, the lanterns out, the string's bulbs dark, the tree, the dark's level, the blackout,
    // the dim light, the iris.)
    hook: () => ({
      dark: darkNow
        ? {
            move: darkNow.move?.anim ?? null,
            bulbs: darkNow.bulbs,
            lanterns: darkNow.lanterns.filter((l) => l.since >= 0).length,
            run: darkNow.run,
            tree: darkNow.tree.out,
            tag: darkNow.tag,
            level: darkNow.level,
            black: darkNow.black,
            pool: darkNow.pool,
            iris: darkNow.iris,
          }
        : null,
    }),
  };
}
