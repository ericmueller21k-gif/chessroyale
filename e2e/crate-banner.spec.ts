import { expect } from "@playwright/test";
import { CRATE_OPEN, bonusOddsLine, crateDef, itemDef } from "@chessroyale/core";
import { expectOpeningStart, giveCrates, named, test, watchOpening, expectSameBoxes } from "./helpers.ts";

// ("Show unowned" ticked (Dec 2): these tests are about the crates' pages, so the list shows every crate, held or not.)
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("hunchess.crates.showUnowned", "1"));
});

/**
 * Two crates (Beta Crate · Series 001 joined Winter, Oct 11, 2026): you choose one, its page shows its own boxes
 * (supply boxes or presents) and odds, and opening it spins its own boxes and lands on one of its own items. On a
 * phone and a computer, with nothing sideways-scrolling.
 */
test("crates: choose either crate; each shows its own boxes, spins them and opens to its own items", { tag: "@phone-only" }, async ({ page }) => {
  test.setTimeout(3 * 60_000);
  await named(page, "Two Crates");
  // (Each opens with a crate held and a key since Nov 9.)
  await giveCrates(page, "beta-001", 1, 2);
  await giveCrates(page, "winter-1", 1, 0);
  await page.goto("/shop?crates");
  await expect(page.locator(".series-crate-row")).toHaveCount(3); // (beta and winter, and the Mythic Crate: listed while none is held, Nov 27)
  for (const [id, box, boxName] of [
    ["beta-001", ".supply-art", "supply box"],
    ["winter-1", ".present-art:not(.supply-art)", "present"],
  ] as const) {
    const crate = crateDef(id)!;
    await page.locator(`.crate-row[data-crate="${id}"]`).click();
    await expect(page.locator(".crate-title")).toHaveText(crate.name.replace(" · ", " ")); // (the " · " drawn by CSS, Dec 2)
    // A row for each of the four tiers' boxes, then the Transcendent spin (Dec 2: the items open under them).
    await expect(page.locator(".tier-row")).toHaveCount(5);
    await expect(page.locator(".tier-row").first()).toContainText(`Common ${boxName}`);
    await expect(page.locator(".tier-row").last()).toContainText("Transcendent spin");
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
    // (Frame by frame from its layer's first frame: the same start as a boss crate's, shop.spec's Boingo test. Dec 2.)
    const watched = await watchOpening(page);
    // (The crate's odds under the opening, untouched from the tap to the card (Dec 2): drawn again as it started and as its answer came,
    // they took the phone's main thread on its first frames.)
    await page.evaluate(() => {
      const w = window as unknown as { __oddsChanged: number };
      w.__oddsChanged = 0;
      const mo = new MutationObserver((list) => void (w.__oddsChanged += list.length));
      for (const el of document.querySelectorAll(".crate-page .crate-inside, .crate-page .odds-more")) mo.observe(el, { subtree: true, childList: true, attributes: true, characterData: true });
    });
    await page.getByRole("button", { name: /Open · 1 key/ }).click();
    await expect(page.locator(`.spin-tile.present ${box}`).first()).toBeVisible({ timeout: 20_000 });
    // Its item's card, and Done the moment it shows, while it's still forming (Nov 25): it's seen all the same, so coming back to the
    // crates shows the list, not this reveal again (it was marked seen only once the card had formed, and a quick Done left it to resume).
    const early = await page.evaluate(
      () =>
        new Promise<{ name?: string; opacity: number }>((done) => {
          const tick = () => {
            const card = document.querySelector<HTMLElement>(".crate-opening .reveal-card");
            const button = [...(card?.querySelectorAll<HTMLButtonElement>(".reveal-actions button") ?? [])].find((b) => b.textContent?.includes("Done"));
            if (card && button && getComputedStyle(card).visibility === "visible") {
              const opacity = Number(getComputedStyle(card).opacity);
              const name = card.querySelector(".reveal-name")?.textContent?.trim();
              button.click();
              done({ name, opacity });
            } else requestAnimationFrame(tick);
          };
          tick();
        }),
    );
    // (The card names a Smiley Face with its expression, "Smiley Face · Smile" (core `itemName`): its base name is the crate's item.)
    expect(crate.items.map((i) => itemDef(i)!.name)).toContain(early.name?.replace(/ · .*$/, ""));
    expect(early.opacity, "Done tapped while the card was still forming").toBeLessThan(1);
    expectOpeningStart(await watched(), CRATE_OPEN);
    expect(await page.evaluate(() => (window as unknown as { __oddsChanged: number }).__oddsChanged), "the crate's odds under the opening untouched").toBe(0);
    await expect(page.getByTestId("crate-opening")).toHaveCount(0);
    expect(await page.evaluate(() => localStorage.getItem("hunchess-crate-unseen")), "seen once Done is tapped").toBeNull();
    await page.goto("/shop?crates");
    await expect(page.locator(".series-crate-row")).toHaveCount(3);
    await expect(page.getByTestId("crate-opening"), "no reveal resumed over the list").toHaveCount(0);
  }
});

