/**
 * The Handbook's addresses (small and pure: the app asks these at start, before the Handbook's chunk loads). Its own is /handbook, a
 * section `#hb-<id>`. The old ones keep working (they're linked from outside: the landing page, emails, old shares): /privacy and
 * /terms open their sections, /copyright the terms' copyright line, and /faq with an old `#faq-<id>` the section that took it over.
 * /refunds, /prices and /contact (payments PR 11, Dec 2) open theirs, as /privacy does.
 */

/** The addresses that open the Handbook at a section of the same name (the terms' copyright line for /copyright). */
export const PAGE_PATHS = ["privacy", "terms", "copyright", "refunds", "prices", "contact"] as const;
const pagePath = new RegExp(`^/(${PAGE_PATHS.join("|")})/?$`);
/** The section an address like /refunds names, or null. */
export const pageOf = (path: string): string | null => pagePath.exec(path)?.[1] ?? null;

/** Every address that opens the Handbook. */
export const handbookPathOf = (path: string): boolean => /^\/(handbook|faq)\/?$/.test(path) || pageOf(path) !== null;

/**
 * The FAQ's old anchors (sections and headings, Oct 11 to Dec 1), by where they live now. An anchor not listed that the Handbook
 * still has (`crates`, `xp`, `fair-play`, `privacy`, `god-king`) needs no entry; anything else opens at the top.
 */
export const OLD_FAQ_IDS: Readonly<Record<string, string>> = {
  modes: "ranked",
  "mode-1v1": "ranked",
  "mode-squads": "squads",
  mercenary: "squads",
  leaving: "fair-play",
  scoring: "crowd",
  rating: "crowd",
  "boss-brain": "bosses",
  "maia-brain": "bosses",
  handover: "bosses",
  "boss-powers": "powers",
  "power-rules": "powers",
  rage: "powers",
  "last-stand": "god-king",
  "king-charges": "god-king",
};

/** The section (or heading) an address opens the Handbook at: null for the top. `has` says whether the page has an anchor. */
export function handbookTarget(path: string, hash: string, has: (id: string) => boolean): string | null {
  const page = pageOf(path);
  if (page) return page;
  const id = hash.startsWith("#hb-") ? hash.slice(4) : hash.startsWith("#faq-") ? hash.slice(5) : "";
  if (!id) return null;
  if (has(id)) return id;
  const now = OLD_FAQ_IDS[id] ?? (id.startsWith("boss-") ? "boss-list" : null);
  return now && has(now) ? now : null;
}

/**
 * Back from the Handbook opened from a link (a page load: the landing page's footer, an old /faq or /privacy link): the browser's
 * back to the page it came from on this site; opened any other way (typed, or from another site), home.
 */
export function leaveLink(close: () => void) {
  let fromHere = false;
  try {
    fromHere = history.length > 1 && !!document.referrer && new URL(document.referrer).origin === location.origin;
  } catch {
    // No referrer to read.
  }
  if (fromHere) {
    history.back();
    return;
  }
  close();
  history.replaceState(null, "", "/");
}
