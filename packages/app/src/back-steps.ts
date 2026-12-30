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
/**
 * What's open with a step of its own, the one on top last: its close, for the back gesture, whether it's an inner view (`useInnerStep`), and
 * `take` while its step waits for another's to land. */
const open: { close: () => void; inner: boolean; take?: () => void }[] = [];

/**
 * A screen's top Back (`BackButton`), first thing (Eric, Dec 21: "This back button should always go one screen back"): an inner view
 * open on top (a crate's page over the Crates list) closes, as the back gesture would close it, and nothing else moves. False: none.
 */
export function closeInner(): boolean {
  const top = open.at(-1);
  if (!top?.inner) return false;
  top.close();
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
    // (Windows opened meanwhile take their steps now.)
    if (!skip) for (const w of open) w.take?.();
    return true;
  }
  if (held) {
    // (The step it took is put back, whichever it was: whatever is open over the tutorial still has its own to close with.)
    history.pushState({ ...((history.state as object | null) ?? {}), [STEP]: true }, "", location.href);
    held();
    return true;
  }
  const top = open.pop();
  top?.close();
  return !!top;
}

/** The browser's list of the page's own steps (Chrome, Safari 26.2, Firefox 147), without those a frame in it added. TypeScript has no types for it yet. */
type OwnSteps = { currentEntry: { key: string } | null; entries(): { key: string }[]; traverseTo(key: string): { committed: Promise<unknown>; finished: Promise<unknown> } };
const ownSteps = () => (window as unknown as { navigation?: OwnSteps }).navigation;

const ours = () => !!(history.state as Record<string, unknown> | null)?.[STEP];

/**
 * A layer's or a pop-up's own step in the history: pushed as it shows (the address stays), the back gesture closes it, and closed any
 * other way (its Back, Escape, its screen moving on) its step goes too. Every page layer's, and home's Quests and Chat pop-ups'
 * (`BackStep`; Dec 3, docs/decisions/2026-12-03-history-steps.md). A front-door page's step is front-steps.ts's: it carries its page.
 * `frames`: a window holding another site's frame (Stripe's form), which adds a step each time it goes to a new page (a bank's check).
 * They stay in the history after the frame is gone, so closing goes straight to the step under the window, or each would take a Back that
 * does nothing. A browser that can't goes back one step as ever: those Backs do nothing there, and none leaves the site (Dec 30).
 */
export function useBackStep(onClose: () => void, isInner = false, frames = false) {
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  // (A layout effect, as every pop-up's: its step is there in the commit that shows it. LESSONS.md, Nov 11.)
  useLayoutEffect(() => {
    let onPage = false;
    let steps = 0;
    let under: string | undefined;
    const mine: (typeof open)[number] = { close: () => closeRef.current(), inner: isInner };
    mine.take = () => {
      mine.take = undefined;
      under = frames ? ownSteps()?.currentEntry?.key : undefined;
      onPage = !!(history.state as { front?: unknown } | null)?.front;
      history.pushState({ ...((history.state as object | null) ?? {}), [STEP]: true }, "", location.href);
      steps = history.length;
    };
    // (Another window's step still on its way back, a menu's as its Report opens: this one's waits for it to land. Pushed before, the browser
    // took back both, and Back left the page. Dec 30.)
    if (!skip) mine.take();
    open.push(mine);
    return () => {
      // (Closed by the back gesture: that took it off the list, and its step, already.)
      const at = open.indexOf(mine);
      if (at < 0) return;
      // (Only its own: the ones over and under it, whichever closes first, keep theirs.)
      open.splice(at, 1);
      if (mine.take) return;
      // (Closed by its Back, Escape or its screen moving on: its step goes too.)
      if (ours()) {
        skip++;
        if (under && ownSteps()!.entries().some((e) => e.key === under)) {
          // (Another step taken before it lands ends its promises with an error nobody needs.)
          const to = ownSteps()!.traverseTo(under);
          for (const p of [to.committed, to.finished]) p.catch(() => undefined);
        } else history.back();
        return;
      }
      // (A game started from it, and wrote its own address over our step: the game moves to the step under it, or one Back would do
      // nothing later. A page or a game that took the step over a page, front-steps.ts `syncStep` and `screenStep`, keeps it.)
      const [state, url] = [history.state as { front?: unknown; under?: unknown } | null, location.href];
      if (state?.front || (onPage && state?.under) || history.length !== steps) return;
      carried = () => history.replaceState(state, "", url);
      skip++;
      history.back();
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

/** What the step just gone back to takes over from the one above it (`useBackStep`). */
let carried: (() => void) | null = null;

/** A tutorial's: while one is open every back gesture is its own, whatever is open over it (a pop-up its script opened stays). */
let held: (() => void) | null = null;
export function BackHeld({ onBack }: { onBack: () => void }) {
  const ref = useRef(onBack);
  ref.current = onBack;
  useBackStep(() => ref.current());
  useLayoutEffect(() => {
    held = () => ref.current();
    return () => void (held = null);
  }, []);
  return null;
}

/** A pop-up's step for a pop-up that isn't a page layer (home's Quests and Chat): drawn beside it, nothing on screen. */
export function BackStep({ onClose }: { onClose: () => void }) {
  useBackStep(onClose);
  return null;
}

/** A queue's own Back, while its screen is up (`useQueueBack`). */
let queueOut: (() => (() => void) | null) | null = null;

/** The back gesture in a queue is its screen's own Back (Dec 30). `go` null: greyed or not a queue, so nothing moves. */
export function useQueueBack(go: (() => void) | null): void {
  const ref = useRef(go);
  ref.current = go;
  useLayoutEffect(() => {
    const mine = () => ref.current;
    queueOut = mine;
    return () => void (queueOut === mine && (queueOut = null));
  }, []);
}

/** App.tsx's popstate, in a queue: takes its own Back. False: no queue, or its Back is greyed. */
export function queueBack(): boolean {
  const go = queueOut?.();
  go?.();
  return !!go;
}

/** The closes of what's open on top of Chess Town, the dungeon or a game, the topmost last (`OnTop`). */
const onTop: (() => void)[] = [];

/**
 * A question or a window over Chess Town or the dungeon, drawn inside it (nothing on screen): the back gesture is its Cancel or its Close,
 * and nothing under it moves (Dec 22). It has no history step of its own: the town's step is taken and put back (App.tsx's popstate).
 * No tutorial opens over it by itself. `game`: a window over a game (the gear, the moves, the chat; Dec 30), which holds no tutorial.
 */
export function OnTop({ close, game }: { close: () => void; game?: boolean }) {
  const ref = useRef(close);
  ref.current = close;
  useLayoutEffect(() => {
    const mine = () => ref.current();
    onTop.push(mine);
    const release = game ? undefined : holdTutorials();
    return () => {
      onTop.splice(onTop.indexOf(mine), 1);
      release?.();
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
