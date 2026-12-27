import { expect, type Page } from "@playwright/test";
import KEY_SIZES from "../packages/app/src/sizes/key-sizes.json" with { type: "json" };
import { test } from "./helpers.ts";

/**
 * What's still wrong 1.5 s after the window changed (null: it came right). Each look is at a frame drawn since the one before, the first at one
 * drawn at the new size, and a stretch with none counts as a quarter second at most: a page that stood still for 2 s failed this with nothing
 * wrong (main, Dec 23, `buy at 1536 x 730: null`).
 */
export async function lastingFault(page: Page): Promise<string | null> {
  const drawn = () => page.evaluate(() => new Promise<number>((ok) => requestAnimationFrame(() => requestAnimationFrame(() => ok(performance.now())))));
  let at = await drawn();
  for (let spent = 0; ; ) {
    const fault = await boxFault(page);
    if (!fault || spent >= 1500) return fault;
    const now = await drawn();
    spent += Math.min(now - at, 250);
    at = now;
  }
}

/**
 * The tutorials' rule for the narrator's box (Dec 23, after the 1 v 1's: "He may never cover what's lit, at any key size"): a part is played
 * through and at every step the window takes each key size. The phone project takes the phones and tablets, the computer's the windows. `from`
 * and `until`, steps: a long part is walked in pieces, in a file of its own, as CI gives a shard whole files. (`&quick`: the scenes' waits are
 * short, every line and light is as ever. A part that isn't built yet is one step long, and a step it hasn't got is its first.)
 */
export function boxRule(part: string, { from, until }: { from?: string; until?: string } = {}) {
  test(`the narrator never covers what's lit, at any key size: ${part}${from ? ` from ${from}` : ""}${until ? ` until ${until}` : ""}`, async ({ page }, info) => {
    test.setTimeout(480_000);
    const mobile = info.project.name === "phone";
    const sizes = [...KEY_SIZES.filter((s) => s.mobile === mobile), ...(mobile ? [] : [{ width: 1536, height: 730 }, { width: 1886, height: 959 }])];
    const faults: string[] = [];
    let last = "";
    // (From the first new size on, a page that stood still for over 1 s is noted on CI's run page, and fails nothing: main, Dec 23, 2 s with no cause found.)
    await page.addInitScript(() => {
      const held: string[] = ((window as unknown as { __held: string[] }).__held = []);
      let was = 0;
      let walking = false;
      addEventListener("resize", () => (walking = true), { once: true });
      requestAnimationFrame(function look(now) {
        const step = document.querySelector<HTMLElement>(".tut-root[data-step]")?.dataset.step;
        if (step && walking && now - was > 1000) held.push(`${step} at ${innerWidth} x ${innerHeight}: no frame for ${Math.round(now - was)} ms, ${(was / 1000).toFixed(1)} s after the page loaded`);
        was = now;
        requestAnimationFrame(look);
      });
    });
    await page.goto(`/?nolanding&quick&tutorial=${part}${from ? `&at=${from}` : ""}`);
    const smallest = sizes.reduce((a, b) => (b.width * b.height < a.width * a.height ? b : a));
    await expect(async () => {
      let at = await look(page);
      const over = at.end || (!!until && at.step === until);
      if (over) return;
      if (at.step && at.step !== last && at.talking) {
        last = at.step;
        for (const { width, height } of sizes) {
          await page.setViewportSize({ width, height });
          await settled(page);
          const fault = await lastingFault(page);
          if (fault) faults.push(`${last} at ${width} x ${height}: ${fault}`);
        }
        // (Played on at the smallest: left at the biggest, a tutorial's town took 2 s for every call on CI. Main, Dec 23.)
        await page.setViewportSize({ width: smallest.width, height: smallest.height });
        await settled(page);
        at = await look(page);
      }
      if (at.tap) await page.mouse.click(at.tap.x, at.tap.y);
      expect(over).toBe(true);
    }).toPass({ intervals: [60], timeout: 460_000 });
    for (const h of await page.evaluate(() => (window as unknown as { __held: string[] }).__held)) console.log(`::notice title=The page stood still (${part} on the ${info.project.name} project)::${h}`);
    expect(faults).toEqual([]);
    expect(last, "no step was measured").not.toBe("");
  });
}

