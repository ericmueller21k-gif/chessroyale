import { useEffect } from "preact/hooks";
import type { RefObject } from "preact";

/** The phone keyboard takes at least this much of the screen (px): less is a browser's own bar coming or going. */
const KEYBOARD = 120;
/** The room kept round the field and its button (px), and how long the screen has to stay the same before the form moves (ms). */
const ROOM = 8;
const SETTLE = 120;

/**
 * Keeps a form's main button (its submit button) in view with the field being filled as the phone's keyboard opens (Dec 24): the page
 * scrolls once each time it opens, never while someone is typing. The field stays in view where both don't fit.
 */
export function useKeyboardRoom(form: RefObject<HTMLFormElement>): void {
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    let tall = vv.height;
    let wide = vv.width;
    let open = false;
    let typed = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const show = () => {
      const field = document.activeElement;
      const button = form.current?.querySelector('button[type="submit"]');
      if (typed || !button || !(field instanceof HTMLInputElement) || !form.current!.contains(field)) return;
      const under = button.getBoundingClientRect().bottom + ROOM - (vv.offsetTop + vv.height);
      const over = field.getBoundingClientRect().top - ROOM - vv.offsetTop;
      const by = over < 0 ? over : Math.min(under, over);
      if (by === 0 || (by > 0 ? under <= 0 : false)) return;
      let at: Element | null = form.current;
      while (at && !(at.scrollHeight > at.clientHeight && /auto|scroll/.test(getComputedStyle(at).overflowY))) at = at.parentElement;
      (at ?? document.scrollingElement)?.scrollBy({ top: by });
    };
    const resized = () => {
      // (Turned over: its own height from now on.)
      if (vv.width !== wide) [tall, wide] = [vv.height, vv.width];
      tall = Math.max(tall, vv.height);
      const is = tall - vv.height > KEYBOARD;
      if (is && !open) typed = false;
      if (is !== open) clearTimeout(timer);
      if (is && !open) timer = setTimeout(show, SETTLE);
      open = is;
    };
    const typing = () => void (typed = true);
    const el = form.current;
    vv.addEventListener("resize", resized);
    el?.addEventListener("input", typing);
    return () => {
      clearTimeout(timer);
      vv.removeEventListener("resize", resized);
      el?.removeEventListener("input", typing);
    };
  }, []);
}
