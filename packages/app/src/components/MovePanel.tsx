import type { ComponentChildren } from "preact";
import { useLayoutEffect, useRef, useState } from "preact/hooks";
import { createPortal, memo } from "preact/compat";
import { aloneFrame, bossAlone, cutLabel, roundLive, scoreDp, towerView, type BossView, type GameView } from "../game.ts";
import { popOffHolding, sawSwapHolding } from "@chessroyale/chess";
import { crossedOut } from "./Folio.tsx";
import { battleStartPly, moverOf, rowNumber, newPlyCache, noteTurns, pieceOn, plyRows, timeShown, turnBook, turnMs, type Mover, type PieceType, type PlyCache, type PlyRow } from "../move-list.ts";
import { camoHidden, seenFen } from "../camo.ts";
import { plyMoverOf, sideOf } from "../boss-side.ts";
import { pawnLook } from "../looks.ts";
import { BossFace, bossPortraitUrl, useLiveFace } from "./BossCharacter.tsx";
import { championName } from "../champion-on.ts";
import { godKingPortraitUrl } from "./GodKing.tsx";
import { Avatar } from "./Items.tsx";
import { TowerFit } from "./MiniTower.tsx";
import { RaceTower } from "./RaceTower.tsx";
import { ChatPanel, chatOf, matchPeople, useMedia } from "./QuickChat.tsx";
import { COMPUTER_LAYOUT } from "./MatchMenu.tsx";
import { usePane } from "../pane.ts";
import { Glyph } from "./Glyph.tsx";
import { t, type Key } from "../i18n/index.ts";

/**
 * The boss battle's move list and the panel it shares with the scoreboard (Eric, Oct 25; docs/decisions/2026-10-25-board-layout.md):
 *
 * - `MoveList`: one row per move of the battle, newest at the bottom, kept scrolled to the newest unless you scrolled up:
 *   who moved (the boss's portrait; the God King's when he played the crowd's move; alone, your own pawn; in a raid the
 *   crowd's pawn with how many picked the move), the move number, the piece and the square it went to, what it took, and how
 *   long it took. The moves are the match's history (move-list.ts), drawn as the crowd sees them (camo.ts).
 * - `BossPanel` (a phone): the panel under the board, left of the God King. With other players, "Players" / "Moves" (and
 *   "Chat" with chat on) switch it; alone, the moves only. A tap opens it full size over the board (`PanelSheet`), where it
 *   scrolls; its ✕, Escape or a tap outside closes it.
 * - `MoveSide` (a computer): the list in the column right of the board, above the God King.
 */

const PIECE: Record<PieceType, string> = { p: "pawn", n: "knight", b: "bishop", r: "rook", q: "queen", k: "king" };
const PIECE_WORD: Record<PieceType, Key> = { p: "match.pawn", n: "match.knight", b: "match.bishop", r: "match.rook", q: "match.queen", k: "match.king" };
const COLOR = { w: "white", b: "black" } as const;

/** A row as the list shows it. */
interface Shown {
  row: PlyRow;
  mover: Mover;
  piece: PieceType;
  captured: PieceType | null;
  ms: number | null;
  picks: { n: number; of: number } | null;
  /** A floor of several bosses: the boss who made this move of the side's (his own part of the view: audit 2, finding 1). */
  by?: BossView;
}

const caches = new WeakMap<object, PlyCache>();

/**
 * The Hidden Boss's phase 2 (the four boards): your own board, its moves from its Chess960 start (its base at ply 0), the team White on
 * every board. Phase 1's game is over then: the panel keeps its size and place and lists the game you're playing (Nov 14). Else null.
 */
