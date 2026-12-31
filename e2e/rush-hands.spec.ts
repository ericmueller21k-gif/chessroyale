import { RUSH } from "@chessroyale/core";
import { expect, type Locator, type Page } from "@playwright/test";
import { asAdmin, test } from "./helpers.ts";

/** Rush's battle under real hands (docs/areas/rush.md): what a tap, a mouse, a resize and a hidden page do. */

const open = async (page: Page) => {
  await asAdmin(page);
  await page.goto("/rush");
  await page.getByRole("button", { name: "PLAY", exact: true }).click();
};
const isOn = (page: Page) => expect(page.locator('.rb[data-phase="on"]')).toBeVisible({ timeout: 60_000 });
const aim = (page: Page) => page.evaluate(() => (window as any).__rush.run.battle.sides[0].aim as number);
const hide = (page: Page, on: boolean) =>
  page.evaluate((on) => {
    Object.defineProperty(document, "hidden", { value: on, configurable: true });
    document.dispatchEvent(new Event("visibilitychange"));
  }, on);

test("a page hidden during 3, 2, 1 comes back to a pause", async ({ page }) => {
  await open(page);
  await expect(page.locator('.rb[data-phase="count"]')).toBeVisible({ timeout: 60_000 });
  await hide(page, true);
  await expect(page.locator('.rb[data-phase="paused"]')).toBeVisible();
  await hide(page, false);
  await page.getByRole("button", { name: "Resume" }).click();
  await isOn(page);
});

test("a finger on Resume leaves your arrow where it was", async ({ page }, info) => {
  test.skip(info.project.name !== "phone", "a finger's: with a mouse your arrow follows it");
  await open(page);
  await isOn(page);
  const board = (await page.locator(".rb-board").boundingBox())!;
  await page.touchscreen.tap(board.x + board.width / 16, board.y + board.height / 2);
  await expect.poll(() => aim(page)).toBe(0);
  await hide(page, true);
  await expect(page.locator('.rb[data-phase="paused"]')).toBeVisible();
  await hide(page, false);
  await page.getByRole("button", { name: "Resume" }).tap();
  await isOn(page);
  // (Two steps on: anything the tap said has been heard.)
  const tick = () => page.evaluate(() => (window as any).__rush.run.battle.tick as number);
  const from = await tick();
  await expect.poll(tick).toBeGreaterThan(from + 2);
  expect(await aim(page)).toBe(0);
});

test("the board is never blank as its box changes size", async ({ page }) => {
  await open(page);
  await isOn(page);
  const blank = await page.evaluate(async () => {
    const canvas = document.querySelector<HTMLCanvasElement>(".rb-canvas")!;
    const field = document.querySelector<HTMLElement>(".rb-field")!;
    const small = document.createElement("canvas");
    small.width = small.height = 60;
    const g = small.getContext("2d", { willReadFrequently: true })!;
    let blank = 0;
    for (let i = 0; i < 12; i++) {
      field.style.width = `${300 - i * 4}px`;
      // (A frame, then a message: what that frame showed.)
      await new Promise<void>((ok) => requestAnimationFrame(() => {
        const after = new MessageChannel();
        after.port1.onmessage = () => ok();
        after.port2.postMessage(0);
      }));
      g.clearRect(0, 0, 60, 60);
      g.drawImage(canvas, 0, 0, 60, 60);
      if (!g.getImageData(0, 0, 60, 60).data.some((v) => v > 0)) blank++;
    }
    return blank;
  });
  expect(blank).toBe(0);
});