/** What the tutorial shows now, in one call: its step, whether he's talking, whether it's at its end card, and where to tap (the glow's middle, else anywhere while his box is up). */
const look = (page: Page) =>
  page.evaluate(() => {
    const seen = (e: Element | null) => !!e?.checkVisibility({ visibilityProperty: true }) && e.getBoundingClientRect().width > 0;
    const [root, box] = [document.querySelector<HTMLElement>(".tut-root[data-step]"), document.querySelector(".tut-box.on")];
    const g = document.querySelector('[data-testid="tut-glow"]')?.getBoundingClientRect();
    return {
      step: root?.dataset.step ?? "",
      talking: root?.dataset.state === "line" && seen(box),
      end: seen(document.querySelector('[data-testid="tut-end"]')),
      tap: g?.width ? { x: g.x + g.width / 2, y: g.y + g.height / 2 } : seen(box) ? { x: 12, y: 300 } : null,
    };
  });

/** Taps on until he says the line of `step`. */
export async function toLine(page: Page, step: string) {
  await expect(async () => {
    const at = await look(page);
    if (at.tap && !(at.talking && at.step === step)) await page.mouse.click(at.tap.x, at.tap.y);
    expect(at.talking && at.step).toBe(step);
  }).toPass({ intervals: [60], timeout: 60_000 });
}

/** Waits until the boards, the light and his box have stood still for 100 ms and two frames, 2 s at most: just after a new size the old one's light still shows, and it passed for the new one's. */
export const settled = (page: Page) =>
  page.evaluate(async () => {
    const now = () =>
      [...document.querySelectorAll(".tut-stage .hb-container, .tut-box, .tut-glow, .tut-dim .wt-hole")]
        .map((e) => {
          const r = e.getBoundingClientRect();
          return e.matches(".hb-container") ? [r.left, r.top, r.width, r.height].map(Math.round).join() : ["x", "y", "width", "height"].map((k) => e.getAttribute(k)).join() + (e.getAttribute("style") ?? "");
        })
        .join("|");
    const end = performance.now() + 2000;
    let [was, since, frames] = [now(), performance.now(), 0];
    while (performance.now() < end && (frames < 2 || performance.now() - since < 100)) {
      await new Promise(requestAnimationFrame);
      const is = now();
      if (is === was) frames++;
      else [was, since, frames] = [is, performance.now(), 0];
    }
  });

/**
 * What's wrong with the narrator's box as the screen is now (null: nothing): over a lit thing or the glow, off the screen, or its words cut; a button at the top over him or a lit thing; a lit thing or the glow's line off the screen; or the light past a board's squares. The
 * light's own boxes are read (its holes' places, not where they're gliding from).
 */
