import { expect, type Page } from "@playwright/test";

/**
 * A tutorial played through as a player does, for every part's spec: the glow when there's one, else a tap anywhere. Made for a machine that
 * draws 2 or 3 frames a second, as CI's can in a tutorial's town (Dec 23): there Playwright's `click`, which first waits for frames that show
 * the glow standing still, hung the walk, and a short step was over before the test asked for it.
 */

/** A walk's time limit, and its test's (`test.setTimeout`): 3 minutes at 3 frames a second, about 40 s on a quick machine. */
export const WALK_MS = 270_000;
export const WALK_TEST_MS = 300_000;

/** What the tutorial shows between two taps: its step and state, his words, and whether his box is clear of the glow. */
export interface TutorialLook {
  step: string;
  state: string;
  words: string;
  clear: boolean;
}

/** From the next page load on, the page itself notes each step as it comes. Answers them in order, up to now. */
export async function noteSteps(page: Page): Promise<() => Promise<string[]>> {
  await page.addInitScript(() => {
    const seen: string[] = ((window as unknown as { tutSteps: string[] }).tutSteps = []);
    new MutationObserver(() => {
      const at = document.querySelector<HTMLElement>(".tut-root[data-step]")?.dataset.step;
      if (at && at !== seen.at(-1)) seen.push(at);
    }).observe(document, { subtree: true, childList: true, attributeFilter: ["data-step"] });
  });
  return () => page.evaluate(() => (window as unknown as { tutSteps: string[] }).tutSteps);
}

/** From the next page load on, what each frame shows: home (any of it, the menu and the panel beside it too), the dark a new account's home starts under, a tutorial, or something else. */
export async function noteFrames(page: Page): Promise<() => Promise<string[]>> {
  await page.addInitScript(() => {
    const seen: string[] = ((window as unknown as { __frames: string[] }).__frames = []);
    requestAnimationFrame(function look() {
      const spots = [0.05, 0.3, 0.5, 0.7, 0.95].flatMap((x) => [0.05, 0.3, 0.5, 0.7, 0.95].map((y) => document.elementFromPoint(innerWidth * x, innerHeight * y)));
      const on = (of: string) => spots.some((e) => e?.closest(of));
      const now = on(".tut-root, .tut-over") ? "tutorial" : on(".fd-root") && !spots.every((e) => e?.closest(".fd-dark, .fd-sheet-scrim")) ? "home" : on(".fd-dark") ? "dark" : on(".fd-sheet-scrim") ? "card" : "other";
      if (now !== seen.at(-1)) seen.push(now);
      requestAnimationFrame(look);
    });
  });
  return () => page.evaluate(() => (window as unknown as { __frames: string[] }).__frames);
}

/** Taps through to the part's end card, `each` told what shows before every tap. A tap is a real one, where the glow is right then: under something else, it does nothing. */
export async function walkTutorial(page: Page, each?: (at: TutorialLook) => void): Promise<void> {
  const end = page.getByTestId("tut-end");
  await expect(async () => {
    if (await end.isVisible()) return;
    const at = await page.evaluate(() => {
      const [root, box] = [document.querySelector<HTMLElement>(".tut-root[data-step]"), document.querySelector('[data-testid="tut-box"]')];
      const [g, b] = [document.querySelector('[data-testid="tut-glow"]')?.getBoundingClientRect(), box?.getBoundingClientRect()];
      const on = !!box?.classList.contains("on");
      // (A signed-in player's free crate, on a machine slow enough for the server to count the part: its one button, then the walk after it.)
      const crate = document.querySelector(".cox-layer .ff-button")?.getBoundingClientRect();
      return {
        step: root?.dataset.step ?? "",
        state: root?.dataset.state ?? "",
        words: box?.querySelector(".tut-words")?.textContent ?? "",
        clear: !g || !b || !on || g.right <= b.left || b.right <= g.left || g.bottom <= b.top || b.bottom <= g.top,
        tap: crate?.width ? { x: crate.x + crate.width / 2, y: crate.y + crate.height / 2 } : g?.width && g.height ? { x: g.x + g.width / 2, y: g.y + g.height / 2 } : on ? { x: 12, y: 300 } : null,
      };
    });
    each?.(at);
    if (at.tap) await page.mouse.click(at.tap.x, at.tap.y);
    expect(await end.isVisible()).toBe(true);
  }).toPass({ intervals: [80], timeout: WALK_MS });
}
