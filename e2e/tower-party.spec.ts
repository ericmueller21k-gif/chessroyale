import { mkdirSync, readFileSync } from "node:fs";
import { expect, type Browser, type Page } from "@playwright/test";
import { BANNED_LINE, GLOBAL_CHAT, pausedLine } from "@chessroyale/core";
import { test, named, pickMove, submitMove, tapInTown, localSql, asServerAdmin } from "./helpers.ts";
import KEY_SIZES from "../packages/app/src/sizes/key-sizes.json" with { type: "json" };
import { partyPawnsClear } from "./party-pawns.ts";
import { SILLY, sillyFits } from "./silly-fit.ts";
import { planWaiting, planWords } from "../packages/app/src/tower-plan.ts";
import { fill, type Vars } from "../packages/app/src/i18n/index.ts";
import { TOWER_PARTY_LINES } from "../packages/server/src/squads-party.ts";

/**
 * The Battle Tower's party (Nov 20; docs/decisions/2026-11-20-tower-party.md; Eric: "there should be a solo mode, and then there have an
 * invite friends, or another option, which is like basically like open party ... the invite friends one should just give a pop-up for
 * your friends list"): the clerk's three ways (Solo, Invite friends, Open your own party), the friends pop-up's Invite, the friend's Accept into
 * the tower, READY and START, both pawns walking in, floor 1 won together (?win=1: Qxf7 mates), every copy on floor 2, and one of them
 * going on alone ("you can continue on your own, but it's just solo from that point forward"); the reward card's Open it now over a
 * party's end screen (Nov 22: a layer, the party kept). `STILLS=<dir>` writes the stills.
 */

/** The tower's English (the app loads it with its screens; there's none in Node). */
const TOWER: Record<string, string> = JSON.parse(readFileSync(new URL("../packages/app/src/i18n/tower/en.json", import.meta.url), "utf8"));
const say = (key: string, vars?: Vars) => fill(TOWER[key]!, vars);

const STILLS = process.env.STILLS;
const NEWS = { timeout: 25_000 };
const phase = (page: Page) => page.evaluate(() => (window as any).match?.phase?.kind ?? null);
type Floor = { floor: number; mode: string; bosses: string[]; t: number | null; go: number | null; mates: number } | null;
const floorNow = (page: Page): Promise<Floor> => page.evaluate(() => (window as any).__towerFloor?.() ?? null);
const room = (page: Page) => page.locator("canvas.town-shop-canvas");

async function still(page: Page, name: string) {
  if (!STILLS) return;
  mkdirSync(STILLS, { recursive: true });
  await page.screenshot({ path: `${STILLS}/${name}-${test.info().project.name}.png` });
}

/** A player on their own page (their own account), on home. */
async function player(browser: Browser, name: string): Promise<{ page: Page; id: string }> {
  const page = await (await browser.newContext({ ...test.info().project.use })).newPage();
  await named(page, name);
  await page.goto("/?nolanding&debug");
  await expect(page.getByRole("button", { name: "PLAY", exact: true })).toBeVisible();
  const id = await page.evaluate(() => fetch("/api/me").then((r) => r.json()).then((p) => p.user.id as string));
  return { page, id };
}

