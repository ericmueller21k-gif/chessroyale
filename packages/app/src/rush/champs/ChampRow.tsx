import type { Ref } from "preact";
import { useEffect, useRef } from "preact/hooks";
import { outside } from "../controls.ts";
import { ChampFace, champSaid } from "./ChampFace.tsx";
import { CHAMP_BAR, CHAMPS_OUT, champ, type Champ } from "./roster.ts";

/** What says whether a card can be played: both bars in whole costs (5.4), and the champions you have out. */
export interface Purse {
  bar: number;
  meter: number;
  out: readonly string[];
}
/** Why a card is gray: he's out already, two others are, or a bar is short. Null: a tap plays it. */
export const waits = (c: Champ, { bar, meter, out }: Purse): "out" | "two" | "price" | null =>
  out.includes(c.id) ? "out" : out.length >= CHAMPS_OUT ? "two" : bar < c.cost || meter < c.cost ? "price" : null;
const TAG = { out: "Out", two: "2 out" } as const;

/** Held this long, a card is being read, so letting go doesn't play it. */
const READ_MS = 350;

/** The champion bar: eight numbered cells, so the cell that's filling says which cost comes next. The battle's loop moves its fill. */
export function ChampBar({ fill }: { fill: Ref<HTMLDivElement> }) {
  return (
    <div class="cb" role="img" aria-label="Your champion bar">
      <div class="cb-fill" ref={fill} />
      {Array.from({ length: CHAMP_BAR }, (_, i) => (
        <i key={i}>{i + 1}</i>
      ))}
    </div>
  );
}

/**
 * The champion bar and your five cards, each in its own place: the next card slides into the place of the one played, and an empty place stays.
 * A tap plays a card (`onPlay`, for a gray one too: the battle says no). Held, or under a mouse, it's read (`onRead`).
 */
export function ChampRow({ places, purse, hand, fill, onPlay, onRead }: { places: readonly (string | null)[]; purse: Purse; hand: Ref<HTMLDivElement>; fill: Ref<HTMLDivElement>; onPlay: (place: number) => void; onRead: (c: Champ | null) => void }) {
  const held = useRef<{ by: number; timer: ReturnType<typeof setTimeout>; long: boolean } | null>(null);
  const end = () => {
    if (held.current) clearTimeout(held.current.timer);
    held.current = null;
  };
  useEffect(() => end, []);
  return (
    <>
      <ChampBar fill={fill} />
      <div class="rb-hand" ref={hand} aria-label="Your champions">
        {places.map((id, i) => {
          const c = id === null ? undefined : champ(id);
          if (!c) return <div key={i} class="rb-slot" />;
          const why = waits(c, purse);
          return (
            <button
              key={`${i} ${c.id}`}
              type="button"
              aria-label={champSaid(c)}
              class={`rb-slot full${why ? " dimmed" : ""}`}
              onPointerDown={(e) => {
                if (e.button !== 0 || held.current) return;
                const h = { by: e.pointerId, long: false, timer: setTimeout(() => ((h.long = true), onRead(c)), READ_MS) };
                held.current = h;
                e.currentTarget.setPointerCapture?.(e.pointerId);
              }}
              onPointerUp={(e) => {
                const h = held.current;
                if (h?.by !== e.pointerId) return;
                end();
                if (e.pointerType !== "mouse") onRead(null);
                if (!h.long && outside(e.currentTarget.getBoundingClientRect(), e.clientX, e.clientY) === 0) onPlay(i);
              }}
              onPointerCancel={() => (end(), onRead(null))}
              onPointerEnter={(e) => e.pointerType === "mouse" && onRead(c)}
              onPointerLeave={(e) => e.pointerType === "mouse" && onRead(null)}
            >
              <ChampFace champ={c} shape="tile" />
              {(why === "out" || why === "two") && <span class="cf-tag">{TAG[why]}</span>}
            </button>
          );
        })}
      </div>
    </>
  );
}
