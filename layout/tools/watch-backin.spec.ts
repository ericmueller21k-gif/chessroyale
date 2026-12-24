import { mkdirSync, writeFileSync } from "node:fs";
import { expect } from "@playwright/test";
import { phase } from "../../e2e/boss-battle.ts";
import { openBossRaid, pickMode, test } from "../../e2e/helpers.ts";
import { SIX, THEME } from "./nine.ts";
import { account } from "./watch-account.ts";
import { flash } from "./watch-flash.ts";
import { only, shooter } from "./shots.ts";
/** The app opened again in the middle of a match, every frame: BI_MODE=raid,crowd (from the queue, bots fill it), at move 3 of a raid or 3 of a 50 v 50: which pieces stand where (against where they stand a second later) and how many rows the players' list shows at different heights. backin--<mode>--<size>.json; bi-*. STILLS_OUT. */
const OUT = process.env.STILLS_OUT!; mkdirSync(OUT, { recursive: true }); test.describe.configure({ mode: "parallel" });
const watch = () => { const w = window as any; w.__b = []; let last = ""; const f = () => { requestAnimationFrame(f); const sq = document.querySelector<HTMLElement>(".board-area, .hb-board"); if (!sq) return; const B = sq.getBoundingClientRect(), P = [...document.querySelectorAll<HTMLElement>("piece, .piece")].filter((e) => e.checkVisibility() && !/ghost|fading/.test(e.className)).map((e) => { const b = e.getBoundingClientRect(); return `${e.className.replace(/anim|last-move|selected/g, "").trim().replace(/\s+/g, " ")}@${Math.round((b.left - B.left) / b.width * 4) / 4},${Math.round((b.top - B.top) / b.width * 4) / 4}`; }).sort(), tops = new Set([...document.querySelectorAll(".tower-row")].filter((e) => (e as HTMLElement).checkVisibility()).map((e) => Math.round(e.getBoundingClientRect().top))).size; const row = [w.match?.phase?.kind ?? "", tops, P]; const k = JSON.stringify(row); if (k !== last) { last = k; w.__b.push([Math.round(performance.now()), ...row]); } }; f(); };
for (const v of SIX) if (only([v]).length) for (const mode of (process.env.BI_MODE ?? "raid,crowd").split(","))
  test(`back into a ${mode} on ${v.label} (${THEME})`, async ({ browser }) => {
    test.setTimeout(300_000); const p = await account(browser, v, { name: "Maximilian Wolfe" }); await p.addInitScript(watch); const S = shooter(p, v, `bi-${mode}`), F = await flash(p, `bi-${mode}`, v.id), wait = (ms: number) => p.waitForTimeout(ms), q = `bi-${mode}-${v.width}-${Date.now().toString(36).slice(-5)}`; await p.addLocatorHandler(p.getByRole("button", { name: /^(▶ )?OK$/ }), async (b) => { await b.click(); });
    if (mode === "raid") { await p.goto(`/?nolanding&debug&mode=raid&pool=${q}`); await openBossRaid(p); await p.getByRole("button", { name: /^Join a Boss Battle/ }).click(); } else { await p.goto(`/?nolanding&debug&pool=${q}`); await pickMode(p, "50 v 50"); await p.getByRole("button", { name: "PLAY", exact: true }).click(); }
    await expect.poll(() => p.evaluate(() => { const m = (window as any).match; return m?.phase?.kind === "play" && (m.moves?.length ?? 0) >= 2; }).catch(() => false), { timeout: 200_000, intervals: [200] }).toBe(true); await wait(800); await S.shoot(`bi-${mode}-0-before`); const all: unknown[] = [];
    for (const n of [1, 2, 3]) { F.mark(`reload ${n}`); await p.reload(); await expect.poll(() => phase(p), { timeout: 60_000 }).not.toBe("none"); await wait(1800); all.push(await p.evaluate(() => (window as any).__b)); if (n === 1) await S.shoot(`bi-${mode}-1-after`); await wait(2500); } await wait(900); F.save(); writeFileSync(`${OUT}/backin--${mode}--${v.id}--${THEME}.json`, JSON.stringify(all)); await p.context().close();
  });
