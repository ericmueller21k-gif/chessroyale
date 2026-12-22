import { mkdirSync, writeFileSync } from "node:fs";
import { expect, type Page } from "@playwright/test";
import { test } from "../../e2e/helpers.ts";
import { SIX, THEME } from "./nine.ts";
import { account } from "./watch-account.ts";
/**
 * Leaving a ranked 1 v 1 between two signed-in players, from the side menu (each of its items that leaves; a phone has none) and the gear: the question in the vote, left open past both first moves, then Resign tapped.
 * What it says at each point, whether it's whole and its buttons free, and the page it lands on. duelleave--<from>--<size>.json and pictures. DL_FROM=side,gear.
 */
const OUT = process.env.STILLS_OUT!; mkdirSync(OUT, { recursive: true }); test.describe.configure({ mode: "parallel" });
const sees = (p: Page) => p.evaluate(() => { const d = [...document.querySelectorAll<HTMLElement>('[role="alertdialog"]')].filter((e) => e.getClientRects().length).at(-1); if (!d) return null; const b = d.getBoundingClientRect(); return { says: d.innerText.replace(/\s+/g, " "), box: [b.left, b.top, b.right, b.bottom].map(Math.round), out: b.left < 0 || b.top < 0 || b.right > innerWidth || b.bottom > innerHeight, cut: [...d.querySelectorAll<HTMLElement>("*")].filter((e) => e.scrollWidth > e.clientWidth + 1 && e.clientWidth && getComputedStyle(e).overflowX !== "visible").map((e) => e.innerText.slice(0, 30)), blocked: [...d.querySelectorAll("button")].filter((x) => { const q = x.getBoundingClientRect(), h = document.elementFromPoint(q.left + q.width / 2, q.top + q.height / 2); return !x.contains(h); }).map((x) => x.innerText) }; });
const state = (p: Page) => p.evaluate(() => { const s = (window as any).duel?.snapshot?.(); return s ? { phase: s.phase, moves: s.moves.length, you: s.you, end: s.end } : null; }).catch(() => null);
for (const from of (process.env.DL_FROM ?? "side,gear").split(","))
  for (const v of SIX.filter((s) => (!process.env.STILLS_SIZES || process.env.STILLS_SIZES.split(",").includes(s.id)) && (from === "gear" || s.width > 900)))
    test(`leaving a 1 v 1 by the ${from} on ${v.label} (${THEME})`, async ({ browser }) => {
      test.setTimeout(240_000); const a = await account(browser, v), b = await account(browser, SIX.find((s) => s.width === 1366)!), out: any = { errors: [] }, pool = `w${Math.random().toString(36).slice(2, 9)}`; a.on("pageerror", (e) => out.errors.push(e.message));
      const shot = (n: string) => a.screenshot({ path: `${OUT}/${from}-${n}--${v.id}.png` });
      for (const p of [a, b]) { await p.goto(`/1v1?nolanding&debug&pool=${pool}`); await p.waitForTimeout(500); }
      for (const p of [a, b]) await expect.poll(async () => { const s = await state(p); return s && !s.end ? s.phase : null; }, { timeout: 60_000 }).toMatch(/^(vote|overlay|play)$/);
      const open = async () => {
        if (from === "gear") { await a.getByRole("button", { name: "Match options" }).click(); const d = a.getByRole("dialog", { name: "Match options" }); await d.waitFor(); await d.getByRole("button", { name: /Leave|Resign/ }).click(); }
        else { const nav = a.getByRole("navigation", { name: "Menu" }); out.items ??= await nav.getByRole("button").allInnerTexts(); await a.screenshot({ path: `${OUT}/${from}-0-before--${v.id}.png` }); await nav.getByRole("button", { name: "Settings" }).click(); }
      };
      await open(); await a.waitForTimeout(500); out.vote = { ...(await state(a)), ...(await sees(a)) }; await shot("1-vote");
      const [w, k] = (await state(a))!.you === "w" ? [a, b] : [b, a];
      for (const p of [w, k]) await expect(p.locator(".dv-status")).toContainText(/first move/, { timeout: 40_000 });
      for (const [p, m, n] of [[w, "e2e4", 1], [k, "e7e5", 2]] as const) { await expect(async () => { if ((await state(p))!.moves < n) await p.evaluate((x) => (window as any).duel.move(x), m); await expect.poll(async () => (await state(p))?.moves, { timeout: 1500 }).toBe(n); }).toPass({ timeout: 20_000 }); for (const q of [a, b]) await expect.poll(async () => (await state(q))?.moves).toBe(n); }
      await a.waitForTimeout(400); out.played = { ...(await state(a)), ...(await sees(a)) }; await shot("2-played");
      // (More moves: resigning late costs less.)
      for (const [i, m] of ["g1f3", "b8c6", "f1c4", "f8c5", "d2d3", "d7d6", "b1c3", "g8f6", "c1g5", "c8g4", "h2h3", "g4h5", "a2a3", "a7a6", "b2b4", "c5a7", "c4a2", "h7h6", "g5h4", "g7g5", "h4g3", "h8g8"].entries()) { await (i % 2 ? k : w).evaluate((x) => (window as any).duel.move(x), m); await expect.poll(async () => (await state(i % 2 ? w : k))?.moves).toBe(i + 3); }
      await a.waitForTimeout(400); out.late = { ...(await state(a)), ...(await sees(a)) }; await shot("3-late");
      await a.getByRole("alertdialog").getByRole("button", { name: /Resign|Leave/ }).click(); await a.waitForTimeout(3500); out.after = { ...(await state(a)), path: await a.evaluate(() => location.pathname), ask: await sees(a), root: await a.evaluate(() => document.querySelector(".fd-root")?.className ?? null), text: (await a.evaluate(() => document.body.innerText)).replace(/\s+/g, " ").slice(0, 200) }; await shot("4-after"); out.other = (await b.evaluate(() => document.body.innerText)).match(/[^\n]*resigned[^\n]*/)?.[0] ?? null;
      writeFileSync(`${OUT}/duelleave--${from}--${v.id}.json`, JSON.stringify(out, null, 1)); for (const p of [a, b]) await p.context().close();
    });
