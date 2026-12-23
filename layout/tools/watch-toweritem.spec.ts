import { writeFileSync } from "node:fs";
import { expect } from "@playwright/test";
import { yourMove } from "../../e2e/boss-battle.ts";
import { asAdmin, localSql, tapInTown, test } from "../../e2e/helpers.ts";
import { SIX, THEME } from "./nine.ts";
import { account } from "./watch-account.ts";
import { only, OUT, shooter } from "./shots.ts";
/**
 * The Battle Tower's column title with none, one, two and three items in hand: "Floor N", the hearts, the items and the tools against each other. TI_ITEMS=freeze,... (the ones given, in order),
 * TI_FLOOR (12: the widest number). toweritem-<n>--<size>--<theme>.json; pictures ti-<n>--<size>.png. And with TI_TOUCH=1 instead: home, the shop and the town on a computer with a touch screen.
 */
test.describe.configure({ mode: "parallel" });
const ITEMS = (process.env.TI_ITEMS ?? "freeze,extra-time,dice-block").split(","), FLOOR = Number(process.env.TI_FLOOR ?? 12);
// (An account for each number of items: a battle left behind takes the next one's page back to it.)
for (const n of process.env.TI_TOUCH ? [0] : (process.env.TI_N ?? "0,1,2,3").split(",").map(Number)) for (const v of only(SIX).filter((s) => !process.env.TI_TOUCH || !s.phone))
  test(`tower with ${n} items on ${v.label} (${THEME})`, async ({ browser }) => {
    test.setTimeout(6 * 60_000);
    const page = await account(browser, v, process.env.TI_TOUCH ? { extra: { hasTouch: true } } : {}), { step, errors } = shooter(page, v, "ti"), got: Record<string, unknown> = {};
    if (process.env.TI_TOUCH) {
      for (const [n, url] of [["home", "/"], ["shop", "/shop"], ["settings", "/settings"], ["town", "/town?sky=day"]] as const) await step(n, async () => { await page.goto(url); await page.waitForTimeout(n === "town" ? 6000 : 1800); got[n] = await page.evaluate(() => { const b = document.body.getBoundingClientRect(); return { across: document.documentElement.className, body: [b.left, b.top, b.right, b.bottom].map(Math.round), window: [innerWidth, innerHeight], scroll: [document.documentElement.scrollWidth - innerWidth, document.documentElement.scrollHeight - innerHeight] }; }); await page.screenshot({ path: `${OUT}/touch-${n}--${v.id}.png`, scale: "css" }); });
    } else await step(`items-${n}`, async () => {
      const small = v.id.startsWith("small-window"); if (small) await page.setViewportSize({ width: 1366, height: 768 }); await asAdmin(page);
      await page.goto("/town?debug&pace=quick&sky=day"); await expect(page.locator("canvas.town-canvas")).toHaveAttribute("data-ready", "1", { timeout: 60_000 });
      const user = await page.evaluate(async () => { await fetch("/api/tower/run", { method: "POST", body: "{}", credentials: "same-origin", headers: { "content-type": "application/json" } }); return (await (await fetch("/api/me", { credentials: "same-origin" })).json()).user.id as string; });
      for (const i of ITEMS.slice(0, n)) await localSql(page, "INSERT INTO tower_items (user_id, item, n) VALUES (?, ?, 1) ON CONFLICT (user_id, item) DO UPDATE SET n = 1", user, i);
      await localSql(page, "UPDATE tower_runs SET floor = ?, met = ? WHERE user_id = ? AND status = 'open'", FLOOR, JSON.stringify({ floors: [...Array(FLOOR - 1).fill(["moo"]), ["hollow"]], deck: [], decks: 1 }), user);
      const card = await tapInTown(page, "home", "tower", page.getByRole("dialog", { name: "Battle Tower", exact: true })); await card.getByRole("button", { name: "Go in" }).click();
      const room = page.locator("canvas.town-shop-canvas"), clerk = page.getByRole("dialog", { name: "Clerk", exact: true }); await expect(room).toHaveAttribute("data-room", "tower", { timeout: 20_000 });
      await expect(async () => { if (await clerk.isVisible()) return; const xy = await page.evaluate(() => (window as any).__shopAt?.("keeper") ?? null), c = xy && (await room.boundingBox()); expect(c).toBeTruthy(); await page.mouse.click(c!.x + xy.x, c!.y + xy.y); await expect(clerk).toBeVisible({ timeout: 5000 }); }).toPass({ timeout: 40_000 });
      await clerk.getByRole("button", { name: /floor \d/i }).first().click(); await yourMove(page, { timeout: 120_000 }); if (small) await page.setViewportSize({ width: v.width, height: v.height }); await page.waitForTimeout(900);
      got[n] = await page.evaluate(() => { const parts = [...document.querySelectorAll<HTMLElement>(".tw-col-name, .tw-col-floor, .tw-col-lives, .ti-chip > *, .ti-chip .ti-piece, .gm-tools .mm, .gm-tools > .gk-tool, .gm-tools button, .tw-bar .boss-name")].filter((e) => e.checkVisibility({ opacityProperty: true, visibilityProperty: true })).map((e) => { const r = document.createRange(); r.selectNodeContents(e); const a = r.getBoundingClientRect(), b = a.width ? a : e.getBoundingClientRect(); return { k: `${String(e.className).split(" ").slice(0, 2).join(".")}:${e.innerText.trim().slice(0, 14)}`, e, b }; });
        const over = parts.flatMap((x, i) => parts.slice(i + 1).filter((y) => !x.e.contains(y.e) && !y.e.contains(x.e) && x.b.left < y.b.right - 1 && x.b.right > y.b.left + 1 && x.b.top < y.b.bottom - 2 && x.b.bottom > y.b.top + 2).map((y) => `${x.k} / ${y.k}`));
        return { parts: parts.map((p) => `${p.k} ${[p.b.left, p.b.top, p.b.right, p.b.bottom].map(Math.round)}`), over, title: document.querySelector<HTMLElement>(".tw-col-title")?.innerText }; });
      await page.screenshot({ path: `${OUT}/ti-${n}--${v.id}.png`, scale: "css" });
    });
    writeFileSync(`${OUT}/toweritem-${n}--${v.id}--${THEME}.json`, JSON.stringify({ got, errors }, null, 1)); await page.context().close();
  });
