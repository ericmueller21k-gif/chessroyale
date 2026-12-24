import { useEffect, useLayoutEffect, useRef, useState } from "preact/hooks";
import { play } from "../sound.ts";
import { t } from "../i18n/index.ts";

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

/** A move clock's times (TimerBar's props). */
export type TimerTimes = {
  startsAt: number;
  deadline: number;
  total: number;
  /** The clock stood still from `at` to `until` (the God King's strike); `deadline` already includes it. */
  frozen?: { at: number; until: number };
};

/** What's left on the clock at `t` (ms): full until it starts; while frozen, what's left once it runs again. */
export function timerLeft(t: number, { startsAt, deadline, frozen }: TimerTimes): number {
  return Math.max(0, deadline - (frozen && t >= frozen.at && t < frozen.until ? frozen.until : Math.max(t, startsAt)));
}

/** The bar's length at `t`, 0 to 1. */
export function timerFrac(t: number, c: TimerTimes): number {
  return c.total > 0 ? Math.min(1, timerLeft(t, c) / c.total) : 0;
}

/** The bar's color for a length: dark green (hue 135) at full time down to red (hue 0) at none. */
export const timerColor = (frac: number) => `hsl(${Math.round(135 * frac)} 70% ${Math.round(42 - 6 * frac)}%)`;

/** What the bar shows in words, color and sound at `t`: it changes only on a whole second, a step of color, or the clock starting. */
const timerKey = (t: number, c: TimerTimes) => `${Math.ceil(timerLeft(t, c) / 1000)}|${timerColor(timerFrac(t, c))}|${t >= c.startsAt}`;

/**
 * When the bar next changes what it shows in words, color or sound (timerKey), after `now`; Infinity once nothing will. What's left only
 * ever falls (or holds) as time goes on, so each part of the key only ever moves one way: the first change is found by halving.
 */
export function timerNextChange(now: number, c: TimerTimes): number {
  const end = Math.max(c.deadline, c.startsAt, c.frozen?.until ?? 0) + 1;
  const key = timerKey(now, c);
  if (now >= end || timerKey(end, c) === key) return Infinity;
  let [lo, hi] = [now, end];
  while (hi - lo > 1) {
    const mid = Math.floor((lo + hi) / 2);
    if (timerKey(mid, c) === key) lo = mid;
    else hi = mid;
  }
  return hi;
}

/**
 * The bar's shrink from `now` to the deadline as keyframes (`scaleX` of its length, `offset` along the way): what's left is a line in
 * time between its corners (the start, the freeze's ends, the full bar's cap, the deadline), so a keyframe at each corner draws it
 * exactly. Null when it no longer moves.
 */
export function timerKeyframes(now: number, c: TimerTimes): { duration: number; frames: { transform: string; offset: number }[] } | null {
  const duration = c.deadline - now;
  if (duration <= 0) return null;
  const corners = [now, c.startsAt, c.frozen?.at, c.frozen?.until, c.deadline - c.total, c.deadline].filter((t): t is number => t !== undefined && t >= now && t <= c.deadline);
  const times = [...new Set(corners)].sort((a, b) => a - b);
  const frames = times.map((t) => ({ transform: `scaleX(${timerFrac(t, c)})`, offset: (t - now) / duration }));
  // (A point just before a corner where the length jumps: the freeze starting holds the bar at what it will be after the freeze.)
  if (c.frozen && c.frozen.at > now && c.frozen.at <= c.deadline) {
    const i = times.indexOf(c.frozen.at);
    frames.splice(i, 0, { transform: `scaleX(${timerFrac(c.frozen.at - 1e-3, c)})`, offset: (c.frozen.at - 1e-3 - now) / duration });
  }
  return { duration, frames };
}

/**
 * The move clock as a bar snug to the top edge of the board (and mirrored along the bottom edge): full when
 * the clock starts, shrinking from both ends toward the middle until it's
 * gone at the deadline, and fading from dark green through yellow to red as time
 * runs out. It ticks every second for the last 10 seconds.
 * (Dec 3, perf-battle-1: the shrink is one animation the compositor runs (`scaleX` from the middle, the same line in time), and the bar
 * renders only when its seconds, its color or its ticking change: it used to render and lay the page out every frame, on every
 * match screen.)
 */
export function TimerBar({
  startsAt,
  deadline,
  total,
  frozen,
  quiet,
}: TimerTimes & {
  /** No ticks (Squads ticks only in the last seconds of the free time). */
  quiet?: boolean;
}) {
  const c: TimerTimes = { startsAt, deadline, total, frozen };
  const [now, setNow] = useState(Date.now);
  // Again when what it shows in words, color or sound next changes.
  useEffect(() => {
    const at = timerNextChange(Date.now(), c);
    if (at === Infinity) return;
    const timer = setTimeout(() => setNow(Date.now()), Math.max(0, at - Date.now()));
    return () => clearTimeout(timer);
  }, [now, startsAt, deadline, total, frozen?.at, frozen?.until]);
  const left = timerLeft(now, c);
  const secs = Math.ceil(left / 1000);
  const frac = timerFrac(now, c);
  useTicks(secs, TICK_FROM_SECONDS, !quiet && now >= startsAt);
  const color = timerColor(frac);
  // The shrink: one animation per bar from this moment to the deadline, again whenever the times change (before the first paint).
  const above = useRef<HTMLDivElement>(null);
  const below = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const t = Date.now();
    const k = timerKeyframes(t, c);
    const runs = [above.current, below.current].map((el) => {
      if (!el) return null;
      if (!k) {
        el.style.transform = `scaleX(${timerFrac(t, c)})`;
        return null;
      }
      el.style.transform = "";
      // (`both`: a frame begun just before this moment draws the first length, not a full bar for one frame: Dec 22.)
      const a = el.animate(k.frames, { duration: k.duration, fill: "both", easing: "linear" });
      // (Its start at this moment, not at the next frame's: the same line in time as the clock's.)
      a.startTime = performance.now();
      return a;
    });
    return () => runs.forEach((a) => a?.cancel());
  }, [startsAt, deadline, total, frozen?.at, frozen?.until]);
  // (A new element for each bar: one element can't be drawn in two places.)
  const fill = (ref: typeof above) => <div ref={ref} class="timer-fill" style={{ background: color }} />;
  return (
    <>
      <div class="timer-bar" role="timer" aria-label={t("match.secondsLeft", { n: secs })}>
        {fill(above)}
      </div>
      {/* The same bar mirrored under the board (Eric, Oct 9); its thickness is --timer-bar-h in styles.css. */}
      <div class="timer-bar below" aria-hidden="true">
        {fill(below)}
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
