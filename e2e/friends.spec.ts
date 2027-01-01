import { expect, type Browser, type Page } from "@playwright/test";
import { ACTIVITY_LINES, FRIEND_BOTS, type Activity } from "@chessroyale/core";
import { asSignedIn, matchScreens, named, pagesSeen, pickMode, test, expectSameBoxes } from "./helpers.ts";
import { plainTag } from "./plain-tag.ts";

/**
 * Friends and invites (docs/decisions/2026-10-15-friends-and-invites.md; the friends page, docs/decisions/2026-11-11-friends-page.md),
 * with two players through the real server: a request from a profile, accepted from the friends page; each sees the other online, with
 * what they're doing; the invites setting (no one, then friends);
 * Visit puts you beside a friend in Chess Town; an invite from the list makes a lobby and shows on the other's home as a toast, and Join puts them in it; a block
 * ends the friendship, refuses invites and keeps requests from reaching the blocker. FRIENDS_SHOTS=<dir> saves the
 * screenshots Eric reviews (a profile's buttons, the list, a request, the invite toast, the settings).
 */

const isComputer = () => test.info().project.name === "desktop";
/** New things for you reach the app with the live line (every 5 s on a front-door page) and a presence batch (5 s). */
const NEWS = { timeout: 25_000 };

async function player(browser: Browser, name: string, query = "?nolanding"): Promise<{ page: Page; id: string }> {
  const page = await (await browser.newContext({ ...test.info().project.use })).newPage();
  await named(page, name);
  await page.goto(`/${query}`);
  await expect(page.getByRole("button", { name: "PLAY", exact: true })).toBeVisible();
  const id = await page.evaluate(() => fetch("/api/me").then((r) => r.json()).then((p) => p.user.id as string));
  return { page, id };
}

/** The friends page (Eric, Nov 11): home's Friends in a phone's top bar; the right column's FRIENDS › on a computer. */
async function openFriends(page: Page) {
  if (isComputer()) await page.locator(".rc-friends").click();
  else await page.locator(".fd-top").getByRole("button", { name: /^Friends/ }).click();
  await expect(page.getByRole("heading", { name: "Friends", exact: true })).toBeVisible();
  // (The address keeps home's query: test switches and links survive the page, Nov 11 fix round.)
  await expect(page).toHaveURL(/\/friends\?nolanding$/);
}

async function shot(page: Page, name: string) {
  const dir = process.env.FRIENDS_SHOTS;
  if (dir) await page.screenshot({ path: `${dir}/${name}-${isComputer() ? "computer-1280" : "phone-390"}.png` });
}

test("two players: a request accepted, online in each other's list, the invites setting, an invite joined from its toast, then a block", { tag: "@phone-only" }, async ({ browser }) => {
  test.setTimeout(4 * 60_000);
  const ann = await player(browser, "Ann Friend");
  const bo = await player(browser, "Bo Friend");

  // Ann opens Bo's profile (as from a name anywhere) and adds him.
  await ann.page.goto(`/profile/${bo.id}?nolanding`);
  await ann.page.getByRole("button", { name: "Add Friend" }).click();
  await expect(ann.page.locator(".fr-note")).toHaveText("Request sent.");
  await expect(ann.page.getByRole("button", { name: "Cancel Request" })).toBeVisible();
  await ann.page.locator(".fr-note").scrollIntoViewIfNeeded();
  await shot(ann.page, "profile");
  await ann.page.emulateMedia({ colorScheme: "dark" });
  await shot(ann.page, "profile-dark");
  await ann.page.emulateMedia({ colorScheme: "light" });

  // Bo, on his home: "1 new" within seconds; his list has the request; he accepts.
  // (A phone: a count on Friends in the top bar.)
  if (isComputer()) await expect(bo.page.locator(".rc-friends .fr-badge")).toHaveText("1 new", NEWS);
  else await expect(bo.page.locator(".fd-top .fd-top-friends .fd-news")).toHaveText("1", NEWS);
  await openFriends(bo.page);
  const request = bo.page.locator(".fr-page .fr-row", { hasText: "Ann Friend" });
  await expect(request).toBeVisible();
  await shot(bo.page, "request");
  await request.getByRole("button", { name: "Accept" }).click();
  await expect(bo.page.locator("#fr-requests")).toHaveCount(0);
  // (Online, with what she's doing: she's on a front-door page, Bo's profile.)
  await expect(bo.page.locator(".fr-page .fr-row", { hasText: "Ann Friend" })).toContainText("On the home screen", NEWS);
  // Ann, back on her home (no reload: the app saw her request open), hears it in the invite's toast (Dec 18); Close takes it away.
  // (Home asks for news every 5 s; a phone's other pages with the 30 s heartbeat.)
  await ann.page.getByRole("button", { name: "Back" }).first().click();
  const accepted = ann.page.locator(".fr-toast");
  await expect(accepted).toContainText("Bo Friend accepted", NEWS);
  await expect(accepted).toContainText("your friend request");
  await expect(accepted.getByRole("button", { name: "Invite" })).toBeVisible();
  await shot(ann.page, "accepted-toast");
  await accepted.getByRole("button", { name: "Close" }).click();
  await expect(accepted).toHaveCount(0);

  // Ann turns on Do Not Disturb (Streamer mode), first in Settings → Friends (Dec 3). It hides her lobby's code below.
  await ann.page.goto("/settings?nolanding");
  const dnd = ann.page.getByRole("switch", { name: /^Do Not Disturb \(Streamer mode\)/ });
  await expect(ann.page.locator(".fd-section", { has: ann.page.locator(".fd-label", { hasText: /^FRIENDS$/ }) }).locator(".fd-label + .fd-toggle")).toContainText("Do Not Disturb (Streamer mode)");
  await dnd.click();
  await expect(dnd).toBeChecked();

  // Ann sees Bo online: in the live panel on a computer, in her friends list on a phone.
  await ann.page.goto("/?nolanding");
  await openFriends(ann.page);
  const boRow = ann.page.locator(".fr-page .fr-row", { hasText: "Bo Friend" });
  await expect(boRow).toContainText("On the home screen");
  await shot(ann.page, "list");

  // Bo takes invites from no one: Ann's invite is refused, and no lobby is made for it.
  await bo.page.goto("/settings?nolanding");
  const from = bo.page.getByRole("radiogroup", { name: "Invites from" });
  await from.getByRole("radio", { name: "No one" }).click();
  await expect(from.getByRole("radio", { name: "No one" })).toHaveAttribute("aria-checked", "true");
  await boRow.getByRole("button", { name: "Invite" }).click();
  await expect(ann.page.locator(".fr-page .fd-error")).toHaveText("This player isn't taking invites right now.");
  await expect(ann.page.getByRole("heading", { name: "Friends", exact: true })).toBeVisible();
  // Friends only: Ann is his friend.
  await from.getByRole("radio", { name: "Friends" }).click();
  await expect(from.getByRole("radio", { name: "Friends" })).toHaveAttribute("aria-checked", "true");
  await from.scrollIntoViewIfNeeded();
  await shot(bo.page, "settings");
  // The setting is kept on his account.
  await bo.page.reload();
  await expect(bo.page.getByRole("radiogroup", { name: "Invites from" }).getByRole("radio", { name: "Friends" })).toHaveAttribute("aria-checked", "true");

  // Ann invites him from her list: a lobby is made in her home screen's mode (Crowd) and she's in it.
  await bo.page.goto("/?nolanding");
  await boRow.getByRole("button", { name: "Invite" }).click();
  // Her Do Not Disturb hides its code: dots in the heading and the big code, until a tap shows both, the code keeping its box.
  const big = ann.page.locator(".invite-code .jc");
  await expect(big.locator(".jc-dots")).toHaveText("•••••");
  await expect(big.locator(".jc-text")).toBeHidden();
  await expect(ann.page.locator("h1 .jc-text")).toBeHidden();
  await shot(ann.page, "streamer-code");
  const box = await big.boundingBox();
  await big.click();
  await expect(big.locator(".jc-text")).toBeVisible();
  await expect(ann.page.locator("h1 .jc-text")).toBeVisible();
  expectSameBoxes(await big.boundingBox(), box);
  const code = (await big.locator(".jc-text").textContent())!;
  expect(code).toMatch(/^[A-Z2-9]{5}$/);
  // Bo's home: the notice at the top right (Eric, Nov 16), within seconds. Accept puts him in her lobby.
  const toast = bo.page.locator(".fr-toast");
  await expect(toast).toContainText("Ann Friend invited you to a Crowd lobby", NEWS);
  await shot(bo.page, "invite-toast");
  await toast.getByRole("button", { name: "Accept" }).click();
  await expect(bo.page.getByRole("heading", { name: `Lobby ${code}` })).toBeVisible();
  await expect(ann.page.locator(".lobby-players")).toContainText("Bo Friend");
  // (Joined: the invite is off his list.)
  await expect.poll(() => bo.page.evaluate(() => fetch("/api/friends").then((r) => r.json()).then((a) => a.state.invites.length))).toBe(0);

  // Both leave. Bo blocks Ann from her profile (a second tap confirms).
  for (const p of [ann.page, bo.page]) await p.getByRole("button", { name: "Leave" }).click();
  await bo.page.goto(`/profile/${ann.id}?nolanding`);
  // (Oct 28: Block is in the public profile's ••• menu, still a first tap that asks and a second that blocks.)
  await bo.page.getByRole("button", { name: "More options" }).click();
  await bo.page.getByRole("menuitem", { name: "Block", exact: true }).click();
  await bo.page.getByRole("menuitem", { name: "Tap again to block" }).click();
  await bo.page.getByRole("button", { name: "More options" }).click();
  await expect(bo.page.getByRole("menuitem", { name: "Unblock" })).toBeVisible();
  await bo.page.keyboard.press("Escape");
  // (A blocked player can't be challenged: Challenge is greyed, not gone.)
  await expect(bo.page.getByRole("button", { name: "Challenge" })).toBeDisabled();
  // Ann: no longer friends; her invite gets the same answer as any setting; her request looks sent but never reaches him.
  await ann.page.goto(`/profile/${bo.id}?nolanding`);
  await expect(ann.page.getByRole("button", { name: "Add Friend" })).toBeVisible();
  await ann.page.getByRole("button", { name: "Challenge" }).click();
  await expect(ann.page.locator(".fr-note")).toHaveText("This player isn't taking invites right now.");
  await ann.page.getByRole("button", { name: "Add Friend" }).click();
  await expect(ann.page.locator(".fr-note")).toHaveText("Request sent.");
  await bo.page.goto("/friends?nolanding");
  await expect(bo.page.locator("#fr-requests")).toHaveCount(0);
  await expect(bo.page.locator("#fp-online")).toHaveText("ONLINE · 0");
  await expect(bo.page.locator("#fp-offline")).toHaveText("OFFLINE · 0");
  await bo.page.getByRole("button", { name: "Requests sent and blocked ›" }).click();
  await expect(bo.page.locator(".fr-page .fr-row", { hasText: "Ann Friend" })).toContainText("Unblock");
});


