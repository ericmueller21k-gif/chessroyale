import { expect, type Page } from "@playwright/test";
import { test } from "./helpers.ts";
import { WALK_TEST_MS, noteSteps, walkTutorial } from "./tutorial-walk.ts";

/** The Boss Battle tutorial (docs/areas/bosses.md): the scripted fight with Hollow, played by tapping only what glows. (The walk to him: tutorial-town.spec.ts.) */
/** A device with no WebGL, where the part has no town and starts at the fight (so no test waits for the town to load). */
test.beforeEach(({ page }) =>
  page.addInitScript(() => {
    const get = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, kind: string, ...more: unknown[]) {
      return /webgl/.test(kind) ? null : (get as (...a: unknown[]) => unknown).call(this, kind, ...more);
    } as typeof get;
  }),
);

const step = (page: Page) => page.locator(".tut-root[data-step]").getAttribute("data-step");

test("the fight with Hollow plays from the dark to checkmate by tapping only what glows, and nothing of it is kept", async ({ page }) => {
  test.setTimeout(WALK_TEST_MS);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const posts: string[] = [];
  await page.goto("/?nolanding");
  // (Not `quests.shown`: the quests home last showed you, which home itself writes as it loads.)
  const kept = () => page.evaluate(() => JSON.stringify(Object.entries(localStorage).filter(([k]) => /boss|tip|solo|resume|quest|champion/i.test(k) && k !== "hunchess.quests.shown").sort()));
  const before = await kept();
  page.on("request", (r) => r.method() === "POST" && posts.push(new URL(r.url()).pathname));
  const steps = await noteSteps(page);
  await page.goto("/?nolanding&tutorial=boss");
  await walkTutorial(page);
  const seen = await steps();
  expect(seen[0]).toMatch(/^(opening|hollow)$/);
  for (const id of ["bulbs", "dark", "careful", "queen", "nothing", "fast", "king", "held", "play", "saved", "won", "others"]) expect(seen).toContain(id);
  await expect(page.locator(".tut-stage .boss-bar")).toContainText("Defeated!");
  expect(posts.filter((p) => /solo|match|battle|challenge/.test(p))).toEqual([]);
  await page.getByRole("button", { name: "Finish later" }).click();
  await expect(page.locator(".tut-root")).toHaveCount(0);
  expect(await kept()).toBe(before);
  expect(errors).toEqual([]);
});

/** The champion's scene and his save (Eric, Dec 30), for a player who wears another: the Turtle for this battle alone. */
test("the champions stand on an empty board, a quick tap finds none still falling, the Turtle takes his place, and he takes a bad move back by the game's own rule", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("hunchess.test.champion", "ninja"));
  await page.goto("/?nolanding&tutorial=boss&at=help");
  const says = (id: string) => expect(page.locator(`.tut-root[data-step="${id}"][data-state="line"]`)).toBeVisible({ timeout: 40_000 });
  const pieces = () => page.locator(".tut-stage .board.hb piece").first().evaluate((p) => getComputedStyle(p).opacity);
  await says("help");
  expect(await pieces()).toBe("0");
  // (Taps faster than anyone's, from the empty board to the light: the first frame it's on, all twelve are down.)
  const falling = await page.evaluate(
    () =>
      new Promise<number>((done) => {
        const over = document.querySelector(".tut-over")!;
        requestAnimationFrame(function look() {
          const crew = document.querySelector<HTMLElement>(".crew");
          if (crew?.dataset.at === "lit") return done([...crew.querySelectorAll(".crew-fig")].filter((f) => getComputedStyle(f).transform !== "none").length);
          over.dispatchEvent(new MouseEvent("click", { clientX: 12, clientY: 300, bubbles: true }));
          requestAnimationFrame(look);
        });
      }),
  );
  expect(falling).toBe(0);
  await expect(page.locator(".crew-one")).toHaveCount(12);
  await page.getByTestId("tut-glow").click();
  await says("ally");
  await expect(page.locator(".crew")).toHaveCount(0);
  await expect.poll(pieces).toBe("1");
  await page.goto("/?nolanding&tutorial=boss&at=bad-to");
  await says("bad-to");
  await expect(page.locator(".tut-stage .gk-unit-btn")).toHaveAttribute("aria-label", /Turtle/);
  await page.getByTestId("tut-glow").click();
  await expect(page.locator(".last-stand")).toBeVisible({ timeout: 15_000 });
  await says("saved");
  await expect(page.locator(".tut-stage .gk-unit.fallen")).toBeVisible();
  // (Your own is as it was.)
  expect(await page.evaluate(() => localStorage.getItem("hunchess.test.champion"))).toBe("ninja");
});