const boxFault = (page: Page) =>
  page.evaluate(() => {
    const box = document.querySelector<HTMLElement>(".tut-box.on");
    // (He has said it: nothing to measure.)
    if (document.querySelector<HTMLElement>(".tut-root")?.dataset.state !== "line") return null;
    if (!box) return "no box";
    const b = { left: parseFloat(box.style.left), top: parseFloat(box.style.top), right: parseFloat(box.style.left) + box.offsetWidth, bottom: parseFloat(box.style.top) + box.offsetHeight };
    if (b.left < 0 || b.top < 0 || b.right > innerWidth || b.bottom > innerHeight) return `off the screen: ${JSON.stringify(b)}`;
    const words = box.querySelector(".tut-words")!;
    if (words.scrollHeight > words.clientHeight + 1) return "words cut";
    const n = (el: Element, k: string) => Number(el.getAttribute(k));
    const lit = [...document.querySelectorAll(".tut-dim .wt-hole")].map((h) => ({ left: n(h, "x"), top: n(h, "y"), right: n(h, "x") + n(h, "width"), bottom: n(h, "y") + n(h, "height") }));
    // (A lit board is lit to its squares' edge: more shows as a bright line or strip beside it. Not a card over the board, or one round it: they are narrower, or reach well past it above or below.)
    for (const c of document.querySelectorAll(".tut-stage .hb-container")) {
      const q = c.getBoundingClientRect();
      const past = lit.find((l) => Math.abs(l.top - q.top) < 9 && Math.abs(l.bottom - q.bottom) < 9 && l.left < q.left + 1 && l.right > q.right - 1 && Math.max(q.left - l.left, q.top - l.top, l.right - q.right, l.bottom - q.bottom) > 0.75);
      if (q.width && past) return `lit past the board's squares: ${JSON.stringify(past)}, squares ${JSON.stringify(q)}`;
    }
    const glow = document.querySelector<HTMLElement>(".tut-glow");
    if (glow) lit.push({ left: parseFloat(glow.style.left), top: parseFloat(glow.style.top), right: parseFloat(glow.style.left) + glow.offsetWidth, bottom: parseFloat(glow.style.top) + glow.offsetHeight });
    const off = lit.find((l) => l.left < -1 || l.top < -1 || l.right > innerWidth + 1 || l.bottom > innerHeight + 1);
    if (off) return `lit off the screen: ${JSON.stringify(off)}`;
    if (glow) {
      const g = lit.at(-1)!;
      if (g.left < 3 || g.top < 3 || g.right > innerWidth - 3 || g.bottom > innerHeight - 3) return `the glow's line off the screen: ${JSON.stringify(g)}`;
    }
    const over = lit.find((l) => Math.min(l.right, b.right) - Math.max(l.left, b.left) > 1 && Math.min(l.bottom, b.bottom) - Math.max(l.top, b.top) > 1);
    if (over) return `over what's lit: box ${JSON.stringify(b)}, lit ${JSON.stringify(over)}`;
    // (The buttons at the top, as drawn: never over what's lit, but as they're lit themselves; and a tap on his box is never one of theirs.)
    const root = document.querySelector<HTMLElement>(".tut-root")!;
    const { left: x0, top: y0 } = root.getBoundingClientRect();
    const strip = document.querySelector(".tut-top-strip")!.getBoundingClientRect().bottom;
    for (const e of document.querySelectorAll<HTMLElement>(".tut-top button")) {
      const r = e.getBoundingClientRect();
      const under = root.dataset.step !== "buttons" && lit.find((l) => Math.min(l.right, r.right - x0) - Math.max(l.left, r.left - x0) > 1 && Math.min(l.bottom, strip - y0) - Math.max(l.top, r.top - y0) > 1);
      if (under) return `"${e.getAttribute("aria-label") ?? e.textContent}" over what's lit: ${JSON.stringify(under)}`;
      const x = (r.left + r.right) / 2;
      if (x > b.left + x0 && x < b.right + x0 && document.elementFromPoint(x, b.top + y0 + 2)?.closest("button")) return `"${e.getAttribute("aria-label") ?? e.textContent}" takes a tap on his box`;
    }
    // (Past the opening its black is gone, a return's too.)
    if (!/^(opening|lights|buttons)$/.test(root.dataset.step!) && !document.querySelector(".tut-opening.gone")) return "the opening's black is still up";
    // (Nor in the opening: the page under its black isn't seen.)
    if (innerWidth < 900 || document.querySelector<HTMLElement>(".tut-root")?.dataset.step === "opening") return null;
    // (On a computer: a button or a clock in view that he's over. Not one behind an open pop-up, under a sheet, scrolled out of its list, or as big as a board.)
    const sheets = [...document.querySelectorAll('.tut-stage :is([role="dialog"], [aria-modal="true"]), body > :not(#app, .tut-over), body > :not(#app, .tut-over) [aria-modal="true"]')];
    const popUp = sheets.filter((o) => o.matches('[aria-modal="true"]') && o.checkVisibility()).at(-1);
    const things = [...document.querySelectorAll<HTMLElement>(".tut-stage *, body > :not(#app, .tut-over) *")].filter((e) => e.matches('button, [role="button"], [role="timer"]') || (!e.children.length && /^\d+:\d\d$/.test(e.textContent!.trim())));
    // (His box as it's drawn on the page: the tutorial's layer needn't start at the page's corner. And of a clock its words, not the room beside them.)
    const o = document.querySelector(".tut-root")!.getBoundingClientRect();
    const drawn = { left: b.left + o.left, top: b.top + o.top, right: b.right + o.left, bottom: b.bottom + o.top };
    const range = document.createRange();
    for (const e of things) {
      range.selectNodeContents(e);
      const r = (e.children.length || !/^\d+:\d\d$/.test(e.textContent!.trim()) ? e : range).getBoundingClientRect();
      if (r.width * r.height > 0.2 * innerWidth * innerHeight || Math.min(r.right, drawn.right) - Math.max(r.left, drawn.left) < 2 || Math.min(r.bottom, drawn.bottom) - Math.max(r.top, drawn.top) < 2) continue;
      if (e.closest(".board.hb") || (popUp && !popUp.contains(e)) || !e.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
      const [x, y] = [(r.left + r.right) / 2, (r.top + r.bottom) / 2];
      const inside = (o: Element) => ((q) => x > q.left && x < q.right && y > q.top && y < q.bottom)(o.getBoundingClientRect());
      if (sheets.some((o) => !o.contains(e) && !e.contains(o) && o.compareDocumentPosition(e) & Node.DOCUMENT_POSITION_PRECEDING && inside(o))) continue;
      let list = e.parentElement;
      while (list && (getComputedStyle(list).overflow === "visible" || inside(list))) list = list.parentElement;
      if (!list) return `over a button or a clock: "${e.getAttribute("aria-label") ?? e.textContent!.trim()}" (${e.className})`;
    }
    return null;
  });

/** The steps that follow a tap at once, by part: the page stays dimmed from the line before to theirs (the layout watch, Dec 24). */
const HANDOVERS: Record<string, readonly string[]> = { duel: ["control", "sheet", "back"], boss: ["play"], tower: ["meter", "roll"] };

/**
 * On a computer his box stands still (the director, Dec 23, after the layout watch): through a whole part, at three windows, it never moves
 * while a step is up, nor on its way out. And at each step as you come to it, nothing `boxFault` looks for. His box is never
 * seen empty, the page is never bright before a step in HANDOVERS, and the champion's menu is there with its light. (`from`, `until`: as `boxRule`'s.)
 */
export function stillRule(part: string, { from, until }: { from?: string; until?: string } = {}) {
  test(`on a computer the narrator's box stands still, and off every button and clock: ${part}${from ? ` from ${from}` : ""}${until ? ` until ${until}` : ""}`, async ({ page }, info) => {
    test.skip(info.project.name !== "desktop", "a computer's rule");
    test.setTimeout(640_000);
    await page.addInitScript((handovers) => {
      const w = window as unknown as { __moves: string[] };
      w.__moves = [];
      let [was, step, moves, bright, empty, unseen] = ["", "", 0, 0, 0, 0];
      requestAnimationFrame(function look() {
        requestAnimationFrame(look);
        const [root, box] = [document.querySelector<HTMLElement>(".tut-root[data-step]"), document.querySelector<HTMLElement>(".tut-box")];
        if (!root || !box) return;
        const at = `${box.style.left} ${box.style.top} ${box.style.width}`;
        const talks = root.dataset.state === "line";
        const fresh = step !== (step = talks ? root.dataset.step! : step);
        if (!document.querySelector(".tut-dim")) bright++;
        if (fresh && bright && handovers.includes(step)) w.__moves.push(`${step}: the page was bright for ${bright} frames before it`);
        if (talks) bright = 0;
        const bare = !box.querySelector(".tut-words")!.textContent && Number(getComputedStyle(box).opacity) > 0.02;
        if (bare && !empty++) w.__moves.push(`${step}: his box was empty on its way out`);
        if (!bare) empty = 0;
        const menu = talks && document.querySelector(".tut-stage .gk-command");
        if (menu && Number(getComputedStyle(menu).opacity) < 1 && !unseen++) w.__moves.push(`${step}: the light was on the champion's menu before it could be seen`);
        if (fresh) moves = 0;
        else if (at !== was && was) {
          if (talks) w.__moves.push(`${step} moved ${++moves} ${moves > 1 ? "times" : "time"}: ${was} to ${at}`);
          if (!talks && Number(getComputedStyle(box).opacity) > 0.02) w.__moves.push(`${step} moved on its way out: ${was} to ${at}`);
        }
        was = at;
      });
    }, HANDOVERS[part] ?? []);
    const faults: string[] = [];
    for (const [width, height] of [[1366, 768], [1886, 959], [900, 700]] as const) {
      await page.setViewportSize({ width, height });
      await page.goto(`/?nolanding&quick&tutorial=${part}${from ? `&at=${from}` : ""}`);
      let last = "";
      await expect(async () => {
        const at = await look(page);
        const over = at.end || (!!until && at.step === until);
        if (!over && at.tap) {
          if (at.step !== last) {
            last = at.step;
            // (Longer where a sheet or a menu has just opened: he began before it stood still, and jumped up to 0.35 s later. The layout watch, Dec 24.)
            await page.waitForTimeout(["sheet", "play", "roll"].includes(last) ? 600 : 450);
            await settled(page);
            const fault = await boxFault(page);
            if (fault) faults.push(`${last} at ${width} x ${height}: ${fault}`);
          }
          await page.mouse.click(at.tap.x, at.tap.y);
        }
        expect(over).toBe(true);
      }).toPass({ intervals: [60], timeout: 200_000 });
      faults.push(...(await page.evaluate(() => (window as unknown as { __moves: string[] }).__moves)).map((m) => `${m} at ${width} x ${height}`));
    }
    expect(faults).toEqual([]);
  });
}
