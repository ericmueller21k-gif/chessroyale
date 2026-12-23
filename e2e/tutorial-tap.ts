import type { Page } from "@playwright/test";

/**
 * A real tap in the middle of what a tutorial lights up, where it is right now; false: nothing glows. Playwright's `click` first waits for
 * frames that show it standing still, and a slow machine draws a tutorial's town at 2 or 3 a second, so a walk hung there (Dec 23). A tap
 * that lands on something over the glow, or beside it, does nothing, so the walk that uses this still fails.
 */
export async function tapGlow(page: Page): Promise<boolean> {
  const at = await page.evaluate(() => {
    const g = document.querySelector('[data-testid="tut-glow"]')?.getBoundingClientRect();
    return g?.width ? { x: g.x + g.width / 2, y: g.y + g.height / 2 } : null;
  });
  if (at) await page.mouse.click(at.x, at.y);
  return !!at;
}
