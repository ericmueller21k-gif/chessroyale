const { chromium } = require("playwright");
(async () => { const b = await chromium.launch();
  const c = await b.newContext({ viewport: { width: 360, height: 640 } });
  await c.route("https://hunchess.com/**", (r) => r.continue({ headers: { ...r.request().headers(), "CF-Access-Client-Id": process.env.CF_ACCESS_CLIENT_ID2, "CF-Access-Client-Secret": process.env.CF_ACCESS_CLIENT_SECRET2 } }));
  const p = await c.newPage(); await p.goto("https://hunchess.com/?scene=trade-check-wrong", { waitUntil: "load" }); await p.waitForTimeout(6000);
  console.log(await p.evaluate(() => { const r = (s) => { const e = document.querySelector(s); if (!e) return null; const b = e.getBoundingClientRect(); return [b.top, b.bottom]; }; return JSON.stringify({ card: r(".trade-check"), bar: r(".trade-bar"), t: document.body.innerText.slice(0, 160) }); }));
  await b.close(); })();