function yourSimulBoard(match: GameView) {
  const b = match.phase.kind === "simul" ? match.simul?.boards.find((x) => x.you) : undefined;
  return b ? { key: `simul:${b.id}`, history: b.history, bases: b.bases } : null;
}
/** The battle's rows now (and the opening's count before it), noting this moment's turns first. */
function shownRows(match: GameView, boss: BossView): { rows: Shown[]; opening: number } {
  const board = boss.board;
  const book = turnBook(match);
  let cache = caches.get(match);
  if (!cache) caches.set(match, (cache = newPlyCache()));
  const mine = yourSimulBoard(match);
  if (mine) {
    // (No move times or picks here: the turn book is phase 1's, ply by ply.)
    const all = plyRows(cache, mine.key, mine.history, mine.bases);
    return { rows: all.map((row) => ({ row, mover: moverOf(row, "w", 0, []), piece: row.piece, captured: row.captured, ms: null, picks: null })), opening: 0 };
  }
  noteTurns(book, { phase: match.phase, board }, Date.now());
  const all = plyRows(cache, `${board.id}:${board.generation}`, board.history, board.bases);
  const start = Math.min(battleStartPly(boss.startMove), all.length);
  const hidden = camoHidden();
  const rows: Shown[] = [];
  for (let i = start; i < all.length; i++) {
    const row = all[i]!;
    let piece = row.piece;
    let captured = row.captured;
    // (Smudgy's hidden rook is a pawn wherever the crowd sees it: its moves and a capture of it read so here too.)
    if (hidden && (piece === "r" || captured === "r")) {
      const seen = seenFen(row.fenBefore);
      piece = pieceOn(seen, row.move.slice(0, 2))?.type ?? piece;
      if (captured === "r") captured = pieceOn(seen, row.to)?.type ?? captured;
    }
    const mover = moverOf(row, boss.crowdSide, start, boss.kingMoves ?? []);
    rows.push({ row, mover, piece, captured, ms: match.scripted ? null : turnMs(book, row.ply), picks: mover === "crowd" || mover === "king" ? (book.picks.get(row.ply) ?? null) : null, ...(mover === "boss" && sideOf(boss) ? { by: plyMoverOf(boss, row.ply) } : {}) });
  }
  // (Dash's pop-off and Sawyer's Saw Swap, while he thinks for the move he's about to play: that move isn't on the board yet, so not in
  // the list.)
  if (match.phase.kind === "boss" && match.phase.thinking && (popOffHolding(boss) || sawSwapHolding(boss)) && rows.at(-1)?.mover === "boss") rows.pop();
  return { rows, opening: start };
}

/**
 * The newest move the list has drawn, for each match: a row that comes after it fades in. The screens of a battle mount the list anew at
 * every turn, and its other rows are just there (Dec 28: all of them faded in again each time, so the list blinked).
 */
const newest = new WeakMap<object, number>();

/** A piece drawn with the board's own pieces. */
const Pc = ({ color, type }: { color: "w" | "b"; type: PieceType }) => (
  <span class="mv-pc hb-pieces" aria-hidden="true">
    <piece class={`${COLOR[color]} ${PIECE[type]}`} />
  </span>
);

/** Who moved: a small picture. */
function Who({ mover, boss: inView, by, alone, face: live }: { mover: Mover; boss: BossView; by?: BossView; alone: boolean; face: LiveFace }) {
  if (mover === "boss") {
    // (A floor of several: the face of the boss who made the move, by his own part of the view; his live face only if he's in view.)
    const boss = by ?? inView;
    const face = boss.id === inView.id ? live : null;
    // (His face as the bar draws it now, where his look changes in the battle (the Hidden Boss's suit): the list matches the bar.)
    const url = face?.url ?? bossPortraitUrl(boss.name);
    return <span class="mv-who">{url ? <img src={url} alt="" data-face={face?.id} /> : <BossFace boss={boss} label="" />}</span>;
  }
  if (mover === "king") {
    const url = godKingPortraitUrl(inView.crowdSide);
    return <span class="mv-who">{url ? <img src={url} alt="" /> : <Glyph id="crown" />}</span>;
  }
  if (mover === "crowd" && alone) {
    return (
      <span class="mv-who mv-you">
        <Avatar look={pawnLook({ id: "", isYou: true, isBot: false }).look} side={inView.crowdSide} outlined="dark" />
      </span>
    );
  }
  return (
    <span class="mv-who">
      <Pc color={inView.crowdSide} type="p" />
    </span>
  );
}

