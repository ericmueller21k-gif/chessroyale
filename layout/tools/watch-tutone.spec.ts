import { asAdmin, test } from "../../e2e/helpers.ts";
import { SIX, THEME } from "./nine.ts";
import { account } from "./watch-account.ts";
import { OUT, shooter } from "./shots.ts";
/** Single steps of a tutorial right after the window changes size, a picture of each 1.5 s later. TO_STEPS="boss:hollow:desktop:small-window,…" (part, step, from, to). */
const AT = (n: string) => SIX.find((s) => s.id.startsWith(n))!;
test.describe.configure({ mode: "parallel" });
for (const one of process.env.TO_STEPS!.split(",")) {
  const [part, step, from, to] = one.split(":") as [string, string, string, string];
  test(`${part} ${step}: ${from} to ${to} (${THEME})`, async ({ browser }) => {
    test.setTimeout(120_000); const page = await account(browser, AT(from)); shooter(page, AT(from), "tutone"); await asAdmin(page); await page.goto(`/?nolanding&quick&tutorial=${part}&at=${step}`);
    await page.waitForFunction((b) => document.querySelector<HTMLElement>(".tut-root")?.dataset.step === b && document.querySelector(".tut-box"), step, { timeout: 60_000 }); await page.waitForTimeout(700);
    await page.setViewportSize({ width: AT(to).width, height: AT(to).height }); await page.waitForTimeout(1500);
    await page.screenshot({ path: `${OUT}/one-${part}-${step}--${THEME}--${AT(to).id}.png`, scale: "css" }); await page.context().close();
  });
}
