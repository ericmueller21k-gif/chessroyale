import type { Line } from "./types.ts";
import { fill, lang } from "../i18n/index.ts";

/**
 * The tutorials' lines, keyed `tutorial.<part>.<name>` (the kit's own: `tutorial.kit.<name>`). Each part's are in its own folder,
 * `<part>/words/<language>.json`, loaded with it, so home's first load doesn't carry them and two parts never edit one file. The rules are the
 * game's own (docs/areas/languages.md): English is the source, a missing key shows the English, placeholders are `{name}`.
 */
type Words = Record<string, string>;
const files = import.meta.glob<{ default: Words }>(["./words/*.json", "./*/words/*.json"]);

const english: Words = {};
const shown: Words = {};

async function file(folder: string, code: string, into: Words): Promise<void> {
  const load = files[`${folder}/words/${code}.json`];
  if (load) Object.assign(into, (await load()).default);
}

/** Loads the kit's lines and those of a part's folders, in English and in the language on screen (one that won't load leaves the English). */
export async function loadWords(folders: readonly string[]): Promise<void> {
  const own = lang();
  await Promise.all([
    ...[".", ...folders.map((f) => `./${f}`)].flatMap((f) => [file(f, "en", english), ...(own === "en" ? [] : [file(f, own, shown).catch(() => undefined)])]),
  ]);
}

export const lineText = (line: Line): string => (typeof line === "string" ? tt(line) : tt(line.k, line.vars));

export function tt(key: string, vars?: Record<string, string | number>): string {
  return fill(shown[key] ?? english[key] ?? key, vars);
}
