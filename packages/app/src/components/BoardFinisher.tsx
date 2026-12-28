/**
 * The winner's champion on a ranked 1 v 1's final board (Eric, Dec 28; docs/decisions/2026-12-28-finisher-1v1.md): he drops in beside the
 * losing king, hits him three times, the king tips over on the third, he cheers and leaves by the top. A layer over the board, cut off at its
 * edges, that takes no tap and moves nothing. What he does and when is finisher.ts's, as on a boss's end page (Finisher.tsx); whose he is and
 * when he plays, duel-finisher.ts's. `onDone`: he has left (the king stays down). `onFail`: his pictures late or a throw, so the board and the
 * page are at once as without him.
 */
import { render } from "preact";
import { useEffect, useRef } from "preact/hooks";
import { FINISHER } from "@chessroyale/core";
import { retireChampion } from "../champion-on.ts";
import { beatAt } from "../champion-tab/moves.ts";
import { Pictures, inSlices } from "../champion-tab/figures.ts";
import { FX_MS } from "../characters/champion-fx.tsx";
import { fxIn } from "../characters/champions.ts";
import { GOD_KING_BOX } from "../characters/god-king.ts";
import type { FinisherWho } from "../duel-finisher.ts";
import { boardFrames, boardPlace, finisherPlan, kingAt, tipped, type Drawn } from "../finisher.ts";
import { playChampion } from "../sound.ts";
import "./board-finisher.css";

/** The dust as he lands, as the king falls and as he goes (ms). */
const DUST_MS = 420;
/** A sound later than this (the page back from hidden) isn't played. */
const LATE_SOUND_MS = 300;

export interface BoardFinisherProps {
  who: FinisherWho;
  fen: string;
  orientation: "white" | "black";
  /** How long after this shows he's due (ms). */
  after: number;
  onDone?: () => void;
  onFail: () => void;
}

