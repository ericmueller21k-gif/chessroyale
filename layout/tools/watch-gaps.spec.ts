import { mkdirSync, writeFileSync } from "node:fs";
import { expect, type Page } from "@playwright/test";
import { named, pickMode, test } from "../../e2e/helpers.ts";
import { SIX, THEME, viewportContext } from "./nine.ts";
/**
 * Where the board and everything beside it are, in a 1 v 1 (in play and at its end), a 50 v 50 and Squads, one page resized through the windows.
 * Run it on main and on a branch, then compare the two gaps.json files: a shared frame changed only what it meant to. STILLS_OUT, WATCH_WINDOWS.
 */
const OUT = process.env.STILLS_OUT!;
mkdirSync(OUT, { recursive: true });
const WINDOWS = (process.env.WATCH_WINDOWS ?? "900x700,1024x768,1100x800,1280x720,1366x768,1536x730,1920x1080").split(",").map((s) => s.split("x").map(Number) as [number, number]);
const PC = SIX.find((s) => s.id.startsWith("desktop"))!;
const PARTS = ".board-wrap, .side-nav, .app-menu, .standings, .mini-tower, .mv-list, .move-list, .qchat, .friends-panel, .dv-strip, .dv-side, .dv-status, .hud-row, .play-slot, .boss-bar, [class*=sq-side], .es-card, .es-board, .rv-board, main";
async function look(page: Page, tag: string, out: Record<string, unknown>) {
  for (const [width, height] of WINDOWS) {
    await page.setViewportSize({ width, height });
    await page.waitForTimeout(500);
    out[`${tag} ${width}x${height}`] = await page.evaluate((sel) => {
      const r: Record<string, number[]> = {};
      document.querySelectorAll<HTMLElement>(sel).forEach((e) => {
        if (!e.offsetWidth) return;
        const b = e.getBoundingClientRect();
        let k = String(e.className).split(" ").slice(0, 2).join(".") || e.tagName;
        while (r[k]) k += "'";
        r[k] = [b.left, b.top, b.right, b.bottom].map(Math.round);
      });
      return r;
    }, PARTS);
    await page.screenshot({ path: `${OUT}/g-${tag}--${width}x${height}.png`, scale: "css" });
  }
}
test.describe.configure({ mode: "parallel" });
for (const mode of ["duel", "fifty", "squads"])
  test(`gaps ${mode} (${THEME})`, async ({ browser }) => {
    test.setTimeout(300_000);
    const out: Record<string, unknown> = {};
    const open = async (n: string) => { const p = await (await viewportContext(browser, PC)).newPage(); await named(p, n); return p; };
    const a = await open("Playthrough");
    const pool = `wg${Math.random().toString(36).slice(2, 8)}`;
    if (mode === "duel") {
      const b = await open("Other");
      for (const p of [a, b]) await p.goto(`/1v1?nolanding&debug&pool=${pool}`);
      await expect(a.locator(".dv-status")).toContainText(/first move|Your move|Their move/, { timeout: 60_000 });
      await a.waitForTimeout(800);
      await look(a, "duel-play", out);
      writeFileSync(`${OUT}/gaps-${mode}.json`, JSON.stringify(out, null, 1));
      await a.getByRole("button", { name: "Match options" }).locator("visible=true").first().click();
      await a.getByRole("dialog", { name: "Match options" }).getByRole("button", { name: /^(Resign|Abort|Cancel)/ }).first().click();
      await a.getByRole("alertdialog").getByRole("button", { name: /Resign|Abort|Yes/ }).first().click({ timeout: 5000 }).catch(() => undefined);
      await expect(a.getByTestId("es-title")).toBeVisible({ timeout: 90_000 });
      await a.waitForTimeout(4000);
      await look(a, "duel-end", out);
    } else {
      await a.goto(`/?nolanding&debug&clock=60&pool=${pool}`);
      await pickMode(a, mode === "squads" ? "Squads" : "50 v 50");
      await a.getByRole("button", { name: "PLAY", exact: true }).click();
      await expect(a.locator(".board-wrap").first()).toBeVisible({ timeout: 120_000 });
      await expect.poll(() => a.evaluate(() => (window as any).squads?.lobby?.phase ?? (window as any).match?.phase?.kind), { timeout: 120_000 }).toMatch(/^(play|watching|bracket)$/);
      // (Squads' first match: its three coach cards and the round's title first.)
      if (mode === "squads") for (let i = 0; i < 3; i++) await a.getByRole("button", { name: "OK", exact: true }).click({ timeout: 4000 }).catch(() => undefined);
      await a.waitForTimeout(mode === "squads" ? 8500 : 1500);
      await look(a, `${mode}-play`, out);
    }
    writeFileSync(`${OUT}/gaps-${mode}.json`, JSON.stringify(out, null, 1));
  });
