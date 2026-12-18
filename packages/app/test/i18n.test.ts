import { readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { fill, matchLang } from "../src/i18n/index.ts";

/**
 * The language files (docs/areas/languages.md): each has only English's keys, the same placeholders, and no text longer than its English
 * (Eric, Dec 17: every language fits the English box; e2e/languages.spec.ts measures the screens themselves). A key missing is fine (it
 * shows the English) and listed by the translators' own check, not failed here.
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
    it(`${f}: English's keys only, the same placeholders, never longer than the English`, () => {
      const theirs = read(f);
      const extra = Object.keys(theirs).filter((k) => !(k in EN));
      expect(extra, "keys English doesn't have").toEqual([]);
      const wrong = Object.entries(theirs).filter(([k, v]) => holes(v).join() !== holes(EN[k]!).join()).map(([k]) => k);
      expect(wrong, "placeholders that differ from English's").toEqual([]);
      const long = Object.entries(theirs).filter(([k, v]) => [...v].length > [...EN[k]!].length).map(([k, v]) => `${k}: ${[...v].length} > ${[...EN[k]!].length}`);
      expect(long, "longer than the English: reword to fit").toEqual([]);
    });
  }
});
