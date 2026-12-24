import { mkdirSync, writeFileSync } from "node:fs";
import { expect, type Page } from "@playwright/test";
import { giveCrates, oneXpDay, submitMove, bossAloneFromHome, test } from "../../e2e/helpers.ts";
import { SIX, THEME } from "./nine.ts";
import { account } from "./watch-account.ts";
/**
 * First-hour fixes (Dec 23, claude/first-hour). ties: a live 50 v 50 on your device whose team's points and streaks are replaced by set ones, for its place column ("T1", "T34", a place beside a fire, gold, silver and bronze) in the small list, beside
 * chat, in the sheet and on a computer, and the place at the top; result: "Out at move" (scene crowd-cut-left) beside the resigned one; crates: the Crates tab's order; reward: the reward card's button (its own daily reward, so one size at a time is
 * slow). (Two pages at once can be matched into one online game: a second row with your own name is the other page.) "narrow" is the list beside chat, put on by hand: only windows under 600 px tall have it. FH_PARTS=ties,result,crates,reward. ties--<size>.json, firsthour--<part>--<size>.json; ties-report.py <folder> [<main's folder>].
 */
const OUT = process.env.STILLS_OUT!; mkdirSync(OUT, { recursive: true }); test.describe.configure({ mode: "parallel" }); const PARTS = (process.env.FH_PARTS ?? "ties,result,crates").split(",");
/** Each case: [points, streak] of the 50, best first, and which one is you. */
type Case = { you: number; rows: [number, number | undefined][] };
const single = (from: number, to: number, fire = false): [number, number | undefined][] => Array.from({ length: to - from }, (_, k) => [40 - (from + k) * 0.5, fire ? 3 + ((from + k) % 12) : undefined]);
const same = (at: number, n: number, ...fires: (number | undefined)[]): [number, number | undefined][] => Array.from({ length: n }, (_, k) => [40 - at * 0.5, fires[k % fires.length]]);
const CASES: Record<string, Case> = {
  even: { you: 20, rows: same(0, 50, undefined) },
  gold3: { you: 1, rows: [...same(0, 3, 3, 11, undefined), ...same(3, 4, 4, undefined, 12), ...same(7, 3, 5, 14, undefined), ...single(10, 33), ...same(33, 7, undefined, 6, 12), ...single(40, 50, true)] },
  silver2: { you: 35, rows: [...single(0, 1, true), ...same(1, 2, 12, 5), ...single(3, 9, true), ...same(9, 2, 4, undefined), ...single(11, 33), ...same(33, 7, undefined), ...same(40, 10, 3, 13, undefined)] },
  bronze3: { you: 34, rows: [...single(0, 2), ...same(2, 3, 12, 3, undefined), ...single(5, 33, true), ...same(33, 5, 12), ...same(38, 12, undefined, 9)] },
  four1: { you: 3, rows: [...same(0, 4, 13, 4, undefined, 12), ...same(4, 5, undefined), ...single(9, 20), ...same(20, 30, 3, undefined, 15)] },
  none: { you: 34, rows: single(0, 50, true) },
};
const put = (page: Page, c: Case) => page.evaluate((c) => {
  const m = (window as any).match, w = window as any; w.__real ??= m.standings.bind(m);
  m.standings = () => { const real = w.__real(), all = real.filter((s: any) => !s.out), side = all.find((s: any) => s.isYou).team, mine = all.filter((s: any) => s.team === side && !s.isYou), you = all.find((s: any) => s.isYou); mine.splice(c.you, 0, you);
    const rows = mine.map((s: any, i: number) => ({ ...s, points: c.rows[i]?.[0] ?? -20 - i, streak: c.rows[i]?.[1] })); return [...rows, ...real.filter((s: any) => !mine.includes(s) && s.id !== you.id)]; };
  m.emit();
}, c);
const facts = (page: Page) => page.evaluate(() => {
  const vis = (e: Element) => (e as HTMLElement).checkVisibility({ visibilityProperty: true, opacityProperty: true }) && !!e.getClientRects().length, ink = (e: Element) => { const g = document.createRange(); g.selectNodeContents(e); return g.getBoundingClientRect(); }, r1 = (n: number) => Math.round(n * 10) / 10;
  const lists = [...document.querySelectorAll<HTMLElement>(".tower")].filter(vis).map((t) => {
    const where = t.closest(".tower-sheet, .sheet") ? "sheet" : t.classList.contains("tower-mini") ? "mini" : "side", tb = t.getBoundingClientRect(), rows = [...t.querySelectorAll<HTMLElement>(".tower-row")].filter((r) => r.querySelector(".t-rank")).map((r) => {
      const p = r.querySelector(".t-pos")!.getBoundingClientRect(), k = r.querySelector(".t-rank")!, q = ink(k), f = r.querySelector(".t-pos .streak-fire"), fb = f?.getBoundingClientRect(), sv = f?.querySelector("svg")?.getBoundingClientRect(), n = r.querySelector(".t-name-text"), nb = n?.getBoundingClientRect(), high = fb ? Math.min(q.bottom, fb.bottom) - Math.max(q.top, fb.top) : 0;
      return { t: k.textContent, px: getComputedStyle(k).fontSize, medal: r.className.match(/\bp([123])\b/)?.[1] ?? "", you: r.classList.contains("you"), pin: r.classList.contains("tower-pin"), fire: f?.textContent ?? "", pos: r1(p.width), left: r1(q.left - p.left), right: r1(p.right - q.right), under: fb && high > 1 ? r1(q.right - fb.left) : null, flame: sv && high > 1 ? r1(q.right - sv.left) : null, name: nb && r1(nb.left - p.right), fireName: fb && nb ? r1(nb.left - fb.right) : null, h: r1(r.getBoundingClientRect().height), rows: k.getClientRects().length };
    });
    return { where, w: r1(tb.width), rows };
  });
  const hud = document.querySelector<HTMLElement>(".hud-rank"), row = hud?.closest(".hud, .hud-row") as HTMLElement | null, kids = row ? [...row.querySelectorAll<HTMLElement>(".hud-rank, .hud-score, .hud-cut, .hud-stage, .hud-move, .hud > *, .cf-row *")].filter((e) => vis(e) && !e.children.length && e.textContent!.trim()) : [];
  return { lists, hud: hud && { t: hud.innerText.replace(/\s+/g, " "), box: (({ left, top, right, bottom }) => [left, top, right, bottom].map(r1))(hud.getBoundingClientRect()), cut: hud.scrollWidth - hud.clientWidth, row: row && [row.scrollWidth - row.clientWidth, r1(row.getBoundingClientRect().height)] }, kids: kids.length, page: document.documentElement.scrollWidth - innerWidth };
});
for (const v of SIX.filter((s) => !process.env.STILLS_SIZES || process.env.STILLS_SIZES.split(",").includes(s.id))) for (const part of PARTS)
  test(`first hour, ${part}, on ${v.label} (${THEME})`, async ({ browser }) => {
    test.setTimeout(9 * 60_000); const page = await account(browser, v), out: any = { errors: [] }; page.on("pageerror", (e) => out.errors.push(e.message)); const shot = (n: string) => page.screenshot({ path: `${OUT}/f-${n}--${v.id}.png`, scale: "css" }), save = () => writeFileSync(`${OUT}/${part === "ties" ? "ties" : `firsthour--${part}`}--${v.id}.json`, JSON.stringify(out, null, 1));
    if (part === "ties") {
      await page.goto("/?debug&pace=quick&mode=crowd&rounds=6&clock=280&augments=0"); await page.getByRole("button", { name: "PLAY", exact: true }).click().catch(() => undefined); await expect.poll(() => page.evaluate(() => (window as any).match?.phase?.kind), { timeout: 90_000 }).toBe("play");
      for (const [n, c] of Object.entries(CASES)) { await put(page, c); await page.waitForTimeout(900); out[n] = await facts(page); await shot(`ties-${n}`); save();
        if (await page.locator(".mini-tower-body").count()) { await page.evaluate(() => document.querySelector(".mini-tower")!.classList.add("narrow")); await page.waitForTimeout(250); out[`${n}-narrow`] = await facts(page); await shot(`ties-${n}-narrow`); await page.evaluate(() => document.querySelector(".mini-tower")!.classList.remove("narrow")); }
        const mini = page.locator(".mini-tower-body, .hud").first(); if (await page.locator(".mini-tower-body").count()) { await page.locator(".mini-tower-body").first().click({ position: { x: 60, y: 12 } }); } else await page.locator("button.hud").first().click(); void mini; const sheet = page.locator(".tower-sheet"); if (await sheet.waitFor({ timeout: 4000 }).then(() => true, () => false)) { await page.waitForTimeout(500); out[`${n}-sheet`] = await facts(page); await shot(`ties-${n}-sheet`); await page.locator(".tower-close").click({ timeout: 4000 }).catch(() => undefined); await sheet.waitFor({ state: "detached", timeout: 4000 }).catch(() => undefined); } else out[`${n}-sheet`] = "none"; save(); }
      out.phase = await page.evaluate(() => (window as any).match?.phase?.kind);
    } else if (part === "result") {
      for (const s of ["crowd-cut-left", "crowd-resigned", "crowd-left"]) { await page.goto(`/?scene=${s}`); if (!(await page.locator(".results").first().waitFor({ timeout: 15_000 }).then(() => true, () => false))) { out[s] = "none"; continue; } await page.waitForTimeout(2500); out[s] = await page.evaluate(() => { const L = [...document.querySelectorAll<HTMLElement>(".results *")].filter((e) => !e.children.length && e.innerText?.trim() && e.checkVisibility()).slice(0, 16); return { top: L.map((e) => { const b = e.getBoundingClientRect(); return `${e.innerText.trim().slice(0, 50)} [${[b.left, b.top, b.right, b.bottom].map(Math.round)}]${e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== "inline" ? " CUT" : ""}`; }), page: document.documentElement.scrollWidth - innerWidth }; }); await shot(s); save(); }
    } else if (part === "crates") {
      const list = () => page.evaluate(() => [...document.querySelectorAll<HTMLElement>(".crate-row, .boost-crate-row")].filter((e) => e.checkVisibility()).map((e) => { const b = e.getBoundingClientRect(); return `${e.dataset.crate ?? e.className} ${e.classList.contains("locked") ? "locked" : ""} [${[b.left, b.top, b.right, b.bottom].map(Math.round)}] ${e.innerText.replace(/\s+/g, " ").slice(0, 60)}`; }));
      const see = async (n: string) => { await page.goto("/shop?crates"); await page.locator(".crate-row").first().waitFor(); await page.waitForTimeout(700); out[n] = await list(); await shot(`crates-${n}`); await page.screenshot({ path: `${OUT}/f-crates-${n}-full--${v.id}.png`, scale: "css", fullPage: true }); save(); };
      await see("keys"); await giveCrates(page, "winter-1", 2, -5); await see("nokeys");
    } else {
      await oneXpDay(5); await page.route("**/api/results", async (r) => { const b = JSON.parse(r.request().postData() ?? "{}"); await r.continue({ postData: JSON.stringify({ ...b, moves: 20 }) }); }); await page.goto("/?debug&pace=quick&win=1&boss=gingerbread&xp=0&xpgame=12&quests=squad-up,fifty-fifty,regular"); await bossAloneFromHome(page); await expect.poll(() => page.evaluate(() => (window as any).match?.phase?.kind), { timeout: 60_000 }).toBe("play"); await submitMove(page, "h5f7"); const box = page.getByTestId("reward-box"); await box.waitFor({ timeout: 150_000 }); await page.waitForTimeout(900);
      out.card = await box.evaluate((d) => { const b = d.getBoundingClientRect(); return { box: [b.left, b.top, b.right, b.bottom].map(Math.round), btn: [...d.querySelectorAll("button")].map((x) => { const q = x.getBoundingClientRect(); return `${x.innerText.trim()} ${Math.round(q.width)}x${Math.round(q.height)}${x.scrollWidth > x.clientWidth + 1 ? " CUT" : ""}${q.bottom > innerHeight ? " OFF" : ""}`; }) }; }); await shot("reward"); const go = box.getByRole("button", { name: /Open it now|Go to inventory/ }); out.label = await go.innerText(); await go.click(); await page.waitForTimeout(1500); out.after = await page.evaluate(() => [...document.querySelectorAll<HTMLElement>(".crate-room h2, .crate-room .ff-title, .crate-back, .crate-room button")].filter((e) => e.checkVisibility()).map((e) => e.innerText.trim()).slice(0, 6)); await shot("reward-open"); save(); const back = page.locator(".crate-back"); if (await back.count()) { await back.click(); await page.waitForTimeout(900); out.back = await page.locator(".results h1").isVisible(); out.layer = await page.locator(".crate-room").count(); await shot("reward-back"); }
    }
    save(); await page.context().close();
  });
