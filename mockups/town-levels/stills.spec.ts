import { mkdirSync } from "node:fs";
import type { Page } from "@playwright/test";
import { asSignedIn, enterTown, tapInTown, test } from "../../e2e/helpers.ts";
import KEY_SIZES from "../../packages/app/src/sizes/key-sizes.json" with { type: "json" };
import { CSS, infoButton, panel, type Mock } from "./mock.ts";

/**
 * The pictures: npx playwright test -c mockups/town-levels/playwright.config.ts (OUT=<dir>, default stills/; E2E_PREBUILT=1 with the app
 * built). Eric's phone (428 × 746) and laptop (1536 × 730), light and dark, then every key size.
 */
const OUT = process.env.OUT ?? "stills";
mkdirSync(OUT, { recursive: true });
/** His bar's level, rating / 28: 600 is 21, 800 is 29. */
const BIG_BOY: Mock = { name: "Big Boy", level: "29", best: "25", beaten: 2 };
const NEW: Mock = { name: "Big Boy", level: "21", best: null, beaten: 0 };
/** The other way to number them: one level a win, 1 (600) to 20 (2500). */
const TWENTY: Mock = { name: "Big Boy", level: "3 of 20", best: "2", beaten: 2 };

interface Shot { name: string; width: number; height: number; mobile: boolean; theme: "light" | "dark"; scale: number }
const shots: Shot[] = [
  ...(["light", "dark"] as const).flatMap((theme) => [
    { name: `phone-${theme}`, width: 428, height: 746, mobile: true, theme, scale: 2 },
    { name: `laptop-${theme}`, width: 1536, height: 730, mobile: false, theme, scale: 1.25 },
  ]),
  ...KEY_SIZES.map((s) => ({ ...s, name: `size-${s.width}x${s.height}`, theme: "dark" as const, scale: 1 })),
];

const showPanel = (page: Page, m: Mock) => page.evaluate((html) => (document.querySelector(".tl-scrim")?.remove(), document.body.insertAdjacentHTML("beforeend", html)), panel(m));
const hidePanel = (page: Page) => page.evaluate(() => document.querySelector(".tl-scrim")?.remove());

/** The level and the button on the open card, the card kept over his head as the town would place it at its new size. */
const onCard = (page: Page, m: Mock) =>
  page.evaluate(
    ([level, button]) => {
      const card = document.querySelector<HTMLElement>(".town-card")!;
      const t = new DOMMatrix(getComputedStyle(card).transform);
      const [w, h] = [card.offsetWidth, card.offsetHeight];
      card.querySelectorAll(".tl-lvl,.tl-i").forEach((e) => e.remove());
      card.classList.add("tl");
      card.querySelector("h2")!.insertAdjacentHTML("afterend", `<p class="tl-lvl">Level ${level}</p>${button}`);
      card.style.transform = `translate3d(${t.e - (card.offsetWidth - w) / 2}px, ${Math.max(8, t.f - (card.offsetHeight - h))}px, 0)`;
    },
    [m.level, infoButton(m.name)] as const,
  );

for (const s of shots)
  test(s.name, async ({ browser, baseURL }) => {
    const ctx = await browser.newContext({ baseURL, viewport: { width: s.width, height: s.height }, isMobile: s.mobile, hasTouch: s.mobile, deviceScaleFactor: s.scale, colorScheme: s.theme, serviceWorkers: "block" });
    await ctx.addInitScript((t) => {
      localStorage.setItem("brc.theme", t);
      localStorage.setItem("hunchess.tutorial.dismissed", "1");
    }, s.theme);
    const page = await ctx.newPage();
    const save = (what: string) => page.screenshot({ path: `${OUT}/${s.name}-${what}.png` });
    const main = !s.name.startsWith("size");
    // Boss Battle's stage, Big Boy picked: the button at the end of his name's row.
    await page.goto("/boss?nolanding");
    await asSignedIn(page, "levels");
    await page.reload();
    await page.addStyleTag({ content: CSS });
    await page.locator('.bs-tile[data-boss="bigboy"]').click();
    await page.waitForTimeout(1500);
    await page.evaluate((b) => {
      const side = document.querySelector<HTMLElement>('.bs-side[aria-label="Your boss"]')!;
      side.insertAdjacentHTML("beforeend", b);
      const name = side.querySelector<HTMLElement>(".bs-name")!;
      side.querySelector<HTMLElement>(".tl-i")!.style.top = `${name.offsetTop + name.offsetHeight / 2 - 20}px`;
    }, infoButton("Big Boy"));
    await save("boss-battle");
    if (main) {
      await showPanel(page, BIG_BOY);
      await save("boss-battle-panel");
    }
    // The town: his card, then the panel over it.
    await enterTown(page, "/town?nolanding");
    await page.addStyleTag({ content: `${CSS} .town-chat,.town-chat *{pointer-events:none!important}` });
    await tapInTown(page, "boss", "bigboy", page.getByRole("dialog", { name: "Big Boy", exact: true }));
    await page.evaluate(() => (window as unknown as { __townHold?: (on: boolean) => void }).__townHold?.(true));
    await onCard(page, BIG_BOY);
    await save("card");
    await showPanel(page, BIG_BOY);
    await save("panel");
    if (s.name === "phone-dark") {
      await hidePanel(page);
      await onCard(page, NEW);
      await showPanel(page, NEW);
      await save("panel-new");
      await hidePanel(page);
      await onCard(page, TWENTY);
      await save("card-twenty");
      await showPanel(page, TWENTY);
      await save("panel-twenty");
    }
    await ctx.close();
  });