test("time up: a tie says what decides it on one line, clear of their arrow; a decided battle doesn't", async ({ page }, info) => {
  await open(page);
  await isOn(page);
  const text = page.locator(".rb-clock span");
  const end = (points: [number, number]) =>
    page.evaluate(([points, whistle]) => {
      const b = (window as any).__rush.run.battle;
      b.tick = whistle - 1;
      b.units = [];
      b.sides.forEach((s: { points: number }, i: number) => (s.points = points[i]!));
    }, [points, RUSH.endStep] as const);
  await end([4, 4]);
  await expect(text).toHaveText("Next to cross wins");
  for (const width of info.project.name === "phone" ? [360, 390, 768] : [1366]) {
    await page.setViewportSize({ width, height: width === 360 ? 640 : 768 });
    const line = await text.evaluate((el) => {
      const r = document.createRange();
      r.selectNodeContents(el);
      const { height, top, bottom } = r.getBoundingClientRect();
      const bars = Math.max(...[...document.querySelectorAll(".rb-score i")].map((i) => i.getBoundingClientRect().bottom));
      return { height, top, bottom, bars, field: document.querySelector(".rb-field")!.getBoundingClientRect().top };
    });
    expect(line.height, `${width}: two lines`).toBeLessThan(20);
    // (Its letters start 2 px or more below its box's top.)
    expect(line.top + 2, `${width}: on the scores' bars`).toBeGreaterThanOrEqual(line.bars);
    expect(line.bottom, `${width}: over the board's strip`).toBeLessThanOrEqual(line.field + 1);
  }
  await end([4, 9]);
  await expect(page.locator('.rb[data-phase="end"]')).toBeVisible();
  await expect(text).toHaveText(/^Level \d$/);
});

test("a tap shows in the next frame: the piece, the meter and what it took; tapped fast, five are five", async ({ page }) => {
  await page.setViewportSize(test.info().project.name === "phone" ? { width: 390, height: 844 } : { width: 1366, height: 768 });
  await open(page);
  await isOn(page);
  // (Tapped from inside the page, between two frames, and what the frame after each shows.)
  const seen = await page.evaluate(async () => {
    const { run } = (window as any).__rush;
    const you = run.battle.sides[0];
    [you.bar, run.barWas[0]] = [10_000, 10_000];
    const frame = () => new Promise<void>((ok) => requestAnimationFrame(() => setTimeout(ok)));
    const tile = document.querySelector('[data-piece="pawn"]')!;
    const width = () => new DOMMatrix(getComputedStyle(document.querySelector(".rb-bar-fill")!).transform).a * 10_000;
    const sent = () => run.tapped.length + you.waiting.length + run.battle.units.filter((u: { side: number }) => u.side === 0).length;
    await frame();
    const out: { sent: number; took: boolean; gone: string }[] = [];
    // (A second finger lands before the first is up.)
    for (let i = 0; i < 5; i++) {
      const was = width();
      tile.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, pointerId: 7 + i, pointerType: "touch", button: 0 }));
      await frame();
      out.push({ sent: sent(), took: was - width() > 700, gone: document.querySelector(".rb-bar-went")!.textContent! });
      for (let n = 0; n < 11; n++) await frame();
    }
    return out;
  });
  expect(seen).toEqual([1, 2, 3, 4, 5].map((sent) => ({ sent, took: true, gone: "−1" })));
});

test("a piece you can't pay for is gray and fills up with the bar, and tapped early the bar shows what's missing", async ({ page }) => {
  await open(page);
  await isOn(page);
  await page.evaluate(() => ((window as any).__rush.run.battle.sides[0].bar = 2_000));
  const queen = page.locator('[data-piece="queen"]');
  await expect(queen).toHaveClass(/dimmed/);
  const fill = () => queen.locator(".rb-fills").evaluate((el) => new DOMMatrix(getComputedStyle(el).transform).d);
  await expect.poll(fill).toBeGreaterThan(0.15);
  const short = page.locator(".rb-bar-short");
  const tap = await queen.evaluate((el) => {
    el.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, pointerId: 7, pointerType: "touch", button: 0 }));
    const [red, all] = [document.querySelector(".rb-bar-short")!, document.querySelector(".rb-bar")!].map((e) => e.getBoundingClientRect());
    return { seen: getComputedStyle(document.querySelector(".rb-bar-short")!).opacity, to: ((red!.right - all!.left) / all!.width) * 10_000, cost: Number(el.querySelector(".rb-cost")!.textContent) * 1000 };
  });
  expect(tap.seen).toBe("1");
  expect(Math.abs(tap.to - tap.cost)).toBeLessThan(150);
  await expect(short).toHaveCSS("opacity", "0");
  await page.evaluate(() => ((window as any).__rush.run.battle.sides[0].bar = 10_000));
  await expect(queen).not.toHaveClass(/dimmed/);
});

