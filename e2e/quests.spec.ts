import { expect, type Page } from "@playwright/test";
import { asSignedIn, bossAloneFromHome, endGaps, oneXpDay, openPlayWithFriends, pickMode, playAsGuest, leaveQueue, submitMove, test } from "./helpers.ts";
import { SIGN_UP_PROMPT } from "@chessroyale/core";

/**
 * Quests (XP phase 3, Nov 9; docs/decisions/2026-11-09-quests-*.md), phone and computer: the overlay with the server's quests from the
 * Quests button and the reroll (once a day per daily, kept by the server); the overlay by itself on a signed-in account's first home visit of
 * the day, once; the entry greyed for a guest where sign-in is set up; a quest finished by a game: its line in the result's toast, its
 * XP in the box ("Quests +1,800") and "Done!" in the overlay after; back on home after a game that moved quests, the Quests button's
 * green dot (Dec 17: the overlay no longer opens by itself for it), and the button's opening slides them and clears the dot. The test switch ?quests=<kind>[:<progress>],… sets your quests.
 * QUESTS_SHOTS=<dir> saves the stills (the overlay light and dark, a finished quest, the result's toast, a 320 px top bar).
 */
const SHOTS = process.env.QUESTS_SHOTS;

type Answer = { quests: { id: string; name: string; progress: number; target: number; canReroll: boolean }[]; day: number };
const answer = async (page: Page) => (await (await page.request.get("/api/quests")).json()) as Answer;

/** Home with your quests set by the test switch, once the server has them. */
async function homeWith(page: Page, quests: string, names: string[]) {
  await page.goto(`/?quests=${quests}`);
  await expect.poll(async () => (await page.context().cookies()).some((c) => c.name === "hc_session"), { timeout: 20_000 }).toBe(true);
  await expect.poll(async () => (await answer(page)).quests.map((q) => q.name), { timeout: 20_000 }).toEqual(names);
}

const dialog = (page: Page) => page.getByRole("dialog", { name: "Daily Quests" });
// (A phone's top-bar "Quests"; a computer's side-menu "Daily Quests", Nov 10.)
const entry = (page: Page) => page.getByRole("button", { name: /^(Daily )?Quests$/ });

// (Every test here sets quests, then reads or moves them: one XP day each, so a test begun just before the day's turn waits it out.)
test.beforeEach(async ({}, testInfo) => oneXpDay(6, testInfo));

test("the Quests button opens the server's quests (names, goals, progress, rewards, the countdowns); the reroll swaps a daily once a day (each its own) and the server keeps it", async ({ page }, testInfo) => {
  await homeWith(page, "squad-up:1,fifty-fifty,regular:3", ["Squad Up", "Fifty-Fifty", "Regular"]);
  await expect(entry(page)).toBeEnabled();
  await entry(page).click();
  const d = dialog(page);
  await expect(d).toBeVisible();
  await expect(d.locator(".qo-name")).toHaveText(["Squad Up", "Fifty-Fifty", "Regular"]);
  await expect(d.locator(".qo-goal")).toHaveText(["Play 2 Squads games", "Play a 50 v 50 game", "Complete 10 games"]);
  await expect(d.locator(".qo-count")).toHaveText(["1/2", "0/1", "3/10"]);
  await expect(d.locator(".qo-row.weekly .qo-xp")).toHaveText("+1,500 XP");
  await expect(d.getByText(/^New quests in \d+[hm]$/)).toBeVisible();
  await expect(d.getByText(/^Resets in \d+[dhm]$/)).toBeVisible();
  if (SHOTS) {
    for (const scheme of ["light", "dark"] as const) {
      await page.emulateMedia({ colorScheme: scheme });
      await page.waitForTimeout(150);
      await page.screenshot({ path: `${SHOTS}/quests-overlay-${testInfo.project.name}-${scheme}.png` });
    }
  }
  // The reroll: Squad Up (1/2) swapped for a quest you don't hold, at 0; only its reroll greys (still there), Fifty-Fifty keeps its own.
  await d.locator(".qo-row").first().locator(".qo-reroll").click();
  await expect(d.locator(".qo-name").first()).not.toHaveText("Squad Up");
  await expect(d.locator(".qo-name").first()).not.toHaveText("Fifty-Fifty");
  await expect(d.locator(".qo-reroll").first()).toBeDisabled();
  await expect(d.locator(".qo-reroll").nth(1)).toBeEnabled();
  const swapped = await d.locator(".qo-name").first().textContent();
  await d.getByRole("button", { name: "Got it" }).click();
  await expect(d).toHaveCount(0);
  // (The server's: home again (without the test switch, which would set them again), the same quests, the swapped one's reroll used.)
  await page.goto("/");
  await expect(entry(page)).toBeEnabled({ timeout: 20_000 });
  await entry(page).click();
  await expect(dialog(page).locator(".qo-name")).toHaveText([swapped!, "Fifty-Fifty", "Regular"]);
  await expect(dialog(page).locator(".qo-reroll").first()).toBeDisabled();
  await expect(dialog(page).locator(".qo-reroll").nth(1)).toBeEnabled();
  expect((await answer(page)).quests.map((q) => q.canReroll)).toEqual([false, true, false]);
  await dialog(page).getByRole("button", { name: "Close" }).click();
  await expect(dialog(page)).toHaveCount(0);
});

