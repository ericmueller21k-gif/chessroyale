import { mkdirSync, writeFileSync } from "node:fs";
import { expect, type Page } from "@playwright/test";
import { asAdmin, asSignedIn, keepMazeRun, pickMove, submitMove, test } from "../../e2e/helpers.ts";
import { SIX, THEME, viewportContext } from "./nine.ts";
/**
 * Over the Holiday Dungeon's maze, as you walk into a minion while another game is kept: "Forfeit your game in progress?", the kept fight's card, and "Leave the dungeon?":
 * whole in the window, centered, no word cut, no last line of one word, its buttons on top, no black behind; and resized or turned while open. STILLS_OUT, STILLS_SIZES, STILLS_THEME; FF_MOVES=12 for a game that counts as a loss.
 * forfeit--<size>.json; pictures question, card, leave, turned.
 */
const OUT = process.env.STILLS_OUT!;
mkdirSync(OUT, { recursive: true });
test.describe.configure({ mode: "parallel" });
const RUN = { at: { c: 17, r: 7 }, beaten: [], tokens: { pawn: null, knight: null, bishop: null, rook: null, queen: null }, roll: "queen", lives: 1, fight: null, opened: [], golden: false, seen: "1".repeat(21 * 48), done: false };
const look = (sel: string) => {
  const d = [...document.querySelectorAll<HTMLElement>(sel)].find((e) => e.getClientRects().length); if (!d) return null;
  const r = d.getBoundingClientRect(), W = document.documentElement.clientWidth, H = innerHeight, bad: string[] = [];
  if (r.left < 8 || r.top < 8 || r.right > W - 8 || r.bottom > H - 8) bad.push("not whole in the window");
  if (d.scrollHeight > d.clientHeight + 1 || d.scrollWidth > d.clientWidth + 1) bad.push("scrolls inside");
  if (Math.abs(r.left + r.right - W) > 4) bad.push(`off center by ${Math.round((r.left + r.right - W) / 2)}`);
  for (const b of d.querySelectorAll<HTMLElement>("button")) { const q = b.getBoundingClientRect(), hit = document.elementFromPoint(q.left + q.width / 2, q.top + q.height / 2); if (!hit || !b.contains(hit)) bad.push(`"${b.innerText}" is under ${hit?.className}`); if (q.height < 36) bad.push(`"${b.innerText}" is ${Math.round(q.height)} px tall`); if (b.scrollWidth > b.clientWidth + 1) bad.push(`"${b.innerText}" is cut`); }
  const lasts: string[] = [];
  for (const e of d.querySelectorAll<HTMLElement>("p, span, h2, strong")) { const t = e.childNodes.length && [...e.childNodes].reverse().find((n) => n.nodeType === 3 && n.textContent!.trim().includes(" ")) as Text; if (!t) continue; const g = document.createRange(), top = (i: number) => (g.setStart(t, i), g.setEnd(t, i + 1), g.getBoundingClientRect().top); let i = t.length - 1; const end = top(i); while (i > 0 && Math.abs(top(i - 1) - end) < 4) i--; const last = t.data.slice(i).trim(); lasts.push(last); if (i > 0 && !last.includes(" ")) bad.push(`last line is "${last}" alone`); }
  if (document.querySelector(".boss-wipe")) bad.push("the fight's black is up");
  return { says: d.innerText.replace(/\s+/g, " ").trim(), box: [r.left, r.top, r.right, r.bottom].map(Math.round), lasts, bad };
};
for (const v of SIX.filter((s) => !process.env.STILLS_SIZES || process.env.STILLS_SIZES.split(",").includes(s.id)))
  test(`the forfeit question on ${v.label} (${THEME})`, async ({ browser }) => {
    test.setTimeout(150_000);
    const page = await (await viewportContext(browser, v)).newPage(), out: Record<string, unknown> = {};
    page.setDefaultTimeout(15_000);
    await page.addInitScript((t) => localStorage.setItem("brc.theme", t), THEME);
    await page.goto("/?nolanding"); await asSignedIn(page, `ff${THEME[0]}${v.width}`); await asAdmin(page);
    // (A real minion's fight with one move of yours, for the kept game.)
    await keepMazeRun(page, { ...RUN, fight: { minion: "jingle", from: { c: 17, r: 7 }, at: { c: 17, r: 9 }, piece: "queen" } } as any, { onServer: true });
    await page.goto("/dungeon-tokens?debug");
    await expect.poll(() => page.evaluate(() => (window as any).match?.phase?.kind ?? null), { timeout: 60_000 }).toBe("play");
    const t = await page.evaluate(() => ({ fen: (window as any).match.phase.board.fen as string, allowed: ((window as any).match.runner.crowdAllowed() ?? null) as string[] | null }));
    await submitMove(page, pickMove(t.fen, { allowed: t.allowed }), t.fen);
    await expect.poll(() => page.evaluate(() => localStorage.getItem("brc.soloKept") !== null), { timeout: 30_000 }).toBe(true);
    const kept = await page.evaluate((n) => { const k = JSON.parse(localStorage.getItem("brc.soloKept")!); if (n > 1) k.kept.moves = Array.from({ length: n }, () => k.kept.moves[0]); return JSON.stringify(k); }, Number(process.env.FF_MOVES ?? 1));
    const maze = async () => { await page.goto("/?debug"); await page.evaluate(() => localStorage.removeItem("brc.soloKept")); await keepMazeRun(page, RUN as any, { onServer: true }); await page.goto("/dungeon-tokens?debug"); await expect(page.locator(".dt-root")).toHaveAttribute("data-drawn", "1", { timeout: 30_000 }); await expect(page.locator(".dt-cover")).toHaveCount(0, { timeout: 15_000 }); };
    const walkIn = async (minion: string) => {
      await page.evaluate((k) => localStorage.setItem("brc.soloKept", k), kept.replace('"minion":"jingle"', `"minion":"${minion}"`));
      await page.locator('[data-piece="queen"]').click(); await expect(page.locator(".dt-root")).toHaveAttribute("data-stage", "picked"); await page.waitForTimeout(500);
      const at = await page.evaluate(() => (window as any).__dungeonTile(17, 9) as { x: number; y: number }); await page.mouse.click(at.x, at.y);
    };
    const shoot = async (n: string, sel: string) => { out[n] = await page.evaluate(look, sel); await page.screenshot({ path: `${OUT}/${n}--${v.id}.png`, scale: "css" }); };
    await maze(); await walkIn("tinsel");
    const ask = page.getByRole("alertdialog", { name: "Forfeit your game in progress?" });
    await ask.waitFor({ timeout: 30_000 }); await page.waitForTimeout(500); await shoot("question", ".mm-confirm");
    // (A computer's window made small and big again; a tablet or a phone turned and back.)
    for (const [w, h] of v.width >= 900 && !v.id.startsWith("tablet") ? [[900, 700], [390, 844], [v.width, v.height]] : v.id.startsWith("tablet") ? [[v.height, v.width], [v.width, v.height]] : [[v.width, v.height - 90], [v.width, v.height]]) { await page.setViewportSize({ width: w!, height: h! }); await page.waitForTimeout(600); await shoot(`turned-${w}x${h}`, ".mm-confirm"); }
    await ask.getByRole("button", { name: "Cancel" }).click(); await expect(ask).toHaveCount(0); out.after = await page.getByTestId("dt-line").innerText().catch(() => null);
    await page.waitForTimeout(600); await walkIn("jingle"); await page.getByTestId("game-in-progress").waitFor({ timeout: 30_000 }); await page.waitForTimeout(500); await shoot("card", ".gp-card");
    await page.getByTestId("game-in-progress").getByRole("button", { name: "Forfeit" }).click(); await page.waitForTimeout(400);
    writeFileSync(`${OUT}/forfeit--${v.id}.json`, JSON.stringify(out, null, 1));
    // ("Leave the dungeon?" asks once the maze was entered from the town: watch-dungeon opens it that way. Here its card alone, by the browser's Back.)
    await page.goto("/town"); await page.waitForTimeout(3000); await page.evaluate(() => { history.pushState(null, "", "/dungeon-tokens"); dispatchEvent(new PopStateEvent("popstate")); }); await page.waitForTimeout(2500); await page.getByRole("button", { name: "Back", exact: true }).first().click().catch(() => null); const up = await page.locator(".town-leave").waitFor({ timeout: 4000 }).then(() => true, () => false); if (!up) { out.leave = "not opened"; writeFileSync(`${OUT}/forfeit--${v.id}.json`, JSON.stringify(out, null, 1)); return void (await page.context().close()); } await page.waitForTimeout(500); await shoot("leave", ".town-leave");
    writeFileSync(`${OUT}/forfeit--${v.id}.json`, JSON.stringify(out, null, 1));
    await page.context().close();
  });
