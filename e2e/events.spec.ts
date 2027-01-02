import { expect, type Page } from "@playwright/test";
import { cupId, startOnOrAfter } from "@chessroyale/core";
import { asSignedIn, localSql, test } from "./helpers.ts";

/**
 * The Weekly Cup (docs/areas/events.md), on the real server: a small event of this test's own (an id far in the future that nobody else
 * uses), seven other players checked in by the database. You sign up on the event's page (in the last 15 minutes that checks you in too),
 * the event starts (its clock woken as the cron would), you're pulled into your game ("Weekly Cup · Round 1 · Board N"), your opponent
 * never moves and loses it by forfeit, the end page's Home lands home, and the event's page shows your point in the standings. Then home's Events card says LIVE and its
 * pop-up has the live event, the payouts view keeping the card's size.
 */

const DAY = 86_400_000;

/** The events this file's tests made: cancelled after each test, pass or fail (a live one would be every other test's current event). */
const ownEvents: string[] = [];
/** The real weeks' events a test made as the cron would: gone again after it, as no other test's server has any. (Jan 1: they stayed, and the
 * languages guard, on the same machine for once, measured home and the Weekly Cup's page with an event coming.) */
const ownWeeks: string[] = [];
test.afterEach(async ({ page }) => {
  for (const id of ownWeeks.splice(0)) await localSql(page, `DELETE FROM events WHERE id = '${id}'`).catch(() => {});
  for (const id of ownEvents.splice(0)) await localSql(page, `UPDATE events SET status = 'cancelled' WHERE id = '${id}'`).catch(() => {});
});

