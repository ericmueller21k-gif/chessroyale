import { createPortal } from "preact/compat";
import { useState } from "preact/hooks";
import { Sheet } from "./Sheet.tsx";
import "./check-card.css";

/** The extra checks' switch on the 1 v 1's search, with a "?" that says what they are (a drawing so far: nothing reads it). `fixed`: what this game has, greyed. */
export function CheckSwitch({ on: first = true, open = false, fixed }: { on?: boolean; open?: boolean; fixed?: boolean }) {
  const [on, setOn] = useState(first);
  const [about, setAbout] = useState(open);
  return (
    <div class={`dv-focus fd-toggle ck-switch${fixed === undefined ? "" : " disabled"}`}>
      <label class="dv-focus-label">
        Extra checks
        <input type="checkbox" role="switch" checked={fixed ?? on} disabled={fixed !== undefined} onChange={(e) => setOn(e.currentTarget.checked)} />
      </label>
      <button type="button" class="dv-focus-about" aria-label="What are extra checks?" onClick={() => setAbout(true)}>
        ?
      </button>
      <span class="ck-new">Experimental</span>
      {about &&
        createPortal(
          <Sheet id="ck-title" title="Extra checks (experimental)" onClose={() => setAbout(false)} class="ck-about">
            <p>Extra checks help keep 1 v 1 fair. You play with someone who has them on too, when there is one.</p>
            <p>At a random moment, both clocks stop and the board goes back to earlier positions. You each play some moves again, as you played them in the game.</p>
            <p>Then you each make two fast moves, with three seconds for each. If you run out, it costs you a little time on your clock.</p>
            <p>Everyone makes mistakes when they hurry, and that's fine. One check never decides anything.</p>
          </Sheet>,
          document.body,
        )}
    </div>
  );
}