test("the first piece you send is told with what it's worth across, and the hint goes by itself", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("hunchess.rush.hints", "tap aim"));
  await open(page);
  await isOn(page);
  await page.locator('[data-piece="pawn"]').dispatchEvent("pointerdown", { pointerId: 7, pointerType: "touch", button: 0 });
  const hint = page.locator(".rb-hint.cross");
  await expect(hint).toHaveText("A Pawn that gets across scores 1 point. The first side to 100 wins.");
  await expect(hint).toHaveCount(0, { timeout: 15_000 });
});

test("a hand's hint comes once a piece of yours has stopped, and goes when you send a hand", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("hunchess.rush.hints", "tap cross aim"));
  await open(page);
  await isOn(page);
  const hint = page.locator(".rb-hint.hand");
  await page.evaluate(() => {
    const { run } = (window as any).__rush;
    run.battle.sides[0].bar = 10_000;
    run.say({ side: 0, do: "send", piece: "rook" });
  });
  await expect.poll(() => page.evaluate(() => (window as any).__rush.run.battle.units.some((u: any) => u.side === 0 && u.kind === "rook"))).toBe(true);
  await expect(hint).toHaveCount(0);
  await page.evaluate(() => ((window as any).__rush.run.battle.units.find((u: any) => u.kind === "rook").wind = 1));
  await expect(hint).toBeVisible();
  const box = (await hint.boundingBox())!;
  expect(box.x).toBeGreaterThanOrEqual(0);
  await page.locator('[data-piece="hand"]').dispatchEvent("pointerdown", { pointerId: 7, pointerType: "touch", button: 0 });
  await expect(hint).toHaveCount(0);
});

test("a phone shows all twelve pieces at once, each big enough for a thumb", async ({ page }, info) => {
  test.skip(info.project.name !== "phone", "a phone's");
  for (const [width, height] of [[360, 640], [390, 844], [430, 932]] as const) {
    await page.setViewportSize({ width, height });
    await page.goto("/?scene=rush-battle");
    await expect(page.locator(".rb-piece")).toHaveCount(12, { timeout: 60_000 });
    const off = await page.locator(".rb-piece").evaluateAll((els) =>
      els.flatMap((el) => {
        const r = el.getBoundingClientRect();
        return r.left < 0 || r.right > innerWidth || r.bottom > innerHeight || r.width < 44 || r.height < 44 ? [`${(el as HTMLElement).dataset.piece} ${Math.round(r.width)}x${Math.round(r.height)}`] : [];
      }),
    );
    expect(off, `${width} x ${height}`).toEqual([]);
  }
});