test("the weekly's \"+1,500 XP\" keeps 6 px to the divider and the card's edge at every phone size (Dec 24: 1 px at 440)", { tag: "@phone-only" }, async ({ page }) => {
  await page.goto("/?scene=quests");
  for (const [width, height] of [[320, 568], [360, 640], [390, 844], [430, 932], [440, 786]] as const) {
    await page.setViewportSize({ width, height });
    const room = await page.locator(".qo-row.weekly").evaluate((row) => {
      const words = document.createRange();
      words.selectNodeContents(row.querySelector(".qo-xp")!);
      const w = words.getBoundingClientRect();
      const reward = row.querySelector(".qo-reward")!;
      const line = (e: Element, side: "Left" | "Right") => parseFloat(getComputedStyle(e)[`border${side}Width`]);
      return [w.left - reward.getBoundingClientRect().left - line(reward, "Left"), row.getBoundingClientRect().right - line(row, "Right") - w.right];
    });
    expect(Math.min(...room), `${width} × ${height}: ${room.map((r) => r.toFixed(1)).join(" and ")} px`).toBeGreaterThanOrEqual(6);
  }
});

test("the day streak in the pop-up (Dec 4): the week as 7 bubbles on a line under the title, each named by its day, filled for the days played, today's ringed, the key filling its bubble and day 7's always gold, today's reward under it; one size whatever it shows; a tap opens how it works, and Escape closes that first", async ({ page }) => {
  // (The ring's parts as the browser draws them: the gap's and the ring's colors and how far each reaches, the bubble's fill and border.)
  const ring = (step: string) =>
    dialog(page)
      .locator(`${step} .qo-bub`)
      .first()
      .evaluate((el) => {
        const cs = getComputedStyle(el);
        const shadows = cs.boxShadow === "none" ? [] : cs.boxShadow.split(/,(?![^(]*\))/).map((x) => ({ color: /(rgba?|color)\([^)]*\)/.exec(x)![0], reach: parseFloat(x.trim().split(" ").pop()!) }));
        return { shadows, fill: cs.backgroundColor, border: cs.borderTopColor, panel: getComputedStyle(el.closest(".qo-streak")!).backgroundColor };
      });
  const d = dialog(page);
  const open = async (streak: string) => {
    await homeWith(page, `squad-up:1,fifty-fifty,regular:3&streak=${streak}`, ["Squad Up", "Fifty-Fifty", "Regular"]);
    await entry(page).click();
    await expect(d.locator(".qo-step")).toHaveCount(7);
    // (The card has opened: its boxes are read at its full size.)
    await d.evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)));
  };
  const read = () => d.evaluate((el) => [".qo-streak", ".qo-track", ".qo-streak-line", ".qo-rows", ".qo-ok"].map((s) => { const b = el.querySelector(s)!.getBoundingClientRect(); return [s, Math.round(b.x), Math.round(b.y), Math.round(b.width), Math.round(b.height)]; }));
  let first: unknown = null;
  // (`?streak=` sets what the server would send: none yet, 4 days with today to play, 3 with today played, 2 with yesterday saved, not read.)
  // (Today is its ring alone: its name is its day's, never "Today". Eric, Dec 4.)
  // (`prizes`: the drawings in the line, as a screen reader names them. Day 3 and day 10 add the key and day 7 the boss crate, whose
  // drawing has letters of its own, so its line is matched from its start. `9` is week 2, named Day 1 to Day 7 again: Eric, Dec 4.)
  for (const [q, count, line, done, today, prizes] of [
    ["0", "Start a streak today", /^Play a game today:\s*\+200 XP$/, 0, "Day 1", ["and a crate"]],
    ["2", "2-day streak", /^Play a game today:\s*\+200 XP$/, 2, "Day 3", ["a crate", "and a crate key"]],
    ["4", "4-day streak", /^Play a game today:\s*\+200 XP$/, 4, "Day 5", ["and a crate"]],
    ["6", "6-day streak", /^Play a game today:\s*\+200 XP/, 6, "Day 7", ["a crate", "and a boss crate"]],
    ["3t", "3-day streak", /^Tomorrow:\s*\+200 XP$/, 3, "Day 3", ["and a crate"]],
    ["2s", "2-day streak", /^You missed yesterday, and your streak was saved\.$/, 2, "Day 3", []],
    ["9", "9-day streak", /^Play a game today:\s*\+200 XP$/, 2, "Day 3", ["a crate", "and a crate key"]],
    ["none", "Day streak", /^\s*$/, 0, null, []],
  ] as const) {
    await open(q);
    await expect(d.locator(".qo-streak-count")).toHaveText(count);
    await expect(d.locator(".qo-streak-line")).toHaveText(line);
    await expect(d.locator(".qo-step.done")).toHaveCount(done);
    await expect(d.locator(".qo-step.today")).toHaveCount(today ? 1 : 0);
    if (today) await expect(d.locator(".qo-step.today .qo-step-day")).toHaveText(today);
    // The line's prizes: each drawing once, with its name.
    expect(await d.locator(".qo-streak-line [role=img]").evaluateAll((els) => els.map((el) => el.getAttribute("aria-label"))), `?streak=${q}: the line's prizes`).toEqual([...prizes]);
    await expect(d.locator(".qo-streak-line .qo-streak-art.key")).toHaveCount(prizes.some((p) => p.endsWith("crate key")) ? 1 : 0);
    await expect(d.locator(".qo-streak-line .boss-crate-art")).toHaveCount(prizes.some((p) => p.endsWith("boss crate")) ? 1 : 0);
    // The sentence is shown whole (no "…"): its words inside the line's box.
    if (q === "2s") expect(await d.locator(".qo-streak-saved").evaluate((el) => [el.scrollWidth <= el.clientWidth, el.getBoundingClientRect().width <= el.parentElement!.getBoundingClientRect().width, getComputedStyle(el).textOverflow])).toEqual([true, true, "clip"]);
    // Today's ring itself, the only sign of today: a solid ring round a gap of the panel's color, on a plain bubble and on day 7's gold
    // one alike, light and dark; no other bubble has one, and today is told to a screen reader too.
    if (today) {
      await expect(d.locator('.qo-step[aria-current="date"] .qo-step-day')).toHaveText(today);
      for (const scheme of ["light", "dark"] as const) {
        await page.emulateMedia({ colorScheme: scheme });
        // (The page takes the device's theme a moment after it changes: every color is read in one look, once it has.)
        await expect.poll(() => page.evaluate(() => document.documentElement.getAttribute("data-theme"))).toBe(scheme);
        const r = await ring(".qo-step.today");
        const panel = r.panel;
        expect(r.shadows.length, `?streak=${q}, ${scheme}: today's ring is a gap and a ring`).toBe(2);
        const [gap, outer] = r.shadows as [(typeof r.shadows)[number], (typeof r.shadows)[number]];
        expect([gap.color, gap.reach >= 1.5, outer.reach - gap.reach >= 2], `?streak=${q}, ${scheme}: the gap is the panel's color, the ring 2 px outside it`).toEqual([panel, true, true]);
        expect(outer.color, `?streak=${q}, ${scheme}: the ring shows on the panel`).not.toBe(panel);
        expect(r.fill, `?streak=${q}, ${scheme}: the gap sets the ring off from the bubble`).not.toBe(gap.color);
      }
      await page.emulateMedia({ colorScheme: null });
      expect(await d.locator(".qo-step:not(.today) .qo-bub").evaluateAll((els) => els.filter((el) => getComputedStyle(el).boxShadow !== "none").length)).toBe(0);
    } else await expect(d.locator(".qo-step[aria-current]")).toHaveCount(0);
    if (q === "6") expect([(await ring(".qo-step.today")).fill, await d.locator(".qo-step.today.pick").count()], "day 7 today: its bubble gold, as a played day's").toEqual([(await ring(".qo-step.done:not(.prize)")).fill, 1]);
    if (q === "9") {
      // Week 2 starts fresh (Eric, Dec 4: "There's 7 days in a week."): Day 1 to Day 7 again, no week tag, the first two played, Day 3
      // today with the key in its bubble; the count above stays the days in a row.
      await expect(d.locator(".qo-step-day")).toHaveText(["Day 1", "Day 2", "Day 3", "Day 4", "Day 5", "Day 6", "Day 7"]);
      await expect(d.locator(".qo-track")).toHaveAttribute("aria-label", "2 of 7 days played");
      await expect(d.locator(".qo-streak")).not.toContainText("Week");
      await expect(d.locator(".qo-step.today.key .key-art")).toHaveCount(1);
      await expect(d.locator(".qo-step").last()).toHaveClass(/\bpick\b/);
    }
    const boxes = await read();
    if (first) expect(boxes, `?streak=${q}: the same boxes`).toEqual(first);
    first ??= boxes;
  }
  // 4 days, today to play: days 1 to 4 filled (day 3's key ticked), the fifth ringed, the line's gold up to day 4 (3 of the 6 gaps).
  await open("4");
  await expect(d.locator(".qo-step-day")).toHaveText(["Day 1", "Day 2", "Day 3", "Day 4", "Day 5", "Day 6", "Day 7"]);
  expect(await d.locator(".qo-step").evaluateAll((els) => els.map((el) => `${el.classList.contains("done") ? "done" : ""}${el.classList.contains("today") ? "today" : ""}`))).toEqual(["done", "done", "done", "done", "today", "", ""]);
  await expect(d.locator(".qo-step").nth(2).locator(".qo-bub-check")).toHaveCount(1);
  // Each bubble's name for a screen reader says its state and prize; today's ring differs from a day not yet played by its border too.
  expect(await d.locator(".qo-step").evaluateAll((els) => els.map((el) => `${el.querySelector(".qo-step-day")!.textContent}${el.querySelector(".qo-say")?.textContent ?? ""}`))).toEqual(["Day 1, played", "Day 2, played", "Day 3, played, crate key", "Day 4, played", "Day 5", "Day 6", "Day 7, boss crate"]);
  expect((await ring(".qo-step.today")).border, "today's border against an unplayed day's").not.toBe((await ring(".qo-step:not(.today):not(.done):not(.prize)")).border);
  // The prizes (Eric, Dec 4): the key nearly as wide as its bubble's ring holds, inside it; day 7's bubble a played day's gold, played or not.
  const prizes = await d.locator(".qo-track").evaluate((el) => {
    const box = (e: Element) => e.getBoundingClientRect();
    const [key, pick] = [el.querySelector(".qo-step.key .qo-bub")!, el.querySelector(".qo-step.pick .qo-bub")!];
    // (The key's own drawing: its paths' box, not its square's.)
    const drawn = [...key.querySelectorAll("svg > circle, svg > path")].map(box);
    const [l, r] = [Math.min(...drawn.map((b) => b.left)), Math.max(...drawn.map((b) => b.right))];
    return { key: r - l, inside: l >= box(key).left + 2 && r <= box(key).right - 2, pick: getComputedStyle(pick).backgroundColor, played: getComputedStyle(el.querySelector(".qo-step.done:not(.prize) .qo-bub")!).backgroundColor, pickDone: pick.parentElement!.classList.contains("done") };
  });
  expect(prizes.key, "the key's width in its 26 px bubble").toBeGreaterThanOrEqual(17);
  expect(prizes.inside, "the key inside its bubble's ring").toBe(true);
  expect([prizes.pickDone, prizes.pick], "day 7's bubble, not yet played: gold").toEqual([false, prizes.played]);
  expect(await d.locator(".qo-track").evaluate((el) => (el as HTMLElement).style.getPropertyValue("--qo-reach"))).toBe("0.5");
  // A tap anywhere on the panel (here on today's reward) opens how it works, over the pop-up; Escape closes it and leaves the pop-up.
  const line = (await d.locator(".qo-streak-line").boundingBox())!;
  await page.mouse.click(line.x + line.width / 2, line.y + line.height / 2);
  const note = page.getByRole("dialog", { name: "Your day streak" });
  await expect(note).toContainText("Play a game with at least 15 moves of your own each day");
  await expect(note).toContainText("Day 3 of each week of your streak adds a crate key, and day 7 adds a boss crate you choose.");
  await expect(note).toContainText("keeps your streak going, but its key or boss crate comes with a later game that earns full coins.");
  await page.keyboard.press("Escape");
  await expect(note).toHaveCount(0);
  await expect(d).toBeVisible();
  await expect(d.getByRole("button", { name: "Got it" })).toBeFocused();
  await d.getByRole("button", { name: "How your day streak works" }).click();
  await note.getByRole("button", { name: "▶ OK" }).click();
  await expect(note).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(d).toHaveCount(0);
});