const WHO_WORD: Record<Exclude<Mover, "king">, Key> = { boss: "match.moverBoss", crowd: "match.crowd", opening: "match.moverOpening" };

type LiveFace = ReturnType<typeof useLiveFace>;
type RowProps = { s: Shown; boss: BossView; alone: boolean; hush: boolean; struck: boolean; face: LiveFace; fresh: boolean };
/** (Drawn again only when what it shows changes: its PlyRow is the cache's, the same object from draw to draw.) */
const sameRow = (a: RowProps, b: RowProps) =>
  a.s.row === b.s.row &&
  a.s.mover === b.s.mover &&
  a.s.piece === b.s.piece &&
  a.s.captured === b.s.captured &&
  a.s.ms === b.s.ms &&
  a.s.picks?.n === b.s.picks?.n &&
  a.s.picks?.of === b.s.picks?.of &&
  a.s.by?.name === b.s.by?.name &&
  a.hush === b.hush &&
  a.struck === b.struck &&
  a.alone === b.alone &&
  (a.s.mover !== "boss" || a.face?.url === b.face?.url) &&
  a.boss.name === b.boss.name &&
  a.boss.crowdSide === b.boss.crowdSide;

const MoveRow = memo(function MoveRow({ s, boss, alone, hush, struck, face, fresh }: RowProps) {
  const { row } = s;
  // (As it was first drawn: it stays while the row does.)
  const [comes] = useState(fresh);
  const other = row.color === "w" ? "b" : "w";
  const who = s.by ? s.by.name : s.mover === "crowd" && alone ? t("match.you") : s.mover === "king" ? championName() : t(WHO_WORD[s.mover]);
  const words = hush
    ? `${rowNumber(row)} ${who}`
    : `${rowNumber(row)} ${who}: ${row.castle ?? t("match.pieceTo", { piece: t(PIECE_WORD[s.piece]), to: row.to })}${s.captured ? `, ${t("match.takes", { piece: t(PIECE_WORD[s.captured]) })}` : ""}${s.ms !== null ? `, ${timeShown(s.ms)}` : ""}${struck ? `, ${t("match.crossedOut")}` : ""}`;
  return (
    <li class={`mv-row mv-${s.mover}${struck ? " mv-struck" : ""}${comes ? " mv-new" : ""}`} aria-label={words}>
      <Who mover={s.mover} boss={boss} by={s.by} alone={alone} face={face} />
      <span class="mv-no">{rowNumber(row)}</span>
      {hush ? (
        <span class="mv-sq">…</span>
      ) : (
        <>
          <Pc color={row.color} type={s.piece} />
          <span class="mv-sq">{row.castle ?? row.to}</span>
          {row.promo && <Pc color={row.color} type={row.promo} />}
          {s.captured && (
            <span class="mv-x">
              ×<Pc color={other} type={s.captured} />
            </span>
          )}
        </>
      )}
      <span class="mv-gap" />
      {s.picks && s.picks.of > 1 && <span class="mv-picks">{`${s.picks.n}/${s.picks.of}`}</span>}
      <span class="mv-time">{s.ms !== null ? timeShown(s.ms) : ""}</span>
    </li>
  );
}, sameRow);

/** A row's height (styles.css, `.mv-row`). */
const ROW_H = 24;
/** Rows a phone's small panel draws beyond those that fit its box (a margin for a box that grows a little). */
const ROWS_SPARE = 8;
/** How many rows a phone's small panel draws: the last measure, so a copy drawn anew (each turn) has it from its first frame. */
let panelRows = 6 + ROWS_SPARE;
const rowsFor = (el: HTMLElement) => Math.ceil(el.clientHeight / ROW_H) + ROWS_SPARE;

