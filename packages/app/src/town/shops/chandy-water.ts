/**
 * Chandy's Swamp's shallow water (Nov 16; its depth and colors: shops/chandy-art.ts `SHOP_CHANDY_WADE`), as his room's scene: who walks
 * in it is hidden below its surface, `depth` of the room's pixels (37 a square) up from their feet, a ripple round them there, and a
 * few drops of spray kick up behind them as they go (a fixed pool of drops, drawn as the figures are: no loop of its own). Moved out
 * of ShopRoom.tsx's loop as it was, Dec 9.
 */
import { TOWN_FEEL } from "../feel.ts";
import { SHOP_CHANDY_WADE as wade } from "./chandy-art.ts";
import type { RoomKit } from "./room-kit.ts";
import type { RoomFx } from "./ShopRoom.tsx";

export function chandyWaterFx(R: RoomKit): RoomFx {
  const { g, pt, P } = R;
  const SQ = TOWN_FEEL.housePxPerSquare;
  /** Each drop: where it left the water (room squares), its sideways and upward speed (room px a second), when; t < 0: free. */
  const drops = Array.from({ length: 24 }, () => ({ c: 0, r: 0, vx: 0, vz: 0, t: -1 }));
  let dropAt = 0;
  /** Where each figure last kicked up spray (room squares), by who. */
  const lastSplash: Record<string, { c: number; r: number }> = {};
  const DROP_G = 520;
  /** A figure in the water at (c, r) now: spray once it's gone a third of a square since its last. */
  const splashFrom = (who: string, c: number, r: number, now: number) => {
    const l = (lastSplash[who] ??= { c, r });
    if (Math.hypot(c - l.c, r - l.r) < 0.34) return;
    l.c = c;
    l.r = r;
    for (let i = 0; i < 5; i++) {
      const d = drops[dropAt]!;
      dropAt = (dropAt + 1) % drops.length;
      const s = Math.sin(now * 0.37 + i * 2.1);
      Object.assign(d, { c: c + s * 0.12, r: r + 0.02, vx: s * 46, vz: 95 + 30 * Math.cos(now * 0.53 + i), t: now });
    }
    const ring = rings[ringAt]!;
    ringAt = (ringAt + 1) % rings.length;
    Object.assign(ring, { c, r, t: now });
  };
  /** The rings each step leaves on the water, widening and fading (400 ms). */
  const rings = Array.from({ length: 6 }, () => ({ c: 0, r: 0, t: -1 }));
  let ringAt = 0;
  /** The spray in the air now (each drop a square of the room's 2 px, falling back to the water). */
  const drawSpray = (now: number) => {
    g.strokeStyle = wade.line;
    for (const o of rings) {
      if (o.t < 0) continue;
      const s = (now - o.t) / 400;
      if (s > 1) {
        o.t = -1;
        continue;
      }
      if (!P(o.c, o.r)) continue;
      const rw = (8 + 16 * s) * (pt.k / SQ);
      g.globalAlpha = 1 - s;
      g.lineWidth = Math.max(1, (1.4 * pt.k) / SQ);
      g.beginPath();
      g.ellipse(pt.x, pt.y - (wade.depth * pt.k) / SQ, rw, rw * 0.3, 0, 0, Math.PI * 2);
      g.stroke();
    }
    g.globalAlpha = 1;
    g.fillStyle = wade.spray;
    for (const d of drops) {
      if (d.t < 0) continue;
      const s = (now - d.t) / 1000;
      const z = d.vz * s - (DROP_G * s * s) / 2;
      if (z < 0 || s > 1) {
        d.t = -1;
        continue;
      }
      if (!P(d.c, d.r)) continue;
      const u = pt.k / SQ;
      const sz = Math.max(2, Math.round(3 * u));
      g.fillRect(Math.round(pt.x + d.vx * s * u), Math.round(pt.y - (z + wade.depth) * u), sz, sz);
    }
  };
  /** Clips what's drawn next to above the water's surface over feet at screen y (`k` px a square there); `unwade` puts it back. */
  const wadeIn = (y: number, k: number): boolean => {
    g.save();
    g.beginPath();
    g.rect(-1e5, -1e5, 2e5, y - (wade.depth * k) / SQ + 1e5);
    g.clip();
    return true;
  };
  /** Ends the clip and draws the ripple round the figure at its surface (`w` the figure's width on the screen). */
  const unwade = (x: number, y: number, k: number, w: number, now: number) => {
    g.restore();
    const sy = y - (wade.depth * k) / SQ;
    const rw = w * (0.32 + 0.03 * Math.sin(now / 260));
    g.strokeStyle = wade.line;
    g.lineWidth = Math.max(1, (1.6 * k) / SQ);
    g.beginPath();
    g.ellipse(x, sy, rw, rw * 0.22, 0, 0, Math.PI * 2);
    g.stroke();
  };
  return { water: { clip: wadeIn, ripple: unwade, splash: splashFrom, spray: drawSpray } };
}
