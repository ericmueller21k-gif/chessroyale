import { readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { fill, matchLang } from "../src/i18n/index.ts";
import { LONGER_BY, longerKeys } from "../src/i18n/longer.ts";

/**
 * The language files (docs/areas/languages.md): each has only English's keys and the same placeholders. A translation may run longer than
 * its English (Eric, Dec 18): what it may never do is move or grow its box, which e2e/languages.spec.ts measures on the screens themselves.
 * So length isn't failed here: a text more than LONGER_BY longer than its English is only listed, as one the layout check should see. A key
 * missing is fine (it shows the English).
 */
const DIR = fileURLToPath(new URL("../src/i18n/", import.meta.url));
const read = (f: string) => JSON.parse(readFileSync(DIR + f, "utf8")) as Record<string, string>;
const EN = read("en.json");
const FILES = readdirSync(DIR).filter((f) => f.endsWith(".json") && f !== "en.json");
const holes = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

describe("i18n", () => {
  it("reads a browser's or a stored language as one of ours", () => {
    expect(matchLang("es-MX")).toBe("es");
    expect(matchLang("pt-PT")).toBe("pt-BR");
    expect(matchLang("pt-br")).toBe("pt-BR");
    expect(matchLang("de")).toBe("de");
    expect(matchLang("ja")).toBeNull();
    expect(matchLang(null)).toBeNull();
  });

  it("fills placeholders and leaves an unknown one as written", () => {
    expect(fill("Play {name}", { name: "Thud" })).toBe("Play Thud");
    expect(fill("{n} of {m}", { n: 2 })).toBe("2 of {m}");
  });

  it("English's placeholders are plain names", () => {
    for (const [k, v] of Object.entries(EN)) expect(v.replace(/\{\w+\}/g, ""), k).not.toMatch(/[{}]/);
  });

  for (const f of FILES) {
    it(`${f}: English's keys only, the same placeholders`, () => {
      const theirs = read(f);
      const extra = Object.keys(theirs).filter((k) => !(k in EN));
      expect(extra, "keys English doesn't have").toEqual([]);
      const wrong = Object.entries(theirs).filter(([k, v]) => holes(v).join() !== holes(EN[k]!).join()).map(([k]) => k);
      expect(wrong, "placeholders that differ from English's").toEqual([]);
      // (Listed, never failed: the layout guard is the check. Eric, Dec 18.)
      const long = longerKeys(EN, theirs);
      if (long.length) console.info(`${f}: ${long.length} more than ${LONGER_BY * 100}% longer than the English, for the layout check (e2e/languages.spec.ts):\n${long.map((l) => `  ${l.key}: "${l.theirs}" (English "${l.english}")`).join("\n")}`);
    });
  }

  it("lists a translation that runs well past its English, and only that", () => {
    // (Settings: 8 letters, so up to 9 isn't listed and 10 is. A letter with an accent counts once.)
    const en = { a: "Back", b: "Settings", c: "Exit" };
    expect(longerKeys(en, { a: "Retour", b: "Options", c: "Sortir" }).map((l) => l.key)).toEqual(["a", "c"]);
    expect(longerKeys(en, { b: "Réglages" })).toEqual([]);
    expect(longerKeys(en, { b: "Настройки" })).toEqual([]);
    expect(longerKeys(en, { b: "Einstellung" }).map((l) => l.key)).toEqual(["b"]);
  });
});
