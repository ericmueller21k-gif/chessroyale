/**
 * Etchings in a 1 v 1 (Dec 17; docs/areas/scoresheets.md; Eric, Dec 16: "it should show somewhere subtle but nicely ... non interuptive ...
 * it shows to both players"; Dec 30: once a game, the ones you paid for too). Only a 1 v 1 against a person that counts (the queue's and the
 * Weekly Cup's): every other mode has neither, though its counts still go up.
 *
 *   - **The pop** (`EtchPopTag`): the first time in a game that a move adds to a worn etching, a small tag in that player's strip, just before
 *     their clock (or a computer's line before it), seen by both players: its mark, its name and its count now, e.g. "ROOKS TAKEN 1,236".
 *     After that it's quiet until its count passes a round number (core `roundPassed`): the same tag in gold. It fades in, holds and fades out
 *     (TRACKERS.popMs), never moves anything, and never covers the board, the name or a clock: where there's no room for the words, it shows
 *     the mark and the count. Pops that come together show one after another. A soft sound for your own.
 *   - **The tap view** (`EtchTapCard`): a tap on a player's pawn in their strip opens a small card with each worn item that has etchings, and
 *     each one's count now. A tap anywhere closes it, and that tap does nothing else.
 *   - **The count** is the server's total as the game began (sent with the players' looks, `WornEtching`) plus what this game's moves have
 *     added, read on the device with core's counting (`etchPops`). The server's write at the game's end stays the truth.
 */
import { createPortal } from "preact/compat";
import { useEffect, useLayoutEffect, useRef, useState } from "preact/hooks";
import { ITEM_SLOTS, TRACKERS, addMove, emptyStats, etchPops, etchingDef, etchingNow, itemName, type EtchPop, type GameStats, type ItemLook, type WornEtching } from "@chessroyale/core";
import { etchMove } from "@chessroyale/chess";
import { ItemArt } from "../components/Items.tsx";
import { num, t } from "../i18n/index.ts";
import { worded } from "../lazy.tsx";
import { play } from "../sound.ts";
import { EtchMark, EtchRow, TIER_COLOR, etchingWord } from "./etchings.tsx";
import { focusMode } from "./focus.ts";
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
    const pops = live && r.primed && !focusMode();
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
const GAP = 6;

/**
 * A pop in a player's strip (`.dv-strip`, its parent): it sits just before what follows the name (the clock, or a computer's line before
 * it). Where the strip's free room (between the rank and that) is too narrow, it reaches over the rank pill, as Eric's approved mockup
 * has it (Dec 16: "over the rank pill"), never over the name or the clock; too narrow even then for the words, it shows the mark and the
 * count only (`.short`). Taps go through it. It fades in, holds and fades out (TRACKERS.popMs), then calls `onDone`.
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
    if (mine && !held) play("etchPop");
  }, [pop.key]);
  useLayoutEffect(() => {
    const el = ref.current;
    const strip = el?.parentElement;
    const who = strip?.querySelector<HTMLElement>(".dv-strip-who");
    if (!el || !strip || !who) return;
    // (What follows the name's block: a computer's line before the clock, or the clock itself.)
    let next = who.nextElementSibling as HTMLElement | null;
    while (next && (next === el || next.classList.contains("ss-ping"))) next = next.nextElementSibling as HTMLElement | null;
    const box = strip.getBoundingClientRect();
    const end = (next ? next.getBoundingClientRect().left : box.right) - GAP;
    const kids = [...who.children] as HTMLElement[];
    const rank = kids.findIndex((k) => k.matches(".dv-rank-btn, .dv-rank"));
    const right = (list: HTMLElement[]) => Math.max(who.getBoundingClientRect().left, ...list.map((k) => k.getBoundingClientRect().right));
    // (The room past everything in the name's block, and the room past the name and its flag: over the rank.)
    const free = end - right(kids) - GAP;
    const overRank = end - right(rank < 0 ? kids : kids.slice(0, rank)) - GAP;
    el.style.right = `${Math.round(box.right - end)}px`;
    el.classList.remove("short");
    if (el.offsetWidth > Math.max(free, overRank)) el.classList.add("short");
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
 * (`from`: the strip's box), under it at the top of the board, over it at the foot, and always whole in the window. A tap anywhere closes
 * it (and does nothing else).
 */
export const EtchTapCard = worded(TapCard, ["scoresheets"], "over");
function TapCard({ name, look, list, from, onClose }: { name: string; look: ItemLook | null; list: ReturnType<DuelEtchings["now"]>; from: DOMRect; onClose: () => void }) {
  // (Its listeners in a layout effect, there as soon as it is: .claude/LESSONS.md, "Escapes lost as a pop-up opened".)
  useLayoutEffect(() => {
    const key = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    const gone = () => onClose();
    addEventListener("keydown", key);
    addEventListener("resize", gone);
    return () => {
      removeEventListener("keydown", key);
      removeEventListener("resize", gone);
    };
  }, []);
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
  }, []);
  return createPortal(
    <div ref={back} class="ss-tap-back" onClick={onClose} data-testid="etch-tap-back">
      <div ref={card} class={`ss-tap${list.length > ROOMY_ROWS ? " ss-tap-full" : ""}`} role="dialog" aria-label={t("scoresheets.of", { name })} data-testid="etch-tap">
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
