import { APP_CACHE } from "@chessroyale/core";
import { chunk, MINE } from "../stale.ts";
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
  first = import.meta.glob<{ default: Words }>("./{common,menu,home,queue,party,friends,signin,landing,notices,tutorials,chat,quests,events}/en.json", { eager: true });
  files = import.meta.glob<{ default: Words }>(["./*/*.json", "!./{common,menu,home,queue,party,friends,signin,landing,notices,tutorials,chat,quests,events}/en.json", "../tutorial/words/*.json", "../tutorial/*/words/*.json"]);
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

/** For the browser's own formatting of numbers and dates in the language shown. */
export function locale(): string {
  return shown === "en" ? "en-US" : shown;
}

/** For a time of day in the chats: in English the device's own format (24-hour where the player set it so), else the language shown's. */
export function clockLocale(): string | undefined {
  return shown === "en" ? undefined : shown;
}

/** A number as the language on screen writes it (1,234 or 1.234). A count in a text: `t(key, { n, shown: num(n) })`. */
export function num(n: number, options?: Intl.NumberFormatOptions): string {
  return n.toLocaleString(locale(), options);
}

/** `toFixed` with the language's own decimal mark: 1.6 or 1,6. (`num` rounds a half another way, so English would change with it.) */
export function dec(n: number, places = 1): string {
  const text = n.toFixed(places);
  return shown === "en" ? text : text.replace(".", num(0.5).charAt(1));
}

const read = async (folder: string, code: Lang, into: Words): Promise<void> => {
  const load = files[`${folder}/${code}.json`];
  if (load) Object.assign(into, (await chunk(load()).catch((e: unknown) => (code === "en" ? afresh(folder, e) : Promise.reject(e)))).default);
};
/**
 * English words that didn't load, asked for by another address (version.json has the file's name): an older browser, Safari too, keeps a
 * failed file until the page loads again, so asking for the same one again never got it (Dec 24: a sheet's Try again did nothing there).
 * Still nothing: the failure as it was.
 */
async function afresh(folder: string, failed: unknown): Promise<{ default: Words }> {
  try {
    const res = await fetch("/version.json", { cache: "no-store", signal: AbortSignal.timeout(APP_CACHE.staleCheckMs) });
    const now = (await res.json()) as { version?: string; english?: Record<string, string> };
    // (Another build's words could be other texts than this page's: a deploy is stale.ts's to answer.)
    const file = now.version === MINE ? now.english?.[folder.slice(2)] : undefined;
    if (file) return (await import(/* @vite-ignore */ `${file}?again=${Date.now()}`)) as { default: Words };
  } catch {
    // (No answer, or the file fails again.)
  }
  throw failed;
}
/** (A translation that won't load leaves the English.) */
const readTheirs = (folder: string) => (shown === "en" ? undefined : read(folder, shown, theirs).catch(() => undefined));

/** Puts words in the language shown by hand: for the tests' made-up translations only. */
export const tryWords = (words: Words): void => void Object.assign(theirs, words);