test("Visit (Eric, Jan 1: \"you should be able to go to the town they're in\"): greyed until a friend is in Chess Town; then it puts you beside them, from home and from the town itself", async ({ browser }) => {
  test.setTimeout(3 * 60_000);
  const room = `visit-${test.info().project.name}-${Date.now().toString(36)}`;
  const ann = await player(browser, "Ann Visit", `?nolanding&townroom=${room}`);
  const bo = await player(browser, "Bo Visit");
  // (Only a signed-in player has a pawn in the town.)
  await asSignedIn(ann.page, `annvisit${test.info().project.name}`);
  await asSignedIn(bo.page, `bovisit${test.info().project.name}`);
  for (const p of [ann, bo]) p.id = await p.page.evaluate(() => fetch("/api/me").then((r) => r.json()).then((x) => x.user.id as string));
  await ann.page.goto(`/?nolanding&townroom=${room}`);
  const post = (page: Page, path: string, data: object) => page.evaluate(([p, d]) => fetch(p as string, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(d) }).then((r) => r.status), [path, data] as const);
  expect(await post(ann.page, "/api/friends/request", { id: bo.id })).toBe(200);
  expect(await post(bo.page, "/api/friends/answer", { id: ann.id, accept: true })).toBe(200);

  const openList = async () => {
    if (isComputer()) await ann.page.locator(".rc-friends").click();
    else await ann.page.locator(".fd-top").getByRole("button", { name: /^Friends/ }).click();
  };
  await openList();
  const row = ann.page.locator(".fr-page .fr-row", { hasText: "Bo Visit" });
  await expect(row).toContainText("On the home screen", NEWS);
  const visit = row.getByRole("button", { name: "Visit", exact: true });
  await expect(visit).toBeDisabled();
  const greyed = await visit.boundingBox();

  // Bo walks into the town, by the tables far from where you come in: Visit lights in its place.
  await bo.page.goto(`/town?townroom=${room}&townat=16,24`);
  await expect(row).toContainText("In Chess Town", { timeout: 60_000 });
  await expect(visit).toBeEnabled();
  expectSameBoxes(await visit.boundingBox(), greyed);
  await shot(ann.page, "visit");
  type Here = { uid?: string; name: string; c: number; r: number }[];
  const here = () => ann.page.evaluate(() => (window as unknown as { __townHere?: () => unknown }).__townHere?.() ?? null) as Promise<Here | null>;
  const beside = async (c: number, r: number) => {
    await expect
      .poll(async () => {
        const you = await ann.page.locator("canvas.town-canvas").getAttribute("data-you").catch(() => null);
        const [yc, yr] = (you ?? "-9,-9").split(",").map(Number) as [number, number];
        return Math.max(Math.abs(yc - c), Math.abs(yr - r));
      }, { timeout: 60_000 })
      .toBe(1);
    await expect.poll(async () => JSON.stringify(await here()), { timeout: 30_000 }).toContain("Bo Visit");
  };
  await visit.click();
  await beside(16, 24);
  await expect(ann.page).toHaveURL(/\/town/);

  // In the town already (a computer's "FRIENDS ›" beside it): Bo somewhere else, and Visit again takes you there.
  if (isComputer()) {
    await bo.page.goto(`/town?townroom=${room}&townat=30,28`);
    await expect(bo.page.locator("canvas.town-canvas")).toHaveAttribute("data-you", "30,28", { timeout: 60_000 });
    await bo.page.waitForTimeout(1500);
    await openList();
    await ann.page.getByRole("alertdialog", { name: "Leave Chess Town?" }).getByRole("button", { name: "Leave", exact: true }).click();
    await expect(visit).toBeEnabled({ timeout: 25_000 });
    await visit.click();
    await beside(30, 28);
  }

  // Bo gone home since the list last looked: a word, and you stay where you are.
  await ann.page.goto("/friends?nolanding");
  await expect(visit).toBeEnabled({ timeout: 25_000 });
  await ann.page.route("**/api/friends/online", async (route) => {
    const body = (await (await route.fetch()).json()) as { online: Record<string, { at?: unknown }> };
    for (const p of Object.values(body.online)) delete p.at;
    await route.fulfill({ json: body });
  });
  await visit.click();
  await expect(ann.page.locator(".fr-page .fd-error")).toHaveText("Bo Visit isn't in Chess Town anymore.");
  await expect(ann.page).toHaveURL(/\/friends/);
});

