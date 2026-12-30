/**
 * Etchings in a 1 v 1 (Dec 17; docs/areas/scoresheets.md; Eric, Dec 16: "it should show somewhere subtle but nicely ... non interuptive ...
 * it shows to both players"; Dec 30: once a game, the ones you paid for too). Only a 1 v 1 against a person that counts (the queue's and the
 * Weekly Cup's): every other mode has neither, though its counts still go up.
 *
 *   - **The pop** (`EtchPopTag`): the first time in a game that a move adds to a worn etching, a small tag in that player's strip, just before
 *     their clock (or a computer's line before it), seen by both players: its mark, its name and its count now, e.g. "ROOKS TAKEN 1,236".
 *     After that it's quiet until its count passes a round number (core `roundPassed`): the same tag in gold. It fades in, holds and fades out
 *     (TRACKERS.popMs), never moves anything, and never covers the board, a clock or a word: where there's no room for its words, it shows
 *     the mark and the count. Pops that come together show one after another. A soft sound for your own.
 *   - **The tap view** (`EtchTapCard`): a tap on a player's pawn in their strip opens a small card with each worn item that has etchings, and
 *     each one's count now. Any tap closes it, and still counts where it lands (a piece on the board, a button); so do a move and your turn.
 *   - **The count** is the server's total as the game began (sent with the players' looks, `WornEtching`) plus what this game's moves have
 *     added, read on the device with core's counting (`etchPops`). The server's write at the game's end stays the truth.
 */
import { createPortal } from "preact/compat";
import { useEffect, useLayoutEffect, useRef, useState } from "preact/hooks";
import { OnTop } from "../back-steps.ts";
import { ITEM_SLOTS, TRACKERS, addMove, emptyStats, etchPops, etchingDef, etchingNow, itemName, type EtchPop, type GameStats, type ItemLook, type WornEtching } from "@chessroyale/core";
import { etchMove } from "@chessroyale/chess";
import { letGo, restUnder } from "../board/yours.ts";
import { ItemArt } from "../components/Items.tsx";
import { num, t } from "../i18n/index.ts";
import { worded } from "../lazy.tsx";
import { play } from "../sound.ts";
import { EtchMark, EtchRow, TIER_COLOR, etchingWord } from "./etchings.tsx";
import "./scoresheets.css";

type Color = "w" | "b";
const START = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";

// ---------------- Reading the game ----------------

/** A pop on its way: the core pop and a key of its own. */
export type ShownPop = EtchPop & { key: number };
export interface DuelEtchings {
  /** The pop showing in each side's strip (null: none). */
  pop: Record<Color, ShownPop | null>;
  /** A pop has had its time: the next one in that strip, if any. */
  done: (c: Color, key: number) => void;
  /** A side's worn etchings with this game's moves added so far (the tap view's counts), item by item, the crate's own first. */
  now: (c: Color) => (WornEtching & { now: ReturnType<typeof etchingNow> })[];
  /** Whether a side has any etching worn (its pawn opens the tap view). */
  has: (c: Color) => boolean;
}

/** What a player wears, as the server sent it: the crates' own etchings, and the forged ones (none from an older server). */
type Worn = { etchings?: readonly WornEtching[]; forged?: readonly WornEtching[] };
const wornOf = (p: Worn): WornEtching[] => {
  const all = [...(p.etchings ?? []), ...(p.forged ?? [])];
  return ITEM_SLOTS.flatMap((slot) => all.filter((e) => e.slot === slot));
};
let keys = 0;

/**
 * The game's moves read as etchings see them, as they come (`moves`: the game's moves from the start; `live`: play is on, so new moves
 * pop). Moves already played when the screen opens (a reconnect) are read without popping. A move taken back (yours, refused by the server)
 * reads the game again from the start, silently. Nothing is read at all when neither player wears an etching.
 */
export function useDuelEtchings(players: Record<Color, Worn>, moves: readonly string[], live: boolean): DuelEtchings {
  const w = wornOf(players.w);
  const b = wornOf(players.b);
  const any = w.length > 0 || b.length > 0;
  const read = useRef<{ n: number; fen: string; last: string | null; stats: Record<Color, GameStats>; primed: boolean }>({ n: 0, fen: START, last: null, stats: { w: emptyStats(), b: emptyStats() }, primed: false });
  const [waiting, setWaiting] = useState<Record<Color, ShownPop[]>>({ w: [], b: [] });
  const last = moves.length ? moves[moves.length - 1] : null;
  useEffect(() => {
    if (!any) return;
    let r = read.current;
    // (A shorter game, or another move where the last read one was: start again from the start, with no pops.)
    if (moves.length < r.n || (r.n > 0 && moves[r.n - 1] !== r.last)) {
      r = read.current = { n: 0, fen: START, last: null, stats: { w: emptyStats(), b: emptyStats() }, primed: false };
    }
    const pops = live && r.primed;
    const add: Record<Color, ShownPop[]> = { w: [], b: [] };
    for (let i = r.n; i < moves.length; i++) {
      const m = etchMove(r.fen, moves[i]!);
      if (!m) break;
      addMove(r.stats[m.color], m.move);
      r.fen = m.fenAfter;
      r.n = i + 1;
      r.last = moves[i]!;
      if (pops) for (const p of etchPops(m.color === "w" ? w : b, m.move, r.stats[m.color])) add[m.color].push({ ...p, key: ++keys });
    }
    r.primed = true;
    // (The one showing stays; a round number goes ahead of the rest; more than TRACKERS.popsWaiting at once is noise.)
    const queue = (q: ShownPop[], more: ShownPop[]) => [...q.slice(0, 1), ...[...q.slice(1), ...more].sort((x, y) => Number(y.round) - Number(x.round))].slice(0, TRACKERS.popsWaiting);
    if (add.w.length || add.b.length) setWaiting((q) => ({ w: queue(q.w, add.w), b: queue(q.b, add.b) }));
  }, [any, moves.length, last, live]);
  return {
    pop: { w: waiting.w[0] ?? null, b: waiting.b[0] ?? null },
    done: (c, key) => setWaiting((q) => (q[c][0]?.key === key ? { ...q, [c]: q[c].slice(1) } : q)),
    now: (c) => (c === "w" ? w : b).map((e) => ({ ...e, now: etchingNow(e, read.current.stats[c]) })),
    has: (c) => (c === "w" ? w : b).length > 0,
  };
}

