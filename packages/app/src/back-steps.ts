import { useLayoutEffect, useRef } from "preact/hooks";
import { holdTutorials } from "./tutorial/open.ts";

/**
 * The history steps of what isn't a page (Nov 22, Dec 3, Dec 21): a page layer's, a pop-up's (home's Quests and Chat) and an inner
 * view's (a crate's page). Its own module, light (no screens), so a screen can use it: PageLayer.tsx re-exports it.
 */

/** The layer's history step: the state it pushes carries this (and whatever the step under it carried: the town's `townStep`). */
const STEP = "pageLayer";
/** Pops of our own step to let pass (a close by Back or Escape, or the layer going with its screen, goes back itself). */
let skip = 0;
/** The open layer's close, for the back gesture. */
let active: (() => void) | null = null;
/** The closes of open inner views (`useInnerStep`), not page layers or pop-ups. */
const inner = new WeakSet<() => void>();
/** The top step's close when it's an inner view's (null: none, or a layer or pop-up is over it). */
let innerTop: (() => void) | null = null;
/** The top step changes: a screen's top Back closes it first when it's an inner view's (`closeInner`). */
const setActive = (close: (() => void) | null) => {
  active = close;
  innerTop = close && inner.has(close) ? close : null;
};

/**
 * A screen's top Back (`BackButton`), first thing (Eric, Dec 21: "This back button should always go one screen back"): an inner view
 * open on top (a crate's page over the Crates list) closes, as the back gesture would close it, and nothing else moves. False: none.
 */
export function closeInner(): boolean {
  if (!innerTop) return false;
  innerTop();
  return true;
}

/**
 * The app's popstate (App.tsx) asks this first: true when the pop was the layer's (the back gesture closing it, or the layer's own
 * `history.back()`), so nothing else acts on it.
 */
export function layerTakesPop(): boolean {
  if (skip > 0) {
    skip--;
    carried?.();
    carried = null;
    return true;
  }
  if (held) {
    // (The step it took is put back, whichever it was: whatever is open over the tutorial still has its own to close with.)
    history.pushState({ ...((history.state as object | null) ?? {}), [STEP]: true }, "", location.href);
    held();
    return true;
  }
  if (!active) return false;
  const close = active;
  setActive(null);
  close();
  return true;
}

const ours = () => !!(history.state as Record<string, unknown> | null)?.[STEP];

/**
 * A layer's or a pop-up's own step in the history: pushed as it shows (the address stays), the back gesture closes it, and closed any
 * other way (its Back, Escape, its screen moving on) its step goes too. Every page layer's, and home's Quests and Chat pop-ups'
 * (`BackStep`; Dec 3, docs/decisions/2026-12-03-history-steps.md). A front-door page's step is front-steps.ts's: it carries its page.
 */
export function useBackStep(onClose: () => void, isInner = false) {
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  // (A layout effect, as every pop-up's: its step is there in the commit that shows it. LESSONS.md, Nov 11.)
  useLayoutEffect(() => {
    history.pushState({ ...((history.state as object | null) ?? {}), [STEP]: true }, "", location.href);
    const mine = () => closeRef.current();
    if (isInner) inner.add(mine);
    // (A layer over a layer (the coin pop-up over the inventory): closing it gives the back gesture back to the one under it.)
    const under = active;
    setActive(mine);
    return () => {
      if (active === mine || active === null) setActive(under);
      // (Closed by its Back, Escape or its screen moving on: its step goes too. Closed by the back gesture: that took it already.)
      if (ours()) {
        skip++;
        history.back();
      }
    };
  }, []);
}

/**
 * An inner view's step (Eric, Dec 21: "This back button should always go one screen back"): a view opened inside a screen that takes its
 * place (a crate's page from the Crates list, Friends' sent-and-blocked page) is a screen of its own. The back gesture closes it, and so
 * does the screen's top Back (`BackButton`, `closeInner`), before the screen itself goes back a step.
 * docs/decisions/2026-12-21-back-one-step.md.
 */
export function useInnerStep(onClose: () => void) {
  useBackStep(onClose, true);
}

/** What the step just gone back to takes over from the one above it (`BackHeld`). */
let carried: (() => void) | null = null;

/** A tutorial's: while one is open every back gesture is its own, whatever is open over it (a pop-up its script opened stays). */
let held: (() => void) | null = null;
export function BackHeld({ onBack }: { onBack: () => void }) {
  const ref = useRef(onBack);
  ref.current = onBack;
  useBackStep(() => ref.current());
  useLayoutEffect(() => {
    held = () => ref.current();
    const steps = history.length;
    return () => {
      held = null;
      // (A match closed it, and wrote its own address over our step: the match moves to the step under it, or one Back would do nothing.)
      if (ours() || history.length !== steps) return;
      const [state, url] = [history.state as unknown, location.href];
      carried = () => history.replaceState(state, "", url);
      skip++;
      history.back();
    };
  }, []);
  return null;
}

/** A pop-up's step for a pop-up that isn't a page layer (home's Quests and Chat): drawn beside it, nothing on screen. */
export function BackStep({ onClose }: { onClose: () => void }) {
  useBackStep(onClose);
  return null;
}

/** The closes of what's open on top of Chess Town or the dungeon, the topmost last (`OnTop`). */
const onTop: (() => void)[] = [];

/**
 * A question or a window over Chess Town or the dungeon, drawn inside it (nothing on screen): the back gesture is its Cancel or its Close,
 * and nothing under it moves (Dec 22). It has no history step of its own: the town's step is taken and put back (App.tsx's popstate).
 * No tutorial opens over it by itself.
 */
export function OnTop({ close }: { close: () => void }) {
  const ref = useRef(close);
  ref.current = close;
  useLayoutEffect(() => {
    const mine = () => ref.current();
    onTop.push(mine);
    const release = holdTutorials();
    return () => {
      onTop.splice(onTop.indexOf(mine), 1);
      release();
    };
  }, []);
  return null;
}

/** Closes the topmost of them. False: none is open. */
export function closeOnTop(): boolean {
  const close = onTop.at(-1);
  close?.();
  return !!close;
}
