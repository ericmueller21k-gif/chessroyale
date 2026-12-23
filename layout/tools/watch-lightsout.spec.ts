import { writeFileSync } from "node:fs";
import { expect, type Page } from "@playwright/test";
import { play, yourMove } from "../../e2e/boss-battle.ts";
import { asAdmin, bossAloneFromHome, createLobbyFromHome, localSql, tapInTown, test } from "../../e2e/helpers.ts";
import { SIX, THEME } from "./nine.ts";
import { account } from "./watch-account.ts";
import { only, OUT, shooter } from "./shots.ts";
/**
 * Hollow's Lights Out, alone (the admins' trigger), in a raid and in the Battle Tower: where the parts of the battle are in every frame, from your turn before it to
 * the turn after it; its prompts and what's cut of them; the crowd's meter against the window. A picture before, in each round, and after.
 * LO_WHERE=solo,raid,tower,shared (a Battle Tower floor of Hollow alone, and of Hollow and Babur, also by the admins' trigger). lightsout-<where>--<size>.json.
 */
test.describe.configure({ mode: "parallel" });
const PARTS: Record<string, string> = { board: ".board-wrap", dock: ".boss-dock-main", unit: ".gk-unit", you: ".you-pawn", panel: ".dk-panel", bar: ".tw-bar, .boss-bar", list: ".tower", chat: ".chat" };
const record = (p: Page) => p.evaluate((parts) => {
  const w = window as any, rows: unknown[] = [], t0 = performance.now(); let last = ""; w.__lo = rows;
  const look = () => {
    const at: Record<string, string> = {};
    for (const [k, q] of Object.entries(parts)) { const r = document.querySelector(q)?.getBoundingClientRect(); at[k] = r ? [r.left, r.top, r.right, r.bottom].map((n) => Math.round(n)).join() : "none"; }
    const pr = document.querySelector<HTMLElement>(".lo-prompt"), m = document.querySelector<HTMLElement>(".lo-meter"); let prompt = "";
    if (pr) { const g = document.createRange(); g.selectNodeContents(pr); const a = g.getBoundingClientRect(), b = pr.getBoundingClientRect(); prompt = `${pr.innerText} | ${getComputedStyle(pr).fontSize} | past its box ${Math.max(0, Math.round(a.right - b.right), Math.round(a.bottom - b.bottom))}`; }
    const meter = m ? `${m.innerText.replace(/\s+/g, " ")} | under the window ${Math.round(m.getBoundingClientRect().bottom - innerHeight)}` : "";
    const phase = w.match?.phase, scroll = [Math.round(scrollY), document.documentElement.scrollHeight - innerHeight];
    const now = JSON.stringify({ at, prompt, meter, lights: !!phase?.lights, scroll }); if (now !== last) { last = now; rows.push({ t: Math.round(performance.now() - t0), ...JSON.parse(now) }); }
    requestAnimationFrame(look);
  };
  look();
}, PARTS);
/** The Battle Tower's floor 1 (Hollow) or 2 (Hollow and Babur), from the town to the first turn. */
async function floor(page: Page, v: { id: string; width: number; height: number }, bosses: string[]) {
  const n = bosses.length, small = v.id.startsWith("small-window"); if (small) await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto("/town?debug&pace=quick&sky=day"); await expect(page.locator("canvas.town-canvas")).toHaveAttribute("data-ready", "1", { timeout: 60_000 });
  const user = await page.evaluate(async () => { await fetch("/api/tower/run", { method: "POST", body: "{}", credentials: "same-origin", headers: { "content-type": "application/json" } }); return (await (await fetch("/api/me", { credentials: "same-origin" })).json()).user.id as string; });
  await localSql(page, "UPDATE tower_runs SET floor = ?, met = ? WHERE user_id = ? AND status = 'open'", n, JSON.stringify({ floors: n === 1 ? [bosses] : [["moo"], bosses], deck: [], decks: 1 }), user);
  const card = await tapInTown(page, "home", "tower", page.getByRole("dialog", { name: "Battle Tower", exact: true })); await card.getByRole("button", { name: "Go in" }).click();
  const room = page.locator("canvas.town-shop-canvas"), clerk = page.getByRole("dialog", { name: "Clerk", exact: true }); await expect(room).toHaveAttribute("data-room", "tower", { timeout: 20_000 });
  await expect(async () => { if (await clerk.isVisible()) return; const xy = await page.evaluate(() => (window as any).__shopAt?.("keeper") ?? null), c = xy && (await room.boundingBox()); expect(c).toBeTruthy(); await page.mouse.click(c!.x + xy.x, c!.y + xy.y); await expect(clerk).toBeVisible({ timeout: 5000 }); }).toPass({ timeout: 40_000 });
  await clerk.getByRole("button", { name: /floor \d/i }).first().click(); await yourMove(page, { timeout: 120_000 }); if (small) await page.setViewportSize({ width: v.width, height: v.height });
}
for (const where of (process.env.LO_WHERE ?? "solo,raid").split(","))
  for (const v of only(SIX))
    test(`lights out ${where} on ${v.label} (${THEME})`, async ({ browser }) => {
      test.setTimeout(6 * 60_000);
      const page = await account(browser, v), { step, errors } = shooter(page, v, `lightsout-${where}`), lights = () => page.evaluate(() => (window as any).match?.phase?.lights ?? null), got: string[] = [];
      const shot = async (n: string) => { got.push(n); await page.screenshot({ path: `${OUT}/lo-${where}-${n}--${v.id}.png`, scale: "css" }); };
      await step("lights", async () => {
        if (where !== "raid") {
          await asAdmin(page);
          if (where === "solo") { await page.goto("/?debug&clock=60&boss=hollow&laststand=0"); await bossAloneFromHome(page); await yourMove(page, { timeout: 90_000 }); }
          else await floor(page, v, where === "tower" ? ["hollow"] : ["hollow", "tiger"]);
          await page.locator(".ult-test").click(); await page.waitForTimeout(500); await record(page); await shot("before"); await play(page, "e2e4", { timeout: 60_000 });
        } else {
          await page.goto("/?debug&pace=quick&mode=raid&boss=hollow&power=lightsout&bossMoves=6&clock=40"); await createLobbyFromHome(page); await page.getByRole("button", { name: /^Start with 1 player$/ }).click();
          await yourMove(page, { timeout: 90_000 }); await play(page, "e2e4", { timeout: 60_000 }); await yourMove(page, { timeout: 60_000 }); await page.waitForTimeout(500); await record(page); await shot("before"); await play(page, "d2d4", { timeout: 60_000 });
        }
        await expect.poll(async () => !!(await lights()), { timeout: 60_000 }).toBe(true);
        for (const r of [0, 1, 2]) { await expect(page.locator(`.lo-marks[data-round="${r}"][data-open="1"]`)).toHaveCount(1, { timeout: 40_000 }); await page.waitForTimeout(700); await shot(`round${r + 1}`); }
        await expect.poll(async () => !!(await lights()), { timeout: 60_000 }).toBe(false); await page.waitForTimeout(150); await shot("ends"); await page.waitForTimeout(4000); await shot("after");
      });
      writeFileSync(`${OUT}/lightsout-${where}--${v.id}.json`, JSON.stringify({ got, errors, rows: await page.evaluate(() => (window as any).__lo ?? []) }, null, 1)); await page.context().close();
    });
