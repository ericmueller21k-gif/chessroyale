import { mkdirSync, writeFileSync } from "node:fs";
import { expect, type Page } from "@playwright/test";
import { giveCrates, localSql, pageAccountId, setCoins, test } from "../../e2e/helpers.ts";
import { BOSS_CRATES } from "@chessroyale/core";
import { SIX, THEME } from "./nine.ts";
import { account } from "./watch-account.ts";
/**
 * Rows of every line with "likely" or "bonus" in it (Dec 23, claude/bonus-crate-opens), and the height of the box around it: the Beta Crate's page (its bonus and colors rows shut and open), a held bonus Winter Crate's, each boss crate's, the
 * Welcome Crate's, and the Shop's boss crate and bundle windows. Run on main too: likely-report.py <folder> <main's folder>.
 */
const OUT = process.env.STILLS_OUT!; mkdirSync(OUT, { recursive: true }); test.describe.configure({ mode: "parallel" });
const lines = (page: Page) => page.evaluate(() => {
  const out: any[] = [], seen = new Set<Element>(), w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n = w.nextNode(); n; n = w.nextNode()) { const e = n.parentElement!; if (seen.has(e) || !/likely|bonus|always comes in/i.test(e.textContent!) || e.closest("script, style, noscript") || e === document.body || !(e as HTMLElement).checkVisibility({ visibilityProperty: true })) continue; seen.add(e);
    const g = document.createRange(); g.selectNodeContents(e); const q = [...g.getClientRects()].filter((r) => r.width > 1), tops = [...new Set(q.map((r) => Math.round(r.top)))], b = e.getBoundingClientRect(), p = (e.closest("details, .ff-window, [role=dialog]") ?? e).getBoundingClientRect();
    out.push({ cls: e.className, t: e.textContent!.replace(/\s+/g, " ").trim(), rows: tops.length, h: Math.round(b.height), w: Math.round(b.width), box: Math.round(p.height), cut: e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== "inline" ? e.scrollWidth - e.clientWidth : 0, past: Math.round(b.right - innerWidth) }); }
  return out; });
for (const v of SIX.filter((s) => !process.env.STILLS_SIZES || process.env.STILLS_SIZES.split(",").includes(s.id)))
  test(`likely lines on ${v.label} (${THEME})`, async ({ browser }) => {
    test.setTimeout(5 * 60_000); const page = await account(browser, v), out: any = {}; const keep = async (n: string) => { await page.waitForTimeout(400); out[n] = await lines(page); await page.screenshot({ path: `${OUT}/l-${n}--${v.id}.png`, scale: "css", fullPage: true }); writeFileSync(`${OUT}/likely--${v.id}.json`, JSON.stringify(out, null, 1)); };
    await giveCrates(page, "bonus:winter-1", 1, 1); await setCoins(page, 123456); const me = await pageAccountId(page); for (const c of BOSS_CRATES) await localSql(page, "INSERT INTO boss_crates (id, user_id, crate, bought_at) VALUES (?, ?, ?, ?)", `watch-${me}-${c.id}`, me, c.id, Date.now()); const crates = async () => { await page.goto("/shop?crates"); await page.locator(".crate-row").first().waitFor(); await page.waitForTimeout(500); };
    await crates(); await keep("list"); const ids = await page.locator(".crate-row[data-crate]").evaluateAll((es) => es.map((e) => (e as HTMLElement).dataset.crate!)); out.ids = ids;
    for (const id of ["beta-001", "winter-1", "welcome", ...ids.filter((x) => /welcome/.test(x)), ...ids.filter((x) => /^boss/.test(x)).slice(0, 40)].filter((x, i, a) => ids.includes(x) && a.indexOf(x) === i)) {
      await crates(); await page.locator(`.crate-row[data-crate="${id}"]`).first().click(); await expect(page.getByRole("button", { name: "‹ Crates" })).toBeVisible(); await keep(id); const s = page.locator(".odds-bonus summary, .odds-colors summary"); if (await s.count()) { for (const x of await s.all()) await x.click(); await keep(`${id}-toggled`); }
    }
    await page.goto("/shop"); for (const id of ["boss", "bundle"]) { const b = page.locator(`[data-offer="${id}"] .shop-price`); await b.scrollIntoViewIfNeeded(); await b.click(); await page.getByRole("dialog").last().getByRole("button", { name: "Cancel" }).waitFor(); await page.waitForTimeout(4500); await keep(`shop-${id}`); await page.keyboard.press("Escape"); await expect(page.locator(".shop-pop")).toHaveCount(0); }
    await page.context().close();
  });
