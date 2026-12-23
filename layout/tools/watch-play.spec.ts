import { writeFileSync } from "node:fs";
import { expect, type Page } from "@playwright/test";
import { chatTyper, named, pickMode, pickMove, submitMove, test } from "../../e2e/helpers.ts";
import { SIX, THEME, viewportContext } from "./nine.ts";
/**
 * The 50 v 50 from its queue to its end page, signed in with chat on, and the end pages' scenes: pictures, and what lies over what
 * (the menu's edge, the power-ups and arrows, the labels' line, the coach line, words cut). STILLS_OUT, STILLS_SIZES, STILLS_THEME, STILLS_720.
 */
const OUT = process.env.STILLS_OUT!;
const ONLY = process.env.STILLS_SIZES?.split(",");
const SCENES = (process.env.WATCH_ENDS ?? "crowd-resigned,crowd-away,crowd-ranked,crowd-unranked,squads-out,squads").split(",");
test.describe.configure({ mode: "parallel" });
const phase = (p: Page) => p.evaluate(() => (window as any).match?.phase?.kind ?? "none").catch(() => "none");
const look = (page: Page) =>
  page.evaluate(() => {
    const r = (e: Element | null | undefined) => { if (!e) return null; const b = e.getBoundingClientRect(); return [Math.round(b.left * 10) / 10, Math.round(b.top * 10) / 10, Math.round(b.right * 10) / 10, Math.round(b.bottom * 10) / 10]; };
    const all = (s: string) => [...document.querySelectorAll<HTMLElement>(s)].filter((e) => e.getClientRects().length && getComputedStyle(e).visibility !== "hidden");
    const cut = all("button, .btn, h1, h2, p, .slot-idle, .slot-coach, .hud-row *, .opening-name, .vote-hint, .pod-step *, .left-line, .fd-queue *, .cf-stat *").filter((e) => e.childNodes.length && (e.textContent ?? "").trim() && getComputedStyle(e).overflowX !== "visible" && (e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 2)).slice(0, 10).map((e) => `${e.className}: ${(e.textContent ?? "").trim().slice(0, 50)}`);
    const dots = all(".history-nav .pu-dot").map(r), arrows = all(".history-nav > .nav-btn").map(r);
    return {
      menu: r(all(".gm-frame > .fd-side, .fd-side")[0]), page: r(all(".gm-main > .screen, .screen")[0]), right: r(all(".fd-right")[0]),
      powers: dots.length && arrows.length > 1 ? { left: dots[0]![0]! - arrows[0]![2]!, right: arrows[1]![0]! - dots.at(-1)![2]! } : null,
      labels: all(".screen.game > .hud-row .cf-stat > i").map((x) => [x.textContent, r(x)![1]]),
      coach: all(".slot-coach").map((e) => [e.textContent, r(e), e.scrollWidth > e.clientWidth || e.scrollHeight > e.clientHeight]),
      line: all(".board-area > .opening-name").map((e) => e.innerText), top: all(".hud-row").map((e) => e.innerText.replace(/\n/g, " ")),
      buttons: all(".actions .btn, .sq-out .fd-btn, .sq-results button").map((e) => [e.innerText, r(e)]), gear: r(all(".mm-more")[0]),
      sideways: document.documentElement.scrollWidth - innerWidth, cut,
    };
  });