/** Two players made friends through the API (a request and its answer). */
async function befriend(a: { page: Page; id: string }, b: { page: Page; id: string }) {
  const post = (p: Page, action: string, body: object) =>
    p.evaluate(([action, body]) => fetch(`/api/friends/${action}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }).then((r) => r.status), [action, body] as const);
  expect(await post(a.page, "request", { id: b.id })).toBe(200);
  expect(await post(b.page, "answer", { id: a.id, accept: true })).toBe(200);
}

/** Into the tower's lobby from the street (its card's Go in). */
async function intoTower(page: Page, query = "") {
  await page.goto(`/town?debug&pace=quick&sky=day${query}`);
  await expect(page.locator("canvas.town-canvas")).toHaveAttribute("data-ready", "1", { timeout: 40_000 });
  const card = await tapInTown(page, "home", "tower", page.getByRole("dialog", { name: "Battle Tower", exact: true }));
  await card.getByRole("button", { name: "Go in" }).click();
  await expect(room(page)).toHaveAttribute("data-ready", "1", { timeout: 20_000 });
  await expect(room(page)).toHaveAttribute("data-room", "tower");
}

/** A thing in the room tapped (its point as drawn, `__shopAt`) until its card shows. */
async function tapRoom(page: Page, kind: "keeper" | "pass", name: string, part?: "top" | "front") {
  const card = page.getByRole("dialog", { name, exact: true });
  await expect(async () => {
    if (await card.isVisible()) return;
    if (kind === "pass" && !(await page.evaluate(([k, p]) => (window as any).__shopAt?.(k, p) ?? null, [kind, part] as const))) {
      await page.evaluate((p) => (window as any).__shopLook?.("pass", p), part);
      await page.waitForTimeout(300);
    }
    const xy = await page.evaluate(([k, p]) => (window as any).__shopAt?.(k, p) ?? null, [kind, part] as const);
    const cv = xy && (await room(page).boundingBox());
    expect(xy && cv, `${kind} on screen`).toBeTruthy();
    await page.mouse.click(cv!.x + xy!.x, cv!.y + xy!.y);
    await expect(card).toBeVisible({ timeout: 8000 });
  }).toPass({ timeout: 40_000 });
  return card;
}

/** Each account's open party copy, as stored. */
const copies = (page: Page, ids: string[]) =>
  localSql<{ user_id: string; floor: number; seed: number; members: string; fight: string | null }>(page, `SELECT user_id, floor, seed, members, fight FROM tower_runs WHERE kind = 'party' AND status = 'open' AND user_id IN (${ids.map((i) => `'${i}'`).join(", ")})`);

test("a party of two @phone-only: the clerk's three ways, Invite friends, the friend's Accept, READY and START, floor 1 won together, both copies on floor 2, one going on alone", async ({ browser }) => {
  test.setTimeout(8 * 60_000);
  const ann = await player(browser, "Ann Tower");
  const bo = await player(browser, "Bo Tower");
  await befriend(ann, bo);

  // Ann at the clerk: Solo (hers now), Invite friends, Open your own party, always there; her solo climb's Start under them.
  await intoTower(ann.page, "&win=1");
  const clerk = await tapRoom(ann.page, "keeper", "Clerk");
  const ways = clerk.getByRole("group", { name: "How to climb" });
  await expect(ways.getByRole("button", { name: "Solo" })).toHaveAttribute("aria-pressed", "true");
  await expect(ways.getByRole("button", { name: "Invite friends" })).toBeEnabled({ timeout: 20_000 });
  await expect(ways.getByRole("button", { name: "Open your own party" })).toBeEnabled();
  await expect(clerk.getByRole("button", { name: "Start", exact: true })).toBeEnabled();
  await expect(clerk.getByRole("button", { name: "Alone" })).toBeDisabled();

  // Invite friends: the party made, the friends pop-up; Bo's Invite.
  await ways.getByRole("button", { name: "Invite friends" }).click();
  const sheet = ann.page.getByRole("dialog", { name: "Invite friends" });
  await expect(sheet).toContainText("Up to 3 friends climb with you");
  await sheet.locator(".fr-row", { hasText: "Bo Tower" }).getByRole("button", { name: "Invite" }).click();
  await sheet.getByRole("button", { name: "Close" }).click();
  await expect(sheet).toBeHidden();
  // (In a party: Solo greyed, the panel her party's seats; the plan waits for a second climber.)
  await expect(ways.getByRole("button", { name: "Solo" })).toBeDisabled();
  await expect(clerk.locator(".tw-seat")).toHaveCount(4);
  await expect(clerk.locator(".tw-plan")).toContainText("two or more");

  // Bo's invite: Accept takes him into the party and the tower's lobby, its clerk his party's card.
  const toast = bo.page.locator(".fr-toast");
  await expect(toast).toContainText("Ann Tower invited you", NEWS);
  await expect(toast).toContainText("to climb the Battle Tower");
  await toast.getByRole("button", { name: "Accept" }).click();
  await expect(room(bo.page)).toHaveAttribute("data-room", "tower", { timeout: 60_000 });
  await expect(room(bo.page)).toHaveAttribute("data-ready", "1", { timeout: 20_000 });
  const boClerk = await tapRoom(bo.page, "keeper", "Clerk");
  await expect(boClerk.locator(".tw-seat:not(.free)")).toHaveCount(2, { timeout: 20_000 });
  // (A reload in the tower brings him back into his party (Dec 30: his clerk showed four open seats, his party waiting for him).)
  await bo.page.reload();
  await expect(room(bo.page)).toHaveAttribute("data-ready", "1", { timeout: 60_000 });
  await tapRoom(bo.page, "keeper", "Clerk");
  await expect(boClerk.locator(".tw-seat:not(.free)")).toHaveCount(2, { timeout: 20_000 });
  await expect(boClerk.locator(".tw-plan")).toContainText("A new climb from floor 1", { timeout: 20_000 });
  await boClerk.getByRole("button", { name: "READY", exact: true }).click();
  await expect(boClerk.getByRole("button", { name: "READY ✓" })).toBeVisible();

  // Ann's START: both into the elevator, the floor room (each the other's pawn walking in), then the match. (Her solo climb's Start shows
  // greyed under the party's half: the review of #835, finding 11.)
  await expect(clerk.getByRole("button", { name: "Start", exact: true })).toBeDisabled();
  const start = clerk.getByRole("button", { name: "Start together", exact: true });
  await expect(start).toBeEnabled({ timeout: 20_000 });
  // (Dec 24: the invite page flashed up before every party floor. What every frame shows from here to the first move, one word a change.)
  for (const p of [ann.page, bo.page])
    await p.evaluate(() => {
      const seen: string[] = ((window as any).__screens = []);
      const look = () => {
        const now = document.querySelector(".screen.lobby") ? "invite page" : document.querySelector(".hb-board") ? "battle" : document.querySelector("canvas.town-shop-canvas") ? "room" : "neither";
        if (now !== seen.at(-1)) seen.push(now);
        requestAnimationFrame(look);
      };
      look();
    });
  await start.click();
  for (const p of [ann.page, bo.page]) await expect.poll(async () => (await floorNow(p))?.floor ?? null, { timeout: 60_000 }).toBe(1);
  // (Each sees the other's pawn walk in: one mate in the floor room.)
  for (const p of [ann.page, bo.page]) expect((await floorNow(p))!.mates).toBe(1);
  // (Everyone on their marks, the pieces coming up: Bo's pawn in his seat's color beside Ann's.)
  await expect.poll(async () => { const f = await floorNow(ann.page); return !!f && f.t !== null && f.go !== null && f.t > f.go - 900; }, { timeout: 15_000 }).toBe(true);
  await still(ann.page, "party-walk-in");
  for (const p of [ann.page, bo.page]) await expect.poll(() => phase(p), { timeout: 120_000 }).toBe("play");
  for (const p of [ann.page, bo.page]) expect(((await p.evaluate(() => (window as any).__screens)) as string[]).slice(-2), "the floor's room straight into its battle").toEqual(["room", "battle"]);
  await expect(ann.page.locator(".tw-strip, .tw-col-title").first()).toContainText("Floor 1");
  // (Dec 22: beside "P1/2" the hearts lay over "Floor 1" at 360 and 390 px. The title ends before them, all of it on screen, on their row.)
  const size = ann.page.viewportSize()!;
  for (const [width, height] of [[360, 640], [390, 844]] as const) {
    await ann.page.setViewportSize({ width, height });
    await expect
      .poll(() =>
        ann.page.evaluate(() => {
          const [t, h] = [".tw-strip-top", ".tw-strip-lives"].map((s) => document.querySelector(s)!.getBoundingClientRect()) as [DOMRect, DOMRect];
          return { apart: h.left - t.right >= 4, whole: t.left >= 0 && h.right <= innerWidth, row: Math.abs(t.top + t.height / 2 - h.top - h.height / 2) <= 2 };
        }),
      { message: `the title and the hearts at ${width} x ${height}` })
      .toEqual({ apart: true, whole: true, row: true });
  }
  // (Dec 24: the best rating's flame pushed it onto the power-ups, "1942" and "0" read as "19420". 4 px or more between them in every row, the
  // ratings' right edges in one line, with two digits of power-ups too.)
  await ann.page.evaluate(() => {
    const m = (window as any).match;
    const real = m.standings.bind(m);
    m.standings = () => real().map((s: any, i: number) => ({ ...s, rating: [1942, 1888][i], powerUps: [0, 10][i] }));
  });
  // (Drawn with these first. One list on a phone: the computer's, beside the board, was drawn too, out of sight, its own flame in it.)
  await expect(ann.page.locator(".tower-row .t-elo.top")).toHaveText(["1942"]);
  await expect(ann.page.locator(".tower-row .t-elo.top .glyph-fire")).toBeVisible();
  const list = await ann.page.evaluate(() => {
    const box = (e: Element) => {
      const r = document.createRange();
      r.selectNodeContents(e);
      return r.getBoundingClientRect();
    };
    return [...document.querySelectorAll(".tower-rows .tower-row")].map((row) => ({ rating: box(row.querySelector(".t-elo")!).right, pu: box(row.querySelector(".t-pu")!).left }));
  });
  expect(list).toHaveLength(2);
  for (const r of list) expect(r.pu - r.rating, "between the rating and the power-ups").toBeGreaterThanOrEqual(4);
  expect(Math.abs(list[0]!.rating - list[1]!.rating), "the ratings' right edges in one line").toBeLessThanOrEqual(0.5);
  // (A tablet turned on its side has the computer's list beside the board, and upright again it's gone.)
  await ann.page.setViewportSize({ width: 1180, height: 820 });
  await expect(ann.page.locator(".tower-side .tower-row")).toHaveCount(2);
  await expect(ann.page.locator(".tower-side .tower-row").first()).toBeVisible();
  await ann.page.setViewportSize({ width: 390, height: 844 });
  await expect(ann.page.locator(".tower-side .tower-row")).toHaveCount(0);
  await ann.page.evaluate(() => delete (window as any).match.standings);
  await ann.page.setViewportSize(size);

  // (Ann's floor pays a level-up, as the server's answer says: a one-move floor pays no XP itself.)
  await ann.page.route("**/api/xp?game=*", (route) =>
    route.fulfill({ json: { xp: { before: 490, after: 560, levelBefore: 1, levelAfter: 2, parts: [{ label: "Win", xp: 70 }], rewards: { crate: "winter-1", daily: 0, crates: 1, keys: 1, bossPicks: 0, levels: [2] } } } }),
  );
  // Both pick Qxf7 (the party rule: every connected member picks): the boss is mated, floor 1 won.
  for (const p of [ann.page, bo.page]) await submitMove(p, "h5f7");
  for (const p of [ann.page, bo.page]) {
    await expect(p.locator('[data-tower-result="won"][data-tower-party]')).toBeVisible({ timeout: 120_000 });
    await expect(p.getByTestId("es-line")).toHaveText("Floor 1 cleared!");
  }

  // Ann's reward card (Nov 22), a crate and its key on it: Open it now (Dec 23; Go to inventory before) opens that crate's own page in the
  // inventory's Crates tab, a layer over her end screen, the page and the party where they were; the phone's back closes it, straight from
  // the crate's page, and her end screen is there under it, the party's way back with it.
  const card = ann.page.getByTestId("reward-box");
  await expect(card).toContainText("Level 2!", { timeout: 30_000 });
  if (STILLS) await card.evaluate((e) => Promise.all(e.getAnimations().map((a) => a.finished)));
  await still(ann.page, "reward-card");
  const at = ann.page.url();
  await card.getByRole("button", { name: "▶ Open it now" }).click();
  const layer = ann.page.getByTestId("inventory-layer");
  await expect(layer.getByRole("tab", { name: "Crates" })).toHaveAttribute("aria-selected", "true");
  await expect(layer.getByRole("button", { name: "‹ Crates" })).toBeVisible();
  await expect(layer).toContainText("Winter Crate");
  await still(ann.page, "inventory-layer");
  expect(ann.page.url()).toBe(at);
  await ann.page.goBack();
  await expect(layer).toHaveCount(0);
  expect(ann.page.url()).toBe(at);
  await expect(ann.page.locator('[data-tower-result="won"][data-tower-party]')).toBeVisible();
  expect(await phase(ann.page)).toBe("results");

  // The room wrote every copy: the same run, both on floor 2, nothing under way.
  await expect
    .poll(async () => (await copies(ann.page, [ann.id, bo.id])).map((c) => `${c.floor}:${c.fight === null}`).sort(), { timeout: 30_000 })
    .toEqual(["2:true", "2:true"]);
  const [a, b] = await copies(ann.page, [ann.id, bo.id]);
  expect(a!.seed).toBe(b!.seed);
  expect(JSON.parse(a!.members).run).toBe(JSON.parse(b!.members).run);

  // Back to the Battle Tower: each in the floor room, floor 1 won, the party's way up.
  for (const p of [ann.page, bo.page]) {
    await p.getByRole("button", { name: "Back to the Battle Tower" }).click();
    await expect.poll(async () => (await floorNow(p))?.mode ?? null, { timeout: 60_000 }).toBe("won");
  }

  // Bo goes on alone: down to the clerk, Leave party, "Alone: floor 2": his copy, played on by himself.
  const down = await tapRoom(bo.page, "pass", "Way down", "front");
  await down.getByRole("button", { name: "Down to the lobby" }).click();
  await expect(room(bo.page)).not.toHaveAttribute("data-part", "top", { timeout: 20_000 });
  const boDesk = await tapRoom(bo.page, "keeper", "Clerk");
  await boDesk.getByRole("button", { name: "Leave party" }).click();
  const alone = boDesk.getByRole("button", { name: "Alone: floor 2" });
  await expect(alone).toBeEnabled({ timeout: 20_000 });
  await alone.click();
  await expect.poll(async () => (await floorNow(bo.page))?.floor ?? null, { timeout: 60_000 }).toBe(2);
  await expect.poll(() => phase(bo.page), { timeout: 120_000 }).toBe("play");
  await expect(bo.page.locator(".tw-strip, .tw-col-title").first()).toContainText("Floor 2");
  const mine = (await copies(bo.page, [bo.id]))[0]!;
  expect(JSON.parse(mine.members).alone).toBe(true);
  expect(JSON.parse(mine.fight!).lobby).toBeUndefined();
  // (Ann's copy didn't move: still floor 2, nothing under way.)
  expect((await copies(ann.page, [ann.id]))[0]).toMatchObject({ floor: 2, fight: null });
});

/** (The layout watch, Dec 24: with one player gone the room stood for 26 s with no words, and Back did nothing.) */
test("a party floor waiting for someone who's gone: the room says who after a moment, and Back leaves for the clerk at once", async ({ browser }) => {
  test.setTimeout(5 * 60_000);
  const ann = await player(browser, "Ann Tower");
  const bo = await player(browser, "Bartholomew Kin");
  await befriend(ann, bo);
  await intoTower(ann.page);
  const clerk = await tapRoom(ann.page, "keeper", "Clerk");
  await clerk.getByRole("group", { name: "How to climb" }).getByRole("button", { name: "Invite friends" }).click({ timeout: 20_000 });
  const sheet = ann.page.getByRole("dialog", { name: "Invite friends" });
  await sheet.locator(".fr-row", { hasText: "Bartholomew Kin" }).getByRole("button", { name: "Invite" }).click();
  await sheet.getByRole("button", { name: "Close" }).click();
  await bo.page.locator(".fr-toast").getByRole("button", { name: "Accept" }).click(NEWS);
  await expect(room(bo.page)).toHaveAttribute("data-ready", "1", { timeout: 60_000 });
  await (await tapRoom(bo.page, "keeper", "Clerk")).getByRole("button", { name: "READY", exact: true }).click({ timeout: 20_000 });
  await clerk.getByRole("button", { name: "Start together", exact: true }).click({ timeout: 20_000 });
  await expect.poll(async () => (await floorNow(ann.page))?.floor ?? null, { timeout: 60_000 }).toBe(1);
  await bo.page.context().close();
  await expect.poll(() => phase(ann.page), { timeout: 30_000 }).toBe("lobby");
  const line = ann.page.locator(".tw-room-wait");
  const lives = ann.page.locator(".tw-room-lives");
  const before = await lives.boundingBox();
  await expect(line).toHaveText("Waiting for Bartholomew Kin.", { timeout: 6000 });
  expect(await lives.boundingBox(), "nothing moves for the line").toEqual(before);
  await still(ann.page, "party-waits");
  // (A phone's Back; a computer's town has none: the way down's card.)
  if (test.info().project.name === "phone") await ann.page.locator(".town-back").click();
  else await (await tapRoom(ann.page, "pass", "Way down", "front")).getByRole("button", { name: "Down to the lobby" }).click();
  await expect(room(ann.page)).not.toHaveAttribute("data-part", "top", { timeout: 8000 });
  await expect(room(ann.page)).toHaveAttribute("data-ready", "1");
  expect(new URL(ann.page.url()).pathname, "out of the floor's match").toBe("/town");
  // (Still in her party, at the clerk.)
  await expect((await tapRoom(ann.page, "keeper", "Clerk")).locator(".tw-seat:not(.free)").first()).toContainText("Ann Tower", { timeout: 20_000 });
  await still(ann.page, "party-waits-left");
});

/** This page's account an admin (the server's list) and the page loaded again on home, so the app knows it. */
async function admin(p: { page: Page }) {
  await asServerAdmin(p.page);
  await p.page.goto("/?nolanding&debug");
  await expect(p.page.getByRole("button", { name: "PLAY", exact: true })).toBeVisible();
}
/** The floor's match begun for everyone, the admin's 🏆 pressed and every page's pick in: the floor won. */
async function winFloor(pages: Page[], adminPage: Page, floor: number) {
  // (Each page through its floor room into the match: the strip names the floor. Read in the match, as a page can pass the room while
  // another is still being waited on.)
  for (const p of pages) await expect.poll(() => phase(p), { timeout: 120_000 }).toBe("play");
  for (const p of pages) await expect(p.locator(".tw-strip, .tw-col-title").first()).toContainText(`Floor ${floor}`);
  await adminPage.getByRole("button", { name: "Win this match (testing)" }).click();
  await expect(adminPage.getByRole("button", { name: "Your next move wins this match (testing)" })).toBeDisabled({ timeout: 20_000 });
  // (A move the board takes now, read from it, the same for every page. A floor's bosses are dealt at random, and Big Boy's snack takes
  // the crowd's d2 or e2 pawn before move 1, so a fixed e2e4 was illegal on half his floors: the server refused it, each page showed its
  // own pick in, and the floor waited out the team's clock. Dec 4, docs/decisions/2026-12-04-tower-party-pick.md.)
  const s = await adminPage.evaluate(() => {
    const m = (window as any).match;
    return { fen: m.phase.board.fen as string, allowed: (m.boss?.powers?.allowed ?? null) as string[] | null };
  });
  const move = pickMove(s.fen, { allowed: s.allowed });
  for (const p of pages) await submitMove(p, move, s.fen);
  for (const p of pages) await expect(p.locator('[data-tower-result="won"][data-tower-party]')).toBeVisible({ timeout: 120_000 });
}
/** An account's tower runs as stored (Dec 4: their squad mark too). */
const climbs = (page: Page, id: string) => localSql<{ kind: string; floor: number; squad: number; members: string | null; fight: string | null }>(page, "SELECT kind, floor, squad, members, fight FROM tower_runs WHERE user_id = ? AND status = 'open' ORDER BY kind", id);

test("an admin and two bots climb floor 1 (Eric, Nov 28: \"can I already queue up with bots\"): Add a bot in the clerk's seats, START, the floor won; the admin's copy on floor 2, none for the bots", async ({ browser }) => {
  test.setTimeout(6 * 60_000);
  const eric = await player(browser, "Eric Tower");
  await admin(eric);
  await intoTower(eric.page, `&champion=${SILLY[0]!.id}`);
  const clerk = await tapRoom(eric.page, "keeper", "Clerk");
  // (Add a bot is the first free seat, an admin's only: the party made with the first one, each bot ready in its seat.)
  for (const n of [2, 3]) {
    await clerk.getByRole("button", { name: "Add a bot" }).click();
    await expect(clerk.locator(".tw-seat:not(.free)")).toHaveCount(n, { timeout: 20_000 });
  }
  await expect(clerk.locator(".tw-seat:not(.free) [aria-label='ready']")).toHaveCount(2);
  await expect(clerk.locator(".tw-plan")).toContainText("A new climb from floor 1", { timeout: 20_000 });
  await still(eric.page, "admin-two-bots");
  const start = clerk.getByRole("button", { name: "Start together", exact: true });
  await expect(start).toBeEnabled({ timeout: 20_000 });
  await start.click();
  // (The bots walk in after him to their marks: two mates in the floor room.)
  await expect.poll(async () => (await floorNow(eric.page))?.mates ?? null, { timeout: 60_000 }).toBe(2);
  // (Each silly champion's subtitles fit on a party's floor, at every size: e2e/silly-fit.spec.ts, the other battles.)
  await expect.poll(() => phase(eric.page), { timeout: 120_000 }).toBe("play");
  await sillyFits(eric.page, SILLY[0]!, "a tower party");
  // (Its end page names a crate the floor paid, where the ticket piles were: the server's word stood in, as only floors 25 and up pay one.)
  await eric.page.route("**/api/tower/shop", async (r) => {
    const res = await r.fetch();
    await r.fulfill({ response: res, json: { ...(await res.json()), crate: { floor: 1, id: "winter-1" } } });
  });
  await winFloor([eric.page], eric.page, 1);
  await expect(eric.page.getByTestId("tower-crate")).toHaveText("+1 Winter Crate", { timeout: 60_000 });
  await expect(eric.page.getByTestId("ticket-stack")).toHaveAttribute("data-tix", "done");
  // (The room wrote his copy alone: floor 2; a bot holds none.)
  await expect.poll(async () => (await climbs(eric.page, eric.id)).map((c) => `${c.kind}:${c.floor}:${c.fight === null}`), { timeout: 30_000 }).toEqual(["party:2:true"]);
  expect(JSON.parse((await climbs(eric.page, eric.id))[0]!.members!).uids).toEqual([eric.id]);
});

/** You and three bots on floor 1, `boss` on it, in the battle. */
async function fourOnFloor(browser: Browser, boss: string): Promise<Page> {
  const eric = await player(browser, "Eric Tower");
  // (The ninja by them, kept on this device: his words are checked at the end.)
  await eric.page.addInitScript(() => localStorage.setItem("hunchess.test.champion", "ninja"));
  await admin(eric);
  const { page } = eric;
  // (His floor dealt in the local database: a floor's boss is random.)
  expect(await page.evaluate(() => fetch("/api/tower/run", { method: "POST", body: "{}", headers: { "content-type": "application/json" } }).then((r) => r.ok))).toBe(true);
  await localSql(page, "UPDATE tower_runs SET met = ? WHERE user_id = ? AND status = 'open'", JSON.stringify({ floors: [[boss]], deck: [], decks: 1 }), eric.id);
  await intoTower(page);
  const clerk = await tapRoom(page, "keeper", "Clerk");
  for (const n of [2, 3, 4]) {
    await clerk.getByRole("button", { name: "Add a bot" }).click();
    await expect(clerk.locator(".tw-seat:not(.free)")).toHaveCount(n, { timeout: 20_000 });
  }
  await clerk.getByRole("button", { name: "Start together", exact: true }).click({ timeout: 20_000 });
  await expect.poll(() => phase(page), { timeout: 120_000 }).toBe("play");
  return page;
}

/** The layout audit's 73 (Dec 23): his pump's taller bar and a board of 536 px left the crowd's list one player of four, and the chat no whole line. */
test("a party of four on Babur's floor in a computer window under 1100 px: his board the size every other boss's is, the crowd's four and the chat whole in the row under it", async ({ browser }) => {
  test.skip(test.info().project.name !== "desktop", "a computer window's layout");
  test.setTimeout(4 * 60_000);
  const page = await fourOnFloor(browser, "tiger");
  // (The board's size with any other boss in his place, measured Dec 22 and 23.)
  for (const [width, height, size] of [[900, 700, 400], [1024, 768, 464], [1098, 800, 496]] as const) {
    await page.setViewportSize({ width, height });
    await expect(async () => {
      const b = await page.evaluate(() => {
        const r = (s: string) => document.querySelector(s)!.getBoundingClientRect();
        const list = r(".under-board .mini-tower-body");
        return {
          boss: document.querySelector(".tg-pump-slot")?.getAttribute("data-place"),
          board: r(".hb-board").width,
          bar: r(".boss-bar").height,
          whole: [...document.querySelectorAll(".under-board .tower-rows .t-name-text")].filter((e) => e.getBoundingClientRect().bottom <= list.bottom + 1).length,
          chat: r(".under-board > .qchat").height,
          foot: r(".under-board").bottom,
          scroll: document.documentElement.scrollHeight - innerHeight,
        };
      });
      const at = `${width} x ${height}: ${JSON.stringify(b)}`;
      expect(b.boss, `his pump in the bar: ${at}`).toBe("tall");
      expect(b.board, `his board: ${at}`).toBe(size);
      expect(b.whole, `players whole in the list: ${at}`).toBeGreaterThanOrEqual(4);
      expect(b.chat, `the chat's height: ${at}`).toBeGreaterThanOrEqual(130);
      expect(b.foot, `inside the window: ${at}`).toBeLessThanOrEqual(height);
      expect(b.scroll, at).toBeLessThanOrEqual(0);
    }).toPass({ timeout: 4_000 });
    await still(page, `babur-${width}`);
  }
  // The champion's words cover no teammate nor their check (Dec 30: the ninja, shorter than the pawns by him, had his beside him, over two).
  for (const [width, height] of [[1366, 768], [900, 700]] as const) {
    await page.setViewportSize({ width, height });
    await page.waitForTimeout(500);
    await page.evaluate((k) => (window as any).__kingSay("intro", k), `words-${width}`);
    await wordsClear(page, `${width}`, 3);
    await still(page, `ninja-words-${width}`);
  }
});