test("Hollow's own song plays through the fight as in a real battle, on through the script's jumps, and ends as you leave; with Music off there's no song and no line about it @phone-only", async ({ page }) => {
  await page.addInitScript(() => void ((window as unknown as { __soundLog: string[] }).__soundLog = []));
  const log = () => page.evaluate(() => (window as unknown as { __soundLog: string[] }).__soundLog.filter((l) => /^music:(start|end|out)/.test(l)));
  const says = page.locator(".tut-words");
  await page.goto("/?nolanding&quick&tutorial=boss&at=look");
  await expect(page.locator(".tut-box.on")).toBeVisible({ timeout: 30_000 });
  await page.mouse.click(12, 300);
  await expect.poll(log, { timeout: 30_000 }).toEqual(["music:start:hollow"]);
  for (let i = 0; i < 200 && (await step(page)) !== "smashed"; i++) {
    const glow = await page.getByTestId("tut-glow").boundingBox({ timeout: 50 }).catch(() => null);
    if (glow) await page.mouse.click(glow.x + glow.width / 2, glow.y + glow.height / 2);
    else if (await page.locator(".tut-box.on").isVisible()) await page.mouse.click(12, 300);
    await page.waitForTimeout(150);
  }
  // (Back to before Lights Out, a new match of the script: the song plays on.)
  expect(await step(page)).toBe("smashed");
  expect(await log()).toEqual(["music:start:hollow"]);
  await page.getByRole("button", { name: "Save & exit" }).click();
  await expect.poll(log).toEqual(["music:start:hollow", "music:end:hollow"]);
  await page.goto("/?nolanding&quick&tutorial=boss&at=song");
  await expect(says).toContainText("Every boss has their own song.", { timeout: 30_000 });
  await page.evaluate(() => localStorage.setItem("brc.music", "0"));
  await page.goto("/?nolanding&quick&tutorial=boss&at=song");
  await expect(page.locator('.tut-root[data-step="help"][data-state="line"]')).toBeVisible({ timeout: 30_000 });
  expect(await log()).toEqual([]);
});

test("the box never covers what a step lights, and Skip leaves the fight for the end card", async ({ page }) => {
  for (const at of ["clock", "champion"]) {
    await page.goto(`/?nolanding&tutorial=boss&at=${at}`);
    const box = page.locator(".tut-box.on");
    await expect(box).toBeVisible({ timeout: 30_000 });
    expect(await step(page)).toBe(at);
    // (The opening's black is gone, and its own pawn, which the town would have taken, is off the board.)
    await expect(page.locator(".tut-opening")).toHaveClass(/gone/);
    await expect(page.locator(".tut-you")).toBeHidden();
    const b = (await box.boundingBox())!;
    {
      const g = (await page.locator(`.tut-stage [data-tut="${at}"]`).boundingBox())!;
      expect(g.x + g.width <= b.x || b.x + b.width <= g.x || g.y + g.height <= b.y || b.y + b.height <= g.y, at).toBe(true);
    }
  }
  await page.getByTestId("tut-skip").click();
  await page.getByTestId("tut-skip-ask").getByRole("button", { name: "Skip", exact: true }).click();
  await expect(page.getByTestId("tut-end")).toBeVisible();
});

