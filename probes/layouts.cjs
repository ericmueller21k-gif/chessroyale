// Which code lays the page out every frame while a solo boss battle waits for your move. Run against the dev server (unminified, so
// the stacks name files and lines): npx vite packages/app --port 5199, then  node layouts.cjs
const { chromium } = require("playwright");
const fs = require("node:fs");
const ORIGIN = process.env.ORIGIN || "http://localhost:5199";
(async () => {
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  await context.addInitScript(() => { try { localStorage.setItem("hunchess.tutorial.dismissed", "1"); localStorage.setItem("hunchess.quests.seenDay", "9999999999999"); localStorage.setItem("hunchess.quests.noPop", "1"); localStorage.setItem("hunchess.events.quiet", "1"); } catch {} });
  const page = await context.newPage();
  await page.goto(ORIGIN + "/" + (process.argv[2] ? `?boss=${process.argv[2]}` : ""), { timeout: 120_000 });
  await page.getByRole("main").getByRole("button", { name: /^Boss Battle/ }).click({ timeout: 120_000 });
  await page.locator("html[data-match-chunk]").waitFor({ state: "attached", timeout: 120_000 });
  await page.getByRole("main").getByRole("button", { name: "START" }).click();
  await page.locator(".bd-board, .own-board, cg-board").first().waitFor({ timeout: 120_000 }).catch(() => {});
  await page.waitForTimeout(20_000); // the intro over, your move, nothing happening
  const title = await page.evaluate(() => document.body.innerText.replace(/\s+/g, " ").slice(0, 60));
  await browser.startTracing(page, { categories: ["devtools.timeline", "disabled-by-default-devtools.timeline.stack"] });
  await page.waitForTimeout(3000);
  const trace = JSON.parse((await browser.stopTracing()).toString());
  const by = new Map(); let n = 0;
  for (const e of trace.traceEvents) {
    if (!(e.name === "Layout" && e.ph === "X") && !(e.name === "UpdateLayoutTree" && e.ph === "X")) continue;
    const st = e.args?.beginData?.stackTrace ?? e.args?.beginData?.stack ?? e.args?.data?.stackTrace;
    if (e.name === "Layout") n++;
    const top = st?.slice(0, 3).map((f) => `${f.functionName || "(anonymous)"} ${String(f.url).replace(/^.*\/src\//, "src/").replace(/\?.*$/, "")}:${f.lineNumber + 1}`).join(" < ") ?? "(no script: a CSS animation, or the frame's own layout)";
    const k = `${e.name}: ${top}`;
    by.set(k, (by.get(k) ?? 0) + 1);
  }
  console.log(`"${title}"\n${n} layouts in 3 s at rest; by what asked for them:`);
  for (const [k, c] of [...by].sort((a, b) => b[1] - a[1]).slice(0, 8)) console.log(String(c).padStart(5), k);
  const anims = await page.evaluate(() => document.getAnimations().filter((a) => a.playState === "running").map((a) => { const el = a.effect?.target; return `${a.animationName ?? a.constructor.name} on ${el?.tagName?.toLowerCase()}.${String(el?.className?.baseVal ?? el?.className).split(" ").slice(0, 2).join(".")}`; }));
  const t = {}; for (const a of anims) t[a] = (t[a] ?? 0) + 1;
  console.log(`running animations at rest: ${anims.length}`); for (const [k, c] of Object.entries(t).sort((a, b) => b[1] - a[1]).slice(0, 10)) console.log(String(c).padStart(5), k);
  process.exit(0);
})().catch((e) => { console.error(String(e)); process.exit(1); });
