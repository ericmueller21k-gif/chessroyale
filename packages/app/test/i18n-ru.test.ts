import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/**
 * Russian (ru.json) against the English source: every key, the same placeholders, and never longer than the English
 * (docs/rules/eric.md, every language fits the English box). The keys that can't fit are listed with why in ru.notes.md.
 */
const read = (name: string): Record<string, string> => JSON.parse(readFileSync(new URL(`../src/i18n/${name}`, import.meta.url), "utf8"));
const en = read("en.json");
const ru = read("ru.json");
const holes = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort();
const NOTED_LONGER = new Set(["common.back", "common.soon", "settings.music", "settings.playSound"]);

describe("ru.json", () => {
  it("has every English key and no others", () => {
    expect(Object.keys(ru).sort()).toEqual(Object.keys(en).sort());
  });
  it("keeps every placeholder", () => {
    for (const [k, v] of Object.entries(en)) expect(holes(ru[k] ?? ""), k).toEqual(holes(v));
  });
  it("is never longer than the English, except the keys noted in ru.notes.md", () => {
    const longer = Object.keys(en).filter((k) => [...(ru[k] ?? "")].length > [...en[k]!].length);
    expect(longer.filter((k) => !NOTED_LONGER.has(k))).toEqual([]);
    const notes = readFileSync(new URL("../src/i18n/ru.notes.md", import.meta.url), "utf8");
    for (const k of NOTED_LONGER) expect(notes, k).toContain(`\`${k}\``);
  });
});
