/** The champion's wordless reaction (champion-reacts.ts decides when): the one playing, drawn by his unit in the dock (BossDock.tsx). */
import { useEffect, useLayoutEffect, useState } from "preact/hooks";

export type Gesture = "fist" | "point" | "wince";
type Playing = { kind: Gesture; at: number };
/** Longer than any of them takes: his unit lets it go after this. */
const OVER_MS = 1500;

const listeners = new Set<(g: Playing) => void>();
export function gestureNow(kind: Gesture, at = Date.now()) {
  for (const f of listeners) f({ kind, at });
}
export function useKingGesture(): Playing | null {
  const [g, set] = useState<Playing | null>(null);
  useLayoutEffect(() => {
    listeners.add(set);
    return () => void listeners.delete(set);
  }, []);
  useEffect(() => {
    if (!g) return;
    const t = setTimeout(() => set(null), OVER_MS);
    return () => clearTimeout(t);
  }, [g]);
  return g;
}