/** The champion's words, up now, over no teammate nor their check, for a second. */
async function wordsClear(page: Page, at: string, mates: number) {
  await expect(page.locator(".gk-bubble:not(.leaving)").first()).toBeVisible({ timeout: 5000 });
  for (let i = 0; i < 6; i++) {
    const covered = await page.evaluate(() => {
      // (Half a pixel is a touch, as the game's own `hits` counts it: a slow teammate's Kick, 8 px taller, came 0.14 px under his words, Jan 1.)
      // (From half its opacity, as the Hidden Boss's watch counts a pop-in: its first step, 6 px low, is all but unseen.)
      const e = document.querySelector(".gk-bubble:not(.leaving)");
      const b = e && Number(getComputedStyle(e).opacity) > 0.5 ? e.getBoundingClientRect() : null;
      const by = [...document.querySelectorAll(".dk-mate-art, .dk-mate-state")].map((e) => e.getBoundingClientRect()).filter((m) => m.width > 0);
      return { mates: by.length, over: b ? by.filter((m) => b.left < m.right - 0.5 && m.left < b.right - 0.5 && b.top < m.bottom - 0.5 && m.top < b.bottom - 0.5).map((m) => `${Math.round(b.bottom)} over ${Math.round(m.top)}`) : [], seen: !!b };
    });
    expect(covered.mates).toBeGreaterThanOrEqual(mates);
    expect(covered.over, `${at}: teammates under the ninja's words`).toEqual([]);
    expect(covered.seen || i < 5, `${at}: his words seen`).toBe(true);
    await page.waitForTimeout(150);
  }
}

