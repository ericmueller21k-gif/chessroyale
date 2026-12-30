/**
 * Scoresheets in a 1 v 1 (part 3, Dec 17; docs/areas/scoresheets.md; Eric, Dec 16: "when you capture their rook, it should show somewhere
 * subtle but nicely ... non interuptive, and off when focus mode is enabled, otherwise it shows to both players ... ROOKS CAPTURED: 1234";
 * "you view it by tapping on your piece or anyone's piece in a match"). Only a 1 v 1 against a person (ranked from the queue, the Weekly
 * Cup's games): every other mode has neither, though its counts still go up.
 *
 *   - **The pop** (`EtchPopTag`): when a move adds to a worn copy's crate etching, a small tag in that player's strip, just before their
 *     clock (or a computer's line before it), seen by both players: the etching's mark, its name and its count now, e.g. "ROOKS TAKEN
 *     1,236". It fades in, holds and fades out on its own (TRACKERS.popMs), never moves anything, and never covers the board, a clock or
 *     a button: where the strip's free room is too narrow for the words, it shows the mark and the count. Pops that come together show one
 *     after another. Focus mode (Settings, below) turns them off.
 *   - **The tap view** (`EtchTapCard`): a tap on a player's pawn figure in their strip (a board tap moves) opens a small card with each worn
 *     item that has a crate etching and its count now. A tap anywhere closes it, and that tap does nothing else.
 *   - **The count** is the server's total as the game began (sent with the players' looks, `WornEtching`) plus what this game's moves have
 *     added, read on the device with core's counting (`etchPops`). The server's write at the game's end stays the truth.
 */
import { createPortal } from "preact/compat";
import { useEffect, useLayoutEffect, useRef, useState } from "preact/hooks";
import { BackStep } from "../back-steps.ts";
import { TRACKERS, addMove, emptyStats, etchPops, etchingDef, etchingNow, itemName, type EtchPop, type GameStats, type ItemLook, type WornEtching } from "@chessroyale/core";
import { etchMove } from "@chessroyale/chess";
import { ItemArt } from "../components/Items.tsx";
import { num, t } from "../i18n/index.ts";
import { worded } from "../lazy.tsx";
import { EtchMark, EtchRow, TIER_COLOR, etchingWord } from "./etchings.tsx";
import { focusMode } from "./focus.ts";
import "./scoresheets.css";

type Color = "w" | "b";
const START = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";

// ---------------- Reading the game ----------------

/** A pop on its way: the core pop and a key of its own. */
export type ShownPop = EtchPop & { key: number };
/** Pops waiting per side (the first is the one showing). At most this many wait: more than that at once is noise. */
const MAX_WAITING = 3;

export interface DuelEtchings {
  /** The pop showing in each side's strip (null: none). */
  pop: Record<Color, ShownPop | null>;
  /** A pop has had its time: the next one in that strip, if any. */
  done: (c: Color, key: number) => void;
  /** A side's worn crate etchings with this game's moves added so far (the tap view's counts). */
  now: (c: Color) => (WornEtching & { now: ReturnType<typeof etchingNow> })[];
  /** Whether a side has any crate etching worn (its pawn opens the tap view). */
  has: (c: Color) => boolean;
}

const NONE: Record<Color, readonly WornEtching[]> = { w: [], b: [] };
let keys = 0;

/**
 * The game's moves read as etchings see them, as they come (`moves`: the game's moves from the start; `live`: play is on, so new moves
 * pop). Moves already played when the screen opens (a reconnect) are read without popping. A move taken back (yours, refused by the server)
 * reads the game again from the start, silently. Nothing is read at all when neither player wears a crate etching.
 */
export function useDuelEtchings(worn: Record<Color, readonly WornEtching[] | undefined>, moves: readonly string[], live: boolean): DuelEtchings {
  const w = worn.w ?? NONE.w;
  const b = worn.b ?? NONE.b;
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
    if (add.w.length || add.b.length) setWaiting((q) => ({ w: [...q.w, ...add.w].slice(0, MAX_WAITING), b: [...q.b, ...add.b].slice(0, MAX_WAITING) }));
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
 * A pop in a player's strip (`.dv-strip`, its parent), in the room between the name and the clock, never over either: before a computer's
 * line there, or over the empty part of the pieces taken's room. It may reach over the rank (Eric's approved mockup, Dec 16). With no room
 * for the words it shows the mark and the count only (`.short`), and with no room for those it lies over the pieces, by the clock (Dec 30).
 * Taps go through it. It fades in, holds and fades out (TRACKERS.popMs), then calls `onDone`.
 */
