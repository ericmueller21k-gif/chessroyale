import { captureError } from "../problems.ts";

/**
 * Runs what a part left to stop, once each, and empties the list. One that throws is reported (and is still the page's error, so the tests see it)
 * and the rest run all the same: the end card comes up and the finish is sent whatever a part's own cleanup does.
 */
export function leaveAll(fns: (() => void)[]): void {
  for (const f of fns.splice(0)) {
    try {
      f();
    } catch (error) {
      captureError("tutorial-leave", error);
      queueMicrotask(() => {
        throw error;
      });
    }
  }
}
