import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { chromium, expect, type Browser, type Page } from "@playwright/test";
import { asSignedIn, beatSanta, giveItems, localSql, setCoins, tapInTown, test } from "../../e2e/helpers.ts";
import KEY_SIZES from "../../packages/app/src/sizes/key-sizes.json" with { type: "json" };

/**
 * Stills for the winter boards (Dec 19, notes/briefs/boards-santa-three.md): the board keeper's list with the three locked and unlocked,
 * and the locker's Boards tab, at every key size; and a match's board in each winter board on a phone and a computer. A helper's tool,
 * kept on the stills branch, never in the app's code.
 */
const OUT = resolve(process.env.STILLS_OUT || "stills-out/winter-boards");
mkdirSync(OUT, { recursive: true });
test.describe.configure({ mode: "parallel" });
type Size = (typeof KEY_SIZES)[number];

async function ctxPage(browser: Browser, s: Size) {
  const ctx = await browser.newContext({ baseURL: "http://localhost:8788", viewport: { width: s.width, height: s.height }, isMobile: s.mobile, hasTouch: s.mobile, deviceScaleFactor: 1, serviceWorkers: "block" });
  return { ctx, page: await ctx.newPage() };
}

/** Signed in with 500 coins (`santa`: beaten Santa; `own`: board items bought and the first put on), at the keeper's card. */
async function atKeeper(page: Page, label: string, santa: boolean, own: string[] = []) {
  await asSignedIn(page, label);
  await page.goto("/town?sky=day");
  await expect(page.locator("canvas.town-canvas")).toHaveAttribute("data-ready", "1", { timeout: 60_000 });
  await setCoins(page, 800);
  if (santa) await beatSanta(page);
  for (const id of own) expect((await page.request.post("/api/shop/buy", { data: { item: `board-${id}` } })).ok()).toBe(true);
  if (own[0]) expect((await page.request.post("/api/shop/equip", { data: { item: `board-${own[0]}` } })).ok()).toBe(true);
  await page.reload();
  await expect(page.locator("canvas.town-canvas")).toHaveAttribute("data-ready", "1", { timeout: 60_000 });
  const door = await tapInTown(page, "shop", "shop", page.getByRole("dialog", { name: "Shop", exact: true }), { glide: [0, 39] });
  await door.getByRole("button", { name: "Go in" }).click();
  const room = page.locator("canvas.town-shop-canvas");
  await expect(room).toHaveAttribute("data-ready", "1", { timeout: 30_000 });
  const keeper = page.getByRole("dialog", { name: "Boards", exact: true });
  await expect(async () => {
    if (await keeper.isVisible()) return;
    let xy = await page.evaluate(() => (window as any).__shopAt?.("keeper") ?? null);
    if (!xy) {
      // (Not on screen yet, a short window: walk toward his counter first.)
      const sq = await page.evaluate(() => (window as any).__shopAt?.("square", [4, 4]) ?? (window as any).__shopAt?.("square", [4, 5]) ?? null);
      const box = await room.boundingBox();
      if (sq && box) await page.mouse.click(box.x + sq.x, box.y + sq.y);
      await page.waitForTimeout(2500);
      xy = await page.evaluate(() => (window as any).__shopAt?.("keeper") ?? null);
    }
    const cv = xy && (await room.boundingBox());
    expect(xy && cv).toBeTruthy();
    await page.mouse.click(cv!.x + xy!.x, cv!.y + xy!.y);
    await expect(keeper).toBeVisible({ timeout: 10_000 });
  }).toPass({ timeout: 60_000 });
  // (The list at its end, where the winter boards are.)
  await keeper.locator(".bk-list").evaluate((el) => (el.scrollTop = el.scrollHeight));
  await page.waitForTimeout(900);
  return keeper;
}

/** One sheet: each still under its size, at half scale, as scripts/key-sizes.mjs draws them. */
async function sheet(name: string, shots: { s: Size; png: Buffer }[]) {
  const b = await chromium.launch();
  const page = await b.newPage({ viewport: { width: 2400, height: 800 } });
  const cells = shots.map(({ s, png }) => `<figure><figcaption>${s.name} · ${s.width} × ${s.height}</figcaption><img src="data:image/png;base64,${png.toString("base64")}" style="width:${s.width / 2}px"></figure>`).join("");
  await page.setContent(`<body style="margin:0;padding:16px;background:#222;font:600 14px system-ui;color:#eee;display:flex;flex-wrap:wrap;gap:16px;align-items:flex-start">${cells}</body><style>figure{margin:0}figcaption{margin-bottom:6px}img{display:block;border:1px solid #555}</style>`);
  await page.screenshot({ path: `${OUT}/${name}.png`, fullPage: true });
  await b.close();
}