/**
 * The crate pages' gambling warning (Eric, Nov 1): a small red ring, see-through in the middle, with a solid red "!" in it, at the top
 * right of the Crates tab and of each crate's page, always there and taking no room; a tap opens a short message box with a Close
 * button, which moves nothing; Close, Escape and a tap outside it close the box.
 */
test("crates: the gambling warning's red ring is always at the top of the crate pages and moves nothing; a tap opens its message box, Close puts it away", async ({ page }) => {
  await named(page, "Warned");
  await page.goto("/shop?crates");
  await expect(page.locator(".series-crate-row")).toHaveCount(3);
  // (The page's fonts in: what's measured here is the message box's effect, not a font arriving. Nov 13: the pixel font's swap moved the
  // rows under the crates' title 5 px between the two looks; that title now keeps one line height, and the fonts are preloaded.)
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  const ring = page.getByRole("button", { name: "Gambling warning" });
  const message = page.getByRole("dialog", { name: "Gambling warning" });
  const sideways = () => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  const boxes = (sel: string) => page.locator(sel).evaluateAll((els) => els.map((e) => Object.values(e.getBoundingClientRect().toJSON())));
  const near = async (name: string, content: string) => {
    // The ring is red, hollow in the middle with a solid red "!" in it, small, and in the page's top right corner area.
    await expect(ring, `${name}: always there`).toBeVisible();
    const look = await ring.evaluate((b) => {
      const svg = b.querySelector("svg")!;
      const circle = svg.querySelector("circle")!;
      const solid = [...svg.querySelectorAll("path, circle")].filter((e) => e !== circle);
      const css = getComputedStyle(b);
      return { color: css.color, hollow: circle.getAttribute("fill") === "none", solid: solid.length > 0 && solid.every((e) => e.getAttribute("fill") === "currentColor"), w: svg.getBoundingClientRect().width };
    });
    const [r, g, bl] = look.color.match(/\d+/g)!.map(Number);
    expect(r! > 180 && g! < 120 && bl! < 120, `${name}: red (${look.color})`).toBe(true);
    expect(look.hollow, `${name}: see-through in the middle`).toBe(true);
    expect(look.solid, `${name}: a solid "!"`).toBe(true);
    expect(look.w, `${name}: small`).toBeLessThanOrEqual(36);
    const b = (await ring.boundingBox())!;
    const hero = (await page.locator(content).first().boundingBox())!;
    const column = (await page.locator(".crates, .crate-page").first().boundingBox())!;
    const vw = page.viewportSize()!.width;
    // (The Crates tab's ring is in the coins pill at the top since Dec 6, at its right end; a crate's page keeps its corner.)
    const right = content === ".crates-score" ? (await page.locator(".shop-coins-buy").boundingBox())! : column;
    expect(b.x + b.width, `${name}: at the right of the page's column (the tab: of the coins pill)`).toBeGreaterThan(right.x + right.width - 12);
    expect(b.x + b.width, `${name}: not off the page`).toBeLessThanOrEqual(vw);
    expect(b.y, `${name}: near the top`).toBeLessThan(hero.y);
    expect(b.width, `${name}: a full tap target`).toBeGreaterThanOrEqual(40);
    // Opening and closing the message moves nothing else on the page.
    const before = await boxes(".crates > *:not(.gamble-ring):not(.locker-dialog-back), .crate-page > *:not(.gamble-ring):not(.locker-dialog-back), .shop-head, .area-tabs");
    await ring.click();
    await expect(message, `${name}: the message box`).toBeVisible();
    await expect(message).toContainText("Crates are chance, like gambling. Only spend money you're okay losing.");
    await expect(message).toHaveText("Crates are chance, like gambling. Only spend money you're okay losing.▶ Close");
    expectSameBoxes(await boxes(".crates > *:not(.gamble-ring):not(.locker-dialog-back), .crate-page > *:not(.gamble-ring):not(.locker-dialog-back), .shop-head, .area-tabs"), before, `${name}: nothing moved while it's open`);
    const m = (await message.boundingBox())!;
    expect(m.x, `${name}: inside the screen`).toBeGreaterThanOrEqual(0);
    expect(m.x + m.width, `${name}: inside the screen`).toBeLessThanOrEqual(vw);
    await message.getByRole("button", { name: "Close" }).click();
    await expect(message).toHaveCount(0);
    expectSameBoxes(await boxes(".crates > *:not(.gamble-ring):not(.locker-dialog-back), .crate-page > *:not(.gamble-ring):not(.locker-dialog-back), .shop-head, .area-tabs"), before, `${name}: nothing moved after it closes`);
    // (Escape, and a tap outside the box, close it too.)
    await ring.click();
    await expect(message).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(message).toHaveCount(0);
    await ring.click();
    await page.locator(".locker-dialog-back").click({ position: { x: 4, y: 4 } });
    await expect(message).toHaveCount(0);
    expect(await sideways(), `${name}: nothing sideways`).toBe(0);
  };
  // The Crates tab, then each crate's own page.
  await near("the Crates tab", ".crates-score");
  for (const id of ["beta-001", "winter-1"]) {
    await page.locator(`.crate-row[data-crate="${id}"]`).click();
    await expect(page.locator(".crate-hero")).toBeVisible();
    await near(`${id}'s page`, ".crate-hero");
    await page.getByRole("button", { name: "‹ Crates" }).click();
    await expect(page.locator(".series-crate-row")).toHaveCount(3);
  }
});

