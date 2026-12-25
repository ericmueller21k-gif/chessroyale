import { useEffect, useRef } from "preact/hooks";
import { FRONT_DOOR } from "@chessroyale/core";

/**
 * What didn't load comes right by itself once the server is back (Dec 24): `ask` again after a wait, longer each time (FRONT_DOOR.askAgain),
 * until the returned function is called. Never while the tab is hidden, and never two at once.
 */
export function askAgain(ask: () => unknown): () => void {
  let timer: ReturnType<typeof setTimeout>;
  let done = false;
  const { firstMs, maxMs } = FRONT_DOOR.askAgain;
  const wait = (n: number) => {
    timer = setTimeout(
      async () => {
        if (typeof document !== "undefined" && document.hidden) return wait(n);
        await Promise.resolve(ask()).catch(() => undefined);
        if (!done) wait(n + 1);
      },
      Math.min(maxMs, firstMs * 2 ** n) * (0.75 + Math.random() / 2),
    );
  };
  wait(0);
  return () => {
    done = true;
    clearTimeout(timer);
  };
}

/** For a screen: while `failed`, `load` is asked again by itself (`askAgain`), and at once when the device is back online. */
export function useAskAgain(failed: boolean, load: () => unknown): void {
  const latest = useRef(load);
  latest.current = load;
  useEffect(() => {
    if (!failed) return;
    const ask = () => latest.current();
    const stop = askAgain(ask);
    addEventListener("online", ask);
    return () => {
      stop();
      removeEventListener("online", ask);
    };
  }, [failed]);
}
