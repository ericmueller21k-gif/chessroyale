import { mkdirSync, writeFileSync } from "node:fs";
import { ETCHINGS, etchingDef } from "@chessroyale/core";
import { expect } from "@playwright/test";
import { giveCrates, test } from "../../e2e/helpers.ts";
import { account } from "./watch-account.ts";
import { SIX, THEME } from "./nine.ts";
/**
 * A crate's prize with an etching: every etching's name in its row, at every window width. For each: is the name cut, does the row leave its box or the box its card,
 * how many lines, and does the box get taller than with a short name. STILLS_OUT; ER_WIDTHS=320,321,…
 */
const OUT = process.env.STILLS_OUT!; mkdirSync(OUT, { recursive: true });
const NAMES = [...new Set(ETCHINGS.map((e) => e.name))], LONG = ETCHINGS.filter((e) => /-by-/.test(e.id) || /with/.test(e.name)).sort((a, b) => b.name.length - a.name.length)[0] ?? ETCHINGS[0]!;
const WIDTHS = process.env.ER_WIDTHS?.split(",").map(Number) ?? [320, 330, 340, 350, 360, 370, 375, 380, 390, 393, 400, 410, 412, 420, 423, 424, 430, 440, 460, 480, 540, 600, 700, 768, 899, 900, 1024, 1280, 1366, 1536, 1886, 1920];
test(`etching rows (${THEME})`, async ({ browser }) => {
  test.setTimeout(240_000); const page = await account(browser, SIX[0]!); await giveCrates(page, "beta-001", 2, 2);
  await page.route("**/api/locker/open", async (r) => { const res = await r.fetch(), body = (await res.json()) as any, item = { id: "w1", def: "magician-cape", color: "red", color2: "yellow", blemish: 40, seed: 3 }; await r.fulfill({ response: res, json: { ...body, item, roll: { fischer: false, ...item }, opened: undefined, etching: { etching: LONG.id, tier: etchingDef(LONG.id)!.tier } } }); });
  await page.goto("/shop?crates"); await page.locator('.crate-row[data-crate="beta-001"]').click(); await page.getByRole("button", { name: /Open · 1 key/ }).click(); await expect(page.locator(".reveal-etch")).toBeVisible({ timeout: 60_000 }); await page.waitForTimeout(3000);
  const all: any = {};
  for (const w of WIDTHS) {
    await page.setViewportSize({ width: w, height: w < 700 ? 786 : 768 }); await page.waitForTimeout(350);
    all[w] = await page.evaluate((names) => {
      const box = document.querySelector<HTMLElement>(".reveal-etch")!, row = box.querySelector<HTMLElement>(".ss-row")!, name = row.querySelector<HTMLElement>(".ss-row-name")!, card = box.closest<HTMLElement>(".reveal-card")!, was = name.textContent, bad: string[] = [], lines: any = {}; let tall = 0; name.textContent = "Pawn"; const base = box.getBoundingClientRect().height;
      for (const n of names) {
        name.textContent = n; const b = box.getBoundingClientRect(), c = card.getBoundingClientRect(), g = document.createRange(); g.selectNodeContents(name); const q = [...g.getClientRects()], t = g.getBoundingClientRect(), next = [...row.children].slice([...row.children].indexOf(name) + 1).map((e) => e.getBoundingClientRect()).filter((r) => r.width)[0];
        const l = new Set(q.map((r) => Math.round(r.top))).size; lines[l] = (lines[l] ?? 0) + 1; tall = Math.max(tall, b.height - base);
        if (name.scrollWidth > name.clientWidth + 1 && getComputedStyle(name).overflow !== "visible") bad.push(`cut: ${n}`); if (next && t.right > next.left + 0.5) bad.push(`on the next (${Math.round(t.right - next.left)}): ${n}`);
        for (const e of row.children) { const r = e.getBoundingClientRect(); if (r.width && (r.right > b.right - 4 || r.left < b.left + 4)) { bad.push(`leaves its box: ${n}`); break; } }
        if (b.left < c.left + 4 || b.right > c.right - 4) bad.push(`box leaves the card: ${n}`);
      }
      name.textContent = was; const b = box.getBoundingClientRect(); return { box: Math.round(b.width), card: Math.round(card.getBoundingClientRect().width), size: getComputedStyle(name).fontSize, taller: Math.round(tall * 10) / 10, lines, bad };
    }, NAMES);
    if ([320, 360, 390, 440, 1886].includes(w)) await page.screenshot({ path: `${OUT}/etchrow-${w}-${THEME}.png` });
  }
  writeFileSync(`${OUT}/etchrow-${THEME}.json`, JSON.stringify(all, null, 1)); for (const [w, a] of Object.entries<any>(all)) console.log("ER", w, `box ${a.box} of ${a.card}`, a.size, "taller", a.taller, JSON.stringify(a.lines), a.bad.length, a.bad.slice(0, 3).join(" | "));
});
