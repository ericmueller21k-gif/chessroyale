const { chromium } = require("playwright");
(async () => {
  const b = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium_headless_shell" }).catch(() => chromium.launch());
  const sizes = [[360,640],[390,844],[440,956],[768,1024],[1024,768],[1366,768],[1536,730],[1886,959]];
  const read = async (lang, [w, h]) => {
    const c = await b.newContext({ viewport: { width: w, height: h } }); const p = await c.newPage();
    await p.route("**/api/auth/config", (r) => r.fulfill({ json: { accounts: true, google: true, email: true, onlineNeedsSignIn: true, passwords: true, minAge: 13 } }));
    await p.route(/\/api\/me(\?.*)?$/, async (r) => { const real = await (await r.fetch()).json(); await r.fulfill({ json: { ...real, user: { ...real.user, signedIn: true } } }); });
    await p.goto(`http://127.0.0.1:8931/settings?lang=${lang}`); await p.locator(".fd-settings[data-settled]").waitFor({ timeout: 15000 }); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(300);
    const out = await p.evaluate(() => [...document.querySelectorAll(".fd-settings, .fd-settings *")].map((e, i) => { const r = e.getBoundingClientRect(); return { i, k: e.tagName + "." + (typeof e.className === "string" ? e.className : ""), h: Math.round(r.height * 10) / 10, y: Math.round((r.top + scrollY) * 10) / 10, t: e.children.length ? "" : (e.textContent || "").slice(0, 60) }; }));
    await c.close(); return out;
  };
  await Promise.all(sizes.map(async (s) => {
    const en = await read("en", s);
    for (const l of ["de", "ru", "fr", "es", "pt-BR"]) {
      const o = await read(l, s); const d = [];
      if (o.length !== en.length) d.push(`count ${en.length} vs ${o.length}`);
      else o.forEach((x, i) => { if (Math.abs(x.h - en[i].h) > 0.5) d.push(`${x.k} ${en[i].h}->${x.h} "${x.t}"`); });
      console.log(s.join("x"), l, "page", en[0].h, "->", o[0].h, "|", d.slice(0, 9).join(" ; "));
    }
  }));
  await b.close();
})();
