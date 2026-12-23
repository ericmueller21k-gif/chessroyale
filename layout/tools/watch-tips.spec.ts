import { mkdirSync, writeFileSync } from "node:fs";
import { expect, type Page } from "@playwright/test";
import { Chess } from "chess.js";
import { SQUADS_LOBBY } from "../../packages/core/src/index.ts";
import { BOARD_SEL, named, pickMove, test } from "../../e2e/helpers.ts";
import { only } from "./shots.ts";
import { SIX, THEME, viewportContext } from "./nine.ts";
/** Squads' three first-time tips in the Relay, with the big board jumping to your next one while the last is up (the jump is held until then): each tip's card and ring, before and after the jump. tips--<size>.json and tip-<step>--<size>.png. STILLS_OUT, STILLS_SIZES, STILLS_THEME. */
const OUT = process.env.STILLS_OUT!; mkdirSync(OUT, { recursive: true });
test.describe.configure({ mode: "parallel" });
const read = (page: Page) => page.evaluate(() => {
  const at = (q: string) => { const e = [...document.querySelectorAll<HTMLElement>(q)].find((x) => x.getClientRects().length); if (!e) return null; const r = e.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom].map(Math.round); };
  const card = document.querySelector<HTMLElement>(".cm"), cut = [...document.querySelectorAll<HTMLElement>(".cm *")].filter((e) => e.innerText?.trim() && (e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 2) && getComputedStyle(e).overflow !== "visible").map((e) => e.innerText.slice(0, 30));
  return { mark: card?.dataset.mark ?? null, text: card?.innerText.replace(/\n+/g, " | ") ?? null, all: at(".cm"), box: at(".cm-box"), ring: at(".cm-ring"), ok: at(".cm-ok"), ours: at(".sq-match.ours"), ticked: document.querySelector<HTMLInputElement>(".cm input[type=checkbox]")?.checked ?? null, board: document.querySelector(".board-area .sq-board-no")?.textContent ?? null, cut, win: [innerWidth, innerHeight] };
});
for (const v of only(SIX))
  test(`Squads' tips on ${v.label} (${THEME})`, async ({ browser }) => {
    test.setTimeout(4 * 60_000); const page = await (await viewportContext(browser, v)).newPage(), out: Record<string, unknown> = {}, errors: string[] = []; page.on("pageerror", (e) => errors.push(e.message));
    await named(page, "Tess"); await page.goto("/squads/test/relay?nolanding&debug&coach&clock=120,0,3,0,60&seat=white&mode=classic");
    const skip = page.getByRole("button", { name: "Skip votes" }); await expect(skip).toBeVisible({ timeout: 40_000 }); await skip.click();
    const step = async (n: string) => { await page.waitForTimeout(500); out[n] = await read(page); await page.screenshot({ path: `${OUT}/tip-${n}--${v.id}.png`, scale: "css" }); };
    const seen = () => page.evaluate(() => { const s = (window as any).squads, m = s ? [...s.matches.values()].find((x: any) => x.sides.some((sd: any) => sd.seats.includes(s.myId))) as any : null, d = m?.state === "half" ? m.current?.duties.find((x: any) => x.players.includes(s.myId)) : null; return { fen: d ? (m.boards[d.board].fen as string) : null, mine: m ? (m.visible[s.myId] ?? null) : null }; });
    let fen = ""; await expect.poll(async () => { const s = await seen(); fen = s.fen ?? ""; return !!s.fen && !s.mine; }, { timeout: 120_000, intervals: [100] }).toBe(true); await page.waitForTimeout(400);
    // (The jump's timer, SQUADS_LOBBY.watching.jumpAfterMs, is held until the last tip is up.)
    await page.evaluate((ms) => { const w = window as any, later = w.setTimeout.bind(w); w.__held = []; w.setTimeout = (f: () => void, t?: number, ...r: unknown[]) => (t === ms ? (w.__held.push(f), 0) : later(f, t, ...r)); }, SQUADS_LOBBY.watching.jumpAfterMs);
    const mv = pickMove(fen, { allowed: new Chess(fen).moves({ verbose: true }).filter((x) => !x.promotion).map((x) => x.lan) });
    for (const sq of [mv.slice(0, 2), mv.slice(2, 4)]) { const r = (await page.locator(`.board-area ${BOARD_SEL.squares}`).first().boundingBox())!, black = await page.locator(`.board-area ${BOARD_SEL.wrap}`).first().evaluate((e) => e.classList.contains("orientation-black")), [f, k] = [sq.charCodeAt(0) - 97, Number(sq[1]) - 1]; await page.mouse.click(r.x + ((black ? 7 - f! : f!) + 0.5) * (r.width / 8), r.y + ((black ? k! : 7 - k!) + 0.5) * (r.height / 8)); }
    await expect(page.locator(".cm-ok")).toBeVisible({ timeout: 15_000 }); await step("1");
    await page.locator(".cm-ok").click(); await step("2"); await page.locator(".cm-ok").click(); await page.getByLabel("Don't show these again").check(); await step("3");
    out.held = await page.evaluate(() => { const h = (window as any).__held; h.forEach((f: () => void) => f()); return h.length; }); await page.waitForTimeout(900); await step("3-jumped");
    await page.locator(".cm-ok").click(); await step("done"); writeFileSync(`${OUT}/tips--${v.id}.json`, JSON.stringify({ errors, ...out }, null, 1)); await page.context().close();
  });
