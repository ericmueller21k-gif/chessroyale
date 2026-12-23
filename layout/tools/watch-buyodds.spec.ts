import { mkdirSync, writeFileSync } from "node:fs";
import { expect, type Page } from "@playwright/test";
import { giveItems, setCoins, test } from "../../e2e/helpers.ts";
import { SIX, THEME } from "./nine.ts";
import { account } from "./watch-account.ts";
/**
 * The odds and full cost in every buy window (Dec 23, claude/shop-odds), signed in with friends and chat showing: each crate, the bundle, the key and a random champion, without dollars and with them (`?coinsales`), with
 * coins enough and short, and just bought; the coin window (packs on sale by a changed answer) and its checkout; the Forge's window. Words cut, outside, on or against each other (under 4 px between two gems' words), what
 * scrolls, buttons under something, room to the window's edges. Run on main too: buyodds-report.py <folder> [<main's folder>]. OD_PARTS=crates,champion,coins,forge.
 */
const OUT = process.env.STILLS_OUT!; mkdirSync(OUT, { recursive: true }); test.describe.configure({ mode: "parallel" });
const PARTS = (process.env.OD_PARTS ?? "crates,champion,coins,forge").split(",");
const facts = (page: Page, sel: string) => page.evaluate((sel) => {
  const vis = (e: Element) => (e as HTMLElement).checkVisibility({ visibilityProperty: true, opacityProperty: true }) && !!e.getClientRects().length, d = [...document.querySelectorAll<HTMLElement>(sel)].filter(vis).at(-1); if (!d) return { none: true } as any;
  const b = d.getBoundingClientRect(), bad: string[] = [], ts: { t: string; q: DOMRect; e: HTMLElement; px: number }[] = [], w = document.createTreeWalker(d, NodeFilter.SHOW_TEXT);
  for (let n = w.nextNode(); n; n = w.nextNode()) { const e = n.parentElement!; if (!n.textContent!.trim() || !vis(e)) continue; const g = document.createRange(); g.selectNodeContents(n); for (const q of g.getClientRects()) if (q.width > 1) ts.push({ t: n.textContent!.trim().slice(0, 34), q, e, px: parseFloat(getComputedStyle(e).fontSize) }); }
  for (const { t, q } of ts) if (q.left < b.left + 4 || q.right > b.right - 4) bad.push(`outside: ${t} ${Math.round(Math.max(b.left - q.left, q.right - b.right))}`);
  for (let i = 0; i < ts.length; i++) for (let j = i + 1; j < ts.length; j++) { if (ts[i]!.e === ts[j]!.e) continue; const [p, q] = [ts[i]!.q, ts[j]!.q], W = Math.min(p.right, q.right) - Math.max(p.left, q.left), H = Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top); if (W > 2 && H > 4) bad.push(`on each other: ${ts[i]!.t} + ${ts[j]!.t} ${Math.round(W)}x${Math.round(H)}`); }
  const gems = [...d.querySelectorAll(".bo-gems li")].map((l) => { const g = [...l.querySelectorAll("b, span")].map((x) => { const r = document.createRange(); r.selectNodeContents(x); return r.getBoundingClientRect(); }); return { t: (l as HTMLElement).innerText.replace(/\s+/g, " "), l: Math.min(...g.map((x) => x.left)), r: Math.max(...g.map((x) => x.right)), top: l.getBoundingClientRect().top }; });
  let gap = 999, near = ""; for (let i = 1; i < gems.length; i++) if (Math.abs(gems[i]!.top - gems[i - 1]!.top) < 2) { const x = gems[i]!.l - gems[i - 1]!.r; if (x < gap) { gap = x; near = `${gems[i - 1]!.t} | ${gems[i]!.t}`; } }
  for (const e of d.querySelectorAll<HTMLElement>("*")) if (vis(e) && e.clientWidth && getComputedStyle(e).overflowX !== "visible" && (e.scrollWidth > e.clientWidth + 1 || (e.scrollHeight > e.clientHeight + 1 && !/auto|scroll/.test(getComputedStyle(e).overflowY)))) bad.push(`cut: ${e.className} ${e.innerText.slice(0, 30)} ${e.scrollWidth - e.clientWidth},${e.scrollHeight - e.clientHeight}`);
  const say = d.querySelector<HTMLElement>(".shop-pop-say"); if (say) { const g = document.createRange(); g.selectNodeContents(say); const q = g.getBoundingClientRect(), s = say.getBoundingClientRect(); if (q.bottom > s.bottom + 1) bad.push(`the line passes its box by ${Math.round(q.bottom - s.bottom)}: ${say.innerText.slice(0, 60)}`); }
  const scrolls = [d, ...d.querySelectorAll<HTMLElement>("*"), ...(function* () { for (let p = d.parentElement; p; p = p.parentElement) yield p; })()].filter((e) => /auto|scroll/.test(getComputedStyle(e).overflowY) && e.scrollHeight > e.clientHeight + 1 && e !== document.documentElement).map((e) => `${String(e.className).slice(0, 40)} ${e.scrollHeight - e.clientHeight}`);
  const btn = [...d.querySelectorAll<HTMLElement>("button, a[href]")].filter(vis).map((x) => { const q = x.getBoundingClientRect(), h = document.elementFromPoint(q.left + q.width / 2, q.top + q.height / 2); return `${(x.getAttribute("aria-label") || x.innerText).replace(/\s+/g, " ").slice(0, 26)} ${Math.round(q.width)}x${Math.round(q.height)}${q.bottom > innerHeight || q.top < 0 ? " OFF" : x.contains(h) || (x as HTMLButtonElement).disabled ? "" : ` UNDER ${String((h as HTMLElement)?.className).slice(0, 30)}`}`; });
  return { box: [b.left, b.top, b.right, b.bottom].map(Math.round), room: [b.left, b.top, innerWidth - b.right, innerHeight - b.bottom].map(Math.round), gap: gems.length ? Math.round(gap * 10) / 10 : null, near, gems: gems.map((g) => g.t), smallest: Math.min(...ts.map((x) => x.px)), scrolls, btn, bad: [...new Set(bad)], says: d.innerText.replace(/\s+/g, " ").slice(0, 700) };
}, sel);
for (const v of SIX.filter((s) => !process.env.STILLS_SIZES || process.env.STILLS_SIZES.split(",").includes(s.id))) for (const part of PARTS)
  test(`buy odds, ${part}, on ${v.label} (${THEME})`, async ({ browser }) => {
    test.setTimeout(5 * 60_000); const page = await account(browser, v), out: any = { errors: [], seen: {} }; page.on("pageerror", (e) => out.errors.push(e.message));
    const pop = page.getByRole("dialog"), keep = async (n: string, sel = "[role=dialog]", shot = true) => { await page.waitForTimeout(450); out.seen[n] = await facts(page, sel); if (shot) await page.screenshot({ path: `${OUT}/o-${n}--${v.id}.png`, scale: "css" }); writeFileSync(`${OUT}/buyodds--${part}--${v.id}.json`, JSON.stringify(out, null, 1)); };
    if (part === "crates") {
      for (const [how, q, coins] of [["plain", "", 123456], ["dollars", "?coinsales", 123456], ["short", "?coinsales", 7]] as const) {
        await setCoins(page, coins); await page.goto(`/shop${q}`); await page.locator("[data-offer] .shop-price").first().waitFor(); const ids = await page.locator("[data-offer]:has(.shop-price)").evaluateAll((es) => es.map((e) => (e as HTMLElement).dataset.offer!)); out.ids = ids;
        for (const id of ids) { const b = page.locator(`[data-offer="${id}"] .shop-price`); await b.scrollIntoViewIfNeeded(); await b.click(); await expect(pop.last().getByRole("button", { name: "Cancel" })).toBeVisible(); await keep(`${id}-${how}`, "[role=dialog]", how !== "short" || id === "bundle"); await page.keyboard.press("Escape"); await expect(page.locator(".shop-pop")).toHaveCount(0); }
      }
      await setCoins(page, 123456); await page.goto("/shop?coinsales"); for (const id of ["bundle", "key", "boss"]) { const b = page.locator(`[data-offer="${id}"] .shop-price`); if (!(await b.count())) continue; await b.scrollIntoViewIfNeeded(); await b.click(); await pop.last().getByRole("button", { name: "Buy", exact: true }).click(); await expect(pop.last().locator(".shop-pop-say")).toContainText("Added", { timeout: 15_000 }); await page.waitForTimeout(id === "bundle" ? 3500 : 300); await keep(`${id}-bought`); await page.goto("/shop?coinsales"); await b.waitFor(); }
    } else if (part === "champion") {
      for (const [how, q, coins] of [["plain", "", 123456], ["dollars", "?coinsales", 123456], ["short", "?coinsales", 7], ["one", "?coinsales&championRoll=ninja", 123456]] as const) { await setCoins(page, coins); await page.goto(`/shop${q}`); await page.getByRole("tab", { name: "Champions", exact: true }).click(); const b = page.locator(".ct-buy .shop-price"); await b.scrollIntoViewIfNeeded(); await b.click(); await expect(page.locator(".shop-pop")).toBeVisible(); await keep(`champion-${how}`); }
    } else if (part === "coins") {
      await page.route("**/api/buy", async (r) => { const res = await r.fetch(), body = (await res.json().catch(() => ({}))) as any; out.buy ??= body; await r.fulfill({ response: res, json: { ...body, headsUp: false, askBand: false, line: null, checkout: "stripe", testMode: false } }); });
      await page.goto("/shop?coinsales"); await page.locator(".shop-coins-buy").click(); await page.locator(".coins-pop").waitFor(); await page.waitForTimeout(1200); await keep("coins", ".coins-pop"); const S = page.locator(".coins-scrim"); await page.evaluate(() => { for (const e of [document.querySelector(".coins-pop")!, document.querySelector(".coins-scrim")!, ...document.querySelectorAll(".coins-pop *")]) e.scrollTop = 1e5; }); await keep("coins-scrolled", ".coins-pop"); void S;
      const got = await page.locator('[data-pack] .coins-buy[aria-disabled="false"]').count(); out.buyable = got; if (got) { await page.locator('[data-pack] .coins-buy').last().click(); await page.locator(".refund-card").waitFor({ timeout: 8000 }).catch(() => undefined); await keep("checkout", ".refund-card"); }
    } else {
      for (const s of ["forge-window", "forge-window-greyed"]) { await page.goto(`/?scene=${s}&coinsales`); await page.locator(".fg-card").first().waitFor({ timeout: 30_000 }); await keep(s, ".fg-card"); }
    }
    await page.context().close();
  });