/**
 * The list itself, in a box that scrolls (`scroll`: the computer's column and the sheet; a phone's small panel shows the
 * newest rows that fit and never scrolls). `hushLast`: the newest move isn't named yet (Smudgy's reveal under the paint).
 *
 * The small panel draws only the newest rows that fit (and a few spare), never the whole battle's (Nov 23,
 * docs/decisions/2026-11-23-perf-main-fails.md): every row kept off screen was about 14 elements, drawn anew each turn, so
 * a long battle's panel grew to some 1,700 of them.
 */
export function MoveList({ match, hushLast = false, scroll = true, onOpen }: { match: GameView; hushLast?: boolean; scroll?: boolean; onOpen?: () => void }) {
  const boss = match.boss;
  const box = useRef<HTMLDivElement>(null);
  const stuck = useRef(true);
  const [fit, setFit] = useState(panelRows);
  const data = boss ? shownRows(match, boss) : null;
  const n = data?.rows.length ?? 0;
  const face = useLiveFace(boss ?? { name: "", icon: "" });
  const before = newest.get(match) ?? Infinity;
  const last = data?.rows.at(-1)?.row.ply ?? -1;
  useLayoutEffect(() => void newest.set(match, last), [match, last]);
  // Kept at the newest row, unless the reader scrolled up.
  useLayoutEffect(() => {
    const el = box.current;
    if (el && stuck.current) el.scrollTop = el.scrollHeight;
  }, [n, fit]);
  // (The small panel: how many rows its box holds, measured as it's drawn and when it changes size.)
  useLayoutEffect(() => {
    const el = box.current;
    if (scroll || !el) return;
    const measure = () => {
      if (el.clientHeight > 0) panelRows = rowsFor(el);
      setFit(panelRows);
    };
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(el);
    return () => watch.disconnect();
  }, [scroll, !boss]);
  if (!boss || !data) return null;
  const rows = scroll ? data.rows : data.rows.slice(-fit);
  // (Phase 2: the board is yours, the team White: your moves read "You", with your pawn.)
  const simul = !!yourSimulBoard(match);
  const alone = simul || bossAlone(match);
  const who: BossView = simul && boss.crowdSide !== "w" ? { ...boss, crowdSide: "w" } : boss;
  // (Folio's Revision: the two moves it crossed out, struck through where they stand. None on phase 2's boards.)
  const struck = simul ? new Set<number>() : crossedOut(boss.board.bases);
  // (Hollow's Lights out: the board's pieces are to be remembered, so the list waits until it's over.)
  const lights = match.phase.kind === "boss" && !!match.phase.lights;
  return (
    <div
      class={`mv-box${scroll ? " mv-scroll" : ""}`}
      ref={box}
      onScroll={(e) => {
        const el = e.currentTarget as HTMLDivElement;
        stuck.current = el.scrollTop + el.clientHeight >= el.scrollHeight - 4;
      }}
      onClick={onOpen}
    >
      {lights ? (
        <p class="mv-empty">{t("match.lightsOut")}</p>
      ) : (
        <ol class="mv-list" aria-label={t("match.moves")}>
          {data.opening > 0 && rows.length === data.rows.length && (
            <li class="mv-row mv-opening">
              <span class="mv-open-words">
                {boss.openingName || t("match.moverOpening")} · {t("match.movesCount", { n: data.opening })}
              </span>
            </li>
          )}
          {rows.map((s, i) => (
            <MoveRow key={s.row.ply} s={s} boss={who} alone={alone} hush={hushLast && i === rows.length - 1 && s.mover === "boss"} struck={struck.has(s.row.ply)} face={face} fresh={s.row.ply > before} />
          ))}
          {!rows.length && <li class="mv-empty">{t("match.noMoves")}</li>}
        </ol>
      )}
    </div>
  );
}

