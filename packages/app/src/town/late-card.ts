/**
 * A challenge's load that's late (Eric, Dec 9: "loading screens are preferred over any time a frame is dropped"; the brief: "if the load
 * is late, a short card, never a stall"; docs/decisions/2026-12-09-challenge-loading.md). The battle loads ahead from the Fight tap
 * (App.tsx `bossAhead`), so its two waits are short: the black on the way into the boss's home (its code runs there) and the
 * transition's cover (the town closes and the battle starts under it). A wait still going after `CHALLENGE_FEEL.lateCardMs` (a slow
 * connection, mostly) shows this card over everything, the transition too: "Loading the battle…" and the loading card's sliding bar
 * (styles.css `.boss-loading-bar.busy`, which moves on the compositor through a long task). Plain DOM on the body, as the transition's
 * canvas is: it outlives the town's page.
 */
import { CHALLENGE_FEEL } from "./shops/challenge.ts";

export const LATE_CARD_TITLE = "Loading the battle…";

/** Starts the wait: the card shows after `ms` unless the returned call (the wait is over) comes first; that call takes it away. */
export function lateCard(ms: number = CHALLENGE_FEEL.lateCardMs): () => void {
  let el: HTMLElement | null = null;
  const timer = setTimeout(() => {
    el = document.createElement("div");
    el.className = "challenge-late";
    el.setAttribute("role", "status");
    // (Its own styles, inline: over the transition's canvas, in the town's dark card's look; taps pass through to what's under it.)
    el.style.cssText =
      "position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:2147483001;display:grid;justify-items:center;gap:10px;box-sizing:border-box;width:min(260px,calc(100vw - 32px));padding:16px 18px;border:1px solid rgba(212,165,49,0.55);border-radius:14px;background:rgba(27,24,48,0.94);color:#fff;font-size:18px;text-align:center;pointer-events:none";
    const title = document.createElement("strong");
    title.textContent = LATE_CARD_TITLE;
    const bar = document.createElement("span");
    bar.className = "boss-loading-bar busy";
    bar.setAttribute("role", "progressbar");
    bar.setAttribute("aria-label", LATE_CARD_TITLE.replace("…", ""));
    bar.append(document.createElement("i"));
    el.append(title, bar);
    document.body.append(el);
  }, ms);
  return () => {
    clearTimeout(timer);
    el?.remove();
    el = null;
  };
}
