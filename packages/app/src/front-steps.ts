import { handbookPathOf } from "./handbook/route.ts";
import type { ProfileTarget } from "./profile-nav.ts";

/**
 * One history step per front-door page (Dec 3; docs/decisions/2026-12-03-history-steps.md). Every page (Settings, the shop, Friends,
 * the ladder, the Weekly Cup's pages, the Handbook, a profile, Boss Battle) is a step of its own, as a page layer is (PageLayer.tsx):
 * opening one pushes a step, its Back and the phone's or browser's back gesture take that step, and the page under it comes back. A
 * page layer's step only closes the layer (a layer is gone after a reload); a page's step also carries the page (`front`) and the one
 * under it (`under`), because a reload keeps the history and the page must come back from it. App.tsx's one popstate asks the layers
 * first (`layerTakesPop`), then the town, then shows the step's page (`viewOfStep`).
 *
 * Home is the first step: Back from it still leaves the site. A match, a queue or a game is not a page: no step is added inside one
 * (App.tsx calls `syncStep` only at the front door).
 */

/** A front-door page, as its step carries it. */
export type FrontView =
  | { page: "home" }
  | { page: "boss"; full?: boolean }
  | { page: "settings" }
  | { page: "shop"; tab?: "locker" | "chat" | "crates" | "champions" }
  | { page: "friends" }
  | { page: "ladder" }
  | { page: "soundtrack" }
  | { page: "events"; event: { id: string | null } | { past: true } }
  | { page: "handbook"; from: "home" | "settings" | "link"; section?: string }
  | { page: "profile"; target: ProfileTarget };

/** What a page's step carries in `history.state` (beside a page layer's or the town's own keys). */
interface StepState {
  front?: FrontView;
  under?: FrontView;
  [k: string]: unknown;
}

const stepState = () => (history.state as StepState | null) ?? null;

/** Which page a view is (two views of the same page are one step: a shop tab or the Handbook's section isn't a step of its own). */
export function viewId(v: FrontView): string {
  if (v.page === "profile") {
    const t = v.target;
    return `profile:${t.you ? (t.public ? "you-public" : "you") : t.uid ? `uid:${t.uid}` : `name:${t.name}`}`;
  }
  if (v.page === "events") return `events:${"past" in v.event ? "past" : (v.event.id ?? "")}`;
  return v.page;
}

/** The query a page's address keeps: test switches and links stay; Boss raid's `mode` and a town seat's `at` belong to their own screens. */
function keptSearch(full = false): string {
  const q = new URLSearchParams(location.search);
  q.delete("at");
  // (The shop's Crates tab link is the shop's, read as it opens.)
  q.delete("crates");
  // (Auto chess's own: its first page, or a game.)
  if (onAutoChess()) for (const k of ["start", "game"]) q.delete(k);
  if (!full) q.delete("mode");
  else q.set("mode", "raid");
  // (As it was written: "?nolanding", not "?nolanding=".)
  return q.size ? `?${q}`.replace(/=(?=&|$)/g, "") : "";
}

/** A page's address (null: it has none, a bot's profile: the address stays as it is). */
export function viewUrl(v: FrontView): string | null {
  // (A tour's or test's hash stays, as the friends page and the ladder kept it; a Handbook section's goes with the Handbook.)
  const hash = location.hash.startsWith("#hb-") ? "" : location.hash;
  const q = keptSearch(v.page === "boss" && v.full);
  switch (v.page) {
    case "home":
      return `/${q}${hash}`;
    case "boss":
      return `/boss${q}`;
    case "events":
      return `/events${"past" in v.event ? "/past" : v.event.id ? `/${v.event.id}` : ""}${q}`;
    case "handbook":
      return `/handbook${q}${v.section ? `#hb-${v.section}` : ""}`;
    case "profile": {
      const t = v.target;
      const path = t.you && !t.public ? "/profile" : t.uid ? `/profile/${t.uid}` : null;
      return path && `${path}${q}`;
    }
    case "friends":
      return `/${v.page}${q}${hash}`;
    case "ladder": {
      // (The ladder's own `?mode=` stays: its tab, R2, Dec 5. Home's pick, "crowd", isn't one.)
      const m = new URLSearchParams(location.search).get("mode");
      const lm = m === "50v50" || m === "1v1" || m === "squads" ? m : null;
      return `/ladder${lm ? (q ? `${q}&mode=${lm}` : `?mode=${lm}`) : q}${hash}`;
    }
    case "shop":
      // (The Crates tab's own link, as the shop reads it.)
      return `/shop${v.tab === "crates" ? (q ? `${q}&crates` : "?crates") : q}`;
    default:
      return `/${v.page}${q}`;
  }
}

/** Screens that aren't pages, with addresses of their own. */
const SCREENS = /^\/(town|tower|colosseum|autochess)\/?$/;

/** The step on top is Auto chess's own (its address, no page in it). */
export const onAutoChess = (): boolean => !viewOfStep() && /^\/autochess\/?$/.test(location.pathname);

/** The page an address opens (a step with no page of its own: one from before this, or a link): every page's address, else home. */
export function viewOfAddress(path: string): FrontView {
  if (path === "/settings") return { page: "settings" };
  if (path === "/shop") return { page: "shop" };
  if (path === "/friends") return { page: "friends" };
  if (path === "/ladder") return { page: "ladder" };
  if (path === "/soundtrack") return { page: "soundtrack" };
  if (path === "/boss") return { page: "boss", full: new URLSearchParams(location.search).get("mode") === "raid" || undefined };
  const ev = path.match(/^\/events(?:\/(past|wc-\d{4}-\d{2}-\d{2}))?\/?$/);
  if (ev) return { page: "events", event: ev[1] === "past" ? { past: true } : { id: ev[1] ?? null } };
  const pr = path.match(/^\/profile(?:\/([A-Za-z0-9_-]{1,64}))?\/?$/);
  if (pr) return { page: "profile", target: pr[1] ? { uid: pr[1], name: "" } : { you: true, name: "" } };
  if (handbookPathOf(path)) return { page: "handbook", from: "link" };
  return { page: "home" };
}

