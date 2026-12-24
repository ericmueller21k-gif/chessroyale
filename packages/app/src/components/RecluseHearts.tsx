import { t as say } from "../i18n/index.ts";
import { memo } from "preact/compat";
import { RECLUSE_PHASE2 } from "@chessroyale/core";
import { heartDrain, slashLook, type SlashLook } from "../recluse-phase2.ts";
import type { SimulBoardView } from "../game.ts";

/**
 * The Hidden Boss's phase 2 hearts (Eric, Nov 16: each player's own, "you can line up one like the same size"): a column of
 * RECLUSE_PHASE2.hearts classic pixel hearts at the right of each board, each one of that board's squares tall (the big board's at its
 * size, a small board's at its own), cut from the top. A heart cut plays his slash on it (slashLook: a slow wind-up, a fast stroke
 * across, the halves sliding apart and fading; no flash), drawn from the time since the cut, so a board drawn again mid-cut carries
 * on where it was. Its slot then shows the empty heart: the column keeps its size and place.
 * Your heart at stake (the top one left on your board) drains from top to bottom while it's your move (Eric, Dec 13: heartDrain), empty
 * as the rules cut it; its slash then cuts the drained shell. Your move made, it's full again.
 */

/** A classic pixel heart, 9 x 8: its outline (O), red (R), shine (H), shaded edge (D). */
const HEART = [".OO...OO.", "OHRO.ORRO", "OHRRORRRO", "ORRRRRRDO", ".ORRRRDO.", "..ORRDO..", "...ODO...", "....O...."];
const path = (chars: string) => HEART.flatMap((row, y) => [...row].map((c, x) => (chars.includes(c) ? `M${x} ${y}h1v1h-1z` : ""))).join("");
const PATHS = { o: path("O"), r: path("R"), h: path("H"), d: path("D"), fill: path("RHD") };

/** The rows the heart's red fills (its outline above and below): a drained heart's line runs down them. */
const FILL_TOP = 1;
const FILL_END = 7;
/** The steps a draining heart is drawn in, about a screen pixel each: drawn every frame, the browser laid it out 60 times a second. */
const DRAIN_STEPS = 96;

/**
 * One heart: full, the empty slot a cut one leaves, or draining (`drain`, 0 to 1): from the top down to that share of its red's rows it
 * takes the empty slot's look, so at 1 it's the slot itself. Drawn again only as its look changes (memo): a draining one at each of its
 * DRAIN_STEPS, the rest once.
 */
const HeartArt = memo(function HeartArt({ empty, drain = 0 }: { empty?: boolean; drain?: number }) {
  const full = (
    <>
      <path class="rc-h-o" d={PATHS.o} />
      <path class="rc-h-r" d={PATHS.r} />
      <path class="rc-h-d" d={PATHS.d} />
      <path class="rc-h-h" d={PATHS.h} />
    </>
  );
  const hole = (
    <>
      <path class="rc-h-hole" d={PATHS.fill} />
      <path class="rc-h-rim" d={PATHS.o} />
    </>
  );
  if (empty || drain >= 1) return <svg viewBox="0 -0.5 9 9" shape-rendering="crispEdges" aria-hidden="true">{hole}</svg>;
  if (drain <= 0) return <svg viewBox="0 -0.5 9 9" shape-rendering="crispEdges" aria-hidden="true">{full}</svg>;
  // (The full heart below the line, over the empty one: a nested svg's viewport clips it, no ids needed; in the outer one's units.)
  const line = FILL_TOP + (FILL_END - FILL_TOP) * drain;
  const below = 8.5 - line;
  return (
    <svg viewBox="0 -0.5 9 9" shape-rendering="crispEdges" aria-hidden="true">
      {hole}
      <svg x={0} y={line} width={9} height={below} viewBox={`0 ${line} 9 ${below}`}>
        {full}
      </svg>
    </svg>
  );
});

/**
 * The cut over a heart's slot: the two halves of the heart (along the line from its top-right corner), his blade's glint and stroke.
 * `drained`: your own heart's, drained to empty as it was cut (its shell cut, so it never fills again to be cut); a bot's is full.
 */
function Cut({ look, drained }: { look: SlashLook; drained: boolean }) {
  const half = (h: SlashLook["a"], cls: "a" | "b") => (
    <span class={`rc-hhalf ${cls}`} style={{ translate: `${h.x * 100}% ${h.y * 100}%`, rotate: `${h.r}deg`, opacity: h.o }}>
      <HeartArt empty={drained} />
    </span>
  );
  return (
    <span class="rc-hcut" aria-hidden="true">
      {half(look.a, "a")}
      {half(look.b, "b")}
      {look.glint && <span class="rc-hglint" style={{ left: `${look.glint.x * 100}%`, top: `${look.glint.y * 100}%`, opacity: look.glint.o, scale: `${look.glint.s}` }} />}
      {look.blade && (
        <span class="rc-hblade" style={{ opacity: look.blade.o }}>
          <i style={{ scale: `${look.blade.len} 1` }} />
        </span>
      )}
    </span>
  );
}

/**
 * A board's column of hearts (`now`: the screen's frame time, the cut in progress drawn from it; `clock`: where the board's clock stands,
 * `now` but for an online pause, when every clock stands at its start: the drain stops there too).
 */
export function Hearts({ b, now, clock = now }: { b: Pick<SimulBoardView, "hearts" | "slashAt" | "you" | "result" | "toMove" | "turnAt">; now: number; clock?: number }) {
  const n = RECLUSE_PHASE2.hearts;
  const lost = Math.max(0, n - b.hearts);
  const t = b.slashAt === null ? Infinity : now - b.slashAt;
  // (The heart being cut: the last one lost, while its cut plays.)
  const look = t >= 0 && t < RECLUSE_PHASE2.slash.ms && lost > 0 ? slashLook(t) : null;
  // (Your heart at stake, the top one left: draining while it's your move, empty as it's cut.)
  const drain = heartDrain(b, clock);
  return (
    <span class="rc-hearts" role="img" aria-label={say("boss.hearts", { n: b.hearts, max: n })} data-hearts={b.hearts} style={{ "--rc-hearts": n }}>
      {Array.from({ length: n }, (_, i) => {
        const draining = drain !== null && i === lost;
        return (
          <span key={i} class={`rc-heart${i >= lost ? " full" : ""}${draining ? " draining" : ""}`} data-drain={draining ? drain.toFixed(2) : undefined}>
            <HeartArt empty={i < lost} drain={draining ? Math.floor(drain * DRAIN_STEPS) / DRAIN_STEPS : 0} />
            {look && i === lost - 1 && <Cut look={look} drained={b.you} />}
          </span>
        );
      })}
    </span>
  );
}

/** A board lost to its last heart (it greys out, "TOO SLOW" over it: Recluse2.tsx's Cell, styles.css .rc-wasted). */
export const lostToHearts = (b: Pick<SimulBoardView, "result" | "slashAt">): boolean => b.result?.how === "slow" && b.slashAt !== null;

/** The word over a board lost to its last heart (Eric, Nov 16: a "wasted" style fade to grey, a clean word over it). */
export const tooSlowWord = (): string => say("boss.tooSlow");
