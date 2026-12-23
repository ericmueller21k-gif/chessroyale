import { writeFileSync } from "node:fs";
import { expect } from "@playwright/test";
import { asAdmin, giveItems, test, wearItem } from "../../e2e/helpers.ts";
import { SIX, THEME } from "./nine.ts";
import { account } from "./watch-account.ts";
import { OUT, shooter } from "./shots.ts";
/** Home's "Tutorial 0/5" beside a pawn on the widest rides: what lies on it. tuthome--<size>.json. */
const RIDES = ["riding-chirp", "moon-ride", "alfil-howdah", "bigboy-buggy", "ginger-sled", "folio-crane", "smudgy-brush", "balloon-pup"];
for (const v of SIX)
  test(`tutorial link at home on ${v.label} (${THEME})`, async ({ browser }) => {
    test.setTimeout(5 * 60_000); const page = await account(browser, v), { step, errors } = shooter(page, v, "tuthome"), out: Record<string, unknown> = {}; await asAdmin(page);
    const got = await giveItems(page, [...RIDES.map((def) => ({ def, color: "cobalt", blemish: 0 })), { def: "magician-cape", color: "midnight" }]).catch((e) => { errors.push(String(e).slice(0, 200)); return [] as string[]; }); if (got[8]) await wearItem(page, "back", got[8]).catch((e) => errors.push(String(e).slice(0, 120)));
    for (const [i, ride] of RIDES.entries()) await step(ride, async () => {
      await wearItem(page, "ride", got[i]!); await page.goto("/?nolanding"); const link = page.getByTestId("home-tutorials"); await expect(link).toBeVisible({ timeout: 40_000 }); await page.waitForTimeout(1200);
      const b = (await link.boundingBox())!, clip = { x: Math.max(0, b.x - 30), y: Math.max(0, b.y - 60), width: Math.min(v.width - Math.max(0, b.x - 30), 330), height: Math.min(v.height - Math.max(0, b.y - 60), 160) };
      await page.screenshot({ path: `${OUT}/th-${ride}--${v.id}.png`, clip });
      // (The same with the link gone and back: whatever differs inside its box but isn't its words is drawn there.)
      out[ride] = await page.evaluate(() => { const l = document.querySelector<HTMLElement>('[data-testid="home-tutorials"]')!, r = document.createRange(); r.selectNodeContents(l); const a = r.getBoundingClientRect(); return [...document.querySelectorAll<HTMLElement>("canvas, svg, img, .fd-hero *")].filter((e) => !l.contains(e) && !e.contains(l) && e.checkVisibility()).map((e) => [e, e.getBoundingClientRect()] as const).filter(([, b]) => b.width && Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1).map(([e, b]) => `${e.tagName}.${String(e.className?.toString()).slice(0, 30)} ${Math.round(b.left)},${Math.round(b.top)},${Math.round(b.right)},${Math.round(b.bottom)}`).slice(0, 6); });
    });
    writeFileSync(`${OUT}/tuthome--${v.id}.json`, JSON.stringify({ ...out, errors }, null, 1)); await page.context().close();
  });
