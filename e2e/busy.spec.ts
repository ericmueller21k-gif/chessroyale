import { expect, type Page } from "@playwright/test";
import { named, test, pickMode, leaveQueue } from "./helpers.ts";

/**
 * Servers busy (DECISIONS.md, "Capacity: built"): past the matchmaker's admission rate or the overload limit, PLAY
 * answers "busy" with a ticket and about how long. The queue screen says so, asks again with the ticket (keeping the
 * place in line), and moves on to the usual queue once there's a seat. Overload can't be made on demand here, so the
 * first answers are the server's busy answer, word for word; the rest go to the real server.
 */
const busyAnswer = (waitSeconds: number) => ({
  busy: true,
  ticket: "test-ticket-0001",
  position: 40,
  waitSeconds,
  retryMs: 1200,
  message: `Servers are busy, you're in line: about ${waitSeconds} s`,
});

test("servers busy: you're told you're in line and about how long, then the queue takes you in", { tag: "@phone-only" }, async ({ page }) => {
  await named(page, "Ann");
  const asked: string[] = [];
  let n = 0;
  await page.route("**/api/play*", async (route) => {
    asked.push(route.request().url());
    if (n++ < 2) return route.fulfill({ json: busyAnswer(n === 1 ? 20 : 15) });
    return route.continue();
  });
  await page.goto(`/?pool=busy-${test.info().project.name}`);
  await pickMode(page);
  await page.getByRole("button", { name: "PLAY", exact: true }).click();
  const line = page.locator(".fd-queue-busy");
  await expect(line).toHaveText("Servers are busy, you're in line: about 20 s");
  await expect(page.getByText("You're in line", { exact: true })).toBeVisible();
  await expect(line).toHaveText("Servers are busy, you're in line: about 15 s");
  // A seat: the usual queue.
  await expect(page.locator(".fd-queue-line")).toContainText(/Finding players · \d+ s, then bots fill the rest/);
  await expect(page.getByText("You're in · seat 1")).toBeVisible();
  // It asked again with its ticket, so it kept its place.
  expect(asked.length).toBe(3);
  expect(new URL(asked[1]!).searchParams.get("ticket")).toBe("test-ticket-0001");
  expect(new URL(asked[2]!).searchParams.get("ticket")).toBe("test-ticket-0001");
  await leaveQueue(page);
  await expect(page.getByRole("button", { name: "PLAY", exact: true })).toBeVisible();
  // No sideways scroll on the busy screen either (checked above while it showed; here the page is home again).
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
});

test("servers busy: Cancel while in line goes home and stops asking", { tag: "@phone-only" }, async ({ page }) => {
  await named(page, "Bo");
  let asked = 0;
  await page.route("**/api/play*", (route) => {
    asked++;
    return route.fulfill({ json: busyAnswer(45) });
  });
  await page.goto(`/?pool=busy2-${test.info().project.name}`);
  await pickMode(page);
  await page.getByRole("button", { name: "PLAY", exact: true }).click();
  await expect(page.locator(".fd-queue-busy")).toHaveText("Servers are busy, you're in line: about 45 s");
  // On a narrow phone (360 px) the whole line shows, with nothing off the side.
  await page.setViewportSize({ width: 360, height: 740 });
  const box = (await page.locator(".fd-queue-busy").boundingBox())!;
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(360);
  expect(await page.locator(".fd-queue-busy").evaluate((el) => el.scrollWidth <= el.clientWidth && el.scrollHeight <= el.clientHeight + 1)).toBe(true);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
  await page.getByRole("button", { name: "Cancel" }).click();
  await expect(page.getByRole("button", { name: "PLAY", exact: true })).toBeVisible();
  const after = asked;
  await page.waitForTimeout(3000);
  expect(asked).toBe(after);
});

test("servers busy as the app loads (Dec 21): the splash's line says you're in line, whole on the screen, and your account loads by itself; home never shows without it", async ({ page }) => {
  let busy = true;
  await page.route("**/api/me*", (route) => (busy ? route.fulfill({ status: 503, json: { busy: true, message: "Servers are busy. Try again in a moment.", retryMs: 2000 } }) : route.fallback()));
  await page.goto("/");
  const line = page.locator("#shell .hc-load.on .hc-load-line");
  await expect(line).toHaveText("Servers are busy. You're in line…");
  // (Past the splash's own wait for a silent server, FRONT_DOOR.splashWaitMs: still in line.)
  await page.waitForTimeout(5_000);
  await expect(line).toBeVisible();
  await expect(page.getByRole("button", { name: "PLAY", exact: true })).toHaveCount(0);
  const box = (await line.boundingBox())!;
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(page.viewportSize()!.width);
  busy = false;
  await expect(page.getByRole("button", { name: "PLAY", exact: true })).toBeVisible({ timeout: 20_000 });
  await expect(page.locator("#shell")).toHaveCount(0);
});

