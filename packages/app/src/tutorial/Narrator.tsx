import { TUTORIAL } from "@chessroyale/core";
import { useEffect, useLayoutEffect, useRef, useState } from "preact/hooks";
import { deviceNow } from "../device-time.ts";
import { mumble } from "./mumble-sound.ts";
import type { Line } from "./types.ts";
import { lineText } from "./words.ts";

/**
 * The narrator's box: one box, one type speed. Its size is the same for every line (a long translation's letters get smaller, never the
 * box bigger). The words not typed yet hold their place unseen, so nothing moves as he talks.
 */
export function Narrator({ text, at, whole, hint, hidden, quiet }: { text: string; at: number; whole: boolean; hint: string; hidden: boolean; /** His voice is off. */ quiet: boolean }) {
  const words = useRef<HTMLParagraphElement>(null);
  const letters = text.length;
  const count = () => (whole ? letters : Math.min(letters, Math.floor((deviceNow() - at) / TUTORIAL.typeMs) + 1));
  const [typed, setTyped] = useState(0);
  const shown = whole ? letters : Math.min(typed, letters);

  // The letters come in on drawn frames, for as long as there are any left.
  useEffect(() => {
    let raf = 0;
    const tick = () => {
      const n = count();
      setTyped(n);
      if (n < letters) raf = requestAnimationFrame(tick);
    };
    tick();
    return () => cancelAnimationFrame(raf);
  }, [text, at, whole]);

  // His mumble goes with the typing, and stops when the line is shown whole or goes.
  useEffect(() => {
    if (whole || hidden || quiet || !text) return;
    return mumble(text, Math.max(0, deviceNow() - at));
  }, [text, at, whole, hidden, quiet]);

  // A line too long for the box gets smaller letters, before its first paint.
  useLayoutEffect(() => {
    const el = words.current;
    if (!el) return;
    const fit = () => {
      el.style.fontSize = "";
      let px = parseFloat(getComputedStyle(el).fontSize);
      while (px > 11 && el.scrollHeight > el.clientHeight + 1) el.style.fontSize = `${(px -= 0.5)}px`;
    };
    fit();
    const seen = new ResizeObserver(fit);
    seen.observe(el);
    return () => seen.disconnect();
  }, [text]);

  return (
    <>
      <p class="tut-words" ref={words} aria-hidden="true">
        {text.slice(0, shown)}
        <span class="tut-unsaid">{text.slice(shown)}</span>
      </p>
      <p class="tut-sr" role="status">{hidden ? "" : text}</p>
      <p class={`tut-hint${shown >= letters ? " on" : ""}`}>{hint}</p>
    </>
  );
}

/** How long a line takes to type (ms). */
export const lineMs = (line: Line) => lineText(line).length * TUTORIAL.typeMs;
