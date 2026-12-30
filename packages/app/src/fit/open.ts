import { answerWorker } from "../install.ts";
import { THEME_COLOR } from "../theme.ts";
import { fitSize, zoomedBy, type Fit, type Measured } from "./fit-size.ts";
import { FRAME_ID, NO_FIT_KEY, framesHere, inFrame, pageLocation } from "./page.ts";

/**
 * The frame (page.ts says which windows get one). main.tsx imports this before anything that draws or listens.
 *
 * The game is loaded in a frame of exactly a real size (fit-size.ts), scaled as one piece in the middle of the window, blank around it.
 * Inside it every media query, `vw`, `innerWidth` and tap reads the real size, so no layout knows. The page around it runs nothing of the
 * game: its script stops here. An ordinary window loads and runs exactly what it always did, with one question more.
 *
 * The scale is CSS `zoom` where the browser passes it on inside the frame (its `devicePixelRatio` includes it, so canvases and letters are
 * drawn at the size they're shown); elsewhere a transform, and the frame's `devicePixelRatio` is corrected here (`joinPage`).
 */

/** The browser's zoom in this tab (Ctrl +), with the pixel ratio it was seen at: a reload keeps it. */
const ZOOM_KEY = "hunchess.fitZoom";

/** The page becomes the frame's holder. */
function openFrame(): void {
  const root = document.documentElement;
  const f = document.createElement("iframe");
  f.id = FRAME_ID;
  f.title = "HunChess";
  // (Apple Pay's button in the checkout, which Safari allows in a frame only so.)
  f.allow = "payment";
  f.style.cssText = "position:fixed;border:0;width:100px;height:100px;zoom:2";
  document.getElementById("app")!.replaceWith(f);
  const zooms = Math.abs((f.contentWindow?.devicePixelRatio ?? 0) / devicePixelRatio - 2) < 0.01;

  // The browser's own zoom gets through (someone who can't read the letters presses Ctrl +): the game is fitted to the window as it was
  // before the zoom, so it's that much bigger, and the page scrolls to the rest of it.
  let zoom = 1;
  try {
    const kept = JSON.parse(sessionStorage.getItem(ZOOM_KEY) ?? "null") as { zoom: number; dpr: number } | null;
    if (kept?.dpr === devicePixelRatio) zoom = kept.zoom;
  } catch {
    // (No storage: as the page opens.)
  }
  const measure = (): Measured => ({ w: innerWidth, h: innerHeight, outer: outerWidth, dpr: devicePixelRatio });
  let seen = measure();

  let shown: Fit | null = null;
  const place = () => {
    // (A window made smaller than any screen, or put away: as it was.)
    if (!innerWidth || !innerHeight) return;
    const by = zoomedBy(seen, measure());
    seen = measure();
    if (by !== 1) {
      zoom = Math.abs(zoom * by - 1) < 0.02 ? 1 : zoom * by;
      try {
        sessionStorage.setItem(ZOOM_KEY, JSON.stringify({ zoom, dpr: devicePixelRatio }));
      } catch {
        // (Until the page loads again, then.)
      }
    }
    const was = shown;
    shown = fitSize(innerWidth * zoom, innerHeight * zoom, was?.name ?? null);
    const { width, height, scale: k } = shown;
    root.style.overflow = zoom > 1 ? "auto" : "hidden";
    // (The wheel over the game gets here once the game has nothing to scroll: styles.css keeps it to itself otherwise.)
    const inside = f.contentDocument;
    for (const el of [inside?.documentElement, inside?.body]) if (el) el.style.overscrollBehavior = zoom > 1 ? "auto" : "";
    const whole = (n: number) => Math.max(0, Math.round(n * devicePixelRatio) / devicePixelRatio);
    const [x, y] = [whole((innerWidth - width * k) / 2), whole((innerHeight - height * k) / 2)];
    const how = zooms ? `zoom:${k};left:${x / k}px;top:${y / k}px` : `transform-origin:0 0;transform:scale(${k});left:${x}px;top:${y}px`;
    // (Beside the blank its last pixel is clipped: Chrome drew a thin blue line down the town's side where that edge is inside a screen pixel.)
    f.style.cssText = `position:absolute;border:0;clip-path:inset(0 ${x ? 1 : 0}px ${y ? 1 : 0}px 0);width:${width}px;height:${height}px;${how}`;
    if (!zooms) f.dataset.scale = String(k);
    // (The splash stays up until the game's own is there under it, `joinPage`: the same logo, the same size. index.html's --splash-logo.)
    root.style.setProperty("--splash-logo", `${Math.max(34, Math.min(width * 0.085, height * 0.18)) * k}px`);
    // (The same size at another scale: nothing inside hears of that, and canvases have to be drawn again for it.)
    if (was?.name === shown.name && was.scale !== k) f.contentWindow?.dispatchEvent(new Event("resize"));
  };
  place();
  addEventListener("resize", place);

  // The blank is the page's own ground, in the game's theme (until the game is there, the one index.html gave this page: the same).
  const paint = () => {
    const t = (f.contentDocument?.documentElement.dataset.theme ?? root.dataset.theme) === "light" ? "light" : "dark";
    root.dataset.theme = t;
    root.style.background = document.body.style.background = THEME_COLOR[t];
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", THEME_COLOR[t]);
  };
  paint();
  f.addEventListener("load", () => {
    // (Refused, by a blocker or a header on the way: the browser's own error page is there, closed to this one. The game opens without it.)
    if (!f.contentDocument) {
      try {
        sessionStorage.setItem(NO_FIT_KEY, "1");
        pageLocation().reload();
      } catch {
        // (No storage, so it would only happen again: Try again shows.)
      }
      return;
    }
    place();
    paint();
    new MutationObserver(paint).observe(f.contentDocument.documentElement, { attributeFilter: ["data-theme"] });
  });

  // The keys stay the game's: a press on the blank takes no focus from it, focus that comes to the page goes to it, and the wheel scrolls it.
  document.addEventListener("mousedown", (e) => e.preventDefault());
  addEventListener("focus", () => f.contentWindow?.focus());
  addEventListener("wheel", (e) => f.contentWindow?.scrollBy(0, e.deltaY), { passive: true });

  // Chrome offers the install to the page alone, maybe before the game is there to hear it: kept for it (install.ts).
  addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    (window as { hcInstall?: Event }).hcInstall = e;
  });
  // (The service worker asks this window too which version it runs.)
  if ("serviceWorker" in navigator) answerWorker(navigator.serviceWorker);

  // (`replace`: the frame's own load is never a step in the history.)
  f.contentWindow!.location.replace(location.href);
}

