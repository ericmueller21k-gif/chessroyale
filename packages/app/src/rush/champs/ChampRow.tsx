import type { Ref } from "preact";
import { useEffect, useRef } from "preact/hooks";
import { RUSH } from "@chessroyale/core";
import { championDef, whyNot, type Battle, type ChampionDef } from "@chessroyale/chess/rush";
import { outside } from "../feel.ts";
import { ChampFace, champSaid } from "./ChampFace.tsx";

/** What stands on a gray card when it isn't a bar that's short. */
const TAG = { same: "Out", out: `${RUSH.champs.out} out` } as const;

/** Held this long, a card is being read, so letting go doesn't play it. */
const READ_MS = 350;

/** The champion bar: eight numbered cells, so the cell that's filling says which cost comes next. The battle's loop moves its fill. */
export function ChampBar({ fill }: { fill: Ref<HTMLDivElement> }) {
  return (
    <div class="cb" role="img" aria-label="Your champion bar">
      <div class="cb-fill" ref={fill} />
      {Array.from({ length: RUSH.champs.bar.max / 1000 }, (_, i) => (
        <i key={i}>{i + 1}</i>
      ))}
    </div>
  );
}

/**
 * The champion bar and your five cards, each in its own place: the next card slides into the place of the one played, and an empty place stays.
 * A tap plays a card (`onPlay`, for a gray one too: the battle says no). Held, or under a mouse, it's read (`onRead`).
 */
export function ChampRow({ battle, dealt, keys, hand, fill, onPlay, onRead }: { battle: Battle; /** When each place got its card: a new card is a new button, the same champion again too. */ dealt: ReadonlyMap<number, number>; /** Each card's key, on a computer. */ keys?: string; hand: Ref<HTMLDivElement>; fill: Ref<HTMLDivElement>; onPlay: (slot: number) => void; onRead: (c: ChampionDef | null) => void }) {
  const held = useRef<{ by: number; card: string; timer: ReturnType<typeof setTimeout>; long: boolean } | null>(null);
  const end = () => {
    if (held.current) clearTimeout(held.current.timer);
    held.current = null;
  };
  useEffect(() => end, []);
  /** His hold is over without a tap: the browser took the finger away, or his card went from under it (its own pointerup never comes then). */
  const drop = () => (end(), onRead(null));
  const keyOf = (id: string, i: number) => `${i} ${id} ${dealt.get(i) ?? 0}`;
  const { cards } = battle.sides[0].champs;
  useEffect(() => {
    if (held.current && !cards.some((id, i) => id !== null && keyOf(id, i) === held.current!.card)) drop();
  });
  return (
    <>
      <ChampBar fill={fill} />
      <div class="rb-hand" ref={hand} aria-label="Your champions">
        {cards.map((id, i) => {
          if (id === null) return <div key={i} class="rb-slot" />;
          const c = championDef(id);
          const why = whyNot(battle, 0, id);
          return (
            <button
              key={keyOf(id, i)}
              type="button"
              aria-label={champSaid(c)}
              class={`rb-slot full${why ? " dimmed" : ""}`}
              onPointerDown={(e) => {
                if (e.button !== 0 || held.current) return;
                const h = { by: e.pointerId, card: keyOf(id, i), long: false, timer: setTimeout(() => ((h.long = true), onRead(c)), READ_MS) };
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
              onPointerCancel={(e) => held.current?.by === e.pointerId && drop()}
              onLostPointerCapture={(e) => held.current?.by === e.pointerId && drop()}
              onPointerEnter={(e) => e.pointerType === "mouse" && onRead(c)}
              onPointerLeave={(e) => e.pointerType === "mouse" && onRead(null)}
            >
              <ChampFace champ={c} shape="tile" />
              {(why === "same" || why === "out") && <span class="cf-tag">{TAG[why]}</span>}
              {keys && <span class="rb-key">{keys[i]}</span>}
            </button>
          );
        })}
      </div>
    </>
  );
}
