import { mkdirSync, writeFileSync } from "node:fs";
import { named, pickMode, test } from "../../e2e/helpers.ts";
import { SIX, viewportContext } from "./nine.ts";
/** Whether anything on the queue pages slides as the seats fill: where the count, its total and the seats sit, every frame until the match opens. */
const OUT = process.env.STILLS_OUT!;
mkdirSync(OUT, { recursive: true });
const ONLY = process.env.STILLS_SIZES?.split(",");
test.describe.configure({ mode: "parallel" });
for (const v of SIX.filter((s) => !ONLY || ONLY.includes(s.id)))
  for (const mode of ["50 v 50", "Squads"])
    test(`count ${mode} on ${v.label}`, async ({ browser }) => {
      test.setTimeout(120_000);
      const page = await (await viewportContext(browser, v)).newPage();
      await named(page, "Playthrough");
      await page.goto(`/?nolanding&debug&pace=quick&pool=wc${Math.random().toString(36).slice(2, 8)}`);
      await pickMode(page, mode);
      await page.getByRole("button", { name: "PLAY", exact: true }).click();
      await page.locator(".fd-count-of").waitFor({ timeout: 30_000 });
      const seen = await page.evaluate(async () => {
        const out: { n: string; of: number; seats: string }[] = [];
        for (const t0 = performance.now(); performance.now() - t0 < 25_000; ) {
          const of = document.querySelector(".fd-count-of"), n = document.querySelector(".fd-count-n"), s = document.querySelector(".fd-seats");
          if (!of || !n) break;
          const b = s?.getBoundingClientRect();
          const row = { n: n.textContent!, of: Math.round(of.getBoundingClientRect().left), seats: b ? [b.left, b.top, b.width, b.height].map(Math.round).join(",") : "" };
          if (JSON.stringify(row) !== JSON.stringify(out.at(-1))) out.push(row);
          await new Promise(requestAnimationFrame);
        }
        return out;
      });
      writeFileSync(`${OUT}/count-${mode.replace(/ /g, "")}--${v.id}.json`, JSON.stringify(seen));
      await page.context().close();
    });
