/**
 * The champion's finisher on a Boss Battle's end page (Eric, Dec 28: "it could just sort of fall down from the top of the screen … if it's
 * just its own layer on the screen, then nothing could possibly get moved"; docs/decisions/2026-12-28-champion-finisher.md). A layer over the
 * boss and your pawn (ResultDuo.tsx) that takes no tap and moves nothing: what he does and when is finisher.ts's, and what the boss and
 * your pawn do about it is ResultDuo's, told as it happens. His pictures late or a throw of his: `onDone` at once, the page as without him.
 */
import { render } from "preact";
import { useEffect, useRef, useState } from "preact/hooks";
import { FINISHER } from "@chessroyale/core";
import { retireChampion } from "../champion-on.ts";
import { beatAt } from "../champion-tab/moves.ts";
import { Pictures, inSlices } from "../champion-tab/figures.ts";
import { FX_MS } from "../characters/champion-fx.tsx";
import { championLook, championOn, fxIn } from "../characters/champions.ts";
import { GOD_KING_BOX } from "../characters/god-king.ts";
import { championScale, finisherPlan, type FinisherKind } from "../finisher.ts";
import { drawnBox } from "../screens/TowerBar.tsx";
import { playChampion } from "../sound.ts";
import "./finisher.css";

/** The dust as he lands and as he goes (ms). */
const DUST_MS = 420;
/** A sound later than this (the page back from hidden) isn't played. */
const LATE_SOUND_MS = 300;
/** How far he stands from the middle of the boss on a win, and of your pawn on a loss: half of either, and this many of his own pixels. */
const APART = { boss: 23, pawn: 10 };

/** Your pawn's drawing's share of its art box's height (end-screen.css). */
const PAWN_DRAWN = 0.711;

export interface FinisherProps {
  kind: FinisherKind;
  still: boolean;
  /** The side you played: the God King's armor. */
  side: "w" | "b";
  /** When he's due (Date.now). */
  startAt: number;
  /** The boss's body's height, his frame's px (ResultDuo's `--rd-bh`). */
  body: number;
  onLand: () => void;
  onHit: (i: number, last: boolean) => void;
  onUp: () => void;
  onDone: () => void;
}

