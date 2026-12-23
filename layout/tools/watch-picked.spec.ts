import { mkdirSync, writeFileSync } from "node:fs";
import { expect } from "@playwright/test";
import { asAdmin, openBossRaid, pickMove, soloFromHome, submitMove, test } from "../../e2e/helpers.ts";
import { account } from "./watch-account.ts";
import { party } from "./watch-party.ts";
import { phase } from "../../e2e/boss-battle.ts";
import { SIX, THEME } from "./nine.ts";
/**
 * The players' list once players have picked (a green check goes after the name): which names are cut with the check and which without, your own ("Maximilian Wolfe") after you pick too. A raid with bots, a tower party and a 50 v 50 (PN_PARTS=raid,party,fifty).
 * picked--<part>--<size>.json: { with, without: { name: px cut } }, and a picture of the list before and after your pick. STILLS_OUT, STILLS_SIZES, STILLS_THEME, WATCH_SIZES="1100x700".
 */
const OUT = process.env.STILLS_OUT!, PARTS = (process.env.PN_PARTS ?? "raid,party,fifty").split(",");
mkdirSync(OUT, { recursive: true });
test.describe.configure({ mode: "parallel" });
const PC = SIX.find((s) => s.id.startsWith("laptop"))!;
const SIZES = process.env.WATCH_SIZES ? process.env.WATCH_SIZES.split(",").map((w) => { const [width, height] = w.split("x").map(Number) as [number, number]; return { ...PC, id: w, label: w, width, height }; }) : SIX.filter((s) => !process.env.STILLS_SIZES || process.env.STILLS_SIZES.split(",").includes(s.id));
for (const part of PARTS) for (const v of SIZES)
  test(`picked names in a ${part} on ${v.label} (${THEME})`, async ({ browser }) => {
    test.setTimeout(240_000);
    const page = await account(browser, v); if (part !== "party") await asAdmin(page);
    if (part === "party") await party(page);
    else await page.goto(part === "raid" ? "/?nolanding&debug&clock=60&laststand=0&boss=gardener" : "/?nolanding&debug&mode=crowd&rounds=9&clock=60&augments=0");
    if (part === "raid") { await openBossRaid(page); await page.getByRole("button", { name: /^Play with bots/ }).click(); } else if (part === "fifty") await soloFromHome(page);
    await expect.poll(() => phase(page), { timeout: 120_000 }).toBe("play"); await page.waitForTimeout(800);
    const out = { with: {} as Record<string, number>, without: {} as Record<string, number>, you: [] as unknown[] };
    const read = async () => { for (const r of await page.evaluate(() => [...document.querySelectorAll<HTMLElement>(".t-name-text")].filter((e) => e.getClientRects().length && e.getBoundingClientRect().width > 2).map((e) => { const row = e.closest(".tower-row"); return { name: e.innerText, you: !!row?.matches(".you, .me, .is-you"), check: !!e.parentElement!.querySelector(".t-check"), cut: (() => { const g = document.createRange(); g.selectNodeContents(e); const over = g.getBoundingClientRect().width - e.getBoundingClientRect().width; return over > 0.05 ? Math.max(0.1, Math.round(over * 10) / 10) : 0; })(), size: parseFloat(getComputedStyle(e).fontSize), w: e.clientWidth, list: e.closest("[class*=tower-side],[class*=mini-tower],[class*=tower-mini]")?.className ?? "" }; }))) { const o = r.check ? out.with : out.without; o[r.name] = Math.max(o[r.name] ?? 0, r.cut); if (r.name.startsWith("Maximilian")) out.you.push(r); } };
    await read(); await page.screenshot({ path: `${OUT}/picked-${part}-before--${v.id}.png` });
    const fen = await page.evaluate(() => (window as any).match.phase.board?.fen as string); await submitMove(page, pickMove(fen), fen); for (let i = 0; i < 24; i++) { await page.waitForTimeout(300); await read(); if (i === 4) await page.screenshot({ path: `${OUT}/picked-${part}-after--${v.id}.png` }); }
    out.you = [...new Set(out.you.map((x) => JSON.stringify(x)))].map((x) => JSON.parse(x)); writeFileSync(`${OUT}/picked--${part}--${v.id}.json`, JSON.stringify(out, null, 1)); await page.context().close();
  });
