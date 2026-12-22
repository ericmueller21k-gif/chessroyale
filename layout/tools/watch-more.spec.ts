import { expect, type Page } from "@playwright/test";
import { clawWins, mulberry32 } from "@chessroyale/core";
import { asSignedIn, BOARD_SEL, enterTown, keepMazeRun, localSql, tapInTown, test } from "../../e2e/helpers.ts";
import { SIX, THEME } from "./nine.ts";
import { account } from "./watch-account.ts";
import { only, shooter } from "./shots.ts";
/**
 * The screens the other tools don't reach: Auto Chess (its intro, shop, bench, fight, result), the Weekly Cup (its page before and after signing up, its game, its result, its pop-ups), the claw machine, picking a boss,
 * the Welcome Crate, Santa's arrival and his fight (SA_MOVE=1: resigned after a move, to its end page), a 1 v 1 watched from a town table, and the Hidden Boss's rooms. MO_PARTS=auto,cup,claw,boss,crate,santa,table,hidden. Read it with shots-report.py.
 */
const ALL = ["auto", "cup", "claw", "boss", "crate", "santa", "table", "hidden"], PARTS = (process.env.MO_PARTS ?? ALL.join(",")).split(",");
test.describe.configure({ mode: "parallel" });
const w = (p: Page, f: string, ...a: unknown[]) => p.evaluate(([f, a]) => (window as any)[f as string]?.(...(a as unknown[])) ?? null, [f, a] as const);
/** One of the local server's admin addresses (playwright.config.ts, ADMINS), another one for each page, so pages side by side don't take each other's. */
const FILES = ["problems", "profile", "shop", "claw", "xp-rewards", "fairplay", "hidden-boss-room", "battle-tower", "tower-party", "ranked-1v1", "trades", "scoresheets"];
const admin = async (p: Page, n: number) => { const mail = `ops-admin-${FILES[n % 12]}-${n < 12 ? "phone" : "desktop"}@e2e.test`, id = await asSignedIn(p, "watch"); await localSql(p, `UPDATE users SET email = NULL WHERE email = '${mail}'; UPDATE users SET email = '${mail}' WHERE id = '${id}'`); };
/** Taps a move, white at the bottom. */
const tapMove = async (p: Page, uci: string) => { const b = (await p.locator(`.board-area ${BOARD_SEL.squares}`).first().boundingBox())!; for (const q of [uci.slice(0, 2), uci.slice(2, 4)]) await p.mouse.click(b.x + (q.charCodeAt(0) - 96.5) * (b.width / 8), b.y + (8.5 - Number(q[1])) * (b.height / 8)); };
const room = (p: Page) => p.locator("canvas.town-shop-canvas"), town = (p: Page) => p.locator("canvas.town-canvas");
const seed = (win: boolean) => { for (let s = 1; ; s++) if (clawWins(mulberry32(s)()) === win) return s; };
async function at(p: Page, kind: string, s?: unknown) { const xy = (await w(p, "__shopAt", kind, s)) as { x: number; y: number } | null, cv = xy && (await room(p).boundingBox()); return xy && cv ? { x: cv.x + xy.x, y: cv.y + xy.y } : null; }
async function walk(p: Page, sq: [number, number]) {
  await expect(async () => { if ((await room(p).getAttribute("data-you")) === `${sq}`) return; const t = await at(p, "square", sq); expect(t).not.toBeNull(); await p.mouse.click(t!.x, t!.y); await expect(room(p)).toHaveAttribute("data-you", `${sq}`, { timeout: 9000 }); }).toPass({ timeout: 40_000 });
  await p.waitForTimeout(500);
}
async function into(p: Page, home: string, name: string) {
  const card = p.getByRole("dialog", { name, exact: true }); await tapInTown(p, "home", home as never, card); await p.waitForTimeout(400);
  return async () => { await card.getByRole("button", { name: "Go in" }).click(); await expect(room(p)).toHaveAttribute("data-ready", "1", { timeout: 25_000 }); };
}
const closeTop = async (p: Page) => { await p.keyboard.press("Escape"); await p.waitForTimeout(400); };
for (const [vi, v] of SIX.entries()) if (only([v]).length)
  for (const part of PARTS)
    test(`more ${part} on ${v.label} (${THEME})`, async ({ browser }) => {
      test.setTimeout(400_000);
      const page = await account(browser, v), { shoot, step, errors, save } = shooter(page, v, `mo-${part}`), wait = (ms: number) => page.waitForTimeout(ms);
      if (part === "auto") {
        const phase = (x: RegExp, timeout = 60_000) => expect(page.locator(".ac-root")).toHaveAttribute("data-phase", x, { timeout });
        await step("ac-intro", async () => { await page.goto("/autochess?seed=9"); await expect(page.locator(".ac-root")).toBeVisible(); await wait(1500); await shoot("ac-intro"); });
        await step("ac-buy", async () => {
          await page.goto("/autochess?seed=3&intro=0"); await phase(/^buy$/); await wait(1200); await shoot("ac-buy");
          const from = (await page.locator('.ac-buy[data-slot="3"]').boundingBox())!, to = (await page.locator(".ac-bench-you, .ac-bench.you, .ac-bench").last().boundingBox())!;
          await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2); await page.mouse.down(); await page.mouse.move(from.x + from.width / 2 + 6, from.y - 6, { steps: 2 }); await page.mouse.move(to.x + to.width / 2, to.y + to.height / 2, { steps: 8 }); await wait(250); await shoot("ac-drag"); await page.mouse.up();
          for (let i = 0; i < 4; i++) { const b = page.locator(".ac-buy:not(.off)").first(); if (!(await b.count())) break; await b.click(); await wait(300); }
          await shoot("ac-bought"); await page.locator(".ac-buy.off").first().click({ timeout: 2000 }).catch(() => null); await wait(300); await shoot("ac-refused");
        });
        await step("ac-gear", async () => { await page.locator(".ac-head button").first().click({ timeout: 6000 }); await wait(500); await shoot("ac-gear"); await closeTop(page); });
        await step("ac-fight", async () => { await phase(/^fight$/, 90_000); await wait(2500); await shoot("ac-fight"); await phase(/^(result|over)$/, 150_000); await wait(1500); await shoot("ac-result"); });
      }
      if (part === "cup") {
        const now = Date.now(), DAY = 86_400_000, id = `wc-${1971 + Math.floor(Math.random() * 49)}-0${1 + Math.floor(Math.random() * 9)}-${10 + Math.floor(Math.random() * 18)}`, url = `/events/${id}?nolanding&noevents&debug`;
        const me = await asSignedIn(page, "watch");
        try {
          await localSql(page, `UPDATE users SET created_at = ${now - 30 * DAY} WHERE id = '${me}'`);
          const rated = (u: string, r: number) => localSql(page, `INSERT OR REPLACE INTO ranked_1v1 (user_id, rating, rd, games, wins, losses, draws, ladder) VALUES ('${u}', ${r}, 60, 12, 0, 0, 0, 500)`);
          await rated(me, 1500);
          await localSql(page, `INSERT OR REPLACE INTO events (id, kind, starts_at, status, updated_at) VALUES ('${id}', 'weekly', ${now + 95_000}, 'scheduled', ${now})`);
          for (let i = 0; i < 7; i++) {
            const u = `watchcup${id.replace(/\W/g, "")}${i}${v.width}`, name = i === 2 ? "Bartholomew Long" : `Rival ${i}`;
            await localSql(page, `INSERT INTO users (id, name, created_at, last_seen, email) VALUES ('${u}', '${name}', ${now - 30 * DAY}, ${now}, '${u}@e2e.test')`); await rated(u, 1400 + i * 20);
            await localSql(page, `INSERT INTO event_entries (event_id, user_id, name, seed, registered_at, checked_in_at) VALUES ('${id}', '${u}', '${name}', ${1400 + i * 20}, ${now}, ${now})`);
          }
          await step("cup-page", async () => { await page.goto(url); await expect(page.locator(".ev-page h1")).toHaveText("Weekly Cup"); await wait(900); await shoot("cup-page"); await page.getByRole("button", { name: "Register" }).click(); await expect(page.locator(".ev-signed")).toContainText("Checked in"); await wait(500); await shoot("cup-signed"); });
          await step("cup-game", async () => {
            await localSql(page, `UPDATE events SET starts_at = ${Date.now() - 1000} WHERE id = '${id}'`); await page.request.post(`/api/events/${id}/wake`, { data: {} });
            await expect(page.locator(".duel-screen")).toBeVisible({ timeout: 30_000 }); await wait(700); await shoot("cup-opening");
            const phase = () => page.evaluate(() => (window as any).duel?.snapshot().phase); await expect.poll(phase, { timeout: 30_000 }).toBe("play"); await wait(900); await shoot("cup-game");
            if ((await page.locator(".dv-strip.dv-you").getAttribute("data-side")) === "w") await page.evaluate(() => (window as any).duel.move("e2e4"));
            await wait(1500); await shoot("cup-waiting"); await expect(page.getByRole("button", { name: "Back to the event" })).toBeVisible({ timeout: 70_000 }); await wait(1500); await shoot("cup-result");
          });
          await step("cup-standings", async () => { await page.goto(url); await expect(page.locator(".ev-row.you").first()).toBeVisible(); await wait(900); await shoot("cup-standings"); });
          await step("cup-pop", async () => { await page.goto("/?nolanding&noevents"); await expect(page.locator(".fd-events-card .ev-chip.live")).toBeVisible(); await wait(600); await shoot("cup-home"); await page.locator(".fd-events-card").click(); await wait(600); await shoot("cup-pop"); await page.getByRole("button", { name: "View all payouts" }).click(); await wait(400); await shoot("cup-payouts"); await page.locator(".ev-pop").getByRole("button", { name: /Close/ }).first().click({ timeout: 4000 }); });
        } finally { await localSql(page, `UPDATE events SET status = 'cancelled' WHERE id = '${id}'`).catch(() => {}); }
      }
      if (part === "claw") {
        const machine = async () => { await walk(page, [14, 16]); await walk(page, [18, 10]); await walk(page, [19, 7]); await wait(1200); const slot = (await at(page, "slot"))!; await page.mouse.click(slot.x, slot.y); await expect(page.locator(".claw-machine")).toBeVisible({ timeout: 15_000 }); await wait(500); };
        await step("claw-player", async () => { await enterTown(page, `/town?sky=day&debug&townroom=cp${v.width}${Date.now()}`, 90_000); await (await into(page, "clown", "Boingo's Funhouse"))(); await machine(); await shoot("claw-player"); });
        await admin(page, vi);
        await step("claw", async () => {
          await enterTown(page, `/town?sky=day&debug&townroom=cl${v.width}${Date.now()}&clawSeed=${seed(true)}`, 90_000); const go = await into(page, "clown", "Boingo's Funhouse"); await shoot("claw-card"); await go(); await wait(900); await shoot("claw-room");
          await machine(); const m = page.locator(".claw-machine"); await shoot("claw-empty"); await m.getByRole("button", { name: /^Admin/ }).click(); const token = m.locator('.claw-token[data-boss="folio"]'); await expect(token).toHaveAttribute("data-count", "3", { timeout: 20_000 }); await wait(300); await shoot("claw-picker");
          await token.click(); await expect(m).toHaveAttribute("data-stage", "roam", { timeout: 10_000 }); await wait(1000); await shoot("claw-roam"); await m.getByRole("button", { name: "STOP" }).click({ timeout: 5000 }).catch(() => null); await expect(m).toHaveAttribute("data-stage", "won", { timeout: 30_000 }); await wait(500); await shoot("claw-won");
          await m.getByRole("button", { name: "Open now" }).click(); await expect(page.locator(".crate-opening .reveal-card")).toBeVisible({ timeout: 40_000 }); await wait(900); await shoot("claw-reveal"); await page.getByRole("button", { name: /Done/ }).click(); await wait(500);
          await page.evaluate((s) => history.replaceState(history.state, "", `${location.pathname}?sky=day&debug&clawSeed=${s}`), seed(false)); await token.click(); await expect(m).toHaveAttribute("data-stage", "lost", { timeout: 40_000 }); await wait(400); await shoot("claw-lost"); await m.locator(".claw-close").click(); await expect(m).toHaveCount(0);
        });
      }
      if (part === "boss") {
        await step("boss", async () => {
          await page.goto("/?nolanding&mode=raid"); await expect(page.getByRole("heading", { name: "Boss Battle", exact: true })).toBeVisible(); await wait(900); await shoot("bp-open");
          const tiles = page.getByRole("radiogroup", { name: "Bosses" }).getByRole("radio"), n = await tiles.count(); let wide = 0;
          for (let i = 0; i < n; i++) { const name = ((await tiles.nth(i).getAttribute("aria-label")) ?? `${i}`).replace(/\W+/g, "-").toLowerCase().slice(0, 28); await tiles.nth(i).click(); await wait(1700); await shoot(`bp-${String(i).padStart(2, "0")}-${name}`); wide = Math.max(wide, await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)); }
          if (wide > 0) errors.push(`the page scrolls sideways by ${wide}`);
        });
        await step("boss-menus", async () => { await page.goto("/?nolanding"); await page.getByRole("main").getByRole("button", { name: /^Boss Battle/ }).filter({ visible: true }).first().click(); await expect(page.getByRole("heading", { name: "Boss Battle", exact: true })).toBeVisible(); await wait(900); await page.getByRole("radiogroup", { name: "Bosses" }).getByRole("radio").nth(1).click(); await wait(500); await shoot("bp-alone"); for (let i = 1; i <= 2; i++) { await page.getByRole("button", { name: "Add a bot", exact: true }).first().click(); await expect(page.locator(".bs-mate")).toHaveCount(i); } await wait(600); await shoot("bp-bot"); await page.locator(".bs-mate").first().click({ timeout: 5000 }); await wait(400); await shoot("bp-bot-menu"); });
      }
      if (part === "crate") {
        await step("crate", async () => {
          await localSql(page, "UPDATE users SET email = NULL WHERE id = ?", await page.evaluate(async () => (await (await fetch("/api/me")).json()).id)); await page.context().clearCookies(); await page.evaluate(() => localStorage.clear()); await page.goto("/?nolanding"); await asSignedIn(page, "watchcrate", { welcomeNotice: true });
          await page.goto("/?nolanding&noevents"); const notice = page.locator(".welcome-notice"); await expect(notice).toBeVisible({ timeout: 25_000 }); await wait(500); await shoot("wc-notice"); await notice.getByRole("button", { name: "▶ Go to inventory" }).click(); await wait(1200); await shoot("wc-inventory");
          await page.locator('.welcome-crate-row[data-welcome-n="1"]').click(); await wait(700); await shoot("wc-page"); await page.locator(".welcome-page .odds-row").last().scrollIntoViewIfNeeded(); await wait(400); await shoot("wc-page-end");
        });
      }
      if (part === "santa") {
        const run = (more = {}) => ({ at: { c: 17, r: 40 }, beaten: ["jingle", "tinsel", "sprout", "holly"], tokens: { pawn: null, knight: null, bishop: null, rook: null, queen: null }, lives: 1, fight: null, opened: [], golden: false, seen: "1".repeat(21 * 48), done: false, id: 7, ...more });
        // (Each of his lines stays up 3.6 s; a slow picture would miss it, so here a line waits for its tap.)
        await page.addInitScript(() => { const st = window.setTimeout; (window as any).setTimeout = (f: TimerHandler, ms?: number, ...a: unknown[]) => st(f, ms === 3600 ? 90_000 : ms, ...a); });
        await step("santa", async () => {
          await page.goto("/dungeon-tokens?allpieces"); await keepMazeRun(page, run()); await page.reload(); await expect(page.locator(".dt-root")).toHaveAttribute("data-drawn", "1", { timeout: 40_000 }); await wait(700); await shoot("sa-before");
          await page.locator('[data-piece="rook"]').click(); await wait(400); const tile = (await w(page, "__dungeonTile", 17, 43)) as { x: number; y: number }; await page.mouse.click(tile.x, tile.y); await expect(page.getByTestId("dt-bang")).toBeVisible({ timeout: 15_000 }).then(() => page.screenshot({ path: `${process.env.STILLS_OUT}/sa-bang--${v.id}.png`, scale: "css" }), () => null);
          for (let i = 1; i <= 3; i++) { const say = page.locator(`[data-testid=dt-say][data-line="${i}"]`); await expect(say).toBeVisible({ timeout: 60_000 }); await wait(400); await shoot(`sa-line-${i}`); await say.dispatchEvent("pointerup"); }
          await expect(page.getByRole("status", { name: /Santa, threat/ })).toBeVisible({ timeout: 60_000 }); await expect(page.locator(".boss-wipe")).toHaveCount(0, { timeout: 20_000 }); await wait(1500); await shoot("sa-fight");
          // (SA_MOVE=1: one move first, so leaving is a resignation, with its own question and end page.)
          if (process.env.SA_MOVE) { await expect(page.getByText(/^Your move/).first()).toBeVisible({ timeout: 40_000 }); await wait(600); await tapMove(page, "e2e4"); await wait(3500); await shoot("sa-moved"); }
          await page.getByRole("button", { name: "Match options" }).click(); await wait(400); await shoot("sa-options"); await page.getByRole("dialog", { name: "Match options" }).getByRole("button", { name: /^(Resign|Leave the match)$/ }).click(); await wait(300); await shoot("sa-resign"); await page.getByRole("alertdialog").getByRole("button", { name: /Resign|Leave/ }).click(); await wait(4000); await shoot("sa-after");
        });
        await step("santa-end", async () => { await page.goto("/dungeon-tokens?allpieces"); await keepMazeRun(page, run({ done: true, beaten: ["jingle", "tinsel", "sprout", "holly", "santa"] })); await page.reload(); await expect(page.getByRole("dialog", { name: "The end of the dungeon" })).toBeVisible({ timeout: 40_000 }); await wait(700); await shoot("sa-end"); });
      }
      if (part === "table") {
        const others = await Promise.all([0, 1].map(async () => { const c = await browser.newContext({ viewport: { width: 900, height: 700 } }); return c.newPage(); })), r = `wt${v.width}${Date.now().toString(36)}`;
        await step("table", async () => {
          const [ann, bo] = others as [Page, Page], names = ["Annabelle Featherstone", "Bo"];
          for (const [i, p] of others.entries()) { await p.goto("/?nolanding"); const id = await asSignedIn(p, "wt"); await localSql(p, "UPDATE users SET name = ? WHERE id = ?", names[i], id); }
          const go = async (p: Page) => { await enterTown(p, `/town?sky=day&debug&townroom=${r}&pool=${r}`, 90_000); await p.waitForFunction(() => typeof (window as any).__townStill === "function"); await w(p, "__townStill"); };
          const sit = async (p: Page, n: number) => { const c = p.getByRole("dialog", { name: "Chess table", exact: true }), col = n === 3 ? 19 : 26; await tapInTown(p, "table", n as never, c, { glide: [col, 29], timeout: 60_000 }); await expect(town(p)).toHaveAttribute("data-sit", "1", { timeout: 15_000 }); await c.getByRole("button", { name: "Ranked", exact: true }).click(); };
          await go(ann); await sit(ann, 3); await go(bo); await sit(bo, 4); for (const p of others) await expect(p.locator(".dv-stage, .board-area").first()).toBeVisible({ timeout: 40_000 });
          await go(page); const here = () => w(page, "__townHere") as Promise<{ uid: string; match: string | null; you: boolean }[]>; await expect.poll(async () => (await here())?.some((h) => h.match) ?? false, { timeout: 30_000 }).toBe(true);
          const uid = (await here()).find((h) => h.match)!.uid, c = page.getByRole("dialog", { name: "Chess table", exact: true }); await tapInTown(page, "player", uid as never, c, { glide: [19, 29], timeout: 60_000 }); await wait(500); await shoot("tb-card"); await c.getByRole("button", { name: "Spectate", exact: true }).click();
          await expect(page.locator(".dv-watch")).toBeVisible(); await wait(1200); await shoot("tb-watch"); const ph = () => ann.evaluate(() => (window as any).duel?.snapshot().phase); await expect.poll(ph, { timeout: 60_000 }).toBe("play");
          for (const m of ["e2e4", "e7e5", "d1h5", "b8c6", "h5e5"]) { for (const p of others) await p.evaluate((u) => { try { (window as any).duel.move(u); } catch {} }, m); await wait(900); }
          await shoot("tb-watch-play"); await page.locator(".dv-watch").getByRole("button", { name: /Settings|Options/ }).filter({ visible: true }).first().click({ timeout: 5000 }).then(async () => { await wait(400); await shoot("tb-watch-options"); await closeTop(page); }, () => errors.push("no options while you watch"));
          await ann.getByRole("button", { name: "Match options" }).click(); await ann.getByRole("dialog", { name: "Match options" }).getByRole("button", { name: /Leave|Resign/ }).click(); await ann.getByRole("alertdialog").getByRole("button", { name: /Leave|Resign/ }).click(); await wait(3500); await shoot("tb-watch-over");
        });
        for (const p of others) await p.context().close();
      }
      if (part === "hidden") {
        await admin(page, vi + 9);
        await step("hidden", async () => {
          await enterTown(page, `/town?sky=day&debug&townroom=hb${v.width}${Date.now()}`, 90_000); const go = await into(page, "recluse", "The Walk-up"); await shoot("hb-card"); await go(); await wait(900); await shoot("hb-hall");
          const climb = async (to: string) => {
            const c = page.getByRole("dialog", { name: "Stairs", exact: true });
            await expect(async () => { if ((await room(page).getAttribute("data-part")) === to) return; if (!(await c.isVisible())) { if (!(await at(page, "pass", to))) await w(page, "__shopLook", "pass", to); const t = await at(page, "pass", to); expect(t).not.toBeNull(); await page.mouse.click(t!.x, t!.y); await expect(c).toBeVisible({ timeout: 8000 }); await wait(300); await shoot(`hb-stairs-${to}`); } await c.getByRole("button", { name: "Go up" }).click(); await expect(room(page)).toHaveAttribute("data-part", to, { timeout: 6000 }); }).toPass({ timeout: 60_000 });
            await expect(room(page)).toHaveAttribute("data-ready", "1", { timeout: 20_000 }); await wait(900); await shoot(`hb-${to}`);
          };
          await climb("landing"); await climb("top"); const his = page.getByRole("dialog", { name: "Hidden Boss", exact: true }); const open = () => expect(async () => { if (await his.isVisible()) return; const t = await at(page, "square", [4, 4]); expect(t).not.toBeNull(); await page.mouse.click(t!.x, t!.y); await expect(his).toBeVisible({ timeout: 8000 }); }).toPass({ timeout: 40_000 });
          await open(); await wait(400); await shoot("hb-his-card"); await his.getByRole("button", { name: "Challenge" }).click(); await expect(page.locator(".hb-count")).toHaveText(/1 of 4/, { timeout: 10_000 }); await shoot("hb-1-of-4"); await open(); await his.getByRole("button", { name: "Fill with 3 bots" }).click(); await expect(page.locator(".hb-count")).toHaveText(/2 of 4/, { timeout: 15_000 }); await shoot("hb-2-of-4");
          await expect(page).toHaveURL(/\/lobby\//, { timeout: 60_000 }); await expect.poll(() => page.evaluate(() => (window as any).match?.phase.kind ?? "none"), { timeout: 120_000 }).toBe("play"); await wait(1500); await shoot("hb-fight");
        });
      }
      save(); console.log("MO", part, v.id, JSON.stringify(errors).slice(0, 600)); await page.context().close();
    });
