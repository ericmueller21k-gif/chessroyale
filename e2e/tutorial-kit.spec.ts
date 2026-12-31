import { expect, type Browser, type Page } from "@playwright/test";
import { FRIENDS, TUTORIAL } from "@chessroyale/core";
import { asSignedIn, historyGo, localSql, named, pickMode, tapInTown, test } from "./helpers.ts";
import { WALK_TEST_MS, noteFrames, noteSteps, walkTutorial } from "./tutorial-walk.ts";

/**
 * The tutorials' kit (docs/areas/tutorial.md), played on its own sample by tapping only what glows. The admins' switch (`/?tutorial=<part>`) is on
 * for the local server. Each part's own spec plays its own script.
 */
const step = (page: Page) => page.locator(".tut-root[data-step]").getAttribute("data-step");

test("a tutorial opens in the beam of light and plays to its end by tapping only what glows", async ({ page }) => {
  test.setTimeout(WALK_TEST_MS);
  const steps = await noteSteps(page);
  await page.goto("/?nolanding&tutorial=sample");
  await expect(page.locator(".tut-opening.beam .tut-you")).toBeVisible({ timeout: 30_000 });
  await walkTutorial(page);
  const seen = await steps();
  // (Every step in order, the second piece's too.)
  expect(seen).toEqual(["opening", "lights", "board", "clock", "piece", "square", "zone", "sheet", "second"]);
  await page.getByRole("button", { name: "Finish later" }).click();
  await expect(page.locator(".tut-root")).toHaveCount(0);
  await expect(page.locator(".tut-over")).toHaveCount(0);
});

test("only the glow answers a tap, and the box never covers it", async ({ page }) => {
  await page.goto("/?nolanding&tutorial=sample&at=piece");
  const glow = page.getByTestId("tut-glow");
  await expect(glow).toBeVisible({ timeout: 30_000 });
  await page.mouse.click(12, 300);
  await page.mouse.click(12, 300);
  expect(await step(page)).toBe("piece");
  // (And the skip never does: the real screen starts under its strip.)
  const strip = (await page.getByTestId("tut-skip").locator("span").boundingBox())!;
  expect(strip.y + strip.height).toBeLessThanOrEqual((await page.locator(".tut-stage").boundingBox())!.y);
  const [g, b] = [(await glow.boundingBox())!, (await page.getByTestId("tut-box").boundingBox())!];
  expect(g.x + g.width <= b.x || b.x + b.width <= g.x || g.y + g.height <= b.y || b.y + b.height <= g.y).toBe(true);
  await glow.click();
  await expect.poll(() => step(page)).not.toBe("piece");
});

test("Skip tutorial, Escape and Back ask the same question; Keep going changes nothing, Skip goes to the part's end", async ({ page }) => {
  await page.goto("/?nolanding&tutorial=sample&at=board");
  const ask = page.getByTestId("tut-skip-ask");
  await expect(page.getByTestId("tut-skip")).toBeVisible({ timeout: 30_000 });
  await expect(page.locator(".tut-box.on")).toBeVisible();
  for (const open of [() => page.getByTestId("tut-skip").click(), () => page.keyboard.press("Escape"), () => page.goBack()]) {
    await open();
    await expect(ask).toContainText("Skip this tutorial?");
    await expect(ask).toContainText("You can play it any time from the bottom of Settings.");
    await ask.getByRole("button", { name: "Keep going" }).click();
    await expect(ask).toHaveCount(0);
    expect(await step(page)).toBe("board");
  }
  await page.getByTestId("tut-skip").click();
  await ask.getByRole("button", { name: "Skip", exact: true }).click();
  await expect(page.getByTestId("tut-end")).toBeVisible();
});

test("the skip question says what finishing gives until the part's crate is earned, and the first part says it once near its start @phone-only", async ({ page }) => {
  await page.goto("/?nolanding");
  const id = await asSignedIn(page, "skip-crate");
  const note = page.locator("#tut-ask-note");
  const ask = async (part: string) => {
    await page.goto(`/?nolanding&quick&tutorial=${part}`);
    await expect(page.locator(".tut-box.on")).toBeVisible({ timeout: 30_000 });
    await page.getByTestId("tut-skip").click();
  };
  await ask("crowd");
  await expect(note).toHaveText("Finish it to get a free crate. You can play it any time from the bottom of Settings.");
  await expect(page.getByTestId("tut-skip-ask").getByRole("button")).toHaveText(["Keep going", "Skip"]);
  await page.getByRole("button", { name: "Keep going" }).click();
  const said: string[] = [];
  await expect(async () => {
    const now = (await page.locator(".tut-words").textContent()) ?? "";
    if (now !== said.at(-1)) said.push(now);
    if ((await step(page)) !== "shrink") await page.mouse.click(12, 300);
    expect(await step(page)).toBe("shrink");
  }).toPass({ intervals: [80], timeout: 30_000 });
  expect(said.filter((s) => /free crate/.test(s))).toEqual([`This only takes about ${TUTORIAL.firstMinutes} minutes, and you get a free crate at the end.`]);
  await localSql(page, "INSERT OR REPLACE INTO tutorials (user_id, part, started_at, finished_at) VALUES (?, 'duel', 1, 2)", id);
  await ask("duel");
  await expect(note).toHaveText("You can play it any time from the bottom of Settings.");
});