// ---------------- The pop ----------------

/** The scenes hold every pop shown (no fade, no end): scenes.ts `duel-etch-*`. */
let held = false;
export const holdPops = () => void (held = true);

/** The gap the pop keeps from what's beside it (px). */
const GAP = 4;

/**
 * A pop in a player's strip (`.dv-strip`, its parent), between the name's block and the clock: before a computer's line there, or over the
 * empty part of the pieces taken's room. Never over a word. With no room beside the rank it takes the rank's place: the rank's words fade out
 * while it shows, then its emblem too (`data-pop` on the strip; nothing moves, and a tap there still opens Ranks). With no room for its words
 * even so, it shows the mark and the count only (`.short`), and with none for those it lies over the pieces, by the clock (Dec 30). Taps go
 * through it. It fades in, holds and fades out (TRACKERS.popMs), then calls `onDone`.
 */
export const EtchPopTag = worded(PopTag, ["scoresheets"], null);
/** The words before a pop's count, in capitals (core's EtchPop `words`): the etching's name, and for a Transcendent which of its counts. */
export function popWords(pop: Pick<EtchPop, "etching" | "tier" | "words">): string {
  const name = etchingWord(pop.etching).toUpperCase();
  if (pop.tier !== "transcendent") return name;
  return t(pop.words.endsWith(" CHECKS") ? "scoresheets.popChecks" : "scoresheets.popCaptures", { etching: name });
}
function PopTag({ pop, mine, onDone }: { pop: ShownPop; /** Yours: a soft sound with it (none for the other player's). */ mine: boolean; onDone: () => void }) {
  const ref = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    const strip = el?.parentElement;
    const who = strip?.querySelector<HTMLElement>(".dv-strip-who");
    if (!el || !strip || !who) return;
    const place = () => {
      const box = strip.getBoundingClientRect();
      const all = (q: string) => [...strip.querySelectorAll(q)].map((e) => e.getBoundingClientRect());
      const clock = Math.min(box.right, ...all(".dv-clock").map((r) => r.left)) - GAP;
      const pieces = Math.min(clock, ...all(".cap-pc, .cap-n").map((r) => r.left - GAP));
      const line = all(".dv-mode, .dv-chip")[0];
      const seen = [...who.querySelectorAll<HTMLElement>(":scope > :not(.dv-rank-btn), .dv-strip-emblem, .dv-rank")];
      /** The right edge of the first room it fits, the name's block taken without the parts that fade; none: undefined. */
      const fits = (faded = "") => {
        const from = Math.max(who.getBoundingClientRect().left, ...seen.filter((k) => !faded || !k.matches(faded)).map((k) => k.getBoundingClientRect().right)) + GAP;
        const rooms: [number, number][] = line ? [[from, line.left - GAP], [line.right + GAP, pieces]] : [[from, pieces]];
        return rooms.find(([a, b]) => b - a >= el.offsetWidth)?.[1];
      };
      // (Its words first, beside the rank or in its place; a laptop's pop is 10 px: 8, as elsewhere, before that.)
      el.classList.remove("ss-small", "short");
      delete strip.dataset.pop;
      let end = fits();
      if (end === undefined) {
        el.classList.add("ss-small");
        end = fits();
      }
      const inRank = () => {
        for (const [pop, faded] of [["word", ".dv-rank"], ["rank", ".dv-rank, .dv-strip-emblem"]] as const)
          if (end === undefined && (end = fits(faded)) !== undefined) strip.dataset.pop = pop;
      };
      inRank();
      if (end === undefined) {
        el.classList.add("short");
        end = fits();
        inRank();
      }
      el.style.right = `${Math.round(box.right - (end ?? clock))}px`;
    };
    place();
    // (Its own letters can come in after it: Russian ones are wider than the device's, Dec 30.)
    document.fonts?.addEventListener("loadingdone", place);
    return () => {
      document.fonts?.removeEventListener("loadingdone", place);
      delete strip.dataset.pop;
    };
  }, [pop.key]);
  useLayoutEffect(() => {
    if (mine && !held) play("etchPop");
  }, [pop.key]);
  useEffect(() => {
    if (held) return;
    const t = setTimeout(onDone, TRACKERS.popMs);
    return () => clearTimeout(t);
  }, [pop.key]);
  const def = etchingDef(pop.etching);
  const words = popWords(pop);
  return (
    <span ref={ref} key={pop.key} class={`ss-ping${pop.round ? " ss-round" : ""}${held ? " ss-held" : ""}`} style={{ "--etch": TIER_COLOR[pop.tier], "--pop-ms": `${TRACKERS.popMs}ms` }} role="status" data-testid="etch-pop" aria-label={`${words} ${num(pop.total)}`}>
      {def && <EtchMark stat={def.stat} />}
      <span class="ss-ping-words">{words}</span>
      <b class="ss-ping-n">{num(pop.total)}</b>
    </span>
  );
}