test("a sideways tablet, a party of three: the ninja's longest words over no teammate (Dec 30: its letters are bigger there, and three rows are 1 px too tall between the chat and their checks) @phone-only", async ({ browser }) => {
  test.setTimeout(180_000);
  const { page, start } = await atClerk(browser, "Ann Words", true, (p) => p.addInitScript(() => localStorage.setItem("hunchess.test.champion", "ninja")));
  await start("Start together");
  await expect.poll(() => phase(page), { timeout: 120_000 }).toBe("play");
  const cdp = await page.context().newCDPSession(page);
  await page.setViewportSize({ width: 1024, height: 768 });
  await cdp.send("Emulation.setDeviceMetricsOverride", { width: 1024, height: 768, deviceScaleFactor: 1, mobile: true, screenWidth: 1024, screenHeight: 768 });
  await expect(page.locator("html.tablet-across")).toBeAttached();
  // (A line at this size first, as his opening one is in a battle: the long one starts mid-swing, and is placed by his head as he last stood.)
  await page.evaluate(() => (window as any).__kingSay("intro", "words-first"));
  await expect(page.locator(".gk-bubble").first()).toBeVisible({ timeout: 5000 });
  await expect(page.locator(".gk-bubble")).toHaveCount(0, { timeout: 20_000 });
  // (With Kick over both, as they're slow to pick (party-pawns.ts), 8 px taller than the dots: the least room there is.)
  await page.evaluate(() => {
    const m = (window as any).match;
    m.partyKick ??= () => {};
    m.livePicks = () => [{ playerId: m.myId, move: "a2a3", at: Date.now() - 61_000 }];
  });
  await expect(page.locator(".dk-kick:not(.off)")).toHaveCount(2, { timeout: 20_000 });
  await page.evaluate(() => {
    const real = Math.random;
    for (let i = 0; i < 24; i++) {
      Math.random = () => ((i % 12) + 0.5) / 12;
      if (((window as any).__kingSay("fullMoon", `long-${i}`) ?? "").length > 50) break;
    }
    Math.random = real;
  });
  await wordsClear(page, "a sideways tablet", 2);
  await still(page, "ninja-words-tablet-across");
});

