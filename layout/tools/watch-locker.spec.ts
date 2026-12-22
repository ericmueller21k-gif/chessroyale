import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { expect, type Browser, type Page } from "@playwright/test";
import { asSignedIn, giveItems, localSql, pageAccountId, test } from "../../e2e/helpers.ts";
import { SIX, THEME, viewportContext, type Viewport } from "./nine.ts";
import { watchMeasure } from "./watch-measure.ts";

/**
 * The layout watch's check of the locker (PR #1605): every tab, with the God King alone and with champions, items and the secret Outfit
 * tab; the window above the tabs and the tabs themselves must stay put as you switch; then the window resized against a fresh one.
 * STILLS_OUT, STILLS_SIZES, STILLS_THEME.
 */
const OUT = resolve(process.env.STILLS_OUT || "stills-out/locker");
mkdirSync(OUT, { recursive: true });
test.describe.configure({ mode: "parallel" });
const ONLY = process.env.STILLS_SIZES?.split(",");
const TABS = ["All", "Head", "Face", "Skin", "Weapon", "Ride", "Boards", "Champions"];

const boxes = (page: Page, sel: string) =>
  page.evaluate((s) => [...document.querySelectorAll<HTMLElement>(s)].map((e) => {
    const b = e.getBoundingClientRect();
    const n = (v: number) => Math.round(v);
    return { el: (e.getAttribute("aria-label") || e.textContent || e.className.toString()).trim().slice(0, 26), x: n(b.left), y: n(b.top + scrollY + document.body.scrollTop), w: n(b.width), h: n(b.height), over: e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== "inline" };
  }), sel);
const FRAME = ".locker-preview, .locker-tabs, .locker-tabs button, .locker-pawn-letter";
const CHAMP = `${FRAME}, .locker-champion canvas, .champ-colors-head, .champ-colors-head *, .champ-color, .champ-list > *, .champ-list strong, .champ-still, .locker-champions .link-button`;

async function shoot(page: Page, screen: string, v: Viewport, full = false) {
  const f = `${OUT}/${screen}--${v.id}`;
  await page.screenshot({ path: `${f}.png`, scale: "css", fullPage: full });
  const p = await page.evaluate(() => ({ scrollX: document.documentElement.scrollWidth - innerWidth, scrollY: document.documentElement.scrollHeight - innerHeight }));
  writeFileSync(`${f}.json`, JSON.stringify({ screen, size: v.id, url: page.url(), page: p, watch: await watchMeasure(page) }, null, 1));
}
const locker = async (page: Page, tab: string) => {
  await page.goto("/shop");
  await page.getByRole("tab", { name: "Locker", exact: true }).click({ timeout: 30_000 });
  await page.locator(".locker-tabs").getByRole("tab", { name: tab, exact: true }).click({ timeout: 20_000 });
  await page.waitForTimeout(800);
};
const open = async (b: Browser, v: Viewport, who: string, rich: boolean) => {
  const page = await (await viewportContext(b, v)).newPage();
  await asSignedIn(page, who);
  if (rich) {
    const id = await pageAccountId(page);
    await giveItems(page, [
      { def: "beanie", color: "red" },
      { def: "beanie", color: "blue" },
      { def: "riding-chirp", color: "cobalt", blemish: 0 },
      { def: "christmas-board", color: "holly" },
    ]);
    const own = [["storm-wizard", "stained-glass", 1], ["storm-wizard", "opal", 1], ["storm-wizard", "red", 1], ["ninja", "inferno", 0], ["ninja", "midnight", 0]];
    await localSql(page, `INSERT INTO champions (user_id, champion, chroma, got_at, no_trade) VALUES ${own.map(([c, k, n], i) => `('${id}', '${c}', '${k}', ${i + 1}, ${n})`).join(", ")}`);
    const r = await page.request.post("/api/shop/champion-on", { data: { champion: "storm-wizard", chroma: "stained-glass", colors: "primary" } });
    if (!r.ok()) throw new Error(`champion-on ${r.status()} ${await r.text()}`);
  }
  return page;
};
/** His painted pixels against the locker's window: how far they pass each side (above 0: cut off). */
const reach = (page: Page) =>
  page.evaluate(() => {
    const c = document.querySelector<HTMLCanvasElement>(".locker-champion canvas")!;
    const s = document.querySelector(".locker-preview")!.getBoundingClientRect();
    const q = c.getBoundingClientRect();
    return [s.left - q.left, s.top - q.top, q.right - s.right, q.bottom - s.bottom].map(Math.round);
  });

