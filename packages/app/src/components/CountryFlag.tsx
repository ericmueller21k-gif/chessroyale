import { flagEmoji } from "@chessroyale/core";
import { polyfillCountryFlagEmojis } from "country-flag-emoji-polyfill";
import flagFontUrl from "country-flag-emoji-polyfill/dist/TwemojiCountryFlags.woff2?url";

/**
 * A country's flag after a player's name in 1 v 1 (Dec 6; docs/decisions/2026-12-06-country-flags.md): the emoji, at the name's size.
 * Windows draws no flag emoji (it shows the two letters): there, and only there, the Twemoji flags font (country-flag-emoji-polyfill,
 * MIT; the art CC BY 4.0, credited in /licenses/third-party.txt) draws them, served from this site. Other systems never load it.
 */

let fontChecked = false;
/** Adds the flags font where the system can't draw flags (a one-pixel canvas check, once a page load). */
export function flagFont(): void {
  if (fontChecked) return;
  fontChecked = true;
  try {
    polyfillCountryFlagEmojis("Twemoji Country Flags", flagFontUrl);
  } catch {
    // (No canvas: the letters show, as before.)
  }
}

let names: Intl.DisplayNames | null | undefined;
/** A country's name in English ("US" → "United States"), or its code where the browser can't say. */
export function countryName(code: string): string {
  if (names === undefined) {
    try {
      names = new Intl.DisplayNames(["en"], { type: "region" });
    } catch {
      names = null;
    }
  }
  try {
    return names?.of(code) ?? code;
  } catch {
    return code;
  }
}

/** The flag; its name is what a screen reader says. */
export function CountryFlag({ code, class: cls }: { code: string; class?: string }) {
  flagFont();
  return (
    <span class={`cf-flag${cls ? ` ${cls}` : ""}`} role="img" aria-label={countryName(code)} title={countryName(code)}>
      {flagEmoji(code)}
    </span>
  );
}
