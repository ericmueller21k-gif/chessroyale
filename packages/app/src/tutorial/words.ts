import type { TutorialPartId } from "@chessroyale/core";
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

/** Loads the kit's lines and a part's, in English and in the language on screen (one that won't load leaves the English). */
export async function loadWords(part: TutorialPartId): Promise<void> {
  const own = lang();
  await Promise.all([
    file(".", "en", english),
    file(`./${part}`, "en", english),
    // (Stopgap on this branch: part 3's way in, the town, keeps its lines in a folder of its own.)
    ...(part === "boss" ? [file("./town", "en", english), file("./town", own, shown).catch(() => undefined)] : []),
    ...(own === "en" ? [] : [file(".", own, shown).catch(() => undefined), file(`./${part}`, own, shown).catch(() => undefined)]),
  ]);
}

export function tt(key: string, vars?: Record<string, string | number>): string {
  return fill(shown[key] ?? english[key] ?? key, vars);
}
