import { mkdirSync, writeFileSync } from "node:fs";
import { expect, type Page } from "@playwright/test";
import { asAdmin, tapInTown, test } from "../../e2e/helpers.ts";
import { playQuiet } from "../../e2e/boss-battle.ts";
import { SIX, THEME } from "./nine.ts";
import { account } from "./watch-account.ts";
/**
 * The result page of a won Battle Tower floor as its tickets are paid (the admins' "Win this match"): every element's place, with "TICKETS EARNED"'s wider box (tickets.css) and without it, on the same page. A picture as the tickets
 * fly and at the end. Lists what differs, and what the box lies on. towerwon--<size>.json. STILLS_OUT, STILLS_SIZES, STILLS_THEME.
 */
const OUT = process.env.STILLS_OUT!;
mkdirSync(OUT, { recursive: true });
test.describe.configure({ mode: "parallel" });
const room = (p: Page) => p.locator("canvas.town-shop-canvas");
for (const v of SIX.filter((s) => !process.env.STILLS_SIZES || process.env.STILLS_SIZES.split(",").includes(s.id)))
  test(`a won floor on ${v.label} (${THEME})`, async ({ browser }) => {
    test.setTimeout(240_000);
    const page = await account(browser, v), out: Record<string, any> = {};
    const save = () => writeFileSync(`${OUT}/towerwon--${v.id}.json`, JSON.stringify(out, null, 1));
    await asAdmin(page);
    await page.goto("/town?debug&pace=quick&sky=day");
    await expect(page.locator("canvas.town-canvas")).toHaveAttribute("data-ready", "1", { timeout: 60_000 });
    const card = await tapInTown(page, "home", "tower", page.getByRole("dialog", { name: "Battle Tower", exact: true }));
    await card.getByRole("button", { name: "Go in" }).click();
    await expect(room(page)).toHaveAttribute("data-ready", "1", { timeout: 30_000 });
    const clerk = page.getByRole("dialog", { name: "Clerk", exact: true });
    await expect(async () => {
      if (await clerk.isVisible()) return;
      const xy = await page.evaluate(() => (window as any).__shopAt?.("keeper") ?? null), cv = await room(page).boundingBox();
      expect(xy && cv).toBeTruthy(); await page.mouse.click(cv!.x + xy.x, cv!.y + xy.y); await expect(clerk).toBeVisible({ timeout: 8000 });
    }).toPass({ timeout: 40_000 });
    const start = clerk.getByRole("button", { name: "Start", exact: true }); await expect(start).toBeEnabled({ timeout: 20_000 });
    await start.click(); const win = page.getByRole("button", { name: "Win this match (testing)" }); await expect(win).toBeVisible({ timeout: 60_000 });
    await expect.poll(() => page.evaluate(() => (window as any).match?.phase?.kind), { timeout: 60_000 }).toBe("play"); await win.click();
    await playQuiet(page, { wait: { settle: false }, from: "runner", want: ["e2e4", "d2d4", "g1f3"] } as any);
    const both = () => page.evaluate(() => {
      const all = [...document.querySelectorAll<HTMLElement>("body *")].filter((e) => !e.closest(".tk-fly, .tk-pile, canvas, svg") && e.getClientRects().length), at = () => all.map((e) => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.width, r.height].map((n) => Math.round(n * 10) / 10).join(); }), size = () => [document.documentElement.scrollWidth, document.documentElement.scrollHeight].join();
      const going = document.getAnimations().filter((a) => a.playState === "running"); for (const a of going) a.pause(); // (Only those: play() starts a finished one over.)
      const withIt = at(), s1 = size(), off = document.createElement("style"); off.textContent = ".tk-over:has(> .tk-label){inset:0 !important;padding:0 !important}"; document.head.append(off); const without = at(), s0 = size(); off.remove(); for (const a of going) a.play();
      const box = document.querySelector(".tk-over")!.getBoundingClientRect(), on = [...document.querySelectorAll<HTMLElement>("button, a, [role=button]")].filter((e) => { const r = e.getBoundingClientRect(); return r.width && Math.min(r.right, box.right) - Math.max(r.left, box.left) > 0.5 && Math.min(r.bottom, box.bottom) - Math.max(r.top, box.top) > 0.5; }).map((e) => e.getAttribute("aria-label") ?? e.innerText);
      return { elements: all.length, page: [s1, s0], differ: all.map((e, i) => [String(e.className).slice(0, 40), withIt[i], without[i]]).filter(([, a, b]) => a !== b), box: [box.left, box.top, box.right, box.bottom].map(Math.round), window: innerWidth, on };
    });
    const stack = page.getByTestId("ticket-stack"); await expect(stack.locator(".tk-label")).toBeVisible({ timeout: 120_000 }); await page.waitForTimeout(500);
    out.flying = await both(); await page.screenshot({ path: `${OUT}/won-flying--${v.id}.png`, scale: "css" });
    await expect(stack).toHaveAttribute("data-tix", "done", { timeout: 30_000 }); await page.waitForTimeout(600); out.end = await both(); await page.screenshot({ path: `${OUT}/won-end--${v.id}.png`, scale: "css" });
    save(); await page.context().close();
  });
