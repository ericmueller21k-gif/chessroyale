import { chunk } from "../stale.ts";
import type { Area, Key } from "./areas.ts";

/**
 * The game's languages (docs/areas/languages.md; Eric, Dec 18). American English is the source. The words are in a folder an area,
 * `<area>/<code>.json`: a few areas' English is on the first load (FIRST, below) and every other file is its own small chunk, loaded with
 * its area's screens (lazy.tsx: `lazyGroup`'s `words`, `worded`) in English and in the language shown. `t(key)` gives the shown
 * language's text, else the English. A pick is remembered on this device (Settings → Language); until then the browser's language, when
 * it's one of ours. A page's `?lang=<code>` shows that language at once without remembering it (the guard test and the sizes page use it).
 */

export type { Area, Key } from "./areas.ts";
export type Vars = Record<string, string | number>;
type Words = Record<string, string>;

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

/**
 * FIRST: the areas home, the side menu and what sits over any screen are made of. Their English is in the main bundle, and `loadLang` loads
 * them in the language shown before the first render. An area joins by its name in BOTH patterns here.
 * `files`: every other file, by its path, the tutorials' too (tutorial/<part>/words/). (No glob outside Vite, where a script run by tsx
 * imports a component: no words there.)
 */
let first: Record<string, { default: Words }> = {};
let files: Record<string, () => Promise<{ default: Words }>> = {};
try {
  first = import.meta.glob<{ default: Words }>("./{common,menu,home,queue,party,signin,notices,tutorials}/en.json", { eager: true });
  files = import.meta.glob<{ default: Words }>(["./*/*.json", "!./{common,menu,home,queue,party,signin,notices,tutorials}/en.json", "../tutorial/words/*.json", "../tutorial/*/words/*.json"]);
} catch {
  // (tsx: see above.)
}
const FIRST = Object.keys(first).map((path) => path.replace(/\/en\.json$/, ""));

let shown: Lang = "en";
const english: Words = Object.assign({}, ...Object.values(first).map((m) => m.default));
let theirs: Words = {};
/** The folders whose words are here, and those on their way. */
const here = new Set(FIRST);
const coming = new Map<string, Promise<void>>();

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

/** The browser's formatting for numbers and dates in the language shown (English: the device's own, as it always was). */
export function locale(): string | undefined {
  return shown === "en" ? undefined : shown;
}

/** A number as the language on screen writes it (1,234 or 1.234). A count in a text: `t(key, { n, shown: num(n) })`. */
export function num(n: number, options?: Intl.NumberFormatOptions): string {
  return n.toLocaleString(locale(), options);
}

const read = async (folder: string, code: Lang, into: Words): Promise<void> => {
  const load = files[`${folder}/${code}.json`];
  if (load) Object.assign(into, (await chunk(load())).default);
};
/** (A translation that won't load leaves the English.) */
const readTheirs = (folder: string) => (shown === "en" ? undefined : read(folder, shown, theirs).catch(() => undefined));

/** Makes a language the one shown, with its words for the first screens (before the app first renders). */
export async function loadLang(code: Lang): Promise<void> {
  shown = code;
  theirs = {};
  here.clear();
  for (const f of FIRST) here.add(f);
  coming.clear();
  if (typeof document !== "undefined") document.documentElement.lang = code;
  await Promise.all(FIRST.map(readTheirs));
}

/** Loads folders' words, in English and in the language on screen; each once. Fails if the English won't load (asked again next time). */
export async function loadFolders(folders: readonly string[]): Promise<void> {
  await Promise.all(
    folders.map((f) => {
      if (here.has(f)) return;
      let load = coming.get(f);
      if (!load) {
        load = Promise.all([read(f, "en", english), readTheirs(f)]).then(() => void here.add(f));
        coming.set(f, load);
        load.catch(() => coming.delete(f));
      }
      return load;
    }),
  );
}

const folderOf = (area: Area) => `./${area}`;
/** Loads areas' words (lazy.tsx does it for a screen). */
export const loadWords = (areas: readonly Area[]): Promise<void> => loadFolders(areas.map(folderOf));
/** Those areas' words are here: `t()` can be called on them. */
export const wordsHere = (areas: readonly Area[]): boolean => areas.every((a) => here.has(folderOf(a)));
/** Every area's words, for a page that draws any screen by itself (a scene, scenes.ts). */
export const loadAllWords = (): Promise<void> => loadFolders([...new Set(Object.keys(files).filter((p) => p.startsWith("./")).map((p) => p.replace(/\/[^/]+$/, "")))]);

/** Remembers the pick and shows it: the page reloads where it is, so every screen reads the new language from the start. */
export function pickLang(code: Lang): void {
  try {
    localStorage.setItem(LANG_KEY, code);
  } catch {
    // (No storage: for this page only.)
  }
  location.reload();
}

/**
 * How many of a thing, as each language counts: `{n} {n|player|players}`. After the count's name come its forms, in this order: one, other
 * (English, Spanish, Portuguese, French, German) or one, few, many (Russian: 1 игрок, 2 игрока, 5 игроков). `code` is the text's own language.
 */
const rules = new Map<Lang, Intl.PluralRules>();
export const FORMS: Partial<Record<Lang, number>> & { others: number } = { ru: 3, others: 2 };
function counted(n: number, forms: string[], code: Lang): string {
  let rule = rules.get(code);
  if (!rule) rules.set(code, (rule = new Intl.PluralRules(code)));
  const form = rule.select(n);
  // (Russian's "other" is a fraction, 1,5 игрока: its few. Where there are two forms, "many" (a million) is the other.)
  const at = form === "one" ? 0 : forms.length === 3 && form !== "many" ? 1 : forms.length - 1;
  return forms[at] ?? forms[0]!;
}

/** Fills a text's `{name}` placeholders and its counted words from `vars`; an unknown one stays as written. */
export function fill(text: string, vars?: Vars, code: Lang = "en"): string {
  // (A row link's "›" goes with its last word, never alone on a second row: Dec 24.)
  text = text.replace(/ ›$/, "\u00a0›");
  if (!vars) return text;
  return text.replace(/\{(\w+)(\|[^{}]*)?\}/g, (all, name: string, forms?: string) =>
    !(name in vars) ? all : forms ? counted(Number(vars[name]), forms.slice(1).split("|"), code) : String(vars[name]),
  );
}

const missed = new Set<string>();
/** A text by a key that isn't typed (the tutorials' lines): the shown language's, else the English. */
export function say(key: string, vars?: Vars): string {
  if (theirs[key]) return fill(theirs[key], vars, shown);
  const text = english[key];
  if (text === undefined && !missed.has(key)) {
    // (Drawn before its area's words were loaded: the screen's `words` in lazy.tsx leave it out. The languages guard fails on this line.)
    missed.add(key);
    console.error(`i18n: no words for ${key}`);
  }
  return fill(text ?? key, vars);
}

/** The shown language's text for `key`, else the English. */
export const t: (key: Key, vars?: Vars) => string = say;

/** The English text for `key`, whatever the language shown (the measure a longer translation is fitted to: components/Fit.tsx). */
export function inEnglish(key: Key, vars?: Vars): string {
  return fill(english[key] ?? key, vars);
}
