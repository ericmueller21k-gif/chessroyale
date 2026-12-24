import { t } from "../i18n/index.ts";
import type { ComponentChildren } from "preact";
import { openProfile } from "../profile-nav.ts";

/**
 * A player's name that opens their profile when tapped (yours, someone's, or a bot's card). Use it wherever a name
 * shows; it looks like the text around it.
 */
export function PlayerName({
  name,
  uid,
  you,
  bot,
  children,
  class: cls,
  fit,
  tut,
}: {
  name: string;
  uid?: string;
  you?: boolean;
  bot?: boolean;
  children?: ComponentChildren;
  class?: string;
  /** A name too long for its box gets smaller words, then two rows with "two" (the screen's `useFitLines`). */
  fit?: boolean | "two";
  /** Its `data-tut` name (the tutorial's light). */
  tut?: string;
}) {
  return (
    <button
      type="button"
      class={`player-name${cls ? ` ${cls}` : ""}`}
      data-fit={fit === "two" ? "two" : fit ? "" : undefined}
      data-tut={tut}
      aria-label={you ? t("common.yourProfile") : t("common.profileOf", { name })}
      onClick={(e) => {
        // (Names sit in rows and sheets that react to taps of their own.)
        e.stopPropagation();
        openProfile({ uid, name, you, bot });
      }}
    >
      {children ?? name}
    </button>
  );
}
