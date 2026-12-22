import { expect } from "@playwright/test";
import { asSignedIn, test } from "../../e2e/helpers.ts";
import { SIX, viewportContext } from "./nine.ts";
test.describe.configure({ mode: "parallel" });
for (const v of SIX.filter((s) => /^(phone|tablet-across|tablet-768|laptop)/.test(s.id)))
  test(`leap ${v.label}`, async ({ browser }) => {
    const page = await (await viewportContext(browser, v)).newPage();
    await asSignedIn(page, `lp${v.width}`);
    await page.goto("/shop");
    await page.getByRole("tab", { name: "Champions", exact: true }).click();
    for (const n of ["Ninja", "Storm Wizard"]) {
      await page.getByRole("button", { name: `Preview the ${n}` }).click();
      await page.waitForTimeout(1500);
      // (At his highest the page's own clock of frames is held, so the picture is of that moment.)
      await page.evaluate(() => {
        [...document.querySelectorAll("[role=dialog] button")].find((b) => b.textContent === "Last Stand")!.dispatchEvent(new MouseEvent("click", { bubbles: true }));
        const c = document.querySelector<HTMLCanvasElement>(".ct-stage canvas")!;
        return new Promise<void>((done) => {
          const real = window.requestAnimationFrame;
          const look = () => {
            const y = -parseFloat(c.style.translate.split(" ")[1] ?? "0");
            if (y > 20.8) return (window.requestAnimationFrame = () => 0), done();
            real(look);
          };
          look();
        });
      });
      await page.getByRole("dialog", { name: n, exact: true }).screenshot({ path: `${process.env.STILLS_OUT}/leap-${n.replace(" ", "-").toLowerCase()}--${v.id}.png` });
      await page.reload();
      await page.getByRole("tab", { name: "Champions", exact: true }).click();
    }
  });