export function BoardFinisher(props: BoardFinisherProps) {
  const layer = useRef<HTMLDivElement>(null);
  const him = useRef<HTMLCanvasElement>(null);
  const king = useRef<HTMLDivElement>(null);
  const hits = useRef<SVGSVGElement>(null);
  const dust = useRef<SVGSVGElement>(null);
  const now = useRef(props);
  now.current = props;
  const { c, look, loser } = props.who;
  const at = kingAt(props.fen, loser, props.orientation);
  useEffect(() => {
    const { after } = props;
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const { ch } = c;
    let raf = 0;
    let over = false;
    let cancel = () => {};
    const end = (how: "onDone" | "onFail") => {
      if (over) return;
      over = true;
      cancel();
      cancelAnimationFrame(raf);
      now.current[how]?.();
    };
    /** Runs a step of his; a throw retires him for the page, as in a battle (withChampion), and ends it. */
    const safely = (step: () => void) => {
      if (over) return;
      try {
        step();
      } catch (e) {
        console.warn("finisher", e);
        retireChampion(c.id);
        end("onFail");
      }
    };
    safely(() => {
      if (!at) return end("onFail");
      const { col, row } = at;
      const plan = finisherPlan(ch, "win", still);
      const pictures = new Pictures();
      const g = him.current!.getContext("2d")!;
      const [fx, fy] = ch.foot;
      const rest = new Set(boardFrames(plan));
      const drawn: Drawn = { left: ch.w, right: 0, top: ch.h, bottom: 0 };
      let place: ReturnType<typeof boardPlace> | null = null;
      const draw = (f: (typeof plan.beats)[number]["frame"]) => {
        const { data } = pictures.of(ch, f, look);
        if (rest.has(f))
          for (let y = 0; y < ch.h; y++)
            for (let x = 0; x < ch.w; x++)
              if (data[(y * ch.w + x) * 4 + 3]) {
                drawn.left = Math.min(drawn.left, x);
                drawn.right = Math.max(drawn.right, x + 1);
                drawn.top = Math.min(drawn.top, y);
                drawn.bottom = Math.max(drawn.bottom, y + 1);
              }
      };
      cancel = inSlices([...new Set(plan.beats.map((b) => b.frame))].map((f) => () => safely(() => draw(f))), FINISHER.sliceMs, () => safely(() => void (place = boardPlace(ch.foot, drawn, at))));
      const due = performance.now() + after;
      const { joltMs, tipMs } = FINISHER.board;
      const last = plan.hits.at(-1)!;
      let from = 0;
      let shown: ImageData | null = null;
      let sounds = 0;
      const paint = () => {
        const t0 = performance.now();
        if (!from) {
          if (t0 < due || !place) {
            if (t0 > due + FINISHER.lateMs) return end("onFail");
            raf = requestAnimationFrame(step);
            return;
          }
          from = t0;
        }
        const { k, side, x: X, y: Y } = place!;
        const t = t0 - from;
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
        layer.current!.dataset.does = t < plan.land ? "drop" : t < plan.hits[0]! ? "land" : t < last ? "strike" : t < plan.leave ? "cheer" : t < plan.ms ? "leave" : "gone";
        for (; sounds < plan.sounds.length && t >= plan.sounds[sounds]!.at; sounds++) if (t - plan.sounds[sounds]!.at < LATE_SOUND_MS) playChampion(c.id, plan.sounds[sounds]!.name);
        // (In shares of a square, his own size: he lies where he fell on a board drawn at another size since.)
        // The king: a hop as he lands, pushed away by each hit, over on the last. (Turned about the middle of his square he lies inside it, on
        // the line he stood on: never on a neighbor or off the board.)
        const hop = still || t < plan.land || t > plan.land + joltMs ? 0 : Math.sin((Math.PI * (t - plan.land)) / joltMs) * 0.09;
        const hit = plan.hits.filter((h) => t >= h).at(-1);
        const u = hit === undefined ? 1 : Math.min(1, (t - hit) / joltMs);
        const push = still ? 0 : (1 - u) * 0.12;
        const deg = t < last ? (still ? 0 : (1 - u) * 13) : still ? 90 : tipped(t - last);
        king.current!.style.transform = `translate(${(col - side * push) * 100}%, ${(row - hop + (Math.min(90, deg) / 90) * 0.13) * 100}%) rotate(${-side * deg}deg)`;
        king.current!.style.filter = hit !== undefined && u < 1 && !still ? `brightness(${1 + 1.3 * (1 - u)})` : "";
        king.current!.dataset.down = t >= last ? "1" : "";
        // (His own hits, as on a battle's board, at the middle of the king.)
        const tip = { x: (X + side * (GOD_KING_BOX.x + c.tip.raised[0] * GOD_KING_BOX.size - fx) * k) * q, y: (Y + (GOD_KING_BOX.y + c.tip.raised[1] * GOD_KING_BOX.size - fy) * k) * q };
        const mid = { x: (col + 0.5) * q, y: (row + 0.52) * q };
        render(
          <>
            {plan.hits.map((h, i) => {
              const ft = t - h;
              return ft < -FX_MS.lead || ft > FX_MS.strike ? null : <g key={i}>{fxIn(c, "strike", look, { t: ft, i, from: tip, at: mid, u: (q * 1.15) / 100, flight: !still })}</g>;
            })}
          </>,
          hits.current!,
        );
        const puff = (since: number, x: number, y: number, size: number) => {
          const v = (t - since) / DUST_MS;
          if (still || v < 0 || v > 1 || t >= plan.ms) return null;
          return [-1, 1].flatMap((d) =>
            [0, 1, 2].map((i) => (
              <rect key={`${since}${d}${i}`} x={(x + (d * (0.25 + (0.7 + i * 0.34) * v) - 0.07) * size) * q} y={(y - (0.1 + i * 0.08 + 0.24 * v) * size) * q} width={(0.17 - i * 0.025) * size * q * (1 - v * 0.5)} height={(0.14 - i * 0.025) * size * q * (1 - v * 0.5)} opacity={1 - v} />
            )),
          );
        };
        render(<>{[puff(plan.land, X, Y, 1), puff(last + tipMs * 0.5, col + 0.5, row + 0.97, 0.7), puff(plan.leave + FINISHER.offMs * 0.2, X, Y, 1)]}</>, dust.current!);
        if (t < plan.ms) raf = requestAnimationFrame(step);
        else end("onDone");
      };
      const step = () => safely(paint);
      raf = requestAnimationFrame(step);
    });
    const [h, d] = [hits.current!, dust.current!];
    return () => {
      over = true;
      cancel();
      cancelAnimationFrame(raf);
      render(null, h);
      render(null, d);
    };
  }, []);
  return (
    <div class={`board-finisher lost-${loser}`} ref={layer} aria-hidden="true" data-testid="board-finisher" data-who={c.id} data-look={look ?? ""}>
      <div class="bf-king hb-pieces" ref={king} style={at ? { transform: `translate(${at.col * 100}%, ${at.row * 100}%)` } : undefined}>
        <piece class={`king ${loser === "w" ? "white" : "black"}`} />
      </div>
      <svg ref={dust} class="bf-dust" />
      <canvas class="bf-him" ref={him} width={c.ch.w} height={c.ch.h} />
      <svg ref={hits} />
    </div>
  );
}
