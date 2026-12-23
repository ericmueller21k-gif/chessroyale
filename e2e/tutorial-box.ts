import { expect, type Page } from "@playwright/test";
import KEY_SIZES from "../packages/app/src/sizes/key-sizes.json" with { type: "json" };
import { test } from "./helpers.ts";

/** (Probe) When each step ended in CI's traced run, seconds after the page loaded. */
const PACE: Record<string, number> = {"opening": 3.35, "arrive": 3.65, "clerk": 5.47, "ways": 7.64, "open": 9.33, "lives": 10.84, "start": 12.31, "up": 13.97, "two": 19.86, "cards": 20.68, "other": 21.38, "meter": 22.18, "moves": 22.88, "clock": 23.73, "pawn": 24.37, "pawn-to": 29.69, "turns": 30.48, "froze": 31.22, "powers": 32.0, "item": 32.7, "king": 33.34, "roll": 43.09, "rolled": 43.9, "extra": 44.78, "save": 45.53, "knight": 46.17, "knight-to": 48.65, "mate": 49.62, "mate-to": 51.14, "won": 51.81, "back": 52.56, "seal": 54.21, "purse": 55.07, "shelf": 55.94, "buy": 56.77, "kept": 57.62, "leave": 58.45, "stop": 60.43, "lose": 62.27, "over": 65.73, "tenth": 67.35, "end": 68.9};

/**
 * The tutorials' rule for the narrator's box (Dec 23, after the 1 v 1's: "He may never cover what's lit, at any key size"): a part is played
 * through and at every step the window takes each key size. The phone project takes the phones and tablets, the computer's the windows. `from`
 * and `until`, steps: a long part is walked in pieces, in a file of its own, as CI gives a shard whole files. (`&quick`: the scenes' waits are
 * short, every line and light is as ever. A part that isn't built yet is one step long, and a step it hasn't got is its first.)
 */
export function boxRule(part: string, { from, until }: { from?: string; until?: string } = {}) {
  test(`the narrator never covers what's lit, at any key size: ${part}${from ? ` from ${from}` : ""}${until ? ` until ${until}` : ""}`, async ({ page }, info) => {
    test.setTimeout(240_000);
    const mobile = info.project.name === "phone";
    const sizes = [...KEY_SIZES.filter((s) => s.mobile === mobile), ...(mobile ? [] : [{ width: 1536, height: 730 }])];
    const faults: string[] = [];
    let last = "";
    await page.goto(`/?nolanding&quick&tutorial=${part}${from ? `&at=${from}` : ""}`);
    const root = page.locator(".tut-root[data-step]");
    const talking = page.locator(".tut-box.on");
    const glow = page.getByTestId("tut-glow");
    await expect(async () => {
      const over = (await page.getByTestId("tut-end").isVisible()) || (!!until && (await root.getAttribute("data-step")) === until);
      if (over) return;
      const at = await root.getAttribute("data-step");
      if (at && at !== last && (await page.locator('.tut-root[data-state="line"]').count()) && (await talking.isVisible())) {
        last = at;
        if (process.env.PROBE_RESIZE === "0") {
          const until = 1000 * (PACE[at] ?? 0);
          await page.waitForFunction((t) => performance.now() >= t, until, { polling: 50 });
          await boxFault(page);
        } else for (const { width, height } of sizes) {
          await page.setViewportSize({ width, height });
          await expect.poll(() => boxFault(page), { timeout: 1500, intervals: [60, 60, 120] }).toBeNull().catch(async () => void faults.push(`${at} at ${width} x ${height}: ${await boxFault(page)}`));
        }
        if (process.env.PROBE_PACED === "1" && part === "tower") await page.waitForFunction((t) => performance.now() >= t, 1000 * (PACE[at] ?? 0), { polling: 50 });
      }
      const g = (await glow.count()) ? await glow.boundingBox() : null;
      if (g) await page.mouse.click(g.x + g.width / 2, g.y + g.height / 2);
      else if (await talking.isVisible()) await page.mouse.click(12, 300);
      expect(over).toBe(true);
    }).toPass({ intervals: [60], timeout: 230_000 });
    expect(faults).toEqual([]);
    expect(last, "no step was measured").not.toBe("");
  });
}

/**
 * What's wrong with the narrator's box as the screen is now (null: nothing): over a lit thing or the glow, off the screen, or its words cut. The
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
    const glow = document.querySelector<HTMLElement>(".tut-glow");
    if (glow) lit.push({ left: parseFloat(glow.style.left), top: parseFloat(glow.style.top), right: parseFloat(glow.style.left) + glow.offsetWidth, bottom: parseFloat(glow.style.top) + glow.offsetHeight });
    const over = lit.find((l) => Math.min(l.right, b.right) - Math.max(l.left, b.left) > 1 && Math.min(l.bottom, b.bottom) - Math.max(l.top, b.top) > 1);
    return over ? `over what's lit: box ${JSON.stringify(b)}, lit ${JSON.stringify(over)}` : null;
  });
