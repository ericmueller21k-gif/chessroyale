const { chromium } = require("playwright");
const csp = process.argv[2];
(async () => {
  const b = await chromium.launch();
  const c = await b.newContext();
  await c.route("**/*", (r) => {
    const u = new URL(r.request().url());
    if (u.hostname === "hunchess.com") return r.fulfill({ contentType: "text/html", headers: { "content-security-policy": csp, "x-frame-options": "SAMEORIGIN" }, body: "<p id=g>game</p>" });
    return r.fulfill({ contentType: "text/html", body: '<iframe src="https://hunchess.com/?scene=home"></iframe>' });
  });
  for (const host of ["control.hunchess.com", "www.hunchess.com", "other.example"]) {
    const p = await c.newPage();
    await p.goto(`https://${host}/`);
    await p.waitForTimeout(500);
    console.log(host, (await p.frames()[1]?.locator("#g").count().catch(() => 0)) === 1 ? "framed" : "refused");
  }
  await b.close();
})();
