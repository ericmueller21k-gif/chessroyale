import { expect, type Page } from "@playwright/test";
import KEY from "../packages/app/src/sizes/key-sizes.json" with { type: "json" };
import { CARDS } from "../packages/chess/src/rush/index.ts";
import { test } from "./helpers.ts";

/**
 * Rush's cards (docs/areas/rush.md): every one of them whole on the packs page, as My deck's big card and as it's read in a battle, at every real size: its words
 * inside its edge, clear of its picture, and big enough to read (as drawn: a tablet across shows a computer's page smaller). The ten best hold
 * only a pack's last cards, rare ones and up, so only those are looked at there.
 */
const LEAST = (size: string) => (size === "tablet across" ? 9 : 11);

const BEST = '.rk-best .rc:not([data-rarity="common"], [data-rarity="uncommon"])';

/** What's wrong with the cards on the page now, and which cards were looked at. */
const look = (page: Page, cardsIn: string, least: number) =>
  page.evaluate(
    ({ cardsIn, least }) => {
      const drawn = window.visualViewport!.scale;
      const wrong: string[] = [];
      const cards = [...document.querySelectorAll<HTMLElement>(cardsIn)].filter((c) => c.offsetWidth);
      for (const card of cards) {
        const say = (what: string) => wrong.push(`${card.dataset.card} (${card.className}): ${what}`);
        const edge = card.getBoundingClientRect();
        const picture = card.querySelector(".rc-pic")!.getBoundingClientRect();
        if (Math.min(picture.width, picture.height) * drawn < 24) say(`its picture is ${Math.round(picture.width)} x ${Math.round(picture.height)}`);
        for (const words of card.querySelectorAll<HTMLElement>(".rc-name, .rc-text, .rc-kind")) {
          const size = parseFloat(getComputedStyle(words).fontSize) * drawn;
          if (size < least - 0.05) say(`${words.className} is ${size.toFixed(1)} px tall`);
          const range = document.createRange();
          range.selectNodeContents(words);
          const at = range.getBoundingClientRect();
          const over = Math.max(edge.left - at.left, at.right - edge.right, edge.top - at.top, at.bottom - edge.bottom) + 2;
          if (over > 0.5) say(`${words.className} is ${over.toFixed(1)} px past its edge`);
          if (Math.min(at.right, picture.right) - Math.max(at.left, picture.left) > 1 && Math.min(at.bottom, picture.bottom) - Math.max(at.top, picture.top) > 1) say(`${words.className} is on its picture`);
        }
      }
      return { wrong, seen: cards.map((c) => c.dataset.card!) };
    },
    { cardsIn, least },
  );

for (const size of KEY)
  test(`every card is whole and readable: ${size.name}`, async ({ browser }, info) => {
    test.skip((info.project.name === "phone") !== size.mobile, "the other project's size");
    test.setTimeout(120_000);
    const context = await browser.newContext({ viewport: { width: size.width, height: size.height }, isMobile: size.mobile, hasTouch: size.mobile, reducedMotion: "reduce" });
    const page = await context.newPage();
    const wrong = new Set<string>();
    const seen = { packs: new Set<string>(), best: new Set<string>(), deck: new Set<string>() };
    const check = async (cardsIn: string, where: keyof typeof seen) => {
      const now = await look(page, cardsIn, LEAST(size.name));
      for (const w of now.wrong) wrong.add(`${where}: ${w}`);
      for (const id of now.seen) seen[where].add(id);
    };
    for (let ten = 0; ten < 9; ten++) {
      await page.goto(`/?scene=rush-packs&nolanding&all=${ten}`);
      const next = page.locator(".rk-foot .btn-primary");
      for (let pack = 1; pack <= 10; pack++) {
        await expect(page.getByRole("heading", { name: `Pack ${pack} of 10`, exact: true })).toBeVisible();
        if (pack % 5 === 0) await check(".rk-table .rc", "packs");
        await next.click();
      }
      await expect(page.getByRole("heading", { name: "Your 10 best cards" })).toBeVisible();
      await check(BEST, "best");
    }
    await page.goto("/?scene=rush-deck&nolanding&all=0");
    const have = page.locator(".rk-have .rk-tile");
    await expect(have).toHaveCount(87);
    for (let i = 0; i < 87; i++) {
      const id = await have.nth(i).evaluate((tile: HTMLElement) => (tile.click(), tile.querySelector<HTMLElement>(".rc")!.dataset.card!));
      await expect(page.locator(`.rk-look .rc[data-card="${id}"]`)).toBeVisible();
      await check(".rk-look .rc", "deck");
    }
    await context.close();
    expect([...wrong], size.name).toEqual([]);
    expect([seen.packs.size, seen.best.size, seen.deck.size], "how many cards each place showed").toEqual([87, 35, 87]);
  });

for (const size of KEY)
  test(`every card is whole and readable as it's read in a battle: ${size.name}`, async ({ browser }, info) => {
    test.skip((info.project.name === "phone") !== size.mobile, "the other project's size");
    const context = await browser.newContext({ viewport: { width: size.width, height: size.height }, isMobile: size.mobile, hasTouch: size.mobile, reducedMotion: "reduce" });
    const page = await context.newPage();
    await page.goto("/?scene=rush-battle&nolanding");
    await expect(page.locator(".rb-hand .rc")).toHaveCount(3, { timeout: 60_000 });
    const wrong = new Set<string>();
    // (Each is put in the hand under the mouse: over the board on a screen that stands up, in the side box on a wide one.)
    for (const id of CARDS.map((c) => c.id)) {
      await page.evaluate((id) => ((window as unknown as { __rush: { run: { battle: { sides: { hand: string[] }[] } } } }).__rush.run.battle.sides[0]!.hand = [id]), id);
      await page.locator(`.rb-hand .rc[data-card="${id}"]`).hover({ force: true });
      const read = page.locator(`:is(.rb-read, .rb-about) .rc[data-card="${id}"]:visible`);
      await expect(read).toHaveCount(1);
      const now = await look(page, `:is(.rb-read, .rb-about) .rc`, LEAST(size.name));
      for (const w of now.wrong) wrong.add(w);
      await page.mouse.move(1, 1);
    }
    await context.close();
    expect([...wrong], size.name).toEqual([]);
  });