export function Finisher(props: FinisherProps) {
  // (Who he is, kept from the page's first drawing.)
  const [c] = useState(championOn);
  const room = useRef<HTMLDivElement>(null);
  const him = useRef<HTMLCanvasElement>(null);
  const hits = useRef<SVGSVGElement>(null);
  const dust = useRef<SVGSVGElement>(null);
  const now = useRef(props);
  now.current = props;
  useEffect(() => {
    const { kind, still, side, startAt, body } = props;
    const { ch } = c;
    let raf = 0;
    let over = false;
    let cancel = () => {};
    const end = () => {
      if (over) return;
      over = true;
      cancel();
      cancelAnimationFrame(raf);
      now.current.onDone();
    };
    /** Runs a step of his; a throw retires him for the page, as in a battle (withChampion), and ends it. */
    const safely = (step: () => void) => {
      if (over) return;
      try {
        step();
      } catch (e) {
        console.warn("finisher", e);
        retireChampion(c.id);
        end();
      }
    };
    safely(() => {
      const look = championLook(side, ch);
      const plan = finisherPlan(ch, kind, still);
      const pictures = new Pictures();
      const g = him.current!.getContext("2d")!;
      const [fx, fy] = ch.foot;
      // (How far his body and weapon are drawn either side of his feet at rest, so he stands whole on the screen.)
      const rest = drawnBox(`${c.id}|finisher`, ch, ["raised"]);
      let ready = false;
      cancel = inSlices([...new Set(plan.beats.map((b) => b.frame))].map((f) => () => safely(() => void pictures.of(ch, f, look))), FINISHER.sliceMs, () => (ready = true));
      /** Where he stands and how big, from where the boss and your pawn are drawn now (the row may still settle as the quests come). */
      const place = () => {
        const box = room.current!;
        const r = box.getBoundingClientRect();
        // (The page's own scale: a computer's column is drawn bigger.)
        const z = r.width / box.offsetWidth || 1;
        const row = box.parentElement!;
        const boss = row.querySelector<HTMLCanvasElement>(".boss-char-sprite")!;
        const b = row.querySelector(".boss-char")!.getBoundingClientRect();
        const pawn = row.querySelector<HTMLElement>(".you-pawn-bob")!;
        const p = row.querySelector(".rd-you")!.getBoundingClientRect();
        // (At the boss's own scale, within your pawn's limits: a tall boss's scale is small, and a minion's would make him twice your pawn.)
        const k = boss.offsetHeight / boss.height;
        const s = championScale(k, pawn.offsetWidth * PAWN_DRAWN, GOD_KING_BOX.size);
        const bossX = (b.left + b.width / 2 - r.left) / z;
        const foot = (b.bottom - r.top) / z;
        const least = (fx - rest.left) * s - r.left / z;
        const most = (document.documentElement.clientWidth - r.left) / z - (rest.right - fx) * s;
        const by = kind === "loss" ? (p.left + p.width / 2 - r.left) / z - pawn.offsetWidth / 2 - APART.pawn * s : bossX + (body / 2) * k + APART.boss * s;
        return { s, k, foot, bossX, x: Math.max(least, Math.min(most, by)), over: r.top / z + foot };
      };
      let from = 0;
      let shown: ImageData | null = null;
      const done = { land: false, up: false, hits: 0, sounds: 0 };
      const paint = () => {
        const t0 = Date.now();
        if (!from) {
          if (t0 < startAt || !ready) {
            if (t0 > startAt + FINISHER.lateMs) return end();
            raf = requestAnimationFrame(step);
            return;
          }
          from = t0;
        }
        const t = t0 - from;
        const gone = t >= plan.ms;
        const at = place();
        const { s, k } = at;
        const el = him.current!;
        const img = pictures.of(ch, beatAt(plan.beats, t).beat.frame, look);
        if (img !== shown) g.putImageData((shown = img), 0, 0);
        const turned = !!plan.turned && t >= plan.turned.from && t < plan.turned.to;
        el.style.width = `${ch.w * s}px`;
        el.style.left = `${at.x - fx * s}px`;
        el.style.top = `${at.foot - fy * s}px`;
        el.style.transformOrigin = `${fx * s}px 0`;
        // (Up at 1 his feet and what hangs under them are over the top of the screen.)
        el.style.transform = `translateY(${-(at.over + (ch.h - fy + 4) * s) * plan.high(t)}px)${turned ? " scaleX(-1)" : ""}`;
        el.style.opacity = String(plan.alpha(t));
        el.style.visibility = gone ? "hidden" : "visible";
        el.dataset.does = gone ? "gone" : t < plan.land ? "drop" : t >= plan.leave ? "leave" : turned ? "help" : plan.hits.length && t < plan.hits.at(-1)! ? "strike" : "stand";
        if (!done.land && t >= plan.land) (done.land = true), !still && now.current.onLand();
        if (!done.up && plan.up !== null && t >= plan.up) (done.up = true), now.current.onUp();
        for (; done.hits < plan.hits.length && t >= plan.hits[done.hits]!; done.hits++) now.current.onHit(done.hits, done.hits === plan.hits.length - 1);
        for (; done.sounds < plan.sounds.length && t >= plan.sounds[done.sounds]!.at; done.sounds++) {
          const sound = plan.sounds[done.sounds]!;
          if (t - sound.at < LATE_SOUND_MS) playChampion(c.id, sound.name);
        }
        // (His own hits, as on a battle's board, at the middle of the boss.)
        const tip = { x: at.x + (GOD_KING_BOX.x + c.tip.raised[0] * GOD_KING_BOX.size - fx) * s, y: at.foot + (GOD_KING_BOX.y + c.tip.raised[1] * GOD_KING_BOX.size - fy) * s };
        const mid = { x: at.bossX, y: at.foot - body * k * 0.52 };
        // (Nothing of them is drawn under the ground: the player's name is right there.)
        hits.current!.style.clipPath = `inset(-100vh -100vw calc(100% - ${at.foot}px))`;
        render(
          <>
            {plan.hits.map((h, i) => {
              const ft = t - h;
              return ft < -FX_MS.lead || ft > FX_MS.strike ? null : <g key={i}>{fxIn(c, "strike", look, { t: ft, i, from: tip, at: mid, u: (body * k * 0.8) / 100, flight: !still })}</g>;
            })}
          </>,
          hits.current!,
        );
        const puff = (since: number) => {
          const u = (t - since) / DUST_MS;
          if (still || u < 0 || u > 1) return null;
          return [-1, 1].flatMap((d) =>
            [0, 1, 2].map((i) => (
              <rect key={`${d}${i}`} x={at.x + (d * (10 + (26 + i * 13) * u) - 4) * s} y={at.foot - (3 + i * 3 + 9 * u) * s} width={(6 - i) * s * (1 - u * 0.5)} height={(5 - i) * s * (1 - u * 0.5)} opacity={1 - u} />
            )),
          );
        };
        render(<>{[puff(plan.land), puff(plan.leave + FINISHER.offMs * 0.2)]}</>, dust.current!);
        if (t < plan.ms + DUST_MS) raf = requestAnimationFrame(step);
        else end();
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
    <div class="finisher" ref={room} aria-hidden="true" data-testid="finisher">
      <svg class="fin-dust" ref={dust} />
      <canvas class="fin-him" ref={him} width={c.ch.w} height={c.ch.h} />
      <svg ref={hits} />
    </div>
  );
}
