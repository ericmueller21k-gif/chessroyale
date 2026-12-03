import { describe, expect, it } from "vitest";
import { handbookPage } from "../src/handbook/content.ts";
import { plainText } from "../src/handbook/markdown.ts";

/**
 * The independent review of PR #1204 ("Solo pays little"), N4: what the Handbook tells players about coins must be true. Copy this file
 * to packages/app/test/ on the PR's branch and run `npx vitest run packages/app/test/review-solo-pay-1.test.ts`.
 */
const page = handbookPage();
const text = (id: string) => plainText(page.sections.find((s) => s.id === id)!.blocks);

describe("review of #1204, N4: the Handbook's XP section", () => {
  it("probe N4: no line says every game that earns XP earns coins, since games on your device earn XP and no coins", () => {
    // Fails on the PR: "Games that earn XP also earn coins, up to 300 a day, with a bonus for wins." is kept, and the next line says
    // that games against bots, boss battles you fight alone and tower floors you climb alone earn XP "but no coins".
    expect(text("xp")).not.toMatch(/(^|\n|- )Games that earn XP also earn coins/);
  });
});
