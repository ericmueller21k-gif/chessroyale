/**
 * MOCK (Dec 28, the video of the 1 v 1's finisher; this branch never merges): the winner's champion on the final board. He drops in beside
 * the losing king, hits him three times, the king tips over on the third, he cheers and leaves by the top. A layer over the board, cut off
 * at the board's own edges, so he never covers a name, a clock or a button. What he does and when is finisher.ts's, as on a boss's page.
 */
import { render } from "preact";
import { useEffect, useRef } from "preact/hooks";
import { FINISHER } from "@chessroyale/core";
import { beatAt } from "../champion-tab/moves.ts";
import { Pictures, inSlices } from "../champion-tab/figures.ts";
import { FX_MS } from "../characters/champion-fx.tsx";
import { fxIn, type Champion } from "../characters/champions.ts";
import { GOD_KING_BOX } from "../characters/god-king.ts";
import { finisherPlan } from "../finisher.ts";
import { drawnBox } from "../screens/TowerBar.tsx";
import "./board-finisher.css";

export interface FinisherWho {
  c: Champion;
  /** His look (championLook's): undefined, his own colors. */
  look: string | undefined;
}

/** How big he is: his box, in squares (Eric's size: about 1.6 squares wide). */
const SQUARES = 1.55;
/** How far his feet are from the middle of the king, in squares, and how far over the foot of a square figures stand. */
const APART = 1;
const GROUND = 0.07;
const DUST_MS = 420;
/** The king's fall, and how long each earlier hit pushes him. */
const TIP_MS = 420;
const JOLT_MS = 240;

/** The losing king's square, from the position. */
export function kingSquare(fen: string, color: "w" | "b"): { file: number; rank: number } {
  const rows = fen.split(" ")[0]!.split("/");
  for (let r = 0; r < 8; r++) {
    let file = 0;
    for (const ch of rows[r]!) {
      if (ch === (color === "w" ? "K" : "k")) return { file, rank: 7 - r };
      file += Number(ch) || 1;
    }
  }
  return { file: 4, rank: color === "w" ? 0 : 7 };
}

/** How far over he is (degrees) `t` ms after the third hit: down past flat, a small bounce, still. */
function tipped(t: number): number {
  const u = Math.max(0, Math.min(1, t / TIP_MS));
  if (u < 0.55) return 90 * (u / 0.55) ** 2;
  const v = (u - 0.55) / 0.45;
  return 90 - 11 * Math.sin(Math.PI * v) * (1 - v * 0.4);
}

