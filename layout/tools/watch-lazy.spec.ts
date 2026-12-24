import { mkdirSync, writeFileSync } from "node:fs";
import { expect, type Page } from "@playwright/test";
import { asSignedIn, giveItems, localSql, named, pageAccountId, setCoins, test } from "../../e2e/helpers.ts";
import { ITEMS } from "./watch-account.ts";
import { flash } from "./watch-flash.ts";
import { SIX, THEME, viewportContext } from "./nine.ts";
/**
 * Pages that load their code and styles when they open: every element's box and style on each, to compare two runs with `lazy-report.py <folder> <main's>`, and what shows while the files come.
 * LZ_PART=walk (home, the shop's tabs, the locker's, the champions' windows, the trade scenes), order (the same pages after the late styles are in, opened the other way round), trade (two real friends: the
 * profile, Trade over it, closed again, and the pages after it), slow (the Champions tabs and the trade page with their files held LZ_HOLD ms, 2500: every frame, `watch-flash`).
 * lazy-<part>-<page>--<size>.json and .png. STILLS_OUT, STILLS_SIZES, STILLS_AT, STILLS_THEME.
 */
const OUT = process.env.STILLS_OUT!, HOLD = Number(process.env.LZ_HOLD ?? 2500), PARTS = (process.env.LZ_PART ?? "walk,order,trade,slow").split(",");
mkdirSync(OUT, { recursive: true });
test.describe.configure({ mode: "parallel" });
const LATE = /\/assets\/(champion|Champion|champions-all|Trade|Cosmetics|english-champions|english-trades)[^/]*\.(js|css)/;
const STYLE = ["color", "background-color", "background-image", "border-top-color", "border-top-width", "border-left-width", "border-radius", "box-shadow", "font-size", "font-weight", "font-family", "line-height", "letter-spacing", "text-align", "text-transform", "padding-top", "padding-left", "padding-bottom", "padding-right", "margin-top", "margin-left", "margin-bottom", "display", "position", "gap", "z-index", "opacity", "flex-direction", "align-items", "justify-content", "grid-template-columns", "overflow-x", "overflow-y", "white-space", "text-shadow", "filter", "min-height", "max-width", "cursor"];
const snap = async (page: Page, name: string, size: string) => {
  await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(900);
  const all = await page.evaluate((props) => new Promise<unknown>((ok) => requestAnimationFrame(() => { const c = new MessageChannel(); c.port1.onmessage = () => {
    const out: Record<string, [number[], string[]]> = {}, seen = new Map<string, number>();
    for (const e of document.body.querySelectorAll<HTMLElement>("*")) { const b = e.getBoundingClientRect(); if (!b.width || !b.height || !e.checkVisibility({ visibilityProperty: true })) continue;
      const own = [...e.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent!.trim()).join(" ").replace(/\d+/g, "#").slice(0, 30), k0 = `${e.tagName.toLowerCase()}.${(e.getAttribute("class") ?? "").split(" ").slice(0, 3).join(".")} ${own}`, n = (seen.get(k0) ?? 0) + 1; seen.set(k0, n);
      const s = getComputedStyle(e); out[`${k0} ~${n}`] = [[b.left, b.top, b.width, b.height].map((v) => Math.round(v * 10) / 10), props.map((p) => s.getPropertyValue(p))]; }
    ok(out); }; c.port2.postMessage(0); })), STYLE);
  writeFileSync(`${OUT}/lazy-${name}--${size}.json`, JSON.stringify({ props: STYLE, all })); await page.screenshot({ path: `${OUT}/lazy-${name}--${size}.png`, scale: "css" });
};
const tab = (page: Page, name: string) => page.locator(".area-tabs").getByRole("tab", { name, exact: true }).click({ timeout: 30_000 });
const sub = (page: Page, name: string) => page.locator(".locker-tabs").getByRole("tab", { name, exact: true }).click({ timeout: 20_000 });
const top = (page: Page) => page.evaluate(() => { scrollTo(0, 0); document.body.scrollTop = 0; document.querySelectorAll("#app, #app *").forEach((e) => e.scrollTop && (e.scrollTop = 0)); });
const champs = (page: Page) => expect(page.locator(".ct-champion").first()).toBeVisible({ timeout: 60_000 });
const worn = (page: Page) => expect(page.locator(".champ-list strong").first()).toBeVisible({ timeout: 60_000 });
const back = async (page: Page, path: string) => { await page.evaluate((p) => { history.pushState(null, "", p); dispatchEvent(new PopStateEvent("popstate")); }, path); await page.waitForTimeout(700); };
const ADMIN = ["shop", "claw", "xp-rewards", "fairplay", "trades", "ranked-1v1", "tower-party", "battle-tower"];
const give = async (page: Page, who: string, name: string) => {
  await page.addInitScript((t) => localStorage.setItem("brc.theme", t), THEME); await named(page, name); await page.goto("/faq"); await asSignedIn(page, who); const id = await pageAccountId(page);
  await giveItems(page, ITEMS); await setCoins(page, 123456);
  const own = [["storm-wizard", "stained-glass"], ["storm-wizard", "opal"], ["ninja", "inferno"], ["goose", "midnight"]];
  await localSql(page, `INSERT INTO champions (user_id, champion, chroma, got_at) VALUES ${own.map(([c, k], i) => `('${id}', '${c}', '${k}', ${i + 1})`).join(", ")}`);
  const on = await page.request.post("/api/shop/champion-on", { data: { champion: "storm-wizard", chroma: "stained-glass", colors: "primary" } }); if (!on.ok()) throw new Error(`champion-on ${on.status()}`);
  return id;
};
SIX.filter((s) => !process.env.STILLS_SIZES || process.env.STILLS_SIZES.split(",").includes(s.id)).forEach((v, vi) => PARTS.forEach((part) =>
  test(`late pages, ${part}, on ${v.label} (${THEME})`, async ({ browser }) => {
    test.setTimeout(300_000); const page = await (await viewportContext(browser, v)).newPage(), errors: string[] = []; page.setDefaultTimeout(25_000); page.on("pageerror", (e) => errors.push(e.message.slice(0, 200)));
    if (part === "slow") {
      const f = await flash(page, "slow", v.id, OUT); const id = await give(page, "lzs", "Maximilian Wolfe"); void id; let held = 0;
      await page.route(LATE, async (r) => { held++; await new Promise((ok) => setTimeout(ok, HOLD)); await r.continue().catch(() => undefined); });
      const film = async (what: string, run: () => Promise<void>, done: () => Promise<void>) => { f.mark(what); const cdp = await page.context().newCDPSession(page); void cdp; await run(); for (const ms of [120, 1200]) { await page.waitForTimeout(ms); await page.screenshot({ path: `${OUT}/slow-${what}-${ms}--${v.id}.png`, scale: "css" }); } await done(); await page.screenshot({ path: `${OUT}/slow-${what}-in--${v.id}.png`, scale: "css" }); await page.waitForTimeout(1500); await page.screenshot({ path: `${OUT}/slow-${what}-later--${v.id}.png`, scale: "css" }); };
      // (Every frame: which of the locker's and shop's parts are there, and where.)
      await page.addInitScript(() => { const w = window as any; w.__lz = []; let was = ""; const look = () => { requestAnimationFrame(look); const c = new MessageChannel(); c.port1.onmessage = () => { const o = [".locker-preview", ".locker-tabs", ".locker-champion canvas", ".locker-avatar", ".champ-list", ".ct-champion", ".area-tabs", ".page-loading", ".fd-splash", ".trade-head", ".trade-sides", ".trade-bar", "[data-testid=trade-layer]"].flatMap((s) => { const e = document.querySelector<HTMLElement>(s); if (!e || !e.checkVisibility()) return []; const b = e.getBoundingClientRect(); return [`${s} ${[b.left, b.top, b.width, b.height].map(Math.round)}`]; }).join(" | "); if (o !== was) { was = o; w.__lz.push([Math.round(performance.now()), o]); } }; c.port2.postMessage(0); }; look(); });
      const lines: Record<string, unknown> = {}, part2 = async (k: string) => (lines[k] = await page.evaluate(() => (window as any).__lz.splice(0)));
      await page.goto("/shop"); await expect(page.locator(".area-tabs")).toBeVisible({ timeout: 60_000 }); await page.waitForTimeout(1500); await part2("shop opens");
      await tab(page, "Locker"); await expect(page.locator(".locker-preview").first()).toBeVisible(); await page.waitForTimeout(1500); await part2("locker opens");
      await film("locker", () => sub(page, "Champions"), () => worn(page)); await part2("locker's champions, first time");
      await sub(page, "Head"); await page.waitForTimeout(600); await sub(page, "Champions"); await page.waitForTimeout(900); await part2("locker's champions, again");
      await page.goto("/shop"); await expect(page.locator(".area-tabs")).toBeVisible({ timeout: 60_000 }); await page.waitForTimeout(800); await part2("shop again");
      await film("shop", () => tab(page, "Champions"), () => champs(page)); await part2("shop's champions, first time");
      f.save(); writeFileSync(`${OUT}/slow--${v.id}.json`, JSON.stringify({ held, lines, errors }, null, 1)); console.log(`LAZYSLOW ${v.id} held ${held} errors ${errors.length}`);
    } else if (part === "trade") {
      const bo = await (await viewportContext(browser, v)).newPage(), a = await give(page, "lza", "Maximilian Wolfe"), b = await give(bo, "lzb", "Bartholomew Finn"); bo.setDefaultTimeout(25_000);
      const mail = (i: number) => `ops-admin-${ADMIN[(vi * 2 + i) >> 1]}-${i % 2 ? "desktop" : "phone"}@e2e.test`;
      for (const [i, id] of [a, b].entries()) { await localSql(page, "UPDATE users SET email = email || '.old' WHERE email = ?", mail(i)); await localSql(page, "UPDATE users SET email = ? WHERE id = ?", mail(i), id); await localSql(page, `UPDATE sessions SET created_at = created_at - ${7 * 86_400_000} WHERE user_id = '${id}'`); }
      await localSql(page, `INSERT INTO friends (user_id, friend_id, since) VALUES ('${a}', '${b}', 1), ('${b}', '${a}', 1)`);
      await page.route(LATE, async (r) => { if (/Trade/.test(r.request().url())) await new Promise((ok) => setTimeout(ok, HOLD)); await r.continue().catch(() => undefined); });
      const f = await flash(page, "trade", v.id, OUT);
      await page.goto(`/profile/${b}?nolanding`); const go = page.getByRole("button", { name: /^Trade/ }); await expect(go).toBeVisible({ timeout: 40_000 }); await snap(page, "trade-1-profile", v.id); f.mark("tap on Trade");
      await go.click(); for (const ms of [150, 1200]) { await page.waitForTimeout(ms); await page.screenshot({ path: `${OUT}/slow-trade-${ms}--${v.id}.png`, scale: "css" }); }
      const layer = page.getByTestId("trade-layer"); await expect(layer.getByRole("heading").first()).toBeVisible({ timeout: 40_000 }); await page.screenshot({ path: `${OUT}/slow-trade-in--${v.id}.png`, scale: "css" }); f.mark("trade is up"); await snap(page, "trade-2-open", v.id);
      await layer.locator(".locker-cell button, button.locker-cell, .trade-locker button").first().click(); await expect(layer.locator(".trade-side").first().locator(".locker-item")).toHaveCount(1); await snap(page, "trade-3-one-in", v.id); f.save();
      await layer.getByRole("button", { name: "Ready to send", exact: true }).click(); await snap(page, "trade-4-ready", v.id);
      await layer.getByRole("button", { name: /^(Back|Close)/ }).first().click(); await page.waitForTimeout(600); await snap(page, "trade-5-closed", v.id);
      for (const [n, p] of [["home", "/"], ["shop", "/shop"]] as const) { await back(page, p); await snap(page, `trade-6-${n}-after`, v.id); }
      await tab(page, "Locker"); await snap(page, "trade-7-locker-after", v.id); console.log(`LAZYTRADE ${v.id} errors ${JSON.stringify(errors)}`); await bo.context().close();
    } else {
      await give(page, `lz${part[0]}`, "Maximilian Wolfe");
      if (part === "walk") {
        await page.goto("/?nolanding"); await expect(page.getByRole("button", { name: "PLAY", exact: true })).toBeVisible({ timeout: 40_000 }); await snap(page, "walk-home", v.id);
        await page.goto("/shop"); await expect(page.locator(".area-tabs")).toBeVisible({ timeout: 60_000 }); await snap(page, "walk-shop", v.id);
        await tab(page, "Locker"); for (const t of ["All", "Head", "Face", "Skin", "Weapon", "Ride", "Boards", "Champions"]) { await sub(page, t); if (t === "Champions") await worn(page); await top(page); await snap(page, `walk-locker-${t}`, v.id); }
        await page.locator(".champ-list button").nth(1).click().catch(() => undefined); await snap(page, "walk-locker-Champions-tapped", v.id);
        await page.goto("/shop"); await tab(page, "Champions"); await champs(page); await top(page); await snap(page, "walk-shop-champions", v.id);
        await page.locator(".ct-champion").nth(1).click(); await expect(page.getByRole("dialog").first()).toBeVisible(); await snap(page, "walk-shop-preview", v.id);
        for (const s of ["trade", "trade-final", "trade-gift"]) { await page.goto(`/?scene=${s}`); await expect(page.locator(".trade-head, .trade-final").first()).toBeVisible({ timeout: 40_000 }); await snap(page, `walk-${s}`, v.id); }
      } else {
        await page.goto("/shop"); await tab(page, "Champions"); await champs(page); await top(page); await snap(page, "order-1-shop-champions", v.id);
        await tab(page, "Locker"); await sub(page, "Champions"); await worn(page); await top(page); await snap(page, "order-2-locker-champions", v.id); await sub(page, "Boards"); await top(page); await snap(page, "order-3-locker-boards", v.id); await sub(page, "All"); await top(page); await snap(page, "order-4-locker-all", v.id);
        await tab(page, "Crates"); await top(page); await snap(page, "order-5-crates", v.id); await tab(page, "Shop"); await top(page); await snap(page, "order-6-shop", v.id); await back(page, "/"); await snap(page, "order-7-home", v.id);
      }
      console.log(`LAZYWALK ${part} ${v.id} errors ${JSON.stringify(errors)}`);
    }
    await page.context().close();
  })));
