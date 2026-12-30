import type { JSX } from "preact";
import { useEffect, useState } from "preact/hooks";
import { LEAVING } from "@chessroyale/core";
import { Logo } from "./components/FrontDoor.tsx";
import { GameFrame, type FrontNav } from "./components/FrontMenu.tsx";
import { t } from "./i18n/index.ts";
import { lastHeard } from "./link.ts";
import { ACROSS_CLASS } from "./tablet-across.ts";

/**
 * Coming back into an online game (a reload, the app opened again: a 50 v 50, a raid, Squads, a 1 v 1, auto chess, a tower's floor): the game's own page from the
 * first frame, before its code and the server's answer are in (Dec 24; docs/decisions/2026-12-24-back-into-a-match.md). As the page goes away
 * (App.tsx) this device notes where the board and the panels round it stood; `MatchWait` draws them there, the board empty, so nothing
 * moves as the game arrives. The note also says that the game had begun, so its queue is never shown on the way back.
 */
interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
  /** The panel's own background and corners, as it was drawn. */
  bg?: string;
  r?: string;
}
export interface KeptPage {
  code: string;
  at: number;
  /** The window it was drawn in, and light or dark: in another one its boxes stand elsewhere or in the wrong colors, so they aren't drawn. */
  win: string;
  /** A computer's side menu showed its labels (FrontMenu.tsx useMenuLabels), and how wide the frame it's in was. */
  labels: boolean;
  frame?: number;
  board: Box;
  /** The board's colors, as it was drawn (its `data-board-colors`): the same on the way back. Unset (kept before Dec 30): White's. */
  colors?: string;
  /** Where the game says "Reconnecting…" and whose move it is: "Connecting…" shows there. */
  status: Box | null;
  panels: Box[];
}

const KEY = "brc.matchPage";
/** A tower floor's `code`: played on this device, it has none of its own. */
export const TOWER_PAGE = "TOWER";
const win = () => `${innerWidth}x${innerHeight} ${document.documentElement.dataset.theme}`;
/** Where `el` is on the page. (A tablet on its side: the page's own frame starts under its black bar, tablet-across.ts, and what's fixed is placed from there.) */
const boxOf = (el: Element): Box => {
  const r = el.getBoundingClientRect();
  const root = document.documentElement;
  return { x: r.x, y: r.y - (root.classList.contains(ACROSS_CLASS) ? root.getBoundingClientRect().y : 0), w: r.width, h: r.height };
};

/**
 * The panels in `el`: itself if it has a background of its own, else the ones inside it, each cut to what shows of it in a box that scrolls
 * (`room`). What floats over the page (a boss, his words, a menu) isn't one, unless it fills the box it's in.
 */
function panelsIn(el: Element, room: Box, deep = 3): Box[] {
  const s = getComputedStyle(el);
  if (s.visibility === "hidden" || s.position === "fixed") return [];
  const b = boxOf(el);
  if (s.position === "absolute" && b.w * b.h < 0.9 * room.w * room.h) return [];
  const x = Math.max(b.x, room.x);
  const y = Math.max(b.y, room.y);
  const seen: Box = { x, y, w: Math.min(b.x + b.w, room.x + room.w) - x, h: Math.min(b.y + b.h, room.y + room.h) - y };
  if (seen.w <= 0 || seen.h <= 0) return s.overflow === "visible" && deep ? [...el.children].flatMap((c) => panelsIn(c, room, deep - 1)) : [];
  // (A picture for a background isn't noted, only its color; Squads' small boards, in their squads' colors, wait plain.)
  const image = s.backgroundImage.includes("url(") ? "none" : s.backgroundImage;
  if (image !== "none" || !/^(transparent|rgba\(.*, 0\))$/.test(s.backgroundColor)) return [{ ...seen, bg: el.closest(".sq-boards") ? "var(--surface-2)" : `${image} ${s.backgroundColor}`, r: s.borderRadius }];
  return deep ? [...el.children].flatMap((c) => panelsIn(c, s.overflow === "visible" ? room : seen, deep - 1)) : [];
}

/** The game on screen, and the one left on purpose: still on screen until the server answers, but never noted again. */
let onScreen: string | null = null;
let left: string | null = null;

/** Notes the page of the game on screen (`code`) for as long as it's called for: as the page goes away, and a second from now. */
export function keepingPage(code: string): () => void {
  onScreen = code;
  const keep = () => code !== left && keepPage(code);
  const hidden = () => document.hidden && keep();
  const soon = setTimeout(keep, 1000);
  addEventListener("pagehide", keep);
  document.addEventListener("visibilitychange", hidden);
  return () => {
    clearTimeout(soon);
    removeEventListener("pagehide", keep);
    document.removeEventListener("visibilitychange", hidden);
  };
}

