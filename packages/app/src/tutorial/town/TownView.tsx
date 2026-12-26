import { useEffect, useLayoutEffect, useRef } from "preact/hooks";
import { tt } from "../words.ts";
import type { Named } from "./scene.ts";
import type { TownDemo } from "./steps.ts";
import "../../town/town.css";
import "./town-walk.css";

/** The town's screen (steps.ts says what happens on it): the street, the bubbles, Hollow's room with his challenge, and the black it ends on. */
const NAMED: readonly Named[] = ["you", "square", "shadow", "hollow", "moo"];
/** A thing to tap is at least this big on the screen (CSS px). */
const TAP = 48;

export function TownView({ demo: d }: { demo: TownDemo }) {
  const root = useRef<HTMLDivElement>(null);
  const spots = useRef<Partial<Record<Named, HTMLDivElement | null>>>({});
  const bubble = useRef<HTMLDivElement>(null);
  const live = useRef(d);
  live.current = d;
  const { scene, phase } = d;
  const street = phase === "street" || phase === "door";

  // The street, a frame at a time while it shows; the kit's light and the bubble follow what they're over.
  useLayoutEffect(() => {
    const box = root.current;
    if (!scene || !box || !street || scene.gone) return;
    box.prepend(scene.canvas);
    scene.canvas.className = "tut-town-canvas";
    const fit = () => scene.resize(box.clientWidth, box.clientHeight, Math.min(2, devicePixelRatio || 1));
    fit();
    const sized = new ResizeObserver(fit);
    sized.observe(box);
    let raf = 0;
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      scene.draw(now);
      for (const n of NAMED) {
        const el = spots.current[n];
        const b = scene.boxOf(n);
        if (!el) continue;
        el.style.display = b ? "" : "none";
        if (!b) continue;
        const w = n === "square" ? Math.max(TAP, b.width) : b.width;
        const h = n === "square" ? Math.max(TAP, b.height) : b.height;
        el.style.cssText = `left:${b.left - (w - b.width) / 2}px;top:${b.top - (h - b.height) / 2}px;width:${w}px;height:${h}px`;
      }
      const el = bubble.current;
      const over = live.current.bubble && scene.boxOf(live.current.bubble.who);
      if (el && over) {
        const [W, w] = [box.clientWidth, el.offsetWidth];
        const mid = over.left + over.width / 2;
        const left = Math.max(8, Math.min(W - w - 8, mid - w / 2));
        el.style.left = `${left}px`;
        el.style.top = `${over.top - el.offsetHeight - 10}px`;
        el.style.setProperty("--tail", `${mid - left}px`);
        el.style.visibility = "visible";
      }
    };
    frame(performance.now());
    return () => {
      cancelAnimationFrame(raf);
      sized.disconnect();
    };
  }, [scene, street]);

  // Into his door: the view goes in on it as it goes black, and comes off again under the black, where his room is drawn on this canvas.
  useLayoutEffect(() => {
    const cv = scene?.canvas;
    if (!cv) return;
    if (phase !== "door" || d.ctx.reduced) return void (cv.style.transform = cv.style.transition = "");
    const home = scene.boxOf("peak");
    if (home) cv.style.transformOrigin = `${home.left + home.width / 2}px ${home.top + home.height * 0.85}px`;
    cv.style.transition = "transform 700ms ease-in";
    cv.style.transform = "scale(2.6)";
  }, [phase]);
  // (Black for good: the engine and its canvas go, before the fight takes the memory.)
  useEffect(() => {
    if (phase === "black") scene?.dispose();
  }, [phase]);
  useEffect(() => () => scene?.dispose(), []);

  const shut = useRef<HTMLDivElement>(null);
  const ctl = useRef(null);
  const Room = d.room?.View;
  return (
    <div class="tut-town" ref={root} data-phase={phase}>
      {phase === "room" && d.room && Room && (
        <div class="tut-town-room town-inside">
          <Room
            room={d.room.room}
            youArt={() => scene?.pawn.art ?? null}
            youRider={() => scene?.pawn.rider ?? null}
            youName={() => d.ctx.you.name}
            onZoom={() => {}}
            onOut={() => {}}
            onReady={() => shut.current?.classList.remove("on")}
            ctl={ctl}
            pen={() => scene?.engine.pen() ?? null}
            intro={{ intro: d.room.intro, onDone: () => (shut.current?.classList.add("on", "now"), d.onRoomDone()) }}
          />
        </div>
      )}
      {street && NAMED.map((n) => <div key={n} class="tut-town-spot" data-tut={`town-${n}`} ref={(el) => void (spots.current[n] = el)} />)}
      {phase === "street" && d.bubble && (
        <div key={`${d.bubble.who}-${d.bubble.line}`} ref={bubble} class={`tut-town-bubble ${d.bubble.who}`}>
          {d.bubble.line ? tt(d.bubble.line) : <span class="tut-town-dots"><i /><i /><i /></span>}
        </div>
      )}
      <div ref={shut} class={`tut-town-black${phase === "street" ? "" : " on"}`} />
    </div>
  );
}
