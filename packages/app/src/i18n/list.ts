import { lang } from "./index.ts";

/** Names or things joined as the language shown lists them: "Cocoa and Nutmeg", "Babur, Alfil and Folio" (no comma before the "and"). */
export const listed = (items: readonly string[]): string => new Intl.ListFormat(lang() === "en" ? "en-GB" : lang(), { type: "conjunction" }).format(items);