test("a held clock stops the real move clock and its bar; a move answers two taps or a drag", async ({ page }) => {
  await page.goto("/?nolanding&tutorial=sample&at=clock");
  const bar = page.locator(".tut-stage .timer-bar").first();
  const wide = () => bar.locator(".timer-fill").evaluate((el) => new DOMMatrix(getComputedStyle(el).transform).a);
  await expect(bar).toHaveAttribute("aria-label", "20 seconds left", { timeout: 30_000 });
  await expect(page.locator(".tut-box.on")).toBeVisible();
  const at = await wide();
  // (Time itself is what's checked.)
  await page.waitForTimeout(2500);
  await expect(bar).toHaveAttribute("aria-label", "20 seconds left");
  expect(Math.abs((await wide()) - at)).toBeLessThan(0.01);
  await page.mouse.click(12, 300);
  await page.mouse.click(12, 300);
  await expect.poll(() => step(page)).toBe("piece");
  await expect(bar).toHaveAttribute("aria-label", /^1\d seconds left/, { timeout: 5000 });
  expect(await wide()).toBeLessThan(at);

  // The drag: from the pawn's glow, let go on its square.
  const glow = page.getByTestId("tut-glow");
  await expect(glow).toBeVisible();
  const g = (await glow.boundingBox())!;
  const words = await page.locator(".tut-words").textContent();
  await page.mouse.move(g.x + g.width / 2, g.y + g.height / 2);
  await page.mouse.down();
  await page.mouse.move(g.x + g.width / 2, g.y - g.height * 1.5, { steps: 5 });
  await page.mouse.up();
  await expect.poll(() => step(page)).toBe("zone");
  await page.goto("/?nolanding&tutorial=sample&at=piece");
  await glow.click({ timeout: 30_000 });
  await expect.poll(() => step(page)).toBe("square");
  await expect(page.locator(".tut-box.on .tut-words")).toHaveText(words!);
});

test("a pop-up over the page stays through Back and Escape, and its button glows and answers", async ({ page }) => {
  await page.goto("/?nolanding&tutorial=sample&at=sheet");
  const sheet = page.getByTestId("sample-sheet");
  const ask = page.getByTestId("tut-skip-ask");
  await expect(page.getByTestId("tut-glow")).toBeVisible({ timeout: 30_000 });
  for (const back of [() => page.goBack(), () => page.keyboard.press("Escape")]) {
    await back();
    await expect(ask).toBeVisible();
    await expect(sheet).toBeVisible();
    await ask.getByRole("button", { name: "Keep going" }).click();
    await expect(ask).toHaveCount(0);
  }
  await page.getByTestId("tut-glow").click();
  await expect(sheet).toHaveCount(0);
  await expect.poll(() => step(page)).toBe("second");
});

test("the part is left and the device's own time is back after every way out: skipped, played to the end, and broken", async ({ page }) => {
  const own = () => page.evaluate(() => /native code/.test(Function.prototype.toString.call(Date.now)));
  const open = async (at: string) => {
    await page.goto(`/?nolanding&tutorial=sample&at=${at}`);
    await expect(page.locator(".tut-box.on")).toBeVisible({ timeout: 30_000 });
    expect(await own()).toBe(false);
  };
  await open("board");
  await page.getByTestId("tut-skip").click();
  await page.getByTestId("tut-skip-ask").getByRole("button", { name: "Skip", exact: true }).click();
  await expect(page.getByTestId("tut-end")).toBeVisible();
  expect(await own()).toBe(true);
  // (And the part was left as its card came up: nothing it was playing goes on under it. Once: closing the card leaves nothing again.)
  const left = () => page.evaluate(() => (globalThis as { tutorialLeft?: number }).tutorialLeft);
  expect(await left()).toBe(1);
  await page.goBack();
  await expect(page.locator(".tut-root")).toHaveCount(0);
  expect(await own()).toBe(true);
  expect(await left()).toBe(1);

  // (A cleanup of the part's that throws: the next one still runs, and the end card comes up.)
  await open("board");
  await page.evaluate(() => void ((globalThis as Record<string, unknown>).tutorialLeaveBreaks = true));
  await page.getByTestId("tut-skip").click();
  await page.getByTestId("tut-skip-ask").getByRole("button", { name: "Skip", exact: true }).click();
  await expect(page.getByTestId("tut-end")).toBeVisible();
  expect(await left()).toBe(1);
  expect(await own()).toBe(true);

  await open("second");
  await walkTutorial(page);
  expect(await own()).toBe(true);

  await open("clock");
  await page.evaluate(() => void ((globalThis as Record<string, unknown>).tutorialBreaks = true));
  await page.mouse.click(12, 300);
  await page.mouse.click(12, 300);
  await expect(page.locator(".tut-root")).toHaveCount(0);
  await expect(page.locator(".tut-over")).toHaveCount(0);
  expect(await own()).toBe(true);
  // (The app under it carries on.)
  await expect(page.locator(".crash")).toHaveCount(0);
});

test("a part that doesn't load says so, and there's a way out: its button, Escape or Back", async ({ page }) => {
  await page.route(/\/assets\/en-[^/]*\.js$/, (r) => r.abort());
  for (const leave of [() => page.getByRole("button", { name: "Go back" }).click(), () => page.keyboard.press("Escape"), () => page.goBack()]) {
    await page.goto("/?nolanding&tutorial=sample");
    await expect(page.getByRole("button", { name: "Try again" })).toBeVisible({ timeout: 30_000 });
    await leave();
    await expect(page.locator(".tut-root")).toHaveCount(0);
    await expect(page.locator(".fd-play")).toBeVisible();
  }
});

