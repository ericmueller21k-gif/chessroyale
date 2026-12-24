import { mkdirSync, writeFileSync } from "node:fs";
import { asSignedIn, named, test } from "../../e2e/helpers.ts";
import { SIX, THEME, viewportContext } from "./nine.ts";
import { only } from "./shots.ts";
/** Layout fixes 14's small ones: the Welcome window's Go to inventory and Back from it, boss tokens a row, the profile's three buttons, the settings links' last row, the weekly's XP. smallsix--<size>.json, s6-*. STILLS_OUT. */
const OUT = process.env.STILLS_OUT!; mkdirSync(OUT, { recursive: true }); test.describe.configure({ mode: "parallel" });
for (const v of SIX) if (only([v]).length)
  test(`small ones on ${v.label} (${THEME})`, async ({ browser }) => {
    test.setTimeout(150_000); const page = await (await viewportContext(browser, v)).newPage(), out: Record<string, unknown> = {}, shot = (n: string) => page.screenshot({ path: `${OUT}/s6-${n}--${v.id}.png`, scale: "css" }), wait = (ms: number) => page.waitForTimeout(ms);
    await page.addInitScript((t) => localStorage.setItem("brc.theme", t), THEME); await named(page, "Maximilian Wolfe"); await page.goto("/?nolanding"); await asSignedIn(page, "watch", { welcomeNotice: true } as any); await page.goto("/?nolanding");
    const rows = (sel: string) => page.locator(sel).evaluateAll((c) => { const t = c.filter((e) => (e as HTMLElement).checkVisibility()).map((e) => Math.round(e.getBoundingClientRect().top)); return [...new Set(t)].map((x) => t.filter((y) => y === x).length); }), wide = () => page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    const notice = page.locator(".welcome-notice"); await notice.waitFor({ timeout: 30_000 }); await wait(400); await shot("0-window"); await notice.getByRole("button", { name: /Go to inventory/ }).click(); await page.locator(".crates .token-cell").first().waitFor(); await wait(900); await shot("1-inventory"); out.tokens = await rows(".crates .token-cell"); out.shopWide = await wide(); out.url = page.url().replace(/^https?:\/\/[^/]+/, "");
    await page.locator(".token-stock").first().scrollIntoViewIfNeeded(); await shot("2-tokens"); await page.goBack().catch(() => undefined); await wait(1200); await shot("3-back"); out.back = page.url().replace(/^https?:\/\/[^/]+/, ""); out.noticeAgain = await notice.count();
    await page.goto("/?nolanding&profile"); await wait(400); if (!(await page.locator(".fd-profile").count())) { await page.goto("/profile"); } await page.locator(".fd-profile .fd-card-actions").first().waitFor({ timeout: 15_000 }).catch(() => undefined); await wait(700); out.profile = await rows(".fd-profile .fd-card-actions > *"); out.profileWide = await wide(); await shot("4-profile");
    await page.goto("/?nolanding&quests=squad-up:1,fifty-fifty,regular:3"); await wait(1500); const q = page.getByRole("button", { name: /Quests/ }).filter({ visible: true }).first(); if (!(await page.locator(".qo-row.weekly").count())) await q.click().catch(() => undefined); await wait(900);
    out.weekly = await page.evaluate(() => { const x = document.querySelector<HTMLElement>(".qo-row.weekly .qo-xp"); if (!x) return null; const g = document.createRange(); g.selectNodeContents(x); const b = g.getBoundingClientRect(), row = x.closest(".qo-row")!.getBoundingClientRect(), box = x.parentElement!.getBoundingClientRect(); return { size: getComputedStyle(x).fontSize, right: Math.round(row.right - b.right), left: Math.round(b.left - box.left), text: x.innerText }; }); await shot("5-quests");
    writeFileSync(`${OUT}/smallsix--${v.id}.json`, JSON.stringify(out));
  });