test("the friends page (Eric, Nov 11): home's Friends opens a page, not a pop-up; a search finds a player by name as you type, nothing moving; their profile's Add Friend; accepted, each sees the other online with what they're doing; Private lobby opens the code sheet", async ({ browser }) => {
  test.setTimeout(3 * 60_000);
  // (Names of this run's own: both projects share the server, and D1 lasts the whole run, so a retry or a rerun makes another "Bo
  // Findme". The project, the retry and the time: 16 characters at most, a name's limit; digits only, and
  // never ones the name filter refuses, "1488".)
  const head = `${isComputer() ? "C" : "P"}${test.info().retry}`;
  const tag = `${head}${plainTag(4, { names: [`Ann Seek ${head}`, `Bo Findme ${head}`] }, "0123456789")}`;
  const ann = await player(browser, `Ann Seek ${tag}`);
  const bo = await player(browser, `Bo Findme ${tag}`);
  const page = ann.page;

  // Home's Friends: the page (no pop-up), with Back.
  await openFriends(page);
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Back" })).toBeVisible();
  await expect(page.locator("#fp-online")).toHaveText("ONLINE · 0");
  await expect(page.locator("#fp-offline")).toHaveText("OFFLINE · 0");
  const lobby = page.getByRole("button", { name: "Private lobby: make one or join with a code" });
  const lobbyBox = await lobby.boundingBox();
  const search = page.getByRole("searchbox", { name: "Search players by name" });
  const results = page.getByRole("region", { name: "Players found" });

  // One character: nothing asked. Then his name, any case: his row (icon, name, level) in the results' box, which keeps one size
  // from its greyed rows to the answer, and nothing on the page under it moves.
  await search.fill("b");
  await expect(results).toHaveCount(0);
  await search.fill(`bo findme ${tag.toLowerCase()}`);
  await expect(results).toBeVisible();
  const resultsBox = await results.boundingBox();
  const hit = results.getByRole("button", { name: `Bo Findme ${tag}, Level 1` });
  await expect(hit).toBeVisible();
  await expect(results.locator(".fp-player")).toHaveCount(1);
  expectSameBoxes(await results.boundingBox(), resultsBox);
  expectSameBoxes(await lobby.boundingBox(), lobbyBox);
  await shot(page, "page-search");

  // His profile: Add Friend sends the request (Cancel Request then); Back is the friends page, the search as it was.
  await hit.click();
  await page.getByRole("button", { name: "Add Friend" }).click();
  await expect(page.locator(".fr-note")).toHaveText("Request sent.");
  await expect(page.getByRole("button", { name: "Cancel Request" })).toBeVisible();
  await page.getByRole("button", { name: "Back" }).first().click();
  await expect(page.getByRole("heading", { name: "Friends", exact: true })).toBeVisible();
  await expect(page).toHaveURL(/\/friends\?nolanding$/);
  await expect(search).toHaveValue(`bo findme ${tag.toLowerCase()}`);

  // Bo's home: the request in an invite's toast, in its one place (Eric, Dec 17): a phone's under the top bar; a computer's in the right
  // column, under FRIENDS › and the live line, so it covers neither them nor the middle.
  const toast = bo.page.locator(".fr-toast");
  await expect(toast).toContainText(`Ann Seek ${tag} wants to be friends`, NEWS);
  await expect(toast).toContainText("Friend request");
  const t = (await toast.boundingBox())!;
  if (isComputer()) {
    const col = (await bo.page.locator(".fd-right").boundingBox())!;
    const live = (await bo.page.locator(".rc-online").boundingBox())!;
    expect(t.x).toBeGreaterThanOrEqual(col.x);
    expect(t.x + t.width).toBeLessThanOrEqual(col.x + col.width);
    expect(t.y).toBeGreaterThanOrEqual(live.y + live.height);
  } else expect(t.y).toBeGreaterThanOrEqual(((b) => b.y + b.height)((await bo.page.locator(".fd-top").boundingBox())!));

  // Bo: the request on his friends page, where no toast shows (the list has it, with its buttons); he accepts. Ann is online, on a
  // front-door page.
  await openFriends(bo.page);
  const request = bo.page.locator("#fr-requests ~ .fr-list .fr-row", { hasText: `Ann Seek ${tag}` });
  await expect(request).toBeVisible(NEWS);
  await expect(toast).toHaveCount(0);
  await request.getByRole("button", { name: "Accept" }).click();
  await expect(bo.page.locator("#fr-requests")).toHaveCount(0);
  await expect(bo.page.locator("#fp-online")).toHaveText("ONLINE · 1");
  await expect(bo.page.locator(".fr-row", { hasText: `Ann Seek ${tag}` })).toContainText("On the home screen");

  // Bo goes to Chess Town: Ann's page says so (his app tells the server as it changes; her list on its next load).
  await bo.page.goto("/town?nolanding");
  await expect(bo.page.getByRole("heading", { name: "Town square" })).toBeVisible();
  const boRow = page.locator("#fp-online ~ .fr-list .fr-row", { hasText: `Bo Findme ${tag}` });
  await expect(async () => {
    await page.reload();
    await expect(boRow).toContainText("In Chess Town", { timeout: 4_000 });
  }).toPass({ timeout: 45_000 });
  await expect(boRow.getByRole("button", { name: "Invite" })).toBeEnabled();
  await expect(page.locator("#fp-online")).toHaveText("ONLINE · 1");
  await shot(page, "page-online");

  // Private lobby: Play with friends' sheet (make a lobby or join by its code).
  await lobby.click();
  await expect(page.getByRole("dialog", { name: "Play with friends" }).getByRole("button", { name: "Get friend code" })).toBeVisible();
});

test("friend bots (Eric, Nov 20): an admin's Add puts bots on their own friends list, each online doing something or last online a while ago, as its schedule says; Remove takes them off", async ({ browser }) => {
  // (The e2e's key with this page's session stands for an admin's: friend-bots.ts.)
  const head = `Bot Pal ${isComputer() ? "C" : "P"}`;
  const me = await player(browser, `${head}${plainTag(4, { names: [head] }, "0123456789")}`);
  const page = me.page;
  const bots = (url: string, method: string) => page.request.fetch(url, { method, headers: { "x-e2e-sql": process.env.E2E_SQL_KEY ?? "" } });
  const added = (await (await bots("/api/admin/friend-bots", "POST")).json()) as { bots: { name: string; online: boolean; doing?: Activity }[] };
  expect(added.bots).toHaveLength(FRIEND_BOTS.count);
  // (The app loaded its list with the account, before they were added: an admin's page reloads, as the ops page's button leaves it.)
  await page.reload();
  await expect(page.getByRole("button", { name: "PLAY", exact: true })).toBeVisible();
  await openFriends(page);
  await expect(page.locator(".fr-list .fr-row")).toHaveCount(FRIEND_BOTS.count);
  for (const b of added.bots) {
    // (Its line is a real friend's: what it's doing while online, else "Last online …"; a session may begin or end meanwhile.)
    const status = page.locator(".fr-row", { hasText: b.name }).locator(".fr-status");
    await expect(status).toHaveText(new RegExp(`^(${Object.values(ACTIVITY_LINES).join("|")}|Online|Last online .+)$`));
  }
  const online = added.bots.filter((b) => b.online).length;
  await expect(page.locator("#fp-online")).toHaveText(new RegExp(`^ONLINE · (${online}|${Math.max(0, online - 1)}|${online + 1})$`));
  await shot(page, "friend-bots");
  await page.emulateMedia({ colorScheme: "dark" });
  await shot(page, "friend-bots-dark");
  expect(((await (await bots("/api/admin/friend-bots", "DELETE")).json()) as { removed: number }).removed).toBe(FRIEND_BOTS.count);
  await page.reload();
  await expect(page.locator("#fp-offline")).toHaveText("OFFLINE · 0");
  await expect(page.locator(".fr-list .fr-row")).toHaveCount(0);
});

test("the friends list's answer that lands just as the page is drawn, before the page listens for changes, shows at once (Dec 23: \"Loading…\" stayed up)", async ({ browser }) => {
  const { page } = await player(browser, "Gap Pal");
  // (The list's answer is read, then held until the friends page is in the document, and given in that same task: before any effect that
  // runs after the paint. Its `json` is already read, so the app takes it with nothing else in between.)
  await page.addInitScript(() => {
    const drawn = new Promise<void>((go) => {
      new MutationObserver((_, seen) => {
        if (!document.querySelector(".fp-page")) return;
        seen.disconnect();
        (window as unknown as { __loadingAsAnswered: boolean }).__loadingAsAnswered = !!document.querySelector(".fp-page .page-loading");
        go();
      }).observe(document, { childList: true, subtree: true });
    });
    const real = window.fetch;
    window.fetch = async (input, init) => {
      const res = await real(input, init);
      if (input !== "/api/friends") return res;
      const list: unknown = await res.json();
      await drawn;
      return Object.assign(res, { json: () => Promise.resolve(list) });
    };
  });
  await page.reload();
  await expect(page.getByRole("button", { name: "PLAY", exact: true })).toBeVisible();
  await openFriends(page);
  await expect(page.locator("#fp-offline")).toHaveText("OFFLINE · 0");
  expect(await page.evaluate(() => (window as unknown as { __loadingAsAnswered: boolean }).__loadingAsAnswered), "the page was drawn before the answer").toBe(true);
});

test("the friends page never stays on \"Loading…\" (Dec 21): one dropped request is asked again by itself; the server failing, it says so, and Try again brings the list", async ({ browser }) => {
  const { page } = await player(browser, "Drop Pal");
  // (`fails`: how many of the next list requests are dropped on the way, as a lost connection is, or answered with the server's error.)
  let fails = 1;
  let how: "drop" | "error" = "drop";
  await page.route("**/api/friends", (route) => (fails-- > 0 ? (how === "drop" ? route.abort("connectionreset") : route.fulfill({ status: 500, json: { message: "down" } })) : route.fallback()));
  await page.goto("/friends?nolanding");
  await expect(page.locator("#fp-offline")).toHaveText("OFFLINE · 0");
  expect(fails, "the dropped request, then its second try").toBe(-1);

  fails = Infinity;
  how = "error";
  await page.reload();
  const trouble = page.locator(".fp-trouble");
  await expect(trouble).toContainText("HunChess couldn't load your friends just now. Please try again.");
  await expect(page.getByText("Loading…")).toHaveCount(0);
  await expect(page.locator("#fp-offline")).toHaveCount(0);
  await shot(page, "trouble");
  fails = 0;
  await trouble.getByRole("button", { name: "Try again" }).click();
  await expect(page.locator("#fp-offline")).toHaveText("OFFLINE · 0");
  await expect(trouble).toHaveCount(0);
});

