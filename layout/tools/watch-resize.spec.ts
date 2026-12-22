import { mkdirSync, writeFileSync } from "node:fs";
import { test, type Page } from "@playwright/test";
import { named } from "../../e2e/helpers.ts";
import { THEME, viewportContext } from "./nine.ts";
import { watchMeasure } from "./watch-measure.ts";
/**
 * A scene (packages/app/src/scenes.ts) left open while the window changes, against the same scene opened fresh at that size: resize, look, reload,
 * look, and on to the next size. WATCH_PAGES=boss-win,raid,/ladder (a scene's id or an address). Each test's "resize--<scene>-<device>.json" lists what sits somewhere else (over
 * WATCH_PX, 4). Pictures "<scene>--<size>-{resized,fresh}.png" only where something differs.
 */
const OUT = process.env.STILLS_OUT!;
mkdirSync(OUT, { recursive: true });
const PX = Number(process.env.WATCH_PX ?? 4);
const WAYS = {
  computer: { phone: false, scale: 1, steps: (process.env.WATCH_STEPS ?? "1920x1080,900x700,1366x768,1024x768,1536x730,900x700,1920x1080").split(",") },
  tablet: { phone: true, scale: 2, steps: ["768x1024", "1024x768", "768x1024"] },
};
test.describe.configure({ mode: "parallel" });
type Box = { x: number; y: number; w: number; h: number };
export async function compare(page: Page, name: string, size: string, fresh: () => Promise<void>, settle: number) {
  await page.waitForTimeout(settle);
  const a = await watchMeasure(page), shotA = await page.screenshot({ scale: "css" });
  await fresh();
  const b = await watchMeasure(page), shotB = await page.screenshot({ scale: "css" });
  const pa = a.parts as Record<string, Box>, pb = b.parts as Record<string, Box>;
  const off = (["x", "y", "w", "h"] as const);
  const moved = Object.keys(pa).filter((k) => pb[k] && off.some((o) => Math.abs(pa[k]![o] - pb[k]![o]) > PX)).map((k) => [k, off.map((o) => pa[k]![o]).join(","), off.map((o) => pb[k]![o]).join(",")]);
  const res = { size, moved, onlyResized: Object.keys(pa).filter((k) => !pb[k]), onlyFresh: Object.keys(pb).filter((k) => !pa[k]) };
  if (moved.length || res.onlyResized.length || res.onlyFresh.length) writeFileSync(`${OUT}/${name}--${size}-resized.png`, shotA), writeFileSync(`${OUT}/${name}--${size}-fresh.png`, shotB);
  return res;
}
for (const id of (process.env.WATCH_PAGES ?? "boss-win").split(","))
  for (const [device, d] of Object.entries(WAYS))
    test(`resize ${id} on a ${device} (${THEME})`, async ({ browser }) => {
      test.setTimeout(180_000);
      const wh = (s: string) => { const [width, height] = s.split("x").map(Number) as [number, number]; return { width, height }; };
      const page = await (await viewportContext(browser, { id, label: id, ...wh(d.steps[0]!), scale: d.scale, phone: d.phone })).newPage();
      await named(page, "Playthrough");
      const open = async () => { await page.goto(id.startsWith("/") ? `${id}?theme=${THEME}` : `/?scene=${id}&theme=${THEME}`); await page.waitForTimeout(3000); };
      await open();
      const out = [];
      for (const s of d.steps.slice(1)) { await page.setViewportSize(wh(s)); out.push(await compare(page, `${id.replace(/\W+/g, "")}-${device}`, s, open, 1500)); }
      writeFileSync(`${OUT}/resize--${id.replace(/\W+/g, "")}-${device}.json`, JSON.stringify(out, null, 1));
      await page.context().close();
    });