/** Makes a language the one shown, with its words for the first screens (before the app first renders). */
export async function loadLang(code: Lang): Promise<void> {
  shown = code;
  theirs = {};
  here.clear();
  for (const f of FIRST) here.add(f);
  coming.clear();
  heard.clear();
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
        load = Promise.all([read(f, "en", english), readTheirs(f)]).then(() => (heard.clear(), void here.add(f)));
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

/** The one placeholder whose forms go by a person, not a number: `{champion|He|She}`, its value his or her pronoun, "he" or "she".
 * The first is his, the last hers (Russian, with three forms everywhere, writes hers twice). */
export const PERSON = "champion";
/** Fills a text's `{name}` placeholders and its counted words from `vars`; an unknown one stays as written. `counts`: the plain numbers,
 * where `vars` has them written out ("12.500"). */
export function fill(text: string, vars?: Vars, code: Lang = "en", counts = vars): string {
  // (A row link's "›" goes with its last word, never alone on a second row: Dec 24.)
  text = text.replace(/ ›$/, "\u00a0›");
  if (!vars) return text;
  return text.replace(/\{(\w+)(\|[^{}]*)?\}/g, (all, name: string, forms?: string) => {
    if (!(name in vars)) return all;
    if (!forms) return String(vars[name]);
    const each = forms.slice(1).split("|");
    return name === PERSON ? (vars[name] === "she" ? each.at(-1)! : each[0]!) : counted(Number(counts![name]), each, code);
  });
}

const missed = new Set<string>();
/** A text by a key that isn't typed (the tutorials' lines): the shown language's, else the English. */
export function say(key: string, vars?: Vars, counts?: Vars): string {
  if (theirs[key]) return fill(theirs[key], vars, shown, counts);
  const text = english[key];
  if (text === undefined && !missed.has(key)) {
    // (Drawn before its area's words were loaded: the screen's `words` in lazy.tsx leave it out. The languages guard fails on this line.)
    missed.add(key);
    console.error(`i18n: no words for ${key}`);
  }
  return fill(text ?? key, vars, "en", counts);
}

/** The shown language's text for `key`, else the English. */
export const t: (key: Key, vars?: Vars) => string = say;

/** Where a text is looked for: an area, or the part of one whose keys start so ("notices.rest"). */
export type Among = Area | `${Area}.${string}`;
/** A text's key, and the names and numbers read back out of it. */
export interface Heard {
  key: string;
  vars: Record<string, string>;
}
const heard = new Map<string, Heard | null>();
/**
 * A text made outside the app's words (core's vote cards and coin lines, a line a server sends), in the language shown: found by its
 * English among `areas`' words, its names and numbers read back out of it. In English it's the text itself, always. One we have no words
 * for stays as it came. Whatever goes through here has its English in a test (i18n-told.test.ts), so a reworded line can't be missed.
 */
export function told(areas: Among | readonly Among[], text: string): string {
  if (shown === "en") return text;
  return heardAs(areas, text) ?? text;
}
/** `told`, or null when no text of those areas says it (the test's way in: any language, English too). */
export function heardAs(areas: Among | readonly Among[], text: string): string | null {
  const it = heardKey(areas, text);
  return it && say(it.key, it.vars);
}
/** Which of those areas' texts it is, or null. */
export function heardKey(areas: Among | readonly Among[], text: string): Heard | null {
  const list: readonly Among[] = typeof areas === "string" ? [areas] : areas;
  const id = `${list.join()} ${text}`;
  const was = heard.get(id);
  if (was !== undefined) return was;
  const keys = Object.keys(english).filter((k) => list.some((a) => k.startsWith(`${a}.`)));
  // (The plainest first: the text itself, then the pattern with the most words of its own.)
  const own = (k: string) => english[k]!.replace(/\{[^}]*\}/g, "").length;
  const same = keys.find((k) => english[k] === text);
  let found: Heard | null = same ? { key: same, vars: {} } : null;
  for (const k of found === null ? keys.filter((k) => english[k]!.includes("{") && own(k) > 0).sort((a, b) => own(b) - own(a)) : []) {
    const names: string[] = [];
    const pattern = english[k]!.split(/(\{[^}]*\})/).map((part) => {
      const [, name, forms] = /^\{(\w+)(\|[^}]*)?\}$/.exec(part) ?? [];
      if (!name) return part.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      if (forms) return `(?:${forms.slice(1).split("|").join("|")})`;
      names.push(name);
      return "(.+?)";
    });
    const m = new RegExp(`^${pattern.join("")}$`).exec(text);
    if (!m) continue;
    found = { key: k, vars: Object.fromEntries(names.map((n, i) => [n, m[i + 1]!])) };
    break;
  }
  heard.set(id, found);
  return found;
}

/** The English text for `key`, whatever the language shown (the measure a longer translation is fitted to: components/Fit.tsx). */
export function inEnglish(key: Key, vars?: Vars): string {
  return fill(english[key] ?? key, vars);
}

/** What a function of ours says in English, whatever the language shown: `asEnglish(() => nth(7))` is "7th" (the `en` of a FitWords). */
export function asEnglish<T>(say: () => T): T {
  const was = { shown, theirs };
  shown = "en";
  theirs = {};
  try {
    return say();
  } finally {
    ({ shown, theirs } = was);
  }
}

/** A line's English words, for a line that keeps the English's rows (`data-en-rows`, styles.css; its own words in a span): empty in English. */
export const enRows = (words: () => string): string => (lang() === "en" ? "" : asEnglish(words));
