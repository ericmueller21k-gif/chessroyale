/** Focus mode (Settings → 1 V 1; part 3 of scoresheets, Dec 17): a per-device switch that turns the 1 v 1's scoresheet pops off. */

const FOCUS_KEY = "brc.focusMode";
/** Settings → 1 v 1, "Focus mode" (part 3, Dec 17; off unless switched on, per device): the scoresheet pops are off. The tap view stays. */
export function focusMode(): boolean {
  try {
    return localStorage.getItem(FOCUS_KEY) === "1";
  } catch {
    return false;
  }
}

export function setFocusMode(on: boolean) {
  try {
    localStorage.setItem(FOCUS_KEY, on ? "1" : "0");
  } catch {
    // Not important: it lasts until a reload.
  }
}