for (const v of SIX.filter((s) => !ONLY || ONLY.includes(s.id))) {
  const out: Record<string, unknown> = {};
  const shoot = async (page: Page, name: string) => {
    await page.screenshot({ path: `${OUT}/${name}--${v.id}.png`, scale: "css" });
    out[name] = await look(page);
  };
  test(`ends on ${v.label}`, async ({ browser }) => {
    test.setTimeout(240_000);
    for (const id of SCENES) {
      const page = await (await viewportContext(browser, v)).newPage();
      await page.goto(`/?scene=${id}&theme=${THEME}`);
      await page.locator(id === "squads-out" ? ".sq-out .es-coin-strip" : ".es-head").waitFor({ timeout: 30_000 });
      await page.waitForTimeout(3500);
      await shoot(page, `p-${id}`);
      await page.context().close();
    }
    writeFileSync(`${OUT}/ends--${v.id}.json`, JSON.stringify(out, null, 1));
  });
  test(`fifty on ${v.label}`, async ({ browser }) => {
    test.setTimeout(420_000);
    const page = await (await viewportContext(browser, v)).newPage();
    await named(page, "Playthrough");
    await page.addInitScript((t) => localStorage.setItem("brc.theme", t), THEME);
    await page.goto(`/?nolanding&debug&pace=quick&pool=wp${Math.random().toString(36).slice(2, 8)}`);
    await chatTyper(page);
    await page.goto(`/?nolanding&debug&pace=quick&pool=wp${Math.random().toString(36).slice(2, 8)}`);
    await page.evaluate(() => localStorage.setItem("hunchess.crowdCoached", "0")); // (the first match's coach line, which the test helpers turn off)
    await pickMode(page, "50 v 50");
    await page.waitForTimeout(800);
    await shoot(page, "p-home");
    await page.getByRole("button", { name: "PLAY", exact: true }).click();
    await expect.poll(() => phase(page), { timeout: 30_000 }).toBe("lobby");
    await page.waitForTimeout(1500);
    const top = () => page.locator(".fd-seats").evaluate((e) => e.getBoundingClientRect().top);
    const before = await top();
    await shoot(page, "p-queue");
    await expect(page.locator(".fd-queue-rank")).toBeVisible({ timeout: 30_000 });
    out["seats moved"] = (await top()) - before;
    await shoot(page, "p-queue-unranked");
    await expect.poll(() => phase(page), { timeout: 40_000 }).toBe("vote");
    await page.waitForTimeout(1200);
    await shoot(page, "p-vote");
    // (Every line under the vote, as it's said.)
    await page.evaluate(() => { const w = window as any; w.__lines = []; const f = () => { const t = document.querySelector(".vote-hint")?.textContent; if (t && !w.__lines.includes(t)) w.__lines.push(t); requestAnimationFrame(f); }; f(); });
    await expect.poll(() => phase(page), { timeout: 90_000 }).toMatch(/^(play|watching)$/);
    out["vote lines"] = await page.evaluate(() => (window as any).__lines);
    const go = async (tag: string) => {
      const seen = new Set<string>();
      for (const end = Date.now() + 100_000; Date.now() < end && seen.size < 3; await page.waitForTimeout(80)) {
        const k = await phase(page);
        if (["play", "watching", "reveal"].includes(k) && !seen.has(k)) {
          seen.add(k);
          await page.waitForTimeout(500);
          if ((await phase(page)) === k) await shoot(page, `p-${tag}-${k}`);
          else seen.delete(k);
        }
        if (k === "play" && seen.has("play")) {
          const fen = await page.evaluate(() => (window as any).match.phase.board?.fen as string | undefined);
          // (A shuffled start can't be read by the picking helper: no pick there, and the match goes on.)
          if (fen) await (async () => submitMove(page, pickMove(fen, { byName: true }), fen))().catch(() => undefined);
        }
        if (k === "results") break;
      }
    };
    await go("first");
    // One a side left, as the page's own standings would say it (e2e/crowd-scoring.spec.ts does the same).
    await page.evaluate(() => {
      const m = (window as any).match, real = m.standings.bind(m);
      m.standings = () => { const all = real(), you = all.find((s: any) => s.isYou), them = all.find((s: any) => s.team !== you.team); const left = all.filter((s: any) => s === you || s === them); /* (Ranked anew, those left first, as the game does: a list drawn by rank is empty otherwise.) */ return [...left.map((s: any, i: number) => ({ ...s, rank: i + 1 })), ...all.filter((s: any) => !left.includes(s)).map((s: any, i: number) => ({ ...s, out: true, rank: i + 3 }))]; };
      m.emit();
    });
    await go("duel");
    await page.getByRole("button", { name: "Match options" }).first().click();
    await page.getByRole("dialog", { name: "Match options" }).getByRole("button", { name: /^Resign$/ }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: /Resign/ }).click();
    await expect.poll(() => phase(page), { timeout: 20_000 }).toBe("results");
    await page.waitForTimeout(4000);
    await shoot(page, "p-resigned");
    writeFileSync(`${OUT}/fifty--${v.id}.json`, JSON.stringify(out, null, 1));
  });
}
