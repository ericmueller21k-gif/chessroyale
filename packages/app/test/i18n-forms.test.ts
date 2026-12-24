import { existsSync, readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it } from "vitest";
import { placeWord } from "../src/boss-words.ts";
import { ordinal } from "../src/events.ts";
import { LANGUAGES, dec, fill, loadLang, t, tryWords } from "../src/i18n/index.ts";
import { nth } from "../src/public-profile.ts";

const I18N = fileURLToPath(new URL("../src/i18n/", import.meta.url));

afterEach(() => loadLang("en"));

describe("a text's other forms (i18n/README.md)", () => {
  it("him and her: his form or hers, whatever the language's counts", () => {
    const en = (champion: string) => fill("{champion|He|She} strikes!", { champion });
    expect([en("he"), en("she")]).toEqual(["He strikes!", "She strikes!"]);
    expect(fill("{champion|Он бьёт|Она бьёт|Она бьёт}!", { champion: "she" }, "ru")).toBe("Она бьёт!");
    expect(fill("{n} {n|ход|хода|ходов}, {champion|он|она|она}", { n: 5, champion: "he" }, "ru")).toBe("5 ходов, он");
  });

  it("in every language's files: no bracket is without its other half", () => {
    for (const area of readdirSync(I18N))
      for (const { code } of LANGUAGES) {
        const file = `${I18N}${area}/${code}.json`;
        if (!existsSync(file)) continue;
        for (const [k, v] of Object.entries(JSON.parse(readFileSync(file, "utf8")) as Record<string, string>))
          expect(v.replace(/\[\+?[^[\]]*\]/g, ""), `${code} ${k}: a bracket without its other half`).not.toMatch(/[[\]]/);
      }
  });

  it("a decimal as the language writes it; English as toFixed has it", async () => {
    expect([dec(1.65), dec(1.005, 2), dec(-0.25), dec(0)]).toEqual([(1.65).toFixed(1), (1.005).toFixed(2), (-0.25).toFixed(1), "0.0"]);
    await loadLang("de");
    expect([dec(1.6), dec(0), dec(3, 0)]).toEqual(["1,6", "0,0", "3"]);
  });

  it("1st has its own words, so French can say 1er and 21e; English is as it was", async () => {
    expect([1, 2, 21].map((n) => placeWord(n, ["th", "st", "nd"][n % 10]!))).toEqual(["1st", "2nd", "21st"]);
    expect([nth(1), ordinal(1), nth(21), ordinal(2)]).toEqual(["1st", "1st", "21st", "2nd"]);
    expect([1, 7].map((n) => t("quests.streakDays", { n }))).toEqual(["1-day streak", "7-day streak"]);
    await loadLang("fr");
    tryWords({ "common.first": "1er", "common.nth": "{n}e", "boss.nth.first": "1er", "boss.nth.st": "{n}e" });
    expect([nth(1), ordinal(1), placeWord(1, "st"), nth(21), ordinal(2), placeWord(21, "st")]).toEqual(["1er", "1er", "1er", "21e", "2e", "21e"]);
  });
});
