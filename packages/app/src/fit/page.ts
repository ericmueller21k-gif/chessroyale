import KEY_SIZES from "../sizes/key-sizes.json" with { type: "json" };
import { fitSize, type Fit } from "./fit-size.ts";

/**
 * A proof (Dec 29), off for everyone: `?fit=1` on the dev server (or a build made with VITE_FIT=1) puts the game in a frame of exactly a real size (fit-size.ts), scaled as
 * one piece in the middle of the window, blank around it. Inside the frame every media query, `vw`, `innerWidth` and tap reads the real
 * size, so no layout knows. Not on a phone. start.ts asks this before the game loads.
 *
 * The scale: CSS `zoom` where a frame passes it on inside (Chrome: the frame's `devicePixelRatio` includes it, so canvases and letters are
 * drawn at the size they're shown), else a transform and the frame's `devicePixelRatio` corrected here. A touch screen's page is scaled by
 * the viewport tag, as tablet-across.ts does. `?fit=transform` forces the second way, to compare.
 */
const ID = "fit";
const KEY = "hunchess.fit";
/** The blank around the game: the page's own ground (theme.ts, THEME_COLOR). */
const BLANK = { light: "#f4f2ee", dark: "#14161b" };

/** This window is the game inside the frame. */
export const inFrame = (): boolean => window !== window.top && window.frameElement?.id === ID;

function asked(): string | null {
  if (!import.meta.env.DEV && import.meta.env.VITE_FIT !== "1") return null;
  const q = new URLSearchParams(location.search).get("fit");
  if (q !== null) sessionStorage.setItem(KEY, q);
  return sessionStorage.getItem(KEY);
}

const touch = () => matchMedia("(pointer: coarse) and (hover: none)").matches;

/** This window's own size: a touch screen's is its screen's (its page may be laid out at another width already, tablet-across.ts). */
function windowSize(): [number, number] {
  if (!touch()) return [innerWidth, innerHeight];
  const [long, short] = [Math.max(screen.width, screen.height), Math.min(screen.width, screen.height)];
  return innerWidth > innerHeight ? [long, short] : [short, long];
}

/**
 * This window opens in the frame: the switch is on, it's the page itself, not a phone, and not already a real size (those never get the
 * frame: the page is as it is today). Asked once, as the page opens: moving a running game into a frame would load it again.
 */
export function framesHere(): boolean {
  if (window !== window.top || location.pathname === "/sizes") return false;
  const on = asked();
  if (!on || on === "0" || (touch() && Math.min(screen.width, screen.height) < 600)) return false;
  const [w, h] = windowSize();
  return !KEY_SIZES.some((k) => k.width === w && k.height === h);
}

