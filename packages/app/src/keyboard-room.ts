import { useEffect } from "preact/hooks";
import type { RefObject } from "preact";

/** The phone keyboard takes at least this much of the screen (px): less is a browser's own bar coming or going. */
const KEYBOARD = 120;
/** The room kept round the field and its button (px), and how long the screen has to stay the same before the form moves (ms). */
const ROOM = 8;
const SETTLE = 120;

/** What scrolls round an element: a box of its own, else the page; null for a card over the page, which never scrolls the page behind it. */
export function roomRound(el: Element): Element | null {
  for (let at: Element | null = el; at; at = at.parentElement) {
    const css = getComputedStyle(at);
    if (at.scrollHeight > at.clientHeight && /auto|scroll/.test(css.overflowY)) return at;
    if (css.position === "fixed") return null;
  }
  return document.scrollingElement;
}

/**
 * Keeps the main button of a form or a card in view with the field being filled as the phone's keyboard opens (Dec 24), and as another
 * field is tapped while it's open; never while someone is typing. What's round it scrolls as far as it can, and the box itself goes up by
 * the rest until the keyboard closes (a card over the page has nothing to scroll). The field stays in view where both don't fit.
 */
export function useKeyboardRoom(form: RefObject<HTMLElement>): void {
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    let tall = vv.height;
    let wide = vv.width;
    let open = false;
    let typed = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    /** How far the box is up (px). */
    let up = 0;
    const lift = (to: number) => {
      up = to;
      if (form.current) form.current.style.translate = to ? `0 ${-to}px` : "";
    };
    const show = () => {
      const field = document.activeElement;
      const button = form.current?.querySelector('button[type="submit"], .fd-btn.primary');
      if (typed || !button || !(field instanceof HTMLInputElement) || !form.current!.contains(field)) return;
      const under = button.getBoundingClientRect().bottom + ROOM - (vv.offsetTop + vv.height);
      const over = field.getBoundingClientRect().top - ROOM - vv.offsetTop;
      let by = over < 0 ? over : Math.max(0, Math.min(under, over));
      if (!by) return;
      if (by < 0) {
        const down = Math.min(up, -by);
        lift(up - down);
        by += down;
      }
      const was = field.getBoundingClientRect().top;
      roomRound(form.current!)?.scrollBy({ top: by, behavior: "instant" });
      const left = by - (was - field.getBoundingClientRect().top);
      if (by > 0 && left > 0.5) lift(up + left);
    };
    const resized = () => {
      // (Turned over: its own height from now on.)
      if (vv.width !== wide) [tall, wide] = [vv.height, vv.width];
      tall = Math.max(tall, vv.height);
      const is = tall - vv.height > KEYBOARD;
      if (is && !open) typed = false;
      if (is !== open) clearTimeout(timer);
      if (is && !open) timer = setTimeout(show, SETTLE);
      if (!is && open) lift(0);
      open = is;
    };
    const typing = () => void (typed = true);
    const moved = () => {
      if (!open) return;
      typed = false;
      clearTimeout(timer);
      timer = setTimeout(show, SETTLE);
    };
    const el = form.current;
    vv.addEventListener("resize", resized);
    el?.addEventListener("input", typing);
    el?.addEventListener("focusin", moved);
    return () => {
      clearTimeout(timer);
      vv.removeEventListener("resize", resized);
      el?.removeEventListener("input", typing);
      el?.removeEventListener("focusin", moved);
    };
  }, []);
}
