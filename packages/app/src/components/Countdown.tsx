import { useEffect, useLayoutEffect, useRef, useState } from "preact/hooks";
import { play } from "../sound.ts";

export { unlockAudio } from "../sound.ts";

/** Seconds at which every timer starts ticking. */
export const TICK_FROM_SECONDS = 10;
/** The big 3-2-1 on the board. */
export const COUNT_FROM_SECONDS = 3;

/** The time, refreshed every animation frame (for smooth bars). */
export function useFrameNow(active = true) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (!active) return;
    let raf = 0;
    const tick = () => {
      setNow(Date.now());
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [active]);
  return now;
}

/**
 * The time, read again at each of `times` still to come and never in between (Dec 3, perf-battle-2): for a screen whose look changes
 * only at moments it knows (a vote landing, a banner's cue), so it draws those moments as a frame-by-frame render would (the first
 * frame after each) without rendering every frame. Its parent's own renders (a new message) read the time too.
 */
export function useNowAt(times: readonly number[]): number {
  const [tick, setTick] = useState(0);
  const now = Date.now();
  let next = Infinity;
  for (const t of times) if (t > now && t < next) next = t;
  // (Set as it renders, not after the paint: two moments a frame apart are each drawn in their own frame.)
  useLayoutEffect(() => {
    if (next === Infinity) return;
    // A timer to just before the moment, then the frames until it has come: drawn in the first frame after it, as useFrameNow would.
    let raf = 0;
    const frame = () => {
      if (Date.now() >= next) setTick((n) => n + 1);
      else raf = requestAnimationFrame(frame);
    };
    const timer = setTimeout(() => (raf = requestAnimationFrame(frame)), Math.max(0, next - Date.now() - NOW_AT_EARLY_MS));
    return () => {
      clearTimeout(timer);
      cancelAnimationFrame(raf);
    };
  }, [next, tick]);
  return now;
}
/** How long before a moment useNowAt starts watching frames for it (a timer can come a frame late on a busy page). */
const NOW_AT_EARLY_MS = 40;

/** Plays one clock tick per whole second while `secs` is between 1 and `from`. */
export function useTicks(secs: number, from = TICK_FROM_SECONDS, active = true) {
  const last = useRef<number | null>(null);
  useEffect(() => {
    if (!active || secs <= 0 || secs > from || last.current === secs) return;
    last.current = secs;
    play("tick");
  }, [secs, active]);
}

/**
 * The move clock as a bar snug to the top edge of the board (and mirrored along the bottom edge): full when
 * the clock starts, shrinking from both ends toward the middle until it's
 * gone at the deadline, and fading from dark green through yellow to red as time
 * runs out. It ticks every second for the last 10 seconds.
 */
export function TimerBar({
  startsAt,
  deadline,
  total,
  frozen,
  quiet,
}: {
  startsAt: number;
  deadline: number;
  total: number;
  /** No ticks (Squads ticks only in the last seconds of the free time). */
  quiet?: boolean;
  /** The clock stood still from `at` to `until` (the God King's strike); `deadline` already includes it. */
  frozen?: { at: number; until: number };
}) {
  const now = useFrameNow();
  // While frozen, what's left once the clock runs again.
  const left = Math.max(0, deadline - (frozen && now >= frozen.at && now < frozen.until ? frozen.until : Math.max(now, startsAt)));
  const secs = Math.ceil(left / 1000);
  const frac = total > 0 ? Math.min(1, left / total) : 0;
  useTicks(secs, TICK_FROM_SECONDS, !quiet && now >= startsAt);
  // Dark green (hue 135) at full time down to red (hue 0) at none.
  const color = `hsl(${Math.round(135 * frac)} 70% ${Math.round(42 - 6 * frac)}%)`;
  // (A new element for each bar: one element can't be drawn in two places.)
  const fill = () => <div class="timer-fill" style={{ width: `${frac * 100}%`, background: color }} />;
  return (
    <>
      <div class="timer-bar" role="timer" aria-label={`${secs} seconds left`}>
        {fill()}
      </div>
      {/* The same bar mirrored under the board (Eric, Oct 9); its thickness is --timer-bar-h in styles.css. */}
      <div class="timer-bar below" aria-hidden="true">
        {fill()}
      </div>
    </>
  );
}

/**
 * The same overlay for the start and the end of a round: a "Round start" or
 * "Round end" banner in one place, and a big 3, 2, 1 in the middle of the
 * board that grows, shrinks and fades. `n` is null while only the banner shows.
 * (The Hidden Boss's phase 2 counts 5 to 1 on all four boards with it, the banner on yours only: `label` null.)
 */
export function CenterCount({ label, n, note }: { label: string | null; n: number | null; note?: string | null }) {
  return (
    // (Without a banner it's one of several counting at once: only the one with it is read out.)
    <div class="center-count" role={label ? "status" : undefined} aria-live={label ? "polite" : undefined} aria-hidden={label ? undefined : "true"}>
      {label && <div class="cc-banner">{label}</div>}
      {note && <div class="cc-note">{note}</div>}
      {n !== null && n > 0 && (
        <div class="cc-num" key={n}>
          {n}
        </div>
      )}
    </div>
  );
}
