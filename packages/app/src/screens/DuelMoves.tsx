import type { ComponentChildren } from "preact";
import { memo } from "preact/compat";
import { useLayoutEffect, useRef, useState } from "preact/hooks";
import { BackStep } from "../back-steps.ts";
import { Piece } from "../components/Captured.tsx";
import { FlagIcon } from "../components/MatchMenu.tsx";
import { t, type Key } from "../i18n/index.ts";
import type { PieceType, PlyRow } from "../move-list.ts";

/**
 * What Focus mode's 1 v 1 has in place of the normal screen's footer, chat and buttons (Eric, Dec 30; duel-focus.css): the moves on the
 * page's own background under one fixed line, and the flag by the gear. Nothing here changes size or place during a game.
 */

const WORD: Record<PieceType, Key> = { p: "match.pawn", n: "match.knight", b: "match.bishop", r: "match.rook", q: "match.queen", k: "match.king" };
/** A move's time: "0:07". */
const took = (ms: number) => `${Math.floor(ms / 60_000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, "0")}`;

function Half({ row, ms, lit, look }: { row: PlyRow | undefined; ms: number | undefined; lit: boolean; look: ((ply: number) => void) | null }) {
  if (!row) return <span />;
  const time = ms === undefined ? "" : took(ms);
  const words = `${row.castle ?? t("match.pieceTo", { piece: t(WORD[row.piece]), to: row.to })}${row.captured ? `, ${t("match.takes", { piece: t(WORD[row.captured]) })}` : ""}${time && `, ${time}`}`;
  return (
    <button type="button" class={`dm-half${lit ? " lit" : ""}`} data-ply={row.ply} aria-label={words} aria-current={lit || undefined} disabled={!look} onClick={() => look?.(row.ply + 1)}>
      <Piece color={row.color} type={row.piece} />
      <b>{row.castle ?? `${row.captured ? "×" : ""}${row.to}`}</b>
      {row.promo && <Piece color={row.color} type={row.promo} />}
      <i>{time}</i>
    </button>
  );
}

/**
 * The game's moves, newest at the bottom and in view unless you scrolled up or look back. `at`: the position on the board (its move is lit). A tap on a
 * move looks back at it. Drawn again only as a move comes, or as you look at another.
 */
const Moves = memo(
  function Moves({ rows, times, at, look }: { rows: readonly PlyRow[]; times?: readonly number[]; at: number; look: ((ply: number) => void) | null }) {
    const list = useRef<HTMLOListElement>(null);
    const stuck = useRef(true);
    const live = at === rows.length;
    const isLive = useRef(live);
    isLive.current = live;
    const toEnd = () => {
      const el = list.current;
      if (el && isLive.current && stuck.current) el.scrollTop = el.scrollHeight;
    };
    useLayoutEffect(toEnd, [rows]);
    useLayoutEffect(() => {
      const el = list.current;
      if (!el) return;
      if (live) {
        stuck.current = true;
        return toEnd();
      }
      // (The arrow keys: the move looked at stays in view.)
      const row = el.children[Math.max(0, Math.ceil(at / 2) - 1)] as HTMLElement | undefined;
      if (!row) return;
      const top = row.offsetTop;
      if (top < el.scrollTop) el.scrollTop = top;
      else if (top + row.offsetHeight > el.scrollTop + el.clientHeight) el.scrollTop = top + row.offsetHeight - el.clientHeight;
    }, [at === rows.length ? -1 : at]);
    useLayoutEffect(() => {
      const watch = new ResizeObserver(toEnd);
      watch.observe(list.current!);
      return () => watch.disconnect();
    }, []);
    return (
      <ol
        class="dm-list"
        ref={list}
        aria-label={t("match.moves")}
        onScroll={(e) => {
          const el = e.currentTarget;
          stuck.current = el.scrollTop + el.clientHeight >= el.scrollHeight - 4;
        }}
      >
        {Array.from({ length: Math.ceil(rows.length / 2) }, (_, i) => (
          <li key={i} class="dm-row">
            <span class="dm-no">{i + 1}</span>
            {[2 * i, 2 * i + 1].map((ply) => (
              <Half key={ply} row={rows[ply]} ms={times?.[ply]} lit={at === ply + 1} look={look} />
            ))}
          </li>
        ))}
      </ol>
    );
  },
  (a, b) => a.rows === b.rows && a.at === b.at && !a.look === !b.look && a.times?.length === b.times?.length,
);

/** The moves with the line over them, and their draw offer over the list's top while it stands. `look`: null until you can look back. */
export function DuelMoves({ line, offer, look, ...moves }: { line: ComponentChildren; offer?: ComponentChildren; rows: readonly PlyRow[]; times?: readonly number[]; at: number; look: ((ply: number) => void) | null }) {
  const go = useRef(look);
  go.current = look;
  const [tap] = useState(() => (ply: number) => go.current?.(ply));
  return (
    <section class="dm">
      {line}
      <div class="dm-room">
        <Moves {...moves} look={look && tap} />
        {offer}
      </div>
    </section>
  );
}

/** Closes what's open over a game at a press anywhere outside `root`, heard on its way and left to do what it does, and at Escape. */
function useAway<T extends HTMLElement>(open: boolean, close: () => void) {
  const root = useRef<T>(null);
  const shut = useRef(close);
  shut.current = close;
  useLayoutEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => !root.current?.contains(e.target as Node) && shut.current();
    const key = (e: KeyboardEvent) => e.key === "Escape" && shut.current();
    addEventListener("pointerdown", away, true);
    addEventListener("keydown", key);
    return () => {
      removeEventListener("pointerdown", away, true);
      removeEventListener("keydown", key);
    };
  }, [open]);
  return root;
}

/** The flag beside the gear: "Offer a draw" and "Resign" (or "Leave"), each greyed while it doesn't apply. */
export function DuelFlag({ resign, onDraw, onResign }: { resign: string; onDraw: (() => void) | null; onResign: (() => void) | null }) {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  const root = useAway<HTMLSpanElement>(open, close);
  const row = (words: string, act: (() => void) | null) => (
    <button type="button" class="dm-item" role="menuitem" disabled={!act} onClick={() => (close(), act?.())}>
      {words}
    </button>
  );
  return (
    <span ref={root} class="mm dm-flag">
      <button type="button" class={`mm-more${open ? " on" : ""}`} aria-label={t("duel.flag")} aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(!open)}>
        <span aria-hidden="true">
          <FlagIcon size={20} />
        </span>
      </button>
      {open && (
        <div class="dm-menu" role="menu">
          <BackStep onClose={close} />
          {row(t("duel.offerDraw"), onDraw)}
          {row(resign, onResign)}
        </div>
      )}
    </span>
  );
}
