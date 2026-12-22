import { mkdirSync, writeFileSync } from "node:fs";
import { expect } from "@playwright/test";
import { asAdmin, asSignedIn, bossAloneFromHome, localSql, pageAccountId, test } from "../../e2e/helpers.ts";
import { yourMove } from "../../e2e/boss-battle.ts";
import { SIX, THEME, viewportContext } from "./nine.ts";
import * as ON from "../../packages/app/src/champion-on.ts";
import { RECLUSE_LINES } from "../../packages/app/src/characters/recluse-lines.ts";
/** His five longest lines that name the champion (hisHelper), and his longest of all: HF_LINES=1 says each in his bubble. */
const NAMED = (() => { const h = (ON as any).hisHelper as ((l: string) => string) | undefined, all = [...RECLUSE_LINES.mock, ...Object.values(RECLUSE_LINES.talk[1]).flat(), ...RECLUSE_LINES.engine] as string[]; if (!h) return [...all].sort((a, b) => b.length - a.length).slice(0, 6); ON.setAccountChampion({ champion: process.env.WATCH_CHAMPION ?? "god-queen", chroma: null, colors: "primary" } as any); const by = (a: string, b: string) => b.length - a.length; return [...all.filter((l) => h(l) !== l).map(h).sort(by).slice(0, 5), [...all].sort(by)[0]!]; })();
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
      // (HF_LINES=all: every line he can say in this fight, only measured: which are cut to "…" in his bubble. The God King's words, or the champion's where the game has them.)
      if (process.env.HF_LINES === "all") {
        const h = ((ON as any).hisHelper ?? ((l: string) => l)) as (l: string) => string; ON.setAccountChampion({ champion: WHO, chroma: null, colors: "primary" } as any);
        const strings = (v: unknown): string[] => typeof v === "string" ? [v] : Array.isArray(v) ? v.flatMap(strings) : v && typeof v === "object" ? Object.values(v).flatMap(strings) : [];
        const lines = [...new Set(strings(RECLUSE_LINES).map(h))], cut: string[] = [];
        for (const l of lines) { await page.evaluate((l) => (window as any).sayBoss(l), l); await page.waitForTimeout(90); if (await page.evaluate(() => { const c = document.querySelector<HTMLElement>(".bc-bar-bubble .speech-clip, .bc-bubble .speech-clip"); return !c || c.scrollHeight > c.clientHeight + 1; })) cut.push(l); }
        out.lines = lines.length; out.cutLines = cut; writeFileSync(`${OUT}/lines--${v.id}.json`, JSON.stringify(out, null, 1)); return;
      }
      if (process.env.HF_LINES) for (const [i, l] of NAMED.entries()) {
        await page.evaluate((l) => (window as any).sayBoss(l), l); for (const [k, ms] of [1500, 1500, 1800].entries()) { await page.waitForTimeout(ms); await shot(`says-${i}-${k}`); }
        (out.said ??= []).push(await page.evaluate((l) => { const e = [...document.querySelectorAll<HTMLElement>(".bc-bubble, .bc-bar-bubble")].find((x) => x.getClientRects().length); if (!e) return { l, none: true }; const b = e.getBoundingClientRect(), hit = (s: string) => [...document.querySelectorAll<HTMLElement>(s)].filter((o) => { const r = o.getBoundingClientRect(); return !!r.width && getComputedStyle(o).visibility !== "hidden" && b.left < r.right - 1 && r.left < b.right - 1 && b.top < r.bottom - 1 && r.top < b.bottom - 1; }).map((o) => String(o.className).slice(0, 24)); return { l, box: [b.left, b.top, b.right, b.bottom].map(Math.round), out: b.left < 0 || b.top < 0 || b.right > innerWidth || b.bottom > innerHeight, cut: [...e.querySelectorAll<HTMLElement>("*"), e].some((x) => (x.scrollWidth > x.clientWidth + 1 || x.scrollHeight > x.clientHeight + 1) && getComputedStyle(x).overflowX !== "visible"), over: hit(".board-wrap, .dk-time, .boss-name, .boss-next, .boss-dock-status, .gk-bubble, .mm-more, .you-pawn, .gk-unit") }; }, l));
      }
      await page.evaluate(() => (window as any).match.callKing(true)); await watch("strike", 1800); await shot("fight-strike"); await watch("strike", 2500);
      await yourMove(page, { timeout: 60_000 }); await page.evaluate(() => (window as any).match.callKing(false)); await watch("move", 2500); await shot("fight-move"); await watch("move", 2500);
    });
    writeFileSync(`${OUT}/hidden--${v.id}.json`, JSON.stringify(out, null, 1)); console.log("HF", v.id, out.boss, JSON.stringify(out.errors), "cut", JSON.stringify(out.cut), "bad", JSON.stringify(out.bubbles.filter((b: any) => b[1].out || b[1].clock)), out.bubbles.length);
    await page.context().close(); expect(out.errors).toEqual([]);
  });
