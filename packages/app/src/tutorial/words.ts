import type { Line } from "./types.ts";
import { loadFolders, say } from "../i18n/index.ts";

/**
 * The tutorials' lines, keyed `tutorial.<part>.<name>` (the kit's own: `tutorial.kit.<name>`). Each part's are in its own folder,
 * `<part>/words/<language>.json`, loaded with it. Everything else about them is the game's own words (i18n/index.ts).
 */
export const loadWords = (folders: readonly string[]): Promise<void> => loadFolders(["words", ...folders.map((f) => `${f}/words`)].map((f) => `../tutorial/${f}`));

export const tt = say;

export const lineText = (line: Line): string => (typeof line === "string" ? tt(line) : tt(line.k, line.vars));