test("the light is as big as what it lights where the page is zoomed, words get room round them, and the board is dimmed less whatever is lit, unless a sheet covers it", async ({ page }) => {
  await page.goto("/?nolanding&tutorial=sample&at=board");
  await expect.poll(() => page.locator(".tut-dim .wt-hole").count(), { timeout: 30_000 }).toBeGreaterThan(0);
  const off = () =>
    page.evaluate(() => {
      const h = document.querySelector(".tut-dim .wt-hole")!;
      // (A board's squares: a hair less than the element they're in.)
      const r = document.querySelector('.tut-stage [data-tut="board"] .hb-container')!.getBoundingClientRect();
      return Math.max(...([["x", r.left], ["y", r.top], ["width", r.width], ["height", r.height]] as const).map(([k, v]) => Math.abs(Number(h.getAttribute(k)) - v)));
    });
  await expect.poll(off).toBeLessThan(1);
  await page.evaluate(() => void document.querySelector<HTMLElement>('.tut-stage [data-tut="board"]')!.style.setProperty("zoom", "0.7"));
  await expect.poll(off).toBeLessThan(1);
  const half = page.locator(".tut-dim .wt-half");
  for (const [at, n] of [["clock", 1], ["piece", 1], ["sheet", 0]] as const) {
    await page.goto(`/?nolanding&tutorial=sample&at=${at}`);
    await expect.poll(() => page.locator(".tut-dim .wt-hole").count(), { timeout: 30_000 }).toBeGreaterThan(0);
    await expect(half).toHaveCount(n);
    // (What's only lit has a gold edge, and it's still. What's to be tapped has the glow instead, once he has asked for it.)
    await expect(page.locator(".tut-edge g[mask] rect")).toHaveCount(at === "clock" ? 4 : 0);
    expect(await page.locator(".tut-edge").evaluate((e) => e.getAnimations({ subtree: true }).filter((a) => a.effect!.getComputedTiming().endTime === Infinity).length)).toBe(0);
    if (at !== "clock") continue;
    const room = await page.evaluate(() => {
      const r = document.querySelector('[data-tut="sample-words"]')!.getBoundingClientRect();
      const h = document.querySelector(".tut-dim .wt-hole")!;
      return [r.left - Number(h.getAttribute("x")), r.top - Number(h.getAttribute("y"))].map(Math.round);
    });
    expect(room).toEqual([6, 4]);
    // (Its own room, said on it: top, right, bottom, left.)
    await page.locator('.tut-stage [data-tut="sample-words"]').evaluate((e) => e.setAttribute("data-tut-room", "1 -2 5 3"));
    const sides = () =>
      page.evaluate(() => {
        const r = document.querySelector('.tut-stage [data-tut="sample-words"]')!.getBoundingClientRect();
        const [x, y, w, h] = ["x", "y", "width", "height"].map((k) => Number(document.querySelector(".tut-dim .wt-hole")!.getAttribute(k))) as [number, number, number, number];
        return [r.top - y, x + w - r.right, y + h - r.bottom, r.left - x].map(Math.round);
      });
    await expect.poll(sides).toEqual([1, -2, 5, 3]);
  }
});

test("the tutorials' list opens from your card on home and from the bottom of Settings: five to play, and the chest greyed until all five are", async ({ page }) => {
  await page.goto("/?nolanding");
  const list = page.getByTestId("tutorials");
  await expect(page.getByTestId("home-tutorials")).toHaveText("Tutorial 0/5", { timeout: 30_000 });
  await page.getByTestId("home-tutorials").click();
  await expect(list.locator("li[data-part]")).toHaveCount(TUTORIAL.parts.length);
  await expect(list).toContainText("0 of 5 played");
  await expect(page.getByTestId("tutorials-chest")).toBeDisabled();
  await page.keyboard.press("Escape");
  await expect(list).toHaveCount(0);
  await page.goto("/settings");
  await page.getByTestId("settings-tutorials").click();
  await expect(list).toBeVisible();
  // (Back closes the list, and Settings is still there.)
  await page.goBack();
  await expect(list).toHaveCount(0);
  await expect(page.getByTestId("settings-tutorials")).toBeVisible();
  await page.getByTestId("settings-tutorials").click();
  await list.locator('li[data-part="duel"] button').click();
  await expect(page.locator('.tut-root[data-tutorial="duel"]')).toBeVisible({ timeout: 30_000 });
});

test("\"Don't show this on my home page\", ticked on the list, takes the button off home for good; Settings keeps the list, and unticking brings it back (Eric, Dec 24)", async ({ page }) => {
  const link = page.getByTestId("home-tutorials");
  const tick = page.getByTestId("tutorials").getByRole("checkbox", { name: "Don't show this on my home page" });
  await page.goto("/?nolanding");
  await link.click({ timeout: 30_000 });
  await expect(tick).not.toBeChecked();
  await tick.check();
  await page.keyboard.press("Escape");
  await expect(link).toHaveCount(0);
  await page.goto("/?nolanding");
  await expect(page.getByRole("button", { name: "View profile", exact: true })).toBeVisible();
  await expect(link).toHaveCount(0);
  await page.goto("/settings");
  await page.getByTestId("settings-tutorials").click();
  await expect(tick).toBeChecked();
  await tick.uncheck();
  await page.goto("/?nolanding");
  await expect(link).toBeVisible({ timeout: 30_000 });
});

test("asked for from the list while a match is on: the list stays and its row says why, and nothing in it moves", async ({ page }) => {
  // (The lobby you're queued in goes quiet once you've stepped out of it: it never fills and takes you in while the list is looked at.)
  let quiet = false;
  await page.routeWebSocket(/\/api\/lobby\/[^/]+\/ws/, (ws) => {
    const server = ws.connectToServer();
    server.onMessage((m) => void (!quiet && ws.send(m)));
  });
  await page.goto("/?nolanding");
  await pickMode(page);
  await page.getByRole("button", { name: "PLAY", exact: true }).click({ timeout: 30_000 });
  await expect(page.getByRole("checkbox", { name: "Keep me in the queue" })).toBeChecked({ timeout: 30_000 });
  quiet = true;
  await page.getByRole("button", { name: "Exit", exact: true }).click();
  await page.getByTestId("home-tutorials").click();
  const list = page.getByTestId("tutorials");
  const places = () => list.locator(".tl-row, .tl-chest, .tl-name, .tl-play").evaluateAll((all) => all.map((e) => { const r = e.getBoundingClientRect(); return [r.x, r.y, r.width, r.height].map(Math.round).join(); }));
  for (const size of test.info().project.name === "phone" ? [{ width: 360, height: 640 }, { width: 390, height: 844 }] : [page.viewportSize()!]) {
    await page.setViewportSize(size);
    await expect(list).toBeVisible();
    await page.waitForTimeout(300);
    for (const part of TUTORIAL.parts) {
      const before = await places();
      const row = list.locator(`li[data-part="${part}"]`);
      await row.locator(".tl-play").click();
      await expect(row.getByText("Finish your match first.")).toBeVisible();
      expect(await places(), `${part} at ${size.width}`).toEqual(before);
    }
  }
  await expect(page.locator(".tut-root")).toHaveCount(0);
});

