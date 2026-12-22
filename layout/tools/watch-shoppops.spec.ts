import { mkdirSync, writeFileSync } from "node:fs";
import { expect, type Page } from "@playwright/test";
import { asServerAdmin, chatTyper, giveCrates, named, soloFromHome, test } from "../../e2e/helpers.ts";
import { SIX, THEME, viewportContext, type Viewport } from "./nine.ts";
import { watchMeasure } from "./watch-measure.ts";
/**
 * The shop signed in as an admin with chat on: the shop's page, every pop-up its buttons open (each Close tapped), the crate page and its background;
 * and the 50 v 50 with the widest names and points. STILLS_OUT, STILLS_SIZES, WATCH_AT="1100x700,…" (as in watch-pages), WATCH_ONLY=shop|points.
 */
const OUT = process.env.STILLS_OUT!;
mkdirSync(OUT, { recursive: true });
const ONLY = process.env.STILLS_SIZES?.split(",");
const AT = process.env.WATCH_AT?.split(",").map((s): Viewport => { const [width, height] = s.split("x").map(Number) as [number, number]; return { id: s, label: s, width, height, scale: 1, phone: width < 768 || height > width }; });
const LIST = (AT ?? SIX).filter((s) => !ONLY || ONLY.includes(s.id));
test.describe.configure({ mode: "parallel" });
/** What of the page (outside the open window's own layer) is on top of it, or can still be tapped beside it. */
const over = (page: Page, sel: string) =>
  page.evaluate((s) => {
    const d = [...document.querySelectorAll<HTMLElement>(s)].filter((e) => e.getClientRects().length).at(-1);
    if (!d) return "none";
    let layer: HTMLElement = d;
    for (let l: HTMLElement | null = d; l && l !== document.body; l = l.parentElement) if (/scrim|overlay|modal|pop/.test(String(l.className)) && getComputedStyle(l).position === "fixed") layer = l;
    const b = d.getBoundingClientRect(), hits: Record<string, number> = {}, on: Record<string, number> = {};
    for (let x = 4; x < innerWidth; x += 8) for (let y = 4; y < innerHeight; y += 8) {
      const e = document.elementFromPoint(x, y); if (!e || layer.contains(e) || e.contains(layer)) continue;
      const k = `${e.tagName}.${String((e as HTMLElement).className).slice(0, 34)}`;
      if (x > b.left && x < b.right && y > b.top && y < b.bottom) on[k] = (on[k] ?? 0) + 1; else hits[k] = (hits[k] ?? 0) + 1;
    }
    return { box: [b.left, b.top, b.right, b.bottom].map(Math.round), onTop: on, beside: Object.entries(hits).sort((a, c) => c[1] - a[1]).slice(0, 6) };
  }, sel);
