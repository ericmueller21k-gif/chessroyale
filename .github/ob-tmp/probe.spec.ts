import { type Browser, type Page } from "@playwright/test";
import { play, yourMove, yourTurn } from "../../e2e/boss-battle.ts";
import { asSignedIn, bossAloneFromHome, test } from "../../e2e/helpers.ts";
const URL0 = "http://localhost:8790";
async function win(browser: Browser, framed: boolean) {
  const ctx = await browser.newContext({ viewport: process.env.OB_NOVIEW ? null : { width: 1280, height: 720 }, colorScheme: "light" });
  if (framed) await ctx.addInitScript(() => { try { localStorage.setItem("hunchess.test.fit", "1"); } catch { /**/ } });
  if (browser.browserType().name() === "webkit") {
    // (Its cookie jar takes no Secure cookie on http://localhost.)
    const set = (await (await ctx.request.get(`${test.info().project.use.baseURL ?? URL0}/api/me`)).headersArray()).filter((h) => h.name.toLowerCase() === "set-cookie");
    await ctx.addCookies(set.map((h) => { const [n, ...v] = h.value.split(";")[0]!.split("="); return { name: n!, value: v.join("="), url: test.info().project.use.baseURL ?? URL0, httpOnly: true, secure: false }; }));
  }
  if (process.env.OB_NOCSP) await ctx.route((u) => u.port === new URL(test.info().project.use.baseURL!).port, async (r) => { if (r.request().resourceType() !== "document") return r.fallback(); const res = await r.fetch(); const h = res.headers(); delete h["content-security-policy"]; delete h["content-encoding"]; delete h["content-length"]; await r.fulfill({ status: res.status(), body: await res.body(), headers: h }); });
  await ctx.addInitScript(() => {
    const W = window.Worker; const wl: string[] = ((window as any).__w = []); (window as any).Worker = class extends W { constructor(u: any, o: any) { super(u, o); const n = String(u).split("/").pop()!.slice(0, 18); wl.push(n + " made"); let k = 0; this.addEventListener("message", (e) => { if (k++ < 2) wl.push(n + " says " + String(typeof e.data === "string" ? e.data : JSON.stringify(e.data)).slice(0, 40)); }); this.addEventListener("error", (e) => wl.push(n + " ERROR " + (e as ErrorEvent).message)); } };
    const g = window as any; const L: string[] = (g.__ob = []); const t = () => Math.round(performance.now());
    try { L.push(`${t()} load state=${JSON.stringify(history.state)} len=${history.length} nav=${(performance.getEntriesByType("navigation")[0] as any)?.type}`); } catch (e) { L.push("ERR " + e); }
    const set = Storage.prototype.setItem; Storage.prototype.setItem = function (k: string, v: string) { try { set.call(this, k, v); if (/solo|Solo/.test(k)) L.push(`${t()} set ${k} ${v.length}`); } catch (e) { L.push(`${t()} set ${k} THREW ${e}`); throw e; } };
    const rm = Storage.prototype.removeItem; Storage.prototype.removeItem = function (k: string) { if (/solo|Solo/.test(k)) L.push(`${t()} remove ${k} ${new Error().stack?.split("\n").slice(1, 4).join("<")}`); rm.call(this, k); };
    for (const k of ["pushState", "replaceState"] as const) { const o = history[k]; history[k] = function (s: any, a: any, b: any) { L.push(`${t()} ${k} ${JSON.stringify(s)} ${b}`); return o.call(this, s, a, b); }; }
    const f = g.fetch; g.fetch = async function (u: any, o: any) { const r = await f.apply(this, arguments as any); const at = String(u?.url ?? u); if (/solo/.test(at)) { L.push(`${t()} fetch ${at} ${r.status}`); r.clone().text().then((x: string) => L.push(`${t()} body ${at} ${x.slice(0, 120)}`), (e: any) => L.push(`${t()} body ${at} THREW ${e}`)); } return r; };
    addEventListener("unhandledrejection", (e) => L.push(`${t()} rejection ${e.reason}`)); addEventListener("error", (e) => L.push(`${t()} error ${e.message}`));
  });
  const page = await ctx.newPage(); const t0 = Date.now(); const log: string[] = []; const say = (s: string) => log.push(`${Date.now() - t0} ${s}`);
  page.on("framenavigated", (f) => say(`nav ${f === page.mainFrame() ? "page" : "frame"} ${f.url()}`)); page.on("requestfailed", (r) => /\/api\//.test(r.url()) && say(`FAILED ${r.method()} ${r.url().slice(0, 100)} ${r.failure()?.errorText}`)); page.on("console", (m) => /error|warn/.test(m.type()) && !/preloaded using|Service Worker/.test(m.text()) && say(`console ${m.text().slice(0, 160)}`)); page.on("crash", () => say("CRASH")); page.on("pageerror", (e) => say(`error ${e.message}`));
  return { ctx, page, log, say };
}
const game = async (page: Page, framed: boolean) => {
  if (!framed) { await page.locator("#app > *").first().waitFor({ timeout: 20_000 }); return page; }
  const el = await page.locator("iframe#fit").elementHandle({ timeout: 20_000 }); const f = (await el!.contentFrame())!;
  await f.waitForFunction(() => !!document.querySelector("#app")?.childElementCount && !document.getElementById("shell"), null, { timeout: 20_000 });
  return new Proxy(page, { get: (p, k) => { const o: any = k in f && k !== "page" ? f : p; const v = o[k]; return typeof v === "function" ? v.bind(o) : v; } }) as Page;
};
const ob = (page: Page) => page.evaluate(() => (window as any).__ob.join("\n      ")).catch((e) => String(e));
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
      await page.reload(); await page.waitForTimeout(2500); say("reloaded " + await what(page, framed)); say(await ob(page));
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
      for (let i = 0; i < 12; i++) { say("phase " + await page.evaluate(() => { const m = (window as any).match; const j = (x: any) => { try { return JSON.stringify(x)?.slice(0, 900); } catch (e) { return String(e); } }; return `${m?.phase?.kind ?? m?.phase?.type ?? m?.phase?.name} own ${m?.moves?.length} fen ${m?.phase?.board?.fen ?? ""} engine ${j(m?.engine?.status ?? m?.engineStatus ?? null)} workers ${j((window as any).__w)}`; }).catch(String)); await page.waitForTimeout(3000); }
      say(await ob(page)); say("match " + await page.evaluate(() => { const m = (window as any).match; return JSON.stringify({ kept: !!m?.kept, moves: m?.moves?.length, boss: m?.runner?.boss?.id, ids: m?.kept?.ids, over: m?.kept?.over, last: !!m?.kept?.last, held: m?.kept?.held }); }).catch(String)); const keys = () => page.evaluate(() => Object.keys(localStorage).join(" ")); say("keys " + await keys());
      await page.reload(); await page.waitForTimeout(6000); g = await game(page, framed);
      say("after: resume " + await g.getByRole("button", { name: "Resume" }).count() + " keys " + await keys()); say((await g.evaluate(() => document.body.innerText)).slice(0, 300).replace(/\s+/g, " "));
    } catch (e) { say("THROWN " + (e as Error).message.split("\n")[0]); }
    console.log(`PROBE ${test.info().project.name} resume ${n}\n   ` + log.join("\n   ")); await ctx.close().catch(() => {});
  });
}
