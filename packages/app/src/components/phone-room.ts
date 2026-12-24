import { useLayoutEffect, useRef, type MutableRef } from "preact/hooks";
import { questsForYou } from "../quests.ts";

/** Two quest rows' room is kept from the start, so nothing moves as the quests come (with more, the button is a scroll away). */
const QUEST_ROWS = 2;
/** The room left under the button (px): the short phone's own gap. */
const FOOT_PX = 6;

export const pxOf = (e: Element, name: string) => parseFloat(getComputedStyle(e).getPropertyValue(name)) || 0;

/**
 * An end page's figures on a phone (Dec 24; Eric, Nov 25: "they can be bigger"): they give up room last, after the gaps, the coin strip and
 * the quests (end-screen.css), and only the px still missing. `fit(row, room)` draws them in `room` px of height, the most that leaves
 * `foot` (what must be whole on the screen) in the window, above the page's button if it isn't that button; `fit(row, null)` is their full
 * size, which this measures from. On a really small phone (650 px tall or less, Dec 6) the page's lowest button (Home) is whole too where they
 * needn't be smaller than their least for it.
 */
export function usePhoneRoom(foot: string, fit: (row: HTMLElement, room: number | null) => void, deps: readonly unknown[]): MutableRef<HTMLDivElement | null> {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const row = ref.current!;
    const screen = row.closest<HTMLElement>(".es-screen");
    const head = screen?.querySelector(".es-head");
    const rewards = row.closest(".es-rewards");
    if (!screen || !head || !rewards) return;
    const box = (e: Element) => e.getBoundingClientRect();
    const measure = () => {
      fit(row, null);
      const last = screen.querySelector(foot);
      if (innerWidth >= 900 || !last) return;
      const card = screen.querySelector(".es-quests");
      const rows = card && questsForYou() !== false ? pxOf(card, "padding-top") + pxOf(card, "padding-bottom") + QUEST_ROWS * pxOf(card, "grid-auto-rows") + (QUEST_ROWS - 1) * pxOf(card, "row-gap") : 0;
      const wait = card ? Math.max(0, rows - box(card).height) : 0;
      const under = last.closest(".actions") ? 0 : box(screen.querySelector(".actions")!).height + FOOT_PX;
      // (From the page's top: a short page is centered, and it may be scrolled.)
      const top = box(screen).top + scrollY + pxOf(screen, "padding-top");
      const past = (e: Element) => top + box(e).bottom - box(head).top + wait + (e === last ? under : 0) + FOOT_PX - innerHeight;
      const full = box(row).height;
      // (By its place: the buttons are drawn from the bottom up.)
      const button = [...screen.querySelectorAll(".actions .btn")].sort((a, b) => box(b).bottom - box(a).bottom)[0];
      for (const e of innerHeight <= 650 && button && !under ? [button, last] : [last]) {
        fit(row, null);
        fit(row, full - Math.max(0, past(e)));
        if (past(e) <= 1) return;
      }
    };
    measure();
    const ro = new ResizeObserver(measure);
    for (const e of [head, rewards]) ro.observe(e);
    addEventListener("resize", measure);
    return () => {
      ro.disconnect();
      removeEventListener("resize", measure);
    };
  }, deps);
  return ref;
}
