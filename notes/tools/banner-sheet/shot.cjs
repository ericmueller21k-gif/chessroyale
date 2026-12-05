// node shot.cjs <out.png> <w> <query> [css]: the banner sheet with extra css injected
const { chromium } = require("playwright");
(async () => {
  const [out, w, query, css = ""] = process.argv.slice(2);
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: Number(process.env.VW || 1800), height: 1000 }, deviceScaleFactor: Number(process.env.DSF || 1) });
  await p.goto(`http://localhost:5199/banner-sheet.html?w=${w}&${query}`);
  if (css) await p.addStyleTag({ content: css });
  await p.waitForFunction(() => window.__ready, null, { timeout: 30000 });
  await p.evaluate(() => document.fonts.ready);
  await p.waitForTimeout(400);
  await p.locator("#app > div").screenshot({ path: out });
  await b.close();
})();