test("the streak is read again as the pop-up opens: played yesterday and left open past the day's turn, it shows today as still to play", async ({ page }) => {
  // (What the server says of the streak: 3 days with today played, then, once the day has turned, the same 3 with today to play.)
  let turned = false;
  await page.route(/\/api\/me(\?|$)/, async (route) => {
    // (The page's first read is a POST, as it settles a game left open; a read again is a GET. A PATCH is a setting saved.)
    if (!["GET", "POST"].includes(route.request().method())) return route.fallback();
    const res = await route.fetch();
    const me = (await res.json()) as Record<string, unknown>;
    await route.fulfill({ response: res, json: { ...me, streak: { days: 3, today: !turned, forgivenRecently: false, savedYesterday: false, week: 1, played: 3, todayCell: turned ? 4 : 3, best: 3 } } });
  });
  const d = dialog(page);
  await homeWith(page, "squad-up:1,fifty-fifty,regular:3", ["Squad Up", "Fifty-Fifty", "Regular"]);
  await entry(page).click();
  await expect(d.locator(".qo-streak-line")).toHaveText(/^Tomorrow:\s*\+200 XP$/);
  await expect(d.locator(".qo-step.today .qo-step-day")).toHaveText("Day 3");
  await d.getByRole("button", { name: "Got it" }).click();
  await expect(d).toHaveCount(0);
  // The day turns with the page still open: nothing is read until the pop-up opens again, and then it shows today's own state.
  turned = true;
  await entry(page).click();
  await expect(d.locator(".qo-streak-line")).toHaveText(/^Play a game today:\s*\+200 XP$/);
  await expect(d.locator(".qo-step.today .qo-step-day")).toHaveText("Day 4");
  await expect(d.locator(".qo-step.done")).toHaveCount(3);
});

