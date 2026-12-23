import { useLayoutEffect, useRef, useState } from "preact/hooks";
import { AUTOCHESS, type AutoChessSettings } from "@chessroyale/core";
import { cellOf } from "../board/logic.ts";
import { firers, particleFrames, planHits, type Pt } from "../autochess/hit.ts";
import type { Color } from "@chessroyale/chess/autochess";

/**
 * Auto chess: the round's damage flying at the loser's pawn (Eric, Dec 5; `AUTOCHESS.hit`, `autochess/hit.ts`;
 * docs/decisions/2026-12-05-autochess-hit-particles.md). Drawn once as the result shows: each piece the winner has left sends a burst of
 * small round particles in its color that lob up toward the pawn's side, hang a moment and dart at the pawn, the closest piece's first.
 * As each burst lands the pawn hops (`hop`, the pawn's usual hop), its "−N" pops in the God King's strike style (`ks-hp`) and `onLanded`
 * gets the HP landed so far (the screen's bar drops by it). Each particle is a small box moved by one `Element.animate` of its transform
 * and opacity: nothing runs per frame in script. Under reduced motion nothing flies: the numbers pop and the bar drops at the same times.
 * Drawn again mid-way (a redraw of the screen), it picks up where the result's clock says (`startedAt`): what has landed stays landed.
 * The layer is fixed over the window and takes no taps, so "Next round" works through it; the next round takes it away.
 */
export function AcHits({
  startedAt,
  fen,
  winner,
  damage,
  orientation,
  board,
  target,
  hop,
  onLanded,
  cfg = AUTOCHESS,
}: {
  startedAt: number;
  fen: string;
  winner: Color;
  damage: number;
  orientation: "white" | "black";
  /** The board's box (its squares are eighths of it). */
  board: () => HTMLElement | null;
  /** The losing pawn's box. */
  target: () => HTMLElement | null;
  hop: (seconds: number) => void;
  onLanded: (hp: number) => void;
  cfg?: AutoChessSettings;
}) {
  const layer = useRef<HTMLDivElement>(null);
  const [pops, setPops] = useState<{ id: number; n: number; x: number; y: number }[]>([]);
  // (Measured and started in a layout effect: the first frame of the result already has the particles at their pieces.)
  useLayoutEffect(() => {
    const el = layer.current;
    const boardEl = board();
    const pawnEl = target();
    if (!el || !boardEl || !pawnEl) {
      onLanded(damage);
      return;
    }
    const origin = el.getBoundingClientRect();
    const b = boardEl.getBoundingClientRect();
    const t = pawnEl.getBoundingClientRect();
    const win = { w: window.innerWidth, h: window.innerHeight };
    const cell = b.width / 8;
    const pieces = firers(fen, winner).map((p) => {
      const { col, row } = cellOf(p.square, orientation);
      return { kind: p.kind, at: { x: b.left + (col + 0.5) * cell, y: b.top + (row + 0.5) * cell } };
    });
    // (The pawn's body, a little over its middle.)
    const aim: Pt = { x: t.left + t.width / 2, y: t.top + t.height * 0.45 };
    const groups = planHits({ pieces, target: aim, damage, cell, win, rng: Math.random }, cfg);
    if (!groups.length) {
      onLanded(damage);
      return;
    }
    const reduced = !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const elapsed = performance.now() - startedAt;
    const timers: ReturnType<typeof setTimeout>[] = [];
    let landed = 0;
    // (Each "−N" over the pawn, the next one a step to one side or the other (the God King's strike numbers' spacing), so a quick run of
    // them never stacks, inside the window.)
    let shown = 0;
    const spot = () => {
      const k = shown++ % 5;
      const step = Math.max(30, t.width * 0.7);
      const x = aim.x + [0, -1, 1, -0.5, 0.5][k]! * step;
      const y = t.top + t.height * 0.15 + [0, 8, 8, 16, 16][k]!;
      return { x: Math.min(win.w - 28, Math.max(28, x)) - origin.left, y: Math.max(56, y) - origin.top };
    };
    groups.forEach((g, i) => {
      if (g.at <= elapsed) {
        landed += g.share;
        return;
      }
      timers.push(
        setTimeout(() => {
          landed += g.share;
          onLanded(landed);
          if (!reduced) hop(cfg.hit.hopSeconds);
          if (g.share > 0) {
            const at = spot();
            setPops((ps) => [...ps, { id: i, n: g.share, ...at }]);
          }
        }, g.at - elapsed),
      );
    });
    if (landed) onLanded(landed);
    const sparks: HTMLElement[] = [];
    if (!reduced) {
      const color = winner === "w" ? "w" : "b";
      for (const g of groups) {
        for (const p of g.particles) {
          const { frames, duration } = particleFrames(p, { x: origin.left, y: origin.top });
          if (p.delay + duration <= elapsed) continue;
          const s = document.createElement("i");
          s.className = `ac-spark ${color}`;
          s.style.width = s.style.height = `${p.size}px`;
          el.appendChild(s);
          s.animate(frames, { duration, delay: p.delay - elapsed, fill: "none", easing: "linear" });
          sparks.push(s);
        }
      }
    }
    return () => {
      for (const id of timers) clearTimeout(id);
      for (const s of sparks) s.remove();
    };
  }, []);
  return (
    <div ref={layer} class="ac-hits" aria-hidden="true">
      {pops.map((p) => (
        <span key={p.id} class="ks-hp ac-hit-n" data-hp={p.n} style={{ left: `${p.x}px`, top: `${p.y}px` }}>
          −{p.n}
        </span>
      ))}
    </div>
  );
}
