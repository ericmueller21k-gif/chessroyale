import { useLayoutEffect, useRef } from "preact/hooks";
import { tt } from "./words.ts";

/** "Skip this tutorial?", the same over every part. Escape, the back gesture and a tap outside keep going. */
export function SkipAsk({ onKeep, onSkip }: { onKeep: () => void; onSkip: () => void }) {
  const keep = useRef<HTMLButtonElement>(null);
  useLayoutEffect(() => keep.current?.focus({ preventScroll: true }), []);
  return (
    <div class="tut-scrim" onClick={(e) => e.target === e.currentTarget && onKeep()}>
      <div class="tut-card" role="alertdialog" aria-modal="true" aria-labelledby="tut-ask" aria-describedby="tut-ask-note" data-testid="tut-skip-ask">
        <h2 id="tut-ask">{tt("tutorial.kit.skipAsk")}</h2>
        <p id="tut-ask-note">{tt("tutorial.kit.skipNote")}</p>
        <div class="tut-buttons">
          <button type="button" class="tut-btn main" ref={keep} onClick={(e) => (e.stopPropagation(), onKeep())}>
            {tt("tutorial.kit.keepGoing")}
          </button>
          <button type="button" class="tut-btn" onClick={(e) => (e.stopPropagation(), onSkip())}>
            {tt("tutorial.kit.skipIt")}
          </button>
        </div>
      </div>
    </div>
  );
}