/**
 * The crate opening's "TRANSCENDENT!" banner (once "FISCHER RANDOM!") fits its words at every width (DECISIONS.md, "The computer's play
 * column, your icon, no sun"): on a computer it was cut off at both ends and top and bottom. Measured every animation
 * frame while it's up: the face and the words within the stage's width, the words within the band (its slanted edges
 * too), the band within the stage; and the words big enough to read.
 */
test("crates: the Transcendent banner fits its words, phone and computer, with readable text", async ({ page }) => {
  test.setTimeout(3 * 60_000);
  await named(page, "Crate Opener");
  await page.addInitScript(() => {
    const log: Record<string, number>[] = ((window as any).__fb = []);
    const tick = () => {
      const stage = document.querySelector<HTMLElement>(".fischer-stage");
      const band = stage?.querySelector<HTMLElement>(".fb-band");
      const words = stage?.querySelector<HTMLElement>(".fb-words");
      const text = stage?.querySelector<HTMLElement>(".fb-text");
      const sub = stage?.querySelector<HTMLElement>(".fb-sub");
      const face = stage?.querySelector<HTMLElement>(".fb-face");
      if (stage && band && words && text && sub && face) {
        const cs = getComputedStyle(band);
        const inner = band.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
        // The band slants 7° while the words stay level: how far each line's box stays inside the band's slanted
        // edges (its top-left corner under the top edge, its bottom-right above the bottom edge), once the slam has
        // settled (scale 1). Negative: cut off, as the tops of "FISCHER" were on an iPhone (Oct 15).
        const b = band.getBoundingClientRect();
        const tan = Math.tan((7 * Math.PI) / 180);
        const cx = (b.left + b.right) / 2;
        const cy = (b.top + b.bottom) / 2;
        // (In the stage's own pixels: on a computer the stage is scaled up whole since Nov 25, so the band's own sizes times its scale.)
        const k = stage.getBoundingClientRect().width / stage.offsetWidth || 1;
        const clear = (e: HTMLElement) => {
          const t = e.getBoundingClientRect();
          const top = cy - (k * band.offsetHeight) / 2 + k * parseFloat(cs.borderTopWidth) - tan * (t.left - cx);
          const bottom = cy + (k * band.offsetHeight) / 2 - k * parseFloat(cs.borderBottomWidth) - tan * (t.right - cx);
          return Math.min(t.top - top, bottom - t.bottom) / k;
        };
        const settled = ["1", "none"].includes(getComputedStyle(text).scale);
        log.push({
          clear: settled ? Math.min(clear(text), clear(sub)) : Infinity,
          // (The share of the stage's width the face and the words take.)
          wide: (face.offsetWidth + parseFloat(cs.columnGap) + Math.max(text.scrollWidth, sub.scrollWidth)) / stage.clientWidth,
          tall: words.offsetHeight - inner,
          face: face.offsetHeight - band.clientHeight,
          band: band.offsetHeight - stage.clientHeight,
          text: parseFloat(getComputedStyle(text).fontSize),
          sub: parseFloat(getComputedStyle(sub).fontSize),
        });
      }
      // (From the banner on, Dec 6, the Mythic Crate: the banner's own flash, which strip shows, the second strip's place.)
      const two = [...document.querySelectorAll<HTMLElement>(".crate-opening .cox-stage")].find((s) => s.querySelectorAll(".cox-track.sharp > *").length === 30);
      const fb = stage?.querySelector<HTMLElement>(".fb-flash");
      if (stage || (window as any).__two.length) {
        (window as any).__two.push({
          t: performance.now(),
          flash: fb && getComputedStyle(fb).display !== "none" ? Number(getComputedStyle(fb).opacity) : 0,
          banner: !!stage,
          strip: !!document.querySelector(".crate-opening .cox-stage:not(.cox-wait):not(.cox-ahead):not(.cox-bonus)"),
          shown: !!two && !two.matches(".cox-wait, .cox-ahead"),
          x: two ? new DOMMatrixReadOnly(getComputedStyle(two.querySelector(".cox-track.sharp")!).transform).m41 : null,
        });
      }
      requestAnimationFrame(tick);
    };
    (window as any).__two = [];
    requestAnimationFrame(tick);
  });
  const widths = test.info().project.name === "desktop" ? [1024, 1280, 1920] : [320, 390, 430];
  // (A crate held and a key each, since Nov 9.)
  await giveCrates(page, "beta-001", widths.length);
  for (const width of widths) {
    await page.setViewportSize({ width, height: 800 });
    await page.goto("/shop?crates&fischer=1");
    await page.locator('.crate-row[data-crate="beta-001"]').click();
    // (The test switch applies once your account says you may: this server's TEST_SWITCHES.)
    await expect(page.getByLabel("Land on Transcendent")).toBeChecked();
    await page.getByRole("button", { name: /Open · 1 key/ }).click();
    await expect(page.locator(".fischer-stage")).toBeVisible({ timeout: 20_000 });
    // (Landing on Transcendent hits with the shockwave, in its prism colors, before the banner: Dec 6, crate-open/shockwave.tsx.)
    await expect(page.locator(".crate-opening .cox-shock.trans")).toHaveCount(1);
    expect(await page.evaluate(() => document.querySelector(".crate-opening .cox-shock .cs-flash")?.getAnimations().length ?? 0)).toBeGreaterThan(0);
    await page.evaluate(() => ((window as any).__fb.length = 0));
    await expect(page.locator(".fischer-stage")).toHaveCount(0, { timeout: 10_000 });
    const log = await page.evaluate(() => (window as any).__fb as Record<string, number>[]);
    // (See the item, so the next opening doesn't resume at this one's reveal.)
    await page.getByRole("button", { name: "▶ Done" }).click({ timeout: 15_000 });
    // (Dec 6, Eric on the Mythic Crate: "a random white flash of a container" as the banner came up, and the second strip "goes way too
    // fast ... it kind of glitches". The banner's flash lit only its box here: none. Then a strip on every frame (the room showed empty
    // between the two), and the second strip shown at rest, still CRATE_OPEN.stillMs, its pull-back, then the spin, as the first.)
    const two = await page.evaluate(() => ((window as any).__two as { t: number; flash: number; banner: boolean; strip: boolean; shown: boolean; x: number | null }[]).splice(0));
    expect(Math.max(...two.map((f) => f.flash)), `${width}: the banner's flash box`).toBe(0);
    const up = two.findIndex((f) => f.shown);
    const moves = two.findIndex((f) => f.shown && f.x !== 0);
    expect(up, `${width}: the second strip shows`).toBeGreaterThan(0);
    expect(two.slice(0, up).every((f) => f.strip), `${width}: a strip on every frame until the second shows`).toBe(true);
    expect(two[up]!.x, `${width}: the second strip shows at rest`).toBe(0);
    expect(two[moves]!.t - two[up]!.t, `${width}: the second strip still from its first frame shown`).toBeGreaterThanOrEqual(CRATE_OPEN.stillMs - 20);
    expect(two[moves]!.x!, `${width}: its first move is the pull-back`).toBeGreaterThan(0);
    expect(log.length, `${width}`).toBeGreaterThan(20);
    const worst = (k: string) => Math.max(...log.map((r) => r[k]!));
    const least = (k: string) => Math.min(...log.map((r) => r[k]!));
    // (Room to spare across the width: an iPhone's or a Mac's font can run wider than headless Chrome's.)
    expect(worst("wide"), `${width}: share of the stage's width`).toBeLessThanOrEqual(0.9);
    expect(worst("tall"), `${width}: taller than the band by`).toBeLessThanOrEqual(1);
    expect(worst("face"), `${width}: the face taller than the band by`).toBeLessThanOrEqual(0);
    expect(worst("band"), `${width}: the band taller than the stage by`).toBeLessThanOrEqual(0);
    // (Settled frames were measured, and the words stay 2 px or more inside the slanted band in all of them.)
    expect(log.filter((r) => r.clear !== Infinity).length, `${width}: settled frames`).toBeGreaterThan(10);
    expect(least("clear"), `${width}: words inside the slanted band by`).toBeGreaterThanOrEqual(2);
    expect(least("text"), `${width}: text px`).toBeGreaterThanOrEqual(18);
    expect(least("sub"), `${width}: line px`).toBeGreaterThanOrEqual(11);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
  }
});

