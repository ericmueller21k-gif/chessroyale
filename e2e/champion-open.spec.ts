import { expect, type Page } from "@playwright/test";
import { CHROMAS, type ChromaId } from "@chessroyale/core";
import { asAdmin, test } from "./helpers.ts";
import { chromaLook } from "../packages/app/src/characters/champion-chromas.ts";
import type { ChampionId } from "../packages/app/src/characters/champion-voices.ts";
import { CHAMPIONS } from "../packages/app/src/characters/champions-all.ts";
import { GOD_KING } from "../packages/app/src/characters/god-king.ts";
import { renderFrame } from "../packages/app/src/characters/sprite.ts";
import { OPEN } from "../packages/app/src/champion-open/timeline.ts";

/**
 * Opening a champion (Eric, Dec 21; docs/decisions/2026-12-21-champion-reveal.md): it plays to the end by itself, a tap skips to the end,
 * and it ends on the champion and the color it was given: his name and color, and his picture, pixel for pixel one of his idle's frames.
 */

/** Which champion's idle, in which color, the picture on the stage is (every one of them is tried), or none. */
async function pictured(page: Page): Promise<string[]> {
  const shown = await page.getByTestId("champion-open-figure").evaluate((c: HTMLCanvasElement) => [...c.getContext("2d")!.getImageData(0, 0, c.width, c.height).data].join());
  return (["storm-wizard", "ninja"] as const).flatMap((id: ChampionId) =>
    (["red", "opal", "inferno"] as const)
      .filter((c: ChromaId) => CHAMPIONS[id].ch.anims.idle!.frames.some((f) => [...renderFrame(CHAMPIONS[id].ch, f, { look: chromaLook(c, "primary") }).data].join() === shown))
      .map((c) => `${id} ${c}`),
  );
}

/** What a champion rests on the ground beside his feet, which isn't them: the Bunny's basket stands against his left foot. */
const BESIDE: Partial<Record<ChampionId, string>> = { bunny: "basket" };
/** The middle column between a champion's feet at rest: the outer edges of his boots, the runs of 7 pixels or more a row over his soles. */
function feetMiddle(id: ChampionId): number {
  const { ch } = CHAMPIONS[id];
  const idle = ch.anims.idle!.frames[0]!;
  const layers = idle.layers.filter((l) => l.part.split(":")[0] !== BESIDE[id]);
  expect(layers.length, `${id}: what's beside his feet is drawn`).toBe(idle.layers.length - (BESIDE[id] ? 1 : 0));
  const { w, data } = renderFrame(ch, { ...idle, layers });
  const bootsAt = (y: number) => [...[...Array(w).keys()].map((x) => (data[(y * w + x) * 4 + 3]! > 200 ? "#" : ".")).join("").matchAll(/#{7,}/g)];
  // (The God Queen's heels: only a toe and a heel of each boot are on the lowest row, so hers are read a row up.)
  const boots = bootsAt(100).length ? bootsAt(100) : bootsAt(99);
  expect(boots.length, `${id}'s boots`).toBeGreaterThan(0);
  return (boots[0]!.index + boots.at(-1)!.index + boots.at(-1)![0].length) / 2;
}

test("a champion's opening plays, skips on a tap, and ends on the champion and color it was given", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  // The Storm Wizard in Inferno, left alone: it comes to its end by itself, Done greyed until then.
  await page.goto("/?champion-open=storm-wizard:inferno");
  const open = page.getByTestId("champion-open");
  const done = page.getByTestId("champion-open-done");
  await expect(open).toHaveClass(/ready/, { timeout: 20_000 });
  await expect(done).toBeDisabled();
  await expect(open).toHaveAttribute("data-ended", "", { timeout: 15_000 });
  await expect(open.locator(".cho-name")).toHaveText("Storm Wizard");
  await expect(open.locator(".cho-color")).toHaveText("Inferno");
  await expect(open.locator(".cho-chance")).toHaveText(`${CHROMAS.find((c) => c.id === "inferno")!.weight}% chance`);
  await expect(open.locator(".cho-words")).toHaveCSS("opacity", "1");
  expect(await pictured(page)).toEqual(["storm-wizard inferno"]);
  // (Every champion's feet on the base's middle, within 2 of his pixels: they stood 10 to the right of it, Dec 22.)
  const [figure, top] = await Promise.all([page.getByTestId("champion-open-figure").boundingBox(), open.locator(".cho-top-glow").boundingBox()]);
  const middle = (top!.x + top!.width / 2 - figure!.x) / (figure!.width / GOD_KING.w);
  for (const id of Object.keys(CHAMPIONS) as ChampionId[]) expect(Math.abs(feetMiddle(id) - middle), `${id}: his feet's middle, ${feetMiddle(id)}, and the base's, ${middle}`).toBeLessThanOrEqual(2.05);
  // (The whole of it on the screen: his picture, his words and Done.)
  for (const s of [".cho-champ", ".cho-name", ".cho-done"]) await expect(open.locator(s)).toBeInViewport({ ratio: 0.99 });
  await done.click();
  await expect(open).toHaveCount(0);

  // The Ninja in Red: a tap as the pawn stirs goes to the end, and a second right after it doesn't close it.
  await page.goto("/?champion-open=ninja:red");
  await expect(open).toHaveClass(/ready/, { timeout: 20_000 });
  const box = (await done.boundingBox())!;
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await expect(open).toHaveAttribute("data-ended", "", { timeout: 2000 });
  await expect(open.locator(".cho-name")).toHaveText("Ninja");
  await expect(open.locator(".cho-color")).toHaveText("Red");
  await expect(open.locator(".cho-lid")).not.toBeInViewport();
  await expect.poll(() => pictured(page)).toEqual(["ninja red"]);
  // (Escape at the end is Done.)
  await page.keyboard.press("Escape");
  await expect(open).toHaveCount(0);
  expect(errors).toEqual([]);
});

// (Dec 21: a skip once started the picture over from the pawn, in silence, with Done already live; the checks above saw only where it ended.)
test("a skip shows the end at once and stays there: before the lift, during it and during his move", { tag: "@phone-only" }, async ({ page }) => {
  for (const [part, ms] of [
    ["before the lift", OPEN.stir1At],
    ["during the lift", OPEN.looseAt + 150],
    ["during his move", OPEN.raiseAt + 300],
  ] as const) {
    await page.goto("/?champion-open=ninja:red");
    const open = page.getByTestId("champion-open");
    await expect(open).toHaveClass(/ready/, { timeout: 20_000 });
    // The second after the tap, frame by frame: how much of his name shows, and whether the pawn is over him.
    await page.evaluate(() => {
      const w = window as unknown as { __after?: { name: number; lid: boolean }[] };
      const [words, lid] = [".cho-words", ".cho-lid"].map((q) => document.querySelector(q)!);
      addEventListener(
        "pointerdown",
        () => {
          const t0 = performance.now();
          const seen: { name: number; lid: boolean }[] = [];
          const look = () => {
            seen.push({ name: Number(getComputedStyle(words!).opacity), lid: lid!.getBoundingClientRect().bottom > 0 });
            if (performance.now() - t0 < 1000) requestAnimationFrame(look);
            else w.__after = seen;
          };
          requestAnimationFrame(() => requestAnimationFrame(look));
        },
        { capture: true, once: true },
      );
    });
    await page.waitForFunction((t) => Number(document.querySelector(".cho-done")!.getAnimations()[0]?.currentTime ?? 0) >= t, ms);
    await expect(open, part).not.toHaveAttribute("data-ended");
    await page.mouse.click(100, 100);
    await page.waitForFunction(() => (window as unknown as { __after?: unknown }).__after);
    const seen = (await page.evaluate(() => (window as unknown as { __after: { name: number; lid: boolean }[] }).__after))!;
    expect(seen.length, part).toBeGreaterThan(5);
    expect(seen.filter((x) => x.name < 1 || x.lid), `${part}: frames after the tap without his name, or with the pawn back`).toEqual([]);
    await expect(open).toHaveAttribute("data-ended", "");
    expect(await pictured(page), part).toEqual(["ninja red"]);
  }
});

test("a tester opens the champion picked in Settings; with reduced motion he fades in", { tag: "@phone-only" }, async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await asAdmin(page);
  await page.goto("/settings?champion=ninja&chroma=opal");
  await page.getByTestId("champion-open-try").click();
  const open = page.getByTestId("champion-open");
  await expect(open).toHaveAttribute("data-ended", "", { timeout: 20_000 });
  await expect(open.locator(".cho-lid")).toHaveCSS("opacity", "0");
  await expect(open.locator(".cho-champ")).toHaveCSS("opacity", "1");
  expect(await pictured(page)).toEqual(["ninja opal"]);
  await page.getByTestId("champion-open-done").click();
  await expect(open).toHaveCount(0);
  await expect(page.getByTestId("champion-open-try")).toBeVisible();
});

