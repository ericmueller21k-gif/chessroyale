import { lang, loadWords, num, told, wordsHere } from "./index.ts";

/** What a server's line is looked up in: its own words, and the notices' for a part that's resting (`notices.rest.*`). */
const WORDS = ["server", "notices"] as const;

/** Loads the words for the server's lines, where the language shown needs them (main.tsx, as the app starts). */
export function loadServerWords(): void {
  if (lang() !== "en" && !wordsHere(WORDS)) void loadWords(WORDS).catch(() => undefined);
}

/**
 * A line the server wrote (why it refused, mostly), in the language shown: found by its English in i18n/server. In English, and for a line
 * this app doesn't know (a newer server's), it's the line as it came. Never for what a player typed: a chat line, a name.
 */
export function fromServer<T extends string | null | undefined>(line: T): T {
  if (!line || lang() === "en") return line;
  loadServerWords();
  const said = told(WORDS, line);
  // (A price comes written the English way, "1,200": as the language shown writes it.)
  return (said === line ? line : said.replace(/\b\d{1,3}(,\d{3})+\b/g, (n) => num(Number(n.replaceAll(",", ""))))) as T;
}