test("a part played to its end is ticked by the server and stays so; a skipped one isn't @phone-only", async ({ page }) => {
  test.setTimeout(WALK_TEST_MS);
  await page.goto("/?nolanding");
  await asSignedIn(page, "tutorials");
  await page.goto("/?nolanding&quick&tutorial=squads");
  await page.getByTestId("tut-skip").click({ timeout: 30_000 });
  await page.getByTestId("tut-skip-ask").getByRole("button", { name: "Skip", exact: true }).click();
  await expect(page.getByTestId("tut-end")).toContainText("Tutorial: 0 of 5");
  await page.goto("/?nolanding&quick&tutorial=duel");
  await walkTutorial(page);
  await expect(page.getByTestId("tut-end")).toContainText("Tutorial: 1 of 5");
  // (The server counts a part TUTORIAL.minPlaySec after it began: the device asks again by itself.)
  await expect.poll(async () => ((await (await page.request.get("/api/me")).json()) as { tutorials: string[] }).tutorials, { timeout: 40_000 }).toEqual(["duel"]);
  await page.goto("/?nolanding");
  await page.getByTestId("home-tutorials").click();
  await expect(page.locator("li.done[data-part]")).toHaveCount(1);
  await expect(page.locator('li.done[data-part="duel"]')).toBeVisible();
});

test("Save & exit leaves with no question; the list says Continue, which goes on from there, and a part finished in two sittings counts @phone-only", async ({ page }) => {
  test.setTimeout(WALK_TEST_MS);
  await page.goto("/?nolanding");
  await asSignedIn(page, "places");
  await page.goto("/?nolanding&quick&tutorial=duel");
  for (let i = 0; i < 60 && (await step(page).catch(() => "")) !== "vote"; i++) {
    if (await page.locator(".tut-box.on").isVisible()) await page.mouse.click(12, 300);
    await page.waitForTimeout(200);
  }
  await expect(page.locator('.tut-root[data-step="vote"][data-state="line"]')).toBeVisible();
  await page.getByRole("button", { name: "Save & exit" }).click();
  await expect(page.locator(".tut-over")).toHaveCount(0);
  await page.goto("/?nolanding");
  await expect(page.getByTestId("home-tutorials")).toBeVisible({ timeout: 30_000 });
  // (Nothing opens by itself because a place is kept.)
  await expect(page.locator(".tut-root")).toHaveCount(0);
  const row = (part: string) => page.locator(`li[data-part="${part}"] .tl-play`);
  await page.getByTestId("home-tutorials").click();
  await expect(row("duel")).toHaveText("Continue");
  await expect(row("crowd")).toHaveText("Play");
  const size = (part: string) => row(part).evaluate((el) => [(el as HTMLElement).offsetWidth, (el as HTMLElement).offsetHeight]);
  expect(await size("duel")).toEqual(await size("crowd"));
  // (In the dark until it's there: no beam is seen.)
  await page.addInitScript(() => {
    new MutationObserver(() => {
      const [root, dark] = [document.querySelector<HTMLElement>(".tut-root[data-step]"), document.querySelector(".tut-dark")];
      if (root && dark && root.dataset.step !== "vote" && !dark.classList.contains("on")) (window as unknown as { lit: string }).lit = root.dataset.step!;
    }).observe(document, { subtree: true, childList: true, attributes: true });
  });
  await row("duel").click();
  await expect(page.locator('.tut-root[data-step="vote"][data-state="line"]')).toBeVisible({ timeout: 30_000 });
  await page.goto("/?nolanding&quick&tutorial=duel");
  await expect(page.locator('.tut-root[data-step="vote"][data-state="line"]')).toBeVisible({ timeout: 30_000 });
  expect(await page.evaluate(() => (window as unknown as { lit?: string }).lit)).toBeUndefined();
  // (Its last steps only, to save a walk: the place as the device keeps it.)
  await page.evaluate(() => localStorage.setItem("hunchess.tutorials.place", localStorage.getItem("hunchess.tutorials.place")!.replace('"vote"', '"leave"')));
  await page.reload();
  await expect(page.locator('.tut-root[data-step="leave"][data-state="line"]')).toBeVisible({ timeout: 30_000 });
  await walkTutorial(page);
  await expect(page.getByTestId("tut-end")).toContainText("Tutorial: 1 of 5");
  await expect.poll(async () => ((await (await page.request.get("/api/me")).json()) as { tutorials: string[] }).tutorials, { timeout: 40_000 }).toEqual(["duel"]);
  await page.goto("/?nolanding");
  await page.getByTestId("home-tutorials").click();
  // (Its free crate waits on the row: the finish was sooner than the server counts one, so it didn't open at the end. On a slow machine it did.)
  await expect(row("duel")).toHaveText(/^(Open crate|Play again)$/);
});

