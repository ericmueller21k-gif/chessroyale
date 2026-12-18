/**
 * The sizes page's frames (Eric, Dec 13: "see every different screen size ... on a moment's notice"; docs/decisions/2026-12-13-sizes-page.md).
 *
 * A computer's browser can't make a frame a touch screen: every `(pointer: coarse)`, `(hover: none)` and `(any-hover: hover)` in the
 * stylesheets and in `matchMedia` answers for the computer's mouse, so a phone's frame would get a computer's layout. `?device=touch` makes
 * this window answer as a touch screen with no mouse: every media query that asks about the pointer or hover is rewritten to the touch
 * screen's answer (the stylesheets' rules as each sheet loads, and every `matchMedia` the code asks), and `screen` reads as the device's
 * (`&screen=1024x768`, else the window's own size). Everything else (the width, the height, the orientation) is the frame's own. So the
 * phone's layout and a sideways tablet's laptop frame (tablet-across.ts) come out exactly as on the device; the sizes page sizes the
 * sideways tablet's frame as the browser lays it out there (frame-size.ts).
 *
 * Only in a frame of the sizes page (which only an admin sees: SizesPage.tsx) and on the local dev server. It must hold before the first
 * layout, before the account is known, so it can't wait on the test switches' check: main.tsx imports this module first (before
 * tablet-across.ts, whose queries must be asked through it), and it imports nothing.
 */
/** The sizes page's address. */
export const SIZES_PATH = "/sizes";

/** This window is a frame of the sizes page (same site), or the local dev server. */
export function sizesFrame(): boolean {
  if (import.meta.env.DEV) return true;
  try {
    return window.parent !== window && window.parent.location.pathname === SIZES_PATH;
  } catch {
    return false;
  }
}

/** A media query feature that always holds, and one that never does (no frame is 0 px wide). */
const YES = "(min-width: 0px)";
const NO = "(max-width: 0px)";

/** Each pointer and hover feature, as a touch screen with no mouse answers it. */
const TOUCH_ANSWERS: [RegExp, string][] = [
  [/\(\s*pointer\s*:\s*coarse\s*\)/gi, YES],
  [/\(\s*pointer\s*:\s*(fine|none)\s*\)/gi, NO],
  [/\(\s*pointer\s*\)/gi, YES],
  [/\(\s*any-pointer\s*:\s*coarse\s*\)/gi, YES],
  [/\(\s*any-pointer\s*:\s*(fine|none)\s*\)/gi, NO],
  [/\(\s*any-pointer\s*\)/gi, YES],
  [/\(\s*hover\s*:\s*none\s*\)/gi, YES],
  [/\(\s*hover\s*:\s*hover\s*\)/gi, NO],
  [/\(\s*hover\s*\)/gi, NO],
  [/\(\s*any-hover\s*:\s*none\s*\)/gi, YES],
  [/\(\s*any-hover\s*:\s*hover\s*\)/gi, NO],
  [/\(\s*any-hover\s*\)/gi, NO],
];

/** A media query list as a touch screen with no mouse answers it (anything else in it as it was). */
export function touchQuery(q: string): string {
  let out = q;
  for (const [re, to] of TOUCH_ANSWERS) out = out.replace(re, to);
  return out;
}

/** `&screen=WxH`: the device's screen (CSS px). */
export function screenAsked(v: string | null): { w: number; h: number } | null {
  const m = v?.match(/^(\d{2,5})x(\d{2,5})$/);
  return m ? { w: Number(m[1]), h: Number(m[2]) } : null;
}

/** Rewrites one sheet's media rules (and those nested in other rules); a sheet another site serves can't be read, and is left. */
function rewriteSheet(sheet: CSSStyleSheet) {
  let rules: CSSRuleList;
  try {
    rules = sheet.cssRules;
  } catch {
    return;
  }
  const walk = (list: CSSRuleList) => {
    for (const r of Array.from(list)) {
      if (r instanceof CSSMediaRule) {
        const to = touchQuery(r.media.mediaText);
        if (to !== r.media.mediaText) r.media.mediaText = to;
      }
      if (r instanceof CSSImportRule && r.styleSheet) rewriteSheet(r.styleSheet);
      const inner = (r as CSSGroupingRule).cssRules;
      if (inner) walk(inner);
    }
  };
  walk(rules);
}

/** Every sheet on the page now. */
function rewriteAll() {
  for (const s of Array.from(document.styleSheets)) rewriteSheet(s);
  // (A stylesheet still loading: its rules once it has.)
  for (const l of Array.from(document.querySelectorAll<HTMLLinkElement>('link[rel="stylesheet"]'))) if (!l.sheet) l.addEventListener("load", rewriteAll, { once: true });
  for (const el of Array.from(document.querySelectorAll<HTMLLinkElement | HTMLStyleElement>("link[media], style[media]"))) {
    const to = touchQuery(el.media);
    if (to !== el.media) el.media = to;
  }
}

/** `?device=touch`, as the page opens: this window answers as a touch screen from now on. Once (main.tsx, before anything is laid out). */
export function watchDeviceTouch(): void {
  if (typeof document === "undefined" || !sizesFrame()) return;
  const q = new URLSearchParams(location.search);
  if (q.get("device") !== "touch") return;
  const real = window.matchMedia.bind(window);
  window.matchMedia = (query: string) => real(touchQuery(query));
  const asked = screenAsked(q.get("screen"));
  for (const [k, side] of [["width", "w"], ["height", "h"], ["availWidth", "w"], ["availHeight", "h"]] as const)
    Object.defineProperty(screen, k, { configurable: true, get: () => (asked ? asked[side] : side === "w" ? innerWidth : innerHeight) });
  rewriteAll();
  // (A sheet that comes later: a lazy screen's, or the dev server's style tags. A link's rules can be read once it has loaded.)
  new MutationObserver((changes) => {
    for (const c of changes)
      for (const n of Array.from(c.addedNodes)) {
        if (n instanceof HTMLLinkElement) n.addEventListener("load", rewriteAll, { once: true });
        else if (n instanceof HTMLStyleElement || (n.nodeType === Node.TEXT_NODE && n.parentElement instanceof HTMLStyleElement)) rewriteAll();
      }
  }).observe(document.documentElement, { childList: true, subtree: true });
  document.documentElement.classList.add("device-touch");
}

// Before anything else is laid out (main.tsx imports this first).
watchDeviceTouch();