/** Dec 30: the marks lay on the hats, your pawn on a teammate, and Kick over the list or a weapon, or under a small phone's screen. */
test("a party of four's pawns at every key size (Dec 30): each mark and Kick over its pawn's hat, clear of every figure, button and panel, on the screen; your pawn and the God King's words clear of your teammates; your pawn and the boss at their own sizes", async ({ browser }) => {
  test.skip(test.info().project.name !== "desktop", "one page, put at each key size");
  test.setTimeout(4 * 60_000);
  const page = await fourOnFloor(browser, "smudgy");
  // (The sizes a party of four had before its marks moved: nothing shrinks to make room for them.)
  const [phone, narrow, wide] = [[68, 99.1], [92, 84], [92, 168]] as const;
  const sizes = { "small phone": phone, phone, "big phone": phone, tablet: phone, "tablet across": narrow, "small window": narrow, laptop: wide, desktop: wide };
  await partyPawnsClear(page, 3, { still: (width) => still(page, `party-pawns-${width}`), sizes });
});

test("friends in your solo climb (Eric, Dec 4): floor 3 with a friend stays solo; at floor 11 the heads-up, until said yes once; the climb then squad; the profile's line", { tag: "@phone-only" }, async ({ browser }) => {
  test.setTimeout(10 * 60_000);
  const ann = await player(browser, "Ann Climber");
  const bo = await player(browser, "Bo Climber");
  await befriend(ann, bo);
  await admin(ann);
  const jump = async (floor: number) => expect((await ann.page.request.post("/api/tower/admin/floor", { data: { floor } })).status()).toBe(200);
  await jump(3);
  await intoTower(ann.page);
  let clerk = await tapRoom(ann.page, "keeper", "Clerk");
  const ways = () => clerk.getByRole("group", { name: "How to climb" });
  const headsUp = ann.page.getByRole("alertdialog");
  await expect(clerk.getByRole("button", { name: "Continue: floor 3" })).toBeEnabled({ timeout: 20_000 });
  // Floor 3: Invite friends opens the friends pop-up at once, no heads-up.
  const inviteBo = async () => {
    const sheet = ann.page.getByRole("dialog", { name: "Invite friends" });
    await sheet.locator(".fr-row", { hasText: "Bo Climber" }).getByRole("button", { name: "Invite" }).click();
    await sheet.getByRole("button", { name: "Close" }).click();
    await expect(sheet).toBeHidden();
  };
  await ways().getByRole("button", { name: "Invite friends" }).click();
  await expect(ann.page.getByRole("dialog", { name: "Invite friends" })).toBeVisible();
  await expect(headsUp).toHaveCount(0);
  await inviteBo();
  // Bo's Accept: the plan is Ann's climb.
  const boJoins = async () => {
    const toast = bo.page.locator(".fr-toast");
    await expect(toast).toContainText("Ann Climber invited you", NEWS);
    await toast.getByRole("button", { name: "Accept" }).click();
    await expect(room(bo.page)).toHaveAttribute("data-room", "tower", { timeout: 60_000 });
    await expect(room(bo.page)).toHaveAttribute("data-ready", "1", { timeout: 20_000 });
    const card = await tapRoom(bo.page, "keeper", "Clerk");
    return card;
  };
  let boClerk = await boJoins();
  await expect(boClerk.locator(".tw-plan")).toContainText("You're joining Ann Climber's climb: floor 3.", { timeout: 20_000 });
  await boClerk.getByRole("button", { name: "READY", exact: true }).click();
  await expect(clerk.locator(".tw-plan")).toContainText("Your climb goes on: floor 3.", { timeout: 20_000 });
  await clerk.getByRole("button", { name: "Start together", exact: true }).click();
  await winFloor([ann.page, bo.page], ann.page, 3);
  // (The room wrote Ann's solo climb alone: floor 4, still solo; nobody holds a party copy.)
  await expect.poll(async () => (await climbs(ann.page, ann.id)).map((c) => `${c.kind}:${c.floor}:${c.squad}`), { timeout: 30_000 }).toEqual(["solo:4:0"]);
  expect(await climbs(bo.page, bo.id)).toEqual([]);

  // Both back down to the clerk and out of the party; Ann's climb set to floor 11 (an admin's jump).
  for (const p of [ann.page, bo.page]) {
    await p.getByRole("button", { name: "Back to the Battle Tower" }).click();
    await expect.poll(async () => (await floorNow(p))?.mode ?? null, { timeout: 60_000 }).toBe("won");
    const down = await tapRoom(p, "pass", "Way down", "front");
    await down.getByRole("button", { name: "Down to the lobby" }).click();
    await expect(room(p)).not.toHaveAttribute("data-part", "top", { timeout: 20_000 });
  }
  boClerk = await tapRoom(bo.page, "keeper", "Clerk");
  await boClerk.getByRole("button", { name: "Leave party" }).click();
  // (Bo home again, where a friend's invite shows.)
  await bo.page.goto("/?nolanding&debug");
  await expect(bo.page.getByRole("button", { name: "PLAY", exact: true })).toBeVisible();
  await jump(11);
  clerk = await tapRoom(ann.page, "keeper", "Clerk");
  await clerk.getByRole("button", { name: "Leave party" }).click();
  await expect(clerk.getByRole("button", { name: "Continue: floor 11" })).toBeEnabled({ timeout: 20_000 });

  // Floor 11: the heads-up first. Cancel: nothing happens. Again: the heads-up again; Invite anyway: the friends pop-up.
  await ways().getByRole("button", { name: "Invite friends" }).click();
  await expect(headsUp).toContainText("Heads up: Playing with others after floor 10 turns this climb into a squad climb. It will count for your squad best instead of your solo best.");
  await expect(headsUp.getByRole("checkbox", { name: "Don't show this again" })).not.toBeChecked();
  await still(ann.page, "squad-heads-up");
  await headsUp.getByRole("button", { name: "Cancel" }).click();
  await expect(headsUp).toHaveCount(0);
  await expect(ann.page.getByRole("dialog", { name: "Invite friends" })).toHaveCount(0);
  await expect(ways().getByRole("button", { name: "Solo" })).toHaveAttribute("aria-pressed", "true");
  await ways().getByRole("button", { name: "Invite friends" }).click();
  await headsUp.getByRole("button", { name: "Invite anyway" }).click();
  await inviteBo();
  boClerk = await boJoins();
  await expect(boClerk.locator(".tw-plan")).toHaveText("You're joining Ann Climber's climb: floor 11.", { timeout: 20_000 });
  await boClerk.getByRole("button", { name: "READY", exact: true }).click();
  await expect(clerk.locator(".tw-plan")).toContainText("Your climb goes on: floor 11. Playing it together makes it a squad climb.", { timeout: 20_000 });
  // (Ann's START: no second heads-up for this climb; the server marks it squad as the floor begins.)
  await clerk.getByRole("button", { name: "Start together", exact: true }).click();
  await expect(headsUp).toHaveCount(0);
  await expect.poll(async () => (await climbs(ann.page, ann.id)).map((c) => `${c.kind}:${c.floor}:${c.squad}`), { timeout: 60_000 }).toEqual(["solo:11:1"]);
  expect(((await (await ann.page.request.get("/api/tower")).json()) as { runs: { solo: { squad: boolean } } }).runs.solo.squad).toBe(true);

  // Her profile, as anyone sees it: her climb's floors 1 to 10 count for the squad best now, none for the solo best.
  const cy = await player(browser, "Cy Looks");
  await cy.page.goto(`/profile/${ann.id}?nolanding`);
  await expect(cy.page.locator(".pp-tower")).toHaveAttribute("aria-label", "Battle Tower: best solo floor — · best squad floor 10", { timeout: 20_000 });
  await expect(cy.page.locator(".pp-tower")).toContainText("Battle Tower: best solo floor —");
  await expect(cy.page.locator(".pp-tower")).toContainText("Best squad floor 10");
});