export function BoardFinisher({ who, fen, loser, orientation, startAt, still, onDone }: { who: FinisherWho; fen: string; loser: "w" | "b"; orientation: "white" | "black"; startAt: number; still: boolean; onDone?: () => void }) {
  const him = useRef<HTMLCanvasElement>(null);
  const king = useRef<HTMLDivElement>(null);
  const hits = useRef<SVGSVGElement>(null);
  const dust = useRef<SVGSVGElement>(null);
  const layer = useRef<HTMLDivElement>(null);
  const done = useRef(onDone);
  done.current = onDone;
  useEffect(() => {
    const { c, look } = who;
    const { ch } = c;
    const plan = finisherPlan(ch, "win", still);
    const pictures = new Pictures();
    const g = him.current!.getContext("2d")!;
    const [fx, fy] = ch.foot;
    const all = drawnBox(`${c.id}|board-finisher`, { ...ch, anims: { all: { loop: false, frames: plan.beats.filter((_, i, l) => l.slice(0, i).reduce((t, b) => t + b.ms, 0) >= plan.land).map((b) => b.frame) } } } as typeof ch, "all");
    let ready = false;
    const cancel = inSlices([...new Set(plan.beats.map((b) => b.frame))].map((f) => () => void pictures.of(ch, f, look)), FINISHER.sliceMs, () => (ready = true));
    // (All in squares from the board's top left corner; drawn at `q` px a square.)
    const at = kingSquare(fen, loser);
    const col = orientation === "white" ? at.file : 7 - at.file;
    const row = orientation === "white" ? 7 - at.rank : at.rank;
    // The side with more room: 1, right of the king; -1, left. His drawing looks left.
    const side = col < 4 ? 1 : -1;
    const k = SQUARES / GOD_KING_BOX.size;
    const [toward, away] = [(fx - all.left) * k, (all.right - fx) * k];
    const [left, right] = side === 1 ? [toward, away] : [away, toward];
    const X = Math.max(left, Math.min(8 - right, col + 0.5 + side * APART));
    // (Whole on the board: on the top ranks he stands lower than the king.)
    const Y = Math.max((fy - all.top) * k, Math.min(8 - (all.bottom - fy) * k, row + 1 - GROUND));
    const tip = { x: X + side * (GOD_KING_BOX.x + c.tip.raised[0] * GOD_KING_BOX.size - fx) * k, y: Y + (GOD_KING_BOX.y + c.tip.raised[1] * GOD_KING_BOX.size - fy) * k };
    let raf = 0;
    let from = 0;
    let shown: ImageData | null = null;
    const step = () => {
      const now = Date.now();
      if (!from) {
        if (now < startAt || !ready) {
          if (now > startAt + FINISHER.lateMs) return void done.current?.();
          raf = requestAnimationFrame(step);
          return;
        }
        from = now;
      }
      const t = now - from;
      const q = layer.current!.clientWidth / 8;
      const el = him.current!;
      const img = pictures.of(ch, beatAt(plan.beats, t).beat.frame, look);
      if (img !== shown) g.putImageData((shown = img), 0, 0);
      el.style.width = `${ch.w * k * q}px`;
      el.style.left = `${(X - fx * k) * q}px`;
      el.style.top = `${(Y - fy * k) * q}px`;
      el.style.transformOrigin = `${fx * k * q}px 0`;
      el.style.transform = `translateY(${-(Y + (ch.h - fy) * k) * q * plan.high(t)}px)${side === -1 ? " scaleX(-1)" : ""}`;
      el.style.opacity = String(plan.alpha(t));
      el.style.visibility = t >= plan.ms ? "hidden" : "visible";
      layer.current!.dataset.does = t < plan.land ? "drop" : t < plan.hits[0]! ? "land" : t < plan.hits.at(-1)! ? "strike" : t < plan.leave ? "cheer" : t < plan.ms ? "leave" : "gone";
      // The king: a hop as the champion lands, pushed away by each hit, over on the last.
      const last = plan.hits.at(-1)!;
      const hop = still || t < plan.land || t > plan.land + JOLT_MS ? 0 : Math.sin((Math.PI * (t - plan.land)) / JOLT_MS) * 0.09;
      const hit = plan.hits.filter((h) => t >= h).at(-1);
      const u = hit === undefined ? 1 : Math.min(1, (t - hit) / JOLT_MS);
      const push = still ? 0 : (1 - u) * 0.12;
      const deg = t < last ? (1 - u) * 13 : still ? 90 : tipped(t - last);
      // (Turned about the middle of his square he lies inside it, on the line he stood on: never on a neighbor or off the board.)
      king.current!.style.transform = `translate(${(col - side * push) * q}px, ${(row - hop + (Math.min(90, deg) / 90) * 0.13) * q}px) rotate(${-side * deg}deg)`;
      king.current!.style.filter = hit !== undefined && u < 1 && !still ? `brightness(${1 + 1.3 * (1 - u)})` : "";
      const mid = { x: (col + 0.5) * q, y: (row + 0.52) * q };
      render(
        <>
          {plan.hits.map((h, i) => {
            const ft = t - h;
            return ft < -FX_MS.lead || ft > FX_MS.strike ? null : <g key={i}>{fxIn(c, "strike", look, { t: ft, i, from: { x: tip.x * q, y: tip.y * q }, at: mid, u: (q * 1.15) / 100, flight: !still })}</g>;
          })}
        </>,
        hits.current!,
      );
      const puff = (since: number, x: number, y: number, size: number) => {
        const v = (t - since) / DUST_MS;
        if (still || v < 0 || v > 1) return null;
        return [-1, 1].flatMap((d) =>
          [0, 1, 2].map((i) => (
            <rect key={`${since}${d}${i}`} x={(x + (d * (0.25 + (0.7 + i * 0.34) * v) - 0.07) * size) * q} y={(y - (0.1 + i * 0.08 + 0.24 * v) * size) * q} width={(0.17 - i * 0.025) * size * q * (1 - v * 0.5)} height={(0.14 - i * 0.025) * size * q * (1 - v * 0.5)} opacity={1 - v} />
          )),
        );
      };
      render(<>{[puff(plan.land, X, Y, 1), puff(last + TIP_MS * 0.5, col + 0.5, row + 0.97, 0.7), puff(plan.leave + FINISHER.offMs * 0.2, X, Y, 1)]}</>, dust.current!);
      if (t < plan.ms) raf = requestAnimationFrame(step);
      else done.current?.();
    };
    raf = requestAnimationFrame(step);
    const [h, d] = [hits.current!, dust.current!];
    return () => {
      cancel();
      cancelAnimationFrame(raf);
      render(null, h);
      render(null, d);
    };
  }, []);
  const at = kingSquare(fen, loser);
  const [col, row] = orientation === "white" ? [at.file, 7 - at.rank] : [7 - at.file, at.rank];
  return (
    <div class={`board-finisher lost-${loser}`} ref={layer} aria-hidden="true" data-testid="board-finisher">
      <div class="bf-king hb-pieces" ref={king} style={{ transform: `translate(${col * 100}%, ${row * 100}%)` }}>
        <piece class={`king ${loser === "w" ? "white" : "black"}`} />
      </div>
      <svg ref={dust} class="bf-dust" />
      <canvas class="bf-him" ref={him} width={who.c.ch.w} height={who.c.ch.h} />
      <svg ref={hits} />
    </div>
  );
}
