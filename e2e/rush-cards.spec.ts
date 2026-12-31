import { expect, type Page } from "@playwright/test";
import KEY from "../packages/app/src/sizes/key-sizes.json" with { type: "json" };
import { CARDS, CHAMPIONS } from "../packages/chess/src/rush/index.ts";
import { test } from "./helpers.ts";

/**
 * Rush's cards (docs/areas/rush.md): every one of them whole on the packs page and as My deck's big card, at every real size: its words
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
        // (The page's first load can take a slow machine more than the usual 5 s.)
        await expect(page.getByRole("heading", { name: `Pack ${pack} of 10`, exact: true })).toBeVisible({ timeout: 30_000 });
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
  test(`every champion's two texts are whole and readable, on the page for your ten and in the battle: ${size.name}`, async ({ browser }, info) => {
    test.skip((info.project.name === "phone") !== size.mobile, "the other project's size");
    test.setTimeout(120_000);
    const context = await browser.newContext({ viewport: { width: size.width, height: size.height }, isMobile: size.mobile, hasTouch: size.mobile, reducedMotion: "reduce" });
    const page = await context.newPage();
    const wrong: string[] = [];
    const check = async (where: string, id: string) => {
      const card = page.locator(`${where} .cf-whole[data-champ="${id}"]`).locator("visible=true");
      await expect(card).toBeVisible();
      const off = await card.evaluate((el, least) => {
        const [box, at] = [el.parentElement!.getBoundingClientRect(), document.createRange()];
        at.selectNodeContents(el.querySelector(".cf-words")!);
        const words = at.getBoundingClientRect();
        const edge = el.getBoundingClientRect();
        const over = Math.max(...[box, edge].flatMap((b) => [b.left - words.left, words.right - b.right, b.top - words.top, words.bottom - b.bottom])) + 2;
        const small = parseFloat(getComputedStyle(el.querySelector(".cf-words")!).fontSize) * window.visualViewport!.scale;
        return [...(over > 0.5 ? [`${over.toFixed(1)} px past its edge`] : []), ...(small < least - 0.05 ? [`${small.toFixed(1)} px tall`] : [])];
      }, LEAST(size.name));
      wrong.push(...off.map((o) => `${where} ${id}: ${o}`));
    };
    await page.goto("/?scene=rush-champs&nolanding");
    for (const [i, { id }] of CHAMPIONS.entries()) {
      await page.locator(".ck-all .rk-tile").nth(i).evaluate((el: HTMLElement) => el.click());
      await check(".ck-look", id);
    }
    // What lies over a head (his cost, and a dot for one in your ten or the number of more) hides less than a quarter of his picture, and its letters can be read.
    const marks = await page.locator(".ck-all .rk-tile").evaluateAll((tiles) =>
      tiles.map((tile) => {
        const pic = tile.querySelector(".cf-pic")!.getBoundingClientRect();
        const over = [...tile.querySelectorAll<HTMLElement>(".cf-cost, .ck-has")].map((mark) => {
          const m = mark.getBoundingClientRect();
          const letters = mark.textContent ? parseFloat(getComputedStyle(mark).fontSize) * window.visualViewport!.scale : 99;
          return { area: Math.max(0, Math.min(m.right, pic.right) - Math.max(m.left, pic.left)) * Math.max(0, Math.min(m.bottom, pic.bottom) - Math.max(m.top, pic.top)), letters };
        });
        return { hidden: over.reduce((s, o) => s + o.area, 0) / (pic.width * pic.height), letters: Math.min(...over.map((o) => o.letters)), has: tile.querySelector(".ck-has")?.textContent };
      }),
    );
    expect(Math.max(...marks.map((m) => m.hidden)), "the share of a picture that's covered").toBeLessThan(0.25);
    expect(Math.min(...marks.map((m) => m.letters)), "as drawn").toBeGreaterThan(8.95);
    expect(new Set(marks.map((m) => m.has))).toEqual(new Set(["", "×2", undefined]));
    await page.goto("/?scene=rush-champs-battle&nolanding");
    await expect(page.locator('.rb[data-phase="paused"]')).toBeVisible({ timeout: 60_000 });
    const first = page.locator(".rb-hand > .rb-slot").first();
    const mouse = await page.evaluate(() => matchMedia("(hover: hover) and (pointer: fine)").matches);
    for (const { id } of CHAMPIONS) {
      await page.evaluate((id) => void ((window as any).__rush.run.battle.sides[0].champs.cards[0] = id), id);
      await expect(first.locator(`[data-champ="${id}"]`)).toBeVisible();
      // (Under a mouse, or held by a finger: the finger's lets go without playing it.)
      const say = (type: string) => first.dispatchEvent(type, { pointerId: 1, pointerType: mouse ? "mouse" : "touch", button: 0, bubbles: true });
      await say(mouse ? "pointerenter" : "pointerdown");
      await check(":is(.rb-about, .rb-read)", id);
      await say(mouse ? "pointerleave" : "pointercancel");
    }
    await context.close();
    expect(wrong, size.name).toEqual([]);
  });
