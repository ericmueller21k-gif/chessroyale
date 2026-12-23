import { divisionShown } from "../rank-words.ts";
import { t } from "../i18n/index.ts";
import { createPortal } from "preact/compat";
import { useEffect, useRef, useState } from "preact/hooks";
import type { RankView } from "@chessroyale/core";
import { holdOpening } from "../crate-open/cover.ts";
import { maskVars } from "../crate-open/masks.ts";
import { EMBLEMS, EMBLEM_SHEET, EMBLEM_SIZE } from "../emblems/rank-emblems.ts";
import sheetUrl from "../emblems/rank-emblems.png?url";
import { play } from "../sound.ts";
import { RankEmblem } from "./RankEmblem.tsx";
import { rankColor } from "./RankBar.tsx";

/**
 * A new tier reached (Eric, Dec 16: "the screen loads a new container that takes most of the space ... your emblem is shot with light from
 * all directions (same light style we use for crates) ... it slowly lights up the emblem until it's a gradient of light, then it explodes
 * the light off in all directions and the new emblem appears with the new rank name"; docs/decisions/2026-12-16-rank-up-moment.md).
 *
 * A layer over the end page (on the body, as the crate opening's is), the page under it untouched: the game's blue window, its light in
 * the NEW tier's color, the crate light's masks (crate-open/masks.ts) and its plus-lighter blend. Everything moves by CSS animations on
 * transform and opacity (end-screen.css, "The rank-up"), from one start: no script runs per frame. The new name's arrival
 * (`ru-name-in`'s end) makes Done work; a tap before it jumps to the end, a tap after it (or Done) closes. Reduced motion never opens it
 * (the end screen shows the new rank at once).
 */

/** The rays the light bursts out with, and the streaks it comes in on. */
const RAYS = 16;
const STREAKS = 14;
/** The emblem's whole-step scale in the window (48 × 3 = 144 px). */
const SCALE = 3;

/** The emblem's own picture as a mask (its cut of the sheet, first frame), so the light lies on its shape alone. */
function litMask(id: string | null) {
  const cell = id ? EMBLEMS[id] : undefined;
  if (!cell) return undefined;
  const m = `url(${sheetUrl})`;
  const size = `${EMBLEM_SHEET.w * SCALE}px ${EMBLEM_SHEET.h * SCALE}px`;
  const pos = `${-cell.x * SCALE}px ${-cell.y * SCALE}px`;
  return { maskImage: m, WebkitMaskImage: m, maskSize: size, WebkitMaskSize: size, maskPosition: pos, WebkitMaskPosition: pos };
}

function Emblem({ rank, cls }: { rank: RankView; cls: string }) {
  const size = EMBLEM_SIZE * SCALE;
  return (
    <span class={`ru-emblem ${cls}`} style={{ width: `${size}px`, height: `${size}px` }} data-emblem={rank.emblem ?? undefined}>
      <RankEmblem id={rank.emblem} scale={SCALE} />
      <span class="ru-lit" style={litMask(rank.emblem)} />
    </span>
  );
}

export function RankUp({ from, to, onClose }: { from: RankView; to: RankView; onClose: () => void }) {
  const root = useRef<HTMLDivElement>(null);
  const done = useRef<HTMLButtonElement>(null);
  const [shown, setShown] = useState(false);
  // (The page under it draws no frames while it's up, as under a crate opening: cover.ts.)
  useEffect(() => holdOpening(), []);
  useEffect(() => {
    root.current?.focus({ preventScroll: true });
    // (A wheel or a drag on it moves nothing, under it or in it.)
    const el = root.current!;
    const still = (e: Event) => e.preventDefault();
    el.addEventListener("wheel", still, { passive: false });
    el.addEventListener("touchmove", still, { passive: false });
    return () => {
      el.removeEventListener("wheel", still);
      el.removeEventListener("touchmove", still);
    };
  }, []);
  useEffect(() => {
    if (shown) done.current?.focus({ preventScroll: true });
  }, [shown]);
  // (To the end: every animation but the emblems' own loops finished, which fires the name's end, and with it `shown`.)
  const end = () =>
    root.current
      ?.getAnimations({ subtree: true })
      .filter((a) => a.effect?.getTiming().iterations !== Infinity)
      .forEach((a) => a.finish());
  const tap = () => (shown ? onClose() : end());
  const c = rankColor(to.emblem);
  return createPortal(
    <div
      ref={root}
      class="ru-layer"
      role="dialog"
      aria-modal="true"
      aria-label={t("common.newRank", { rank: divisionShown(to) })}
      tabIndex={-1}
      data-testid="rank-up"
      data-shown={shown ? "" : undefined}
      style={{ ...maskVars(), "--ru-c": c }}
      onClick={tap}
      onKeyDown={(e) => {
        if (e.key === "Escape") tap();
      }}
      onAnimationStart={(e) => {
        if (e.animationName === "ru-flash") play("acLevel");
      }}
      onAnimationEnd={(e) => {
        if (e.animationName === "ru-name-in") setShown(true);
      }}
    >
      <div class="ff-window ru-window">
        <h2 class="ff-title ru-title">{t("results.rankUp")}</h2>
        <div class="ru-stage" aria-hidden="true">
          <div class="ru-light ru-rays">
            {Array.from({ length: RAYS }, (_, i) => (
              <i key={i} style={{ "--a": `${(i / RAYS) * 360 + ((i * 37) % 11) - 5}deg`, "--len": String(0.55 + 0.45 * (((i * 53) % 10) / 10)) }} />
            ))}
          </div>
          <div class="ru-light ru-glow" />
          <div class="ru-light ru-in">
            {Array.from({ length: STREAKS }, (_, i) => (
              <i key={i} style={{ "--a": `${(i / STREAKS) * 360 + ((i * 29) % 13)}deg`, animationDelay: `${400 + ((i * 233) % 700)}ms` }} />
            ))}
          </div>
          <div class="ru-emblems">
            <Emblem rank={from} cls="ru-old" />
            <Emblem rank={to} cls="ru-new" />
          </div>
          <div class="ru-light ru-flash" />
        </div>
        <p class="ru-names">
          <span class="ru-name ru-name-old" aria-hidden="true">
            {divisionShown(from)}
          </span>
          <span class="ru-name ru-name-new" data-testid="rank-up-name">
            {divisionShown(to)}
          </span>
        </p>
        {/* (Greyed until the new rank is out; a tap on it before then jumps there, as a tap anywhere does.) */}
        <button type="button" ref={done} class="ff-button small ru-done" aria-disabled={shown ? undefined : "true"} data-testid="rank-up-done">
          ▶ {t("results.done")}
        </button>
      </div>
    </div>,
    document.body,
  );
}