/**
 * Inside the frame, before the game loads: Back, the address and the links are the page's own. The page keeps the history (its steps
 * survive a reload, as ever), and the frame's address and state follow it.
 */
function joinPage(): void {
  const page = window.parent;
  // (The board's box steps as on a plain screen, at any scale: game-frame.css and board-size.css.)
  document.documentElement.classList.add("in-fit");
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
  if ("navigation" in page) Object.defineProperty(window, "navigation", { configurable: true, value: page.navigation });
  // (A browser may say the frame went back too, for the address that followed: the game hears of each step once, from the page.)
  addEventListener("popstate", (e) => e.isTrusted && e.stopImmediatePropagation(), true);
  const popped = () => {
    own(page.history.state, "", page.location.href);
    dispatchEvent(new PopStateEvent("popstate", { state: page.history.state }));
  };
  page.addEventListener("popstate", popped);
  // (Not when the browser keeps the page to come back to, on the way to Stripe: it goes on where it was.)
  addEventListener("pagehide", (e) => e.persisted || page.removeEventListener("popstate", popped));
  Object.defineProperty(document, "referrer", { configurable: true, get: () => page.document.referrer });
  // A link the game doesn't take itself opens the whole page, not the frame.
  addEventListener("click", (e) => {
    const a = e.target instanceof Element ? e.target.closest("a") : null;
    if (a?.href && !e.defaultPrevented && !a.target && !a.download && !a.getAttribute("href")!.startsWith("#")) a.target = "_top";
  });
  // A frame scaled by a transform: canvases are drawn for the size they're shown at.
  const f = window.frameElement as HTMLElement;
  if (f.dataset.scale) Object.defineProperty(window, "devicePixelRatio", { configurable: true, get: () => page.devicePixelRatio * Number(f.dataset.scale) });
  // The game's own splash is up: the page's goes.
  page.document.getElementById("shell")?.remove();
  window.focus();
}

if (inFrame()) joinPage();
else if (framesHere()) {
  openFrame();
  // The game mustn't start here too. A module that throws is the one way to stop the script it's in; nobody needs to hear of it.
  addEventListener("error", (e) => e.preventDefault(), { once: true });
  throw new Error("The game is in the frame.");
}
