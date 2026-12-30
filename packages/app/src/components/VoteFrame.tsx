import type { ComponentChildren, Ref } from "preact";
import { useLayoutEffect, useRef } from "preact/hooks";
import { DUEL_ZONES, RANKED_1V1, isDuelZone, voteZoneBox, voteZoneFor, zoneControl, type BoardSpot, type DuelControl, type DuelZone } from "@chessroyale/core";
import type { Color } from "@chessroyale/chess/duel";
import { TimerBar } from "./Countdown.tsx";
import { VoteZoneHits } from "./VoteZoneHits.tsx";
import { useBoardAnimations } from "../hooks.ts";
import { play } from "../sound.ts";
import { controlShown } from "../duel.ts";
import { useStartDelay } from "./Timed.tsx";
import { asEnglish, t } from "../i18n/index.ts";
import { FitWords } from "./Fit.tsx";

/**
 * The 1 v 1 vote's zones, clock, result and countdown, over the game's own board (what they are: DuelVote.tsx). The dressed pawns and their
 * lines go in it there; Focus mode (screens/DuelFocus.tsx) puts each pick's name in its zone.
 */

export type Orientation = "white" | "black";

/** A point on the board (squares from White's side) on screen, in percent, from this side. */
export function onScreen(p: BoardSpot, orientation: Orientation) {
  return orientation === "white" ? { left: p.x * 12.5, top: (8 - p.y) * 12.5 } : { left: (8 - p.x) * 12.5, top: p.y * 12.5 };
}

/** A zone's box on screen (percent), from this side. */
export function zoneOnScreen(zone: number, orientation: Orientation) {
  const z = voteZoneBox(zone);
  const a = onScreen({ x: z.x0, y: z.y1 }, orientation);
  const b = onScreen({ x: z.x1, y: z.y0 }, orientation);
  return { left: Math.min(a.left, b.left), top: Math.min(a.top, b.top), width: 25, height: 25 };
}

/** The zone a control belongs to: its name's speed (Blitz 3+2 is Blitz's, Rapid 7+2 is Rapid's). */
export const duelResultZone = (c: DuelControl): DuelZone | null => {
  const z = c.name.toLowerCase();
  return isDuelZone(z) ? z : null;
};

/** Where the start is at `now`: the vote still open, its result, or the countdown (and its second, 5 to 1). */
export function duelStartStep(now: number, voteEndsAt: number, startsAt: number | null): { closed: boolean; counting: boolean; secs: number | null } {
  const closed = now >= voteEndsAt;
  const counting = closed && startsAt !== null && now >= startsAt - RANKED_1V1.countdownMs;
  const secs = counting ? Math.ceil((startsAt! - now) / 1000) : null;
  return { closed, counting, secs: secs !== null && secs > 0 ? secs : null };
}

/** Zone k on this screen holds option k's zone from White's side: the options keep their order left to right. */
export const zoneOf = (i: number, you: Color) => voteZoneFor(i, you, DUEL_ZONES.length);

export interface VoteFrameProps {
  you: Color;
  picks: Record<Color, DuelZone | null>;
  voteAt: number;
  voteEndsAt: number;
  /** When play starts (the result and the countdown come first; null: not known yet). */
  startsAt: number | null;
  /** The control the vote gave, once it has closed. */
  control: DuelControl | null;
  /** No vote (the Weekly Cup's fixed control): no zones, no flash. */
  fixed?: boolean;
  now: number;
}