/** The page becomes the frame's holder: nothing of the game runs in it. */
export function openFrame(): void {
  const root = document.documentElement;
  const meta = document.querySelector('meta[name="viewport"]');
  document.body.replaceChildren();
  const f = document.createElement("iframe");
  f.id = ID;
  f.title = "HunChess";
  f.allow = "autoplay; clipboard-write; fullscreen; screen-wake-lock; web-share";
  f.style.cssText = "position:fixed;border:0;transform-origin:0 0;width:100px;height:100px;zoom:2";
  document.body.append(f);
  const zooms = asked() !== "transform" && Math.abs((f.contentWindow?.devicePixelRatio ?? 0) / devicePixelRatio - 2) < 0.01;

  let shown: Fit | null = null;
  const place = () => {
    const [w, h] = windowSize();
    shown = fitSize(w, h, touch(), shown?.name ?? null);
    let k = shown.scale;
    let [pw, ph] = [w, h];
    if (touch()) {
      // The browser scales the page: laid out as wide as leaves the frame its own size.
      [pw, ph, k] = [Math.round(w / k), Math.round(h / k), 1];
      const v = `width=${pw}, user-scalable=no, viewport-fit=cover`;
      if (meta?.getAttribute("content") !== v) meta?.setAttribute("content", v);
    }
    const whole = (n: number) => Math.round(n * devicePixelRatio) / devicePixelRatio;
    const [x, y] = [whole((pw - shown.width * k) / 2), whole((ph - shown.height * k) / 2)];
    const how = zooms ? `zoom:${k};left:${x / k}px;top:${y / k}px` : `transform:scale(${k});left:${x}px;top:${y}px`;
    f.style.cssText = `position:fixed;border:0;transform-origin:0 0;width:${shown.width}px;height:${shown.height}px;${k === 1 ? `left:${x}px;top:${y}px` : how}`;
    f.dataset.scale = String(zooms ? 1 : k);
    f.dataset.size = shown.name;
  };
  place();
  addEventListener("resize", place);

  // The blank follows the game's theme.
  const paint = () => {
    const t = f.contentDocument?.documentElement?.dataset.theme === "dark" ? "dark" : "light";
    root.dataset.theme = t;
    root.style.background = document.body.style.background = BLANK[t];
  };
  f.addEventListener("load", () => {
    paint();
    const d = f.contentDocument;
    if (d) new MutationObserver(paint).observe(d.documentElement, { attributeFilter: ["data-theme"] });
    document.title = d?.title || document.title;
    f.contentWindow?.focus();
  });
  root.style.overflow = "hidden";
  root.style.background = document.body.style.background = BLANK[root.dataset.theme === "light" ? "light" : "dark"];

  // The keys stay the game's: a press on the blank takes no focus (it would count as looking away, lookaway.ts), and the wheel scrolls the game.
  document.addEventListener("mousedown", (e) => e.preventDefault());
  addEventListener("focus", () => f.contentWindow?.focus());
  addEventListener("wheel", (e) => f.contentWindow?.scrollBy(0, e.deltaY), { passive: true });

  f.src = location.href;
}

/**
 * Inside the frame, before the game loads: Back, the address and the links are the page's own. The history is kept by the page (its entries
 * survive a reload, as today), and the frame's address follows it.
 */
export function joinPage(): void {
  const page = window.top!;
  const own = history.replaceState.bind(history);
  if (page.location.href === location.href) own(page.history.state, "", location.href);
  else page.history.replaceState(null, "", location.href);
  history.pushState = (s: unknown, t: string, u?: string | URL | null) => {
    page.history.pushState(s, t, u);
    own(s, t, u);
  };
  history.replaceState = (s: unknown, t: string, u?: string | URL | null) => {
    page.history.replaceState(s, t, u);
    own(s, t, u);
  };
  history.back = () => page.history.back();
  history.forward = () => page.history.forward();
  history.go = (n?: number) => page.history.go(n);
  const popped = () => {
    own(page.history.state, "", page.location.href);
    dispatchEvent(new PopStateEvent("popstate", { state: page.history.state }));
  };
  page.addEventListener("popstate", popped);
  addEventListener("pagehide", () => page.removeEventListener("popstate", popped));
  Object.defineProperty(document, "referrer", { configurable: true, get: () => page.document.referrer });
  // A link the game doesn't take itself opens the whole page, not the frame.
  addEventListener("click", (e) => {
    const a = e.target instanceof Element ? e.target.closest("a") : null;
    if (a?.href && !e.defaultPrevented && !a.target && !a.getAttribute("href")!.startsWith("#")) a.target = "_top";
  });
  // A frame scaled by a transform: canvases are drawn for the size they're shown at.
  const k = () => Number((window.frameElement as HTMLElement | null)?.dataset.scale ?? 1);
  if (k() !== 1) Object.defineProperty(window, "devicePixelRatio", { configurable: true, get: () => page.devicePixelRatio * k() });
}

/** Where a trip off the site goes (Google's sign-in, Stripe's Checkout: neither may be framed): the page's own address bar. */
export const pageLocation = (): Location => (typeof window !== "undefined" && inFrame() ? window.top!.location : location);
