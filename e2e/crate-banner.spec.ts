import { expect, type Locator, type Page } from "@playwright/test";
import { CRATE_OPEN, ETCHINGS, bonusOddsLine, crateDef, itemDef, itemName } from "@chessroyale/core";
import { expectOpeningStart, giveCrates, named, test, watchOpening, expectSameBoxes } from "./helpers.ts";
import KEY_SIZES from "../packages/app/src/sizes/key-sizes.json" with { type: "json" };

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
  await expect(page.locator(".series-crate-row")).toHaveCount(4); // (beta, winter and spring (Dec 17), and the Mythic Crate: listed while none is held, Nov 27)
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
    await expect(page.locator(".series-crate-row")).toHaveCount(4);
    await expect(page.getByTestId("crate-opening"), "no reveal resumed over the list").toHaveCount(0);
  }
});

/**
 * The crate pages' gambling warning (Eric, Nov 1): a small red ring, see-through in the middle, with a solid red "!" in it, at the
 * right end of the coins pill on the Crates tab and on each crate's page, always there and taking no room; a tap opens a short message box with a Close
 * button, which moves nothing; Close, Escape and a tap outside it close the box.
 */
test("crates: the gambling warning's red ring is always at the top of the crate pages and moves nothing; a tap opens its message box, Close puts it away", async ({ page }) => {
  await named(page, "Warned");
  await page.goto("/shop?crates");
  await expect(page.locator(".series-crate-row")).toHaveCount(4);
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
    const vw = page.viewportSize()!.width;
    // (Since Dec 6 the ring is in the coins pill at the top, at its right end, on the Crates tab and on every crate's page.)
    const right = (await page.locator(".shop-coins-buy").boundingBox())!;
    expect(b.x + b.width, `${name}: at the right end of the coins pill`).toBeGreaterThan(right.x + right.width - 12);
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
    await expect(page.locator(".series-crate-row")).toHaveCount(4);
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
 * The bonus crate opens itself (Eric, Dec 23: "it automatically opens it right there"; docs/decisions/2026-12-23-bonus-crate-opens.md),
 * forced here with the test switch ?bonus=winter-1 (the server honors it only where TEST_SWITCHES is on; elsewhere its own 25% roll
 * decides). After the item's card, "BONUS!" with the Winter Crate and no button, then that crate's own opening with no tap, the stage in its
 * place all along, and at the end both items on the card, a tap away from each other. Both are in the locker from the start, and no crate or
 * key ever is. CRATE_SHOTS=<dir> saves its stills.
 */
type LockerNow = { items: { id: string; def: string; seed: number }[]; equipped: Record<string, string>; seriesCrates: Record<string, number>; bossCrates: Record<string, number>; bonusCrates: Record<string, number>; keys: number };
const lockerOf = (page: Page) => page.evaluate(async () => (await (await fetch("/api/locker")).json()) as LockerNow);
const UNSEEN = "hunchess-crate-unseen";
/** The bonus's parts in the opening: the first card (or the end's), "BONUS!" and the two items' tiles. */
const bonusParts = (page: Page) => {
  const layer = page.getByTestId("crate-opening");
  return { layer, card: layer.locator(".reveal-card:not(.cox-bonus-card)"), bonus: page.getByTestId("crate-bonus"), pair: layer.getByTestId("reveal-pair") };
};
/** Opens the Beta Crate's page (`n` held, a key each) with `?bonus=<crate>`, and its Open tapped. */
async function openWithBonus(page: Page, who: string, n: number, bonus: string) {
  await named(page, who);
  await giveCrates(page, "beta-001", n, n);
  await page.goto(`/shop?crates&bonus=${bonus}`);
  await page.locator('.crate-row[data-crate="beta-001"]').click();
  await expect(page.getByLabel("Bonus crate")).toBeChecked();
}

test("crates: a bonus crate opens itself after the item's card, and both items are on the card at the end", async ({ page }) => {
  test.setTimeout(2 * 60_000);
  const shots = process.env.CRATE_SHOTS;
  const name = test.info().project.name;
  const { layer, card, bonus, pair } = bonusParts(page);
  await openWithBonus(page, "Bonus Opener", 1, "winter-1");
  // Every crate's odds panel says it in one plain line.
  await expect(page.locator(".crate-bonus-odds")).toHaveText(bonusOddsLine());
  await page.getByRole("button", { name: /Open · 1 key/ }).click();
  await expect(card).toBeVisible({ timeout: 30_000 });
  const first = (await card.locator(".reveal-name").textContent())!;
  const place = () => layer.locator(".cox-stages").evaluate((el) => (({ x, y, width, height }) => [x, y, width, height].map(Math.round))(el.getBoundingClientRect()));
  const before = await place();
  // "BONUS!": the crate, no button, and no word of a crate or key to keep.
  await expect(bonus).toBeVisible({ timeout: 10_000 });
  await expect(bonus.locator(".cox-bonus-card")).toHaveText(`BONUS!${crateDef("winter-1")!.name.replace(" · ", " ")}`);
  await expect(bonus.getByRole("button")).toHaveCount(0);
  if (shots) {
    await page.waitForTimeout(700);
    await page.screenshot({ path: `${shots}/${name}-5-bonus.png` });
  }
  // Both items are in the locker already, and nothing else.
  const locker = await lockerOf(page);
  expect(locker.items).toHaveLength(2);
  expect(locker).toMatchObject({ seriesCrates: {}, bossCrates: {}, bonusCrates: {}, keys: 0 });
  // With no tap, the Winter Crate's own opening: its name, its presents on the strip, the stage where it was.
  await expect(layer.locator(".cox-stage:not(.cox-wait) .present-art").first()).toBeVisible({ timeout: 15_000 });
  await expect(bonus).toHaveCount(0);
  await expect(layer.locator(".cox-head .ff-title")).toHaveText(crateDef("winter-1")!.name.replace(" · ", " "));
  expect(await place(), "the stage stays put").toEqual(before);
  // The end: the bonus's item on the card, and both on their tiles with their names; a tap changes which one is big.
  // (The first is tapped on the first frame the card shows, still forming: the opening still counts as seen, below. Dec 30.)
  await pair.getByRole("button").first().evaluate(
    (b: HTMLElement) =>
      new Promise<void>((done) => {
        const tick = () => (getComputedStyle(b).visibility === "visible" ? (b.click(), done()) : requestAnimationFrame(tick));
        tick();
      }),
    undefined,
    { timeout: 45_000 },
  );
  await expect(card.locator(".reveal-name")).toHaveText(first);
  await pair.getByRole("button").last().click();
  // (Nothing scrolls the layer, even a box pushed far below it: a tap while the card still formed slid the stage up 25 px, Dec 24.)
  const slid = await layer.evaluate((el) => {
    const low = el.appendChild(document.createElement("div"));
    low.style.cssText = "position: absolute; top: 200%; width: 1px; height: 1px";
    low.scrollIntoView();
    const by = el.scrollTop;
    low.remove();
    return by;
  });
  expect(slid, "the layer's own scroll").toBe(0);
  await expect(pair.getByRole("button")).toHaveCount(2);
  await expect(pair.getByRole("button").first()).toHaveText(first);
  await expect(card.locator(".reveal-name")).toHaveText((await pair.getByRole("button").last().textContent())!);
  await pair.getByRole("button").first().click();
  await expect(card.locator(".reveal-name")).toHaveText(first);
  await expect(pair.getByRole("button").first()).toHaveAttribute("aria-pressed", "true");
  await expect(layer.locator(".cox-head .ff-title")).toHaveText(crateDef("beta-001")!.name.replace(" · ", " "));
  expect(await place()).toEqual(before);
  if (shots) await page.screenshot({ path: `${shots}/${name}-6-both.png` });
  // (Seen once its card has formed.)
  await expect.poll(() => page.evaluate((k) => localStorage.getItem(k), UNSEEN), { message: "seen" }).toBeNull();
  // No Beta Crate left, so "Open another" is greyed; no Winter Crate came.
  await expect(card.getByRole("button", { name: "▶ Open another" })).toBeDisabled();
  await card.getByRole("button", { name: "▶ Done" }).click();
  await expect(layer).toHaveCount(0);
  await page.getByRole("button", { name: "‹ Crates" }).click();
  await expect(page.locator('.crate-row[data-crate="winter-1"]')).toContainText("You have none");
  await expect(page.getByTestId("keys-stat").locator("b")).toHaveText("0");
});

/** Taps the first card's `button` on the frame the card has formed: well inside its moment before the bonus. */
const tapFirstCard = (page: Page, button: string) =>
  page.evaluate(
    (label) =>
      new Promise<void>((done) => {
        const tick = () => {
          const card = document.querySelector<HTMLElement>(".crate-opening .reveal-card:not(.cox-bonus-card)");
          const b = [...(card?.querySelectorAll<HTMLButtonElement>(".reveal-actions button") ?? [])].find((x) => x.textContent?.includes(label));
          if (card && b && getComputedStyle(card).visibility === "visible" && getComputedStyle(card).opacity === "1" && !document.querySelector('[data-testid="crate-bonus"]')) {
            b.click();
            done();
          } else requestAnimationFrame(tick);
        };
        tick();
      }),
    button,
  );

/**
 * A tap on the first card before "BONUS!" is never lost (the director, Dec 23): Done and Open another bring the bonus at once (neither
 * closes nor opens a crate), Wear wears the item and the bonus comes on its own. Leaving part way (a reload) comes back to both items.
 */
test("crates: Done on the first card goes to the bonus, and leaving during its opening comes back to both items", async ({ page }) => {
  test.setTimeout(2 * 60_000);
  const { layer, card, bonus, pair } = bonusParts(page);
  await openWithBonus(page, "Fast Opener", 1, "winter-1");
  await page.getByRole("button", { name: /Open · 1 key/ }).click();
  await tapFirstCard(page, "Done");
  await expect(bonus, "Done brought the bonus at once").toBeVisible({ timeout: 500 });
  await expect(layer).toBeVisible();
  // While it's up, the first card under it takes no tap or key.
  await expect(card.locator(".reveal-actions")).toHaveJSProperty("inert", true);
  await expect(layer.locator(".cox-stage:not(.cox-wait) .present-art").first()).toBeVisible({ timeout: 15_000 });
  const locker = await lockerOf(page);
  expect(locker.items).toHaveLength(2);
  // Left during the bonus's strip: both wait, and are on the card at once (a Smiley Face by its expression too, `itemName`).
  await page.reload();
  await expect(pair).toBeVisible({ timeout: 15_000 });
  expect((await pair.getByRole("button").allTextContents()).sort()).toEqual(locker.items.map((i) => itemName(i)).sort());
  expect(await page.evaluate((k) => localStorage.getItem(k), UNSEEN), "seen now").toBeNull();
  await page.waitForTimeout(1800);
  await expect(bonus, "it isn't opened again").toHaveCount(0);
  await card.getByRole("button", { name: "▶ Done" }).click();
  await expect(layer).toHaveCount(0);
  expect((await lockerOf(page)).items, "the same two items").toHaveLength(2);
});

/**
 * An opening is shown once and never costs a second crate (Dec 24): after a reload brings its reveal back, Done and Open open the next
 * crate (the same reveal showed again and nothing opened); and an Open whose answer was lost on the way shows its item at the next Open
 * (it used up another crate, or, with none left, said you needed one).
 */
test("crates: a reveal that came back after a reload isn't shown again, and an Open whose answer was lost shows its item at the next Open", { tag: "@phone-only" }, async ({ page }) => {
  test.setTimeout(3 * 60_000);
  const { layer, card } = bonusParts(page);
  const open = page.getByRole("button", { name: /Open · 1 key/ });
  const items = async () => (await lockerOf(page)).items.map((i) => i.id);
  await named(page, "Once Opener");
  await giveCrates(page, "beta-001", 2, 2);
  await page.goto("/shop?crates");
  await page.locator('.crate-row[data-crate="beta-001"]').click();
  await open.click();
  await expect.poll(() => page.evaluate((k) => localStorage.getItem(k), UNSEEN)).not.toBeNull();
  await page.reload();
  await expect(card).toBeVisible({ timeout: 20_000 });
  const first = await items();
  await card.getByRole("button", { name: "▶ Done" }).click();
  await expect(layer).toHaveCount(0);

  // The last crate: the server opens it, and neither answer (the try and its retry) reaches the phone.
  await page.route("**/api/locker/open", async (r) => (await r.fetch(), await r.abort()));
  await open.click();
  await expect(layer.locator(".cox-status.error")).toBeVisible({ timeout: 20_000 });
  const both = await items();
  expect(both.length, "the next crate opened").toBeGreaterThan(first.length);
  await page.unroute("**/api/locker/open");
  await layer.getByRole("button", { name: "▶ Done" }).click();
  await open.click();
  await expect(card).toBeVisible({ timeout: 40_000 });
  await expect(layer.locator(".cox-status.error")).toHaveCount(0);
  expect(await items(), "the same opening's items, no other crate").toEqual(both);

  // Wear with the connection cut: the button goes back to Wear, with no page error (it was an unhandled one), and works once it's back.
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const wear = card.getByRole("button", { name: "▶ Wear" });
  await expect(card.locator(".reveal-actions:not(.quiet)")).toBeVisible();
  await page.route("**/api/locker/equip", (r) => r.abort());
  const cut = page.waitForEvent("requestfailed", (r) => r.url().includes("/api/locker/equip"));
  await wear.click();
  await cut;
  await expect(wear).toBeEnabled();
  await page.unroute("**/api/locker/equip");
  await wear.click();
  await expect(card.getByRole("button", { name: "Wearing it" })).toBeDisabled();
  expect(errors).toEqual([]);
});

test("crates: Wear on the first card wears it and the bonus still comes; Open another waits for the bonus, then opens another", async ({ page }) => {
  test.setTimeout(3 * 60_000);
  const { layer, card, bonus, pair } = bonusParts(page);
  await openWithBonus(page, "Wear Opener", 2, "winter-1");
  await page.getByRole("button", { name: /Open · 1 key/ }).click();
  await tapFirstCard(page, "Wear");
  await expect(bonus).toBeVisible({ timeout: 10_000 });
  await expect(pair).toBeVisible({ timeout: 60_000 });
  await pair.getByRole("button").first().click();
  await expect(card.getByRole("button", { name: "Wearing it" })).toBeDisabled();
  const one = await lockerOf(page);
  expect(Object.values(one.equipped)).toHaveLength(1);
  // Open another, from the end card: the second Beta Crate, from its start.
  await card.getByRole("button", { name: "▶ Open another" }).click();
  await expect(pair).toHaveCount(0);
  await expect.poll(async () => (await lockerOf(page)).seriesCrates["beta-001"] ?? 0).toBe(0);
  await tapFirstCard(page, "Open another").catch(() => undefined);
  await expect(bonus).toBeVisible({ timeout: 40_000 });
  await expect(pair).toBeVisible({ timeout: 60_000 });
  expect((await lockerOf(page)).items).toHaveLength(4);
  await expect(card.getByRole("button", { name: "▶ Open another" })).toBeDisabled();
  await card.getByRole("button", { name: "▶ Done" }).click();
  await expect(layer).toHaveCount(0);
});

/**
 * A Transcendent ride as the bonus whose drawing never downloads (Dec 23): its strip waits a while and no more, then opens to the end card.
 * With reduced motion too, on the smallest phone. The server's answer is changed on its way here (its roll is its own); the item's picture is just missing.
 */
for (const motion of ["no-preference", "reduce"] as const)
  test(`crates: a Transcendent ride as the bonus, its drawing never downloading, still ends on both items (motion: ${motion})`, { tag: "@phone-only" }, async ({ page }) => {
    test.setTimeout(3 * 60_000);
    await page.emulateMedia({ reducedMotion: motion });
    await page.setViewportSize({ width: 360, height: 640 });
    const { layer, card, bonus, pair } = bonusParts(page);
    await page.route("**/assets/balloon-pup*.js", () => undefined);
    await page.route("**/api/locker/open", async (route) => {
      const res = await route.fetch();
      const body = (await res.json()) as { opened: { item: { def: string }; roll: { def: string; fischer: boolean } } };
      body.opened.item.def = body.opened.roll.def = "balloon-pup";
      body.opened.roll.fischer = true;
      await route.fulfill({ response: res, json: body });
    });
    await openWithBonus(page, "Ride Opener", 1, "boss-tiger");
    await page.getByRole("button", { name: /Open · 1 key/ }).click();
    await expect(bonus).toBeVisible({ timeout: 40_000 });
    await expect(layer.locator(".fischer-stage")).toBeVisible({ timeout: 30_000 });
    await expect(pair).toBeVisible({ timeout: 45_000 });
    await expect(card.locator(".reveal-name")).toHaveText(itemDef("balloon-pup")!.name);
    // The smallest key size: the whole card on the screen, and the risen item on its picture.
    const measure = () =>
      layer.evaluate((l) => {
        const box = (q: string) => l.querySelector(q)!.getBoundingClientRect();
        const mid = (r: DOMRect) => [r.x + r.width / 2, r.y + r.height / 2, r.width];
        const [item, art] = [mid(box(".cox-item")), mid(box(".cox-card-art"))];
        return { spare: l.getBoundingClientRect().bottom - box(".reveal-actions button:last-child").bottom, off: Math.max(...item.map((v, i) => Math.abs(v - art[i]!))) };
      });
    // (Polled: the card shows about 0.1 s before the item has settled on it.)
    await expect.poll(async () => (await measure()).off).toBeLessThan(2);
    expect((await measure()).spare).toBeGreaterThan(0);
    await card.getByRole("button", { name: "▶ Done" }).click();
    await expect(layer).toHaveCount(0);
  });

/** The tallest end card (shiny, an etching, the longest description: scene `bonus-opening`) on an upright tablet, the tightest: its foot was cut. */
test("crates: the end card with both items ends above the page's foot on an upright tablet", { tag: "@phone-only" }, async ({ page }) => {
  await page.setViewportSize({ width: 768, height: 1024 });
  await page.goto("/?scene=bonus-opening");
  const { card, pair } = bonusParts(page);
  await expect(pair).toBeVisible({ timeout: 60_000 });
  await expect(card.getByTestId("reveal-etching")).toBeVisible();
  await expect(card.locator(".reveal-shiny")).toBeVisible();
  // (Polled: the card's last scale-in frames.)
  await expect.poll(async () => { const b = (await card.boundingBox())!; return 1024 - (b.y + b.height); }).toBeGreaterThanOrEqual(8);
});

/** Every etching's name whole in the reveal's cream box (Dec 24: "Knights taken …"), inside the card, the box as tall as ever so nothing under it moves. */
test("crates: every etching's name is whole on the reveal card, at every key size", { tag: "@phone-only" }, async ({ page }) => {
  await page.setViewportSize({ width: 430, height: 932 });
  await page.goto("/?scene=bonus-opening");
  await expect(bonusParts(page).pair).toBeVisible({ timeout: 60_000 });
  const names = ETCHINGS.filter((e) => e.stat.kind !== "grand").map((e) => e.name);
  // (Read, not a number: the device's own font sets it, 57 px with Inter and 56 with CI's.)
  const tall = await page.getByTestId("reveal-etching").evaluate((el) => (el as HTMLElement).offsetHeight);
  const longest = names.reduce((a, b) => (b.length > a.length ? b : a));
  for (const { width, height } of KEY_SIZES) {
    // ("In game" stays beside the longest name, fitted as the app fits it, 200 ms after a resize (Fit.tsx): hidden on a small phone, Dec 30.)
    await page.getByTestId("reveal-etching").locator(".ss-row-name").evaluate((el, n) => void (el.textContent = n), longest);
    await page.setViewportSize({ width, height });
    await page.waitForTimeout(400);
    await expect(page.getByTestId("reveal-etching").locator(".ss-own"), `${width} × ${height}`).toBeVisible();
    // (Each name in the row the scene draws, two pieces and "×"; one piece for a name that isn't "… taken with …".)
    const bad = await page.getByTestId("reveal-etching").evaluate((el, [names, tall]) => {
      const box = el as HTMLElement;
      const name = box.querySelector<HTMLElement>(".ss-row-name")!;
      const card = box.closest<HTMLElement>(".reveal-card")!;
      return names.flatMap((n) => {
        name.textContent = n;
        name.style.fontSize = "";
        box.querySelector<HTMLElement>(".ss-mark img:last-child")!.style.display = n.includes(" taken with ") ? "" : "none";
        const small = parseFloat(getComputedStyle(name).fontSize) < 11;
        const out = box.offsetWidth > card.clientWidth - 28;
        return name.scrollWidth > name.clientWidth || small || out || box.offsetHeight !== tall ? [`${n}: ${name.scrollWidth} in ${name.clientWidth} px, the box ${box.offsetWidth} × ${box.offsetHeight}`] : [];
      });
    }, [names, tall] as const);
    expect(bad, `${width} × ${height}`).toEqual([]);
  }
});

/**
 * Bonus crates held from before Dec 23 stay yours: the row counts them, they open with their key as any crate, and give no bonus, even
 * asked. And an opening left unseen by the older app, its bonus a crate you were given, comes back to its item's card alone.
 */
test("crates: a bonus crate held from before opens as ever and gives none; an older app's unseen opening comes back to its item", { tag: "@phone-only" }, async ({ page }) => {
  test.setTimeout(2 * 60_000);
  const { layer, card, bonus, pair } = bonusParts(page);
  // (The narrowest phone: the line keeps to one row.)
  await page.setViewportSize({ width: 320, height: 568 });
  await named(page, "Bonus Holder");
  await giveCrates(page, "bonus:winter-1", 1, 1);
  await page.goto("/shop?crates&bonus=beta-001");
  const row = page.locator('.crate-row[data-crate="winter-1"]');
  await expect(row).toContainText("You have 1 (1 bonus)");
  await row.click();
  // Its page says it gives no bonus item, in the box of the odds' row: the same height as the row under it.
  const none = page.getByText("This crate gives no bonus item.");
  await expect(none).toBeVisible();
  await expect(page.locator(".crate-bonus-odds")).toHaveCount(0);
  const tall = async (l: Locator) => Math.round((await l.boundingBox())!.height);
  expect(await tall(none)).toBe(await tall(page.locator(".odds-more summary").first()));
  if (process.env.CRATE_SHOTS) await page.screenshot({ path: `${process.env.CRATE_SHOTS}/held-bonus.png`, fullPage: true });
  const answer = page.waitForResponse((r) => r.url().endsWith("/api/locker/open"));
  await page.getByRole("button", { name: /Open · 1 key/ }).click();
  const { roll, item } = (await (await answer).json()) as { roll: object; item: { def: string } };
  await expect(card).toBeVisible({ timeout: 45_000 });
  await page.waitForTimeout(2000);
  await expect(bonus).toHaveCount(0);
  await expect(pair).toHaveCount(0);
  await card.getByRole("button", { name: "▶ Done" }).click();
  await expect(layer).toHaveCount(0);
  expect(await lockerOf(page)).toMatchObject({ seriesCrates: {}, bonusCrates: {}, keys: 0 });
  // None held now: the odds line is back.
  await expect(none).toHaveCount(0);
  await expect(page.locator(".crate-bonus-odds")).toHaveText(bonusOddsLine());
  await page.evaluate(([k, v]) => localStorage.setItem(k!, v!), [UNSEEN, JSON.stringify({ crate: "winter-1", roll, item, bonus: { crate: "beta-001", key: true } })]);
  await page.goto("/shop?crates");
  await expect(card.locator(".reveal-name")).toContainText(itemDef(item.def)!.name, { timeout: 15_000 });
  await page.waitForTimeout(2000);
  await expect(bonus).toHaveCount(0);
  await card.getByRole("button", { name: "▶ Done" }).click();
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
