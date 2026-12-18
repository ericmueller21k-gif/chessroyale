import { describe, expect, it } from "vitest";
import en from "../src/i18n/en.json" with { type: "json" };
import fr from "../src/i18n/fr.json" with { type: "json" };

/**
 * French has every English key but those left out because no French word fits the English's length (fr.notes.md, "Left out": they
 * show the English until the rule allows a noted key). Core's i18n.test.ts checks the placeholders and the length.
 */
const EN = en as Record<string, string>;
const FR = fr as Record<string, string>;
const LEFT_OUT = [
  "common.back",
  "common.soon",
  "queue.cancel",
  "queue.exit",
  "queue.leave",
  "queue.leaveParty",
  "settings.board",
  "settings.music",
  "settings.signOut",
  "settings.squads",
];

describe("fr.json", () => {
  it("has every key but the ones left out", () => {
    expect(Object.keys(EN).filter((k) => !(k in FR))).toEqual(Object.keys(EN).filter((k) => LEFT_OUT.includes(k)));
  });
});
