import { describe, expect, it } from "vitest";
import en from "../src/i18n/en.json" with { type: "json" };
import fr from "../src/i18n/fr.json" with { type: "json" };

/**
 * French has every English key (the ones once left out because the old count allowed nothing longer are in since Eric's Dec 18 rule: a
 * translation may run longer, docs/rules/eric.md). Core's i18n.test.ts checks the placeholders; e2e/languages.spec.ts checks the layout.
 */
const EN = en as Record<string, string>;
const FR = fr as Record<string, string>;

describe("fr.json", () => {
  it("has every key", () => {
    expect(Object.keys(EN).filter((k) => !(k in FR))).toEqual([]);
  });
});
