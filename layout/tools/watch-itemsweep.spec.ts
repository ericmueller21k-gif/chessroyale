import { mkdirSync, writeFileSync } from "node:fs";
import { expect } from "@playwright/test";
import { phase, yourMove } from "../../e2e/boss-battle.ts";
import { asAdmin, localSql, tapInTown, test } from "../../e2e/helpers.ts";
import { SIX, THEME } from "./nine.ts";
import { account } from "./watch-account.ts";
import { party } from "./watch-party.ts";
/**
 * The Battle Tower's column title with one to three items carried, alone and in a party, in one page made every computer window from 900 to 1920 wide: what lies on what, what is cut, and where the column's parts stand. As it is, and with a floor of three digits and the longest words.
 * IS_WHERE=solo,party IS_N=1,2,3 IS_ITEMS=... itemsweep-<where>-<n>.json; pictures is-<where>-<n>-<window>.png.
 */
const OUT = process.env.STILLS_OUT!; mkdirSync(OUT, { recursive: true }); test.describe.configure({ mode: "parallel" });
const ITEMS = (process.env.IS_ITEMS ?? "freeze,extra-time,dice-block").split(","), SHOTS = ["900x700", "1100x700", "1140x700", "1200x768", "1280x720", "1366x768", "1440x900", "1536x730", "1886x959"];
const W = [900, 960, 1024, 1090, 1100, 1120, 1140, 1160, 1180, 1200, 1240, 1280, 1320, 1366, 1440, 1536, 1680, 1886, 1920], H = [600, 640, 700, 730, 768, 900, 959, 1080];
for (const where of (process.env.IS_WHERE ?? "solo,party").split(",")) for (const n of (process.env.IS_N ?? "1,2,3").split(",").map(Number))
  test(`${n} items ${where} (${THEME})`, async ({ browser }) => {
    test.setTimeout(9 * 60_000); const page = await account(browser, SIX.find((s) => s.id.startsWith("laptop"))!); await asAdmin(page);
    const user = await page.evaluate(async () => (await (await fetch("/api/me", { credentials: "same-origin" })).json()).user.id as string), give = async () => { for (const i of ITEMS.slice(0, n)) await localSql(page, "INSERT INTO tower_items (user_id, item, n) VALUES (?, ?, 1) ON CONFLICT (user_id, item) DO UPDATE SET n = 1", user, i); };
    if (where === "party") { await give(); await party(page); await expect.poll(() => phase(page), { timeout: 120_000 }).toBe("play"); }
    else {
      await page.goto("/town?debug&pace=quick&sky=day"); await expect(page.locator("canvas.town-canvas")).toHaveAttribute("data-ready", "1", { timeout: 60_000 }); await page.evaluate(() => fetch("/api/tower/run", { method: "POST", body: "{}", credentials: "same-origin", headers: { "content-type": "application/json" } }).then((r) => r.status)); await give();
      await localSql(page, "UPDATE tower_runs SET floor = 12, met = ? WHERE user_id = ? AND status = 'open'", JSON.stringify({ floors: [...Array(11).fill(["moo"]), ["hollow"]], deck: [], decks: 1 }), user);
      const card = await tapInTown(page, "home", "tower", page.getByRole("dialog", { name: "Battle Tower", exact: true })); await card.getByRole("button", { name: "Go in" }).click(); const room = page.locator("canvas.town-shop-canvas"), clerk = page.getByRole("dialog", { name: "Clerk", exact: true }); await expect(room).toHaveAttribute("data-room", "tower", { timeout: 20_000 });
      await expect(async () => { if (await clerk.isVisible()) return; const xy = await page.evaluate(() => (window as any).__shopAt?.("keeper") ?? null), c = xy && (await room.boundingBox()); expect(c).toBeTruthy(); await page.mouse.click(c!.x + xy.x, c!.y + xy.y); await expect(clerk).toBeVisible({ timeout: 5000 }); }).toPass({ timeout: 40_000 });
      await clerk.getByRole("button", { name: /floor \d/i }).first().click(); await yourMove(page, { timeout: 120_000 });
    }
    await page.waitForTimeout(1200); const carried = await page.evaluate(() => document.querySelector<HTMLElement>(".gm-tools > .ti-chip")?.dataset.items ?? "none"), out: any[] = [];
    const see = () => page.evaluate(() => {
      const vis = (e: Element) => e.checkVisibility({ opacityProperty: true, visibilityProperty: true }) && e.getClientRects().length, ink = (e: Element) => { const g = document.createRange(); g.selectNodeContents(e); const a = g.getBoundingClientRect(); return a.width ? a : e.getBoundingClientRect(); }, tools = document.querySelector<HTMLElement>(".gm-tools:has(.tw-col-title)"); if (!tools) return { none: true };
      const P = [...tools.querySelectorAll<HTMLElement>(".tw-col-name, .tw-col-floor, .tw-col-lives, .ti-chip .ti-piece, .ti-chip .ti-words, .mm, button")].filter(vis).map((e) => ({ k: String(e.className).split(" ")[0] || e.tagName, e, b: ink(e) }));
      const T: { k: string; b: DOMRect }[] = []; const w = document.createTreeWalker(document.querySelector("#app")!, NodeFilter.SHOW_TEXT); for (let t = w.nextNode(); t; t = w.nextNode()) { const p = t.parentElement!; if (!t.textContent!.trim() || tools.contains(p) || !vis(p)) continue; const g = document.createRange(); g.selectNodeContents(t); T.push({ k: "text:" + t.textContent!.trim().slice(0, 16), b: g.getBoundingClientRect() }); }
      const hit = (x: DOMRect, y: DOMRect) => x.left < y.right - 1 && x.right > y.left + 1 && x.top < y.bottom - 2 && x.bottom > y.top + 2, board = document.querySelector(".board.hb")!.getBoundingClientRect(), box = tools.getBoundingClientRect();
      const over = P.flatMap((x, i) => [...P.slice(i + 1).filter((y) => !x.e.contains(y.e) && !y.e.contains(x.e) && hit(x.b, y.b)).map((y) => `${x.k}/${y.k}`), ...T.filter((y) => hit(x.b, y.b)).map((y) => `${x.k}/${y.k}`)]), chip = P.filter((p) => p.k.startsWith("ti-")), cut = P.filter((p) => p.b.right > innerWidth + 0.5 || p.b.top < -0.5 || (p.k === "ti-words" && getComputedStyle(p.e).overflow !== "visible" && p.e.scrollWidth > p.e.clientWidth + 1)).map((p) => p.k);
      const next = [...document.querySelectorAll<HTMLElement>(".moves, .tower-side, .mini-tower, .qchat, .side-col > *")].filter(vis).map((e) => ({ k: String(e.className).split(" ")[0], b: e.getBoundingClientRect() })).filter((q) => q.b.left < box.right && q.b.right > box.left && q.b.top > box.top + 5).sort((a, b) => a.b.top - b.b.top)[0];
      return { over, cut, onBoard: P.filter((p) => hit(p.b, board)).map((p) => p.k), tools: [box.left, box.top, box.right, box.bottom].map(Math.round), chip: chip.length ? [Math.min(...chip.map((c) => c.b.left)), Math.min(...chip.map((c) => c.b.top)), Math.max(...chip.map((c) => c.b.right)), Math.max(...chip.map((c) => c.b.bottom))].map(Math.round) : null, next: next ? [next.k, Math.round(next.b.top)] : null, px: P.find((p) => p.k === "ti-words") ? getComputedStyle(tools.querySelector(".ti-wait")!).fontSize : null };
    });
    const long = (on: boolean) => page.evaluate((on) => { const f = document.querySelector<HTMLElement>(".gm-tools .tw-col-floor"), w = document.querySelector<HTMLElement>(".gm-tools .ti-wait"); for (const [e, t] of [[f, "Floor 100"], [w, "Use from the Storm Wizard"]] as const) if (e) { e.dataset.was ??= e.textContent!; e.textContent = on ? t : e.dataset.was!; } }, on);
    for (const [w, h] of [...W.flatMap((w) => H.map((h) => [w, h] as const))]) { await page.setViewportSize({ width: w, height: h }); await page.waitForTimeout(220); out.push({ at: `${w}x${h}`, words: "own", ...(await see()) }); await long(true); out.push({ at: `${w}x${h}`, words: "long", ...(await see()) }); await long(false); }
    for (const s of SHOTS) { const [w, h] = s.split("x").map(Number) as [number, number]; await page.setViewportSize({ width: w, height: h }); await page.waitForTimeout(400); await page.screenshot({ path: `${OUT}/is-${where}-${n}-${s}.png`, scale: "css" }); }
    writeFileSync(`${OUT}/itemsweep-${where}-${n}.json`, JSON.stringify({ carried, out })); await page.context().close();
  });