/** Home open, the server's answer with 90 s of its day left, on a device whose clock is 3 hours ahead; from `turn()` on, the next day's. */
async function homeBeforeTheTurn(page: Page) {
  await page.clock.install({ time: Date.now() + 3 * 3_600_000 });
  let turned = false;
  let asked = 0;
  await page.route(/\/api\/quests$/, async (route) => {
    if (route.request().method() !== "GET") return route.fallback();
    asked++;
    const res = await route.fetch();
    const a = (await res.json()) as Answer & { now: number };
    const quests = turned ? a.quests.map((q) => (q.name === "Squad Up" ? { ...q, name: "Fresh Today", progress: 0 } : q)) : a.quests;
    await route.fulfill({ response: res, json: { ...a, quests, dailyResetAt: a.now + (turned ? 24 * 3_600_000 : 90_000) } });
  });
  const d = dialog(page);
  await homeWith(page, "squad-up:1,fifty-fifty,regular:3", ["Squad Up", "Fifty-Fifty", "Regular"]);
  await page.goto("/");
  await expect.poll(() => asked, { timeout: 20_000 }).toBeGreaterThan(0);
  await entry(page).click();
  await expect(d).toContainText("Squad Up");
  await expect(d).toContainText("2m");
  return { d, before: asked, asked: () => asked, turn: () => (turned = true) };
}

test("the day turns with home left open: the new day's quests come by themselves, and the countdown starts over (Dec 24)", async ({ page }) => {
  const { d, before, asked, turn } = await homeBeforeTheTurn(page);
  turn();
  await page.clock.fastForward(80_000);
  expect(asked()).toBe(before);
  await page.clock.fastForward(25_000);
  await expect(d).toContainText("Fresh Today");
  await expect(d).toContainText(/2[34]h/);
  expect(asked()).toBe(before + 1);
});

test("the day turns while the phone sleeps with home open: back in view, the new day's quests come at once (Dec 24)", async ({ page }) => {
  const { d, before, asked, turn } = await homeBeforeTheTurn(page);
  const back = () => page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
  // (Back before the turn: nothing to ask.)
  await back();
  await page.waitForTimeout(300);
  expect(asked()).toBe(before);
  // (Asleep past the turn: the clock moves on and no timer runs.)
  turn();
  await page.clock.setSystemTime(Date.now() + 11 * 3_600_000);
  await page.waitForTimeout(300);
  expect(asked(), "the timer hasn't run").toBe(before);
  await back();
  await expect(d).toContainText("Fresh Today");
  await expect(d).toContainText(/2[34]h/);
  // (Looked at again the same day: not asked again.)
  await back();
  await page.waitForTimeout(300);
  expect(asked()).toBe(before + 1);
});