/** Notes the page of the game on screen (`code`). With no board on it (a cut, a result), the last note stays. */
function keepPage(code: string): void {
  const squares = document.querySelector(".screen.game .board-row > .board-wrap .hb-container, .ac-board > .board-wrap .hb-container");
  // (Auto chess is in the front door's frame.)
  const main = squares?.closest(".gm-main, .fd-center");
  if (!main || !squares) return;
  const panels: Box[] = [];
  for (let el = squares.closest(".board-wrap")!; el !== main; el = el.parentElement!)
    for (const beside of el.parentElement!.children) if (beside !== el) panels.push(...panelsIn(beside, boxOf(beside)));
  const status = main.querySelector(".play-slot, .dk-text, .dv-status, .sq-status-row");
  const page: KeptPage = { code, at: Date.now(), win: win(), labels: !!main.closest(".gm-labels"), frame: main.closest(".gm-frame")?.getBoundingClientRect().width, board: boxOf(squares), colors: squares.closest("[data-board-colors]")?.getAttribute("data-board-colors") ?? undefined, status: status && boxOf(status), panels };
  try {
    localStorage.setItem(KEY, JSON.stringify(page));
  } catch {
    // No storage: the splash on the way back.
  }
}

/** Left on purpose (Resign, Leave): nothing to come back into, from the tap on. (The tower's floors share one code, and end at once.) */
export function forgetPage(): void {
  left = onScreen === TOWER_PAGE ? null : onScreen;
  try {
    localStorage.removeItem(KEY);
  } catch {
    // No storage.
  }
}

/** This device's note for a game it was in, or null: none, or gone so long before this page opened that the seat is lost (LEAVING.awayMs). */
export function keptPage(code: string | null | undefined): KeptPage | null {
  if (!code) return null;
  try {
    const page = JSON.parse(localStorage.getItem(KEY) ?? "null") as KeptPage | null;
    return page && page.code === code.toUpperCase() && performance.timeOrigin - page.at < LEAVING.awayMs ? page : null;
  } catch {
    return null;
  }
}
const at = ({ x, y, w, h, bg, r }: Box) => ({ left: `${x}px`, top: `${y}px`, width: `${w}px`, height: `${h}px`, ...(bg ? { background: bg, borderRadius: r } : {}) });

/** Whether its boxes can be drawn: noted in a window this size, and as light or dark. (Looked at again as the window's size changes.) */
function useFits(page: KeptPage | null): boolean {
  const redraw = useState(0)[1];
  useEffect(() => {
    const again = () => redraw((n) => n + 1);
    addEventListener("resize", again);
    return () => removeEventListener("resize", again);
  }, []);
  return page?.win === win();
}

/**
 * No answer for LEAVING.wayOutMs, from here or from the last word heard: so it says, with the way home, on a card over the page. The page
 * stays, and an answer still takes you in.
 */
export function WayOut({ onHome }: { onHome: () => void }) {
  const [late, setLate] = useState(false);
  useEffect(() => {
    const since = Date.now();
    let next: ReturnType<typeof setTimeout>;
    const look = () => {
      const left = Math.max(since, lastHeard()) + LEAVING.wayOutMs - Date.now();
      if (left <= 0) setLate(true);
      else next = setTimeout(look, left);
    };
    look();
    return () => clearTimeout(next);
  }, []);
  return late ? (
    <div class="mw-out" role="alert">
      <p>{t("notices.offline")}</p>
      <button type="button" class="btn btn-primary" onClick={onHome}>
        {t("common.home")}
      </button>
    </div>
  ) : null;
}

/** Coming back into a game: its own page in the match's frame, or the logo where that can't be drawn. `onHome`: the way out if nothing answers. */
export function BackPage({ page, nav, onHome }: { page: KeptPage; nav: FrontNav; onHome: () => void }) {
  return useFits(page) ? (
    <GameFrame nav={nav} width={page.frame}>
      <MatchWait page={page} onHome={onHome} />
    </GameFrame>
  ) : (
    <div class="fd-splash">
      <Logo />
      <WayOut onHome={onHome} />
    </div>
  );
}

function MatchWait({ page, onHome }: { page: KeptPage; onHome?: () => void }) {
  return (
    <div class="match-wait" data-labels={page.labels ? "1" : "0"}>
      {page.panels.map((p, i) => (
        <div key={i} class="mw-panel" style={at(p)} />
      ))}
      <div class="mw-board" data-board-colors={page.colors} style={at(page.board)} />
      <div class="mw-status" role="status" style={at(page.status ?? page.board)}>
        <span class={page.status ? undefined : "mw-on-board"}>{t("notices.connecting")}</span>
      </div>
      {onHome && (
        <div class="mw-status" style={at(page.board)}>
          <WayOut onHome={onHome} />
        </div>
      )}
    </div>
  );
}

/** The auto chess game this address goes back to (`/autochess?game=CODE`). */
export const autoChessCode = () => new URLSearchParams(location.search).get("game")?.toUpperCase() ?? null;

/** A game's own page if this device was in it, else what usually shows meanwhile. */
export function GameWait({ code, else: otherwise }: { code: string | null; else: JSX.Element }) {
  const page = keptPage(code);
  return useFits(page) && page ? <MatchWait page={page} /> : otherwise;
}
