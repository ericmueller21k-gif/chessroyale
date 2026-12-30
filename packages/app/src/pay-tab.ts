import { PAYMENTS } from "@chessroyale/core";
import { pageWindow } from "./fit/page.ts";
import { lang, t } from "./i18n/index.ts";
import { THEME_COLOR } from "./theme.ts";

/**
 * Stripe's page in a tab of its own (Eric, Dec 30: "is it possible to have it open in a new tab?"; docs/areas/payments.md): Pay opens the
 * tab, the game stays where it is and asks how the payment went (payments.ts watchPaid), and the tab, back at `/shop?paid=…`, finds the
 * game's tab waiting for it and closes. No money or coins are decided here: the two tabs only tell each other "back" and "I'm here".
 */

/** What the tab says as it's back, and what the game's tab answers. */
const CHANNEL = "hc-pay";
/** In the new tab's own session storage: the checkout it was opened for (Stripe's "canceled" address doesn't name one). */
const MARK = "hc-pay-tab";
type Said = { back: string; canceled: boolean } | { here: string };

/**
 * The new tab, opened inside the tap (a browser blocks one opened later): "Opening Stripe…" until `sendPayTab`. It has no hold on the
 * game's page (`opener`), and none of what this tab keeps for itself: a new tab starts with a copy of the session storage, and with it
 * would take over this one's 1 v 1 search or lobby when it comes back. Null: the browser refused it.
 */
export function openPayTab(): Window | null {
  let tab: Window | null = null;
  try {
    tab = window.open("", "_blank");
    if (!tab || tab.closed) return null;
    tab.opener = null;
    clearCopy(tab);
    const d = tab.document;
    const light = document.documentElement.dataset.theme === "light";
    d.documentElement.lang = lang();
    d.title = "HunChess";
    const view = d.createElement("meta");
    view.name = "viewport";
    view.content = "width=device-width, initial-scale=1";
    d.head.append(view);
    d.body.style.cssText = `margin:0;min-height:100vh;display:grid;place-items:center;font:600 18px system-ui,sans-serif;background:${THEME_COLOR[light ? "light" : "dark"]};color:${light ? "#222" : "#eee"}`;
    d.body.textContent = t("coins.openingStripe");
  } catch {
    // (A browser that lets nothing be written in it: an empty tab, until Stripe's page.)
  }
  return tab;
}

/** Empties the new tab's copy of this tab's session storage, once sure it's a copy. */
function clearCopy(tab: Window): void {
  sessionStorage.removeItem(MARK);
  tab.sessionStorage.setItem(MARK, "");
  if (sessionStorage.getItem(MARK) === null) tab.sessionStorage.clear();
  else sessionStorage.removeItem(MARK);
}

/** The tab goes to Stripe's page. False: it couldn't be sent there, so the caller goes there in this tab. */
export function sendPayTab(tab: Window, url: string, session: string): boolean {
  try {
    tab.sessionStorage.setItem(MARK, session);
  } catch {
    // (No storage: only leaving without paying needs it, and then the shop opens there as before.)
  }
  try {
    const its = tab.location;
    its.replace(url);
    return true;
  } catch {
    tab.close();
    return false;
  }
}

/** The game's tab, waiting for a checkout: `back` as its tab is back from Stripe's page (which closes itself on hearing the answer). */
export function hearPayTab(session: string, back: (canceled: boolean) => void): () => void {
  if (typeof BroadcastChannel !== "function") return () => undefined;
  const ch = new BroadcastChannel(CHANNEL);
  ch.onmessage = (e: MessageEvent<Said>) => {
    if (!("back" in e.data) || e.data.back !== session) return;
    ch.postMessage({ here: session } satisfies Said);
    back(e.data.canceled);
  };
  return () => ch.close();
}

/** This page is one back from Stripe's (`/shop?paid=…`), as it loaded: payments.ts checkoutReturn tidies the address later. */
const paid = typeof location !== "undefined" && location.pathname === "/shop" ? new URLSearchParams(location.search).get("paid") : null;
export const backFromStripe = (): "paid" | "canceled" | null => (paid === null ? null : paid === "canceled" ? "canceled" : "paid");

/** Is the game's tab waiting for this one? Asked as the page loads; a tab put to sleep, or gone, doesn't answer in time. */
function gameIsWaiting(): Promise<boolean> {
  let mark: string | null = null;
  try {
    mark = sessionStorage.getItem(MARK);
    sessionStorage.removeItem(MARK);
  } catch {
    // (No storage: a payment's own address names it.)
  }
  const session = paid === "canceled" ? mark : paid;
  if (!session || typeof BroadcastChannel !== "function") return Promise.resolve(false);
  return new Promise((done) => {
    const ch = new BroadcastChannel(CHANNEL);
    const end = (here: boolean) => (clearTimeout(timer), ch.close(), done(here));
    const timer = setTimeout(end, PAYMENTS.payTab.askMs, false);
    ch.onmessage = (e: MessageEvent<Said>) => "here" in e.data && e.data.here === session && end(true);
    ch.postMessage({ back: session, canceled: paid === "canceled" } satisfies Said);
  });
}

/**
 * main.tsx, before it draws the app. True: the game's tab has it from here, and this one, asked to close, is still open (the browser
 * won't let a page close it), so it says it can be closed.
 */
export async function leftOpen(): Promise<boolean> {
  if (paid === null || !(await gameIsWaiting())) return false;
  pageWindow().close();
  await new Promise((r) => setTimeout(r, PAYMENTS.payTab.closeMs));
  return true;
}
