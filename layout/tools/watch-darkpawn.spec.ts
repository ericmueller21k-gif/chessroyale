import { mkdirSync, writeFileSync } from "node:fs";
import { expect, type Page } from "@playwright/test";
import { bossAloneFromHome, createLobbyFromHome, giveItems, localSql, test, wearItem } from "../../e2e/helpers.ts";
import { squareAt, yourMove } from "../../e2e/boss-battle.ts";
import { SIX, THEME } from "./nine.ts";
import { account } from "./watch-account.ts";
/**
 * A black pawn everywhere it's drawn: home, the side menu, Boss Battle's select, your profile, Auto Chess (buying, meeting), the Moves list of a boss battle played as Black, the 50 v 50's cut, and home, the profile and the cut wearing a ride and a hat.
 * Each .avatar with a black pawn: its size, whether its light edge shows, how thick, whether something cuts the edge, and its background. DP_PARTS=pages,auto,moves,cut,ride. pawns--<part>--<size>.json and a picture of each.
 */
const OUT = process.env.STILLS_OUT!; mkdirSync(OUT, { recursive: true }); test.describe.configure({ mode: "parallel" });
const PARTS = (process.env.DP_PARTS ?? "pages,auto,moves,cut,ride").split(",");
const facts = (p: Page) => p.evaluate(() => [...document.querySelectorAll<HTMLElement>(".avatar")].filter((a) => a.querySelector("piece.black.pawn") && a.checkVisibility({ opacityProperty: true, visibilityProperty: true })).flatMap((a) => {
  const b = a.getBoundingClientRect(); if (b.width < 2 || b.right < 0 || b.bottom < 0 || b.top > innerHeight || b.left > innerWidth) return [];
  const e = a.querySelector<SVGPathElement>(".dark-edge"), s = e && getComputedStyle(e), on = !!e && getComputedStyle(e.closest("svg")!).display !== "none"; let cut = "";
  if (on) { const q = e!.getBoundingClientRect(); for (let x: HTMLElement | null = a; x && x !== document.body; x = x.parentElement) { const o = getComputedStyle(x); if (o.overflowX !== "visible" || o.clipPath !== "none") { const c = x.getBoundingClientRect(); const d = [c.left - q.left + 0.75, c.top - q.top + 0.75, q.right + 0.75 - c.right, q.bottom + 0.75 - c.bottom].map((n) => Math.round(n * 10) / 10); if (Math.max(...d) > 0.3) { cut = `${x.className} ${d}`; break; } } } }
  let bg = ""; for (let x: HTMLElement | null = a; x; x = x.parentElement) { const c = getComputedStyle(x); if (c.backgroundImage !== "none" || !/, 0\)$|transparent/.test(c.backgroundColor)) { bg = `${c.backgroundColor}${c.backgroundImage !== "none" ? " +image" : ""}`; break; } }
  return [{ where: a.parentElement!.className + " < " + (a.parentElement!.parentElement?.className ?? ""), w: Math.round(b.width), on, edge: s && `${s.stroke} ${s.strokeWidth}`, piece: getComputedStyle(a.querySelector("piece")!).display !== "none", cut, bg }];
}));
for (const v of SIX.filter((s) => !process.env.STILLS_SIZES || process.env.STILLS_SIZES.split(",").includes(s.id))) for (const part of PARTS)
  test(`black pawns: ${part} on ${v.label} (${THEME})`, async ({ browser }) => {
    test.setTimeout(6 * 60_000); const page = await account(browser, v), out: any = { errors: [] }; page.on("pageerror", (e) => out.errors.push(e.message));
    const shoot = async (n: string) => { await page.screenshot({ path: `${OUT}/${n}--${v.id}.png` }); const f = await facts(page), k: Record<string, number> = {}; for (const x of f) { const j = JSON.stringify(x); k[j] = (k[j] ?? 0) + 1; } out[n] = Object.entries(k).map(([j, c]) => ({ n: c, ...JSON.parse(j) })); writeFileSync(`${OUT}/pawns--${part}--${v.id}.json`, JSON.stringify(out, null, 1)); };
    const step = async (n: string, run: () => Promise<unknown>) => { try { await run(); } catch (e) { out.errors.push(`${n}: ${String(e).replace(/\s+/g, " ").slice(0, 220)}`); await page.screenshot({ path: `${OUT}/${n}-failed--${v.id}.png`, scale: "css" }); writeFileSync(`${OUT}/pawns--${part}--${v.id}.json`, JSON.stringify(out, null, 1)); } };
    const id = await page.evaluate(async () => (await (await fetch("/api/me")).json()).user.id); await localSql(page, "UPDATE users SET pawn_color = 'black' WHERE id = ?", id);
    if (part === "ride") { const got = await giveItems(page, [{ def: "riding-chirp", color: "cobalt", blemish: 0 }, { def: "beanie", color: "oceanic" }]); await wearItem(page, "ride", got[0]!); await wearItem(page, "head", got[1]!); }
    const pages = async (x: string) => {
      await step(`${x}home`, async () => { await page.goto("/?nolanding"); await expect(page.getByRole("button", { name: "PLAY", exact: true })).toBeVisible(); await page.waitForTimeout(1500); await shoot(`${x}home`); });
      await step(`${x}menu`, async () => { const m = page.getByRole("button", { name: /^(Menu|Open menu|Open the menu)/ }).first(); if (await m.isVisible()) { await m.click(); await page.waitForTimeout(700); await shoot(`${x}menu`); } });
      await step(`${x}bosses`, async () => { await page.getByRole("button", { name: /Boss Battle/ }).last().click(); await page.waitForTimeout(2500); await shoot(`${x}bosses`); });
      await step(`${x}profile`, async () => { await page.goto("/profile"); await page.waitForTimeout(2500); await shoot(`${x}profile`); });
    };
    if (part === "pages") await pages("");
    if (part === "ride") { await pages("ride-"); }
    if (part === "auto") { await step("auto", async () => { await page.goto("/autochess?seed=3"); await expect(page.locator(".ac-meet")).toBeVisible({ timeout: 60_000 }); await page.waitForTimeout(1200); await shoot("auto-meet"); await expect(page.locator(".ac-root")).toHaveAttribute("data-phase", /^buy$/, { timeout: 60_000 }); await page.waitForTimeout(900); await shoot("auto-buy"); await expect(page.locator(".ac-root")).toHaveAttribute("data-phase", /^(fight|result)$/, { timeout: 90_000, }); await page.waitForTimeout(600); await shoot("auto-fight"); }); }
    if (part === "moves") await step("moves", async () => {
      await page.goto("/?debug&clock=60&laststand=0&boss=smudgy&side=b&nolanding"); await bossAloneFromHome(page); await yourMove(page); const tap = async (q: string) => { const at = await squareAt(page, q) as any; await page.mouse.click(at.x, at.y); await page.waitForTimeout(250); };
      await tap("e7"); await tap("e6"); await page.waitForTimeout(5000); await shoot("moves-bar"); const more = page.getByRole("button", { name: /moves/i }).first(); if (await more.isVisible().catch(() => false)) { await more.click({ timeout: 3000 }).catch(() => undefined); await page.waitForTimeout(700); } await shoot("moves");
    });
    if (part === "cut") await step("cut", async () => {
      await page.goto("/?debug&nolanding&pace=quick&mode=crowd&format=team&rounds=1&clock=4&afk=0&side=b"); await createLobbyFromHome(page); await page.getByRole("button", { name: /Start with 1 player/ }).click();
      await expect(page.locator(".crowd-cut .pawn-grid")).toBeVisible({ timeout: 4 * 60_000 }); await page.waitForTimeout(500); await shoot("cut"); await page.waitForTimeout(3000); await shoot("cut-later");
    });
    await page.context().close();
  });
