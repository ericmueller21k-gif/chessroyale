import { useEffect, useMemo, useState } from "preact/hooks";
import { GUEST, trialLeft } from "@chessroyale/core";
import { testSwitchesAllowed } from "./test-switches.ts";

/**
 * A guest's trial (Eric, Dec 14: "After 15 minutes, it kicks them out, and then they can obviously like reset their cookies to reset
 * that. That's fine"; core's GUEST.trialMinutes). Counted on this device from the first time it plays as a guest (`brc.guestTrial`, when
 * it began); clearing the browser's data starts it again. At the end, mid-battle too, the trial-ended screen takes over (App.tsx,
 * components/TrialEnded.tsx). Nothing about it is sent to our server.
 */
const TRIAL_KEY = "brc.guestTrial";

/** `?trial=SECONDS` as the page opened (a test switch: the e2e's short trial), read once as `pool` is (test-switches.ts). */
const TRIAL_ASKED = (() => {
  try {
    return new URLSearchParams(globalThis.location?.search ?? "").get("trial");
  } catch {
    return null;
  }
})();

/** The trial's length in minutes: GUEST.trialMinutes, or `?trial=SECONDS` where the test switches count. */
export function trialMinutes(): number {
  const s = testSwitchesAllowed() ? Number(TRIAL_ASKED) : NaN;
  return Number.isFinite(s) && s > 0 ? s / 60 : GUEST.trialMinutes;
}

/** When this device's trial began (no storage: when this page first asked). */
let startedHere: number | null = null;
export function trialStart(now: number): number {
  try {
    const kept = Number(localStorage.getItem(TRIAL_KEY));
    if (kept > 0 && kept <= now) return kept;
    localStorage.setItem(TRIAL_KEY, String(now));
    return now;
  } catch {
    return (startedHere ??= now);
  }
}

/**
 * Whether the trial is over, for a guest playing (`on`: a guest where sign-in is set up, past the landing page). The clock starts the
 * first time `on` holds, and the answer turns true at the trial's end, as a timer fires; off, it's false and nothing runs.
 */
export function useTrialOver(on: boolean): boolean {
  const [over, setOver] = useState(false);
  // (Already over when `on` turns true (a reload, once the profile is in): the trial's screen in that same render, never a frame of home.
  // The review of #1415, N2, and its delta review. `on` false: no clock started.)
  const overAtOn = useMemo(() => on && trialLeft(trialStart(Date.now()), Date.now(), trialMinutes()) === 0, [on]);
  useEffect(() => {
    if (!on) return void setOver(false);
    const left = () => trialLeft(trialStart(Date.now()), Date.now(), trialMinutes());
    let timer: ReturnType<typeof setTimeout> | undefined;
    const check = () => {
      const ms = left();
      setOver(ms === 0);
      // (A timer late in a hidden tab only shows the screen later; coming back checks at once.)
      if (ms > 0) timer = setTimeout(check, Math.min(ms + 50, 60_000));
    };
    check();
    const seen = () => document.visibilityState === "visible" && (clearTimeout(timer), check());
    document.addEventListener("visibilitychange", seen);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", seen);
    };
  }, [on]);
  return on && (over || overAtOn);
}
