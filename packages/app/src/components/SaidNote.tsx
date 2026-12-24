import { useEffect, useState } from "preact/hooks";
import { FRONT_DOOR } from "@chessroyale/core";
import { clearSaid, onSaid, saidNow } from "../said.ts";

/** Why your last tap changed nothing (said.ts), over the foot of any screen for a few seconds. It moves nothing and takes no taps. */
export function SaidNote() {
  const [now, setNow] = useState(saidNow);
  useEffect(() => onSaid(setNow), []);
  useEffect(() => {
    if (!now) return;
    const timer = setTimeout(clearSaid, FRONT_DOOR.saidNoteMs);
    return () => clearTimeout(timer);
  }, [now]);
  // (Its place is always in the page, empty: a screen reader says a line put in it.)
  return (
    <div class="said-note" role="status">
      {now && <p key={now.n}>{now.line}</p>}
    </div>
  );
}
