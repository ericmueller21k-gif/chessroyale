// A signed-in account with things to show, for the layout watch: a long name, chat on with long lines in it, friends (the friend bots), and a full locker. Copied into scripts/screen-stills/ by setup.sh.
import { expect, type Browser, type Page } from "@playwright/test";
import { asSignedIn, giveCrates, giveItems, localSql, named, setCoins } from "../../e2e/helpers.ts";
import { THEME, viewportContext, type Viewport } from "./nine.ts";
export const ITEMS = [
  { def: "beanie", color: "oceanic" }, { def: "beanie", color: "oceanic" }, { def: "beanie", color: "oceanic" }, { def: "beanie", color: "midnight" },
  { def: "easter-bunny-hood", color: "oceanic", blemish: 0 }, { def: "fake-mustache", color: "midnight" }, { def: "tree-tee", color: "oceanic" }, { def: "magician-cape", color: "midnight" },
  { def: "puddles-hose", color: "oceanic" }, { def: "gift-tube", color: "midnight" }, { def: "riding-chirp", color: "cobalt", blemish: 0 },
  { def: "bigboy-buggy-hunchess", color: "oceanic" }, { def: "christmas-board", color: "holly" },
];
export async function account(browser: Browser, v: Viewport, { outfit = false, name = "Maximilian Wolfe", extra = {} as import("@playwright/test").BrowserContextOptions } = {}): Promise<Page> {
  const page = await (await viewportContext(browser, v, extra)).newPage();
  page.setDefaultTimeout(20_000);
  await page.addInitScript((t) => localStorage.setItem("brc.theme", t), THEME);
  await named(page, name);
  await page.goto("/?nolanding");
  await expect(page.getByRole("button", { name: "PLAY", exact: true })).toBeVisible({ timeout: 40_000 });
  const id = await asSignedIn(page, "watch");
  await localSql(page, "UPDATE users SET chat_on = 1 WHERE id = ?", id);
  await giveItems(page, outfit ? [...ITEMS, { def: "banana-suit", color: "yellow" }] : ITEMS);
  await giveCrates(page, "beta-001", 5);
  await setCoins(page, 123456);
  // AC_LEVEL=20: that level (most of the way to the next one), a champion of their own chosen (AC_CHAMPION, storm-wizard), and ranked in the 1 v 1.
  const lvl = Number(process.env.AC_LEVEL ?? 0), who = process.env.AC_CHAMPION ?? "storm-wizard";
  if (lvl) {
    await localSql(page, "UPDATE wallets SET xp = ? WHERE user_id = ?", (lvl - 1) * 500 + 380, id);
    await localSql(page, `INSERT OR IGNORE INTO champions (user_id, champion, chroma, got_at) VALUES ('${id}', '${who}', 'stained-glass', 1)`);
    const on = await page.request.post("/api/shop/champion-on", { data: { champion: who, chroma: "stained-glass", colors: "primary" } }); if (!on.ok()) throw new Error(`champion-on ${on.status()}`);
    await localSql(page, `INSERT OR IGNORE INTO ranked_1v1 (user_id, rating, rd, games, wins, losses, draws, ladder, last_at, streak) VALUES ('${id}', 1684, 60, 48, 27, 19, 2, 1684, ${Date.now()}, 3)`);
  }
  await page.request.fetch("/api/admin/friend-bots", { method: "POST", headers: { "x-e2e-sql": process.env.E2E_SQL_KEY ?? "" } });
  for (const text of ["Anyone up for a boss raid after this one? I need two more for the tower", "gg"]) await page.request.post("/api/chat", { data: { text } }).catch(() => undefined);
  return page;
}
/** What of the page is drawn over the open window or can still be tapped beside it, the window against the screen, and whether every button in it can be tapped. */
export const windowFacts = (page: Page, sel = '[role="dialog"], [role="alertdialog"]') =>
  page.evaluate((s) => {
    const d = [...document.querySelectorAll<HTMLElement>(s)].filter((e) => e.getClientRects().length).at(-1);
    if (!d) return null;
    let layer: HTMLElement = d;
    for (let l: HTMLElement | null = d; l && l !== document.body; l = l.parentElement) if (getComputedStyle(l).position === "fixed" && !l.matches("#app, .fd-root, .screen")) layer = l;
    const b = d.getBoundingClientRect(), on: Record<string, number> = {}, beside: Record<string, number> = {};
    for (let x = 4; x < innerWidth; x += 8) for (let y = 4; y < innerHeight; y += 8) {
      const e = document.elementFromPoint(x, y); if (!e || layer.contains(e) || e.contains(layer)) continue;
      const k = `${e.tagName}.${String((e as HTMLElement).className).slice(0, 34)}`, m = x > b.left && x < b.right && y > b.top && y < b.bottom ? on : beside;
      m[k] = (m[k] ?? 0) + 1;
    }
    const top = (a: Record<string, number>) => Object.fromEntries(Object.entries(a).sort((p, q) => q[1] - p[1]).slice(0, 5));
    const covered = [...d.querySelectorAll<HTMLElement>("button, a[href], input, select")].filter((e) => e.getClientRects().length).flatMap((e) => {
      const q = e.getBoundingClientRect(), x = q.left + q.width / 2, y = q.top + q.height / 2;
      if (y > innerHeight || y < 0 || x > innerWidth || x < 0) return [`${(e.getAttribute("aria-label") || e.innerText).trim().slice(0, 30)}: off the window at ${Math.round(x)},${Math.round(y)}`];
      const t = document.elementFromPoint(x, y); return !t || e.contains(t) || t.contains(e) || d.contains(t) ? [] : [`${(e.getAttribute("aria-label") || e.innerText).trim().slice(0, 30)}: under ${t.tagName}.${String((t as HTMLElement).className).slice(0, 30)}`];
    });
    return { name: d.getAttribute("aria-label") || (d.querySelector("h1,h2,h3,strong") as HTMLElement | null)?.innerText?.slice(0, 40), cls: d.className, box: [b.left, b.top, b.right, b.bottom].map(Math.round), out: b.top < -1 || b.left < -1 || b.right > innerWidth + 1 || b.bottom > innerHeight + 1, inside: [d.scrollWidth - d.clientWidth, d.scrollHeight - d.clientHeight], onTop: top(on), beside: top(beside), covered };
  }, sel);