test("the first tutorial: your pawn wears what you wear from the beam on, he says once what the buttons at the top do, and his voice stays off once it's off", async ({ page }) => {
  await page.route(/\/api\/me(\?.*)?$/, async (route) => {
    const res = await route.fetch();
    const body = await res.json();
    const it = (def: string) => ({ def, color: "red", blemish: 0, seed: 1 });
    await route.fulfill({ response: res, json: { ...body, locker: { ...(body.locker ?? {}), look: { head: it("top-hat"), weapon: it("katana") } } } });
  });
  // (Each drawing names its own gradients: the names aside.)
  const drawn = (at: string) => page.locator(at).evaluate((el) => [...el.querySelectorAll(".avatar > *")].map((n) => n.outerHTML).join("").replace(/id="[^"]*"|url\([^)]*\)/g, ""));
  const seen = await noteSteps(page);
  await page.goto("/?nolanding&tutorial=crowd");
  await expect(page.locator(".tut-opening.beam .tut-you .avatar-items").first()).toBeVisible({ timeout: 30_000 });
  const mine = await drawn(".tut-you");
  const words = page.locator(".tut-words");
  for (let i = 0; i < 60 && (await step(page)) !== "buttons"; i++) {
    await page.mouse.click(12, 300);
    await page.waitForTimeout(200);
  }
  await expect(words).toContainText("Up here you can save your spot and exit, skip, or mute me.");
  expect(await drawn('[data-tut="your-pawn"]')).toBe(mine);
  await page.getByRole("button", { name: "Turn the narrator's voice off" }).click();
  await expect(page.getByRole("button", { name: "Turn the narrator's voice on" })).toBeVisible();
  // (Its tap is its own: he's still on his line.)
  expect(await step(page)).toBe("buttons");
  // (Started over, it isn't said again; his voice is still off.)
  await page.evaluate(() => localStorage.removeItem("hunchess.tutorials.place"));
  await page.goto("/?nolanding&tutorial=crowd");
  await expect(page.getByRole("button", { name: "Turn the narrator's voice on" })).toBeVisible({ timeout: 30_000 });
  for (let i = 0; i < 60 && !["shrink", "buttons"].includes((await step(page)) ?? ""); i++) {
    if (await page.locator(".tut-box.on").isVisible()) await page.mouse.click(12, 300);
    await page.waitForTimeout(200);
  }
  expect(await seen()).not.toContain("buttons");
});

test("a match that starts closes a tutorial and takes over its step in the history: Back stays in the match, and once it's over and left, one Back is the page before @phone-only", async ({ browser }) => {
  const pool = `t${Math.random().toString(36).slice(2, 9)}`;
  const [a, b] = await Promise.all([0, 1].map(async () => (await browser.newContext({ ...test.info().project.use })).newPage()));
  await a!.goto("/handbook?nolanding");
  await expect(a!.getByRole("heading").first()).toBeVisible({ timeout: 30_000 });
  await a!.goto(`/1v1?nolanding&debug&pool=${pool}&tutorial=sample`);
  await expect(a!.locator(".tut-root")).toBeVisible({ timeout: 30_000 });
  await b!.goto(`/1v1?nolanding&debug&pool=${pool}`);
  await expect(a!.locator(".tut-root")).toHaveCount(0, { timeout: 40_000 });
  await expect(a!).toHaveURL(/\/1v1\/\w+/);
  // (The step's move is a moment's work: the address is the match's before and after it.)
  await a!.waitForTimeout(500);
  await expect(a!).toHaveURL(/\/1v1\/\w+/);
  // (Back never leaves a game under way, however it was opened. Dec 30.)
  for (let i = 0; i < 2; i++) {
    await historyGo(a!, -1);
    await expect(a!).toHaveURL(/\/1v1\/\w+/);
    await expect(a!.getByRole("button", { name: "Match options" })).toBeVisible({ timeout: 30_000 });
  }
  await a!.getByRole("button", { name: "Match options" }).click();
  await a!.getByRole("dialog", { name: "Match options" }).getByRole("button", { name: /^(Resign|Leave)/ }).click();
  await a!.getByRole("alertdialog").getByRole("button", { name: /^(Resign|Leave)/ }).click();
  await a!.getByRole("button", { name: "Home", exact: true }).filter({ visible: true }).last().click();
  await expect(a!.getByRole("button", { name: "PLAY", exact: true })).toBeVisible();
  await a!.goBack();
  await expect(a!).toHaveURL(/\/handbook/);
});

test.describe("a new account", () => {
  test.use({ tutorialsTaken: false, tutorialSeen: false });
  const root = (page: Page) => page.locator(".tut-root");
  const skipTo = async (page: Page) => {
    await page.getByTestId("tut-skip").click({ timeout: 30_000 });
    await page.getByTestId("tut-skip-ask").getByRole("button", { name: "Skip", exact: true }).click();
    await page.getByRole("button", { name: "Finish later" }).click();
  };
  const skip = async (page: Page) => {
    await skipTo(page);
    await expect(root(page)).toHaveCount(0);
  };

  test("goes straight into the first tutorial, once ever: home isn't seen for a frame before it and the walkthrough never comes; a guest has the walkthrough alone", async ({ page }) => {
    const tour = page.getByRole("dialog", { name: "Welcome walkthrough" });
    await page.goto("/?nolanding");
    await page.locator(".wt-skip").click({ timeout: 30_000 });
    await page.waitForTimeout(1500);
    await expect(root(page)).toHaveCount(0);
    await page.evaluate(() => localStorage.removeItem("hunchess.tutorial.dismissed"));
    await asSignedIn(page, "taken-in");
    const frames = await noteFrames(page);
    await page.goto("/?nolanding");
    await expect(page.locator('.tut-root[data-tutorial="crowd"] .tut-stage')).toHaveCount(1, { timeout: 30_000 });
    await expect(page.locator(".tut-opening.beam .tut-you")).toBeVisible({ timeout: 30_000 });
    const seen = await frames();
    expect(seen).toContain("dark");
    expect(seen).not.toContain("home");
    // (Back, in the opening too, asks to skip and then keeps going; it never leaves the page.)
    for (const n of [1, 0]) {
      await historyGo(page, -1);
      await expect(page.getByTestId("tut-skip-ask")).toHaveCount(n);
      await expect(root(page)).toHaveCount(1);
    }
    await skip(page);
    await expect(page.getByTestId("home-tutorials")).toBeVisible();
    await page.waitForTimeout(1500);
    await expect(tour).toHaveCount(0);
    // (By the server's word on any device: this one's own note is cleared.)
    await page.evaluate(() => localStorage.removeItem("hunchess.tutorials.taken"));
    await page.goto("/?nolanding");
    await expect(page.getByTestId("home-tutorials")).toBeVisible({ timeout: 30_000 });
    await page.waitForTimeout(1500);
    await expect(root(page)).toHaveCount(0);
    await expect(tour).toHaveCount(0);
    // (Settings' own button still brings the walkthrough back.)
    await page.goto("/settings");
    await page.getByRole("button", { name: /Show the walkthrough again/ }).click();
    await page.goto("/?nolanding");
    await expect(tour).toBeVisible({ timeout: 30_000 });
  });

  test("whose first tutorial doesn't load has home as ever, with the walkthrough @phone-only", async ({ page }) => {
    await page.goto("/faq");
    await asSignedIn(page, "no-code");
    await page.route(/\/assets\/Stage-[^/]*\.js$/, (r) => r.abort("connectionreset"));
    const frames = await noteFrames(page);
    await page.goto("/?nolanding");
    await expect(page.getByRole("dialog", { name: "Welcome walkthrough" })).toBeVisible({ timeout: 30_000 });
    await expect(page.getByTestId("home-dark")).toHaveCount(0);
    await expect(root(page)).toHaveCount(0);
    // (And the frames say so: what "home isn't seen" above goes by.)
    expect(await frames()).toContain("home");
  });

  for (const during of [true, false])
    test(`whose first tutorial's code hangs isn't left in the dark: home and the walkthrough come, and code landing ${during ? "under it" : "after it"} opens nothing over them @phone-only`, async ({ page }) => {
      const tour = page.getByRole("dialog", { name: "Welcome walkthrough" });
      await page.goto("/faq");
      await asSignedIn(page, "hangs");
      let land = () => undefined as void;
      const held = new Promise<void>((ok) => (land = ok));
      await page.route(/\/assets\/Stage-[^/]*\.js$/, async (r) => (await held, r.continue()));
      await page.goto("/?nolanding");
      await expect(page.getByTestId("home-dark")).toBeVisible({ timeout: 30_000 });
      await expect(tour).toBeVisible({ timeout: TUTORIAL.firstWaitMs + 5000 });
      const frames = () => page.evaluate(() => [".fd-dark", ".tut-root"].filter((s) => document.querySelector(s)));
      const skipTour = () => page.locator(".wt-skip").click();
      if (!during) await skipTour();
      await page.waitForTimeout(1000);
      expect(await frames()).toEqual([]);
      const landed = page.waitForResponse(/\/assets\/Stage-[^/]*\.js$/);
      land();
      await landed;
      await page.waitForTimeout(2000);
      expect(await frames()).toEqual([]);
      // (Here as the walkthrough closes, it opens then, as ever. Too late for that, it's the next visit's.)
      if (during) await skipTour();
      else await page.goto("/?nolanding");
      await expect(page.locator(".tut-opening.beam .tut-you")).toBeVisible({ timeout: 30_000 });
    });

  test("meets the tower's tutorial the first time it walks into the tower @phone-only", async ({ page }) => {
    test.setTimeout(180_000);
    await page.goto("/?nolanding");
    await asSignedIn(page, "tower-in");
    await page.goto("/town?debug&pace=quick&sky=day");
    await expect(page.locator("canvas.town-canvas")).toHaveAttribute("data-ready", "1", { timeout: 40_000 });
    const card = await tapInTown(page, "home", "tower", page.getByRole("dialog", { name: "Battle Tower", exact: true }));
    await card.getByRole("button", { name: "Go in" }).click();
    await expect(page.locator('.tut-root[data-tutorial="tower"]')).toBeVisible({ timeout: 30_000 });
    await skip(page);
    await expect(page.locator("[data-room='tower']")).toBeVisible({ timeout: 20_000 });
    await page.evaluate(() => localStorage.removeItem("hunchess.tutorials.taken"));
    // (The town opens again where you were, in the tower.)
    await page.goto("/town?debug&pace=quick&sky=day");
    await expect(page.locator("[data-room='tower']")).toHaveAttribute("data-ready", "1", { timeout: 20_000 });
    await page.waitForTimeout(1500);
    await expect(root(page)).toHaveCount(0);
  });

  /** Nothing has opened by itself, and nothing is spent. */
  const waits = async (page: Page) => {
    await page.waitForTimeout(2500);
    await expect(root(page)).toHaveCount(0);
    expect(await page.evaluate(() => localStorage.getItem("hunchess.tutorials.taken"))).toBeNull();
  };
  const opens = (page: Page, part: string) => expect(page.locator(`.tut-root[data-tutorial="${part}"]`)).toBeVisible({ timeout: 15_000 });
  /** Signed in, home's walkthrough behind it. */
  const signedIn = async (page: Page, name: string) => {
    await page.addInitScript(() => localStorage.setItem("hunchess.tutorial.dismissed", "1"));
    // (On a page that isn't home: its first tutorial would open there and then.)
    await page.goto("/faq");
    await asSignedIn(page, name);
  };

  test("in a 1 v 1 search, and on home with it going on: the first tutorial waits, a moderator's warning doesn't wait for it, and it opens as the search is canceled", async ({ page }) => {
    await signedIn(page, "searching");
    const me = await page.evaluate(() => fetch("/api/me").then((r) => r.json()).then((p) => p.user.id as string));
    await localSql(page, "INSERT INTO chat_mod_log (user_id, at, action, until, by, reason, note, seen) VALUES (?, ?, 'warn', NULL, 'e2e', '', '', 0)", me, Date.now());
    await page.goto(`/1v1?nolanding&debug&pool=tut-${Date.now().toString(36)}${test.info().project.name}`);
    await expect(page.locator(".dv-search")).toContainText("Finding opponent…", { timeout: 30_000 });
    await waits(page);
    // (Stepped out of it, onto home.)
    await page.getByRole("button", { name: /Back/ }).first().click();
    const cancel = page.getByRole("button", { name: /^Cancel/ }).first();
    await expect(cancel).toBeVisible();
    await page.getByRole("dialog", { name: "A note about your chat" }).getByRole("button", { name: "Got it" }).click();
    await waits(page);
    await cancel.click();
    await page.getByRole("button", { name: /^Yes/ }).click();
    await opens(page, "crowd");
  });

  test("at a party's link: the first tutorial waits, and opens as its sheet is closed", async ({ page }) => {
    await signedIn(page, "party");
    await page.goto("/squads/party/ABCDE?nolanding");
    const sheet = page.getByRole("dialog", { name: "Squads party" });
    await expect(sheet).toBeVisible({ timeout: 30_000 });
    await waits(page);
    await sheet.getByRole("button", { name: "Close" }).click();
    await opens(page, "crowd");
  });

  test("at a lobby's invite: the first tutorial waits, and opens as its sheet is closed", async ({ page, browser }) => {
    await signedIn(page, "lobby");
    const host = await (await browser.newContext({ ...test.info().project.use })).newPage();
    await host.goto("/?nolanding");
    const code = await host.evaluate(() => fetch("/api/lobby", { method: "POST", headers: { "content-type": "application/json" }, body: "{}" }).then((r) => r.json()).then((l) => l.code as string));
    await page.goto(`/lobby/${code}?nolanding`);
    const sheet = page.getByRole("dialog").filter({ has: page.getByRole("button", { name: "Join lobby" }) });
    await expect(sheet).toBeVisible({ timeout: 30_000 });
    await waits(page);
    await sheet.getByRole("button", { name: "Close" }).click();
    await opens(page, "crowd");
  });

  /** The tower's clerk tapped, until his card shows. */
  const clerkCard = async (page: Page) => {
    const clerk = page.getByRole("dialog", { name: "Clerk", exact: true });
    await expect(async () => {
      const at = await page.evaluate(() => (window as any).__shopAt?.("keeper") ?? null);
      const room = (await page.locator("canvas.town-shop-canvas").boundingBox())!;
      if (!(await clerk.isVisible())) await page.mouse.click(room.x + at.x, room.y + at.y);
      await expect(clerk).toBeVisible({ timeout: 8000 });
    }).toPass({ timeout: 40_000 });
    return clerk;
  };
  /** A friend's invite to their Battle Tower party or their lobby, sent while you were away from home; home opened with it waiting. */
  const invited = async (page: Page, browser: Browser, name: string, kind: "tower" | "crowd") => {
    await signedIn(page, name);
    const id = (p: Page) => p.evaluate(() => fetch("/api/me").then((r) => r.json()).then((x) => x.user.id as string));
    const post = (p: Page, path: string, body: object) =>
      p.evaluate(([path, body]) => fetch(path, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }).then((r) => r.json()), [path, body] as const);
    const friend = await (await browser.newContext({ ...test.info().project.use })).newPage();
    await friend.goto("/?nolanding");
    const [me, them] = [await id(page), await id(friend)];
    await post(friend, "/api/friends/request", { id: me });
    await post(page, "/api/friends/answer", { id: them, accept: true });
    const { code } = (await post(friend, kind === "tower" ? "/api/tower/party" : "/api/lobby", {})) as { code: string };
    await post(friend, "/api/friends/invite", { id: me, kind, code });
    await page.goto("/?nolanding&debug");
    const accept = page.locator(".fr-toast").getByRole("button", { name: "Accept" });
    await expect(accept).toBeVisible({ timeout: 20_000 });
    await waits(page);
    return { accept, asked: `**/api/${kind === "tower" ? "tower/party" : "lobby"}/${code}` };
  };
  /** The server's answer to the join, `ms` late. */
  const late = (page: Page, asked: string, ms: number) =>
    page.route(asked, async (r) => {
      await new Promise((ok) => setTimeout(ok, ms));
      await r.continue();
    });

  test("a friend's invite into the tower, the server slow to answer: nothing opens on the way in, and the tower's opens once the party's left and the clerk's card closed @phone-only", async ({ page, browser }) => {
    test.setTimeout(240_000);
    const { accept, asked } = await invited(page, browser, "invited", "tower");
    await late(page, asked, 4000);
    await accept.click();
    await waits(page);
    await expect(page.locator("[data-room='tower']")).toHaveAttribute("data-ready", "1", { timeout: 60_000 });
    await waits(page);
    const clerk = await clerkCard(page);
    await clerk.getByRole("button", { name: "Leave party" }).click();
    await waits(page);
    await page.keyboard.press("Escape");
    await opens(page, "tower");
  });

  test("a friend's invite to their lobby, the server slow to answer: nothing opens on the way in or there; and to a party that has closed: it opens @phone-only", async ({ page, browser }) => {
    test.setTimeout(120_000);
    const { accept, asked } = await invited(page, browser, "lobby-invited", "crowd");
    await late(page, asked, 4000);
    await accept.click();
    await waits(page);
    await expect.poll(() => page.evaluate(() => (window as any).match?.phase?.kind ?? null), { timeout: 20_000 }).toBe("lobby");
    await waits(page);
    const other = await (await browser.newContext({ ...test.info().project.use })).newPage();
    const closed = await invited(other, browser, "closed-invited", "tower");
    await other.route(closed.asked, async (r) => {
      await new Promise((ok) => setTimeout(ok, 4000));
      await r.fulfill({ status: 404, json: { open: false } });
    });
    await closed.accept.click();
    await waits(other);
    await opens(other, "crowd");
  });

  test("a battle that comes back after Try again loads the page again (Dec 23): nothing opens on the way in, and the first tutorial opens once it's left @phone-only", async ({ page }) => {
    test.setTimeout(120_000);
    // (Its files fail until the page is asked for again, as in a browser that keeps a failed file.)
    let loads = 0;
    await signedIn(page, "battle-back");
    await page.evaluate(() => localStorage.setItem("hunchess.tutorials.taken", "all"));
    page.on("request", (r) => void (r.isNavigationRequest() && r.frame() === page.mainFrame() && loads++));
    await page.route(/\/assets\/game-screens-[^/]*\.js$/, (r) => (loads === 1 ? r.abort("connectionreset") : r.continue()));
    await page.goto("/?nolanding");
    await pickMode(page);
    await page.getByRole("radiogroup", { name: "Matchmaking" }).getByRole("radio", { name: /^Bots/ }).click();
    await page.getByRole("button", { name: "PLAY", exact: true }).click();
    const box = page.getByRole("dialog", { name: "Bot level" });
    await box.getByRole("radio", { name: /^Medium/ }).click();
    await box.getByRole("button", { name: "OK", exact: true }).click();
    const again = page.getByRole("alert").filter({ hasText: "This screen didn't load" }).getByRole("button", { name: "Try again" });
    await expect(again).toBeVisible({ timeout: 30_000 });
    // (New to the tutorials from here on; any that opens is noted.)
    await page.evaluate(() => localStorage.removeItem("hunchess.tutorials.taken"));
    await page.addInitScript(() => {
      new MutationObserver(() => document.querySelector(".tut-root") && ((window as any).__tutOpened = true)).observe(document, { childList: true, subtree: true });
    });
    await again.click();
    await expect(page.locator(".board-area .board-wrap").first()).toBeVisible({ timeout: 40_000 });
    expect(loads, "loaded again by the tap, once").toBe(2);
    await waits(page);
    expect(await page.evaluate(() => (window as any).__tutOpened ?? false), "no tutorial on the way in").toBe(false);
    await page.locator(".mm-more").first().click();
    await page.locator(".mm-list").getByText(/^(Resign|Leave the match)$/).click();
    await page.locator(".mm-confirm .mm-go").click();
    await opens(page, "crowd");
  });

  test("the friends list never comes: the first tutorial doesn't wait on it for long @phone-only", async ({ page }) => {
    await signedIn(page, "no-list");
    await page.route("**/api/friends", () => undefined);
    await page.goto("/?nolanding");
    await opens(page, "crowd");
  });

  test("another tutorial open as the wait ends: the first one opens once that's over @phone-only", async ({ page, browser }) => {
    test.setTimeout(120_000);
    // (An invite's pop-up holds it, and goes by itself after FRIENDS.toastMs, under the tutorial picked from the list.)
    await invited(page, browser, "from-list", "tower");
    // (On a phone the pop-up lies over the list's button.)
    await page.getByTestId("home-tutorials").evaluate((b) => (b as HTMLElement).click());
    await page.locator('li[data-part="duel"] .tl-play').click();
    await opens(page, "duel");
    await page.waitForTimeout(FRIENDS.toastMs + 1000);
    await skipTo(page);
    await opens(page, "crowd");
  });
});

