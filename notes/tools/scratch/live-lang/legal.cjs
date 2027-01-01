const { chromium } = require("playwright");
(async () => {
  const b = await chromium.launch();
  const c = await b.newContext({ viewport: { width: 1366, height: 768 } });
  await c.route("https://hunchess.com/**", (r) => r.continue({ headers: { ...r.request().headers(), "CF-Access-Client-Id": process.env.CF_ACCESS_CLIENT_ID2, "CF-Access-Client-Secret": process.env.CF_ACCESS_CLIENT_SECRET2 } }));
  await Promise.all(["/handbook", "/faq", "/privacy", "/terms", "/refunds", "/prices", "/contact"].map(async (u) => {
    const p = await c.newPage(); await p.goto("https://hunchess.com" + u, { waitUntil: "domcontentloaded" }); await p.waitForTimeout(6000);
    console.log(u, "->", new URL(p.url()).pathname + new URL(p.url()).hash, "|", await p.title(), "| h1:", (await p.locator("h1").allInnerTexts()).join(" / ").slice(0, 90), "|", (await p.locator("body").innerText()).length, "| scrollY", await p.evaluate(() => scrollY));
  }));
  await b.close();
})();
