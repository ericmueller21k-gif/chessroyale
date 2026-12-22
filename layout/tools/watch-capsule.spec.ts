import { mkdirSync, writeFileSync } from "node:fs";
import { expect, type Page } from "@playwright/test";
import { WELCOME_OPEN_XP } from "@chessroyale/core";
import { asSignedIn, test } from "../../e2e/helpers.ts";
import { SIX, THEME, viewportContext } from "./nine.ts";
/**
 * The Welcome Champion Capsule at every size: the first notice, its card (locked, ready, gone), its window and the odds over it with 0, 48 and
 * 96 px of bars, the opening with "Not tradeable", the Locker after, and the window left open while the page is resized, against a fresh one.
 * capsule--<size>.json; STILLS_OUT, STILLS_SIZES, STILLS_THEME.
 */
const OUT = process.env.STILLS_OUT!;
mkdirSync(OUT, { recursive: true });
const ONLY = process.env.STILLS_SIZES?.split(",");
test.describe.configure({ mode: "parallel" });
/** Every shown word or button in `sel`: past the window, wider than its box, covered by something else (in the part on screen). */
const look = (page: Page, sel: string, bars = 0) =>
  page.evaluate(([s, h]) => {
    const root = document.querySelector<HTMLElement>(s as string); if (!root) return { missing: s };
    const r = root.getBoundingClientRect(), bad: string[] = [];
    for (const e of [root, ...root.querySelectorAll<HTMLElement>("*")]) {
      if (e.closest("svg, canvas")) continue;
      const own = [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent!.trim()) || e.tagName === "BUTTON"; if (!own) continue;
      const b = e.getBoundingClientRect(), t = (e.innerText || e.getAttribute("aria-label") || "").trim().replace(/\s+/g, " ").slice(0, 40), st = getComputedStyle(e); if (!b.width || st.visibility === "hidden" || Number(st.opacity) === 0) continue;
      if (e.scrollWidth > e.clientWidth + 1 && st.display !== "inline" && st.overflowX !== "visible") bad.push(`cut ${e.scrollWidth - e.clientWidth} px: ${t}`);
      if (b.left < -1 || b.right > innerWidth + 1) bad.push(`past the side: ${t}`);
      const X = b.left + b.width / 2, Y = b.top + b.height / 2; if (Y < 0 || Y > innerHeight || X < 0 || X > innerWidth) continue;
      const hit = document.elementFromPoint(X, Y); if (hit && !e.contains(hit) && !hit.contains(e) && st.pointerEvents !== "none") bad.push(`covered by ${hit.tagName}.${String(hit.className).slice(0, 24)}: ${t}`);
      if (parseFloat(st.fontSize) < 8) bad.push(`${st.fontSize} letters: ${t}`);
    }
    const back = root.closest<HTMLElement>(".locker-dialog-back");
    return { box: [r.left, r.top, r.right, r.bottom].map(Math.round), win: [innerWidth, innerHeight], underBars: r.top < (h as number), whole: r.bottom <= innerHeight + 1, scrolls: back ? back.scrollHeight - back.clientHeight : null, sideways: back ? back.scrollWidth - back.clientWidth : null, bad: [...new Set(bad)] };
  }, [sel, bars] as const);