test("the question to skip, and the card after it, are on top of the opening's pawn, in every part", async ({ page }) => {
  /** Inside the card's round corners: the same picture with the opening there as without it. */
  const onTop = async (card: string, what: string) => {
    const b = (await page.getByTestId(card).boundingBox())!;
    const shot = () => page.screenshot({ clip: { x: b.x + 20, y: b.y + 20, width: b.width - 40, height: b.height - 40 } });
    const seen = await shot();
    const hide = await page.addStyleTag({ content: ".tut-opening { visibility: hidden; } .tut-opening * { visibility: hidden !important; }" });
    expect(seen.equals(await shot()), what).toBe(true);
    await hide.evaluate((e) => (e as HTMLElement).remove());
  };
  for (const part of TUTORIAL.parts) {
    await page.goto(`/?nolanding&tutorial=${part}`);
    await expect(page.locator(".tut-opening.beam .tut-you")).toBeVisible({ timeout: 60_000 });
    await page.getByTestId("tut-skip").click();
    await onTop("tut-skip-ask", `${part}: the question`);
    await page.getByTestId("tut-skip-ask").getByRole("button", { name: "Skip", exact: true }).click();
    await expect(page.getByTestId("tut-end")).toBeVisible();
    await onTop("tut-end", `${part}: its card`);
  }
});