test.describe("the day's first home visit", () => {
  test.use({ questsSeen: false });

  test("signed in: the overlay opens by itself, once a day on this device (a guest's day never opens it)", async ({ page }) => {
    await page.goto("/");
    await expect(entry(page)).toBeEnabled({ timeout: 20_000 });
    // (A guest: no first-visit overlay. Four quests, the Item Forger the fourth: everyone's since Jan 1.)
    await expect.poll(async () => (await answer(page)).quests.length, { timeout: 20_000 }).toBe(4);
    await page.waitForTimeout(1_000);
    await expect(dialog(page)).toHaveCount(0);
    await asSignedIn(page);
    await page.reload();
    await expect(dialog(page)).toBeVisible({ timeout: 20_000 });
    await expect(dialog(page).locator(".qo-row")).toHaveCount(4);
    await dialog(page).getByRole("button", { name: "Got it" }).click();
    // The same day again: not by itself (the button still opens it).
    const seen = page.waitForResponse((r) => r.url().endsWith("/api/quests"));
    await page.reload();
    await seen;
    await page.waitForTimeout(1_000);
    await expect(dialog(page)).toHaveCount(0);
    // A new day (this device last showed it yesterday), but closed under 48 hours ago (Eric, Nov 24; 48 since Dec 17): still not by itself.
    const day = (await answer(page)).day;
    await page.evaluate((d) => localStorage.setItem("hunchess.quests.seenDay", String(d - 86_400_000)), day);
    const due = page.waitForResponse((r) => r.url().endsWith("/api/quests"));
    await page.reload();
    await due;
    await page.waitForTimeout(1_000);
    await expect(dialog(page)).toHaveCount(0);
    // (Over 24 hours on, under 48: still not.)
    const back = (hours: number) =>
      page.evaluate((h) => {
        const at = JSON.parse(localStorage.getItem("hunchess.quests.closedAt") ?? "{}") as Record<string, number>;
        for (const k of Object.keys(at)) at[k]! -= h * 3_600_000;
        localStorage.setItem("hunchess.quests.closedAt", JSON.stringify(at));
      }, hours);
    await back(30);
    const again = page.waitForResponse((r) => r.url().endsWith("/api/quests"));
    await page.reload();
    await again;
    await page.waitForTimeout(1_000);
    await expect(dialog(page)).toHaveCount(0);
    // (48 hours on: again.)
    await page.evaluate(() => {
      const at = JSON.parse(localStorage.getItem("hunchess.quests.closedAt") ?? "{}") as Record<string, number>;
      for (const k of Object.keys(at)) at[k]! -= 19 * 3_600_000;
      localStorage.setItem("hunchess.quests.closedAt", JSON.stringify(at));
    });
    await page.reload();
    await expect(dialog(page)).toBeVisible({ timeout: 20_000 });
  });

  test("not by itself over the queue: the answer coming in while you queue keeps the day due for the next home visit (review of #575, m3)", async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem("brc.matchmaking", "botsoff"));
    await page.goto(`/?pool=quests-queue-${test.info().project.name}`);
    await expect(entry(page)).toBeEnabled({ timeout: 20_000 });
    await asSignedIn(page);
    // (A slow network: the quests' answer held until you're in the queue.)
    let release = () => {};
    const held = new Promise<void>((r) => (release = r));
    await page.route("**/api/quests", async (route) => {
      await held;
      await route.continue();
    });
    await page.reload();
    await pickMode(page);
    await page.getByRole("button", { name: "PLAY", exact: true }).click();
    await expect(page.getByRole("button", { name: "Exit", exact: true })).toBeVisible({ timeout: 20_000 });
    const came = page.waitForResponse((r) => r.url().endsWith("/api/quests"));
    release();
    await came;
    await page.waitForTimeout(1_000);
    await expect(dialog(page)).toHaveCount(0);
    expect(await page.evaluate(() => localStorage.getItem("hunchess.quests.seenDay"))).toBeNull();
    // (Out of the queue, the next home visit: it opens.)
    await leaveQueue(page);
    await page.unroute("**/api/quests");
    await page.reload();
    await expect(dialog(page)).toBeVisible({ timeout: 20_000 });
  });

  test("not by itself over Play with friends (Dec 26): the answer coming in while its window is open keeps the day due for the next home visit", async ({ page }) => {
    await page.goto("/");
    await expect(entry(page)).toBeEnabled({ timeout: 20_000 });
    await asSignedIn(page);
    // (A slow network: the quests' answer held until the window is open.)
    let release = () => {};
    const held = new Promise<void>((r) => (release = r));
    await page.route("**/api/quests", async (route) => {
      await held;
      await route.continue();
    });
    await page.reload();
    await openPlayWithFriends(page);
    const came = page.waitForResponse((r) => r.url().endsWith("/api/quests"));
    release();
    await came;
    await page.waitForTimeout(1_000);
    await expect(dialog(page)).toHaveCount(0);
    await expect(page.getByRole("dialog", { name: "Play with friends" })).toBeVisible();
    expect(await page.evaluate(() => localStorage.getItem("hunchess.quests.seenDay"))).toBeNull();
    // (The next home visit: it opens.)
    await page.unroute("**/api/quests");
    await page.goto("/");
    await expect(dialog(page)).toBeVisible({ timeout: 20_000 });
  });
});

test.describe("a new player's first visits (Dec 3, the first-hour review)", () => {
  test.use({ questsSeen: false, newPlayer: true });

  test("no pop-up opens by itself before a first finished game; after it, one a home visit (the Welcome Crate's notice or the quests)", async ({ page }) => {
    await page.goto("/");
    await asSignedIn(page);
    const welcome = page.locator(".welcome-notice");
    const got = page.waitForResponse((r) => r.url().endsWith("/api/quests"));
    await page.reload();
    await got;
    await page.waitForTimeout(1_500);
    await expect(dialog(page)).toHaveCount(0);
    await expect(welcome).toHaveCount(0);
    // (A finished game: this device's count, as a result sets it. Both are due now; one opens and the other waits for a later visit.)
    await page.evaluate(() => localStorage.setItem("hunchess.gamesFinished", "1"));
    await page.reload();
    const either = dialog(page).or(welcome);
    await expect(either.first()).toBeVisible({ timeout: 20_000 });
    await page.waitForTimeout(1_500);
    await expect(either).toHaveCount(1);
  });
});