/**
 * The crate opening's own layer (Eric, Nov 24: "the full phone screen takes over ... using this blue and black background ... on desktop,
 * it can take up that middle space"; docs/decisions/2026-11-24-crate-open-build.md): on a phone the whole window, on a computer the
 * middle column between the side menu and the right column, top to bottom; the crate's page under it stays mounted and doesn't move,
 * so Done leaves it exactly as it was. CRATE_SHOTS=<dir> saves the stills (the spin, the open, the card).
 */
test("crates: the opening covers the whole phone screen or the computer's middle column, and Done leaves the page under it as it was", async ({ page }) => {
  test.setTimeout(2 * 60_000);
  const shots = process.env.CRATE_SHOTS;
  const name = test.info().project.name;
  await named(page, "Layer Opener");
  // (Two, so its "You have" line keeps its length: the page under it changes only by the one opened.)
  await giveCrates(page, "beta-001", 2, 2);
  await page.goto("/shop?crates");
  await page.locator('.crate-row[data-crate="beta-001"]').click();
  const open = page.getByRole("button", { name: /Open · 1 key/ });
  await open.scrollIntoViewIfNeeded();
  const where = () =>
    page.evaluate(() => {
      const r = document.querySelector(".crate-hero")!.getBoundingClientRect();
      return { y: scrollY, box: [r.left, r.top, r.width, r.height] };
    });
  const before = await where();
  await open.click();
  const layer = page.getByTestId("crate-opening");
  await expect(layer).toBeVisible();
  await expect(layer.locator(".cox-reel")).toBeVisible();
  const cover = await page.evaluate(() => {
    const r = document.querySelector('[data-testid="crate-opening"]')!.getBoundingClientRect();
    const frame = document.querySelector<HTMLElement>(".fd-root.framed");
    const px = (v: string) => parseFloat(getComputedStyle(frame!).getPropertyValue(v)) || 0;
    const wide = innerWidth >= 1024;
    // (What's on top at points across the layer, and just outside it on a computer: the side menu and the right column, uncovered.)
    const top = (x: number, y: number) => !!document.elementFromPoint(x, y)?.closest('[data-testid="crate-opening"]');
    return {
      rect: [r.left, r.top, r.right, r.bottom].map(Math.round),
      want: [wide ? px("--fd-menu") : 0, 0, innerWidth - (wide ? px("--fd-rail") : 0), innerHeight].map(Math.round),
      inside: [top(r.left + 2, r.top + 2), top(r.right - 2, r.top + 2), top(r.left + 2, r.bottom - 2), top(r.right - 2, r.bottom - 2), top((r.left + r.right) / 2, (r.top + r.bottom) / 2)],
      sides: wide ? [top(r.left - 4, innerHeight / 2), top(r.right + 4, innerHeight / 2)] : [],
      wide,
    };
  });
  expectSameBoxes(cover.rect, cover.want, "the layer's box");
  if (cover.wide) expect(cover.want[0], "a side menu's width").toBeGreaterThan(100);
  expect(cover.inside, "the layer on top at its corners and middle").toEqual([true, true, true, true, true]);
  expect(cover.sides, "the side columns uncovered").toEqual(cover.wide ? [false, false] : []);
  // Its size (Eric, Nov 25: "on the desktop, the present is too small ... the phone looks great"): on a computer the stage scaled up
  // whole to the middle column (the strip at least 60% of its width, the box half as big again as the phone's); on a phone as it was.
  const size = await page.evaluate(() => {
    const layer = document.querySelector<HTMLElement>('[data-testid="crate-opening"]')!;
    const stage = layer.querySelector<HTMLElement>(".cox-stage")!;
    const k = stage.getBoundingClientRect().width / stage.offsetWidth;
    return { k, strip: layer.querySelector(".cox-reel-window")!.getBoundingClientRect().width / layer.clientWidth, box: layer.querySelector<HTMLElement>(".cox-box")!.offsetWidth * k };
  });
  if (cover.wide) {
    expect(size.strip, "the strip's share of the column").toBeGreaterThanOrEqual(0.6);
    expect(size.box, "the box's width (px)").toBeGreaterThanOrEqual(1.25 * 150);
  } else expect(size.k, "the phone's stage at its own size").toBe(1);
  // The strip's middle on the layer's middle, phone and computer (Dec 2, the layout audit's item 8: it sat 30 to 45 px high).
  const middles = (sel: string) =>
    page.evaluate((sel) => {
      const mid = (e: Element) => { const r = e.getBoundingClientRect(); return (r.top + r.bottom) / 2; };
      return Math.round(mid(document.querySelector(sel)!) - mid(document.querySelector('[data-testid="crate-opening"]')!));
    }, sel);
  expect(Math.abs(await middles(".cox-reel-window")), "the strip's middle off the layer's (px)").toBeLessThanOrEqual(3);
  if (shots) {
    await expect(layer.locator(".cox-status")).toHaveText("");
    await page.waitForTimeout(1500);
    await page.screenshot({ path: `${shots}/${name}-1-spin.png` });
    // (The box shaking, then the beam: about 4.9 s and 5.3 s from the spin's start.)
    await page.waitForTimeout(3300);
    await page.screenshot({ path: `${shots}/${name}-2-open.png` });
    await page.waitForTimeout(500);
    await page.screenshot({ path: `${shots}/${name}-3-beam.png` });
  }
  const card = layer.locator(".reveal-card");
  await expect(card).toBeVisible({ timeout: 30_000 });
  // (The card forms round the item, then stands near the layer's middle. It hangs from a fixed line, where the item flies into its picture
  // (measured before its words are known), so its middle follows its height: 30 px at most on a phone, 60 on a computer, where it's
  // shorter for its width.)
  await page.waitForTimeout(800);
  expect(Math.abs(await middles(".cox-card")), "the card's middle off the layer's (px)").toBeLessThanOrEqual(cover.wide ? 60 : 30);
  if (shots) await page.screenshot({ path: `${shots}/${name}-4-card.png` });
  await card.getByRole("button", { name: "▶ Done" }).click();
  await expect(layer).toHaveCount(0);
  // The page under it as it was: in the same place, scrolled the same, its count gone down by the one opened.
  expectSameBoxes(await where(), before);
  await expect(page.getByRole("button", { name: /Open · 1 key/ })).toBeEnabled();
});

