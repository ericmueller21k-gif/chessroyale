import en from "./en.json" with { type: "json" };

/**
 * The game's languages (docs/areas/languages.md; Eric, Dec 18). American English is the source and ships in the main bundle; every
 * other language is one small JSON chunk, loaded only when it's the one shown. `t(key)` gives the shown language's text, else the
 * English. A pick is remembered on this device (Settings → Language); until then the browser's language, when it's one of ours.
 * A page's `?lang=<code>` shows that language at once without remembering it (the guard test and the sizes page use it).
 */

export type Strings = typeof en;
export type Key = keyof Strings;

/** Our languages, each named in its own language (the picker's labels, never translated). */
export const LANGUAGES = [
  { code: "en", name: "English" },
  { code: "es", name: "Español" },
  { code: "pt-BR", name: "Português (Brasil)" },
  { code: "fr", name: "Français" },
  { code: "de", name: "Deutsch" },
  { code: "ru", name: "Русский" },
] as const;
export type Lang = (typeof LANGUAGES)[number]["code"];

export const LANG_KEY = "brc.lang";

/** Each other language's chunk (Vite splits each JSON into its own file; nothing loads until asked). */
const chunks = import.meta.glob<{ default: Partial<Record<Key, string>> }>(["./*.json", "!./en.json"]);

let shown: Lang = "en";
let table: Partial<Record<Key, string>> = {};

/** A stored or asked code read as one of ours: exact, else by its first part (`es-MX` → `es`, `pt-PT` → `pt-BR`), else null. */
export function matchLang(code: string | null | undefined): Lang | null {
  if (!code) return null;
  const lower = code.toLowerCase();
  const exact = LANGUAGES.find((l) => l.code.toLowerCase() === lower);
  if (exact) return exact.code;
  const base = lower.split("-")[0];
  return LANGUAGES.find((l) => l.code.toLowerCase().split("-")[0] === base)?.code ?? null;
}

/** The pick on this device, else the browser's first language we have, else English. */
export function chosenLang(): Lang {
  try {
    const picked = matchLang(localStorage.getItem(LANG_KEY));
    if (picked) return picked;
  } catch {
    // (No storage: the browser's language.)
  }
  const asked = typeof navigator === "undefined" ? [] : navigator.languages ?? [navigator.language];
  for (const code of asked) {
    const ours = matchLang(code);
    if (ours) return ours;
  }
  return "en";
}

/** The language on screen now. */
export function lang(): Lang {
  return shown;
}

/** Loads a language's strings and makes it the one shown (before the app first renders). A chunk that fails to load leaves English. */
export async function loadLang(code: Lang): Promise<void> {
  if (code === "en") {
    shown = "en";
    table = {};
    return;
  }
  const load = chunks[`./${code}.json`];
  if (!load) return;
  try {
    table = (await load()).default;
    shown = code;
    document.documentElement.lang = code;
  } catch {
    // (Offline or a stale chunk: English.)
  }
}

/** Remembers the pick and shows it: the page reloads where it is, so every screen reads the new language from the start. */
export function pickLang(code: Lang): void {
  try {
    localStorage.setItem(LANG_KEY, code);
  } catch {
    // (No storage: for this page only.)
  }
  location.reload();
}

/** Fills `{name}` placeholders from `vars`; an unknown one stays as written. */
export function fill(text: string, vars?: Record<string, string | number>): string {
  return vars ? text.replace(/\{(\w+)\}/g, (all, name: string) => (name in vars ? String(vars[name]) : all)) : text;
}

/** The English text for `key`, whatever the language shown (the measure a longer translation is fitted to: components/Fit.tsx). */
export function english(key: Key, vars?: Record<string, string | number>): string {
  return fill(en[key], vars);
}

/** The shown language's text for `key`, else the English. */
export function t(key: Key, vars?: Record<string, string | number>): string {
  return fill(table[key] || en[key], vars);
}
