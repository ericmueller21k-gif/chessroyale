import { AUTOCHESS, type AutoChessSettings, type Rng } from "@chessroyale/core";
import type { Color } from "@chessroyale/chess/autochess";

/**
 * The round's damage flying at the loser's pawn (Eric, Dec 5; `AUTOCHESS.hit`; docs/decisions/2026-12-05-autochess-hit-particles.md): which
 * pieces fire, how the damage is split across them, and each particle's path and timing. Pure: the screen measures the board and the pawn
 * and hands their places here (`components/AcHits.tsx` draws it).
 */

type Hit = AutoChessSettings["hit"];
export type FireKind = keyof Hit["values"];
export interface Pt {
  x: number;
  y: number;
}
/** The window's size (the path stays inside it). */
export interface Win {
  w: number;
  h: number;
}

/** The pieces that fire, from the final position: the winner's pieces but the king, or the king when it is all they have. */
export function firers(fen: string, color: Color): { square: string; kind: FireKind }[] {
  const out: { square: string; kind: FireKind }[] = [];
  let king: { square: string; kind: FireKind } | null = null;
  const rows = fen.split(" ")[0]!.split("/");
  rows.forEach((row, r) => {
    let f = 0;
    for (const ch of row) {
      if (/\d/.test(ch)) {
        f += Number(ch);
        continue;
      }
      const lower = ch.toLowerCase() as FireKind;
      const mine = (ch === lower ? "b" : "w") === color;
      const square = `${String.fromCharCode(97 + f)}${8 - r}`;
      f++;
      if (!mine || !(lower in AUTOCHESS.hit.values)) continue;
      if (lower === "k") king = { square, kind: "k" };
      else out.push({ square, kind: lower });
    }
  });
  return out.length ? out : king ? [king] : [];
}

/**
 * The damage split across the pieces that fire, by their values: whole numbers by largest remainder (ties to the pricier piece, then the
 * first), so the shares add up to `damage` and a pricier piece never gets less than a cheaper one. When the damage is at least the number of
 * pieces every piece gets at least 1 (taken from the biggest share, the cheapest of those); below that, the cheapest get 0.
 */
export function splitDamage(kinds: readonly FireKind[], damage: number, cfg: AutoChessSettings = AUTOCHESS): number[] {
  const n = kinds.length;
  if (!n || damage <= 0) return kinds.map(() => 0);
  const given = kinds.map((k) => Math.max(0, cfg.hit.values[k]));
  // (No piece worth anything: an even split.)
  const w = given.some((v) => v > 0) ? given : given.map(() => 1);
  const total = w.reduce((a, b) => a + b, 0);
  const raw = w.map((v) => (damage * v) / total);
  const shares = raw.map(Math.floor);
  let left = damage - shares.reduce((a, b) => a + b, 0);
  const byRemainder = raw.map((v, i) => i).sort((a, b) => raw[b]! - shares[b]! - (raw[a]! - shares[a]!) || w[b]! - w[a]! || a - b);
  for (const i of byRemainder) {
    if (left <= 0) break;
    shares[i]!++;
    left--;
  }
  if (damage >= n) {
    for (let i = 0; i < n; i++) {
      if (shares[i]! > 0) continue;
      // (From the biggest share; among those the cheapest piece, so the order by value holds.)
      let from = -1;
      for (let j = 0; j < n; j++) if (shares[j]! > 1 && (from < 0 || shares[j]! > shares[from]! || (shares[j] === shares[from] && w[j]! < w[from]!))) from = j;
      if (from < 0) break;
      shares[from]!--;
      shares[i] = 1;
    }
  }
  return shares;
}

/** Particles each piece sends: about `perHp` for each HP of its share, at least `minEach`, at most `maxEach`; all together at most `maxAll`. */
export function particleCounts(shares: readonly number[], cfg: AutoChessSettings = AUTOCHESS): number[] {
  const h = cfg.hit;
  const each = shares.map((s) => Math.min(h.maxEach, Math.max(h.minEach, Math.round(s * h.perHp))));
  const sum = each.reduce((a, b) => a + b, 0);
  if (sum <= h.maxAll) return each;
  const k = h.maxAll / sum;
  return each.map((c) => Math.max(1, Math.floor(c * k)));
}

const lerp = (r: readonly [number, number], t: number) => r[0] + (r[1] - r[0]) * t;
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const dist = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.y - b.y);

/** One particle: from its piece, a lob through `q` to `p1`, a hang drifting to `p2`, then a dart to `to`. Times in ms from the result. */
export interface Particle {
  from: Pt;
  q: Pt;
  p1: Pt;
  p2: Pt;
  to: Pt;
  delay: number;
  lob: number;
  hang: number;
  dart: number;
  size: number;
}
export interface HitGroup {
  /** The piece (its index in the list handed in). */
  piece: number;
  share: number;
  /** When its burst lands (ms from the result): the pawn hops, its "−N" pops. */
  at: number;
  particles: Particle[];
}

/**
 * The lob's two points for a particle leaving `from` toward `to`: it rises `up` and leans `out` toward the target's side (a piece left of
 * the pawn launches up and out to its right, and the reverse; one straight above or below leans either way), through the control point `q`
 * to the hang point `p1`. Both shrink, keeping their shape, until they lie `m` px inside the window, and are then clamped to it: the lob
 * is a quadratic curve and the dart a straight line, so the whole path lies inside the points' hull, inside the window.
 */
