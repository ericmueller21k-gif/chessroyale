import { type Browser, type Page } from "@playwright/test";
import { play, yourMove, yourTurn } from "../../e2e/boss-battle.ts";
import { asSignedIn, bossAloneFromHome, test } from "../../e2e/helpers.ts";
const URL0 = "http://localhost:8790";
async function win(browser: Browser, framed: boolean) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, colorScheme: "light" });
  if (framed) await ctx.addInitScript(() => { try { localStorage.setItem("hunchess.test.fit", "1"); } catch { /**/ } });
  if (browser.browserType().name() === "webkit") {
    // (Its cookie jar takes no Secure cookie on http://localhost.)
    const set = (await (await ctx.request.get(`${test.info().project.use.baseURL ?? URL0}/api/me`)).headersArray()).filter((h) => h.name.toLowerCase() === "set-cookie");
    await ctx.addCookies(set.map((h) => { const [n, ...v] = h.value.split(";")[0]!.split("="); return { name: n!, value: v.join("="), url: test.info().project.use.baseURL ?? URL0, httpOnly: true, secure: false }; }));
  }
  const page = await ctx.newPage(); const t0 = Date.now(); const log: string[] = []; const say = (s: string) => log.push(`${Date.now() - t0} ${s}`);
  page.on("framenavigated", (f) => say(`nav ${f === page.mainFrame() ? "page" : "frame"} ${f.url()}`)); page.on("requestfailed", (r) => /\/api\//.test(r.url()) && say(`FAILED ${r.method()} ${r.url().slice(0, 100)} ${r.failure()?.errorText}`)); page.on("console", (m) => /error|warn/.test(m.type()) && say(`console ${m.text().slice(0, 160)}`)); page.on("crash", () => say("CRASH")); page.on("pageerror", (e) => say(`error ${e.message}`));
  return { ctx, page, log, say };
}
const game = async (page: Page, framed: boolean) => {
  if (!framed) { await page.locator("#app > *").first().waitFor({ timeout: 20_000 }); return page; }
  const el = await page.locator("iframe#fit").elementHandle({ timeout: 20_000 }); const f = (await el!.contentFrame())!;
  await f.waitForFunction(() => !!document.querySelector("#app")?.childElementCount && !document.getElementById("shell"), null, { timeout: 20_000 });
  return new Proxy(page, { get: (p, k) => { const o: any = k in f && k !== "page" ? f : p; const v = o[k]; return typeof v === "function" ? v.bind(o) : v; } }) as Page;
};
const what = (page: Page, framed: boolean) => page.evaluate((fr) => { const d = fr ? (document.querySelector("iframe") as HTMLIFrameElement)?.contentDocument : document; return `${location.pathname}${location.search} home:${!!d?.querySelector(".fd-home")} faq:${!!d?.querySelector(".fd-faq")} len:${history.length} frame:${d?.location.href}`; }, framed);
for (const framed of [false]) {
  const n = framed ? "framed" : "plain";
  test(`probe back ${n}`, async ({ browser }) => {
    const { ctx, page, log, say } = await win(browser, framed);
    try {
      await page.goto("/?nolanding"); let g = await game(page, framed);
      await g.getByRole("button", { name: "Handbook" }).or(g.getByRole("link", { name: "Handbook" })).first().click(); await page.waitForTimeout(800); say("handbook " + await what(page, framed));
      await page.goBack(); await page.waitForTimeout(800); say("back " + await what(page, framed));
      await page.goForward(); await page.waitForTimeout(800); say("forward " + await what(page, framed));
      await page.reload(); await page.waitForTimeout(2500); say("reloaded " + await what(page, framed));
      await page.goBack({ timeout: 8000 }).catch((e) => say("goBack " + e.message.split("\n")[0])); await page.waitForTimeout(2500); say("back again " + await what(page, framed));
      await page.goForward({ timeout: 8000 }).catch((e) => say("goForward " + e.message.split("\n")[0])); await page.waitForTimeout(2500); say("forward again " + await what(page, framed));
    } catch (e) { say("THROWN " + (e as Error).message.split("\n")[0]); }
    console.log(`PROBE ${test.info().project.name} back ${n}\n   ` + log.join("\n   ")); await ctx.close().catch(() => {});
  });
  test(`probe reload ${n}`, async ({ browser }) => {
    for (const from of ["/?nolanding", "/handbook", "/shop", "clicked"]) for (let i = 0; i < 3; i++) {
      const { ctx, page, log, say } = await win(browser, framed);
      try {
        await page.goto(from === "clicked" ? "/?nolanding" : from); const g = await game(page, framed);
        if (from === "clicked") { await g.getByRole("button", { name: "Handbook" }).first().click(); await page.waitForTimeout(500); await page.goBack(); await page.waitForTimeout(500); await page.goForward(); }
        await page.waitForTimeout(i * 700); await page.reload({ timeout: 15_000 }); await page.waitForTimeout(1500); say("ok " + await what(page, framed));
      } catch (e) { say("THROWN " + (e as Error).message.split("\n")[0]); }
      console.log(`PROBE ${test.info().project.name} reload ${n} ${from} ${i}: ` + log.slice(-2).join(" | ")); await ctx.close().catch(() => {});
    }
  });
  test(`probe resume ${n}`, async ({ browser }) => {
    const { ctx, page, log, say } = await win(browser, framed);
    try {
      page.on("response", (r) => { if (/\/api\//.test(r.url())) say(`${r.status()} ${r.request().method()} ${r.url().slice(0, 120)}`); });
      await page.goto("/?nolanding"); await page.waitForTimeout(1500); await asSignedIn(page); await page.goto("/?nolanding&debug"); let g = await game(page, framed);
      await bossAloneFromHome(g, "Ginger"); await yourMove(g); await play(g, (await yourTurn(g)).fen.includes(" w ") ? "d2d3" : "d7d6"); await page.waitForTimeout(1500);
      const keys = () => page.evaluate(() => Object.keys(localStorage).join(" ")); say("keys " + await keys());
      await page.reload(); await page.waitForTimeout(6000); g = await game(page, framed);
      say("after: resume " + await g.getByRole("button", { name: "Resume" }).count() + " keys " + await keys()); say((await g.evaluate(() => document.body.innerText)).slice(0, 300).replace(/\s+/g, " "));
    } catch (e) { say("THROWN " + (e as Error).message.split("\n")[0]); }
    console.log(`PROBE ${test.info().project.name} resume ${n}\n   ` + log.join("\n   ")); await ctx.close().catch(() => {});
  });
}
