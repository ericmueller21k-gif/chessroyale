import { t } from "../i18n/index.ts";
import { useEffect, useState } from "preact/hooks";
import { FRONT_DOOR } from "@chessroyale/core";
import { Logo } from "./FrontDoor.tsx";

/** When a shown loading view last went (its next one, straight after, shows at once). */
let leftShownAt = -Infinity;

/**
 * The loading view (Eric, Dec 17): a menu page whose content isn't here yet draws this where its content goes, and nothing else changes.
 * The logo with "Loading…" under it, centered in the content area, on the page's own background (it paints none). It takes its room at
 * once and shows only after `FRONT_DOOR.loadingViewAfterMs`, so a fast load never flashes it. The page's head, Back and the side columns
 * stay where they are. Not the town, its shops or a match: they have their own loading cards.
 */
export function PageLoading({ line = t("common.loading") }: { /** What its line says (the shop's Champions tab: "Loading champions"). */ line?: string } = {}) {
  // (One load handing over to the next, the Weekly Cup's list then its page: shown at once, so it doesn't blink off between them.)
  const [shown, setShown] = useState(() => performance.now() - leftShownAt < FRONT_DOOR.loadingViewAfterMs);
  useEffect(() => {
    const t = setTimeout(() => setShown(true), FRONT_DOOR.loadingViewAfterMs);
    return () => clearTimeout(t);
  }, []);
  useEffect(() => () => void (shown && (leftShownAt = performance.now())), [shown]);
  return (
    <div class={`page-loading${shown ? " shown" : ""}`} role="status" aria-busy="true">
      <Logo />
      <p class="page-loading-line">{line}</p>
    </div>
  );
}