test("the clerk's card: its three ways and the open parties always there; Open your own party's line in the town's chat, whose Go to the tower brings a player to the clerk, who joins from the list; the friends pop-up", { tag: "@phone-only" }, async ({ browser }) => {
  test.setTimeout(4 * 60_000);
  const ann = await player(browser, "Ann Open");
  const bo = await player(browser, "Bo Open");
  await befriend(ann, bo);
  const chat = `tp-${test.info().project.name}-${Date.now().toString(36)}`;
  await intoTower(ann.page, `&townroom=${chat}`);
  const clerk = await tapRoom(ann.page, "keeper", "Clerk");
  const ways = clerk.getByRole("group", { name: "How to climb" });
  for (const name of ["Solo", "Invite friends", "Open your own party"]) await expect(ways.getByRole("button", { name })).toBeVisible();
  await expect(ways.getByRole("button", { name: "Open your own party" })).toBeEnabled({ timeout: 20_000 });
  // (The open parties: none yet, said so in its box (Eric, Nov 20).)
  const opens = (card: typeof clerk) => card.getByRole("group", { name: "Open parties" });
  await expect(opens(clerk)).toContainText("No open parties right now.", { timeout: 20_000 });
  await still(ann.page, "clerk-three-ways");
  // Open your own party: a party, and its line in the town's chat with "Go to the tower"; on the list, hers, "Joined" (greyed).
  await ways.getByRole("button", { name: "Open your own party" }).click();
  await expect(ways.getByRole("button", { name: "Open your own party" })).toHaveAttribute("aria-pressed", "true", { timeout: 20_000 });
  const line = (p: Page) => p.locator(".tc-line", { hasText: "Ann Open is looking for 3 more to climb the Battle Tower" });
  await expect(line(ann.page)).toBeVisible({ timeout: 30_000 });
  await expect(opens(clerk).getByRole("button", { name: "Joined Ann Open's party" })).toBeDisabled({ timeout: 20_000 });
  // Bo on the street (the same chat): the line's "Go to the tower" (its press never opens typing: Eric's exception, Nov 20) walks him
  // into the tower, by the clerk (his card closed until he taps him: Dec 9, tap only); he joins Ann's from the list.
  await bo.page.goto(`/town?debug&pace=quick&sky=day&townroom=${chat}`);
  await expect(bo.page.locator("canvas.town-canvas")).toHaveAttribute("data-ready", "1", { timeout: 40_000 });
  await line(bo.page).getByRole("button", { name: "Go to the tower" }).click();
  await expect(bo.page.locator(".tc-form")).toHaveAttribute("data-open", "0");
  await expect(room(bo.page)).toHaveAttribute("data-room", "tower", { timeout: 60_000 });
  await expect(room(bo.page)).toHaveAttribute("data-ready", "1", { timeout: 30_000 });
  await bo.page.waitForTimeout(800);
  await expect(bo.page.getByRole("dialog", { name: "Clerk", exact: true })).toBeHidden();
  const boClerk = await tapRoom(bo.page, "keeper", "Clerk");
  const row = opens(boClerk).locator(".tw-open-row", { hasText: "Ann Open" });
  await expect(row).toContainText("1/4", { timeout: 20_000 });
  await row.getByRole("button", { name: "Join Ann Open's party" }).click();
  await expect(boClerk.locator(".tw-seat:not(.free)")).toHaveCount(2, { timeout: 20_000 });
  await expect(row.getByRole("button", { name: "Joined Ann Open's party" })).toBeDisabled({ timeout: 20_000 });
  await still(bo.page, "clerk-open-parties");
  await expect(clerk.locator(".tw-seat:not(.free)")).toHaveCount(2, { timeout: 20_000 });
  await expect(clerk.locator(".tw-plan")).toContainText("A new climb from floor 1", { timeout: 20_000 });
  // (The plan line's three lines hold its longest words, the leader's in a party of four (with its lives, #839) and the longest refusals,
  // with room for a wider font, so nothing under it moves (the delta review of #835, finding 3); the open parties' box holds three rows with no scroll (finding
  // 5). Measured on copies beside the real ones, in their font and width: the card's own stay as they are.)
  await expect(opens(clerk).locator(".tw-open-row").first()).toBeVisible({ timeout: 20_000 });
  const four = ["a", "b", "c", "d"].map((id) => ({ id, floor: 99 }));
  const longest = [
    planWaiting(planWords({ kind: "continue", floor: 98, back: four }, "a", say).line, 3, say),
    planWaiting(planWords({ kind: "new", ends: four }, "a", say).line, 3, say),
    planWaiting(planWords({ kind: "continue", floor: 98, back: four }, "e", say).line, 3, say),
    // (With the climb's lives once one is spent (Nov 20): none left is the longest.)
    planWaiting(planWords({ kind: "continue", floor: 98, back: four, lives: 0 }, "a", say).line, 3, say),
    planWaiting(planWords({ kind: "continue", floor: 98, back: four, lives: 0 }, "e", say).line, 3, say),
    // (A host's solo climb (Dec 4): the host's own words while three aren't ready, and a friend's with the longest name.)
    planWaiting(planWords({ kind: "host", host: "a", name: "W".repeat(16), floor: 98, lives: 0, turns: true }, "a", say).line, 3, say),
    planWords({ kind: "host", host: "a", name: "W".repeat(16), floor: 98, lives: 0, turns: true }, "e", say).line,
    TOWER_PARTY_LINES.needTwo,
    TOWER_PARTY_LINES.openWait(60_000),
    `${"W".repeat(16)}'s account has been deleted. Kick them to climb on.`,
    BANNED_LINE,
    pausedLine("raid"),
  ];
  const fit = await ann.page.evaluate((texts) => {
    const copyOf = (sel: string) => {
      const el = document.querySelector(sel) as HTMLElement;
      const c = el.cloneNode(true) as HTMLElement;
      // (92% of its width: an iPhone's font runs wider than headless Chrome's.)
      c.style.cssText = `position:absolute;visibility:hidden;left:0;top:0;width:${(parseFloat(getComputedStyle(el).width) * 0.92).toFixed(1)}px`;
      el.parentElement!.appendChild(c);
      return { el, c };
    };
    const plan = copyOf(".tw-plan");
    const lines = texts.map((t) => {
      plan.c.textContent = t;
      return { t, over: plan.c.scrollHeight - plan.c.clientHeight };
    });
    const tall = { real: plan.el.getBoundingClientRect().height, copy: plan.c.getBoundingClientRect().height, line: parseFloat(getComputedStyle(plan.el).lineHeight) };
    plan.c.remove();
    const list = copyOf(".tw-open-list");
    const row = list.c.querySelector(".tw-open-row")!;
    list.c.replaceChildren(row, row.cloneNode(true), row.cloneNode(true));
    const three = list.c.scrollHeight - list.c.clientHeight;
    list.c.remove();
    return { lines, tall, three };
  }, longest);
  for (const l of fit.lines) expect(l.over, l.t).toBeLessThanOrEqual(0);
  expect(fit.tall.real).toBeCloseTo(3 * fit.tall.line, 0);
  expect(fit.tall.copy).toBeCloseTo(fit.tall.real, 0);
  expect(fit.three).toBeLessThanOrEqual(0);
  // The friends pop-up (its slide-in done).
  await ways.getByRole("button", { name: "Invite friends" }).click();
  const sheet = ann.page.getByRole("dialog", { name: "Invite friends" });
  await expect(sheet.locator(".fr-row", { hasText: "Bo Open" }).getByRole("button", { name: "In party" })).toBeDisabled({ timeout: 20_000 });
  await ann.page.waitForTimeout(400);
  await still(ann.page, "friends-popup");
});

