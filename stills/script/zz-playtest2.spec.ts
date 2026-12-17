// A playtest helper's check runs (never committed).
import { appendFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { chatTyper, engineTop, matchScreens, named, pickMode, submitMove, test } from "./helpers.ts";

const OUT = process.env.PT_OUT || "/tmp/pt";
test.describe.configure({ mode: "parallel" });
for (const s of [
  { name: "laptop", width: 1366, height: 768, mobile: false },
  { name: "phone", width: 390, height: 844, mobile: true },
  { name: "small-phone", width: 360, height: 640, mobile: true },
])
  test(`check ${s.name}`, async ({ browser }) => {
    test.setTimeout(6 * 60_000);
    const dir = join(OUT, `check-${s.name}`);
    mkdirSync(dir, { recursive: true });
    const log = (o: object) => appendFileSync(join(dir, "log.jsonl"), JSON.stringify(o) + "\n");
    const ctx = await browser.newContext({ viewport: { width: s.width, height: s.height }, isMobile: s.mobile, hasTouch: s.mobile, deviceScaleFactor: 2, colorScheme: "light" });
    const page = await ctx.newPage();
    page.setDefaultTimeout(10_000);
    await named(page, "Playtester");
    await page.goto(`/?debug&pool=ptc-${s.name}-${Date.now().toString(36)}`);
    await page.getByRole("button", { name: "PLAY", exact: true }).waitFor({ timeout: 60_000 });
    await chatTyper(page);
    await pickMode(page, "50 v 50");
    await matchScreens(page);
    await page.getByRole("button", { name: "PLAY", exact: true }).click();
    await page.waitForTimeout(3000);
    const rect = (sel: string) => page.evaluate((q) => { const r = document.querySelector(q)?.getBoundingClientRect(); return r ? [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)] : null; }, sel);
    // The queue's boxes before and after the quick lines open.
    const before = { chat: await rect(".qchat-lobby"), page: await page.evaluate(() => [document.documentElement.scrollHeight, innerHeight]) };
    await page.getByRole("button", { name: "Quick chat: your lines" }).first().click().catch(() => {});
    await page.waitForTimeout(600);
    log({ queue: { before, after: { chat: await rect(".qchat-lobby"), page: await page.evaluate(() => [document.documentElement.scrollHeight, innerHeight]) } } });
    await page.screenshot({ path: join(dir, "queue-quick-open.png") });
    await page.waitForFunction(() => /play|watching/.test((window as any).match?.phase.kind ?? ""), null, { timeout: 120_000 });
    // One move of mine, then resign without touching the chat.
    for (let i = 0; i < 200; i++) {
      const p = await page.evaluate(() => (window as any).match.phase.kind);
      if (p === "play") {
        const best = await engineTop(page, "judged", 9_000).catch(() => null);
        await submitMove(page, best?.top[0]?.move, best?.fen);
        break;
      }
      await page.waitForTimeout(300);
    }
    await page.waitForTimeout(4000);
    await page.getByRole("button", { name: "Match options" }).click();
    await page.getByRole("dialog", { name: "Match options" }).getByRole("button", { name: /^Resign$/ }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: /Resign/ }).click();
    await page.waitForFunction(() => (window as any).match?.phase.kind === "results", null, { timeout: 30_000 });
    await page.waitForTimeout(6000);
    await page.screenshot({ path: join(dir, "results-top.png") });
    log({ results: { title: await rect('[data-testid="es-title"]'), gear: await rect(".mm-more"), chat: await rect(".qchat-page"), feed: await rect(".qchat-page .qfeed-wrap"), bestWorst: await rect(".best-worst"), miniBoards: await page.evaluate(() => [...document.querySelectorAll(".best-worst > div")].map((d) => { const r = d.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.width), Math.round(r.height)]; })), noJudged: await page.locator('[data-testid="no-judged"]').count(), titleText: await page.evaluate(() => { const t = document.querySelector('[data-testid="es-title"]'); if (!t) return null; const r = document.createRange(); r.selectNodeContents(t); const b = r.getBoundingClientRect(); return [Math.round(b.left), Math.round(b.right)]; }) } });
    const chat = page.locator(".qchat-page");
    await chat.scrollIntoViewIfNeeded().catch(() => {});
    await page.waitForTimeout(400);
    await page.screenshot({ path: join(dir, "results-chat.png") });
    // The chat's ⋯ on the end page.
    await chat.locator(".qhead-btn").first().click().catch((e) => log({ dots: String(e).slice(0, 200) }));
    await page.waitForTimeout(600);
    log({ resultsOptions: { chat: await rect(".qchat-page"), options: await rect(".qchat-page .qoptions"), holds: await page.evaluate(() => { const o = document.querySelector(".qchat-page .qoptions"); return o ? [o.clientHeight, o.scrollHeight] : null; }) } });
    await page.screenshot({ path: join(dir, "results-chat-options.png") });
    await ctx.close();
  });
