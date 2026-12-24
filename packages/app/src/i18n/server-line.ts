import { heardKey, lang, loadWords, num, say, wordsHere } from "./index.ts";

/** The words a server's line needs, and what it's looked for among: its own, and the notices' for a part that's resting. No other notice: a
 * loose one ("{points} in {mode}") would take a line for its own. */
const WORDS = ["server", "notices"] as const;
export const AMONG = ["server", "notices.rest"] as const;

let asked: Promise<void> | null = null;
/**
 * Loads the words for the server's lines, where the language shown needs them (main.tsx, as the app starts). Asked for once: after a failure
 * again only when the device is back online, as every line looks for them and a second failure can load the page again (stale.ts).
 */
export function loadServerWords(): Promise<void> {
  if (lang() === "en" || wordsHere(WORDS)) return Promise.resolve();
  return (asked ??= loadWords(WORDS).catch(() => globalThis.addEventListener?.("online", () => ((asked = null), void loadServerWords()), { once: true })));
}

/**
 * A line the server wrote (why it refused, mostly), in the language shown: found by its English in i18n/server. In English, and for a line
 * this app doesn't know (a newer server's), it's the line as it came. Never for what a player typed: a chat line, a name.
 */
export function fromServer<T extends string | null | undefined>(line: T): T {
  if (!line || lang() === "en") return line;
  void loadServerWords();
  const it = heardKey(AMONG, line);
  if (!it) return line;
  // (A price comes written the English way, "1,200": shown as the language shown writes it, and counted as the number it is. A player's name
  // stays as they wrote it.)
  const counts: Record<string, string | number> = { ...it.vars };
  for (const [k, v] of Object.entries(it.vars)) if (k !== "name" && /^\d{1,3}(,\d{3})+$/.test(v)) counts[k] = Number(v.replaceAll(",", ""));
  return say(it.key, Object.fromEntries(Object.entries(counts).map(([k, v]) => [k, typeof v === "number" ? num(v) : v])), counts) as T;
}