for (const v of SIX.filter((s) => !ONLY || ONLY.includes(s.id)))
  for (const rich of [false, true])
    test(`locker ${rich ? "full" : "alone"} on ${v.label} (${THEME})`, async ({ browser }) => {
      test.setTimeout(150_000);
      const kind = rich ? "full" : "alone";
      const page = await open(browser, v, `lk${kind[0]}${THEME[0]}${v.width}`, rich);
      await locker(page, "All");
      const frames: Record<string, unknown> = {};
      let first: unknown;
      for (const t of TABS) {
        await page.locator(".locker-tabs").getByRole("tab", { name: t, exact: true }).click();
        await page.waitForTimeout(t === "Boards" ? 1300 : 450);
        await page.evaluate(() => (scrollTo(0, 0), (document.body.scrollTop = 0)));
        const now = await boxes(page, FRAME);
        first ??= now;
        frames[t] = JSON.stringify(now) === JSON.stringify(first) ? "same" : now;
        if (rich || ["All", "Boards", "Champions"].includes(t)) await shoot(page, `lk-${kind}-${t.toLowerCase()}`, v);
      }
      const him: Record<string, unknown> = {};
      him.first = await reach(page);
      const champ = await boxes(page, CHAMP);
      await shoot(page, `lk-${kind}-whole`, v, true);
      const moved: Record<string, unknown> = {};
      if (rich) {
        const base = JSON.stringify((await boxes(page, `${FRAME}, .champ-colors-head, .champ-color, .champ-list > *`)).map(({ x, y, w, h }) => [x, y, w, h]));
        const still = async (what: string) => {
          await page.waitForTimeout(500);
          him[what] = await reach(page);
          moved[what] = JSON.stringify((await boxes(page, `${FRAME}, .champ-colors-head, .champ-color, .champ-list > *`)).map(({ x, y, w, h }) => [x, y, w, h])) === base ? "same" : "MOVED";
        };
        await page.getByRole("button", { name: "Swap colors", exact: true }).click();
        await still("wizard swapped");
        await page.getByRole("radiogroup", { name: "Champions" }).getByRole("radio", { name: /Ninja/ }).click();
        await still("ninja");
        await page.locator('.locker-champions [data-chroma="inferno"]').click();
        await still("ninja inferno");
        await page.evaluate(() => (scrollTo(0, 0), (document.body.scrollTop = 0)));
        await shoot(page, "lk-full-ninja", v);
        await page.getByRole("radiogroup", { name: "Champions" }).getByRole("radio", { name: /God King/ }).click();
        await still("god king");
        // The row as it will be with every champion: today's tiles copied under the longest names.
        await page.evaluate(() => {
          const row = document.querySelector(".champ-list")!;
          const real = [...row.children] as HTMLElement[];
          for (const n of ["God Queen", "Bunny", "Baboon", "Goose", "Reina"]) {
            const from = real[1 + (row.children.length % 2)]!;
            const c = from.cloneNode(true) as HTMLElement;
            c.querySelector("canvas")!.getContext("2d")!.drawImage(from.querySelector("canvas")!, 0, 0);
            c.querySelector("strong")!.textContent = n;
            c.querySelector("strong")!.style.setProperty("--letters", String(n.length));
            row.append(c);
          }
        });
        moved.names = await page.locator(".champ-list strong").evaluateAll((l) => l.map((e) => [e.textContent, getComputedStyle(e).fontSize, Math.round(e.getBoundingClientRect().height), e.scrollWidth > e.clientWidth]));
        await shoot(page, "lk-eight", v, true);
      }
      writeFileSync(`${OUT}/facts--${kind}--${v.id}.json`, JSON.stringify({ first, frames, him, champ, moved }, null, 1));
      await page.context().close();
    });

if (THEME === "light" && !ONLY)
  for (const [a, b] of [["phone", "laptop"], ["laptop", "phone"], ["laptop", "small window"], ["desktop", "eric laptop"], ["small window", "laptop"], ["tablet", "tablet across"], ["tablet across", "tablet"], ["small phone", "big phone"], ["big phone", "small phone"]] as const)
    test(`locker resized ${a} to ${b}`, async ({ browser }) => {
      test.setTimeout(120_000);
      const find = (n: string) => SIX.find((s) => s.id.replace(/-\d+x\d+$/, "") === n.replace(/ /g, "-"))!;
      const [from, to] = [find(a), find(b)];
      const kind = { ...to, phone: from.phone, scale: from.scale };
      const one = await open(browser, from, `lr${from.width}${to.width}`, true);
      const two = await open(browser, kind, `lf${from.width}${to.width}`, true);
      const out: Record<string, unknown> = {};
      for (const [t, sel] of [["Champions", CHAMP], ["Boards", `${FRAME}, .locker-boards *`], ["Ride", `${FRAME}, .locker-grid *`]] as const) {
        await Promise.all([locker(one, t), locker(two, t)]);
        await one.setViewportSize({ width: to.width, height: to.height });
        await one.waitForTimeout(900);
        for (const p of [one, two]) await p.evaluate(() => (scrollTo(0, 0), (document.body.scrollTop = 0)));
        const [x, y] = [await boxes(one, sel), await boxes(two, sel)];
        const diff = x.flatMap((q, i) => (y[i] && (["x", "y", "w", "h"] as const).every((k) => Math.abs(q[k] - y[i]![k]) <= 1) ? [] : [{ resized: q, fresh: y[i] ?? null }]));
        out[t] = x.length === y.length && !diff.length ? "same" : { n: [x.length, y.length], diff: diff.slice(0, 6) };
        await one.screenshot({ path: `${OUT}/lr-${t.toLowerCase()}--${from.id}--${to.id}.png`, scale: "css" });
        await one.setViewportSize({ width: from.width, height: from.height });
      }
      writeFileSync(`${OUT}/resize--${from.id}--${to.id}.json`, JSON.stringify(out, null, 1));
      expect(one.isClosed()).toBe(false);
    });