for (const state of ["locked", "unlocked"] as const)
  test(`the keeper's list, the winter boards ${state}`, async ({ browser }) => {
    const shots: { s: Size; png: Buffer }[] = [];
    for (const s of KEY_SIZES) {
      const { ctx, page } = await ctxPage(browser, s);
      const keeper = await atKeeper(page, `wb-${state}`, state === "unlocked", state === "unlocked" ? ["snow"] : []);
      const png = await page.screenshot();
      shots.push({ s, png });
      if (s.name === "phone" || s.name === "laptop") writeFileSync(`${OUT}/keeper-${state}-${s.name}.png`, png);
      // (Measured: every row's height, so a two-line row shows.)
      const rows = await keeper.locator(".bk-row").evaluateAll((els) => els.map((e) => `${e.getAttribute("data-board")}:${Math.round(e.getBoundingClientRect().height)}`));
      writeFileSync(`${OUT}/keeper-${state}-${s.width}x${s.height}.rows.txt`, rows.join("\n"));
      await ctx.close();
    }
    await sheet(`sheet-keeper-${state}`, shots);
  });

test("the locker's Boards tab: the free three, Peppermint and Snow (Snow on), Santa's Board", async ({ browser }) => {
  const shots: { s: Size; png: Buffer }[] = [];
  for (const s of KEY_SIZES) {
    const { ctx, page } = await ctxPage(browser, s);
    await asSignedIn(page, "wb-locker");
    await page.goto("/shop?debug");
    await setCoins(page, 800);
    await beatSanta(page);
    for (const id of ["snow", "peppermint"]) expect((await page.request.post("/api/shop/buy", { data: { item: `board-${id}` } })).ok()).toBe(true);
    expect((await page.request.post("/api/shop/equip", { data: { item: "board-snow" } })).ok()).toBe(true);
    const [copy] = await giveItems(page, [{ def: "christmas-board", color: "holly" }]);
    await localSql(page, "UPDATE items SET crate = 'claus-1' WHERE id = ?", copy!);
    await page.goto("/shop?debug");
    await page.getByRole("tab", { name: "Locker" }).click();
    await page.getByRole("tab", { name: "Boards", exact: true }).click();
    await expect(page.getByRole("radiogroup", { name: "Boards" }).getByRole("radio")).toHaveCount(6);
    await page.waitForTimeout(900);
    const png = await page.screenshot();
    shots.push({ s, png });
    if (s.name === "phone" || s.name === "laptop") writeFileSync(`${OUT}/locker-boards-${s.name}.png`, png);
    await ctx.close();
  }
  await sheet("sheet-locker-boards", shots);
});

for (const id of ["peppermint", "snow", "cranberry"])
  test(`a match's board in ${id}`, async ({ browser }) => {
    for (const s of KEY_SIZES.filter((k) => k.name === "phone" || k.name === "laptop")) {
      const { ctx, page } = await ctxPage(browser, s);
      await asSignedIn(page, `wb-match-${id}`);
      await page.goto("/shop?debug");
      await setCoins(page, 800);
      await beatSanta(page);
      expect((await page.request.post("/api/shop/buy", { data: { item: `board-${id}` } })).ok()).toBe(true);
      expect((await page.request.post("/api/shop/equip", { data: { item: `board-${id}` } })).ok()).toBe(true);
      await page.goto("/?debug&pace=quick&mode=crowd&rounds=2&clock=60&augments=0");
      const { soloFromHome } = await import("../../e2e/helpers.ts");
      await soloFromHome(page);
      await expect.poll(() => page.evaluate(() => (window as any).match?.phase.kind ?? "none"), { timeout: 60_000 }).toBe("play");
      await page.waitForTimeout(2500);
      await page.screenshot({ path: `${OUT}/match-${id}-${s.name}.png` });
      await ctx.close();
    }
  });
