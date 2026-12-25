import { mkdirSync } from "node:fs";
import { chromium, expect, test, webkit, type Browser } from "@playwright/test";

/** The end pages this branch changes, in WebKit beside Chromium: the figures' sizes, the column's scale, Home. By hand only; comes off the branch. */
const OUT = process.env.SHOTS || "webkit-shots";
mkdirSync(OUT, { recursive: true });
const path = process.env.E2E_CHROMIUM;
const TOWER = ["tower-floor", "tower-loss-dough", "tower-win-ginger", "tower-party", "tower-climb-over"].flatMap((s) => [[320, 568], [340, 640], [360, 640], [390, 844], [820, 1106]].map(([w, h]) => [s, w!, h!, true] as const));
const RAID = ["raid&boss=stranger&stand", "raid&boss=stranger&chat&stand", "raid&boss=stranger&chat"].flatMap((s) => [[360, 640, true], [1024, 768, true], [1366, 768, false], [1920, 1080, false]].map(([w, h, t]) => [s, w as number, h as number, t as boolean] as const));

test("the end pages in WebKit and Chromium", async ({ baseURL }) => {
  test.setTimeout(15 * 60_000);
  const [cr, wk] = [await chromium.launch(path ? { executablePath: path } : {}), path ? await chromium.launch({ executablePath: path }) : await webkit.launch()];
  const look = async (b: Browser, name: string, [scene, width, height, touch]: readonly [string, number, number, boolean]) => {
    const ctx = await b.newContext({ viewport: { width, height }, isMobile: touch, hasTouch: touch, deviceScaleFactor: 1, serviceWorkers: "block", baseURL });
    await ctx.addInitScript(() => localStorage.setItem("hunchess.tutorial.dismissed", "1"));
    const page = await ctx.newPage();
    await page.goto(`/?scene=${scene}`);
    await page.locator(".es-duo, .rd-boss").first().waitFor({ timeout: 30_000 });
    await page.waitForTimeout(2500);
    const read = () => page.evaluate(() => {
      const box = (s: string) => { const e = document.querySelector(s); if (!e) return null; const b = e.getBoundingClientRect(); return [b.left, b.top, b.width, b.height].map((n) => Math.round(n)); };
      const zoom = (s: string) => { const e = document.querySelector(s); return e ? +(+getComputedStyle(e).zoom).toFixed(3) : null; };
      const home = [...document.querySelectorAll(".es-screen .actions .btn")].map((e) => Math.round(e.getBoundingClientRect().bottom)).sort((a, b) => b - a)[0];
      return { duo: zoom(".es-duo"), pawn: box(".es-pawn"), lineup: box(".es-lineup"), boss: box(".rd-boss"), column: zoom(".results-top"), home, sideways: document.documentElement.scrollWidth - innerWidth };
    });
    const seen = await read();
    await page.screenshot({ path: `${OUT}/${scene.replace(/[&=]/g, "-")}-${width}-${name}.png` });
    let old: unknown = null;
    if (scene === "tower-floor" && width === 320) {
      await page.addStyleTag({ content: ".es-duo { zoom: min(1, tan(atan2(100vw - 28px, 312px))) !important; }" });
      old = await read();
    }
    await ctx.close();
    return { seen, old };
  };
  const bad: string[] = [];
  for (const c of [...TOWER, ...RAID].filter((c) => !process.env.ONLY || process.env.ONLY.split(",").includes(`${c[0]}-${c[1]}`))) {
    const [a, b] = await Promise.all([look(cr, "chromium", c), look(wk, "webkit", c)]);
    const at = `${c[0]} ${c[1]}x${c[2]}`;
    console.log("L", wk.browserType().name(), wk.version(), at, "\n   chromium", JSON.stringify(a.seen), "\n   webkit  ", JSON.stringify(b.seen));
    if (b.old) console.log("L CONTROL, the old formula at 320:", "\n   chromium", JSON.stringify(a.old), "\n   webkit  ", JSON.stringify(b.old));
    for (const k of ["duo", "column"] as const) if (Math.abs((a.seen[k] ?? 0) - (b.seen[k] ?? 0)) > 0.01) bad.push(`${at}: ${k} ${a.seen[k]} / ${b.seen[k]}`);
    for (const k of ["pawn", "lineup", "boss"] as const) for (const i of [2, 3]) if (Math.abs((a.seen[k]?.[i] ?? 0) - (b.seen[k]?.[i] ?? 0)) > 2) bad.push(`${at}: ${k}'s ${i === 2 ? "width" : "height"} ${a.seen[k]?.[i]} / ${b.seen[k]?.[i]}`);
    if (b.seen.sideways > 0) bad.push(`${at}: scrolls sideways ${b.seen.sideways}`);
  }
  console.log("L DIFFERENT:", bad.length ? "\n   " + bad.join("\n   ") : "none");
  await cr.close(); await wk.close();
  expect(bad).toEqual([]);
});
