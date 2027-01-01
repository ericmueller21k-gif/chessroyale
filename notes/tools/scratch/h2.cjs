const { chromium, devices } = require("playwright");
(async () => {
  const b = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium_headless_shell" }).catch(() => chromium.launch());
  const sizes = [[320,568],[360,640],[390,844],[440,956],[768,1024],[1024,768],[1366,768],[1536,730],[1886,959]];
  const { defaultBrowserType, ...ph } = devices["Pixel 7"];
  const read = async (lang, [w, h], row, card) => {
    const c = await b.newContext({ ...ph, viewport: { width: w, height: h }, deviceScaleFactor: 1 }); const p = await c.newPage();
    await p.route("**/api/auth/config", (r) => r.fulfill({ json: { accounts: true, google: true, email: true, onlineNeedsSignIn: true, passwords: true, minAge: 13 } }));
    await p.route(/\/api\/me(\?.*)?$/, async (r) => { const real = await (await r.fetch()).json(); await r.fulfill({ json: { ...real, user: { ...real.user, signedIn: true, password: row ? true : undefined } } }); });
    await p.goto(`http://127.0.0.1:8931/settings?lang=${lang}`); await p.locator(".fd-settings[data-settled]").waitFor({ timeout: 15000 }); await p.evaluate(() => document.fonts.ready);
    await p.locator(".settings-row > button").nth(row).click(); await p.locator(card).waitFor(); await p.waitForTimeout(300);
    const out = await p.evaluate(() => { const b = [...document.querySelectorAll(".settings-row > button")][0].getBoundingClientRect(); return { scroll: Math.round(scrollY * 10) / 10, y: Math.round((b.top + scrollY) * 10) / 10, H: document.documentElement.scrollHeight, els: [...document.querySelectorAll(".fd-settings .fd-section")].map((e) => Math.round(e.getBoundingClientRect().height)) }; });
    await c.close(); return out;
  };
  await Promise.all(sizes.map(async (s) => {
    const r = {}; for (const l of ["en", "de", "ru", "fr"]) r[l] = await read(l, s, 0, ".password-card");
    for (const l of ["de", "ru", "fr"]) console.log(s.join("x"), l, "scroll", r.en.scroll, r[l].scroll, "row", r.en.y, r[l].y, "page", r.en.H, r[l].H, "sections", r.en.els.map((h, i) => h === r[l].els[i] ? "" : `${i}:${h}->${r[l].els[i]}`).filter(Boolean).join(" "));
  }));
  await b.close();
})();