export const EtchPopTag = worded(PopTag, ["scoresheets"], null);
/** The words before a pop's count, in capitals (core's EtchPop `words`): the etching's name, and for a Transcendent which of its counts. */
export function popWords(pop: Pick<EtchPop, "etching" | "tier" | "words">): string {
  const name = etchingWord(pop.etching).toUpperCase();
  if (pop.tier !== "transcendent") return name;
  return t(pop.words.endsWith(" CHECKS") ? "scoresheets.popChecks" : "scoresheets.popCaptures", { etching: name });
}
function PopTag({ pop, onDone }: { pop: ShownPop; onDone: () => void }) {
  const ref = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    const strip = el?.parentElement;
    const who = strip?.querySelector<HTMLElement>(".dv-strip-who");
    if (!el || !strip || !who) return;
    const box = strip.getBoundingClientRect();
    const all = (q: string) => [...strip.querySelectorAll(q)].map((e) => e.getBoundingClientRect());
    const clock = Math.min(box.right, ...all(".dv-clock").map((r) => r.left)) - GAP;
    const pieces = Math.min(clock, ...all(".cap-pc, .cap-n").map((r) => r.left - GAP));
    const line = all(".dv-mode, .dv-chip")[0];
    // (Past the name and its flag: over the rank.)
    const kids = [...who.children];
    const rank = kids.findIndex((k) => k.matches(".dv-rank-btn, .dv-rank"));
    const name = Math.max(who.getBoundingClientRect().left, ...(rank < 0 ? kids : kids.slice(0, rank)).map((k) => k.getBoundingClientRect().right)) + GAP;
    const rooms: [number, number][] = line ? [[name, line.left - GAP], [line.right + GAP, pieces]] : [[name, pieces]];
    const fits = () => rooms.find(([from, to]) => to - from >= el.offsetWidth)?.[1];
    // (A laptop's pop is 10 px: 8, as elsewhere, before its words go.)
    el.classList.remove("ss-small", "short");
    let end = fits();
    for (const less of ["ss-small", "short"])
      if (end === undefined) {
        el.classList.add(less);
        end = fits();
      }
    el.style.right = `${Math.round(box.right - (end ?? clock))}px`;
  }, [pop.key]);
  useEffect(() => {
    if (held) return;
    const t = setTimeout(onDone, TRACKERS.popMs);
    return () => clearTimeout(t);
  }, [pop.key]);
  const def = etchingDef(pop.etching);
  const words = popWords(pop);
  return (
    <span ref={ref} key={pop.key} class={`ss-ping${held ? " ss-held" : ""}`} style={{ "--etch": TIER_COLOR[pop.tier], "--pop-ms": `${TRACKERS.popMs}ms` }} role="status" data-testid="etch-pop" aria-label={`${words} ${num(pop.total)}`}>
      {def && <EtchMark stat={def.stat} />}
      <span class="ss-ping-words">{words}</span>
      <b class="ss-ping-n">{num(pop.total)}</b>
    </span>
  );
}

// ---------------- The tap view ----------------

/**
 * A player's pawn's card: each worn item that has a crate etching (its art and name) with the etching and its count now. Placed by their
 * strip (`from`: the strip's box), under it at the top of the board, over it at the foot. A tap anywhere closes it (and does nothing else).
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
    const width = Math.min(300, b.width - 24);
    c.style.width = `${width}px`;
    c.style.left = `${Math.round(Math.max(12, Math.min(from.left - b.left + 6, b.width - 12 - width)))}px`;
    if (from.top + from.height / 2 < b.top + b.height / 2) c.style.top = `${Math.round(from.bottom - b.top + 4)}px`;
    else c.style.bottom = `${Math.round(b.bottom - from.top + 4)}px`;
  }, []);
  return createPortal(
    <div ref={back} class="ss-tap-back" onClick={onClose} data-testid="etch-tap-back">
      <BackStep onClose={onClose} />
      <div ref={card} class="ss-tap" role="dialog" aria-label={t("scoresheets.of", { name })} data-testid="etch-tap">
        {list.map((e) => {
          const it = look?.[e.slot];
          return (
            <div key={e.slot} class="ss-tap-item">
              <span class="ss-tap-art">{it && <ItemArt def={it.def} finish={it} />}</span>
              <span class="ss-tap-text">
                <strong>{it ? itemName(it) : t("scoresheets.item")}</strong>
                <EtchRow e={{ etching: e.etching, tier: e.tier, slot: 0, ...e.now }} />
              </span>
            </div>
          );
        })}
      </div>
    </div>,
    document.body,
  );
}
