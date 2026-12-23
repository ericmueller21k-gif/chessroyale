import { writeFileSync } from "node:fs";
import { expect } from "@playwright/test";
import { pausedLine } from "@chessroyale/core";
import { asSignedIn, test } from "../../e2e/helpers.ts";
import { SIX, THEME } from "./nine.ts";
import { account } from "./watch-account.ts";
import { only, OUT, shooter } from "./shots.ts";
/**
 * Auto chess's start and its game against a person (two real players on the local server; the other one's name has 16 letters): choosing, searching, refused, found, found with
 * Back lit; the meeting with chat, buying, the opponent's profile over the game, the leave question, "Reconnecting…", the fight, the result, "Waiting…", "Tap anything…", the other
 * player away, both ends, and "That game has ended.". `moved`: anything of the start's stage that isn't where it was at the first step. acstart--<size>--<theme>.json and shots-ac--<size>.json.
 */
test.describe.configure({ mode: "parallel" });
for (const v of only(SIX))
  test(`auto chess against a person on ${v.label} (${THEME})`, async ({ browser }) => {
    test.setTimeout(9 * 60_000);
    const page = await account(browser, v), { shoot, step, errors, save } = shooter(page, v, "ac"), other = await browser.newContext(), bob = await other.newPage(), facts: Record<string, unknown> = {};
    await asSignedIn(bob, "bob"); await bob.goto("/?nolanding"); expect((await bob.request.patch("/api/me", { data: { name: "QueensideCastler" } })).status()).toBe(200);
    const start = `/autochess?start&quick=1&pool=ac-${Date.now().toString(36)}${v.width}`, btn = (p: typeof page, name: string) => p.locator(".dv-wait-row").getByRole("button", { name }), root = page.locator(".ac-root"), them = page.locator(".dv-st-them");
    let hold = true, release = () => {}, cut = () => {}, down = false;
    await bob.routeWebSocket(/\/api\/autochess\/game\//, (ws) => { const s = ws.connectToServer(); ws.onMessage((m) => { if (hold) release = () => s.send(m); else s.send(m); }); });
    await page.routeWebSocket(/\/api\/autochess\/game\//, (ws) => { if (down) return void ws.close({ code: 1011 }); ws.connectToServer(); cut = () => void ws.close({ code: 4000, reason: "Game closed" }); drop = () => void ws.close({ code: 1011 }); });
    let drop = () => {};
    // Where everything of the start's stage is, and its lines: each step against the first.
    let first: Record<string, string> | null = null;
    const places = async (n: string) => {
      const now = await page.evaluate(() => { const o: Record<string, string> = {}; document.querySelectorAll<HTMLElement>(".dv-st-head, .dv-st-spot, .dv-st-id, .dv-pz, .dv-wait-row .btn").forEach((e, i) => { const b = e.getBoundingClientRect(); o[`${i}.${e.className.split(" ").slice(0, 2).join(".")}`] = [b.left, b.top, b.right, b.bottom].map(Math.round).join(); }); return o; });
      first ??= now; const moved = Object.entries(now).filter(([k, b]) => first![k] !== b).map(([k, b]) => `${k}: ${first![k]} > ${b}`);
      const note = await page.evaluate(() => { const e = document.querySelector<HTMLElement>(".ac-start-note"); if (!e) return null; const r = document.createRange(); r.selectNodeContents(e); const q = r.getBoundingClientRect(), pz = document.querySelector(".dv-pz")!.getBoundingClientRect(); return { text: e.innerText, font: getComputedStyle(e).fontSize, box: [q.left, q.top, q.right, q.bottom].map(Math.round).join(), puzzle: [pz.left, pz.top, pz.right, pz.bottom].map(Math.round).join() }; });
      facts[n] = { moved, note }; await shoot(`ac-${n}`);
    };
    // The game's names, short message and card: each against what is around it.
    const game = async (n: string) => {
      facts[n] = await page.evaluate(() => { const t = (q: string) => [...document.querySelectorAll<HTMLElement>(q)].filter((e) => e.checkVisibility({ opacityProperty: true })).map((e) => { const r = document.createRange(); r.selectNodeContents(e); const w = r.getBoundingClientRect(), b = e.getBoundingClientRect(), R = (x: DOMRect) => [x.left, x.top, x.right, x.bottom].map(Math.round).join(); return `${e.innerText.replace(/\s+/g, " ").slice(0, 90)} | ${getComputedStyle(e).fontSize} | box ${R(b)} | words ${R(w)}${w.right > b.right + 1 || w.bottom > b.bottom + 1.5 || w.left < b.left - 1 || w.top < b.top - 1.5 ? " | PAST ITS BOX" : ""}`; });
        const r = document.querySelector<HTMLElement>(".ac-root"); return { phase: r?.dataset.phase, round: r?.dataset.round, names: t(".ac-opp .ac-name, .ac-me .ac-name"), msg: t(".ac-msg"), card: t(".ac-card-head, .ac-card p, .ac-go"), say: t(".ac-say"), chat: t(".ac-chat"), board: (() => { const b = document.querySelector(".ac-board")?.getBoundingClientRect(); return b && [b.left, b.top, b.right, b.bottom].map(Math.round).join(); })() }; });
      await shoot(`ac-${n}`);
    };
    const phase = (re: RegExp, ms = 60_000) => page.waitForFunction((s) => new RegExp(s).test(document.querySelector<HTMLElement>(".ac-root")?.dataset.phase ?? ""), re.source, { timeout: ms, polling: "raf" }), round = (n: number) => expect(root).toHaveAttribute("data-round", String(n), { timeout: 60_000 });
    // (What the stage says over time, on both pages.)
    const lines = (p: typeof page) => p.evaluate(() => { const w = window as any; w.__said = []; const t0 = performance.now(); setInterval(() => { const s = document.querySelector<HTMLElement>(".dv-st-them .dv-st-finding")?.innerText ?? document.querySelector<HTMLElement>(".ac-root")?.dataset.phase ?? "-"; if (w.__said.at(-1)?.[1] !== s) w.__said.push([Math.round(performance.now() - t0), s]); }, 30); });
    await step("start", async () => {
      await Promise.all([page.goto(start), bob.goto(start)]); await lines(page); await lines(bob); await expect(them).toContainText("Opponent"); await expect(page.locator(".dv-pz[data-puzzle]")).toBeVisible(); await page.waitForTimeout(900); await places("1-choose");
      await btn(page, "Find a player").click(); await expect(them).toContainText("Finding opponent…"); await page.waitForTimeout(1300); await places("2-searching");
      await btn(page, "Cancel").click(); await page.waitForTimeout(3000); await page.route("**/api/autochess/play*", (r) => r.fulfill({ status: 503, json: { message: pausedLine("autochess"), paused: "autochess" } }));
      await btn(page, "Find a player").click(); await expect(them).toContainText(pausedLine("autochess")); await page.waitForTimeout(500); await places("3-refused"); await page.unroute("**/api/autochess/play*");
      await btn(page, "Find a player").click(); await btn(bob, "Find a player").click(); await expect(them).toContainText("Opponent found…", { timeout: 40_000 }); await page.waitForTimeout(400); await places("4-found");
      await expect(btn(page, "Back")).toBeEnabled({ timeout: 10_000 }); await page.waitForTimeout(300); await places("5-found-back"); hold = false; release();
    });
    await step("game", async () => {
      await expect(root).toBeVisible({ timeout: 30_000 }); await page.waitForTimeout(700); facts.said = { mine: await page.evaluate(() => (window as any).__said), theirs: await bob.evaluate(() => (window as any).__said) }; await bob.locator(".ac-chat").first().click({ timeout: 1500 }).catch(() => null); await page.waitForTimeout(250); await game("6-meet");
      await phase(/buy/); await page.waitForTimeout(1200); for (let i = 0; i < 2; i++) await page.locator(".ac-buy:not(.off)").first().click({ timeout: 1200 }).catch(() => null); await bob.locator(".ac-buy:not(.off)").first().click({ timeout: 1200 }).catch(() => null); await page.waitForTimeout(500); await game("7-buy");
      await phase(/fight/); await page.waitForTimeout(150); await game("8-fight"); await phase(/result/); await page.waitForTimeout(700); await game("9-result");
      await page.getByRole("button", { name: "Next round" }).click({ timeout: 4000 }); await expect(page.getByRole("button", { name: "Waiting…" })).toBeVisible({ timeout: 4000 }); await page.waitForTimeout(300); await game("10-waiting");
      await bob.getByRole("button", { name: "Next round" }).click({ timeout: 4000 }).catch(() => null); await round(2); await phase(/buy/);
    });
    await step("profile", async () => { await page.locator(".ac-opp .ac-name").click(); await expect(page.locator(".fd-overlay")).toBeVisible(); await page.waitForTimeout(900); await shoot("ac-11-profile"); await page.locator(".fd-overlay").getByRole("button", { name: /Back/ }).first().click(); await expect(page.locator(".fd-overlay")).toHaveCount(0); });
    await step("leave", async () => { await page.locator(".ac-head button").first().click(); await page.waitForTimeout(400); await shoot("ac-12-settings"); await page.getByRole("button", { name: "Leave", exact: true }).first().click(); await expect(page.getByText("Leave this game?")).toBeVisible(); await page.waitForTimeout(400); await shoot("ac-13-leave"); await page.keyboard.press("Escape"); await page.waitForTimeout(300); await page.keyboard.press("Escape"); await page.waitForTimeout(300); if (await page.getByText("Leave this game?").count()) await page.getByRole("button", { name: /Stay|Cancel|Keep/ }).last().click(); });
    await step("reconnect", async () => { down = true; drop(); await expect(page.locator(".ac-msg")).toContainText("Reconnecting…", { timeout: 15_000 }); await page.waitForTimeout(300); await game("14-reconnecting"); down = false; await expect(page.locator(".ac-msg", { hasText: "Reconnecting" })).toHaveCount(0, { timeout: 40_000 }); });
    // (Left alone for two rounds; the pictures touch nothing.)
    await step("idle", async () => { await bob.evaluate(() => void setInterval(() => dispatchEvent(new PointerEvent("pointerdown", { bubbles: true })), 1500)); await expect(page.locator(".ac-msg")).toContainText("Tap anything to stay in the game.", { timeout: 150_000 }); await page.waitForTimeout(300); await game("15-tap-anything"); await page.evaluate(() => void dispatchEvent(new PointerEvent("pointerdown", { bubbles: true }))); });
    await step("away", async () => { await bob.goto("about:blank"); await expect(page.locator(".ac-msg")).toContainText("is away and loses in", { timeout: 40_000 }); await page.waitForTimeout(300); await game("16-away"); for (const t0 = Date.now(); Date.now() - t0 < 110_000 && !(await page.getByRole("button", { name: "Play again" }).count()); ) { await page.evaluate(() => void dispatchEvent(new PointerEvent("pointerdown", { bubbles: true }))); await page.waitForTimeout(3000); } await page.waitForTimeout(600); await game("17-away-end"); });
    await step("left", async () => {
      hold = false; await bob.goto(start); await page.goto(start); await btn(page, "Find a player").click(); await btn(bob, "Find a player").click(); await phase(/buy/); await bob.locator(".ac-head button").first().click(); await bob.getByRole("button", { name: "Leave", exact: true }).first().click(); await bob.getByRole("button", { name: "Leave", exact: true }).last().click();
      await expect(page.locator(".ac-card")).toContainText("left.", { timeout: 20_000 }); await page.waitForTimeout(600); await game("18-left-end"); await bob.goto(start); await page.goto(start); await btn(page, "Find a player").click(); await btn(bob, "Find a player").click(); await phase(/buy/); cut(); await expect(them).toContainText("That game has ended."); await page.waitForTimeout(900); await places("19-ended");
    });
    save(); writeFileSync(`${OUT}/acstart--${v.id}--${THEME}.json`, JSON.stringify({ facts, errors }, null, 1)); await page.context().close(); await other.close();
  });
