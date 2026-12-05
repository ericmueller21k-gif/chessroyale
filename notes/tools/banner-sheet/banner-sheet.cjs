// node banner-sheet.cjs <out.png> <w> [query...]: every power banner, still, from /banner-sheet.html on the dev server.
const { chromium } = require("playwright");
(async () => {
  const [out, w, extra = ""] = process.argv.slice(2);
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: Number(process.env.VW || 1800), height: 1000 }, deviceScaleFactor: Number(process.env.DSF || 1) });
  const errs = [];
  p.on("pageerror", (e) => errs.push(String(e)));
  await p.goto(`http://localhost:5199/banner-sheet.html?w=${w}&${extra}`);
  await p.waitForFunction(() => window.__ready, null, { timeout: 30000 });
  await p.evaluate(() => document.fonts.ready);
  await p.waitForTimeout(500);
  const n = await p.locator(".board-mock").count();
  await p.locator("#app > div").screenshot({ path: out, animations: "allow" });
  console.log(out, "banners:", n, errs.length ? "ERR " + errs.join(" | ") : "");
  await b.close();
})();