/**
 * The bonus crate (Eric, Nov 24; docs/decisions/2026-11-24-bonus-crate.md): forced here with the test switch ?bonus=winter-1 (the server
 * honors it only where TEST_SWITCHES is on; elsewhere its own 25% roll decides, and here none comes unless asked). After the item's card,
 * a beat, the BONUS! card over it (the item's card under it takes no tap) with the Winter Crate and "+1 crate key"; its OK goes back to
 * the item's card. The inventory has the crate, a bonus one, and its key at once; that crate's own opening gives no bonus, even asked.
 * CRATE_SHOTS=<dir> saves its still.
 */
test("crates: a bonus crate's card after the item's, the crate and its key in the inventory at once, and its own opening gives none", async ({ page }) => {
  test.setTimeout(2 * 60_000);
  const shots = process.env.CRATE_SHOTS;
  const name = test.info().project.name;
  await named(page, "Bonus Opener");
  await giveCrates(page, "beta-001", 1, 1);
  await page.goto("/shop?crates&bonus=winter-1");
  await page.locator('.crate-row[data-crate="beta-001"]').click();
  // Every crate's odds panel says it in one plain line.
  await expect(page.locator(".crate-bonus-odds")).toHaveText(bonusOddsLine());
  await expect(page.getByLabel("Bonus crate")).toBeChecked();
  await page.getByRole("button", { name: /Open · 1 key/ }).click();
  const layer = page.getByTestId("crate-opening");
  const item = layer.locator(".reveal-card:not(.cox-bonus-card)");
  await expect(item).toBeVisible({ timeout: 30_000 });
  const bonus = page.getByTestId("crate-bonus");
  await expect(bonus.getByRole("dialog", { name: "Bonus crate" })).toBeVisible({ timeout: 10_000 });
  await expect(bonus).toContainText("BONUS!");
  await expect(bonus.locator(".reveal-name")).toHaveText(crateDef("winter-1")!.name.replace(" · ", " ")); // (the series on its own line)
  await expect(bonus.locator(".cox-bonus-key")).toHaveText("+1 crate key");
  // Already in the inventory: the locker the opening answered (the Beta Crate and its key spent, the Winter Crate and its key in).
  type LockerNow = { seriesCrates: Record<string, number>; bonusCrates: Record<string, number>; keys: number };
  const locker = () => page.evaluate(async () => (await (await fetch("/api/locker")).json()) as LockerNow);
  expect(await locker()).toMatchObject({ seriesCrates: { "winter-1": 1 }, bonusCrates: { "winter-1": 1 }, keys: 1 });
  // While it's up, the item's card under it takes no tap.
  const covered = await page.evaluate(() => {
    const b = document.querySelector(".reveal-card:not(.cox-bonus-card) .reveal-actions button")!.getBoundingClientRect();
    return !!document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2)?.closest('[data-testid="crate-bonus"]');
  });
  expect(covered, "the item's buttons under the bonus").toBe(true);
  if (shots) {
    await page.waitForTimeout(900);
    await page.screenshot({ path: `${shots}/${name}-5-bonus.png` });
  }
  // A reload before its OK: the crate's reveal comes back (unseen), and the bonus card after it, the same crate (#923's re-review).
  await page.reload();
  await expect(item).toBeVisible({ timeout: 15_000 });
  await expect(bonus.getByRole("dialog", { name: "Bonus crate" })).toBeVisible({ timeout: 10_000 });
  await expect(bonus.locator(".reveal-name")).toHaveText(crateDef("winter-1")!.name.replace(" · ", " "));
  expect(await locker()).toMatchObject({ seriesCrates: { "winter-1": 1 }, bonusCrates: { "winter-1": 1 }, keys: 1 });
  await bonus.getByRole("button", { name: "▶ OK" }).click();
  await expect(bonus).toHaveCount(0);
  // Back to the item's card: no Beta Crate left (the bonus is a Winter Crate), so "Open another" is greyed.
  await expect(item.getByRole("button", { name: "▶ Open another" })).toBeDisabled();
  await item.getByRole("button", { name: "▶ Done" }).click();
  await expect(layer).toHaveCount(0);
  await page.getByRole("button", { name: "‹ Crates" }).click();
  await expect(page.locator('.crate-row[data-crate="winter-1"]')).toContainText("You have 1");
  await expect(page.getByTestId("keys-stat").locator("b")).toHaveText("1");
  // The bonus Winter Crate: "1 bonus"; its own opening gives none, even with the switch on.
  await expect(page.locator('.crate-row[data-crate="winter-1"]')).toContainText("You have 1 (1 bonus)");
  await page.locator('.crate-row[data-crate="winter-1"]').click();
  if (shots) await page.screenshot({ path: `${shots}/${name}-6-bonus-page.png`, fullPage: true });
  await page.getByRole("button", { name: /Open · 1 key/ }).click();
  await expect(layer.locator(".reveal-card")).toBeVisible({ timeout: 30_000 });
  await page.waitForTimeout(1500);
  await expect(bonus).toHaveCount(0);
  await layer.getByRole("button", { name: "▶ Done" }).click();
  expect(await locker()).toMatchObject({ seriesCrates: {}, bonusCrates: {}, keys: 0 });
});

