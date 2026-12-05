// Throwaway (not committed): Folio's DRAFT banner at every key size, frozen after its slam.
import { test } from "./helpers.ts";
import { bossAloneFromHome } from "./helpers.ts";
import { quiet, submit, yourMove } from "./boss-battle.ts";
import { KEY_SIZES } from "../scripts/key-sizes.mjs";
import { writeFileSync } from "node:fs";

test("key sizes: a power banner", async ({ browser }) => {
  test.setTimeout(900_000);
  const out = process.env.KS_OUT!;
  for (const s of KEY_SIZES) {
    const ctx = await browser.newContext({ viewport: { width: s.width, height: s.height }, isMobile: s.mobile, hasTouch: s.mobile, deviceScaleFactor: 1 });
    const page = await ctx.newPage();
    await page.goto("/?debug&pace=quick&clock=60&laststand=0&brain=stockfish&boss=folio&power=draft");
    await bossAloneFromHome(page);
    const banner = page.locator(".fight-banner.power-cut");
    for (let i = 0; i < 12; i++) {
      if (await banner.isVisible()) break;
      try { await banner.waitFor({ timeout: 4000 }); break; } catch {}
      await yourMove(page);
      const st = await page.evaluate(() => { const m = (window as any).match; return { fen: m.phase.board?.fen as string, allowed: (m.boss?.powers?.allowed ?? null) as string[] | null }; });
      await submit(page, quiet(st.fen, st.allowed), st.fen);
    }
    await banner.waitFor({ timeout: 30_000 });
    await page.waitForTimeout(650);
    await page.evaluate(() => document.getAnimations().forEach((a) => a.pause()));
    writeFileSync(`${out}-${s.width}x${s.height}.png`, await page.screenshot());
    await ctx.close();
  }
});
