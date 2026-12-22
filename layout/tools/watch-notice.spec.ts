import { mkdirSync, writeFileSync } from "node:fs";
import { expect } from "@playwright/test";
import { test } from "../../e2e/helpers.ts";
import { SIX, THEME, viewportContext } from "./nine.ts";
import { account } from "./watch-account.ts";
/**
 * "This screen didn't load" on the town's and the Colosseum's pages: their code or their style file refused, opened by the address signed in with friends and chat showing, by a tap from home, with the
 * window resized while it's up, and Try again. NOTICE_KINDS=js,css. notice--<size>.json: the notice's box, its button's, what covers either, what else shows, how far the page scrolls.
 */
const OUT = process.env.STILLS_OUT!, ONLY = process.env.STILLS_SIZES?.split(","), KINDS = (process.env.NOTICE_KINDS ?? "js,css").split(",");
mkdirSync(OUT, { recursive: true });
test.describe.configure({ mode: "parallel" });
const PAGES = [{ name: "town", path: "/town?sky=day", file: "[Tt]own", screen: ".town-screen" }, { name: "colosseum", path: "/colosseum", file: "Colosseum", screen: ".col-screen .col-bar" }];
for (const v of SIX.filter((s) => !ONLY || ONLY.includes(s.id)))
  test(`the notice on ${v.label} (${THEME})`, async ({ browser }) => {
    test.setTimeout(200_000);
    const page = await account(browser, v, { extra: { serviceWorkers: "block" } }), out: Record<string, any> = { errors: [] };
    page.on("pageerror", (e) => out.errors.push(e.message.slice(0, 160)));
    const facts = () => page.evaluate(() => {
      const n = [...document.querySelectorAll<HTMLElement>("[role=alert]")].find((e) => e.innerText.includes("didn't load")); if (!n) return null;
      const R = (e: Element) => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom].map(Math.round); };
      const parts = [...n.querySelectorAll<HTMLElement>("h1, p, button")], b = n.querySelector("button")!, q = b.getBoundingClientRect(), t = document.elementFromPoint(q.left + q.width / 2, q.top + q.height / 2);
      return { box: R(n), parts: parts.map((e) => [e.innerText, ...R(e)]), cut: parts.filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => e.innerText), out: parts.some((e) => { const r = e.getBoundingClientRect(); return r.left < 0 || r.top < 0 || r.right > innerWidth || r.bottom > innerHeight; }), tap: !!t && b.contains(t),
        beside: [".fd-side", ".gm-frame > .fd-side", ".fd-right", ".qchat", ".town-chat", ".fd-friends"].flatMap((s) => [...document.querySelectorAll(s)].filter((e) => e.getClientRects().length).map((e) => `${s} ${R(e)}`)),
        scroll: [document.documentElement.scrollWidth - innerWidth, document.documentElement.scrollHeight - innerHeight] };
    });
    const notice = page.getByRole("alert").filter({ hasText: "This screen didn't load" });
    for (const p of PAGES)
      for (const kind of KINDS) {
        const step = `${p.name}-${kind}`;
        try {
          let failing = true; const re = new RegExp(`/assets/${p.file}-[^/]*\\.${kind}$`);
          await page.route(re, (r) => (failing ? r.abort("connectionreset") : r.continue()));
          await page.goto(p.path); await expect(notice).toBeVisible({ timeout: 40_000 }); await page.waitForTimeout(400);
          await page.screenshot({ path: `${OUT}/${step}--${v.id}.png`, scale: "css" }); out[step] = await facts();
          if (kind === KINDS[0]) {
            const to = v.phone && v.width >= 700 ? { width: v.height, height: v.width } : v.phone ? null : v.width === 900 ? { width: 1366, height: 768 } : { width: 900, height: 700 };
            if (to) { await page.setViewportSize(to); await page.waitForTimeout(500); await page.screenshot({ path: `${OUT}/${step}-resized--${v.id}.png`, scale: "css" }); out[`${step}-resized`] = await facts(); await page.setViewportSize({ width: v.width, height: v.height }); await page.waitForTimeout(400); const back = await facts(); out[`${step}-same`] = JSON.stringify(back) === JSON.stringify(out[step]); }
          }
          failing = false; await notice.getByRole("button", { name: "Try again" }).click();
          await expect(page.locator(p.screen).first()).toBeVisible({ timeout: 40_000 }); await expect(notice).toHaveCount(0);
          await page.unroute(re);
        } catch (e) { out.errors.push(`${step}: ${String(e).slice(0, 260)}`); await page.screenshot({ path: `${OUT}/${step}-failed--${v.id}.png`, scale: "css" }); }
        writeFileSync(`${OUT}/notice--${v.id}.json`, JSON.stringify(out, null, 1));
      }
    await page.context().close();
    console.log("N", v.id, JSON.stringify(out.errors));
  });
