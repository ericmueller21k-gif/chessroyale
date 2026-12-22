import { mkdirSync, writeFileSync } from "node:fs";
import { expect, type Locator } from "@playwright/test";
import { asAdmin, keepMazeRun, pickMove, settled, submitMove, test } from "../../e2e/helpers.ts";
import { SIX, THEME } from "./nine.ts";
import { account } from "./watch-account.ts";
/**
 * Over the maze, "You have a game in progress", "Forfeit your game in progress?" and "Leave the dungeon?" with Back, the back gesture and Escape, signed in with friends and chat showing: every frame, how
 * many questions are up and where the maze and its bars are. twoq--<size>.json: `most` questions at once in each step, `moved` what changed place while one came or went, and each question's own look.
 */
const OUT = process.env.STILLS_OUT!, ONLY = (process.env.STILLS_SIZES ?? "small-phone-360x640,tablet-across-1024x768,eric-laptop-1536x730").split(",");
mkdirSync(OUT, { recursive: true });
test.describe.configure({ mode: "parallel" });
const RUN = { at: { c: 17, r: 7 }, beaten: [], tokens: { pawn: null, knight: null, bishop: null, rook: null, queen: null }, roll: "queen", lives: 1, fight: null, opened: [], golden: false, seen: "1".repeat(21 * 48), done: false };
const recorder = () => {
  const w = window as any; w.__rec = [];
  const R = (e: Element | null) => { if (!e || !e.getClientRects().length) return null; const r = e.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom].map(Math.round); };
  const f = () => {
    const tile = (c: number, r: number) => { try { const t = w.__dungeonTile(c, r); return t && [Math.round(t.x), Math.round(t.y)]; } catch { return null; } };
    const dialogs = [...document.querySelectorAll<HTMLElement>("[role=alertdialog]")].filter((e) => e.getClientRects().length && getComputedStyle(e).visibility !== "hidden");
    const now = { n: dialogs.map((e) => (e.getAttribute("aria-label") ?? e.innerText.slice(0, 24))), maze: { a: tile(17, 9), b: tile(17, 7), root: R(document.querySelector(".dt-root")), canvas: R(document.querySelector(".dt-root canvas")), top: R(document.querySelector(".dt-top")), line: R(document.querySelector("[data-testid=dt-line]")), tokens: R(document.querySelector("[data-piece]")), side: R(document.querySelector(".fd-side")), right: R(document.querySelector(".fd-right")) } };
    const k = JSON.stringify(now), l = w.__rec.at(-1);
    if (!l || l.k !== k) w.__rec.push({ t: Math.round(performance.now()), k, ...now });
    requestAnimationFrame(f);
  };
  requestAnimationFrame(f);
};
const look = () => {
  const d = [...document.querySelectorAll<HTMLElement>("[role=alertdialog]")].filter((e) => e.getClientRects().length).at(-1); if (!d) return null;
  const r = d.getBoundingClientRect(), bad: string[] = [];
  if (r.left < 8 || r.top < 8 || r.right > innerWidth - 8 || r.bottom > innerHeight - 8) bad.push("not whole in the window");
  for (const b of d.querySelectorAll<HTMLElement>("button")) { const q = b.getBoundingClientRect(), hit = document.elementFromPoint(q.left + q.width / 2, q.top + q.height / 2); if (!hit || !b.contains(hit)) bad.push(`"${b.innerText}" is under ${hit?.className}`); if (b.scrollWidth > b.clientWidth + 1) bad.push(`"${b.innerText}" is cut`); }
  if (document.querySelector(".boss-wipe")) bad.push("the fight's black is up");
  return { says: d.innerText.replace(/\s+/g, " ").trim(), box: [r.left, r.top, r.right, r.bottom].map(Math.round), bad };
};
for (const v of SIX.filter((s) => ONLY.includes(s.id)))
  test(`two questions on ${v.label} (${THEME})`, async ({ browser }) => {
    test.setTimeout(280_000);
    const page = await account(browser, v), out: Record<string, any> = { errors: [], steps: {} };
    await asAdmin(page); await page.addInitScript(recorder);
    const save = () => writeFileSync(`${OUT}/twoq--${v.id}.json`, JSON.stringify(out, null, 1));
    const maze = async () => { await page.goto("/dungeon-tokens?debug"); await expect(page.locator(".dt-root")).toHaveAttribute("data-drawn", "1", { timeout: 40_000 }); await expect(page.locator(".dt-cover")).toHaveCount(0, { timeout: 20_000 }); await page.waitForTimeout(700); };
    const tap = async () => { const root = page.locator(".dt-root"); await page.locator('[data-piece="queen"]').click(); await expect(root).toHaveAttribute("data-stage", "picked"); const at = await settled(page, () => page.evaluate(() => (window as any).__dungeonTile(17, 9) as { x: number; y: number })); await page.mouse.click(at.x, at.y); };
    /** Does it, waits, and reads every frame since: how many questions at once, and what moved between the first frame and any after. */
    const step = async (n: string, run: () => Promise<unknown>, up: Locator | null, quiet = 900) => {
      await page.evaluate(() => { const w = window as any; w.__rec = w.__rec.slice(-1); });
      try { await run(); if (up) await expect(up).toBeVisible({ timeout: 20_000 }); await page.waitForTimeout(quiet); if (!up) await expect(page.getByRole("alertdialog")).toHaveCount(0); } catch (e) { out.errors.push(`${n}: ${String(e).slice(0, 200)}`); }
      const rec = (await page.evaluate(() => (window as any).__rec)) as { n: string[]; maze: Record<string, unknown> }[], moved: Record<string, string[]> = {};
      for (const k of Object.keys(rec[0]!.maze)) { const all = [...new Set(rec.map((r) => JSON.stringify(r.maze[k])))]; if (all.length > 1) moved[k] = all.slice(0, 5); }
      out.steps[n] = { most: Math.max(...rec.map((r) => r.n.length)), up: [...new Set(rec.map((r) => r.n.join(" + ")))], moved, look: await page.evaluate(look), at: new URL(page.url()).pathname, line: await page.getByTestId("dt-line").innerText({ timeout: 500 }).catch(() => null) };
      await page.screenshot({ path: `${OUT}/${n}--${v.id}.png`, scale: "css" }); save();
    };
    await keepMazeRun(page, { ...RUN, fight: { minion: "jingle", from: { c: 17, r: 7 }, at: { c: 17, r: 9 }, piece: "queen" } } as any, { onServer: true });
    await page.goto("/dungeon-tokens?debug");
    await expect.poll(() => page.evaluate(() => (window as any).match?.phase?.kind ?? null), { timeout: 60_000 }).toBe("play");
    const t = await page.evaluate(() => ({ fen: (window as any).match.phase.board.fen as string, allowed: ((window as any).match.runner.crowdAllowed() ?? null) as string[] | null }));
    await submitMove(page, pickMove(t.fen, { allowed: t.allowed }), t.fen);
    await expect.poll(() => page.evaluate(() => localStorage.getItem("brc.soloKept") !== null), { timeout: 30_000 }).toBe(true);
    const kept = await page.evaluate(() => localStorage.getItem("brc.soloKept")!);
    const card = page.getByTestId("game-in-progress"), ask = page.getByRole("alertdialog", { name: "Forfeit your game in progress?" }), leave = page.getByRole("alertdialog", { name: "Leave the dungeon?" }), back = page.locator(".dt-top").getByRole("button", { name: "Back", exact: true });
    // The same fight kept: its card over the maze.
    await page.goto("/?debug"); await page.evaluate((k) => localStorage.setItem("brc.soloKept", k), kept); await maze(); await expect(card).toBeVisible({ timeout: 30_000 });
    await step("card", async () => undefined, card); await step("card-gesture", () => page.goBack(), card); await step("card-gesture-2", () => page.goBack(), card); await step("card-escape", () => page.keyboard.press("Escape"), card);
    // Another minion's: the question as you walk in.
    await page.goto("/?debug"); await keepMazeRun(page, RUN as any, { onServer: true }); await page.evaluate(() => localStorage.removeItem("brc.soloKept")); await maze();
    await page.evaluate((k) => localStorage.setItem("brc.soloKept", k), kept.replace('"minion":"jingle"', '"minion":"tinsel"'));
    for (const [n, away] of [["gesture", () => page.goBack()], ["escape", () => page.keyboard.press("Escape")], ["cancel", () => ask.getByRole("button", { name: "Cancel" }).click()]] as const) {
      await step(`ask-${n}`, tap, ask); await page.evaluate(() => ((window as any).__rec = (window as any).__rec.slice(-1))); await step(`ask-${n}-after`, away, null);
    }
    // "Leave the dungeon?" on the walk to him; Stay brings the question; then the gesture twice.
    await step("walk-back", async () => { await tap(); await back.click(); }, leave, 2500); await step("walk-stay", () => leave.getByRole("button", { name: "Stay", exact: true }).click(), ask); await step("walk-stay-gesture", () => page.goBack(), null); await step("gesture-leaves", () => page.goBack(), leave); await step("leave-escape", () => page.keyboard.press("Escape"), null); await step("back-button", () => back.click(), leave);
    save(); console.log("Q", v.id, JSON.stringify(out.errors)); await page.context().close();
  });