/** Two players made friends through the API (a request and its answer), each on their own page. */
async function befriend(a: { page: Page; id: string }, b: { page: Page; id: string }) {
  const post = (p: Page, action: string, body: object) =>
    p.evaluate(([action, body]) => fetch(`/api/friends/${action}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }).then((r) => r.status), [action, body] as const);
  expect(await post(a.page, "request", { id: b.id })).toBe(200);
  expect(await post(b.page, "answer", { id: a.id, accept: true })).toBe(200);
}

test("a friend's profile on a phone (Dec 22): the friend button's words stay on one line, from Cancel Request to Tap again to remove, and in every language at 360 px they're inside it and still read", { tag: "@phone-only" }, async ({ browser }) => {
  const ann = await player(browser, "Ann Words");
  const bo = await player(browser, "Bo Words");
  const button = ann.page.locator(".pp-friend");
  const oneLine = async (words: string) => {
    await expect(button).toHaveText(words);
    for (const width of [360, 390, 430]) {
      await ann.page.setViewportSize({ width, height: 844 });
      const { lines, spill } = await button.evaluate((el) => {
        const r = document.createRange();
        r.selectNodeContents(el.querySelector(".fit")!);
        return { lines: r.getClientRects().length, spill: el.scrollWidth - el.clientWidth };
      });
      expect(lines, `"${words}" at ${width} px: one line`).toBe(1);
      expect(spill, `"${words}" at ${width} px: inside the button`).toBeLessThanOrEqual(0);
    }
  };
  // (Dec 30: German's ran off a small phone. A longer word gets smaller, the columns and the page keep their width.)
  const everyLanguage = async (then = async () => {}) => {
    await ann.page.setViewportSize({ width: 360, height: 640 });
    for (const lang of ["es", "pt-BR", "fr", "de", "ru"]) {
      await ann.page.goto(`/profile/${bo.id}?nolanding&lang=${lang}`);
      await expect(button).toBeEnabled();
      await then();
      const at = () => button.evaluate((el) => {
        const [box, words] = [el.getBoundingClientRect(), el.querySelector(".fit")!.getBoundingClientRect()];
        return { inside: words.left >= box.left && words.right <= box.right, reads: parseFloat(getComputedStyle(el.querySelector(".fit")!).fontSize) >= 10, over: document.documentElement.scrollWidth - document.documentElement.clientWidth };
      });
      await expect.poll(at, { message: `${lang}: "${await button.textContent()}"` }).toEqual({ inside: true, reads: true, over: 0 });
    }
    await ann.page.goto(`/profile/${bo.id}?nolanding&lang=en`);
  };
  await ann.page.goto(`/profile/${bo.id}?nolanding`);
  await everyLanguage();
  await button.click();
  await oneLine("Cancel Request");
  await everyLanguage();
  await befriend(ann, bo);
  await ann.page.reload();
  await oneLine("Remove Friend");
  await button.click();
  await oneLine("Tap again to remove");
  await everyLanguage(() => button.click());
});

/** PARTY_SHOTS=<dir>: the 50 v 50 party's stills for Eric (dark, as the mockup's). */
async function partyShot(page: Page, name: string) {
  const dir = process.env.PARTY_SHOTS;
  if (!dir) return;
  await page.emulateMedia({ colorScheme: "dark" });
  await page.screenshot({ path: `${dir}/${isComputer() ? "computer" : "phone"}-${name}.png` });
}

test("50 v 50 Party (Eric, Nov 16): seven + seats; a + opens the friends sheet; the invited seat waits; the notice's Accept brings the friend in; the leader's Find match puts both in one lobby, on one team", async ({ browser }) => {
  test.setTimeout(3 * 60_000);
  const q = `party-${test.info().project.name[0]}${Date.now().toString(36).slice(-5)}`;
  const ann = await player(browser, "Ann Party");
  const bo = await player(browser, "Bo Party");
  await befriend(ann, bo);
  // (A stand-in Wake Lock API counting the locks Ann holds: the party's screen is a lobby, so it keeps her screen awake. Dec 15, wake-lock.ts.)
  await ann.page.addInitScript(() => {
    const w = window as any;
    w.__wake = 0;
    const request = async () => {
      w.__wake++;
      let released = false;
      return {
        get released() {
          return released;
        },
        release: async () => {
          if (!released) w.__wake--;
          released = true;
        },
      };
    };
    Object.defineProperty(navigator, "wakeLock", { configurable: true, value: { request } });
  });
  const awake = () => ann.page.evaluate(() => (window as any).__wake as number);
  for (const p of [ann.page, bo.page]) await p.goto(`/?nolanding&debug&pool=${q}`);
  expect(await awake(), "home: asleep as usual").toBe(0);

  // Ann: 50 v 50, Party, PLAY: the queue screen, idle: her seat, seven "+", the party's count, her Find match beside Leave.
  await pickMode(ann.page, "50 v 50");
  await ann.page.getByRole("radiogroup", { name: "Matchmaking" }).getByRole("radio", { name: /^Party/ }).click();
  await ann.page.getByRole("button", { name: "PLAY", exact: true }).click();
  await expect(ann.page.locator(".fd-queue-mode")).toHaveText("Crowd · 50 v 50 · Party");
  await expect(ann.page.locator(".fd-seat.party-open")).toHaveCount(7);
  await expect(ann.page.locator(".fd-queue-count")).toHaveText("1 / 8");
  await expect(ann.page.getByRole("button", { name: "Find match" })).toBeEnabled();
  // (Party matches are ranked, Eric, Nov 16: no line saying otherwise.)
  await expect(ann.page.locator(".fd-party-note")).toHaveCount(0);
  await expect.poll(awake, { message: "the party's screen: awake" }).toBe(1);
  await partyShot(ann.page, "1-alone");
  // (A laptop's window, 1280 × 600: Leave and Find match, the party's last row, still inside it, the grid giving way. The fix round of #747.)
  if (isComputer()) {
    const size = ann.page.viewportSize()!;
    await ann.page.setViewportSize({ width: 1280, height: 600 });
    await expect.poll(() => ann.page.evaluate(() => Math.round(document.querySelector(".fd-party-actions")!.getBoundingClientRect().bottom))).toBeLessThanOrEqual(600);
    await expect(ann.page.getByRole("button", { name: "Find match" })).toBeInViewport({ ratio: 1 });
    await ann.page.setViewportSize(size);
  }

  // A "+": her friends sheet (no codes, no links); Invite. Bo's seat waits ("…"), named under the grid.
  await ann.page.locator(".fd-seat.party-open").first().click();
  const sheet = ann.page.getByRole("dialog", { name: "Invite friends" });
  await expect(sheet).toContainText("Up to 7 friends queue with you, all on your team.");
  await partyShot(ann.page, "2-sheet");
  await sheet.locator(".fr-row", { hasText: "Bo Party" }).getByRole("button", { name: "Invite" }).click();
  await expect(sheet.locator(".fr-row", { hasText: "Bo Party" }).getByRole("button", { name: "Invited" })).toBeDisabled();
  await ann.page.keyboard.press("Escape");
  await expect(ann.page.locator(".fd-seat.party-invited")).toHaveCount(1);
  await expect(ann.page.locator(".fd-seat.party-open")).toHaveCount(6);
  await expect(ann.page.locator(".fd-you-line")).toContainText("Bo Party invited");
  await partyShot(ann.page, "3-invited");

  // Bo's home: the notice at the top right, "Ann Party invited you", Accept and Decline; it sits on top and pushes nothing.
  const toast = bo.page.locator(".fr-toast");
  await expect(toast).toContainText("Ann Party invited you", NEWS);
  await expect(toast).toContainText("to their 50 v 50 party");
  const box = (await toast.boundingBox())!;
  const vw = bo.page.viewportSize()!.width;
  expect(vw - (box.x + box.width)).toBeLessThan(24);
  // (A computer: in the right column, under its FRIENDS › and live line (Dec 17). A phone: under its top bar, never over its buttons:
  // the fix round of #747.)
  if (isComputer()) expect(box.y).toBeGreaterThanOrEqual(((b) => b.y + b.height)((await bo.page.locator(".rc-online").boundingBox())!));
  expect(box.y).toBeLessThan(isComputer() ? 200 : 90);
  const over = await bo.page.evaluate(([x, y, w, h]) => [...document.querySelectorAll(".fd-top button")].filter((b) => { const r = b.getBoundingClientRect(); return r.width > 0 && r.right > x && r.left < x + w && r.bottom > y && r.top < y + h; }).map((b) => b.getAttribute("aria-label") ?? b.textContent), [box.x, box.y, box.width, box.height] as const);
  expect(over).toEqual([]);
  // (On top: what's at its middle is the notice itself, never the page under it.)
  expect(await bo.page.evaluate(([x, y]) => !!document.elementFromPoint(x, y)?.closest(".fr-toast"), [box.x + box.width / 2, box.y + box.height / 2] as const)).toBe(true);
  await expect(toast.getByRole("button", { name: "Decline" })).toBeVisible();
  await partyShot(bo.page, "4-notice");
  await toast.getByRole("button", { name: "Accept" }).click();

  // Bo is in: his screen is the party's, Find match greyed with whose it is; Ann's has him in a seat.
  await expect(bo.page.locator(".fd-queue-mode")).toHaveText("Crowd · 50 v 50 · Party");
  await expect(bo.page.getByRole("button", { name: "Waiting for Ann Party" })).toBeDisabled();
  await expect(ann.page.locator(".fd-queue-count")).toHaveText("2 / 8");
  await expect(ann.page.locator(".fd-seat.friend")).toHaveCount(1);
  await expect(ann.page.locator(".fd-seat.party-invited")).toHaveCount(0);
  await expect(ann.page.locator(".fd-seat.party-open")).toHaveCount(6);
  // (In: the invite is off his list.)
  await expect.poll(() => bo.page.evaluate(() => fetch("/api/friends").then((r) => r.json()).then((a) => a.state.invites.length))).toBe(0);
  await partyShot(ann.page, "5-joined");
  await partyShot(bo.page, "6-member");

  // Ann's Find match: both in one 50 v 50 lobby, the party's seats first. Her Cancel brings both back to idle, out of it (M5).
  await ann.page.getByRole("button", { name: "Find match" }).click();
  await sameLobby(ann.page, bo.page);
  await expect(ann.page.getByRole("button", { name: "Cancel" })).toBeEnabled();
  await partyShot(ann.page, "7-searching");
  await ann.page.getByRole("button", { name: "Cancel" }).click();
  for (const p of [ann.page, bo.page]) await expect.poll(() => lobbyOf(p)).toBeUndefined();
  await expect(ann.page.getByRole("button", { name: "Find match" })).toBeEnabled();
  await expect(bo.page.getByRole("button", { name: "Waiting for Ann Party" })).toBeDisabled();
  await expect(bo.page.locator(".fd-queue-mode")).toHaveText("Crowd · 50 v 50 · Party");

  // Find match again: the lobby's party group is the two of them (the server's own, through its test hook), so they play on one
  // team every time, not by chance. Through the fill and loading the party's screen stays, its Cancel greyed (M4: nothing shifts).
  await ann.page.getByRole("button", { name: "Find match" }).click();
  const lobby = await sameLobby(ann.page, bo.page);
  await expect.poll(() => partyGroups(ann.page, lobby)).toEqual([[ann.id, bo.id].sort()]);
  await watchFill(ann.page);
  for (const p of [ann.page, bo.page]) await expect.poll(() => phaseOf(p), { timeout: 30_000 }).toBe("vote");
  const frames = await ann.page.evaluate(() => (window as any).__fillFrames as { title: string | null; go: string | null }[]);
  expect(frames.length).toBeGreaterThan(0);
  expect(new Set(frames.map((f) => `${f.title} · ${f.go}`))).toEqual(new Set(["Crowd · 50 v 50 · Party · Cancel:off"]));
  const teams = await ann.page.evaluate((ids) => ids.map((uid) => (window as any).match.standingsList.find((s: any) => s.uid === uid)?.team), [ann.id, bo.id]);
  expect(teams[0]).toMatch(/^[wb]$/);
  expect(teams[1]).toBe(teams[0]);
});

/** The lobby a page is in (window.match's code, while that match is still open: the debug hook keeps the last one), if any. */
const lobbyOf = (p: Page) => p.evaluate(() => ((m) => (m && !m.closed ? (m.code as string) : undefined))((window as any).match)).catch(() => undefined);
const phaseOf = (p: Page) => p.evaluate(() => (window as any).match?.phase.kind ?? "none").catch(() => "none");
/** Both pages in one lobby: its code. */
async function sameLobby(a: Page, b: Page): Promise<string> {
  await expect.poll(() => lobbyOf(a)).toBeTruthy();
  const code = (await lobbyOf(a))!;
  await expect.poll(() => lobbyOf(b)).toBe(code);
  return code;
}
/** The lobby's 50 v 50 party groups, each by its members' accounts (sorted): GET /api/lobby/CODE?parties, a test hook. */
const partyGroups = (p: Page, code: string) =>
  p.evaluate((c) => fetch(`/api/lobby/${c}?parties`).then((r) => r.json()).then((b) => ((b.parties ?? []) as string[][]).map((g) => [...g].sort())), code);
/**
 * Every frame from the lobby filling until the match leaves the queue: the title and the leader's button (`__fillFrames`), put on
 * the page before the fill, so the fill's first frame is caught (LESSONS: a moment the server times is watched from inside the page).
 */
const watchFill = (p: Page) =>
  p.evaluate(() => {
    const w = window as any;
    w.__fillFrames = [];
    const tick = () => {
      const m = w.match;
      const queued = !!m && (m.phase.kind === "lobby" || m.phase.kind === "loading");
      if (queued && m.filledAt) {
        const go = document.querySelector<HTMLButtonElement>(".fd-party-go");
        w.__fillFrames.push({ title: document.querySelector(".fd-queue-mode")?.textContent ?? null, go: go ? `${go.textContent}:${go.disabled ? "off" : "on"}` : null });
      }
      if (!m || queued) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });

test("50 v 50 Party reloads (the fix round of #747, M2) and the leader leaving mid-search: back in the party and its lobby; the leader keeps the lead; the leader's Cancel recalls a reloaded member; Leave hands the lead on", async ({ browser }) => {
  test.setTimeout(4 * 60_000);
  const q = `prl-${test.info().project.name[0]}${Date.now().toString(36).slice(-5)}`;
  const ann = await player(browser, "Ann Lead");
  const bo = await player(browser, "Bo Member");
  await befriend(ann, bo);
  // (`partyfill`: this party's lobbies fill 70 s after they open, so (b) still has room after (a)'s 21 s wait: production's is 60 s.)
  for (const p of [ann.page, bo.page]) await p.goto(`/?nolanding&debug&pool=${q}&partyfill=70`);
  await pickMode(ann.page, "50 v 50");
  await ann.page.getByRole("radiogroup", { name: "Matchmaking" }).getByRole("radio", { name: /^Party/ }).click();
  await ann.page.getByRole("button", { name: "PLAY", exact: true }).click();
  await expect(ann.page.getByRole("button", { name: "Find match" })).toBeEnabled();
  // (Bo invited as the friends sheet does it, through the API; he's in from his notice's Accept.)
  const party = await ann.page.evaluate(() => localStorage.getItem("brc.crowdparty.current"));
  const invite = await ann.page.evaluate(
    ([id, code]) => fetch("/api/friends/invite", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ id, kind: "crowdparty", code }) }).then((r) => r.status),
    [bo.id, party] as const,
  );
  expect(invite).toBe(200);
  await expect(bo.page.locator(".fr-toast")).toContainText("Ann Lead invited you", NEWS);
  await bo.page.locator(".fr-toast").getByRole("button", { name: "Accept" }).click();
  const waiting = bo.page.getByRole("button", { name: "Waiting for Ann Lead" });
  await expect(waiting).toBeDisabled();

  // (c) Ann reloads: back on her party's screen, still its leader; Bo still waits for her.
  await ann.page.reload();
  await expect(ann.page.locator(".fd-queue-mode")).toHaveText("Crowd · 50 v 50 · Party");
  await expect(ann.page.getByRole("button", { name: "Find match" })).toBeEnabled();
  await expect(waiting).toBeDisabled();
  await expect(ann.page.locator(".fd-seat.friend")).toHaveCount(1);

  // (a) Bo's app is placed, but its check on the lobby comes back stale ("playing", as if it had begun), so it stays out. He reloads
  // more than 20 s after the placing (older than a hold): his app asks again, finds the lobby still waiting, and he's in with Ann, in
  // the party's group. A placing is joined by its lobby's state, never by its age (the delta review's test gap).
  const status = /\/api\/lobby\/[A-Z2-9]{5}$/;
  let asked = 0;
  await bo.page.route(status, (r) => (asked++, r.fulfill({ json: { open: true, phase: "playing" } })));
  // (Ann reloaded too: her match's screens are in before her tap into the match, as the helpers wait for them.)
  await matchScreens(ann.page);
  await ann.page.getByRole("button", { name: "Find match" }).click();
  await expect.poll(() => lobbyOf(ann.page)).toBeTruthy();
  const placedAt = Date.now();
  await expect.poll(() => asked).toBeGreaterThan(0);
  await expect(bo.page.locator(".fd-queue-mode")).toHaveText("Crowd · 50 v 50 · Party");
  expect(await lobbyOf(bo.page)).toBeUndefined();
  await bo.page.unroute(status);
  // (Time passing is the point: the placing older than its 20 s hold. This party's lobby fills 45 s after it opened.)
  await bo.page.waitForTimeout(Math.max(0, placedAt + 21_000 - Date.now()));
  await bo.page.reload();
  // (A reload loads the match's screens again, every boss's code with them: seconds on a busy runner. Waited for here with a load's
  // budget, as the helpers do (matchScreens), so that work never falls inside the 5 s checks below.)
  await matchScreens(bo.page);
  const lobby = await sameLobby(ann.page, bo.page);
  await expect(bo.page.locator(".fd-queue-mode")).toHaveText("Crowd · 50 v 50 · Party");
  await expect.poll(() => partyGroups(ann.page, lobby)).toEqual([[ann.id, bo.id].sort()]);

  // (b) Bo reloads inside the lobby: back on the party's screen there; Ann's Cancel brings him back to idle, out of the lobby.
  await bo.page.reload();
  await matchScreens(bo.page);
  await expect.poll(() => lobbyOf(bo.page)).toBe(lobby);
  await expect(bo.page.locator(".fd-queue-mode")).toHaveText("Crowd · 50 v 50 · Party");
  await expect(waiting).toBeDisabled();
  await ann.page.getByRole("button", { name: "Cancel" }).click();
  for (const p of [ann.page, bo.page]) await expect.poll(() => lobbyOf(p)).toBeUndefined();
  await expect(waiting).toBeDisabled();
  await expect(bo.page.locator(".fd-queue-mode")).toHaveText("Crowd · 50 v 50 · Party");

  // The leader leaving mid-search: Bo leads, the search goes on (his Cancel), and Ann is home.
  await ann.page.getByRole("button", { name: "Find match" }).click();
  const again = await sameLobby(ann.page, bo.page);
  await ann.page.getByRole("button", { name: "Leave", exact: true }).click();
  await expect(ann.page.getByRole("button", { name: "PLAY", exact: true })).toBeVisible();
  await expect(bo.page.getByRole("button", { name: "Cancel" })).toBeEnabled();
  expect(await lobbyOf(bo.page)).toBe(again);
  await bo.page.getByRole("button", { name: "Cancel" }).click();
  await expect(bo.page.getByRole("button", { name: "Find match" })).toBeEnabled();
  await expect.poll(() => lobbyOf(bo.page)).toBeUndefined();
});

test("50 v 50 Party: a search stopped because everyone was away says so on the party's screen, on top, pushing nothing (the delta review's N5)", async ({ browser }) => {
  test.setTimeout(2 * 60_000);
  const q = `pas-${test.info().project.name[0]}${Date.now().toString(36).slice(-5)}`;
  const ann = await player(browser, "Ann Away");
  // (The server's word that the last search stopped with everyone away (CROWD_PARTY.awayStopMs, its unit test): added to the party's
  // own messages once `stopped` is set, as everyone coming back finds it. A real one needs the matchmaker busy for 20 s.)
  let stopped = false;
  await ann.page.routeWebSocket(/\/api\/crowd\/party\/[A-Z2-9]{5}\/ws/, (ws) => {
    const server = ws.connectToServer();
    ws.onMessage((m) => server.send(m));
    server.onMessage((m) => {
      const msg = typeof m === "string" ? JSON.parse(m) : null;
      ws.send(stopped && msg?.t === "party" ? JSON.stringify({ ...msg, party: { ...msg.party, stopped: "away" } }) : m);
    });
  });
  await ann.page.goto(`/?nolanding&debug&pool=${q}`);
  await pickMode(ann.page, "50 v 50");
  await ann.page.getByRole("radiogroup", { name: "Matchmaking" }).getByRole("radio", { name: /^Party/ }).click();
  await ann.page.getByRole("button", { name: "PLAY", exact: true }).click();
  const find = ann.page.getByRole("button", { name: "Find match" });
  await expect(find).toBeEnabled();
  const note = ann.page.locator(".fd-notice");
  await expect(note).toHaveCount(0);
  const fixed = [find, ann.page.locator(".fd-queue-count"), ann.page.locator(".fd-seats")];
  const boxes = async () => (await Promise.all(fixed.map((l) => l.boundingBox()))).flatMap((b) => [b!.x, b!.y, b!.width, b!.height]);
  const before = await boxes();
  /** Every box where it was (to 1 px). */
  const same = async () => (await boxes()).forEach((v, i) => expect(Math.abs(v - before[i]!), `box value ${i}`).toBeLessThanOrEqual(1));
  // Back from being away (a reload): the line on top, everything where it was; its X takes it away, and nothing moves.
  stopped = true;
  await ann.page.reload();
  await expect(note).toHaveText(/The search stopped: everyone was away\./);
  await expect(find).toBeEnabled();
  const onTop = await note.evaluate((n) => {
    const r = n.getBoundingClientRect();
    return n.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2));
  });
  expect(onTop, "on top").toBe(true);
  await same();
  await note.getByRole("button", { name: "Dismiss" }).click();
  await expect(note).toHaveCount(0);
  await same();
});

test("50 v 50 Party (Dec 30): with your connection down the screen says so and Find match is greyed (a tap was lost, with no word), and a tap lost with it is told; a full party isn't told to tap +", async ({ browser }) => {
  test.setTimeout(2 * 60_000);
  const ann = await player(browser, "Ann Link");
  // (Seven friends in, added to the party's own messages once `full` is set: the server's eight are crowd-party.test.ts's.)
  let full = false;
  // (Seven invites out and nobody in, the same way.)
  let sent = false;
  // (A link that died without a word: what's said on it goes nowhere.)
  let silent = false;
  // (Its connection down: closed, and each new one closed too, until `down` ends.)
  let down = false;
  let hangUp = () => {};
  await ann.page.routeWebSocket(/\/api\/crowd\/party\/[A-Z2-9]{5}\/ws/, (ws) => {
    if (down) return void ws.close();
    const server = ws.connectToServer();
    hangUp = () => (server.close(), ws.close());
    ws.onMessage((m) => silent || server.send(m));
    server.onMessage((m) => {
      if (silent) return;
      const msg = typeof m === "string" && m.startsWith("{") ? JSON.parse(m) : null;
      if (sent && msg?.t === "party") msg.party.invited = Array.from({ length: 7 }, (_, i) => ({ uid: `i${i}`, name: `Asked ${i}`, expiresAt: msg.now + 60_000 }));
      const friends = Array.from({ length: 7 }, (_, i) => ({ id: `f${i}`, name: `Friend ${i}`, connected: true }));
      ws.send(full && msg?.t === "party" ? JSON.stringify({ ...msg, party: { ...msg.party, members: [...msg.party.members, ...friends] } }) : msg ? JSON.stringify(msg) : m);
    });
  });
  await ann.page.goto(`/?nolanding&debug&pool=plk-${test.info().project.name[0]}${Date.now().toString(36).slice(-5)}`);
  await pickMode(ann.page, "50 v 50");
  await ann.page.getByRole("radiogroup", { name: "Matchmaking" }).getByRole("radio", { name: /^Party/ }).click();
  await ann.page.getByRole("button", { name: "PLAY", exact: true }).click();
  const find = ann.page.getByRole("button", { name: "Find match" });
  const line = ann.page.locator(".fd-queue-line");
  await expect(find).toBeEnabled();
  await expect(line).toHaveText("Tap + to invite friends, then Find match");
  const at = async () => [await find.boundingBox(), await ann.page.locator(".fd-seats").boundingBox()];
  const before = await at();
  // Tapped on a link that has died: greyed at once. The link found dead: no search began, it says so, and none begins by itself.
  silent = true;
  await find.click();
  await expect(find).toBeDisabled();
  [silent, down] = [false, true];
  hangUp();
  await expect(line).toHaveText("Connecting…");
  down = false;
  await expect(line).toHaveText("Your search didn't start: tap Find match", { timeout: 30_000 });
  await expect(find).toBeEnabled();
  expectSameBoxes(await at(), before, "nothing moves");
  // Back in with seven invites out and nobody in: not a full party.
  sent = true;
  await ann.page.reload();
  await expect(line).toHaveText("Wait for friends, or tap Find match", { timeout: 20_000 });
  await expect(ann.page.locator(".fd-queue-count")).toHaveText("1 / 8");
  [down, full, sent] = [true, true, false];
  hangUp();
  await expect(line).toHaveText("Connecting…");
  await expect(find).toBeDisabled();
  expectSameBoxes(await at(), before, "nothing moves");
  down = false;
  await expect(find).toBeEnabled({ timeout: 30_000 });
  await expect(ann.page.locator(".fd-queue-count")).toHaveText("8 / 8");
  await expect(line).toHaveText("Your party is full: tap Find match");
  expectSameBoxes(await at(), before, "nothing moves");
});

test("50 v 50 Party: Leave while the party you were in is still connecting goes home, and makes no new party (Dec 30)", async ({ browser }) => {
  const { page } = await player(browser, "Ann Waits");
  let silent = false;
  await page.routeWebSocket(/\/api\/crowd\/party\/[A-Z2-9]{5}\/ws/, (ws) => {
    if (silent) return;
    const server = ws.connectToServer();
    ws.onMessage((m) => server.send(m));
    server.onMessage((m) => ws.send(m));
  });
  const made: string[] = [];
  page.on("request", (r) => r.method() === "POST" && /\/api\/crowd\/party/.test(r.url()) && made.push(r.url()));
  const party = async () => {
    await pickMode(page, "50 v 50");
    await page.getByRole("radiogroup", { name: "Matchmaking" }).getByRole("radio", { name: /^Party/ }).click();
    await page.getByRole("button", { name: "PLAY", exact: true }).click();
  };
  for (const back of ["a reload with its screen up", "home's Party"]) {
    silent = false;
    made.length = 0;
    await party();
    await expect(page.getByRole("button", { name: "Find match" })).toBeEnabled();
    expect(made, back).toHaveLength(1);
    // (Its server says nothing from here.)
    silent = true;
    if (back === "home's Party") {
      // (Home with the party remembered, as after its match. The mark that brings its screen back goes as the new page starts: the old one
      // writes it again whenever it draws, so taken off there it could be back by the load. Dec 30, #1927's retry.)
      await page.addInitScript(() => localStorage.removeItem("brc.crowdparty.screen"));
      await page.goto("/?nolanding");
      await party();
    } else await page.reload();
    await expect(page.locator(".fd-queue-line"), back).toHaveText("Connecting…", { timeout: 10_000 });
    await page.locator(".fd-party-leave").click();
    await expect(page.getByRole("button", { name: "PLAY", exact: true }), back).toBeVisible();
    await page.waitForTimeout(1_500);
    expect(made, `${back}: no new party`).toHaveLength(1);
    await expect(page.locator(".fd-party-leave"), back).toHaveCount(0);
    expect(await page.evaluate(() => localStorage.getItem("brc.crowdparty.current")), back).toBeNull();
  }
});

test("50 v 50's cut: your party's friends have the queue's dashed ring on their seats, inside them; you keep yours (Dec 30)", async ({ page }) => {
  await page.goto("/?scene=crowd-cut");
  const rings = page.locator(".crowd-cut .grid-pawn.friend");
  await expect(rings).toHaveCount(4);
  await expect(page.locator(".crowd-cut .grid-pawn.you:not(.friend)")).toHaveCount(1);
  for (const r of await rings.evaluateAll((els) => els.map((e) => ((s) => ({ style: s.outlineStyle, out: parseFloat(s.outlineWidth) + parseFloat(s.outlineOffset) }))(getComputedStyle(e))))) {
    expect(r.style).toBe("dashed");
    // (Seats are 2 px apart: a ring reaches at most half of that.)
    expect(r.out, "how far the ring reaches out of its seat (px)").toBeLessThanOrEqual(1);
  }
});
test("50 v 50 Party: Play again on the results goes back to the party you came with, ready to find another match (Dec 21: it went home)", { tag: "@phone-only" }, async ({ browser }) => {
  test.setTimeout(3 * 60_000);
  const { page } = await player(browser, "Ann Again");
  await page.goto(`/?nolanding&debug&pool=pag-${Date.now().toString(36).slice(-5)}`);
  await pickMode(page, "50 v 50");
  await page.getByRole("radiogroup", { name: "Matchmaking" }).getByRole("radio", { name: /^Party/ }).click();
  await page.getByRole("button", { name: "PLAY", exact: true }).click();
  const find = page.getByRole("button", { name: "Find match" });
  const party = () => page.evaluate(() => localStorage.getItem("brc.crowdparty.current"));
  await expect(find).toBeEnabled();
  const before = await party();
  expect(before).toMatch(/^[A-Z2-9]{5}$/);
  await find.click();
  // Past the votes, then resigned: your results.
  await expect.poll(() => phaseOf(page), { timeout: 90_000 }).toMatch(/^(play|watching)$/);
  const first = await page.evaluate(() => (window as any).match.code as string);
  await page.getByRole("button", { name: "Match options" }).click();
  await page.getByRole("dialog", { name: "Match options" }).getByRole("button", { name: /^Resign$/ }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: /Resign/ }).click();
  await expect.poll(() => phaseOf(page), { timeout: 10_000 }).toBe("results");
  // (The result stays until the party's screen is there: home flashed up between them. Dec 24, finding 124.)
  const between = await pagesSeen(page, { result: ".screen.results", party: ".fd-queue-mode", home: ".fd-play-col" });
  await page.getByRole("button", { name: "Play again" }).click();
  await expect(page.locator(".fd-queue-mode")).toHaveText("Crowd · 50 v 50 · Party", { timeout: 15_000 });
  expect(await between(), "from the result to the party").toEqual(["result", "party"]);
  await expect(find).toBeEnabled({ timeout: 15_000 });
  expect(await party(), "the same party").toBe(before);
  // And it finds another match.
  await find.click();
  await expect.poll(async () => (await lobbyOf(page)) ?? first, { timeout: 20_000 }).not.toBe(first);
});

test("the friends page (Dec 24): requests already waiting as it opens are on top of your friends; one that comes in while it's open goes under them, moving nothing", async ({ browser }) => {
  const tag = plainTag(4, { names: ["Bo Top ", "Gwen Wommow ", "Cy Top "] });
  const [bo, ann, cy] = await Promise.all([player(browser, `Bo Top ${tag}`), player(browser, `Gwen Wommow ${tag}`), player(browser, `Cy Top ${tag}`)]);
  const ask = async (from: { page: Page }) => {
    await from.page.goto(`/profile/${bo.id}?nolanding`);
    await from.page.getByRole("button", { name: "Add Friend" }).click();
    await expect(from.page.locator(".fr-note")).toHaveText("Request sent.");
  };
  await ask(ann);
  await bo.page.goto("/friends?nolanding");
  const waiting = bo.page.locator("#fr-requests ~ .fr-list .fr-row");
  await expect(waiting).toHaveText([new RegExp(`Gwen Wommow ${tag}`)]);
  const y = async (sel: string) => (await bo.page.locator(sel).boundingBox())!.y;
  const before = [await y("#fr-requests"), await y("#fp-online"), await y("#fp-offline")];
  expect(before, "requests, then online, then offline").toEqual([...before].sort((a, b) => a - b));
  // (Its 16 letters whole, on the smallest phone too.)
  if (!isComputer()) {
    const size = bo.page.viewportSize()!;
    await bo.page.setViewportSize({ width: 360, height: 640 });
    const name = waiting.locator(".fr-name");
    await expect.poll(() => name.evaluate((e) => e.scrollWidth - e.clientWidth)).toBeLessThanOrEqual(0);
    expect(await name.evaluate((e) => parseFloat(getComputedStyle(e).fontSize))).toBeGreaterThanOrEqual(11);
    await bo.page.setViewportSize(size);
  }
  await ask(cy);
  await expect(bo.page.locator("#fr-requests-new ~ .fr-list .fr-row")).toHaveText([new RegExp(`Cy Top ${tag}`)], NEWS);
  await expect(waiting).toHaveCount(1);
  expect([await y("#fr-requests"), await y("#fp-online"), await y("#fp-offline")], "nothing above it moved").toEqual(before);
  expect(await y("#fr-requests-new")).toBeGreaterThan(before[2]!);
  await waiting.getByRole("button", { name: "Accept" }).click();
  await expect(bo.page.locator("#fr-requests")).toHaveCount(0);
  await expect(bo.page.locator("#fp-online ~ .fr-list .fr-row")).toHaveText([new RegExp(`Gwen Wommow ${tag}`)], NEWS);
});

test("a 50 v 50 party with 16-letter names (Dec 24): Invite moves no row of the friends sheet; the leader's name is whole on a member's button, and yours on your card beside the party, never under 11 px", async ({ browser }) => {
  test.setTimeout(120_000);
  const [ann, bo] = await Promise.all([player(browser, "Gwendolyn Mammow"), player(browser, "Maximilian Wommo")]);
  await befriend(ann, bo);
  // (The party's own connection answers only once `answer` is called.)
  let answer = () => {};
  const answered = new Promise<void>((ok) => (answer = ok));
  await ann.page.routeWebSocket(/\/api\/crowd\/party\/[A-Z2-9]{5}\/ws/, (ws) => {
    ws.connectToServer().onMessage(async (m) => (await answered, ws.send(m)));
  });
  const q = `names-${test.info().project.name[0]}${Date.now().toString(36).slice(-5)}`;
  for (const p of [ann.page, bo.page]) await p.goto(`/?nolanding&pool=${q}`);
  await pickMode(ann.page, "50 v 50");
  await ann.page.getByRole("radiogroup", { name: "Matchmaking" }).getByRole("radio", { name: /^Party/ }).click();
  await ann.page.getByRole("button", { name: "PLAY", exact: true }).click();
  await ann.page.locator(".fd-seat.party-open").first().click();
  const sheet = ann.page.getByRole("dialog", { name: "Invite friends" });
  const row = sheet.locator(".fr-row", { hasText: "Maximilian Wommo" });
  await expect(row).toBeVisible();
  // (Its slide up over.)
  await sheet.evaluate((e) => Promise.all(e.getAnimations({ subtree: true }).map((a) => a.finished.catch(() => undefined))));
  const boxes = async () => [await sheet.boundingBox(), await row.boundingBox()];
  const before = await boxes();
  // (Greyed in its place until the party answers: tapped then, it made a lobby, took you out of the party and invited to that. Dec 26.)
  const invite = row.getByRole("button", { name: "Invite" });
  await expect(invite).toBeDisabled();
  answer();
  await expect(invite).toBeEnabled();
  expect(await boxes(), "the sheet and its rows, once the party answers").toEqual(before);
  await invite.click();
  await expect(sheet.getByText("Invited. The invite lasts 10 minutes.")).toBeVisible();
  expect(await boxes(), "the sheet and its rows, as they were").toEqual(before);
  await expect(bo.page.locator(".fr-toast")).toContainText("to their 50 v 50 party", NEWS);
  await bo.page.locator(".fr-toast").getByRole("button", { name: "Accept" }).click(NEWS);
  // (Once he's in the party, the line about his invite goes; nothing moves.)
  await expect(row.getByRole("button", { name: "In party" })).toBeVisible(NEWS);
  await expect(sheet.getByText("Invited. The invite lasts 10 minutes.")).toBeHidden();
  expect(await boxes(), "the sheet and its rows, once he's in").toEqual(before);
  await ann.page.keyboard.press("Escape");
  const button = bo.page.getByRole("button", { name: "Waiting for Gwendolyn Mammow" });
  await expect(button).toBeDisabled();
  const whole = async (text: ReturnType<Page["locator"]>, at: string) => {
    await expect(text, at).toBeVisible();
    await expect.poll(() => text.evaluate((e) => e.scrollWidth - e.clientWidth), { message: `${at}: whole` }).toBeLessThanOrEqual(0);
    expect(await text.evaluate((e) => parseFloat(getComputedStyle(e).fontSize)), at).toBeGreaterThanOrEqual(11);
  };
  for (const [width, height] of isComputer() ? [[1366, 768], [1536, 730], [1886, 959]] : [[320, 568], [360, 640], [390, 664], [440, 786]]) {
    await bo.page.setViewportSize({ width: width!, height: height! });
    await whole(bo.page.locator(".fd-party-wait"), `the button at ${width} × ${height}`);
    if (isComputer()) await whole(bo.page.locator(".fd-wait-side .fd-hero-name"), `your card at ${width} × ${height}`);
  }
});

test("a Squads party (Dec 30): the friends sheet says a friend is in once they've joined; a code pasted with a space in front joins; one no party has says so", { tag: "@phone-only" }, async ({ browser }) => {
  const [ann, bo] = await Promise.all([player(browser, "Ann Squads"), player(browser, "Bo Squads")]);
  await befriend(ann, bo);
  for (const p of [ann.page, bo.page]) {
    await p.goto("/?nolanding");
    await pickMode(p, "Squads");
    await p.getByRole("radio", { name: /^Party/ }).click();
  }
  await ann.page.getByRole("button", { name: "Create a party" }).click();
  const code = (await ann.page.locator(".sq-invite-code").textContent({ timeout: 15_000 }))!.trim();
  await ann.page.getByRole("button", { name: "Invite friends" }).click();
  const row = ann.page.getByRole("dialog", { name: "Invite friends" }).locator(".fr-row", { hasText: "Bo Squads" });
  await row.getByRole("button", { name: "Invite" }).click();
  await expect(row.getByRole("button", { name: "Invited" })).toBeVisible();

  // Bo types a code first, one letter off; then pastes the right one, with a space in front (the box took it as " ABCD").
  const box = bo.page.locator(".sq-party .fd-code");
  const join = bo.page.getByRole("button", { name: "Join party" });
  await box.fill("ZZZZZ");
  const card = () => bo.page.locator(".sq-party").boundingBox();
  const before = await card();
  await join.click();
  await expect(bo.page.locator(".sq-party .fd-error")).toHaveText("There's no party with that code.");
  // (The card keeps its size and place as it says so: Dec 30.)
  expect(await card()).toEqual(before);
  await box.selectText();
  await bo.page.keyboard.insertText(` ${code.toLowerCase()} `);
  await expect(box).toHaveValue(code);
  await join.click();
  await expect(bo.page.locator(".sq-party-members li:not(.empty)")).toHaveCount(2);
  await expect(row.getByRole("button", { name: "In party" })).toBeDisabled();
});

test("Settings never moves as it loads (Dec 30: the friends section came in above How to play, and a press just then was lost): every section's heading keeps its place from the first draw, signed in and as a guest, the friends list or the account failing too", async ({ browser }) => {
  const viewport = isComputer() ? { width: 1366, height: 768 } : { width: 390, height: 844 };
  const signInSetUp = { accounts: true, google: true, email: true, onlineNeedsSignIn: true, passwords: true, minAge: 13 };
  const cases = { "signed in": "on", "a guest": "greyed", "no friends list": "greyed", "no account": "greyed" } as const;
  await Promise.all(
    (Object.keys(cases) as (keyof typeof cases)[]).map(async (who) => {
      const context = await browser.newContext({ ...test.info().project.use, viewport });
      const page = await context.newPage();
      await named(page, "Still Page");
      await page.goto("/?nolanding");
      if (who !== "a guest") await asSignedIn(page, "still");
      // (Each answer a second late, so a section that waits on one can't be there at the first draw by luck.)
      await page.route("**/api/**", async (route) => {
        await new Promise((r) => setTimeout(r, 1_000));
        const { pathname } = new URL(route.request().url());
        const down = (who === "no friends list" && pathname === "/api/friends") || (who === "no account" && pathname === "/api/me");
        await (down ? route.fulfill({ status: 500, json: {} }) : pathname === "/api/auth/config" ? route.fulfill({ json: signInSetUp }) : route.continue()).catch(() => undefined);
      });
      await page.addInitScript(() => {
        const tops: Record<string, number[]> = {};
        let first = 0;
        const look = () => {
          for (const h of document.querySelectorAll(".fd-settings .fd-label")) {
            first ||= performance.now();
            const top = Math.round(h.getBoundingClientRect().top + scrollY);
            const was = (tops[h.textContent!] ??= []);
            if (was.at(-1) !== top) was.push(top);
          }
          if (first && performance.now() - first > 5_000) Object.assign(window, { tops });
          else requestAnimationFrame(look);
        };
        requestAnimationFrame(look);
        // (Chrome's offer to install comes after the page: THE APP's line changes.)
        setTimeout(() => dispatchEvent(new Event("beforeinstallprompt")), 2_500);
      });
      await page.goto("/settings?nolanding");
      const dnd = page.getByRole("switch", { name: /^Do Not Disturb/ });
      await expect(dnd, `${who}: there from the first draw, greyed`).toBeDisabled();
      const tops = (await (await page.waitForFunction(() => (window as { tops?: Record<string, number[]> }).tops, undefined, { timeout: 30_000 })).jsonValue())!;
      expect(Object.keys(tops), who).toEqual(expect.arrayContaining(["THE APP", "FRIENDS", "HOW TO PLAY", "HELP", "ACCOUNT", ...(who === "no account" ? [] : ["EMAIL"])]));
      expect(Object.entries(tops).filter(([, at]) => at.length > 1), `${who}: headings that moved, with each place they were`).toEqual([]);
      if (cases[who] === "on") await expect(dnd).toBeEnabled();
      else await expect(dnd).toBeDisabled();
      const line = page.getByText("Sign in to add friends and choose who can invite you.");
      if (who === "a guest") await expect(line).toBeVisible();
      else await expect(line).toBeHidden();
      await context.close();
    }),
  );
});