if (process.env.WATCH_ONLY !== "points")
  for (const v of LIST)
    test(`shop on ${v.label} (${THEME})`, async ({ browser }) => {
      test.setTimeout(400_000);
      const page = await (await viewportContext(browser, v)).newPage();
      page.setDefaultTimeout(20_000);
      const out: Record<string, unknown> = {};
      await page.addInitScript((t) => localStorage.setItem("brc.theme", t), THEME);
      const save = async (n: string, sel?: string) => { await page.waitForTimeout(700); await page.screenshot({ path: `${OUT}/s-${n}--${v.id}.png`, scale: "css" }); out[n] = { over: sel ? await over(page, sel) : null, watch: await watchMeasure(page) }; writeFileSync(`${OUT}/shop--${v.id}.json`, JSON.stringify(out, null, 1)); };
      await asServerAdmin(page);
      await page.goto("/?nolanding");
      await chatTyper(page).catch(() => undefined);
      await page.goto("/shop");
      await page.locator(".screen.shop").first().waitFor();
      await page.waitForTimeout(2500);
      await save("shop");
      const btns = page.locator(".screen.shop button:visible");
      const n = await btns.count(), seen = new Set<string>();
      for (let i = 0; i < n; i++) {
        const b = btns.nth(i);
        const label = ((await b.getAttribute("aria-label").catch(() => null)) ?? (await b.innerText().catch(() => ""))).replace(/\s+/g, " ").trim().slice(0, 40);
        if (seen.has(label) || (await b.getAttribute("role")) === "tab" || /back|home/i.test(label)) continue;
        seen.add(label);
        const at = page.url();
        await b.click({ timeout: 4000 }).catch((e) => (out[`tap ${label}`] = String(e).slice(0, 200)));
        await page.waitForTimeout(500);
        const dlg = page.locator('[role="dialog"]:visible, [role="alertdialog"]:visible').last();
        if (await dlg.count()) {
          await save(`pop-${label.replace(/\W+/g, "-").slice(0, 24)}`, '[role="dialog"], [role="alertdialog"]');
          await dlg.getByRole("button", { name: /close|cancel|not now|ok|got it/i }).first().click({ timeout: 4000 }).catch(() => (out[`close ${label}`] = "can't be tapped"));
          await expect(dlg).toBeHidden({ timeout: 3000 }).catch(() => (out[`closed ${label}`] = "stayed open"));
          await page.keyboard.press("Escape");
        }
        if (page.url() !== at || !(await page.locator(".screen.shop").count())) { await page.goto(at); await page.waitForTimeout(1200); }
      }
      out.buttons = [...seen];
      await giveCrates(page, "beta-001", 5).catch((e) => (out.crates = String(e).slice(0, 200)));
      await page.goto("/shop?crates");
      await page.waitForTimeout(2000);
      await save("crates");
      await page.locator('.crate-row[data-crate="beta-001"]').click();
      await page.waitForTimeout(1500);
      await save("cratepage");
      out.back = await page.evaluate(() => { const e = document.querySelector(".crate-page"); if (!e) return "no page"; const s = getComputedStyle(e, "::before"); const r = (q: string) => { const x = document.querySelector(q)?.getBoundingClientRect(); return x ? [x.left, x.right].map(Math.round) : null; }; return { back: [s.position, s.left, s.right, s.zIndex], menu: r("nav[aria-label='Menu']"), right: r(".fd-right"), page: r(".crate-page"), win: innerWidth }; });
      writeFileSync(`${OUT}/shop--${v.id}.json`, JSON.stringify(out, null, 1));
    });
if (process.env.WATCH_ONLY !== "shop")
  for (const v of LIST)
    test(`points on ${v.label} (${THEME})`, async ({ browser }) => {
      test.setTimeout(240_000);
      const page = await (await viewportContext(browser, v)).newPage();
      await named(page, "Maximilian Wolfe");
      await page.addInitScript((t) => localStorage.setItem("brc.theme", t), THEME);
      await page.goto("/?debug&pace=quick&mode=crowd&augments=0&streaks=1");
      await soloFromHome(page);
      await expect.poll(() => page.evaluate(() => (window as any).match?.view?.phase ?? (document.querySelector(".tower-side .tower-row, .mini-tower .tower-row") ? "play" : "")), { timeout: 90_000 }).toMatch(/play|watching/);
      await page.waitForTimeout(1500);
      const long = () => page.evaluate(() => { const m = (window as any).match; m.runner.state.players.forEach((p: any, i: number) => { if (p.isBot) p.name = "Queen's Gambit Quinn 2"; p.stageScore = -45.67 + (i % 50) * 1.73; p.streak = 10 + (i % 7); }); m.emit(); });
      const read = (sel: string) => page.evaluate((s) => [...document.querySelectorAll(`${s} .tower-row`)].slice(0, 4).map((row) => { const w = row.getBoundingClientRect(); return { row: [w.left, w.right].map(Math.round), cells: [...row.children].filter((c) => c.getClientRects().length).map((c) => { const b = c.getBoundingClientRect(); return `${String(c.className).split(" ")[0]} ${Math.round(b.left)}-${Math.round(b.right)} "${(c as HTMLElement).innerText.replace(/\s+/g, " ")}"${c.scrollWidth > c.clientWidth + 1 ? " CUT" : ""}`; }) }; }), sel);
      await long(); await page.waitForTimeout(600);
      const out: Record<string, unknown> = { list: await read(".tower-side, .mini-tower"), watch: await watchMeasure(page) };
      await page.screenshot({ path: `${OUT}/s-points--${v.id}.png`, scale: "css" });
      if (await page.locator(".mini-tower-title").count()) { await page.locator(".mini-tower-title").click(); await long(); await page.waitForTimeout(700); out.sheet = await read(".tower-sheet"); await page.screenshot({ path: `${OUT}/s-sheet--${v.id}.png`, scale: "css" }); }
      writeFileSync(`${OUT}/points--${v.id}.json`, JSON.stringify(out, null, 1));
    });
