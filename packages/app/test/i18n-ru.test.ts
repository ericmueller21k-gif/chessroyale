import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/**
 * Russian (ru.json) against the English source: every key and the same placeholders. A translation may run longer than its English
 * (Eric, Dec 18, docs/rules/eric.md): e2e/languages.spec.ts checks that no box grows for it.
 */
const read = (name: string): Record<string, string> => JSON.parse(readFileSync(new URL(`../src/i18n/${name}`, import.meta.url), "utf8"));
const en = read("en.json");
const ru = read("ru.json");
const holes = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort();

describe("ru.json", () => {
  it("has every English key, and no others", () => {
    expect(Object.keys(ru).sort()).toEqual(Object.keys(en).sort());
  });
  it("keeps every placeholder", () => {
    for (const [k, v] of Object.entries(ru)) expect(holes(v), k).toEqual(holes(en[k] ?? ""));
  });
});
