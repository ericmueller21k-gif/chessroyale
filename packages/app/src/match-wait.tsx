import { LEAVING } from "@chessroyale/core";
import { t } from "./i18n/index.ts";

/**
 * Coming back into an online game (a reload, the app opened again: a 50 v 50, a raid, Squads, a 1 v 1): the game's own page from the first
 * frame, before its code and the server's answer are in (Dec 24; docs/decisions/2026-12-24-back-into-a-match.md). As the page goes away
 * (App.tsx) this device notes where the board and the panels round it stood; `MatchWait` draws them there, the board empty, so nothing
 * moves as the game arrives. The note also says that the game had begun, so its queue is never shown on the way back.
 */
interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
  /** The panel's own color and corners, as it was drawn. */
  bg?: string;
  r?: string;
}
export interface KeptPage {
  code: string;
  at: number;
  /** The window it was drawn in: in another one its boxes stand elsewhere, so they aren't drawn. */
  win: string;
  /** A computer's side menu showed its labels (FrontMenu.tsx useMenuLabels). */
  labels: boolean;
  board: Box;
  /** Where the game says "Reconnecting…" and whose move it is: "Connecting…" shows there. */
  status: Box | null;
  panels: Box[];
}

const KEY = "brc.matchPage";
const win = () => `${innerWidth}x${innerHeight}`;
const boxOf = (el: Element): Box => {
  const r = el.getBoundingClientRect();
  return { x: r.x, y: r.y, w: r.width, h: r.height };
};

/** The panels in `el`: itself if it has a color of its own, else the ones inside it. What floats over the page (a boss, a menu) isn't one. */
function panelsIn(el: Element, deep = 3): Box[] {
  const b = boxOf(el);
  const s = getComputedStyle(el);
  if (!b.w || !b.h || s.visibility === "hidden" || s.position === "absolute" || s.position === "fixed") return [];
  if (!/^(transparent|rgba\(.*, 0\))$/.test(s.backgroundColor)) return [{ ...b, bg: s.backgroundColor, r: s.borderRadius }];
  return deep ? [...el.children].flatMap((c) => panelsIn(c, deep - 1)) : [];
}

/** Notes the page of the game on screen (`code`). With no board on it (a cut, a result), the last note stays. */
export function keepPage(code: string): void {
  const main = document.querySelector(".gm-main");
  const squares = main?.querySelector(".screen.game .board-row > .board-wrap .hb-container");
  if (!main || !squares) return;
  const panels: Box[] = [];
  for (let el = squares.closest(".board-wrap")!; el !== main; el = el.parentElement!)
    for (const beside of el.parentElement!.children) if (beside !== el) panels.push(...panelsIn(beside));
  const status = main.querySelector(".play-slot, .dk-text, .dv-status, .sq-status-row");
  const page: KeptPage = { code, at: Date.now(), win: win(), labels: !!main.closest(".gm-labels"), board: boxOf(squares), status: status && boxOf(status), panels };
  try {
    localStorage.setItem(KEY, JSON.stringify(page));
  } catch {
    // No storage: the splash on the way back.
  }
}

/** This device's note for a game it was in, or null: none, or gone so long that the seat is lost (LEAVING.awayMs). */
export function keptPage(code: string | null | undefined): KeptPage | null {
  try {
    const page = JSON.parse(localStorage.getItem(KEY) ?? "null") as KeptPage | null;
    return page && page.code === code?.toUpperCase() && Date.now() - page.at < LEAVING.awayMs ? page : null;
  } catch {
    return null;
  }
}
/** Its boxes are this window's (the same size as it was drawn in). */
export const pageFits = (page: KeptPage) => page.win === win();

const at = ({ x, y, w, h, bg, r }: Box) => ({ left: `${x}px`, top: `${y}px`, width: `${w}px`, height: `${h}px`, ...(bg ? { backgroundColor: bg, borderRadius: r } : {}) });

export function MatchWait({ page }: { page: KeptPage }) {
  return (
    <div class="match-wait" data-labels={page.labels ? "1" : "0"}>
      {page.panels.map((p, i) => (
        <div key={i} class="mw-panel" style={at(p)} />
      ))}
      <div class="mw-board" style={at(page.board)} />
      <div class="mw-status" role="status" style={at(page.status ?? page.board)}>
        {t("notices.connecting")}
      </div>
    </div>
  );
}
