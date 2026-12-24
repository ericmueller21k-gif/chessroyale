import { mkdirSync, writeFileSync } from "node:fs";
import { chromium, test } from "@playwright/test";
import { SCENES } from "../packages/app/src/scenes.ts";
/** An installed iPhone's notch and home bar, in Chromium: what a player taps or reads under them, on every scene. By hand only. */
const OUT = `${process.env.SHOTS}/safe`; mkdirSync(OUT, { recursive: true });
test.describe.configure({ mode: "parallel" });
const PAGES = [...SCENES.map((s) => [s.id, `/?scene=${s.id}&theme=dark`]), ["town", "/town?sky=day"], ["dungeon", "/dungeon-tokens"], ["colosseum", "/colosseum"], ["settings", "/settings"], ["landing", "/?landing"], ["friends", "/friends"], ["ladder", "/ladder"], ["crates", "/crates"], ["terms", "/terms"]] as [string, string][];
const N = 12;
for (let k = 0; k < N; k++) test(`safe ${k}`, async () => {
  test.setTimeout(170_000);
  const b = await chromium.launch({ executablePath: process.env.E2E_CHROMIUM });
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1, serviceWorkers: "block", baseURL: test.info().project.use.baseURL });
  await ctx.addInitScript(() => localStorage.setItem("hunchess.tutorial.dismissed", "1"));
  const page = await ctx.newPage(); const cdp = await ctx.newCDPSession(page);
  await cdp.send("Emulation.setSafeAreaInsetsOverride" as never, { insets: { top: 59, topMax: 59, bottom: 34, bottomMax: 34, left: 0, right: 0 } } as never);
  for (const [i, [id, url]] of PAGES.entries()) {
    if (i % N !== k) continue;
    await page.goto(url); await page.waitForTimeout(2600);
    const bad = await page.evaluate(() => {
      const out: string[] = [], H = innerHeight;
      const probe = document.createElement("div"); probe.style.cssText = "position:fixed;top:0;height:env(safe-area-inset-top)"; document.body.append(probe); const top = probe.offsetHeight; probe.remove();
      if (top !== 59) out.push(`INSET ${top}`);
      for (const el of document.body.querySelectorAll<HTMLElement>("*")) {
        if (el.closest("script,style,svg *")) continue;
        const text = [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.nodeValue!.trim()).join(" ").trim();
        const tap = el.matches("button, a[href], input, textarea, [role=button], [role=tab], [role=radio]");
        if (!text && !tap) continue;
        const r = el.getBoundingClientRect(), c = getComputedStyle(el);
        if (r.width < 3 || r.height < 3 || c.visibility === "hidden" || +c.opacity < 0.05) continue;
        const x = Math.min(innerWidth - 1, Math.max(0, r.left + r.width / 2));
        const seen = (y: number) => { const t = document.elementFromPoint(x, y); return !!t && (el.contains(t) || t.contains(el)); };
        // (What scrolls away from there is fine: a page at its top has nothing to scroll out of the notch.)
        if (r.top < 57 && r.bottom > 2 && seen(Math.max(1, r.top + 2))) out.push(`TOP ${Math.round(r.top)}-${Math.round(r.bottom)} ${el.tagName}.${el.className} "${text.slice(0, 40)}"`);
        let scrolls = false;
        for (let p: HTMLElement | null = el; p; p = p.parentElement) { const o = getComputedStyle(p); if ((/auto|scroll/.test(o.overflowY) || p === document.documentElement) && p.scrollHeight > p.clientHeight + 30) scrolls = true; if (o.position === "fixed" && p !== el && !scrolls) break; }
        if (!scrolls && r.bottom > H - 32 && r.top < H - 2) out.push(`FOOT ${Math.round(r.top)}-${Math.round(r.bottom)} of ${H} ${el.tagName}.${el.className} "${text.slice(0, 40)}"`);
      }
      return out;
    });
    if (bad.length) { writeFileSync(`${OUT}/${id}.txt`, bad.join("\n")); await page.screenshot({ path: `${OUT}/${id}.png` }); }
  }
  await b.close();
});