/**
 * The bonus card can't be skipped or tapped through (the review, Nov 25). M2: "Done" tapped as the item's card forms (before the bonus
 * card's beat) shows the bonus card instead of closing, and the crate stays unseen until its OK. M1: a double tap on OK (it sits over
 * "Open another") closes the bonus card and opens nothing: the item's buttons stay inert a beat; then the focus is back on them.
 */
test("crates: the bonus card can't be skipped by a fast Done, and a double tap on its OK opens no other crate", async ({ page }) => {
  test.setTimeout(2 * 60_000);
  await named(page, "Fast Opener");
  await giveCrates(page, "beta-001", 2, 2);
  await page.goto("/shop?crates&bonus=winter-1");
  await page.locator('.crate-row[data-crate="beta-001"]').click();
  await page.getByRole("button", { name: /Open · 1 key/ }).click();
  const layer = page.getByTestId("crate-opening");
  const item = layer.locator(".reveal-card:not(.cox-bonus-card)");
  const bonus = page.getByTestId("crate-bonus");
  // M2: Done the moment the item's card has formed (in the page, on the frame it does: well inside the bonus card's 700 ms beat).
  await page.evaluate(
    () =>
      new Promise<void>((done) => {
        const tick = () => {
          const card = document.querySelector<HTMLElement>(".crate-opening .reveal-card:not(.cox-bonus-card)");
          const button = [...(card?.querySelectorAll<HTMLButtonElement>(".reveal-actions button") ?? [])].find((b) => b.textContent?.includes("Done"));
          if (card && button && getComputedStyle(card).visibility === "visible" && getComputedStyle(card).opacity === "1" && !document.querySelector('[data-testid="crate-bonus"]')) {
            button.click();
            done();
          } else requestAnimationFrame(tick);
        };
        tick();
      }),
  );
  // Its OK takes no tap until the card has faded in (#923's re-review, Nov 25: a double tap on Done landed on it while see-through): every
  // frame from the card's first to its data-ready, what's under the OK's middle is never the OK.
  const frames = await page.evaluate(
    () =>
      new Promise<{ opacity: number; hit: boolean }[]>((done) => {
        const out: { opacity: number; hit: boolean }[] = [];
        const tick = () => {
          const card = document.querySelector<HTMLElement>(".cox-bonus-card");
          const ok = card?.querySelector("button");
          if (card && ok && getComputedStyle(card).visibility === "visible") {
            if (card.dataset.ready !== undefined) return done(out);
            const r = ok.getBoundingClientRect();
            out.push({ opacity: Number(getComputedStyle(card).opacity), hit: document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)?.closest("button") === ok });
          }
          requestAnimationFrame(tick);
        };
        tick();
      }),
  );
  expect(frames.length, "frames of its fade-in seen").toBeGreaterThan(3);
  expect(frames.filter((f) => f.hit), "the OK took no tap while fading in").toEqual([]);
  await expect(bonus.getByRole("dialog", { name: "Bonus crate" })).toBeVisible();
  await expect(layer, "Done showed the bonus first, not closing").toBeVisible();
  // (Unseen until its OK: leave now and both wait for you.)
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem("hunchess-crate-unseen") ?? "null")?.bonus)).toEqual({ crate: "winter-1", key: true });
  const ok = bonus.getByRole("button", { name: "▶ OK" });
  await expect(ok, "the dialog takes the focus").toBeFocused();
  // M1: OK, then at once a second tap on "Open another" (a Beta Crate and a key are left, so it's live). OK sits over it or over Done
  // (as the item's words wrap them), so a double tap on OK lands there.
  await bonus.evaluate((el) => Promise.all(el.getAnimations({ subtree: true }).map((x) => x.finished)));
  const [o, a] = [(await ok.boundingBox())!, (await item.getByRole("button", { name: "▶ Open another" }).boundingBox())!];
  const name = await item.locator(".reveal-name").textContent();
  await page.mouse.click(o.x + o.width / 2, o.y + o.height / 2);
  await page.mouse.click(a.x + a.width / 2, a.y + a.height / 2);
  await expect(bonus).toHaveCount(0);
  await page.waitForTimeout(1000);
  await expect(item.locator(".reveal-name"), "the same item's card, no new opening").toHaveText(name!);
  await expect(layer.locator(".cox-status")).toHaveText("");
  type LockerNow = { seriesCrates: Record<string, number>; bonusCrates: Record<string, number>; keys: number };
  expect(await page.evaluate(async () => (await (await fetch("/api/locker")).json()) as LockerNow)).toMatchObject({
    seriesCrates: { "beta-001": 1, "winter-1": 1 },
    bonusCrates: { "winter-1": 1 },
    keys: 2,
  });
  expect(await page.evaluate(() => localStorage.getItem("hunchess-crate-unseen")), "seen once its OK is tapped").toBeNull();
  // The focus back on the item's card (its first button), which works again.
  await expect(item.getByRole("button", { name: "▶ Wear" })).toBeFocused();
  await item.getByRole("button", { name: "▶ Done" }).click();
  await expect(layer).toHaveCount(0);
});