/** Every lobby this page connects to (the first `n`) answers that it's full, as one does when a held seat ran out and went to someone else. */
const fullLobbies = (page: Page, n: number) => {
  const met = { sockets: 0 };
  return page
    .routeWebSocket(/\/api\/lobby\/[^/]+\/ws/, (ws) => {
      if (++met.sockets > n) return void ws.connectToServer();
      ws.onMessage((m) => {
        if (String(m).includes('"hello"')) ws.send(JSON.stringify({ t: "error", message: "This lobby is full.", now: Date.now() }));
      });
    })
    .then(() => met);
};

test("in too late, the lobby full: PLAY asks again by itself and takes you into the next one, the queue up all along (Dec 24)", { tag: "@phone-only" }, async ({ page }) => {
  await named(page, "Cy");
  const met = await fullLobbies(page, 1);
  let asked = 0;
  // (The second ask meets the busy line first, so what shows meanwhile can be read.)
  await page.route("**/api/play*", (route) => (++asked === 2 ? route.fulfill({ json: busyAnswer(20) }) : route.continue()));
  await page.addInitScript(() => {
    const w = window as unknown as { cantJoin: boolean };
    w.cantJoin = false;
    new MutationObserver(() => void (w.cantJoin ||= /Can't join|lobby is full/.test(document.body?.textContent ?? ""))).observe(document, { childList: true, subtree: true, characterData: true });
  });
  await page.goto(`/?pool=late-${test.info().project.name}`);
  await pickMode(page);
  await page.getByRole("button", { name: "PLAY", exact: true }).click();
  await expect(page.locator(".fd-queue-busy")).toHaveText("Servers are busy, you're in line: about 20 s");
  await expect(page.getByText("You're in · seat 1")).toBeVisible();
  expect([asked, met.sockets]).toEqual([3, 2]);
  expect(await page.evaluate(() => (window as unknown as { cantJoin: boolean }).cantJoin)).toBe(false);
  await leaveQueue(page);
  await expect(page.getByRole("button", { name: "PLAY", exact: true })).toBeVisible();
});

test("in too late and signed out meanwhile: home, told why, never left on the queue screen (Dec 24)", { tag: "@phone-only" }, async ({ page }) => {
  await named(page, "Ed");
  await fullLobbies(page, 99);
  let asked = 0;
  await page.route("**/api/play*", (route) => (++asked > 1 ? route.fulfill({ status: 403, json: { message: "Sign up to play online.", signUp: true } }) : route.continue()));
  await page.goto(`/?pool=late3-${test.info().project.name}`);
  await pickMode(page);
  const play = page.getByRole("button", { name: "PLAY", exact: true });
  await play.click();
  await expect(page.getByText("Sign up to play online.")).toBeVisible();
  await expect(play).toBeVisible();
  expect(asked).toBe(2);
});

test("a 50 v 50 party's member in too late is told so, never sent to a lobby away from the party (Dec 24)", { tag: "@phone-only" }, async ({ page }) => {
  await named(page, "Flo");
  await fullLobbies(page, 99);
  let asked = 0;
  await page.route("**/api/play*", (route) => (asked++, route.fulfill({ json: { code: "PARTY" } })));
  await page.goto(`/?pool=late4-${test.info().project.name}`);
  // (The pass their party placed them with: squads.ts CROWD_PASS_KEY.)
  await page.evaluate(() => {
    for (const s of [localStorage, sessionStorage]) s.setItem("brc.crowdparty.pass", JSON.stringify({ lobby: "PARTY", pass: "party-pass" }));
  });
  await pickMode(page);
  await page.getByRole("button", { name: "PLAY", exact: true }).click();
  await expect(page.getByText("This lobby is full.")).toBeVisible();
  await page.waitForTimeout(1000);
  expect(asked).toBe(1);
});

test("every lobby full: PLAY asks twice more, then says so; Cancel in between stops asking (Dec 24)", { tag: "@phone-only" }, async ({ page }) => {
  await named(page, "Di");
  await fullLobbies(page, 99);
  let asked = 0;
  let busy = false;
  await page.route("**/api/play*", (route) => (++asked > 1 && busy ? route.fulfill({ json: busyAnswer(45) }) : route.continue()));
  await page.goto(`/?pool=late2-${test.info().project.name}`);
  await pickMode(page);
  const play = page.getByRole("button", { name: "PLAY", exact: true });
  await play.click();
  await expect(page.getByText("This lobby is full.")).toBeVisible();
  expect(asked).toBe(3);
  await page.getByRole("button", { name: "Home", exact: true }).click();
  busy = true;
  asked = 0;
  await play.click();
  await expect(page.locator(".fd-queue-busy")).toHaveText("Servers are busy, you're in line: about 45 s");
  await page.getByRole("button", { name: "Cancel" }).click();
  await expect(play).toBeVisible();
  const after = asked;
  await page.waitForTimeout(3000);
  expect(asked).toBe(after);
});