const setBars = (page: Page, h: number) => page.evaluate((n) => { const s = document.documentElement.style; s.setProperty("--maint-h", `${Math.min(n, 48)}px`); s.setProperty("--qbar-h", `${Math.max(0, n - 48)}px`); }, h);
const toTab = async (page: Page, q = "") => { await page.goto(`/shop${q}`); await page.getByRole("tab", { name: "Champions", exact: true }).click(); await page.locator(".ct-champion").first().waitFor(); await page.waitForTimeout(600); };
for (const v of SIX.filter((s) => !ONLY || ONLY.includes(s.id)))
  test(`capsule on ${v.label} (${THEME})`, async ({ browser }) => {
    test.setTimeout(240_000);
    const page = await (await viewportContext(browser, v)).newPage(), out: any = { errors: [] };
    page.setDefaultTimeout(20_000); page.on("pageerror", (e) => out.errors.push(e.message));
    await page.addInitScript((t) => localStorage.setItem("brc.theme", t), THEME);
    const shot = (n: string) => page.screenshot({ path: `${OUT}/${n}--${v.id}.png`, scale: "css" });
    const save = () => writeFileSync(`${OUT}/capsule--${v.id}.json`, JSON.stringify(out, null, 1));
    const step = (n: string, run: () => Promise<void>) => run().catch(async (e) => { out.errors.push(`${n}: ${String(e).slice(0, 300)}`); await shot(`${n}-failed`); save(); });
    const win = page.getByRole("dialog", { name: "Welcome Champion Capsule" }), card = page.locator(".capsule-card"), open = win.getByRole("button", { name: "Open", exact: true });
    const W = '[role=dialog][aria-label="Welcome Champion Capsule"], [role=dialog]:has(.capsule-art)';
    await page.goto("/?nolanding"); await asSignedIn(page, `cap${THEME[0]}${v.width}`, { welcomeNotice: true });
    await step("notice", async () => {
      await page.goto("/"); await page.locator(".welcome-notice").waitFor(); await page.waitForTimeout(700);
      for (const h of [0, 48, 96]) { await setBars(page, h); await page.waitForTimeout(200); out[`notice ${h}`] = await look(page, ".welcome-notice", h); await shot(`notice-${h}`); }
      await setBars(page, 0); await page.locator(".welcome-notice").getByRole("button", { name: "OK" }).click(); await expect(page.locator(".welcome-notice")).toHaveCount(0);
    });
    const windows = async (tag: string) => {
      for (const h of [0, 48, 96]) {
        await setBars(page, h); await page.waitForTimeout(200);
        out[`${tag} card ${h}`] = await look(page, ".capsule-card", h); await shot(`${tag}-card-${h}`);
        await card.click(); await win.waitFor(); await page.waitForTimeout(350);
        const sel = await win.evaluate((e) => (e.setAttribute("data-w", "1"), "[data-w]")); out[`${tag} window ${h}`] = await look(page, sel, h); await shot(`${tag}-window-${h}`);
        await win.getByRole("button", { name: "Show odds" }).click(); const odds = page.getByRole("dialog", { name: "Champion odds" }); await odds.waitFor(); await page.waitForTimeout(350);
        await odds.evaluate((e) => e.setAttribute("data-o", "1")); out[`${tag} odds ${h}`] = await look(page, "[data-o]", h); await shot(`${tag}-odds-${h}`);
        const ok = odds.getByRole("button", { name: "OK" }); await ok.scrollIntoViewIfNeeded(); await expect(ok).toBeInViewport({ ratio: 0.99 }); await ok.click();
        const close = win.getByRole("button", { name: "Close", exact: true }); await close.scrollIntoViewIfNeeded(); await expect(close).toBeInViewport({ ratio: 0.99 }); await close.click(); await expect(win).toHaveCount(0);
      }
      await setBars(page, 0);
    };
    await step("locked", async () => { await toTab(page); await windows("locked"); });
    await step("resize", async () => {
      await card.click(); await win.waitFor(); await page.waitForTimeout(400);
      const box = async (p: Page) => p.getByRole("dialog", { name: "Welcome Champion Capsule" }).evaluate((e) => { const b = e.getBoundingClientRect(); return [b.left, b.top, b.width, b.height].map(Math.round).join(); });
      out.resize = {};
      for (const [width, height] of v.id.startsWith("tablet") ? [[1024, 768], [768, 1024]] : v.width >= 900 ? [[900, 700], [1100, 700], [1920, 1080]] : [[430, 932], [360, 640]]) {
        await page.setViewportSize({ width: width!, height: height! }); await page.waitForTimeout(900); const live = await box(page); await shot(`resize-${width}x${height}-live`);
        const fresh = await page.context().newPage(); fresh.setDefaultTimeout(15_000); await fresh.setViewportSize({ width: width!, height: height! }); await toTab(fresh); await fresh.locator(".capsule-card").click(); await fresh.waitForTimeout(700); const f = await box(fresh); await fresh.close();
        out.resize[`${width}x${height}`] = live === f ? "same" : [live, f];
      }
      await page.setViewportSize({ width: v.width, height: v.height });
    });
    await step("ready", async () => {
      expect((await page.request.post("/api/xp/test", { data: { xp: WELCOME_OPEN_XP } })).ok()).toBe(true);
      await toTab(page, "?championRoll=storm-wizard"); await expect(card).toHaveAttribute("data-capsule", "ready"); await windows("ready");
    });
    await step("opening", async () => {
      await card.click(); await open.click(); const op = page.getByTestId("champion-open"); await op.waitFor(); await expect(op).toHaveClass(/ready/);
      await page.waitForTimeout(700); await shot("opening-lid"); await expect(page.getByTestId("champion-open-done")).toBeVisible({ timeout: 25_000 }); await expect(op).toHaveAttribute("data-ended", "", { timeout: 25_000 }); await page.waitForTimeout(900);
      out.opening = await look(page, "[data-testid=champion-open]"); await shot("opening-end");
      out.tag = await page.evaluate(() => { const b = (s: string) => { const r = document.querySelector(s)?.getBoundingClientRect(); return r ? [r.left, r.top, r.right, r.bottom].map(Math.round) : null; }; return { tag: b("[data-testid=champion-open] .not-tradeable"), done: b("[data-testid=champion-open-done]"), name: b(".cho-name") }; });
      await page.getByTestId("champion-open-done").click(); await expect(op).toHaveCount(0); await page.waitForTimeout(700); out.gone = await card.count(); await shot("gone");
    });
    await step("locker", async () => {
      await page.getByRole("tab", { name: "Locker", exact: true }).click(); await page.locator(".locker-tabs").getByRole("tab", { name: "Champions", exact: true }).click(); await page.waitForTimeout(700);
      await page.getByRole("radiogroup", { name: "Champions" }).evaluate((e) => e.setAttribute("data-l", "1")); out.locker = await look(page, "[data-l]"); await shot("locker");
      await page.getByRole("radiogroup", { name: "Champions" }).getByRole("radio", { name: /Storm Wizard/ }).click(); await page.waitForTimeout(700); await shot("locker-tap");
    });
    save(); console.log(v.id, out.errors.length ? JSON.stringify(out.errors) : "ok");
    await page.context().close(); expect(out.errors).toEqual([]);
  });
