import { test } from "@playwright/test";
import S from "../packages/app/src/sizes/key-sizes.json" with { type: "json" };
test("sheets", async ({ browser }) => {
  test.setTimeout(500_000);
  const shots: string[] = [];
  const cells: [string, string, any][] = S.flatMap((s: any) => ["duel-etch-tap-full", "duel-etch-pop", "scoresheet-end-open"].map((c) => [c, "en", s] as [string, string, any]));
  for (const c of ["duel-etch-tap-full", "duel-etch-pop", "scoresheet-end"]) cells.push([c, "de", { width: 360, height: 640, mobile: true }]);
  for (const [scene, lang, s] of cells) {
    const ctx = await browser.newContext({ viewport: { width: s.width, height: s.height }, isMobile: s.mobile, hasTouch: s.mobile, deviceScaleFactor: 1 });
    await ctx.addInitScript((l) => { localStorage.setItem("brc.lang", l); localStorage.setItem("hunchess.tutorial.dismissed", "1"); }, lang);
    const p = await ctx.newPage();
    await p.goto(`http://localhost:8945/?scene=${scene}`);
    await p.locator(".ss-tap, .ss-ping, [data-testid=scoresheets-line]").first().waitFor({ state: "attached" });
    await p.waitForTimeout(900);
    const b = (await p.screenshot()).toString("base64");
    shots.push(`<figure data-s="${scene}"><img src="data:image/png;base64,${b}" style="height:${s.width > 700 ? 400 : 640}px"><figcaption>${lang} ${s.width}x${s.height}</figcaption></figure>`);
    await ctx.close();
  }
  const p = await (await browser.newContext({ viewport: { width: 1900, height: 600 } })).newPage();
  for (const k of ["duel-etch-tap-full", "duel-etch-pop", "scoresheet-end"]) {
    await p.setContent(`<style>body{display:flex;flex-wrap:wrap;gap:8px;margin:4px}figure{margin:0}</style>` + shots.filter((x) => x.includes(`data-s="${k}`)).join(""));
    await p.screenshot({ path: `/tmp/claude-0/ks-${k}.png`, fullPage: true });
  }
});