test("the Welcome Crate's notice is home's alone: never over a Victory screen, a part's or a real one, then on home as a part ends", async ({ page }) => {
  await named(page, "Tess");
  await page.goto("/");
  await asSignedIn(page, "welcome", { welcomeNotice: true });
  const notice = page.locator(".welcome-notice");
  for (const scene of ["boss-win", "tower-floor"]) {
    await page.goto(`/?scene=${scene}`);
    await expect(page.locator(".results").first()).toBeVisible({ timeout: 60_000 });
    await page.waitForTimeout(1000);
    await expect(notice, scene).toHaveCount(0);
  }
  for (const [part, at] of [["tower", "won"], ["crowd", "podium"]] as const) {
    await page.goto(`/?nolanding&quick&tutorial=${part}&at=${at}`);
    await expect(page.locator(`.tut-root[data-step="${at}"][data-state="line"]`)).toBeVisible({ timeout: 60_000 });
    await expect(page.locator(".tut-stage .results").first()).toBeVisible();
    // (It would show as soon as the page is there: a second is long enough to see that it doesn't.)
    await page.waitForTimeout(1000);
    await expect(notice, part).toHaveCount(0);
  }
  await page.getByTestId("tut-skip").click();
  await page.getByTestId("tut-skip-ask").getByRole("button", { name: "Skip", exact: true }).click();
  await page.getByTestId("tut-end").getByRole("button", { name: "Finish later" }).click();
  await expect(notice).toBeVisible();
});