/**
 * Where the panel sits under the board, left of the God King: a phone upright, its locked screen (styles.css, "Phones:
 * one locked screen"). A computer has the moves beside the board; a phone on its side or a short window keeps the old dock
 * and the scoreboard under it.
 */
export const STRIP_LAYOUT = "(max-width: 899px) and (min-height: 520px)";

/** The phone panel's tabs. */
export type PanelTab = "players" | "moves" | "chat";

/** The panel's state, kept across the battle's screens (each turn mounts them anew): the tab shown, and the sheet. */
const panel = { tab: "players" as PanelTab, sheet: null as object | null, subs: new Set<() => void>() };
const panelSet = (next: Partial<Pick<typeof panel, "tab" | "sheet">>) => {
  Object.assign(panel, next);
  for (const f of panel.subs) f();
};
function usePanel() {
  const [, redraw] = useState(0);
  useLayoutEffect(() => {
    const f = () => redraw((n) => n + 1);
    panel.subs.add(f);
    return () => void panel.subs.delete(f);
  }, []);
  return panel;
}

const TAB_WORD: Record<PanelTab, Key> = { players: "match.players", moves: "match.moves", chat: "match.chat" };
const tabWord = (tab: PanelTab) => t(TAB_WORD[tab]);


/**
 * A phone: the panel left of the God King under the board (BossDock's `panel`). With other players, a small switch picks
 * "Players" (the scoreboard) or "Moves" (and "Chat" when the match has chat on); alone, the moves only. The same box
 * either way; a tap on the scoreboard or the moves opens them full size over the board.
 */
export function BossPanel({ match, hushLast = false }: { match: GameView; hushLast?: boolean }) {
  const p = usePanel();
  const alone = bossAlone(match);
  const chat = chatOf(match);
  const tabs: PanelTab[] = alone ? ["moves"] : chat && !chat.off ? ["players", "moves", "chat"] : ["players", "moves"];
  const tab = tabs.includes(p.tab) ? p.tab : tabs[0]!;
  const open = () => panelSet({ sheet: match });
  const unread = tab !== "chat" && chat ? chat.unread() : 0;
  return (
    <section class={`bp${alone ? " bp-alone" : ""}${tabs.includes("chat") ? " bp-chat" : ""}`} aria-label={alone ? t("match.moves") : t("match.playersAndMoves")}>
      {tabs.length > 1 && (
        <div class="bp-tabs" role="tablist">
          {tabs.map((t) => (
            <button key={t} type="button" role="tab" class={`bp-tab${t === tab ? " on" : ""}`} aria-selected={t === tab} onClick={() => panelSet({ tab: t })}>
              {tabWord(t)}
              {t === "chat" && unread > 0 && <span class="bp-unread"> {unread}</span>}
            </button>
          ))}
        </div>
      )}
      <div class="bp-body">
        {tab === "players" ? (
          <TowerFit match={match} floats={chat?.floats()} onOpen={open} />
        ) : tab === "moves" ? (
          <MoveList match={match} hushLast={hushLast} scroll={false} onOpen={open} />
        ) : (
          <ChatPanel people={matchPeople(match)} chat={chat!} variant="full" />
        )}
      </div>
      {p.sheet === match && tab !== "chat" && typeof document !== "undefined" && createPortal(<PanelSheet match={match} tab={tab} tabs={tabs.filter((t) => t !== "chat")} hushLast={hushLast} />, document.body)}
    </section>
  );
}