test("kicked from a party, and invited back after it (Dec 30: neither said a word, in the tower with its clerk's card shut): told both times @phone-only", async ({ browser }) => {
  test.setTimeout(180_000);
  const ann = await player(browser, "Ann Kicks");
  const bo = await player(browser, "Bo Kicked");
  await befriend(ann, bo);
  await intoTower(ann.page);
  const clerk = await tapRoom(ann.page, "keeper", "Clerk");
  const invite = async () => {
    await clerk.getByRole("button", { name: "Invite friends" }).click({ timeout: 20_000 });
    const sheet = ann.page.getByRole("dialog", { name: "Invite friends" });
    await sheet.locator(".fr-row", { hasText: "Bo Kicked" }).getByRole("button", { name: "Invite" }).click();
    await sheet.getByRole("button", { name: "Close" }).click();
    await bo.page.locator(".fr-toast").getByRole("button", { name: "Accept" }).click(NEWS);
  };
  await invite();
  await expect(clerk.locator(".tw-seat:not(.free)")).toHaveCount(2, { timeout: 30_000 });
  await expect(room(bo.page)).toHaveAttribute("data-ready", "1", { timeout: 60_000 });
  await clerk.getByRole("button", { name: /^Kick/ }).click();
  await ann.page.getByRole("alertdialog").getByRole("button", { name: "Kick" }).click();
  const told = bo.page.getByText("You were removed from the party.");
  await expect(told).toBeVisible({ timeout: 15_000 });
  await bo.page.getByRole("button", { name: "OK", exact: true }).click();
  await expect(told).toBeHidden();
  await invite();
  await expect(told).toBeVisible({ timeout: 15_000 });
  await expect(clerk.locator(".tw-seat:not(.free)")).toHaveCount(1);
});

for (const [moves, how, asked, told, unanswered] of [
  [0, "away", /Leaving is free before your 2nd move/, "You were away too long, so you left the floor."],
  [2, "away", /it costs a life/, "You were away too long, so you left the floor and lost a life."],
  [0, "kicked", /Leaving is free before your 2nd move/, "You were removed from the party."],
  [2, "kicked", /it costs a life/, "You were kicked and lost a life."],
  [0, "kicked", /Leaving is free before your 2nd move/, "You were removed from the party.", true],
] as const)
  test(`a party's floor left after ${moves} moves, ${how} (Dec 30: Resign said a loss at once, and away too long said nothing in the tower; Dec 31: a kick never said the life it cost): Resign says what it costs, and so does the note back in the tower${unanswered ? ", your climb's read never answered too" : " @phone-only"}`, async ({ browser }) => {
    test.setTimeout(180_000);
    let gone: () => void = () => undefined;
    const { page, start } = await atClerk(browser, "Ann Away", true, (p) =>
      p.routeWebSocket(/\/api\/lobby\/[^/]+\/ws/, (ws) => {
        const server = ws.connectToServer();
        let off = false;
        server.onMessage((m) => void (off || ws.send(m)));
        gone = () => ((off = true), server.send(JSON.stringify({ t: "resign" })), ws.send(JSON.stringify(how === "kicked" ? { t: "resigned", how, result: null, now: Date.now() } : { t: "error", message: "", left: { how, result: null }, now: Date.now() })));
      }),
    );
    await start("Start together");
    await expect.poll(() => phase(page), { timeout: 90_000 }).toBe("play");
    const played = () => page.evaluate(() => (window as any).match.boss?.crowdMoves ?? 0);
    while ((await played()) < moves) {
      const s = await page.evaluate(() => { const m = (window as any).match; return m.phase.kind === "play" ? { fen: m.phase.board.fen as string, at: m.boss?.crowdMoves ?? 0 } : null; });
      if (s && / w /.test(s.fen)) await submitMove(page, pickMove(s.fen), s.fen);
      await page.waitForTimeout(1000);
    }
    await expect.poll(() => phase(page), { timeout: 60_000 }).toBe("play");
    await page.getByRole("button", { name: "Match options" }).first().click();
    await page.getByRole("dialog", { name: "Match options" }).getByRole("button", { name: "Resign", exact: true }).click();
    const ask = page.getByRole("alertdialog");
    await expect(ask).toContainText(asked);
    await ask.getByRole("button", { name: "Cancel" }).click();
    // (Every word the note says, from its first frame: never one line and then another.)
    await page.evaluate(() => {
      const said = ((window as any).__said = new Set<string>());
      new MutationObserver(() => { const e = document.querySelector(".hb-note-text"); if (e) said.add(e.textContent!); }).observe(document.body, { childList: true, subtree: true, characterData: true });
    });
    if (unanswered) await page.route((u) => u.pathname === "/api/tower", () => undefined);
    gone();
    await expect(page.getByText(told, { exact: true })).toBeVisible({ timeout: 40_000 });
    await expect(page).toHaveURL(/\/town/);
    expect(await page.evaluate(() => [...(window as any).__said])).toEqual([told]);
    if (how !== "kicked" || unanswered) return;
    // (As many rows as without the life, in each language at each key size: every line measured in one call a size. Jan 1: a call a line, 96 in
    // all, took a slow runner past the test's time.)
    const lines = ["en", "es", "pt-BR", "fr", "de", "ru"].map((l) => {
      const w = JSON.parse(readFileSync(new URL(`../packages/app/src/i18n/notices/${l}.json`, import.meta.url), "utf8"));
      return [w["notices.kickedFloorLife"], w["notices.leftKicked"]] as [string, string];
    });
    for (const { width, height } of KEY_SIZES) {
      await page.setViewportSize({ width, height });
      const longer = await page.locator(".hb-note-text").evaluate((e, lines) => {
        const words = e.firstChild!;
        const was = words.nodeValue;
        const rows = (text: string) => {
          words.nodeValue = text;
          const range = document.createRange();
          range.selectNodeContents(e);
          return new Set([...range.getClientRects()].map((r) => Math.round(r.top))).size;
        };
        const over = lines.map(([life, plain]) => ({ life, rows: rows(life), plain: rows(plain) })).filter((l) => !l.rows || l.rows > l.plain);
        words.nodeValue = was;
        return over;
      }, lines);
      expect(longer, `${width}: lines on more rows than without the life`).toEqual([]);
    }
    await page.getByRole("button", { name: "OK", exact: true }).click();
    await expect(page.locator(".hb-note")).toHaveCount(0);
  });