/** An event id of this test's own: a Saturday far in the future (the id is the date; the start is set below, whatever the date says). */
// (A past date: sign-up opens a few hours after the slot before the earlier of the id's date and the start (server events.ts signUpAtFor),
// so it's open whatever the clock says. A future date closed it whenever the Cup's real Saturday slot fell between now and the test's start:
// main went red on Saturday, Dec 5. The tests replace a row already there: on Dec 22 one insert failed as its id was taken.)
function eventId(): string {
  const y = 1971 + Math.floor(Math.random() * 49);
  const m = 1 + Math.floor(Math.random() * 12);
  const d = 1 + Math.floor(Math.random() * 28);
  return `wc-${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

/** An account the database makes, old enough and with enough rated games to enter, checked in to `id`. */
async function rival(page: Page, id: string, i: number, now: number) {
  const uid = `e2ecup${id.replace(/\W/g, "")}${i}`;
  await localSql(page, `INSERT INTO users (id, name, created_at, last_seen, email) VALUES ('${uid}', 'Rival ${i}', ${now - 30 * DAY}, ${now}, '${uid}@e2e.test')`);
  await localSql(page, `INSERT INTO ranked_1v1 (user_id, rating, rd, games, wins, losses, draws, ladder) VALUES ('${uid}', ${1400 + i * 20}, 60, 12, 0, 0, 0, 500)`);
  await localSql(page, `INSERT INTO event_entries (event_id, user_id, name, seed, registered_at, checked_in_at) VALUES ('${id}', '${uid}', 'Rival ${i}', ${1400 + i * 20}, ${now}, ${now})`);
}

test("a small Weekly Cup: sign up, pulled into your game, a win by forfeit, Home lands home, the event shows your point; home's card says LIVE", async ({ page }) => {
  test.setTimeout(180_000);
  await page.goto("/?nolanding&noevents&debug");
  const me = await asSignedIn(page, "cup");
  const now = Date.now();
  const id = eventId();
  // (The event this test makes: cancelled at the end, pass or fail, so no other run's clock or list sees it live.)
  ownEvents.push(id);
  await localSql(page, `UPDATE users SET created_at = ${now - 30 * DAY} WHERE id = '${me}'`);
  await localSql(page, `INSERT OR REPLACE INTO ranked_1v1 (user_id, rating, rd, games, wins, losses, draws, ladder) VALUES ('${me}', 1500, 60, 12, 0, 0, 0, 500)`);
  // (90 s off: an entrant's app asks every few seconds from 2 minutes before a start, as at a real one.)
  await localSql(page, `INSERT OR REPLACE INTO events (id, kind, starts_at, status, updated_at) VALUES ('${id}', 'weekly', ${now + 90_000}, 'scheduled', ${now})`);
  for (let i = 0; i < 7; i++) await rival(page, id, i, now);

  // The page: its countdown, the prizes, who's in; Register (in the last 15 minutes it checks you in too).
  await page.goto(`/events/${id}?nolanding&noevents&debug`);
  await expect(page.locator(".ev-page h1")).toHaveText("Weekly Cup");
  await expect(page.locator(".ev-count strong")).toContainText(":");
  await expect(page.locator(".ev-whos .ev-row")).toHaveCount(7);
  await page.getByRole("button", { name: "Register" }).click();
  await expect(page.locator(".ev-signed")).toContainText("Checked in");
  await expect(page.locator(".ev-whos .ev-row")).toHaveCount(8);

  // It starts: round 1 paired, and you're pulled into your game, here out of Auto chess (audit pass 3, item 31: Back to the event then
  // landed back in Auto chess).
  await page.goto("/autochess?nolanding&noevents&debug");
  await expect(page.locator(".ac-root")).toBeVisible();
  await localSql(page, `UPDATE events SET starts_at = ${Date.now() - 1000} WHERE id = '${id}'`);
  expect((await page.request.post(`/api/events/${id}/wake`, { data: {} })).ok()).toBe(true);
  await expect(page.locator(".duel-screen")).toBeVisible({ timeout: 30_000 });
  await expect(page.locator(".duel-screen .dv-title h1, .duel-screen .dv-mode h1").first()).toHaveText("Weekly Cup");
  await expect(page.locator(".duel-screen .dv-control").first()).toContainText("Round 1 · Board");

  // Your opponent never moves: as White you move and they lose on their first move; as Black, they lose on theirs.
  const side = (await page.locator(".dv-strip.dv-you").getAttribute("data-side")) as "w" | "b";
  if (side === "w") {
    await expect.poll(async () => page.evaluate(() => (window as unknown as { duel: { snapshot(): { phase: string } } }).duel.snapshot().phase), { timeout: 20_000 }).toBe("play");
    await page.evaluate(() => (window as unknown as { duel: { move(uci: string): void } }).duel.move("e2e4"));
  }
  await expect(page.getByRole("button", { name: "Back to the event" })).toBeVisible({ timeout: 60_000 });
  await expect(page.getByTestId("es-title")).toHaveText("Victory!");
  // (Never rated: no rank slot, and the forfeit's line has no "No rank change.")
  await expect(page.locator(".es-head")).toContainText("first move didn't come in time.");
  await expect(page.locator(".es-head")).not.toContainText("rank");
  await expect(page.getByText("Placement games")).toHaveCount(0);

  // The end page's Home lands home, not back in Auto chess (audit pass 3, item 31's review: it drew Auto chess again at `/`).
  await page.locator(".dv-result-actions").getByRole("button", { name: "Home", exact: true }).click();
  await expect(page.locator(".dv-result-actions")).toHaveCount(0);
  await expect(page.locator(".ac-root")).toHaveCount(0);
  await expect.poll(() => new URL(page.url()).pathname).toBe("/");

  // The event's page: your point in the standings.
  await page.goto(`/events/${id}?nolanding&noevents&debug`);
  await expect(page.locator(".ev-page")).toBeVisible();
  const mine = page.locator(".ev-row.you").first();
  await expect(mine.locator(".ev-score strong")).toHaveText("1", { timeout: 20_000 });

  // Home's Events card: LIVE; its pop-up has the live event, and View all payouts keeps the card's size.
  await page.goto("/?nolanding&noevents");
  await expect(page.locator(".fd-events-card .ev-chip.live")).toBeVisible({ timeout: 20_000 });
  await page.locator(".fd-events-card").click();
  const card = page.locator(".ev-pop");
  await expect(card).toBeVisible();
  // (Its layout height: the card scales in from 96% as it opens, which a bounding box would catch mid-way.)
  const height = () => card.evaluate((el) => (el as HTMLElement).offsetHeight);
  const before = await height();
  await page.getByRole("button", { name: "View all payouts" }).click();
  await expect(page.locator(".ev-pay li")).toHaveCount(8);
  expect(Math.abs((await height()) - before)).toBeLessThanOrEqual(1);

});

test("a finished event's prizes: each winner's whole name shows in its box, a long one in smaller letters, beside the chest and the coins", async ({ page }) => {
  await page.goto("/?nolanding&noevents&debug");
  const now = Date.now();
  const id = eventId();
  ownEvents.push(id);
  await localSql(page, `INSERT OR REPLACE INTO events (id, kind, starts_at, status, updated_at) VALUES ('${id}', 'weekly', ${now - DAY}, 'done', ${now})`);
  const winners = [["Wolfgang Amadeus", 24_000], ["Player2", 12_000], ["Maximiliana Knig", 6_000]] as const;
  for (const [i, [name, coins]] of winners.entries()) {
    await rival(page, id, i, now);
    await localSql(page, `UPDATE users SET name = '${name}' WHERE id = 'e2ecup${id.replace(/\W/g, "")}${i}'`);
    await localSql(page, `UPDATE event_entries SET name = '${name}' WHERE event_id = '${id}' AND user_id = 'e2ecup${id.replace(/\W/g, "")}${i}'`);
    await localSql(page, `INSERT INTO event_payouts (event_id, user_id, place, coins, chest, status) VALUES ('${id}', 'e2ecup${id.replace(/\W/g, "")}${i}', ${i + 1}, ${coins}, ${i ? 0 : 1}, 'checked')`);
  }
  await page.goto(`/events/${id}?nolanding&noevents&debug`);
  const names = page.locator(".ev-prize-who");
  await expect(names).toHaveText(winners.map(([name]) => name));
  await expect.poll(() => names.evaluateAll((els) => els.filter((el) => el.scrollWidth > el.clientWidth).map((el) => el.textContent))).toEqual([]);
  // (The chest beside 1st's coins, never over them.)
  const box = async (at: string) => (await page.locator(at).first().boundingBox())!;
  const [coins, chest] = [await box(".ev-prize.p1 .ev-prize-coins"), await box(".ev-prize.p1 .ev-prize-chest")];
  expect(chest.x).toBeGreaterThanOrEqual(coins.x + coins.width - 0.5);
});

test("Unregister asks first; registered but missed check-in: Join now while the event runs, greyed with its line once round 3 begins (review M3, S5)", async ({ page }) => {
  await page.goto("/?nolanding&noevents&debug");
  const me = await asSignedIn(page, "cuplate");
  const now = Date.now();
  const id = eventId();
  ownEvents.push(id);
  await localSql(page, `UPDATE users SET created_at = ${now - 30 * DAY} WHERE id = '${me}'`);
  await localSql(page, `INSERT OR REPLACE INTO ranked_1v1 (user_id, rating, rd, games, wins, losses, draws, ladder) VALUES ('${me}', 1500, 60, 12, 0, 0, 0, 500)`);
  await localSql(page, `INSERT OR REPLACE INTO events (id, kind, starts_at, status, updated_at) VALUES ('${id}', 'weekly', ${now + DAY}, 'scheduled', ${now})`);
  await page.goto(`/events/${id}?nolanding&noevents&debug`);
  await page.getByRole("button", { name: "Register" }).click();
  const signed = page.locator(".ev-signed");
  await expect(signed).toContainText("You're in");
  // (One tap on your own "You're in" asks first: dismissed, you stay in.)
  let asked = "";
  page.once("dialog", (d) => {
    asked = d.message();
    void d.dismiss();
  });
  await signed.click();
  await expect.poll(() => asked).toBe("Unregister from the Weekly Cup?");
  await expect(signed).toContainText("You're in");

  // It runs without you (you never checked in): Join now, and joining checks you in for the next round.
  await localSql(page, `UPDATE events SET status = 'running', rounds = 7, round = 1, round_at = ${Date.now()} WHERE id = '${id}'`);
  await page.reload();
  const join = page.getByRole("button", { name: "Join now" });
  await expect(join).toBeEnabled();
  await expect(page.locator(".ev-yours-sub")).toHaveText("Rounds you missed count as 0.");
  await join.click();
  await expect(page.getByRole("button", { name: "Waiting for round 2" })).toBeVisible();

  // Round 3 under way and you not checked in: Join now stays, greyed, with the line.
  await localSql(page, `UPDATE event_entries SET checked_in_at = NULL WHERE event_id = '${id}' AND user_id = '${me}'`);
  await localSql(page, `UPDATE events SET round = 3 WHERE id = '${id}'`);
  await page.reload();
  await expect(page.getByRole("button", { name: "Join now" })).toBeDisabled();
  await expect(page.locator(".ev-yours-sub")).toHaveText("Sign-up for this event has closed.");
});

test("home's bottom row: Boss Battle, Auto chess and Events side by side, the same height; the pop-up opens from the card with the countdown to the second", async ({ page }) => {
  // (A fixed list, a week two days off: the first test's event, live on the same server, would otherwise be the one shown.)
  const now = Date.now();
  const start = now + 2 * DAY;
  await page.route(
    (u) => u.pathname === "/api/events",
    (r) =>
      r.fulfill({
        json: {
          now,
          events: [{ id: "wc-2999-01-05", name: "Weekly Cup", startsAt: start, status: "scheduled", round: 0, rounds: null, entrants: 0, signUpAt: now - DAY, checkInAt: start - 15 * 60_000, note: null, prizes: [24000, 12000, 6000, 4000, 3000, 2000, 1500, 1000], paid: null }],
          you: {},
          refusal: null,
          prizes: [],
          chest: "none",
          paused: false,
        },
      }),
  );
  await page.goto("/?nolanding&noevents");
  const cards = page.locator(".rd-trio .rd-card");
  await expect(cards).toHaveCount(3);
  const boxes = await Promise.all([0, 1, 2].map(async (i) => (await cards.nth(i).boundingBox())!));
  expect(new Set(boxes.map((b) => Math.round(b.height))).size).toBe(1);
  expect(new Set(boxes.map((b) => Math.round(b.y))).size).toBe(1);
  expect(boxes[2]!.x).toBeGreaterThan(boxes[1]!.x);
  await expect(cards.nth(2)).toContainText("Events");
  await cards.nth(2).click();
  await expect(page.locator(".ev-pop .qo-title")).toHaveText("Weekly Cup");
  await expect(page.locator(".ev-pop .ev-tile")).toHaveCount(4);
  const sec = page.locator(".ev-pop .ev-tile").nth(3).locator(".ev-tile-d");
  const a = await sec.textContent();
  await expect.poll(() => sec.textContent(), { timeout: 2500 }).not.toBe(a);
});

test("a prize note with the secret chest still shut (Jan 2): OK only puts it away, and it's back on the next home; once opened, OK closes it for good", async ({ page }) => {
  let chest = "ready";
  let prizes = [{ event: "wc-2999-01-05", place: 1, coins: 24_000, chest: true }];
  let seen = 0;
  await page.route(
    (u) => u.pathname === "/api/events",
    (r) => r.fulfill({ json: { now: Date.now(), events: [], you: {}, refusal: null, prizes, chest, paused: false } }),
  );
  await page.route("**/api/events/prizes/seen", (r) => {
    seen++;
    prizes = [];
    return r.fulfill({ json: { ok: true } });
  });
  await page.route("**/api/events/chest/open", (r) => {
    chest = "opened";
    return r.fulfill({ json: { ok: true, item: { def: "ride-cloud", color: "white", blemish: 0, seed: 1 } } });
  });
  const note = page.locator(".ev-prize-note");
  const ok = note.getByRole("button", { name: "OK", exact: true });
  await page.goto("/?nolanding&noevents");
  await ok.click();
  await expect(note).toHaveCount(0);
  await page.goto("/?nolanding&noevents");
  await expect(note, "the chest is still to open").toBeVisible();
  expect(seen, "the server isn't told it's seen").toBe(0);
  await note.getByRole("button", { name: "Open the chest" }).click();
  await expect(note.locator(".ev-ride")).toBeVisible();
  await ok.click();
  await expect(note).toHaveCount(0);
  await expect.poll(() => seen).toBe(1);
});

test("the pop-up opens by itself on a signed-in account's first home visit of the week, only if it can enter (Dec 3), and Enter opens the event's page", async ({ page }) => {
  await page.goto("/?nolanding");
  await asSignedIn(page, "cuppop");
  // (This week's and next week's events are the cron's to make, never a read's (the audit's issue 7): made here as the cron would.)
  for (const start of [startOnOrAfter(Date.now() - 12 * 3_600_000), startOnOrAfter(startOnOrAfter(Date.now() - 12 * 3_600_000) + 1)]) {
    ownWeeks.push(cupId(start));
    await localSql(page, `INSERT OR IGNORE INTO events (id, kind, starts_at, status, updated_at) VALUES ('${cupId(start)}', 'weekly', ${start}, 'scheduled', ${Date.now()})`);
  }
  // (A new account can't enter (too new, no rated games): the server's own answer, so the pop-up waits. Then the same answer with no
  // refusal, as an account that can enter gets.)
  let canEnter = false;
  await page.route(
    (u) => u.pathname === "/api/events",
    async (r) => {
      const res = await r.fetch();
      const json = (await res.json()) as { refusal: string | null };
      await r.fulfill({ response: res, json: canEnter ? { ...json, refusal: null } : json });
    },
  );
  // (Every test's browser has the pop-up's switch off, e2e/helpers.ts quietEvents: this one turns it back on, for its reloads too.)
  await page.evaluate(() => {
    localStorage.setItem("hunchess.events.test", "1");
    localStorage.removeItem("hunchess.events.quiet");
  });
  const card = page.locator(".ev-pop");
  const listed = page.waitForResponse((r) => new URL(r.url()).pathname === "/api/events");
  await page.goto("/?nolanding");
  await listed;
  await page.waitForTimeout(1_000);
  await expect(card).toHaveCount(0);
  canEnter = true;
  await page.goto("/?nolanding");
  await expect(card).toBeVisible({ timeout: 15_000 });
  await expect(card.locator(".qo-title")).toHaveText("Weekly Cup");
  await expect(card.locator(".ev-top-coins strong")).toHaveText("24,000");
  const go = card.getByRole("button", { name: /^(Enter|Watch games)$/ });
  const signUp = (await go.textContent()) === "Enter";
  await go.click();
  await expect(page.locator(".ev-page h1")).toHaveText("Weekly Cup");
  if (signUp) await expect(page.getByRole("button", { name: "Register" })).toBeVisible();
});

test("the loading view (Eric, Dec 17): a held Weekly Cup page shows the logo and Loading… in its content area on its own background, and nothing in its frame moves when the page comes", async ({ page }) => {
  await page.goto("/?nolanding&noevents");
  await asSignedIn(page, "cuphold");
  const now = Date.now();
  const id = eventId();
  ownEvents.push(id);
  await localSql(page, `INSERT OR REPLACE INTO events (id, kind, starts_at, status, updated_at) VALUES ('${id}', 'weekly', ${now + 3 * DAY}, 'scheduled', ${now})`);
  // (The event's own page held until released, its list too, so the page stays loading.)
  let release!: () => void;
  const held = new Promise<void>((r) => (release = r));
  await page.route(new RegExp(`/api/events/${id}(\\?|$)`), async (route) => {
    await held;
    await route.continue();
  });
  await page.goto(`/events/${id}?nolanding&noevents`);
  const view = page.locator(".ev-page .page-loading.shown");
  await expect(view).toBeVisible();
  await expect(view.locator(".fd-logo")).toContainText("HunChess");
  await expect(view.locator(".page-loading-line")).toHaveText("Loading…");
  // (No fill of its own: the page's background shows through.)
  expect(await view.evaluate((e) => getComputedStyle(e).backgroundColor)).toBe("rgba(0, 0, 0, 0)");
  // (Centered in the content area: under the head, inside the column.)
  const [v, head, col] = await Promise.all([view.boundingBox(), page.locator(".ev-page .fd-page-head").boundingBox(), page.locator("main.fd-center").boundingBox()]);
  expect(v!.y).toBeGreaterThanOrEqual(head!.y + head!.height - 1);
  expect(Math.abs(v!.x + v!.width / 2 - (col!.x + col!.width / 2))).toBeLessThan(2);
  const frame = () =>
    page.evaluate(() =>
      [...document.querySelectorAll(".fd-root > *, .ev-page .fd-page-head, .ev-page .fd-page-head > *")].map((e) => {
        const r = e.getBoundingClientRect();
        return [e.className, Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)].join(" ");
      }),
    );
  const before = await frame();
  const bg = await page.locator(".ev-page").evaluate((e) => getComputedStyle(e).backgroundColor);
  release();
  await expect(page.locator(".ev-count strong")).toContainText(":");
  await expect(page.locator(".page-loading")).toHaveCount(0);
  expect(await frame()).toEqual(before);
  expect(await page.locator(".ev-page").evaluate((e) => getComputedStyle(e).backgroundColor)).toBe(bg);
});

test("the Events pages when the server can't answer (Dec 24): each says so with Try again, never Loading… for good, and an event that doesn't exist says so", async ({ page }) => {
  let down = true;
  await page.route("**/api/events**", (route) => (down ? route.fulfill({ status: 500, contentType: "text/html", body: "<h1>down</h1>" }) : route.fallback()));
  const trouble = page.getByText("HunChess couldn't load this page just now. Please try again.");
  for (const path of ["/events", "/events/past", "/events/wc-2020-01-01"]) {
    down = true;
    await page.goto(`${path}?nolanding`);
    await expect(trouble, path).toBeVisible();
    await expect(page.getByText("Loading…"), path).toHaveCount(0);
    down = false;
    await page.getByRole("button", { name: "Try again" }).click();
    await expect(trouble, path).toHaveCount(0);
  }
  // (The whole app broke here, and again at every reload: the server's answer had a message and no event.)
  await expect(page.getByText("No such event.")).toBeVisible();
});

test("no event coming (Dec 22): the pop-up's words are on one line, and the Events page says so in its middle, with Back", async ({ page }) => {
  await page.route(
    (u) => u.pathname === "/api/events",
    (r) => r.fulfill({ json: { now: Date.now(), events: [], you: {}, refusal: null, prizes: [], chest: "none", paused: false } }),
  );
  await page.goto("/?nolanding&noevents");
  await page.locator(".rd-trio .rd-card").nth(2).click();
  const none = page.locator(".ev-livebox strong");
  await expect(none).toHaveText("No event this week");
  expect((await none.boundingBox())!.height).toBeLessThan(40);
  await page.goto("/events?nolanding");
  const line = page.getByText("No events right now. Check back soon.");
  await expect(line).toBeVisible();
  const [b, h] = [(await line.boundingBox())!, page.viewportSize()!.height];
  expect(Math.abs(b.y + b.height / 2 - h / 2), "in the page's middle").toBeLessThan(60);
  await page.getByRole("button", { name: "Back", exact: true }).click();
  await expect(page.getByRole("button", { name: "PLAY", exact: true })).toBeVisible();
});