/** The panel full size, over the board (a phone): it scrolls; ✕, Escape or a tap outside closes it. */
function PanelSheet({ match, tab, tabs, hushLast }: { match: GameView; tab: PanelTab; tabs: PanelTab[]; hushLast: boolean }) {
  const close = () => panelSet({ sheet: null });
  const sheet = useRef<HTMLDivElement>(null);
  // (Listening from the frame it shows: a passive effect waits for the paint, and a key pressed as it appears was lost.)
  useLayoutEffect(() => {
    const key = (e: KeyboardEvent) => e.key === "Escape" && close();
    addEventListener("keydown", key);
    return () => removeEventListener("keydown", key);
  }, []);
  // Its top at the board's: it covers the board and what's under it, never the title line or the boss's bar.
  useLayoutEffect(() => {
    const board = document.querySelector(".screen.game .board-area .board-row > .board-wrap")?.getBoundingClientRect();
    if (board && sheet.current) sheet.current.style.top = `${Math.max(8, Math.round(board.top))}px`;
  }, []);
  const view = tab === "players" ? towerView(match) : null;
  return (
    <div class="bp-sheet-back" onClick={close}>
      <div class="bp-sheet" ref={sheet} role="dialog" aria-modal="true" aria-label={tab === "players" ? t("match.leaderboard") : t("match.moves")} onClick={(e) => e.stopPropagation()}>
        <div class="bp-sheet-head">
          {tabs.length > 1 ? (
            <div class="bp-tabs" role="tablist">
              {tabs.map((t) => (
                <button key={t} type="button" role="tab" class={`bp-tab${t === tab ? " on" : ""}`} aria-selected={t === tab} onClick={() => panelSet({ tab: t })}>
                  {tabWord(t)}
                </button>
              ))}
            </div>
          ) : (
            <strong class="bp-sheet-title">{tabWord(tab)}</strong>
          )}
          <button type="button" class="bp-x" aria-label={t("match.close")} onClick={close}>
            ✕
          </button>
        </div>
        <div class="bp-sheet-body">
          {view ? (
            <RaceTower standings={view.standings} cutoff={view.cutoff} done={roundLive(match) ? match.done : undefined} cutLabel={cutLabel(match)} dp={scoreDp(match.settings)} room={!!match.hiddenRoom} />
          ) : (
            <MoveList match={match} hushLast={hushLast} />
          )}
        </div>
      </div>
    </div>
  );
}

/** A computer: the moves in the column right of the board, above the God King (styles.css, .mv-side). */
export function MoveSide({ match, hushLast = false }: { match: GameView; hushLast?: boolean }) {
  // (Two boards' lists stand side by side: each named for its boss.)
  const name = usePane() && match.boss ? match.boss.name : null;
  return (
    <section class="mv-side" aria-label={name ? t("match.movesOf", { name }) : t("match.moves")}>
      <div class="mv-side-head">{name ?? t("match.moves")}</div>
      <MoveList match={match} hushLast={hushLast} />
    </section>
  );
}

/** Which of the boss screens' layouts this window has (MovePanel's strip, a computer's column, or neither). */
export function useBossLayout(): { strip: boolean; computer: boolean } {
  return { strip: useMedia(STRIP_LAYOUT), computer: useMedia(COMPUTER_LAYOUT) };
}

/**
 * What a boss screen draws after its dock (`under`: the screen's scoreboard and chat, UnderBoard). A phone upright: nothing,
 * the dock's strip has the panel. A computer: the moves in the column right of the board, then `under`, which keeps the
 * scoreboard where it was (Boss alone has none: Eric, Oct 25, "no scoreboard at all" when you're alone; nor solo's party, on Boss
 * alone's screen: aloneFrame, Dec 17). Otherwise (a phone on its side, a short window): `under` as before, or the moves alone there.
 */
export function besideBoard(match: GameView, layout: { strip: boolean; computer: boolean }, under: ComponentChildren, hushLast = false): ComponentChildren {
  if (layout.strip) return null;
  const alone = aloneFrame(match);
  if (layout.computer)
    return (
      <>
        <MoveSide match={match} hushLast={hushLast} />
        {!alone && under}
      </>
    );
  return alone ? <MoveSide match={match} hushLast={hushLast} /> : under;
}
