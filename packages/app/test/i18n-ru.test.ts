import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/**
 * Russian (ru.json) against the English source: every key, the same placeholders, and never longer than the English
 * (docs/rules/eric.md, every language fits the English box). A key left out because it can't fit shows the English, and
 * ru.notes.md says why.
 */
const read = (name: string): Record<string, string> => JSON.parse(readFileSync(new URL(`../src/i18n/${name}`, import.meta.url), "utf8"));
const en = read("en.json");
const ru = read("ru.json");
const holes = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort();
const LEFT_OUT = new Set(["common.back"]);

describe("ru.json", () => {
  it("has every English key but the ones noted in ru.notes.md, and no others", () => {
    expect(Object.keys(ru).sort()).toEqual(Object.keys(en).filter((k) => !LEFT_OUT.has(k)).sort());
    const notes = readFileSync(new URL("../src/i18n/ru.notes.md", import.meta.url), "utf8");
    for (const k of LEFT_OUT) expect(notes, k).toContain(`\`${k}\``);
  });
  it("keeps every placeholder", () => {
    for (const [k, v] of Object.entries(ru)) expect(holes(v), k).toEqual(holes(en[k] ?? ""));
  });
  it("is never longer than the English", () => {
    expect(Object.keys(ru).filter((k) => [...ru[k]!].length > [...(en[k] ?? "")].length)).toEqual([]);
  });
});
