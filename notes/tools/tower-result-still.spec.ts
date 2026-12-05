// Copy into e2e/ to run (never committed there): STILLS=<dir> [HOME_QUERY="&quests=warm-up:1,regular:5"] [ONLY360=1] [MEASURE=1] npx playwright test e2e/zz-result-still.spec.ts --project phone|desktop --trace off
// The tower result screen after a real signed-in win (XP, coins, quests), every key size. Sheet: node notes/tools/sheet-from-stills.mjs <out.png> "<label>=<png>:<css width>" ...
import { mkdirSync } from "node:fs";
import { expect, type Page } from "@playwright/test";
import { test, asAdmin, asSignedIn, tapInTown } from "./helpers.ts";
import { phase, playQuiet } from "./boss-battle.ts";

// A scratch still (never committed): the tower's result screen after a REAL signed-in win (no test switch, so XP and coins are paid:
// ?xpgame=8 counts it as 8 minutes; 10 own moves before the admin's win, for XP.minMoves), at every key size.
const OUT = process.env.STILLS ?? "/tmp/result-still";
// (This container's browser: the project pins an older Playwright, so its own headless shell isn't here.)
test.use({ launchOptions: { executablePath: "/opt/pw-browsers/chromium_headless_shell" } });
const SIZES: Record<string, [string, number, number][]> = {
  phone: [
    ["small phone", 360, 640],
    ["phone", 390, 844],
    ["big phone", 430, 932],
    ["tablet", 768, 1024],
    ["tablet across", 1024, 768],
  ],
  desktop: [
    ["small window", 900, 700],
    ["laptop", 1366, 768],
    ["desktop", 1920, 1080],
  ],
};
const A_MOVE = { wait: { settle: false }, from: "runner", want: ["e2e3", "d2d3", "g1f3", "b1c3", "c2c3", "h2h3", "a2a3", "g2g3", "b2b3", "f1e2", "c1d2"], timeout: false } as const;
const moves = (page: Page) => page.evaluate(() => (window as any).match?.boss?.crowdMoves ?? null);
const room = (page: Page) => page.locator("canvas.town-shop-canvas");

async function tapClerk(page: Page) {
  const card = page.getByRole("dialog", { name: "Clerk", exact: true });
  await expect(async () => {
    if (await card.isVisible()) return;
    const xy = await page.evaluate(() => (window as any).__shopAt?.("keeper") ?? null);
    const cv = xy && (await room(page).boundingBox());
    expect(xy && cv).toBeTruthy();
    await page.mouse.click(cv!.x + xy!.x, cv!.y + xy!.y);
    await expect(card).toBeVisible({ timeout: 8000 });
  }).toPass({ timeout: 40_000 });
  return card;
}

test("the result screen after a real signed-in tower win, every key size", async ({ page }) => {
  test.setTimeout(12 * 60_000);
  mkdirSync(OUT, { recursive: true });
  await asAdmin(page);
  await page.goto(`/town?debug&sky=day&xpgame=8${process.env.QUERY ?? ""}`);
  await asSignedIn(page, "tower");
  // (Home first, as a player comes: its quests are dealt there, and `?quests` sets them.)
  if (process.env.HOME_QUERY) {
    await page.goto(`/?debug&nolanding${process.env.HOME_QUERY}`);
    await expect.poll(() => page.evaluate(async () => (await (await fetch("/api/quests")).json())?.quests?.length ?? 0), { timeout: 30_000 }).toBeGreaterThan(0);
    console.log(JSON.stringify(await page.evaluate(async () => (await (await fetch("/api/quests")).json())?.quests?.map((q: any) => `${q.kind}:${q.progress}/${q.target}`))));
  }
  await page.goto(`/town?debug&sky=day&xpgame=8${process.env.QUERY ?? ""}`);
  await expect(page.locator("canvas.town-canvas")).toHaveAttribute("data-ready", "1", { timeout: 40_000 });
  const card = await tapInTown(page, "home", "tower", page.getByRole("dialog", { name: "Battle Tower", exact: true }));
  await card.getByRole("button", { name: "Go in" }).click();
  await expect(room(page)).toHaveAttribute("data-ready", "1", { timeout: 20_000 });
  const clerk = await tapClerk(page);
  await clerk.getByRole("button", { name: /^(Start|Continue)/ }).first().click();
  await expect.poll(() => page.evaluate(() => (window as any).match?.phase?.kind === "play" && !!(window as any).match?.boss), { timeout: 120_000 }).toBe(true);
  for (let n = 1; n <= 10; n++) {
    await playQuiet(page, A_MOVE);
    await expect.poll(async () => (await phase(page)) === "play" && (await moves(page)) === n, { timeout: 120_000 }).toBe(true);
  }
  await page.getByRole("button", { name: "Win this match (testing)" }).click();
  await playQuiet(page, A_MOVE);
  await expect(page.getByTestId("es-line")).toHaveText("Floor 1 cleared!", { timeout: 120_000 });
  const won = page.locator('[data-tower-result="won"]');
  await expect(won.getByTestId("ticket-stack").locator(".tk-total")).toHaveText(/^You have \d+ tickets\.$/, { timeout: 30_000 });
  await expect(won.getByRole("button", { name: "Back to the Battle Tower" })).toBeEnabled();
  // (The XP box and the coin strip filled.)
  await page.waitForTimeout(6000);
  if (process.env.MEASURE) {
    await page.setViewportSize({ width: 360, height: 640 });
    await page.waitForTimeout(1200);
    const boxes = () =>
      page.evaluate(() => {
        const r = (sel: string) => {
          const e = document.querySelector(sel);
          if (!e) return null;
          const b = e.getBoundingClientRect();
          const cs = getComputedStyle(e);
          return `${Math.round(b.top)}-${Math.round(b.bottom)} (m ${cs.marginTop}/${cs.marginBottom})`;
        };
        const out: Record<string, unknown> = {};
        for (const sel of [".es-rewards", ".es-quests", ".tw-result", ".tk-stack", ".tw-result-sub", ".tw-result .actions", ".tw-result .btn"]) out[sel] = r(sel);
        const res = document.querySelector(".tw-result");
        const chain: string[] = [];
        for (let e = res?.parentElement; e && chain.length < 6; e = e.parentElement) {
          const cs = getComputedStyle(e);
          chain.push(`${e.tagName.toLowerCase()}.${[...e.classList].join(".")} gap ${cs.rowGap} pad ${cs.paddingTop}/${cs.paddingBottom}`);
        }
        out.parents = chain;
        const kids = [...(res?.parentElement?.children ?? [])].map((k) => `${k.tagName.toLowerCase()}.${[...k.classList].join(".")} ${Math.round(k.getBoundingClientRect().top)}-${Math.round(k.getBoundingClientRect().bottom)}`);
        out.siblings = kids;
        return out;
      });
    console.log("MEASURE", JSON.stringify(await boxes(), null, 1));
    await page.screenshot({ path: `${OUT}/measure-360.png` });
  }
  for (const [name, w, h] of (SIZES[test.info().project.name] ?? []).filter(([, w]) => !process.env.ONLY360 || w === 360)) {
    await page.setViewportSize({ width: w, height: h });
    await page.waitForTimeout(1200);
    const btn = await won.getByRole("button", { name: "Back to the Battle Tower" }).boundingBox();
    console.log(`${name} ${w}x${h}: button bottom ${btn ? Math.round(btn.y + btn.height) : "none"} of ${h}`);
    await page.screenshot({ path: `${OUT}/${String(w).padStart(4, "0")}x${h}-${name.replace(/ /g, "-")}.png` });
  }
});
