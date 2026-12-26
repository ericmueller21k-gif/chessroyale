/**
 * The on-screen arrow keys (Eric, Nov 4): hold one to walk that way (arrows.ts; the keyboard's arrows and WASD do the same). A press is
 * the walk; a key lights while it's held. Chess Town shows them, and so does the Holiday Dungeon (Dec 26).
 */
import { useLayoutEffect, useRef } from "preact/hooks";
import { hold, isHeld, onHeld, type Dir } from "./arrows.ts";
import "./walk-pad.css";

/** Their directions, and their chevrons (12 × 12, the stroke in the key's color). */
const ARROW_KEYS: readonly Dir[] = ["up", "left", "down", "right"];
const ARROW_CHEVRON: Readonly<Record<Dir, string>> = { up: "M2.8 7.6 6 4.4l3.2 3.2", down: "M2.8 4.4 6 7.6l3.2-3.2", left: "M7.6 2.8 4.4 6l3.2 3.2", right: "M4.4 2.8 7.6 6 4.4 9.2" };
/** A press on an on-screen arrow holds its direction until it's let go (the pointer is captured, so a slide off it still ends it). */
function padPress(e: PointerEvent, d: Dir, down: boolean): void {
  if (down) {
    (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
    e.preventDefault();
  }
  hold(d, down);
}

export function WalkPad() {
  const box = useRef<HTMLDivElement>(null);
  // (Lit from the held directions, not by a render: the keyboard's light them too.)
  useLayoutEffect(() => {
    const keys = [...box.current!.querySelectorAll<HTMLElement>(".town-key")];
    return onHeld(() => {
      for (const el of keys) el.classList.toggle("on", isHeld(el.dataset.dir as Dir));
    });
  }, []);
  return (
    <div ref={box} class="town-keys" aria-hidden="true">
      {ARROW_KEYS.map((d) => (
        <div key={d} class={`town-key town-key-${d}`} data-dir={d} onPointerDown={(e) => padPress(e, d, true)} onPointerUp={(e) => padPress(e, d, false)} onPointerCancel={(e) => padPress(e, d, false)} onLostPointerCapture={(e) => padPress(e, d, false)}>
          <svg viewBox="0 0 12 12" aria-hidden="true">
            <path d={ARROW_CHEVRON[d]} fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" />
          </svg>
        </div>
      ))}
    </div>
  );
}