/** The page this step carries (the one a reload or the back gesture landed on), if it carries one. */
export const viewOfStep = (): FrontView | undefined => stepState()?.front;

/** The app has drawn once (`appDrawn`, App.tsx's first effect): from then on, a step with no page is one a game or a screen left. */
let drawn = false;
export function appDrawn(): void {
  drawn = true;
}

/**
 * The address and the history follow the page on screen (App.tsx calls this as it draws a front-door page, before the page itself mounts,
 * so a page that reads its address (the Handbook's section) reads its own). Another page: a step pushed, the page under it kept in it.
 * Home from a first step (a page opened by its address, closed): in place, as before. The same page: nothing, or its details (a shop
 * tab) kept current. A step with no page yet (the first load, or one a game's address replaced): it takes this one, in place.
 */
export function syncStep(v: FrontView): void {
  const s = stepState();
  const cur = s?.front;
  if (cur && viewId(cur) === viewId(v)) {
    if (JSON.stringify(cur) !== JSON.stringify(v)) history.replaceState({ ...s, front: v }, "", location.href);
    return;
  }
  // (Out of Auto chess by the side menu: its step stays under the page, so Back is Auto chess. Dec 30.)
  if (!cur && drawn && onAutoChess()) return history.pushState({ front: v, under: s?.under ?? { page: "home" } }, "", viewUrl(v) ?? "/");
  if (!cur) {
    // (A town's step it replaces isn't the town's any more: the town pushes its own again if it opens from here.)
    const { townStep: _, ...rest } = s ?? {};
    // (Its address as it is (a link's query a page reads as it opens, the Handbook's /terms, an invite's /lobby/CODE, home's "/" under a
    // page a link opens in place: ?mode=raid), unless it's another screen's or another page's: back from the town, Auto chess or the
    // Colosseum by the side menu. And after the app's first draw, a page whose step a game or a queue left ("/", "/1v1/CODE": the Weekly
    // Cup's "Back to the event", the side menu out of a game) takes its own, so a reload stays on it.)
    const own = viewUrl(v);
    const path = location.pathname;
    const at = viewOfAddress(path);
    const stale = !!own && (SCREENS.test(path) || (viewId(at) !== viewId(v) && (at.page !== "home" || (drawn && v.page !== "home"))));
    history.replaceState({ ...rest, front: v }, "", stale ? own : location.href);
    return;
  }
  const url = viewUrl(v) ?? location.href;
  if (v.page === "home" && !s?.under) {
    history.replaceState({ front: v }, "", url);
    return;
  }
  // (The step on top is a pop-up's or an inner view's (PageLayer.tsx: a crate's page, home's Quests), going with its page: the new page
  // takes it, so no dead step is left that Back would have to take twice. Dec 21.)
  if (s?.pageLayer) {
    history.replaceState({ front: v, under: cur }, "", url);
    return;
  }
  history.pushState({ front: v, under: cur }, "", url);
}

/**
 * A screen that isn't a page, opened from the page `under` (Auto chess's): a step of its own, so Back is that page (Dec 30). Over a
 * window's or an inner view's step it takes that one, as a page does (`syncStep`).
 */
export function screenStep(url: string, under: FrontView): void {
  if (stepState()?.pageLayer) history.replaceState({ under }, "", url);
  else history.pushState({ under }, "", url);
}

/**
 * A queue's, a lobby's or a game's step, at `url` (its own address, or the one it began at): over the page it began from, never in that
 * page's place, so Back always has a step to take and never leaves the site (Dec 30). Begun by its own link, or a page a reload opened
 * for it: home goes under it, or it takes the step. From another game's step, or the town's: in place.
 */
export function gameStep(url = location.pathname + location.search): void {
  const s = stepState();
  const here = location.pathname === url.split("?")[0];
  // (A page at the game's own address: Boss Battle's, home's. Its step carries itself as `under` only once a reload has drawn it for the game.)
  const own = !!s?.front && !!s.under && viewUrl(s.front)?.split("?")[0] === location.pathname && viewId(s.front) !== viewId(s.under);
  if (!s?.front || (here && s.under && !own)) return history.replaceState(s?.under ? { under: s.under } : null, "", url);
  // (Home under a link's address, a party's: its own, or a reload there after the game would open the link again.)
  if (here || (s.front.page === "home" && location.pathname !== "/")) history.replaceState(s, "", viewUrl(s.front) ?? "/");
  screenStep(url, s.front);
}

/** A Back on its way (the step taken, its popstate not here yet): a second tap waits, so a double tap never goes back twice. */
let backing = false;

/** App.tsx's popstate, first thing: the step a page's Back asked for has been taken. */
export function stepTaken(): void {
  backing = false;
}

/**
 * A page's own Back: the step before, as the back gesture does (the page under it comes back). The first step (the page was opened by
 * its address): `close`, as before (home, or the Handbook's way out of a link).
 */
export function pageBack(close: () => void): void {
  if (backing) return;
  if (stepState()?.under) {
    backing = true;
    history.back();
    return;
  }
  close();
}

/** The page under this step (the Handbook's "Back to Settings" reads it). */
export const viewUnder = (): FrontView | undefined => stepState()?.under;