/** The client's ?bonus=0 (#923's re-review, Nov 25): the Bonus crate box unchecked, the opening asks for none, and none comes. */
test("crates: ?bonus=0 leaves the Bonus crate box unchecked and the opening gives no bonus card", { tag: "@phone-only" }, async ({ page }) => {
  test.setTimeout(2 * 60_000);
  await named(page, "No Bonus");
  await giveCrates(page, "beta-001", 1, 1);
  await page.goto("/shop?crates&bonus=0");
  await page.locator('.crate-row[data-crate="beta-001"]').click();
  await expect(page.getByLabel("Bonus crate")).not.toBeChecked();
  const asked = page.waitForRequest((r) => r.url().endsWith("/api/locker/open"));
  await page.getByRole("button", { name: /Open · 1 key/ }).click();
  expect(((await asked).postDataJSON() as { bonus?: unknown }).bonus, "no bonus asked for").toBeUndefined();
  const layer = page.getByTestId("crate-opening");
  await expect(layer.locator(".reveal-card")).toBeVisible({ timeout: 30_000 });
  await page.waitForTimeout(1500);
  await expect(page.getByTestId("crate-bonus")).toHaveCount(0);
  await layer.getByRole("button", { name: "▶ Done" }).click();
  await expect(layer).toHaveCount(0);
});