export function lobPoints(from: Pt, to: Pt, up: number, out: number, lean: number, win: Win, m: number): { q: Pt; p1: Pt } {
  let dir = Math.sign(to.x - from.x);
  if (Math.abs(to.x - from.x) < up * 0.15 || dir === 0) dir = lean < 0 ? -1 : 1;
  // (The peak: the control point stands higher than the hang point and only partway out, so the path rises steeply and arcs over.)
  let rise = up * 1.35;
  let side = out * dir;
  const roomUp = Math.max(0, from.y - m);
  if (rise > roomUp) rise = roomUp;
  const roomSide = dir > 0 ? Math.max(0, win.w - m - from.x) : Math.max(0, from.x - m);
  if (Math.abs(side) > roomSide) side = roomSide * dir;
  const k = rise / (up * 1.35 || 1);
  const box = (p: Pt): Pt => ({ x: clamp(p.x, m, win.w - m), y: clamp(p.y, m, win.h - m) });
  return { q: box({ x: from.x + side * 0.3, y: from.y - rise }), p1: box({ x: from.x + side, y: from.y - up * k }) };
}

/** A point on the quadratic curve a → b → c at t. */
export const bez = (a: Pt, b: Pt, c: Pt, t: number): Pt => ({ x: (1 - t) * (1 - t) * a.x + 2 * (1 - t) * t * b.x + t * t * c.x, y: (1 - t) * (1 - t) * a.y + 2 * (1 - t) * t * b.y + t * t * c.y });

/**
 * Every burst and particle for a lost round. `pieces`: where each firing piece's center is on screen (and its kind); `target`: the losing
 * pawn's center; `cell`: a board square in px. The closest piece lands first (at `firstHitMs`), the farthest last (`spreadMs` after, at most
 * `maxGapMs` apart); each burst's particles land within `landMs` of each other.
 */
export function planHits(input: { pieces: readonly { kind: FireKind; at: Pt }[]; target: Pt; damage: number; cell: number; win: Win; rng: Rng }, cfg: AutoChessSettings = AUTOCHESS): HitGroup[] {
  const h = cfg.hit;
  const { pieces, damage, cell, win, rng } = input;
  if (!pieces.length) return [];
  const size = clamp(cell * h.size, h.sizePx[0], h.sizePx[1]);
  const m = h.edge + size / 2;
  const box = (p: Pt): Pt => ({ x: clamp(p.x, m, win.w - m), y: clamp(p.y, m, win.h - m) });
  const target = box(input.target);
  const shares = splitDamage(
    pieces.map((p) => p.kind),
    damage,
    cfg,
  );
  const counts = particleCounts(shares, cfg);
  const order = pieces.map((_, i) => i).sort((a, b) => dist(pieces[a]!.at, target) - dist(pieces[b]!.at, target) || a - b);
  const n = pieces.length;
  const gap = n > 1 ? Math.min(h.maxGapMs, h.spreadMs / (n - 1)) : 0;
  return order.map((i, rank) => {
    const at = h.firstHitMs + rank * gap;
    const launch = rank * gap * h.launchStagger;
    const from = box(pieces[i]!.at);
    const particles: Particle[] = [];
    for (let j = 0; j < counts[i]!; j++) {
      const up = cell * lerp(h.lobUp, rng());
      const out = cell * lerp(h.lobOut, rng());
      const { q, p1 } = lobPoints(from, target, up, out, rng() - 0.5, win, m);
      const p2 = box({ x: p1.x + (p1.x - q.x) * 0.15, y: p1.y - cell * 0.12 });
      const delay = launch + h.jitterMs * rng();
      const land = at + h.landMs * rng();
      const dart = clamp((dist(p2, target) / (cell * h.dartSpeed)) * 1000, h.dartMs[0], h.dartMs[1]);
      let lob = lerp(h.lobMs, rng());
      // (Too little time for the lob: it is quicker. Otherwise the rest is the hang.)
      if (delay + lob + dart > land) lob = Math.max(h.lobMs[0] * 0.5, land - delay - dart);
      const hang = Math.max(0, land - delay - lob - dart);
      particles.push({ from, q, p1, p2, to: target, delay, lob, hang, dart, size });
    }
    return { piece: i, share: shares[i]!, at, particles };
  });
}

/** How many points of the lob a particle's animation samples (its keyframes; between them it moves in straight lines). */
export const LOB_STEPS = 9;

/**
 * A particle's keyframes (for `Element.animate`, positions relative to `origin`): it grows in at its piece, lobs (fast, then slowing to its
 * top), hangs drifting a little, then darts at the pawn (slow, then fast) and is gone as it lands (the element's own style is see-through).
 */
export function particleFrames(p: Particle, origin: Pt): { frames: Keyframe[]; duration: number } {
  const duration = p.lob + p.hang + p.dart;
  const at = (pt: Pt, scale: number) => `translate(${(pt.x - origin.x - p.size / 2).toFixed(1)}px, ${(pt.y - origin.y - p.size / 2).toFixed(1)}px) scale(${scale})`;
  const frames: Keyframe[] = [];
  for (let k = 0; k <= LOB_STEPS; k++) {
    const u = k / LOB_STEPS;
    // (Ease out: the lob leaves fast and slows to its top.)
    const t = 1 - (1 - u) * (1 - u);
    frames.push({ offset: (u * p.lob) / duration, transform: at(bez(p.from, p.q, p.p1, t), k === 0 ? 0.3 : 1), opacity: k === 0 ? 0 : 1 });
  }
  if (p.hang > 0) frames.push({ offset: (p.lob + p.hang) / duration, transform: at(p.p2, 1), opacity: 1 });
  // (The dart: slow, then fast, a straight line to the pawn.)
  frames[frames.length - 1]!.easing = "cubic-bezier(0.55, 0, 0.9, 0.45)";
  frames.push({ offset: 1, transform: at(p.to, 0.7), opacity: 1 });
  return { frames, duration };
}
