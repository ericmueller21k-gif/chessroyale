import { useLayoutEffect, useRef } from "preact/hooks";
import { SHOP } from "@chessroyale/core";
import type { ChampionId } from "../../characters/champion-voices.ts";
import { CHAMPIONS } from "../../characters/champions-all.ts";
import { renderFrame } from "../../characters/sprite.ts";
import type { CrewAt } from "./fight.ts";

/**
 * The champions on Hollow's empty board (Eric, Dec 30): those a player can get, three rows of four, each one still picture moved by transforms alone.
 * A chunk of its own, asked for as the part loads: the battle waits for it, and for its pictures, in the black before Hollow comes.
 */
const PICKED: ChampionId = "turtle";
/** (The Turtle in the middle row, right of its middle: the narrator then stands on the same side for him as for the line before. He and the one there trade places.) */
const LINE = ((all) => {
  const at = all.indexOf(PICKED);
  [all[at], all[6]] = [all[6]!, all[at]!];
  return all;
})([...SHOP.champions.roll] as ChampionId[]);
/** Between one landing and the next (ms). The bottom row lands first, so each comes down a column that's still empty. */
const EACH_MS = 70;
const turnOf = (i: number) => (2 - Math.floor(i / 4)) * 4 + (i % 4);

const drawn = new Map<ChampionId, ImageData>();
/** Every picture made. */
export function warmCrew(): void {
  for (const id of LINE) {
    if (drawn.has(id)) continue;
    const { ch } = CHAMPIONS[id];
    const r = renderFrame(ch, ch.anims.idle!.frames[0]!, {});
    drawn.set(id, new ImageData(new Uint8ClampedArray(r.data), r.w, r.h));
  }
}

function Still({ id }: { id: ChampionId }) {
  const el = useRef<HTMLCanvasElement>(null);
  const img = drawn.get(id)!;
  useLayoutEffect(() => el.current!.getContext("2d")!.putImageData(img, 0, 0), []);
  return <canvas ref={el} width={img.width} height={img.height} />;
}

/** `at`, `landed`: fight.ts. They stand on the board wherever this screen has it. */
export function Crew({ at, landed }: { at: CrewAt; landed: boolean }) {
  const el = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    let frame = 0;
    const box = el.current!;
    const stage = box.closest(".tut-stage")!;
    const him = box.querySelector<HTMLElement>(".crew-him")!;
    const place = () => {
      frame = requestAnimationFrame(place);
      const b = stage.querySelector(".hb-container")?.getBoundingClientRect();
      if (!b) return;
      const o = stage.getBoundingClientRect();
      for (const [k, v] of Object.entries({ left: b.left - o.left, top: b.top - o.top, width: b.width, height: b.height })) box.style.setProperty(k, `${v}px`);
      // (Where he goes: his feet on the champion's place, at the size the battle draws him.)
      const c = stage.querySelector(".gk-unit canvas")?.getBoundingClientRect();
      if (!c || box.dataset.at === "picked") return;
      const w = him.offsetWidth;
      const cell = him.offsetParent!.getBoundingClientRect();
      him.style.setProperty("--to", `translate(${c.left - cell.left - him.offsetLeft}px, ${c.top - cell.top - him.offsetTop}px) scale(${c.width / w})`);
    };
    place();
    return () => cancelAnimationFrame(frame);
  }, []);
  return (
    <div ref={el} class={`crew${landed ? " landed" : ""}`} data-at={at} aria-hidden="true">
      {LINE.map((id, i) => (
        <span key={id} class={`crew-one${id === PICKED ? " crew-picked" : ""}`} style={{ "--late": `${turnOf(i) * EACH_MS}ms` }}>
          {id === PICKED && <span class="crew-beam" />}
          <span class={`crew-fig${id === PICKED ? " crew-him" : ""}`}>
            <Still id={id} />
          </span>
          {id === PICKED && <span class="crew-lit" data-tut="ally" />}
        </span>
      ))}
    </div>
  );
}
