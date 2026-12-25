import { mkdirSync } from "node:fs";
import { expect, type Page } from "@playwright/test";
import { localSql, pageAccountId, test } from "../../e2e/helpers.ts";
import { SIX, THEME } from "./nine.ts";
import { only, shooter } from "./shots.ts";
import { account } from "./watch-account.ts";
/**
 * Every item's preview from every crate's odds in the shop: is its window whole, its name and lines uncut, its figure inside its frame, Close tappable, and is the page under it where it was. CRATEPEEK lines: a crate's items, and what's wrong with each.
 * cp-<crate>--<size>.png: the odds; peek-<crate>-<n>: each preview's window (CP_PICS=1). CP_CRATES picks crates by their data-crate. STILLS_OUT.
 */
const OUT = process.env.STILLS_OUT!; mkdirSync(OUT, { recursive: true }); test.describe.configure({ mode: "parallel" });
const facts = (p: Page) => p.evaluate(() => { const d = [...document.querySelectorAll<HTMLElement>(".item-preview")].at(-1)!, b = d.getBoundingClientRect(), st = d.querySelector<HTMLElement>(".item-preview-stage")!, s = st.getBoundingClientRect(), bad: string[] = [];
  if (b.left < 0 || b.top < 0 || b.right > innerWidth || b.bottom > innerHeight) bad.push(`window ${[b.left, b.top, b.right, b.bottom].map(Math.round)}`); if (d.scrollHeight > d.clientHeight + 1) bad.push(`scrolls ${d.scrollHeight - d.clientHeight}`);
  for (const e of d.querySelectorAll<HTMLElement>("strong, .small, button")) if (e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== "inline") bad.push(`cut "${e.innerText.slice(0, 30)}"`);
  const out = [0, 0, 0, 0]; for (const e of st.querySelectorAll<HTMLElement>("canvas, img, svg, piece")) { if (!e.checkVisibility()) continue; const r = e.getBoundingClientRect(); [s.left - r.left, s.top - r.top, r.right - s.right, r.bottom - s.bottom].forEach((x, i) => { out[i] = Math.max(out[i]!, Math.round(x)); }); }
  const c = [...d.querySelectorAll<HTMLElement>("button")].at(-1)!.getBoundingClientRect(), h = document.elementFromPoint(c.left + c.width / 2, c.top + c.height / 2); if (!h?.closest(".item-preview button")) bad.push("Close covered"); return { name: d.querySelector("strong")!.textContent ?? "", bad, out, h: Math.round(b.height), clip: getComputedStyle(st).overflow }; });
for (const v of only(SIX)) test(`previews from the crates on ${v.label} (${THEME})`, async ({ browser }) => {
  test.setTimeout(560_000); const p = await account(browser, v, { name: "Maximilian Wolfe" }), { shoot, save } = shooter(p, v, "cp"), wait = (ms: number) => p.waitForTimeout(ms), user = await pageAccountId(p);
  /* (The page lists only the crates you hold: one of each.) */ await localSql(p, [...["winter-1", "spring-1", "mythic", "claus-1"].map((c) => `INSERT OR REPLACE INTO series_crates (user_id, crate, n) VALUES ('${user}', '${c}', 1)`), ...["tiger", "gardener", "alfil", "bigboy", "hollow", "pig", "grex", "gingerbread", "folio", "smudgy", "clown"].map((b) => `INSERT INTO boss_crates (id, user_id, crate, bought_at) VALUES ('${user}-${b}', '${user}', 'boss-${b}', ${Date.now()})`)].join("; "));
  const crates = async () => { await p.goto("/shop"); await p.getByRole("tab", { name: "Crates", exact: true }).or(p.getByRole("button", { name: "Crates", exact: true })).filter({ visible: true }).first().click(); await wait(1200); for (const b of await p.locator("button[aria-expanded=false]").filter({ visible: true }).all()) await b.click({ timeout: 1500 }).catch(() => undefined); await wait(400); }; await crates(); await shoot("cp-shop"); const ids = await p.locator("[data-crate]").evaluateAll((x) => [...new Set(x.map((e) => (e as HTMLElement).dataset.crate!))]); console.log(`CRATEPEEK ${v.id} crates: ${ids.join(", ")}`);
  for (const id of ids.filter((x) => !process.env.CP_CRATES || process.env.CP_CRATES.split(",").includes(x))) try {
    await crates(); await p.locator(`[data-crate="${id}"]`).first().click({ timeout: 8000 }); await wait(1200);
    /* (By name: a list of the closed ones changes as they open.) */ const tiers = p.locator(".tier-row"); for (let i = 0, k = await tiers.count(); i < k; i++) if ((await tiers.nth(i).getAttribute("aria-expanded")) === "false") await tiers.nth(i).click({ timeout: 3000 }); await wait(500); const shut = await p.locator(".tier-row[aria-expanded=false]").count(); if (shut) console.log(`CRATEPEEK ${v.id} ${id}: ${shut} tiers still shut`); await shoot(`cp-${id}`);
    const tiles = p.locator(".crate-tile, .odds-item").filter({ visible: true }), n = await tiles.count(), out: unknown[] = []; let one = 0;
    for (let i = 0; i < n; i++) { await tiles.nth(i).scrollIntoViewIfNeeded(); const y = await p.evaluate(() => scrollY); await tiles.nth(i).click({ timeout: 4000 }); await expect(p.locator(".item-preview")).toBeVisible({ timeout: 4000 }); await wait(process.env.CP_PICS ? 700 : 250); const f = await facts(p); if (process.env.CP_PICS) await p.locator(".item-preview").screenshot({ path: `${OUT}/peek-${id}-${String(i).padStart(2, "0")}--${v.id}.png`, scale: "css" }); await p.locator(".item-preview button").last().click(); await expect(p.locator(".item-preview")).toHaveCount(0); const y2 = await p.evaluate(() => scrollY); if (y2 !== y) f.bad.push(`page moved ${y2 - y}`); one++; if (f.bad.length || (f.clip !== "visible" && f.out.some((x) => x > 0))) out.push(`${f.name}: ${f.bad.join("; ")} out ${f.out}`); }
    console.log(`CRATEPEEK ${v.id} ${id}: ${one} of ${n} looked at; ${JSON.stringify(out).slice(0, 900)}`);
  } catch (e) { console.log(`CRATEPEEK ${v.id} ${id} ERROR ${String(e).slice(0, 200)}`); }
  save(); await p.context().close();
});