export function VoteFrame({ you, picks, voteAt, voteEndsAt, startsAt, control, fixed = false, now, over = null, onTap, layer, class: cls = "", onClick, under, children }: VoteFrameProps & { /** The zone a dragged pawn is over. */ over?: number | null; /** A tap on a zone (its place in DUEL_ZONES). */ onTap: (i: number) => void; layer?: Ref<HTMLDivElement>; class?: string; onClick?: () => void; /** Drawn under the zones' tap areas; `children` over them. */ under?: ComponentChildren; children?: ComponentChildren }) {
  const animate = useBoardAnimations();
  const orientation: Orientation = you === "w" ? "white" : "black";
  const open = now >= voteAt && now < voteEndsAt;
  const { closed, counting, secs } = duelStartStep(now, voteEndsAt, startsAt);
  // (The zone the control belongs to: it flashes green as the 50 v 50 vote's pick does, with its sound, once, as the vote closes.)
  const won = closed && !fixed && control ? duelResultZone(control) : null;
  const chimed = useRef(false);
  useLayoutEffect(() => {
    if (!won || chimed.current) return;
    chimed.current = true;
    // (Not for a page opened in the middle of the start: a reload.)
    if (Date.now() - voteEndsAt < RANKED_1V1.overlayMs) play("select");
  }, [won]);
  const mine = picks[you];
  // (The flash's three blinks from the vote's close, so a layer drawn again in the middle of it carries on, never starts again.)
  // (Its start holds once the vote has closed: the times on screen can still be put right by a moment, and a new delay would retime it.)
  const closedAt = useRef(voteEndsAt);
  if (!closed) closedAt.current = voteEndsAt;
  const winDelay = `${Math.min(0, useStartDelay(closedAt.current))}ms`;
  const state = !closed ? (open ? "" : " leaving") : counting ? " dv-sx dv-sx-count" : " dv-sx dv-sx-result";

  return (
    <>
      {open && <TimerBar startsAt={voteAt} deadline={voteEndsAt} total={Math.max(1, voteEndsAt - voteAt)} quiet />}
      <div ref={layer} class={`vote-layer dv-vote${animate ? " animate" : ""}${cls}${state}${fixed ? " dv-sx-fixed" : ""}`} onClick={onClick}>
        <div class="vote-zones" aria-hidden="true">
          {DUEL_ZONES.map((z, i) => {
            const box = zoneOnScreen(zoneOf(i, you), orientation);
            const flash = won === null ? "" : won === z ? " win" : " lose";
            return (
              <div
                key={z}
                data-tut={`vote-zone-${z}`}
                class={`vote-zone${flash}${mine === z && !won ? " mine" : ""}${over === zoneOf(i, you) ? " over" : ""}`}
                style={{ left: `${box.left}%`, top: `${box.top}%`, width: `${box.width}%`, height: `${box.height}%`, ...(won === z ? { animationDelay: winDelay } : {}) }}
              />
            );
          })}
        </div>
        <div class="vote-labels dv-labels" aria-hidden="true">
          {DUEL_ZONES.map((z, i) => {
            const box = zoneOnScreen(zoneOf(i, you), orientation);
            // (The zone that won says the control the vote gave: Blitz's says "Blitz 3+2" when Bullet and Blitz met.)
            const label = () => controlShown(won === z && control ? control : zoneControl(z));
            return (
              <div key={z} data-tut={`vote-zone-${z}`} class={`dv-label${won === z ? " win" : won ? " lose" : mine === z ? " mine" : ""}`} style={{ left: `${box.left + box.width / 2}%`, top: `${box.top}%` }}>
                <FitWords words={label()} en={asEnglish(label)} />
              </div>
            );
          })}
        </div>
        {under}
        {/* A tap on a zone puts your pawn there, picked up first or not (Eric's rule, every pawn vote: VoteZoneHits). */}
        {open && (
          <VoteZoneHits
            zones={DUEL_ZONES.map((z, i) => ({ key: z, label: t("duel.pick", { speed: controlShown(zoneControl(z)) }), box: zoneOnScreen(zoneOf(i, you), orientation) }))}
            onTap={onTap}
          />
        )}
        {children}
      </div>
      {/* (Dash's count, the app's big 3-2-1 (.cc-num), smaller and in the theme's ink: one number a second, each popping in big and
          shrinking away. Over the board's middle, clear of the pawns and the lines; it takes no taps.) */}
      {secs !== null && (
        <div class="center-count dv-sx-timer" role="timer" aria-label={t("duel.startsInLabel", { n: secs })} data-secs={secs}>
          <div key={secs} class="cc-num dv-sx-num" aria-hidden="true">
            {secs}
          </div>
        </div>
      )}
    </>
  );
}
