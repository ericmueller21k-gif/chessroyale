import { useEffect } from "preact/hooks";

/**
 * Keeps the screen awake while a queue or a match is on screen (Eric, Dec 4: his iPhone dimmed during a 60 s Squads queue), and
 * lets it sleep normally everywhere else. App.tsx decides when (`useWakeLock`); docs/decisions/2026-12-11-screen-wake-lock.md.
 * No Wake Lock API (older iOS, some browsers): nothing happens. A refused request (low battery, a policy) is ignored quietly.
 * The browser drops the lock when the page is hidden, so it's asked for again when the page shows.
 */

interface Sentinel {
  readonly released: boolean;
  release(): Promise<void>;
}
interface WakeNavigator {
  wakeLock?: { request(type: "screen"): Promise<Sentinel> };
}
interface WakeDocument {
  readonly visibilityState: string;
  addEventListener(type: "visibilitychange", fn: () => void): void;
}

export interface WakeLock {
  /** Wanted (a queue or a match is on screen) or not. */
  set(on: boolean): void;
}

/** A wake lock that follows `set`, using `nav`'s Wake Lock API (none: does nothing). */
export function wakeLock(nav: WakeNavigator, doc: WakeDocument): WakeLock {
  const api = nav.wakeLock;
  if (!api || typeof api.request !== "function") return { set() {} };
  let want = false;
  let held: Sentinel | null = null;
  let asking = false;
  const drop = (s: Sentinel) => void s.release().catch(() => {});
  const take = () => {
    if (!want || asking || (held && !held.released) || doc.visibilityState !== "visible") return;
    asking = true;
    let ask: Promise<Sentinel>;
    try {
      ask = api.request("screen");
    } catch {
      asking = false;
      return;
    }
    ask.then(
      (s) => {
        asking = false;
        if (want) held = s;
        else drop(s);
      },
      () => {
        asking = false;
      },
    );
  };
  doc.addEventListener("visibilitychange", take);
  return {
    set(on) {
      want = on;
      if (on) return take();
      if (held) drop(held);
      held = null;
    },
  };
}

let one: WakeLock | null = null;

/** Holds the screen awake while `on` (App.tsx: a queue or a match on screen). */
export function useWakeLock(on: boolean): void {
  useEffect(() => {
    if (typeof navigator === "undefined" || typeof document === "undefined") return;
    (one ??= wakeLock(navigator as WakeNavigator, document)).set(on);
  }, [on]);
}
