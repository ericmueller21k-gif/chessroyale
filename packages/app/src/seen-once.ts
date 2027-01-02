import { useEffect, useLayoutEffect, useReducer, useRef, useState } from "preact/hooks";
import { FRONT_DOOR } from "@chessroyale/core";
import { account } from "./account.ts";

/**
 * An information pop-up shows once (Eric, Jan 1; docs/decisions/2027-01-02-seen-once.md). It's seen for good once you close it, or once it
 * has been on the screen for FRONT_DOOR.noticeSeenMs. Nothing closes by itself: it stays where it is until its X, and the next time its
 * screen is drawn (a reload, another screen and back) it isn't there.
 *
 * What's seen is the event, never the words: each notice's id names what happened ("leave:1v1:<when>"). This device keeps
 * them by account, the newest KEEP. A notice whose server keeps its own mark (points back, the Welcome Crate) tells the server instead.
 */

export const SEEN_ONCE_KEY = "hunchess.seenOnce";
const KEEP = 60;
/** How often a notice on its way to being seen is looked for on the screen. */
export const LOOK_MS = 250;

/** The start of an id that's never seen by itself: an error, a refusal, or a prize still to be opened, which stays until its X. */
export const STAYS = "stays:";

/** An id for something that just happened and that a reload forgets by itself (a match closed under you): only this page need remember it. */
const NOW = "now:";
let events = 0;
export const newEvent = (): string => `${NOW}${++events}`;

/** What this page has seen: those, and every other for a browser that keeps nothing. */
const here = new Set<string>();
const mine = (id: string): string => (id.startsWith(NOW) ? id : `${account().profile?.user.id ?? ""} ${id}`);

function stored(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(SEEN_ONCE_KEY) ?? "[]") as unknown;
    return Array.isArray(v) ? v.filter((x) => typeof x === "string") : [];
  } catch {
    return [];
  }
}

export const wasSeen = (id: string): boolean => !id.startsWith(STAYS) && (here.has(mine(id)) || stored().includes(mine(id)));

export function markSeen(id: string): void {
  if (id.startsWith(STAYS)) return;
  here.add(mine(id));
  if (id.startsWith(NOW)) return;
  try {
    localStorage.setItem(SEEN_ONCE_KEY, JSON.stringify([...stored().filter((x) => x !== mine(id)), mine(id)].slice(-KEEP)));
  } catch {
    // (No storage: this page load remembers it.)
  }
}

/** Whether a person could see it now: the page in view, and nothing over its middle (a loading card, a tour, another sheet). */
export function inSight(el: Element | null): boolean {
  if (!el || document.visibilityState !== "visible") return false;
  const r = el.getBoundingClientRect();
  const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
  return !!top && el.contains(top);
}

/** Calls `done` once `visible` has held for `ms` in all. Answers its stop: stopped sooner, the count is dropped. */
export function afterSeenFor(visible: () => boolean, done: () => void, ms = FRONT_DOOR.noticeSeenMs): () => void {
  let left = ms;
  const timer = setInterval(() => {
    if (!visible() || (left -= LOOK_MS) > 0) return;
    clearInterval(timer);
    done();
  }, LOOK_MS);
  return () => clearInterval(timer);
}

/** Which of `ids` (the first matters most) shows: the first not seen yet, or the one that was seen while up (`kept`), which stays. */
export const pickNotice = (ids: readonly string[], kept: string | null, seen: (id: string) => boolean = wasSeen): string | null =>
  ids.find((id) => id === kept || !seen(id)) ?? kept;

/**
 * The notice up now, of those due (`ids`, the first matters most). Put `box` on its element, and call `close` from its X, OK and Escape.
 * `screen`: where it's drawn; as that changes, a notice already seen goes. `tell`: the server keeps this one's mark, so it's told in place
 * of this device, and `ids` no longer has it once it knows (the caller keeps the words it's showing).
 */
export function useSeenOnce(ids: readonly string[], screen: unknown = null, tell?: (id: string) => void) {
  const el = useRef<HTMLElement | null>(null);
  const [box] = useState(() => (e: HTMLElement | null) => void (el.current = e));
  const [kept, keep] = useState<{ id: string; screen: unknown } | null>(null);
  const [, redraw] = useReducer((n: number, _: void) => n + 1, 0);
  const held = kept?.screen === screen ? (kept?.id ?? null) : null;
  const up = pickNotice(ids, held, tell ? () => false : wasSeen);
  const mark = useRef(markSeen);
  mark.current = tell ?? markSeen;
  useLayoutEffect(() => () => keep(null), [screen]);
  useEffect(() => {
    if (up === null || up === held || up.startsWith(STAYS)) return;
    return afterSeenFor(
      () => inSight(el.current),
      () => {
        keep({ id: up, screen });
        mark.current(up);
      },
    );
  }, [up, held, screen]);
  const close = () => {
    if (up !== null && up !== held) mark.current(up);
    keep(null);
    redraw();
  };
  return { up, box, close };
}