test("no weapon's tip is cut as he strikes: by a narrow phone's edge, or the stage's on a computer (Dec 22)", { tag: "@phone-only" }, async ({ page }) => {
  // (Tall phones: he's drawn as large as they take, and his strike reached 5 to 12 px past their left edge. On a computer the stage's side cut the star.)
  for (const [width, height] of [[375, 812], [390, 844], [430, 932], [1366, 768]] as const) {
    await page.setViewportSize({ width, height });
    await page.goto("/?scene=champion-open-end&champion-open=storm-wizard:opal");
    await page.waitForFunction(() => "__championSeek" in window, null, { timeout: 20_000 });
    const left = await page.getByTestId("champion-open-figure").evaluate((c: HTMLCanvasElement) => {
      let least = Infinity;
      for (let t = 2760; t < 3800; t += 20) {
        (window as unknown as { __championSeek: (ms: number) => void }).__championSeek(t);
        const { data } = c.getContext("2d")!.getImageData(0, 0, c.width, c.height);
        const col = Math.min(...[...Array(c.width).keys()].filter((x) => [...Array(c.height).keys()].some((y) => data[(y * c.width + x) * 4 + 3])));
        const r = c.getBoundingClientRect();
        // (From the screen's edge, or from where his box's clip begins: its left side's inset, scaled as the stage is.)
        const box = c.parentElement!.getBoundingClientRect();
        const [top = 0, right = top, , left = right] = (getComputedStyle(c.parentElement!).clipPath.match(/-?[\d.]+(?=px)/g) ?? []).map(Number);
        const inset = (left * box.width) / c.parentElement!.offsetWidth;
        least = Math.min(least, r.left + (col * r.width) / c.width - Math.max(0, box.left + inset));
      }
      return least;
    });
    expect(left, `${width} × ${height}`).toBeGreaterThanOrEqual(0);
  }
});
