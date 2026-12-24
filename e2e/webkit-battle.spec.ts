import { mkdirSync, writeFileSync } from "node:fs";
import { chromium, expect, test, webkit } from "@playwright/test";
import { bossAloneFromHome } from "./helpers.ts";
import { yourMove } from "./boss-battle.ts";
mkdirSync(process.env.SHOTS || "webkit-shots", { recursive: true });
const go = () => (process.env.E2E_CHROMIUM ? chromium.launch({ executablePath: process.env.E2E_CHROMIUM }) : webkit.launch());
/** Which ResizeObserver loops in a boss battle, and where the God King's menu opens. By hand only. */
for (const [w, h, mobile] of [[390, 664, true], [1536, 730, false], [1106, 746, true]] as const)
  test(`battle ${w}x${h} @battle`, async () => {
    test.setTimeout(100_000);
    const browser = await go();
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, isMobile: mobile, hasTouch: mobile, baseURL: test.info().project.use.baseURL, serviceWorkers: "block" });
    await ctx.addInitScript(() => {
      localStorage.setItem("hunchess.tutorials.taken", "all"); localStorage.setItem("hunchess.tutorial.dismissed", "1");
      const W = window as any;
      W.__ro = []; let last: string[] = [];
      const Real = ResizeObserver;
      W.ResizeObserver = class extends Real {
        constructor(cb: ResizeObserverCallback) {
          super((es, o) => {
            last.push(`${Math.round(performance.now())} ${es.map((e) => `${e.target.tagName}.${(e.target as any).className?.baseVal ?? (e.target as any).className} ${e.contentRect.width.toFixed(2)}x${e.contentRect.height.toFixed(2)}`).join(" + ")} <= ${cb.toString().replace(/\s+/g, " ").slice(0, 90)}`);
            last = last.slice(-6);
            cb(es, o);
          });
        }
      };
      addEventListener("error", (e) => { if (/ResizeObserver/.test(e.message)) W.__ro.push(`LOOP at ${Math.round(performance.now())}\n   ${last.join("\n   ")}`); });
    });
    const page = await ctx.newPage();
    await page.goto("/?debug&clock=60&laststand=0&boss=moo");
    await bossAloneFromHome(page);
    await yourMove(page);
    const menu = () => page.evaluate(() => {
      const b = (q: string) => { const r = document.querySelector(q)?.getBoundingClientRect(); return r && [r.left, r.top, r.right, r.bottom].map((x) => Math.round(x * 10) / 10).join(","); };
      const m = document.querySelector<HTMLElement>(".gk-command");
      return JSON.stringify({ win: innerWidth, menu: b(".gk-command"), t: m && getComputedStyle(m).transform, style: m?.getAttribute("style"), unit: b(".gk-unit"), board: b(".board-row .board-wrap"), cv: b(".gk-canvas") });
    });
    const out: string[] = [];
    await page.locator(".gk-unit-btn").click();
    for (const ms of [0, 100, 300, 900]) { await page.waitForTimeout(ms); out.push(await menu()); }
    out.push(...(await page.evaluate(() => (window as any).__ro)));
    writeFileSync(`${process.env.SHOTS || "webkit-shots"}/battle-${w}.txt`, out.join("\n"));
    console.log(`${w}x${h}\n${out.join("\n")}`);
    await browser.close();
    expect(out.length).toBeGreaterThan(3);
  });

const CURE = { "as it is": "", "min-height 0": ".board-wrap{min-height:0!important}", "board out of the flow": ".board-wrap>.board{position:absolute!important;inset:0}", "no container": ".board-wrap{container-type:normal!important}" };
for (const [scene, cure] of [["duel-countdown", "as it is"], ["duel-countdown", "min-height 0"], ["duel-countdown", "board out of the flow"], ["duel-countdown", "no container"], ["raid", "as it is"], ["crowd-vote", "as it is"], ["crowd-vote", "min-height 0"], ["crowd-vote", "board out of the flow"], ["tower-floor", "as it is"]] as const)
  test(`a window made narrower: ${scene}, ${cure} @narrow`, async () => {
    test.setTimeout(100_000);
    const browser = await go();
    const ctx = await browser.newContext({ viewport: { width: 390, height: 664 }, isMobile: true, hasTouch: true, baseURL: test.info().project.use.baseURL, serviceWorkers: "block", deviceScaleFactor: 3 });
    const page = await ctx.newPage(); const out: string[] = []; let bad = 0;
    await page.goto(`/?scene=${scene}&theme=dark`); if (CURE[cure]) await page.addStyleTag({ content: CURE[cure] }); await page.waitForTimeout(3000);
    for (const [w, h] of [[390, 664], [375, 629], [320, 568], [844, 390], [390, 664], [1106, 746], [553, 746], [360, 746], [820, 1106], [390, 664]] as const) {
      await page.setViewportSize({ width: w, height: h }); await page.waitForTimeout(1300);
      const r = await page.evaluate(() => { const b = (q: string) => { const e = document.querySelector(q)?.getBoundingClientRect(); return e ? `${e.left.toFixed(1)}..${e.right.toFixed(1)} h${e.height.toFixed(0)}` : "-"; }; const e = document.querySelector(".board")?.getBoundingClientRect(); return { win: document.documentElement.clientWidth, board: b(".board"), box: b(".hb-container"), css: document.querySelector<HTMLElement>(".hb-container")?.style.cssText, wrap: b(".board-wrap"), row: b(".board-row"), screen: b(".screen"), over: Math.max(...[...document.querySelectorAll(".board-wrap")].map((w) => (w.querySelector(".hb-container")?.getBoundingClientRect().width ?? 0) - w.getBoundingClientRect().width), 0), sw: document.documentElement.scrollWidth }; });
      if (r.over > 0.5) { bad++; await page.screenshot({ path: `${process.env.SHOTS || "webkit-shots"}/narrow-${scene}-${cure.replaceAll(" ", "")}-${w}.png`, scale: "css" }); }
      out.push(`${w}x${h} ${JSON.stringify(r)}`);
    }
    writeFileSync(`${process.env.SHOTS || "webkit-shots"}/narrow-${scene}-${cure.replaceAll(" ", "")}.txt`, out.join("\n"));
    console.log(`${scene} ${cure}\n${out.join("\n")}`); await browser.close();
    expect(bad).toBe(0);
  });
