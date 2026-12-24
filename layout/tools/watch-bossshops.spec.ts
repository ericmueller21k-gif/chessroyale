import { mkdirSync } from "node:fs";
import { expect, type Page } from "@playwright/test";
import { enterTown, localSql, pageAccountId, tapInTown, test } from "../../e2e/helpers.ts";
import { SIX, THEME } from "./nine.ts";
import { account } from "./watch-account.ts";
import { only, shooter } from "./shots.ts";
/**
 * Every boss's shop in Chess Town: the room, the Shopkeeper's card, his crate's card with nothing to pay with, then with tokens and keys (BS_N, 88 of each), just bought, and Later.
 * A shop with no crate: his line. BS_HOMES=tiger,clown (all). BOSSSHOP lines: the crate card's box against the room's, each button's rows, the answer's rows. bs-<home>-<n>. STILLS_OUT.
 */
const OUT = process.env.STILLS_OUT!; mkdirSync(OUT, { recursive: true }); test.describe.configure({ mode: "parallel" });
const HOMES = (process.env.BS_HOMES ?? "tiger,gardener,alfil,bigboy,hollow,pig,gingerbread,folio,smudgy,clown,grex,sawyer,hopper,moo").split(","), N = Number(process.env.BS_N ?? 88);
const facts = (p: Page) => p.evaluate(() => {
  const box = (e: Element) => { const b = e.getBoundingClientRect(); return [b.left, b.top, b.right, b.bottom].map(Math.round); };
  const rows = (e: Element) => { const g = document.createRange(); g.selectNodeContents(e); return new Set([...g.getClientRects()].filter((r) => r.width > 1).map((r) => Math.round(r.top / 5))).size; };
  const card = [...document.querySelectorAll<HTMLElement>(".town-shop [role=dialog]")].filter((e) => e.checkVisibility()).at(-1), room = document.querySelector(".town-shop")!;
  return card && { card: box(card), room: box(room), scroll: [card.scrollHeight - card.clientHeight, card.scrollWidth - card.clientWidth], words: [...card.querySelectorAll<HTMLElement>("h2, button, .shop-room-price, .shop-hold, .shop-prize-name, .shop-prize-kind, .shop-pool, .shop-msg span, .shop-bought-line")].map((e) => `${e.innerText.replace(/\s+/g, " ").slice(0, 60)} r${rows(e)}${e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== "inline" ? " CUT" : ""}`) };
});
for (const v of only(SIX)) for (const home of HOMES) test(`the shop of ${home} on ${v.label} (${THEME})`, async ({ browser }) => {
  test.setTimeout(200_000); const p = await account(browser, v, { name: "Maximilian Wolfe" }), { shoot, step, errors, save } = shooter(p, v, `bs-${home}`), wait = (ms: number) => p.waitForTimeout(ms), say = async (n: string) => console.log(`BOSSSHOP ${v.id} ${home} ${n}: ${JSON.stringify(await facts(p))}`);
  const user = await pageAccountId(p), room = p.locator("canvas.town-shop-canvas"), cards = p.locator(".town-shop > [role=dialog]");
  await step(`bs-${home}`, async () => {
    await enterTown(p, `/town?sky=day&debug&townroom=bs${home}${v.width}${Date.now()}`, 90_000);
    const door = p.locator(".town-card[role=dialog]").filter({ has: p.getByRole("button", { name: "Go in" }) }); await tapInTown(p, "home", home as any, door); await door.getByRole("button", { name: "Go in" }).click();
    await expect(room).toHaveAttribute("data-ready", "1", { timeout: 40_000 }); await p.addStyleTag({ content: ".town-chat, .town-chat *{pointer-events:none!important}" }); /* (137: the chat lies over him.) */ await wait(3800); await shoot(`bs-${home}-0-room`);
    const talk = async () => { await expect(async () => { if (await cards.getByRole("button", { name: "Talk" }).isVisible()) return; const cv = (await room.boundingBox())!, find = () => p.evaluate(() => (window as any).__shopAt?.("keeper") ?? null); let xy = await find(); /* (Off the screen in a big room: walked up the middle, as a player would.) */ for (let i = 0; i < 4 && !xy; i++) { await p.mouse.click(cv.x + cv.width / 2, cv.y + cv.height * 0.24); await wait(3500); xy = await find(); } expect(xy, "the Shopkeeper on screen").toBeTruthy(); await p.mouse.click(cv.x + xy.x, cv.y + xy.y); await expect(cards.getByRole("button", { name: "Talk" })).toBeVisible({ timeout: 9000 }); }).toPass({ timeout: 45_000 }); await wait(500); };
    await talk(); await shoot(`bs-${home}-1-talk`); await say("talk"); await cards.getByRole("button", { name: "Talk" }).click(); await wait(700);
    if (!(await p.locator(".shop-crate").count())) { await shoot(`bs-${home}-2-says`); return; }
    await shoot(`bs-${home}-2-poor`); await say("poor");
    await localSql(p, `INSERT INTO boss_tokens (user_id, boss, n) VALUES ('${user}', '${home}', ${N}) ON CONFLICT (user_id, boss) DO UPDATE SET n = ${N}; INSERT INTO wallets (user_id, crate_keys) VALUES ('${user}', ${N}) ON CONFLICT (user_id) DO UPDATE SET crate_keys = ${N}`);
    await enterTown(p, `/town?sky=day&debug&townroom=bs${home}${v.width}${Date.now()}`, 90_000); await tapInTown(p, "home", home as any, door); await door.getByRole("button", { name: "Go in" }).click(); await expect(room).toHaveAttribute("data-ready", "1", { timeout: 40_000 }); await p.addStyleTag({ content: ".town-chat, .town-chat *{pointer-events:none!important}" }); await wait(3500);
    await talk(); await cards.getByRole("button", { name: "Talk" }).click(); await wait(700); await shoot(`bs-${home}-3-rich`); await say("rich");
    await p.locator(".shop-crate .town-btn").first().click(); await p.locator(".shop-bought").waitFor({ timeout: 15_000 }); await wait(500); await shoot(`bs-${home}-4-bought`); await say("bought");
    await p.locator(".shop-bought .town-btn").last().click(); await wait(500); await shoot(`bs-${home}-5-later`); await say("later");
  });
  save(); if (errors.length) console.log(`BOSSSHOP ${v.id} ${home} ERRORS ${errors.join(" || ").slice(0, 400)}`); await p.context().close();
});