// ---------------- The tap view ----------------

/** With more rows than this the card's rows and pictures are smaller (`.ss-tap-full`): six full items fit a 360 x 640 phone, unscrolled. */
const ROOMY_ROWS = 6;

/**
 * A player's pawn's card: each worn item that has etchings (its art and name) with each one and its count now. Placed by their strip
 * (`from`: the strip's box), under it at the top of the board, over it at the foot, and always whole in the window. Any tap closes
 * it and still counts where it lands (one on the card itself only closes it: what's under it can't be seen); so does `at` changing (a
 * move, your turn starting, the game's end). The pawn's own tap closes it too (`onPawn` in Duel.tsx).
 */
export const EtchTapCard = worded(TapCard, ["scoresheets"], "over");
function TapCard({ name, look, list, from, at, onClose }: { at: string; name: string; look: ItemLook | null; list: ReturnType<DuelEtchings["now"]>; from: DOMRect; onClose: () => void }) {
  // (Its listeners in a layout effect, there as soon as it is: .claude/LESSONS.md, "Escapes lost as a pop-up opened".)
  useLayoutEffect(() => {
    const key = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    const gone = () => onClose();
    const tap = (e: PointerEvent) => !(e.target as Element | null)?.closest?.(".ss-tap, .ss-pawn-btn") && onClose();
    addEventListener("pointerdown", tap, true);
    addEventListener("keydown", key);
    addEventListener("resize", gone);
    return () => {
      removeEventListener("pointerdown", tap, true);
      removeEventListener("keydown", key);
      removeEventListener("resize", gone);
    };
  }, []);
  const opened = useRef(at);
  useEffect(() => void (at !== opened.current && onClose()), [at]);
  // (Placed from the back's own box, which covers the page: the app moves the page's body on some screens, a tablet across, and the back
  // moves with it.)
  const back = useRef<HTMLDivElement>(null);
  const card = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const b = back.current?.getBoundingClientRect();
    const c = card.current;
    if (!b || !c) return;
    const width = Math.min(list.length > ROOMY_ROWS ? 336 : 300, b.width - 24);
    c.style.width = `${width}px`;
    c.style.left = `${Math.round(Math.max(12, Math.min(from.left - b.left + 6, b.width - 12 - width)))}px`;
    const h = c.offsetHeight;
    const top = from.top + from.height / 2 < b.top + b.height / 2 ? from.bottom - b.top + 4 : from.top - b.top - 4 - h;
    c.style.top = `${Math.round(Math.max(8, Math.min(top, b.height - 8 - h)))}px`;
    // (A tap that closes the card never plays a move with a piece picked up before it opened: it's let go now.)
    letGo();
  }, []);
  // (Tapped itself, the card goes and the board takes no press where it was for a moment: a double tap's second. Closed any other way, a
  // move or a tap beside it, the board takes every tap at once.)
  const tapped = () => {
    restUnder(card.current!.getBoundingClientRect(), TRACKERS.cardRestMs);
    onClose();
  };
  return createPortal(
    <div ref={back} class="ss-tap-back">
      <OnTop game close={onClose} />
      <div ref={card} onClick={tapped} class={`ss-tap${list.length > ROOMY_ROWS ? " ss-tap-full" : ""}`} role="dialog" aria-label={t("scoresheets.of", { name })} data-testid="etch-tap">
        {ITEM_SLOTS.filter((slot) => list.some((e) => e.slot === slot)).map((slot) => {
          const it = look?.[slot];
          return (
            <div key={slot} class="ss-tap-item">
              <span class="ss-tap-art">{it && <ItemArt def={it.def} finish={it} />}</span>
              <span class="ss-tap-text">
                <strong>{it ? itemName(it) : t("scoresheets.item")}</strong>
                {list
                  .filter((e) => e.slot === slot)
                  .map((e) => (
                    <EtchRow key={e.etching} e={{ etching: e.etching, tier: e.tier, ...e.now }} />
                  ))}
              </span>
            </div>
          );
        })}
      </div>
    </div>,
    document.body,
  );
}