/** An admin on the tower clerk's card, with two bots in their party (`party`). */
test("a party floor's room closed before you got in (Dec 30: you stood in its floor room for good, with no word): down to the lobby, told so, still in your party @phone-only", async ({ browser }) => {
  test.setTimeout(180_000);
  let close: () => void = () => undefined;
  const { page, start } = await atClerk(browser, "Ann Late", true, (p) =>
    p.routeWebSocket(/\/api\/lobby\/[^/]+\/ws/, (ws) => void (close = () => ws.send(JSON.stringify({ t: "closed", reason: "idle", now: Date.now() })))),
  );
  await start("Start together");
  await expect.poll(async () => (await floorNow(page))?.floor ?? null, { timeout: 60_000 }).toBe(1);
  await expect.poll(() => new URL(page.url()).pathname, { timeout: 30_000 }).toMatch(/^\/lobby\//);
  close();
  const note = page.getByText("That lobby has closed.");
  await expect(note).toBeVisible({ timeout: 15_000 });
  await page.getByRole("button", { name: "OK", exact: true }).click();
  await expect(room(page)).not.toHaveAttribute("data-part", "top");
  expect(new URL(page.url()).pathname).toBe("/town");
  await expect((await tapRoom(page, "keeper", "Clerk")).locator(".tw-seat:not(.free)").first()).toContainText("Ann Late", { timeout: 20_000 });
});

async function atClerk(browser: Browser, name: string, party: boolean, first?: (page: Page) => Promise<void>) {
  const ann = await player(browser, name);
  await first?.(ann.page);
  await admin(ann);
  await intoTower(ann.page);
  const clerk = await tapRoom(ann.page, "keeper", "Clerk");
  if (party)
    for (const n of [2, 3]) {
      await clerk.getByRole("button", { name: "Add a bot" }).click();
      await expect(clerk.locator(".tw-seat:not(.free)")).toHaveCount(n, { timeout: 20_000 });
    }
  const start = async (name: "Start" | "Start together") => {
    const b = clerk.getByRole("button", { name, exact: true });
    await expect(b).toBeEnabled({ timeout: 20_000 });
    await b.click();
  };
  return { page: ann.page, start };
}
/** New to the tutorials from here on (the clerk's card, or the party, has held the tower's so far). Answers whether one has opened since. */
async function newToTutorials(page: Page) {
  await page.evaluate(() => {
    localStorage.removeItem("hunchess.tutorials.taken");
    new MutationObserver(() => document.querySelector(".tut-root") && ((window as any).__tutSeen = true)).observe(document.body, { childList: true, subtree: true });
  });
  expect(await page.evaluate(() => fetch("/api/me").then((r) => r.json()).then((p) => p.tutorialsWaiting))).toContain("tower");
  return () => page.evaluate(() => (window as any).__tutSeen ?? false);
}

for (const way of ["Start", "Start together"] as const)
  test(`a new account's tutorial of the tower doesn't open over the walk up to a floor (Dec 23): ${way === "Start" ? "your own climb's Start" : "a party's Start together"} @phone-only`, async ({ browser }) => {
    test.setTimeout(180_000);
    const { page, start } = await atClerk(browser, "Ann Walks", way === "Start together");
    const opened = await newToTutorials(page);
    await start(way);
    await expect.poll(() => phase(page), { timeout: 90_000 }).not.toBeNull();
    expect(await opened()).toBe(false);
  });

test("a floor that can't start asks in the lobby (Dec 23): the tower's tutorial waits for the answer, then opens @phone-only", async ({ browser }) => {
  test.setTimeout(180_000);
  const { page, start } = await atClerk(browser, "Ann Asked", false);
  const opened = await newToTutorials(page);
  await page.route("**/api/tower/floor/start", (r) => r.fulfill({ status: 409, json: { confirm: true } }));
  await start("Start");
  const ask = page.getByRole("alertdialog");
  await expect(ask).toContainText("can't be played", { timeout: 60_000 });
  await expect(room(page)).toHaveAttribute("data-ready", "1", { timeout: 20_000 });
  await page.waitForTimeout(2500);
  expect(await opened()).toBe(false);
  await ask.getByRole("button", { name: "Cancel" }).click();
  await expect(page.locator('.tut-root[data-tutorial="tower"]')).toBeVisible({ timeout: 15_000 });
});

for (const lost of ["the server doesn't answer", "you go out during the walk"] as const)
  test(`a party's floor you never got up to (${lost}): your own Start after it goes up to your own floor (Dec 23) @phone-only`, async ({ browser }) => {
    test.setTimeout(240_000);
    const { page, start } = await atClerk(browser, "Ann Alone", true);
    if (lost === "the server doesn't answer") {
      // (From START on, the tower isn't read until the way up has failed.)
      await page.route("**/api/tower", (r) => r.abort());
      await start("Start together");
      const note = page.getByRole("alertdialog", { name: /Couldn't reach the tower/ });
      await expect(note).toBeVisible({ timeout: 30_000 });
      await page.unroute("**/api/tower");
      await note.getByRole("button", { name: "OK" }).click();
    } else {
      // (The floor is there and the walk begins, his card closed by it: before that, going out is another case, the test below. Back is tapped
      // in the page, the moment the card goes: the walk is over in about a second and a half, and on a slow machine a click from here came 3 s
      // later, up on the floor, where Back leads down to the lobby. CI, Dec 26.)
      await page.evaluate(() => {
        const card = () => document.querySelector('[role="dialog"][aria-label="Clerk"]');
        if (!card()) throw new Error("the clerk's card isn't open");
        const gone = new MutationObserver(() => {
          if (card()) return;
          gone.disconnect();
          document.querySelector<HTMLElement>('button[aria-label="Back"]')!.click();
        });
        gone.observe(document.body, { childList: true, subtree: true });
      });
      await start("Start together");
      await expect(room(page)).toHaveCount(0, { timeout: 20_000 });
      const card = await tapInTown(page, "home", "tower", page.getByRole("dialog", { name: "Battle Tower", exact: true }));
      await card.getByRole("button", { name: "Go in" }).click();
      await expect(room(page)).toHaveAttribute("data-ready", "1", { timeout: 20_000 });
    }
    const clerk = await tapRoom(page, "keeper", "Clerk");
    // (Out during the walk, then in again: back in your party (Dec 30), so you leave it for a climb of your own.)
    if (lost === "you go out during the walk") await clerk.getByRole("button", { name: "Leave party" }).click({ timeout: 20_000 });
    await start("Start");
    await expect.poll(async () => (await floorNow(page))?.mates ?? null, { timeout: 60_000 }).toBe(0);
  });

test("Start together, then Back before the server has answered: the floor comes as you go out, and you go straight into its battle, as from the street (Dec 25) @phone-only", async ({ browser }) => {
  test.setTimeout(180_000);
  let hold = false;
  let answer: () => void = () => undefined;
  const { page, start } = await atClerk(browser, "Ann Quick", true, (p) =>
    p.routeWebSocket(/\/api\/tower\/party\/[^/]+\/ws/, (ws) => {
      const server = ws.connectToServer();
      const held = new Promise<void>((ok) => (answer = ok));
      server.onMessage((m) => (hold && /"placed"/.test(String(m)) ? void held.then(() => ws.send(m)) : ws.send(m)));
    }),
  );
  hold = true;
  await start("Start together");
  await page.getByRole("button", { name: "Back", exact: true }).click();
  answer();
  await expect.poll(() => phase(page), { timeout: 60_000 }).not.toBeNull();
});

test("a party floor's end page: Back to the tower over the chat and inside a computer's window, no word on ranking; the longest chat message whole in a feed that keeps its size, the newest line in view (Dec 24)", async ({ page }) => {
  await page.goto("/?scene=tower-party");
  const back = page.getByRole("button", { name: "Back to the Battle Tower" });
  const feed = page.locator(".qfeed.scroll");
  await expect(feed.locator(".qline")).toHaveCount(2);
  await expect(page.getByText(/^Unranked/)).toHaveCount(0);
  const [b, f] = [(await back.boundingBox())!, (await feed.boundingBox())!];
  expect(b.y + b.height, "the button over the chat").toBeLessThanOrEqual(f.y);
  if (test.info().project.name !== "phone") expect(b.y + b.height, "the button inside the window").toBeLessThanOrEqual(page.viewportSize()!.height);
  const read = await feed.evaluate((el) => {
    const words = el.querySelector(".qline .qline-text")!;
    const range = document.createRange();
    const right = () => (range.selectNodeContents(words), Math.max(...[...range.getClientRects()].map((r) => r.right)));
    const box = el.getBoundingClientRect();
    const whole = words.textContent!.length;
    const rows = () => (range.selectNodeContents(words), new Set([...range.getClientRects()].map((r) => Math.round(r.top))).size);
    const long = { rows: rows(), inside: right() <= box.right, height: el.clientHeight };
    // One word that long: broken, still inside the feed.
    words.firstChild!.nodeValue = "W".repeat(whole);
    const word = { rows: rows(), inside: right() <= box.right, height: el.clientHeight };
    el.querySelector<HTMLElement>(".qline")!.style.display = "none";
    return { whole, long, word, alone: el.clientHeight };
  });
  expect(read.whole, "as long as a message gets").toBe(GLOBAL_CHAT.maxChars);
  expect(read.word.rows, "a long word on more than one row").toBeGreaterThan(1);
  for (const r of [read.long, read.word]) {
    expect(r.inside, "inside the feed").toBe(true);
    expect(r.height, "the feed's height, the long line there or not").toBe(read.alone);
  }
  // More lines than the feed holds: it follows the newest.
  await page.goto("/?scene=tower-party&lines=8");
  await expect(feed.locator(".qline")).toHaveCount(8);
  await expect.poll(() => feed.evaluate((el) => el.lastElementChild!.getBoundingClientRect().bottom - el.getBoundingClientRect().bottom)).toBeLessThanOrEqual(1);
});

test("a party's floor you resigned: no place of anyone's, no Play again or Home (both went to the tower), one way back (Dec 31)", async ({ page }) => {
  await page.goto("/?scene=tower-party&left");
  await expect(page.locator(".results h1")).toHaveText("You resigned");
  await expect(page.locator(".results")).toContainText("You left floor 2");
  await expect(page.getByText(/\bof 3\b/)).toHaveCount(0);
  await expect(page.getByText(/saved with the party's result/)).toHaveCount(0);
  await expect(page.locator(".results .actions").getByRole("button")).toHaveCount(1);
  await expect(page.getByRole("button", { name: "Back to the Battle Tower" })).toBeEnabled();
});
