import { mkdirSync, writeFileSync } from "node:fs";
import { expect } from "@playwright/test";
import { asAdmin, asSignedIn, bossAloneFromHome, localSql, pageAccountId, test } from "../../e2e/helpers.ts";
import { yourMove } from "../../e2e/boss-battle.ts";
import { SIX, THEME, viewportContext } from "./nine.ts";
/**
 * A champion in the Hidden Boss's fight (his arrival, a strike, a move, his line there), and owned and worn in the Locker, at every size.
 * WATCH_CHAMPION=god-queen; WATCH_NAME="God Queen"; STILLS_OUT, STILLS_SIZES, STILLS_THEME. hidden--<size>.json.
 */
const OUT = process.env.STILLS_OUT!, WHO = process.env.WATCH_CHAMPION ?? "god-queen", NAME = process.env.WATCH_NAME ?? "God Queen", ONLY = process.env.STILLS_SIZES?.split(",");
mkdirSync(OUT, { recursive: true });
test.describe.configure({ mode: "parallel" });
for (const v of SIX.filter((s) => !ONLY || ONLY.includes(s.id)))
  test(`hidden fight with ${WHO} on ${v.label} (${THEME})`, async ({ browser }) => {
    test.setTimeout(200_000);
    const page = await (await viewportContext(browser, v)).newPage(), out: any = { errors: [], bubbles: [] };
    page.setDefaultTimeout(20_000); page.on("pageerror", (e) => out.errors.push(e.message));
    await page.addInitScript((t) => localStorage.setItem("brc.theme", t), THEME);
    const shot = (n: string) => page.screenshot({ path: `${OUT}/${n}--${v.id}.png`, scale: "css" });
    const step = (n: string, run: () => Promise<void>) => run().catch(async (e) => { out.errors.push(`${n}: ${String(e).slice(0, 260)}`); await shot(`${n}-failed`); });
    await page.goto("/?nolanding"); await asSignedIn(page, `hf${THEME[0]}${v.width}`); await asAdmin(page);
    await step("locker", async () => {
      const id = await pageAccountId(page);
      await localSql(page, `INSERT INTO champions (user_id, champion, chroma, got_at, no_trade) VALUES ('${id}', '${WHO}', '', 1, 0), ('${id}', '${WHO}', 'inferno', 2, 0), ('${id}', 'ninja', 'opal', 3, 1)`);
      await page.goto("/shop"); await page.getByRole("tab", { name: "Locker", exact: true }).click(); await page.locator(".locker-tabs").getByRole("tab", { name: "Champions", exact: true }).click(); await page.waitForTimeout(700);
      await page.getByRole("radiogroup", { name: "Champions" }).getByRole("radio", { name: new RegExp(NAME) }).click(); await page.waitForTimeout(900); await shot("locker");
      out.cut = await page.evaluate(() => [...document.querySelectorAll<HTMLElement>(".locker-champions *")].filter((e) => !e.children.length && e.innerText?.trim() && e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== "inline").map((e) => e.innerText));
    });
    await step("fight", async () => {
      await page.goto(`/?debug&nolanding&boss=recluse&form=adult&laststand=0&champion=${WHO}`); await bossAloneFromHome(page);
      out.boss = await page.evaluate(() => (window as any).match?.settings?.bossId);
      const read = () => page.evaluate(() => { const e = document.querySelector<HTMLElement>(".gk-bubble"); if (!e) return null; const b = e.getBoundingClientRect(); return { t: e.innerText.replace(/\s+/g, " "), box: [b.left, b.top, b.right, b.bottom].map(Math.round), out: b.left < -1 || b.right > innerWidth + 1 || b.bottom > innerHeight + 1, clock: (() => { const c = document.querySelector(".dk-clock .dk-time")?.getBoundingClientRect(); return !!c && b.left < c.right && b.right > c.left && b.top < c.bottom && b.bottom > c.top; })() }; });
      const watch = async (n: string, ms: number) => { const t0 = Date.now(); let got = ""; while (Date.now() - t0 < ms) { const r = await read(); if (r && r.t !== got) { got = r.t; out.bubbles.push([n, r]); } await page.waitForTimeout(150); } };
      await yourMove(page, { timeout: 60_000 }); await watch("start", 1500); await shot("fight-start");
      await page.evaluate(() => (window as any).match.callKing(true)); await watch("strike", 1800); await shot("fight-strike"); await watch("strike", 2500);
      await yourMove(page, { timeout: 60_000 }); await page.evaluate(() => (window as any).match.callKing(false)); await watch("move", 2500); await shot("fight-move"); await watch("move", 2500);
    });
    writeFileSync(`${OUT}/hidden--${v.id}.json`, JSON.stringify(out, null, 1)); console.log("HF", v.id, out.boss, JSON.stringify(out.errors), "cut", JSON.stringify(out.cut), "bad", JSON.stringify(out.bubbles.filter((b: any) => b[1].out || b[1].clock)), out.bubbles.length);
    await page.context().close(); expect(out.errors).toEqual([]);
  });
