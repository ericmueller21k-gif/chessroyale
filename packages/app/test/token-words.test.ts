import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { bossCrateOf, dropBosses, playableBosses } from "@chessroyale/core";
import { tokenGotLine, tokenSpendLine } from "../src/boss-tokens.ts";
import { TOKEN_ART } from "../src/components/tokens/index.ts";
import { LANGUAGES, loadLang, loadWords } from "../src/i18n/index.ts";

/** The result screen's token box: what it says, in English and in the player's language (Dec 30: it was English in every one). */
describe("the token box's words", () => {
  beforeAll(() => loadWords(["results"]));
  afterAll(() => loadLang("en"));

  it("in English: a or an, and the shop's name after an s", () => {
    expect(tokenGotLine("tiger")).toBe("You got a Babur token!");
    expect(tokenGotLine("alfil")).toBe("You got an Alfil token!");
    expect(tokenGotLine("clown")).toBe("You got a Boingo token!");
    expect(tokenSpendLine("tiger")).toBe("Spend it at Babur's shop in Chess Town.");
    expect(tokenSpendLine("gardener")).toBe("Spend it at Puddles' shop in Chess Town.");
    // (Sent to a shop only where one sells that boss's crate.)
    for (const b of dropBosses()) expect(tokenSpendLine(b.id) !== null, b.id).toBe(!!bossCrateOf(b.id));
  });

  it("in the other five languages, with the boss's name in both lines", async () => {
    const english = [tokenGotLine("tiger"), tokenSpendLine("tiger")];
    for (const { code } of LANGUAGES.filter((l) => l.code !== "en")) {
      await loadLang(code);
      await loadWords(["results"]);
      const theirs = [tokenGotLine("tiger"), tokenSpendLine("tiger")];
      for (const [i, line] of theirs.entries()) {
        expect(line, code).toContain("Babur");
        expect(line, code).not.toBe(english[i]);
      }
    }
  });
});

/** (Jan 2: Don Dough's and Chandy's were plain coins with a letter when the two opened to players.) */
it("every boss a player can meet has a drawn token", () => {
  expect(playableBosses().map((b) => b.id).filter((id) => !TOKEN_ART[id])).toEqual([]);
});
