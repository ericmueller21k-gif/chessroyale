import { writeFileSync } from "node:fs";
import { modeRankSettings, rankView } from "@chessroyale/core";
import { expect } from "@playwright/test";
import { KEY_SIZES } from "../packages/app/src/sizes/key-sizes.ts";
import { test } from "./helpers.ts";

/** Review of claude/anticheat-not-engines at 0ece96eb (never for merging): the end page under the limit beside the ordinary ranked one. */
const OUT = process.env.REVIEW_OUT ?? "test-results";
const LANGS = ["en", "de", "es", "fr", "pt-BR", "ru"];
const rank = rankView({ games: 40, ladder: 1005 }, modeRankSettings("crowd"));

test("the limited end page at every key size and language, against the ranked one @phone-only", async ({ browser }) => {
  test.setTimeout(900_000);
  const out: unknown[] = [];
  for (const size of KEY_SIZES) {
    const ctx = await browser.newContext({ viewport: { width: size.width, height: size.height }, isMobile: size.mobile, hasTouch: size.mobile, deviceScaleFactor: 1 });
    await ctx.addInitScript(() => localStorage.setItem("hunchess.tutorial.dismissed", "1"));
    const open = async (path: string) => {
      const page = await ctx.newPage();
      await page.route(/\/api\/me(\?|$)/, async (route) => {
        const res = await route.fetch();
        await route.fulfill({ response: res, json: { ...((await res.json()) as object), crowdRank: { rank, games: 40, wins: 1, peak: rank } } });
      });
      await page.addInitScript(() => {
        const log: [number, string, string, string, number, number][] = [];
        (window as never as { __log: unknown }).__log = log;
        const tick = () => {
          const spot = document.querySelector(".es-spot");
          const plate = document.querySelector(".es-plate");
          if (spot && plate) {
            const show = spot.getAttribute("data-show")!;
            const words = spot.querySelector(`.es-earned-${show}`)?.textContent ?? "";
            const row = [Math.round(performance.now()), document.querySelector(".es-rewards")!.getAttribute("data-es")!, show, words.replace(/[+−-]?\d+/, "#"), Math.round(spot.getBoundingClientRect().height), Math.round(plate.getBoundingClientRect().top + window.scrollY)] as (typeof log)[number];
            const last = log.at(-1);
            if (!last || last.slice(1).join() !== row.slice(1).join()) log.push(row);
          }
          requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      });
      await page.goto(path);
      await page.locator(".es-rewards").waitFor({ timeout: 60_000 });
      await page.reload();
      await expect(page.locator(".es-rewards")).toHaveAttribute("data-es", "done", { timeout: 60_000 });
      await page.waitForTimeout(400);
      return page;
    };
    const facts = (page: Awaited<ReturnType<typeof open>>) =>
      page.evaluate(() => {
        const p = document.querySelector<HTMLElement>('.es-earned-rp .es-parts');
        const b = p?.getBoundingClientRect();
        const spot = document.querySelector(".es-spot")!.getBoundingClientRect();
        return { text: p?.textContent ?? null, left: b && Math.round(b.left), right: b && Math.round(b.right), spot: [Math.round(spot.left), Math.round(spot.right), Math.round(spot.height)], vw: document.documentElement.clientWidth, sw: document.documentElement.scrollWidth, plate: Math.round(document.querySelector(".es-plate")!.getBoundingClientRect().top + window.scrollY), log: (window as never as { __log: unknown }).__log };
      });
    for (const lang of LANGS) {
      const page = await open(`/?scene=crowd-limited&lang=${lang}&rp=0`);
      out.push({ size: size.name, lang, ...(await facts(page)) });
      if (lang === "en" || lang === "pt-BR") await page.screenshot({ path: `${OUT}/${size.name.replace(/ /g, "-")}-${lang}.png` });
      await page.close();
    }
    const base = await open("/?scene=crowd-ranked&lang=en");
    out.push({ size: size.name, lang: "RANKED", ...(await facts(base)) });
    await base.close();
    await ctx.close();
  }
  writeFileSync(`${OUT}/facts.json`, JSON.stringify(out));
});
