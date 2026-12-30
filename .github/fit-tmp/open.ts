import { expect, type Page, type Frame } from "@playwright/test";
import { bossAloneFromHome, playAsGuest } from "../../e2e/helpers.ts";
import { yourMove } from "../../e2e/boss-battle.ts";
export const KEY = "hunchess.test.fit";
/** The page, or a stand-in whose locators and evaluate are the frame's (its mouse and keyboard the page's). */
export async function game(page: Page): Promise<Page> {
  const f = page.frames().find((f) => f !== page.mainFrame() && f.parentFrame() === page.mainFrame());
  if (!f) return page;
  return new Proxy(page, { get: (p, k) => { const o: any = k in f && !["mouse","keyboard"].includes(String(k)) ? f : p; const v = o[k]; return typeof v === "function" ? v.bind(o) : v; } }) as Page;
}
export async function open(page: Page, screen: string, theme = "light"): Promise<Page> {
  const at: Record<string, string> = { home: `/?nolanding&theme=${theme}`, boss: "/boss?nolanding&debug", duel: `/?scene=duel-etch-pop&theme=${theme}`, town: "/town?nolanding&debug", shop: "/shop?nolanding" };
  await page.goto(at[screen]!);
  await page.waitForTimeout(1500);
  const g = await game(page);
  if (screen === "town") await expect(g.locator("canvas.town-canvas")).toHaveAttribute("data-ready", "1", { timeout: 60_000 });
  if (screen === "boss") { await g.getByRole("radiogroup", { name: "Bosses" }).getByRole("radio", { name: "Ginger", exact: true }).click(); await g.getByRole("button", { name: "START" }).first().click(); await yourMove(g, { settle: 2500 }); }
  if (screen !== "boss") await page.waitForTimeout(1800);
  return g;
}
