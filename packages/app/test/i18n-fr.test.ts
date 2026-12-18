import { describe, expect, it } from "vitest";
import en from "../src/i18n/en.json" with { type: "json" };
import fr from "../src/i18n/fr.json" with { type: "json" };

/**
 * French has every English key, the same placeholders, and is never longer than the English (Eric's rule: every language fits the
 * English box) except the keys listed in fr.notes.md, which the e2e guard measures on screen.
 */
const EN = en as Record<string, string>;
const FR = fr as Record<string, string>;
const OVER = new Set([
  "common.back",
  "common.soon",
  "menu.events",
  "home.events",
  "settings.music",
  "settings.board",
  "settings.boardClassic",
  "settings.squads",
  "settings.quickChat",
  "settings.quickChatTitle",
  "settings.signOut",
  "settings.email",
]);
const holes = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort();

describe("fr.json", () => {
  it("has every key, and only those", () => {
    expect(Object.keys(FR).sort()).toEqual(Object.keys(EN).sort());
  });
  it("keeps every placeholder", () => {
    for (const k of Object.keys(EN)) expect(holes(FR[k] ?? ""), k).toEqual(holes(EN[k]!));
  });
  it("is never longer than the English, but for the noted keys", () => {
    const long = Object.keys(EN).filter((k) => [...(FR[k] ?? "")].length > [...EN[k]!].length);
    expect(long.filter((k) => !OVER.has(k))).toEqual([]);
  });
});