// (Where his bar takes only the room it needs: a tablet across and a laptop.)
test("the board stays where it is when he's beaten", async ({ page }, info) => {
  await page.setViewportSize(info.project.name === "phone" ? { width: 1024, height: 768 } : { width: 1366, height: 768 });
  await page.goto("/?nolanding&quick&tutorial=boss&at=mate-to");
  const board = page.locator(".tut-stage .board-area");
  const says = (id: string) => expect(page.locator(`.tut-root[data-step="${id}"][data-state="line"]`)).toBeVisible({ timeout: 30_000 });
  await says("mate-to");
  const before = await board.boundingBox();
  await page.getByTestId("tut-glow").click();
  await says("won");
  await expect(page.locator(".tut-stage .boss-bar")).toContainText("Defeated!");
  expect(await board.boundingBox()).toEqual(before);
});

// (Where there's least room: the small phone and the small window.)
test("in Lights Out the narrator's box leaves the prompt and the meter to be read", async ({ page }, info) => {
  await page.setViewportSize(info.project.name === "phone" ? { width: 360, height: 640 } : { width: 900, height: 700 });
  await page.goto("/?nolanding&quick&tutorial=boss&at=two");
  const box = page.locator(".tut-box.on");
  await expect(box).toBeVisible({ timeout: 30_000 });
  for (const name of ["lights-prompt", "lights-meter"]) {
    const over = async () => {
      const [b, g] = [(await box.boundingBox())!, (await page.locator(`.tut-stage [data-tut="${name}"]`).boundingBox())!];
      return Math.min(b.x + b.width, g.x + g.width) > Math.max(b.x, g.x) && Math.min(b.y + b.height, g.y + g.height) > Math.max(b.y, g.y);
    };
    await expect.poll(over, { message: name }).toBe(false);
  }
});

test("skipped in the middle of Hollow's power or of a move, the battle stops: 5 s later nothing has moved or sounded", async ({ page }) => {
  await page.addInitScript(() => void ((window as any).__soundLog = []));
  const sounds = () => page.evaluate(() => ((window as any).__soundLog as string[]).length);
  const drawn = () => page.locator(".tut-stage").evaluate((el) => el.innerHTML);
  for (const [at, begun] of [
    ["nothing", ".lo-dock"], // Your move is played; then Lights Out.
    ["e4-to", ".tut-stage"], // Your move, his answer still to come.
  ] as const) {
    await page.goto(`/?nolanding&tutorial=boss&at=${at}`);
    await expect(page.locator(".tut-box.on")).toBeVisible({ timeout: 30_000 });
    // (Its glow; or, with nothing to tap, anywhere: his line shown whole, then on.)
    if (at === "nothing") await page.mouse.dblclick(12, 300);
    else await page.getByTestId("tut-glow").click();
    await expect(page.locator(".tut-root")).toHaveAttribute("data-state", "scene");
    await expect(page.locator(begun).first()).toBeVisible({ timeout: 15_000 });
    await page.getByTestId("tut-skip").click();
    await page.getByTestId("tut-skip-ask").getByRole("button", { name: "Skip", exact: true }).click();
    await expect(page.getByTestId("tut-end")).toBeVisible();
    await expect(page.locator(".tut-stage .board.hb")).toHaveCount(0);
    const [was, heard] = [await drawn(), await sounds()];
    await page.waitForTimeout(5000);
    expect(await drawn(), at).toBe(was);
    expect(await sounds(), at).toBe(heard);
  }
});

test("a window made smaller while he talks: his box goes where it would have been from the start", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop", "a computer's window");
  const [small, big] = [{ width: 900, height: 700 }, { width: 1920, height: 1080 }];
  const place = () => page.locator(".tut-box.on").evaluate((b: HTMLElement) => [b.style.left, b.style.top, b.style.width, b.style.height]);
  await page.setViewportSize(small);
  await page.goto("/?nolanding&tutorial=boss&at=hollow");
  await expect(page.locator(".tut-box.on")).toBeVisible({ timeout: 60_000 });
  await page.waitForTimeout(500);
  const first = await place();
  for (let i = 0; i < 3; i++) {
    await page.setViewportSize(big);
    await expect.poll(place).not.toEqual(first);
    await page.waitForTimeout(500);
    await page.setViewportSize(small);
    await expect.poll(place, { timeout: 3000 }).toEqual(first);
  }
});