test("each part's end card names the Welcome Chest and leads to the next part, Squads' to the Battle Tower, whole on the smallest phone", async ({ page }) => {
  if (test.info().project.name === "phone") await page.setViewportSize({ width: 320, height: 568 });
  const end = page.getByTestId("tut-end");
  for (const [i, part] of TUTORIAL.parts.entries()) {
    await page.goto(`/?nolanding&tutorial=${part}`);
    await page.getByTestId("tut-skip").click({ timeout: 60_000 });
    await page.getByTestId("tut-skip-ask").getByRole("button", { name: "Skip", exact: true }).click();
    await expect(end).toContainText("Each tutorial gives you a free crate, and all five give you a Welcome Chest.");
    const b = (await end.boundingBox())!;
    const v = page.viewportSize()!;
    expect(b.x >= 0 && b.y >= 0 && b.x + b.width <= v.width && b.y + b.height <= v.height, `${part}: ${JSON.stringify(b)}`).toBe(true);
    await expect(end.getByRole("button", { name: /^Next: / })).toHaveCount(i < TUTORIAL.parts.length - 1 ? 1 : 0);
    if (part !== "squads") continue;
    await end.getByRole("button", { name: "Next: Battle Tower" }).click();
    await expect(end).toHaveCount(0);
    await expect(page.locator('.tut-over[aria-label="Battle Tower"]')).toBeVisible({ timeout: 60_000 });
  }
});
