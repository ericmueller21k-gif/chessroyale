import { mkdirSync, writeFileSync } from "node:fs";
import { expect, type Page } from "@playwright/test";
import { test } from "../../e2e/helpers.ts";
import { SIX, THEME } from "./nine.ts";
import { account } from "./watch-account.ts";
/**
 * The line beside the clocks in a ranked 1 v 1 between two signed-in players with long names, from the vote to the second move: every text it shows to each side, and how many px of it are cut. duelpill--<size>.json,
 * a picture at each side's first cut line and a crop of it. The first side to move waits 6 s, so both see the countdown.
 */
const OUT = process.env.STILLS_OUT!; mkdirSync(OUT, { recursive: true }); test.describe.configure({ mode: "parallel" });
const state = (p: Page) => p.evaluate(() => { const s = (window as any).duel?.snapshot?.(); return s ? { phase: s.phase, moves: s.moves.length, you: s.you, end: s.end } : null; }).catch(() => null);
const read = (p: Page) => p.evaluate(() => [...document.querySelectorAll<HTMLElement>(".dv-status")].filter((e) => e.checkVisibility({ visibilityProperty: true, opacityProperty: true })).map((e) => { const b = e.getBoundingClientRect(); const c = document.createElement("canvas").getContext("2d")!, g = getComputedStyle(e); c.font = `${g.fontWeight} ${g.fontSize} ${g.fontFamily}`; const full = e.innerText; return { full, room: e.clientWidth, needs: e.scrollWidth, wide: Math.round(c.measureText(full).width), box: [b.left, b.top, b.width, b.height].map(Math.round) }; }));
for (const v of SIX.filter((s) => !process.env.STILLS_SIZES || process.env.STILLS_SIZES.split(",").includes(s.id)))
  test(`the line by the clock on ${v.label} (${THEME})`, async ({ browser }) => {
    test.setTimeout(240_000); const a = await account(browser, v), b = await account(browser, v), pool = `p${Math.random().toString(36).slice(2, 9)}`, seen: Record<string, any> = {}, shot = new Set<string>();
    const look = async () => { for (const [side, p] of [["a", a], ["b", b]] as const) { const st = await state(p); for (const r of await read(p)) { const key = `${st?.phase}${st?.moves} ${r.full.replace(/\d+ s/, "N s")}`, over = r.needs - r.room; if (!seen[key] || seen[key].over < over) seen[key] = { over, ...r }; const tag = key.replace(/\W+/g, "-").slice(0, 40); if (over > 1 && !shot.has(tag)) { shot.add(tag); await p.screenshot({ path: `${OUT}/pill-${tag}--${v.id}.png`, scale: "css" }); } } } };
    for (const p of [a, b]) await p.goto(`/1v1?nolanding&debug&pool=${pool}`);
    for (const p of [a, b]) await expect.poll(async () => { const s = await state(p); return s && !s.end ? s.phase : null; }, { timeout: 60_000 }).toMatch(/^(vote|overlay|play)$/);
    for (let i = 0; i < 200 && (await state(a))?.phase !== "play"; i++) { await look(); await a.waitForTimeout(200); }
    const [w, k] = (await state(a))!.you === "w" ? [a, b] : [b, a];
    for (const [p, m, n] of [[w, "e2e4", 1], [k, "e7e5", 2], [w, "g1f3", 3]] as const) { for (let i = 0; i < 20; i++) { await look(); await a.waitForTimeout(250); } await expect(async () => { if ((await state(p))!.moves < n) await p.evaluate((x) => (window as any).duel.move(x), m); await expect.poll(async () => (await state(p))?.moves, { timeout: 1500 }).toBe(n); }).toPass({ timeout: 20_000 }); }
    await look(); writeFileSync(`${OUT}/duelpill--${v.id}.json`, JSON.stringify(seen, null, 1)); for (const p of [a, b]) await p.context().close();
  });
