import { TUTORIAL } from "@chessroyale/core";
import { expect } from "@playwright/test";
import { test } from "./helpers.ts";
import { boxRule, lastingFault, settled, toLine } from "./tutorial-box.ts";

/** The narrator's box, at every step of every part (tutorial-box.ts). The Boss Battle's, the longest, is walked in tutorial-box-boss.spec.ts. */
for (const part of ["sample", ...TUTORIAL.parts.filter((p) => p !== "boss")]) boxRule(part);

// (Main, Dec 26: a turned tablet's board and scores had come to rest a moment before its arrows were drawn. His place was chosen then, and he
// stayed over "Previous move" for the whole line.)
test("a turned tablet whose arrows are drawn late: the narrator moves off them", async ({ page }, info) => {
  test.skip(info.project.name !== "phone", "a tablet's turn");
  await page.setViewportSize({ width: 768, height: 1024 });
  await page.goto("/?nolanding&quick&tutorial=crowd&at=line");
  await toLine(page, "line");
  const late = await page.addStyleTag({ content: ".tut-stage .history-nav { display: none }" });
  await page.setViewportSize({ width: 1024, height: 768 });
  await settled(page);
  // (He has taken his place, and the arrows come a moment after.)
  await page.waitForTimeout(400);
  await late.evaluate((e) => (e as Element).remove());
  await expect(page.locator(".tut-stage").getByRole("button", { name: "Previous move" })).toBeVisible();
  expect(await lastingFault(page)).toBeNull();
});