test("a guest where sign-in is set up: the Quests entry is there, greyed, \"Sign in for quests\"; its tap the sign-up prompt (Dec 14)", async ({ page }) => {
  await page.route("**/api/auth/config", async (route) => {
    const res = await route.fetch();
    await route.fulfill({ response: res, json: { ...((await res.json()) as object), onlineNeedsSignIn: true } });
  });
  await page.goto("/");
  await playAsGuest(page);
  await expect(entry(page)).toBeVisible({ timeout: 20_000 });
  await expect(page.locator(".fd-top-quests, .fd-side [data-tour=quests]").first()).toHaveAttribute("title", "Sign in for quests");
  // (Greyed as every locked thing of a guest's is since Dec 14: a tap that opens the sign-up prompt, so not disabled.)
  await expect(entry(page)).toHaveClass(/guest-locked/);
  await entry(page).click();
  await expect(page.getByRole("dialog", { name: SIGN_UP_PROMPT.title })).toBeVisible();
});

test("a game that finishes quests: \"Quests +1,800\" under its XP, both rows done on the end screen, the crate's \"Quest done: …\" in its toast, and Done! in the overlay after", async ({ page }, testInfo) => {
  test.setTimeout(4 * 60_000);
  // Warm Up at 2 of 3 and the weekly at 9 of 10: a won Boss alone game counted as 12 minutes (?xpgame=12) finishes both.
  await page.goto("/?debug&pace=quick&win=1&boss=gingerbread&xpgame=12&quests=warm-up:2,squad-up,regular:9");
  await expect.poll(async () => (await page.context().cookies()).some((c) => c.name === "hc_session"), { timeout: 20_000 }).toBe(true);
  await expect.poll(async () => (await answer(page)).quests.map((q) => `${q.name} ${q.progress}`), { timeout: 20_000 }).toEqual(["Warm Up 2", "Squad Up 0", "Regular 9"]);
  await bossAloneFromHome(page);
  await expect.poll(() => page.evaluate(() => (window as any).match?.phase?.kind), { timeout: 60_000 }).toBe("play");
  await submitMove(page, "h5f7");
  await expect(page.locator(".results h1")).toHaveText("Victory!", { timeout: 120_000 });
  await expect(page.getByTestId("es-rewards")).toHaveAttribute("data-es", "done", { timeout: 30_000 });
  await expect(page.locator(".es-earned-xp .es-parts")).toHaveText("Win +50 · Quests +1,800");
  // The end screen's quest rows (Nov 20): both slid to done, each with its check and its XP.
  const rows = page.getByTestId("es-q");
  await expect(rows.locator(".es-q-text strong")).toHaveText(["Warm Up", "Regular"]);
  await expect(rows.locator(".es-q-count")).toHaveText(["3/3 ✓", "10/10 ✓"]);
  // (Each on one line: the weekly's check stood alone under its count, Dec 24.)
  expect(await rows.locator(".es-q-count").evaluateAll((all) => all.map((e) => { const r = document.createRange(); r.selectNodeContents(e); return new Set([...r.getClientRects()].map((b) => Math.round(b.top))).size; }))).toEqual([1, 1]);
  await expect(rows.locator(".es-q-reward")).toHaveText(["+300 XP", "+1,500 XP"]);
  await expect(rows.nth(0)).toHaveClass(/es-q-done/);
  await expect(rows.nth(1)).toHaveClass(/es-q-done/);
  // The card: only what the rows don't show, the weekly's crate and key (its XP is in its row; Warm Up paid only XP).
  const toast = page.getByTestId("reward-box");
  await expect(toast).toContainText("Quest done: Regular · +1 Winter Crate · +1 crate key");
  await expect(toast).not.toContainText("Warm Up");
  // (A third prize, as a Coin Boost Crate's drop adds, stays inside the card: three ran 18 px over its right edge, Dec 24.)
  // (Measured once the card is in: it grows from 0.6 of its size, and mid-way its inside read 2 px off, CI, Dec 27.)
  const inside = await toast.evaluate(async (card) => {
    await Promise.all(card.getAnimations().map((a) => a.finished));
    const art = card.querySelector(".reward-art")!;
    const third = art.appendChild(art.firstElementChild!.cloneNode(true)) as HTMLElement;
    const edge = card.getBoundingClientRect().right - parseFloat(getComputedStyle(card).paddingRight);
    const past = [art, ...card.querySelectorAll("button")].map((e) => Math.round(e.getBoundingClientRect().right - edge));
    third.remove();
    return past;
  });
  for (const past of inside) expect(past, "px past the card's inside").toBeLessThanOrEqual(0);
  if (SHOTS) {
    await page.waitForTimeout(200);
    await page.screenshot({ path: `${SHOTS}/quests-toast-${testInfo.project.name}.png` });
  }
  // (The reward card waits for you since Nov 22: its OK, then the end screen's buttons.)
  await toast.getByRole("button", { name: "▶ OK" }).click();
  await expect(toast).toHaveCount(0);
  // A short phone with these two quest rows (Dec 6; docs/decisions/2026-12-06-result-small-phone.md): a Battle Tower floor's result ran
  // 36 px below the fold at 360 × 640. On a window 650 px tall or less the stack is the same, tighter: one 6 px gap between its containers,
  // and the quest rows' foot at least 50 px higher than with the full spacing (just over that height, 360 × 701), so the floor's line and
  // its button fit. Every container still there.
  if (testInfo.project.name === "phone") {
    const foot = () => page.evaluate(() => document.querySelectorAll('[data-testid="es-q"]')[1]!.getBoundingClientRect().bottom);
    await page.setViewportSize({ width: 360, height: 701 });
    await page.waitForTimeout(300);
    const full = await foot();
    await page.setViewportSize({ width: 360, height: 640 });
    await page.waitForTimeout(300);
    const g = await endGaps(page, ".screen.es-screen");
    expect(g.token, "360 × 640: the short phone's gap").toBe(6);
    for (const x of g.gaps) expect(Math.abs(x.px - g.token), `360 × 640: ${x.between}: ${x.px.toFixed(1)} px`).toBeLessThanOrEqual(2);
    expect(full - (await foot()), "360 × 640: the quest rows end at least 50 px higher").toBeGreaterThanOrEqual(50);
    await expect(page.getByRole("button", { name: "Play again" })).toBeAttached();
    // (Dec 6, Eric: "for these really small phones ... just do what's the easiest fix"; docs/decisions/2026-12-06-small-phones.md. A plain
    // boss battle's result, its two stacked buttons under the boss row, ran about 80 px below: the boss and your pawn are drawn smaller
    // there, together, so the whole screen through its last button is inside the 640 px window. Scrolled or not: its place in the page.)
    const last = await page.evaluate(() => {
      const bs = [...document.querySelectorAll<HTMLElement>(".es-screen .actions .btn")];
      let scrolled = 0;
      for (let e: HTMLElement | null = bs[0] ?? null; e; e = e.parentElement) scrolled += e.scrollTop;
      return Math.max(...bs.map((b) => b.getBoundingClientRect().bottom)) + scrolled;
    });
    expect(last, "360 × 640: the last button inside the window").toBeLessThanOrEqual(640);
  }
  // Home: both done (their bars full, a check, "Done!"); no reroll on a finished daily.
  await page.getByRole("button", { name: "Home", exact: true }).click();
  await expect(entry(page)).toBeEnabled({ timeout: 20_000 });
  await entry(page).click();
  const d = dialog(page);
  await expect(d.locator(".qo-row.done .qo-name")).toHaveText(["Warm Up", "Regular"]);
  await expect(d.locator('.qo-row[data-quest] .qo-count')).toHaveText(["Done!", "0/2", "Done!"]);
  await expect(d.locator(".qo-row.done .qo-reroll")).toBeDisabled();
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/quests-done-${testInfo.project.name}.png` });
  // (Paid once: a reload of the result changes nothing; the server has both done.)
  expect((await answer(page)).quests.map((q) => `${q.progress}/${q.target}`)).toEqual(["3/3", "0/2", "10/10"]);
});

test.describe("quest progress back on home (Nov 10)", () => {
  test.use({ questsSeen: false });

  test("closed: a move never opens it by itself (Eric, Dec 17); the Quests button's green dot shows, and the button opens it, slides it and clears the dot", async ({ page }) => {
    await homeWith(page, "warm-up:1,squad-up,regular:5", ["Warm Up", "Squad Up", "Regular"]);
    const remembered = () => page.evaluate(() => Object.values(JSON.parse(localStorage.getItem("hunchess.quests.shown") ?? "{}").at ?? {}));
    await expect.poll(remembered, { timeout: 20_000 }).toEqual([1, 0, 5]);
    await entry(page).click();
    await dialog(page).getByRole("button", { name: "Got it" }).click();
    await expect(dialog(page)).toHaveCount(0);
    // (A game moved Warm Up and the weekly since home last saw them: what this device remembers, one count back.)
    const lastSawLess = () =>
      page.evaluate(() => {
        const v = JSON.parse(localStorage.getItem("hunchess.quests.shown")!) as { at: Record<string, number> };
        for (const k of Object.keys(v.at)) if (v.at[k]! > 0) v.at[k]! -= 1;
        localStorage.setItem("hunchess.quests.shown", JSON.stringify(v));
      });
    await lastSawLess();
    const came = page.waitForResponse((r) => r.url().endsWith("/api/quests"));
    await page.goto("/");
    await came;
    await page.waitForTimeout(1_000);
    await expect(dialog(page)).toHaveCount(0);
    expect(await remembered()).toEqual([0, 0, 4]);
    // (The dot on the button's corner, over it: the button keeps its place and size.)
    const box = await entry(page).boundingBox();
    await expect(entry(page).getByTestId("quests-dot")).toBeVisible();
    expect(await entry(page).boundingBox()).toEqual(box);
    // The button: open, sliding the moved rows to their counts; the dot goes.
    await entry(page).click();
    await expect(dialog(page).locator(".qo-count")).toHaveText(["1/3", "0/2", "5/10"], { timeout: 10_000 });
    expect(await remembered()).toEqual([1, 0, 5]);
    await expect(page.getByTestId("quests-dot")).toHaveCount(0);
    await dialog(page).getByRole("button", { name: "Got it" }).click();
    // 48 hours on, a move alone (the day already shown) still doesn't open it: only the dot.
    await lastSawLess();
    await page.evaluate(() => {
      const at = JSON.parse(localStorage.getItem("hunchess.quests.closedAt") ?? "{}") as Record<string, number>;
      for (const k of Object.keys(at)) at[k]! -= 49 * 3_600_000;
      localStorage.setItem("hunchess.quests.closedAt", JSON.stringify(at));
    });
    const back = page.waitForResponse((r) => r.url().endsWith("/api/quests"));
    await page.goto("/");
    await back;
    await expect(entry(page).getByTestId("quests-dot")).toBeVisible({ timeout: 10_000 });
    await page.waitForTimeout(1_000);
    await expect(dialog(page)).toHaveCount(0);
  });

  test("a game that moves quests: back on home the overlay stays shut and the Quests button's dot shows (Dec 17); the button opens it, sliding them one after another; a game that moves none: no dot", async ({ page }) => {
    test.setTimeout(5 * 60_000);
    // Warm Up at 1 of 3 and the weekly at 5 of 10: a counted Boss alone game (?xpgame=12) moves both; Squad Up stays at 0.
    await page.goto("/?debug&pace=quick&win=1&boss=gingerbread&xpgame=12&quests=warm-up:1,squad-up,regular:5");
    await expect.poll(async () => (await page.context().cookies()).some((c) => c.name === "hc_session"), { timeout: 20_000 }).toBe(true);
    // (Home has seen these counts: what the next home visit compares with.)
    const remembered = () => page.evaluate(() => Object.values(JSON.parse(localStorage.getItem("hunchess.quests.shown") ?? "{}").at ?? {}));
    await expect.poll(remembered, { timeout: 20_000 }).toEqual([1, 0, 5]);
    await expect(dialog(page)).toHaveCount(0);
    await bossAloneFromHome(page);
    await expect.poll(() => page.evaluate(() => (window as any).match?.phase?.kind), { timeout: 60_000 }).toBe("play");
    await submitMove(page, "h5f7");
    await expect(page.locator(".results h1")).toHaveText("Victory!", { timeout: 120_000 });
    await expect(page.getByTestId("es-rewards")).toHaveAttribute("data-es", "done", { timeout: 30_000 });
    // (Every count each row shows, the first time it shows it, watched from before home: the slide is about a second a row.)
    await page.evaluate(() => {
      const seen: { name: string; count: string; at: number }[] = [];
      (window as any).__questCounts = seen;
      (window as any).__soundLog = [];
      const look = () => {
        for (const row of document.querySelectorAll(".qo-row")) {
          const name = row.querySelector(".qo-name")?.textContent ?? "";
          const count = row.querySelector(".qo-count")?.textContent ?? "";
          if (!seen.some((s) => s.name === name && s.count === count)) seen.push({ name, count, at: performance.now() });
        }
        requestAnimationFrame(look);
      };
      requestAnimationFrame(look);
    });
    const home = page.waitForResponse((r) => r.url().endsWith("/api/quests"));
    await page.getByRole("button", { name: "Home", exact: true }).click();
    await home;
    const d = dialog(page);
    await expect(entry(page).getByTestId("quests-dot")).toBeVisible({ timeout: 10_000 });
    await page.waitForTimeout(1_000);
    await expect(d).toHaveCount(0);
    await entry(page).click();
    await expect(d).toBeVisible({ timeout: 20_000 });
    await expect(page.getByTestId("quests-dot")).toHaveCount(0);
    await expect(d.locator(".qo-count")).toHaveText(["2/3", "0/2", "6/10"], { timeout: 10_000 });
    const seen = (await page.evaluate(() => (window as any).__questCounts)) as { name: string; count: string; at: number }[];
    const at = (name: string, count: string) => seen.find((s) => s.name === name && s.count === count)?.at ?? NaN;
    // Each moved row starts at its old count and reaches its new one; Warm Up's turn before the weekly's; Squad Up never moves.
    expect(seen.filter((s) => s.name === "Warm Up").map((s) => s.count)).toEqual(["1/3", "2/3"]);
    expect(seen.filter((s) => s.name === "Regular").map((s) => s.count)).toEqual(["5/10", "6/10"]);
    expect(seen.filter((s) => s.name === "Squad Up").map((s) => s.count)).toEqual(["0/2"]);
    expect(at("Warm Up", "2/3")).toBeLessThan(at("Regular", "6/10"));
    expect(at("Regular", "6/10") - at("Warm Up", "2/3")).toBeGreaterThan(400);
    // (Its sounds, by name: a tick per count.)
    expect(((await page.evaluate(() => (window as any).__soundLog)) as string[]).filter((s) => s.startsWith("questTick")).length).toBe(2);
    await d.getByRole("button", { name: "Got it" }).click();
    await expect(d).toHaveCount(0);
    // A game that moves nothing (a solo game without ?xpgame: under the solo minutes, not counted): home again, no overlay.
    await page.goto("/?debug&pace=quick&win=1&boss=gingerbread");
    await expect.poll(remembered, { timeout: 20_000 }).toEqual([2, 0, 6]);
    await bossAloneFromHome(page);
    await expect.poll(() => page.evaluate(() => (window as any).match?.phase?.kind), { timeout: 60_000 }).toBe("play");
    await submitMove(page, "h5f7");
    await expect(page.locator(".results h1")).toHaveText("Victory!", { timeout: 120_000 });
    await expect(page.getByTestId("es-rewards")).toHaveAttribute("data-es", "done", { timeout: 30_000 });
    const came = page.waitForResponse((r) => r.url().endsWith("/api/quests"));
    await page.getByRole("button", { name: "Home", exact: true }).click();
    await came;
    await page.waitForTimeout(1_000);
    await expect(dialog(page)).toHaveCount(0);
    await expect(page.getByTestId("quests-dot")).toHaveCount(0);
    expect((await answer(page)).quests.map((q) => q.progress)).toEqual([2, 0, 6]);
  });
});

test("a 320 px phone's top bar: the logo, the chat, Quests, the shop, Friends and the gear in one row, every button 40 px", { tag: "@phone-only" }, async ({ page }, testInfo) => {
  test.skip(testInfo.project.name === "desktop", "the phone's top bar");
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto("/");
  await expect(entry(page)).toBeEnabled({ timeout: 20_000 });
  const bar = page.locator(".fd-top");
  for (const name of ["Chat", "Quests", "Shop & crates", "Friends", "Settings"]) {
    const b = (await bar.getByRole("button", { name, exact: true }).boundingBox())!;
    expect(Math.min(b.width, b.height), name).toBeGreaterThanOrEqual(40);
  }
  const row = await bar.evaluate((el) => {
    const kids = [...el.querySelectorAll(":scope > .fd-logo, .fd-top-end button")].map((k) => k.getBoundingClientRect());
    return { tops: [...new Set(kids.slice(1).map((k) => Math.round(k.top)))].length, apart: kids.every((k, i) => i === 0 || k.left >= kids[i - 1]!.right - 0.5), right: Math.max(...kids.map((k) => k.right)), logo: kids[0]!.width };
  });
  expect(row.tops).toBe(1);
  expect(row.apart).toBe(true);
  expect(row.right).toBeLessThanOrEqual(320);
  expect(row.logo, "the logo is its icon").toBeGreaterThan(20);
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/quests-topbar-320.png`, clip: { x: 0, y: 0, width: 320, height: 120 } });
});