test("a champion's card: gray till both bars can pay, one tap plays it, and nothing else in the row moves", async ({ page }, info) => {
  await page.goto("/?scene=rush-champs-live&nolanding");
  await isOn(page);
  const cards = page.locator(".rb-hand > .rb-slot");
  const places = () => cards.evaluateAll((all) => all.map((e) => ["left", "top", "width", "height"].map((k) => Math.round((e.getBoundingClientRect() as any)[k])).join()));
  const mine = () => page.evaluate(() => (window as any).__rush.run.battle.champs.filter((c: any) => c.side === 0).map((c: any) => c.champ as string));
  const bars = (meter: number, champ: number) =>
    page.evaluate(([meter, champ]) => {
      const me = (window as any).__rush.run.battle.sides[0];
      me.bar = meter;
      me.champs.bar = champ;
    }, [meter, champ] as const);
  const row = () => page.evaluate(() => (window as any).__rush.run.battle.sides[0].champs.cards as string[]);
  await expect(cards).toHaveCount(5);
  await bars(8_000, 0);
  await expect(cards.nth(2)).toHaveClass(/dimmed/);
  await bars(0, 8_000);
  await expect(cards.nth(2)).toHaveClass(/dimmed/);
  await bars(8_000, 8_000);
  await expect(cards.nth(2)).not.toHaveClass(/dimmed/);
  const [before, was] = [await places(), await row()];
  if (info.project.name === "phone") await cards.nth(2).tap();
  else await cards.nth(2).click();
  await expect.poll(mine).toEqual([was[2]]);
  const now = await row();
  expect(now.filter((_, i) => i !== 2)).toEqual(was.filter((_, i) => i !== 2));
  expect(now[2]).not.toBe(was[2]);
  expect((await places()).filter((_, i) => i !== 2)).toEqual(before.filter((_, i) => i !== 2));
  // (The one tapped is a little smaller under the finger, `.rb-slot.full:active`: it comes back as it lets go.)
  await expect.poll(places).toEqual(before);
});

test("two quick taps on a champion's card play one champion, and the row answers after them", async ({ page }, info) => {
  const touch = info.project.name === "phone";
  await page.goto("/?scene=rush-champs-live&nolanding");
  await isOn(page);
  const mine = () => page.evaluate(() => (window as any).__rush.run.battle.champs.filter((c: any) => c.side === 0).length as number);
  /** Nobody out, both bars full, and five different champions in the row. */
  const fresh = async () => {
    await page.evaluate(() => {
      const b = (window as any).__rush.run.battle;
      b.champs = [];
      Object.assign(b.sides[0].champs, { cards: ["dash", "grex", "timber", "moo", "clown"], deck: ["pig", "folio", "santa", "tiger", "alfil"], bar: 8_000 });
      b.sides[0].bar = 8_000;
    });
    for (const id of ["dash", "timber"]) await expect(page.locator(`.rb-hand > .rb-slot [data-champ="${id}"]`)).toBeVisible();
  };
  /** (Asked again if the card was dealt anew, a new button, just as it was measured: Dec 31.) */
  const place = async (i: number) => {
    let box: Awaited<ReturnType<Locator["boundingBox"]>> = null;
    await expect.poll(async () => (box = await page.locator(".rb-hand > .rb-slot").nth(i).boundingBox())).not.toBeNull();
    return box!;
  };
  const cdp = await page.context().newCDPSession(page);
  const finger = (type: "touchStart" | "touchMove" | "touchEnd", x = 0, y = 0) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : [{ x, y }] });
  const tap = async (x: number, y: number) => {
    if (!touch) return page.mouse.click(x, y);
    await finger("touchStart", x, y);
    await finger("touchEnd");
  };

  // The played card goes from under a finger (or a mouse) that's still down.
  await fresh();
  const third = await place(2);
  const [x, y] = [third.x + third.width / 2, third.y + third.height / 2];
  if (touch) {
    // (Both within one step, however slow the test's own fingers are: the battle waits for them.)
    await page.evaluate(() => void ((window as any).__rush.run.advance = () => {}));
    await tap(x, y);
    await finger("touchStart", x, y);
    await page.evaluate(() => void delete (window as any).__rush.run.advance);
    await expect.poll(mine).toBe(1);
    await finger("touchMove", x, y - 200);
    await finger("touchEnd");
  } else {
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.keyboard.press("KeyE");
    await expect.poll(mine).toBe(1);
    await page.mouse.up();
  }
  await page.waitForTimeout(200);
  expect(await mine()).toBe(1);

  // The row still answers, and a double tap is one card.
  await page.waitForTimeout(600);
  await fresh();
  const first = await place(0);
  const at = [first.x + first.width / 2, first.y + first.height / 2] as const;
  await tap(...at);
  await expect.poll(mine).toBe(1);
  await page.waitForTimeout(100);
  await tap(...at);
  await page.waitForTimeout(200);
  expect(await mine()).toBe(1);
});
