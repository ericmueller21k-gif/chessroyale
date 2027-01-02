import { statSync } from "node:fs";
import { expect, type Page } from "@playwright/test";
import { SIGN_UP_PROMPT } from "@chessroyale/core";
import { asServerAdmin, asSignedIn, named, pageAccountId, playAsGuest, test } from "./helpers.ts";

/** The soundtrack (/soundtrack; Eric, Dec 30; docs/areas/soundtrack.md): the songs play and download, and one a player hasn't met is never shown. */

// (Until Jan 1, 2027, Santa, the Holiday Dungeon and the six bosses for admins first too: in the game for everyone since.)
const HIDDEN = ["Hidden Boss", "The Stranger"];
const MET = ["Santa", "The Holiday Dungeon", "Timber", "Dash", "Don Dough", "Chandy", "Birdie", "Bramble"];
const player = (page: Page) => page.locator(".st-player audio").evaluate((a: HTMLAudioElement) => ({ src: new URL(a.src).pathname, paused: a.paused, at: a.currentTime, long: a.duration }));

/** The page from Settings' row, as the installed app reaches it; the song's element kept, so a test can ask about it once the page has gone. */
async function openFromSettings(page: Page, song: string) {
  await page.getByRole("button", { name: "Settings", exact: true }).first().click();
  await page.locator(".settings-soundtrack").click();
  await expect(page.locator(".st-list")).toContainText(song);
  await page.locator("li").getByRole("button", { name: `Play ${song}` }).click();
  await expect.poll(async () => (await player(page)).at).toBeGreaterThan(0);
  await page.evaluate(() => void ((window as unknown as { __song: Element }).__song = document.querySelector(".st-player audio")!));
  expect(await songOn(page)).toBe(true);
}
const songOn = (page: Page) => page.evaluate(() => !(window as unknown as { __song: HTMLAudioElement }).__song.paused);

test("a player: every song they've met, one playing at a time, seeking, a song and the zip as files; no hint of the rest", async ({ page }) => {
  await page.goto("/soundtrack");
  await pageAccountId(page);
  await asSignedIn(page, "st");
  await page.reload();
  const rows = page.locator(".st-list li");
  await expect(rows.first()).toContainText("Chess Town");
  const list = (await (await page.request.get("/tracks/list.json")).json()) as { songs: { id: string; name: string }[]; zipBytes: number };
  await expect(rows).toHaveCount(list.songs.length);
  for (const name of MET) await expect(rows.getByText(name, { exact: true })).toBeVisible();
  for (const name of HIDDEN) await expect(page.locator("main")).not.toContainText(name);

  // One player: a song plays, another takes its place, and its own button pauses it.
  await page.locator("li").getByRole("button", { name: "Play Grex" }).click();
  await expect.poll(async () => (await player(page)).at).toBeGreaterThan(0);
  await page.locator("li").getByRole("button", { name: "Play Hollow" }).click();
  await expect.poll(async () => (await player(page)).at).toBeGreaterThan(0);
  expect(await player(page)).toMatchObject({ src: "/tracks/hollow.mp3", paused: false });
  await expect(page.locator(".st-player strong")).toHaveText("Hollow");
  await expect(page.getByRole("button", { name: "Play Grex" })).toBeVisible();
  // Seeking, by the slider: the browser asks for a later part of the file. At its end the next song follows.
  await page.getByRole("slider").fill("131");
  await expect.poll(async () => (await player(page)).src).toBe("/tracks/folio.mp3");
  await page.locator(".st-player").getByRole("button", { name: "Pause Folio" }).click();
  expect((await player(page)).paused).toBe(true);

  // Files on the device, under names a person can read.
  const saved = async (click: () => Promise<void>) => {
    const [d] = await Promise.all([page.waitForEvent("download"), click()]);
    return { name: d.suggestedFilename(), bytes: statSync(await d.path()).size };
  };
  const grex = await page.request.get("/tracks/grex.mp3");
  expect(await saved(() => page.getByRole("link", { name: "Download Grex" }).click())).toEqual({ name: "02 Grex.mp3", bytes: (await grex.body()).length });
  expect(await saved(() => page.getByRole("link", { name: /^Download all/ }).click())).toEqual({ name: "HunChess Soundtrack.zip", bytes: list.zipBytes });

  // A hidden song's address, however it's written, never gives the song.
  for (const path of ["/tracks/hidden-boss.mp3", "/tracks/hidden-boss.jpg", "/%74racks/hidden-boss.mp3", "/tracks%2Fhidden-boss.mp3", "/tracks/hidden%2Dboss.mp3", "//tracks/hidden-boss.mp3", "/tracks//hidden-boss.mp3", "/x/..%2Ftracks/hidden-boss.mp3", "/TRACKS/hidden-boss.mp3", "/tracks/hidden-boss.mp3/", "/tracks/hidden-boss"])
    expect((await page.request.get(new URL(page.url()).origin + path)).headers()["content-type"] ?? "", path).not.toMatch(/audio|image/);
});

test("an admin: the songs players haven't met too, and theirs play", async ({ page }) => {
  await page.goto("/soundtrack");
  await pageAccountId(page);
  await asServerAdmin(page);
  await page.reload();
  for (const name of HIDDEN) await expect(page.locator(".st-list").getByText(name, { exact: true })).toBeVisible();
  await page.locator("li").getByRole("button", { name: "Play The Stranger" }).click();
  await expect.poll(async () => (await player(page)).at).toBeGreaterThan(0);
  // Seeing the game as a player: a player's list.
  await page.evaluate(() => localStorage.setItem("hunchess.adminTools", "0"));
  await page.reload();
  await expect(page.locator(".st-list")).toContainText("Chess Town");
  for (const name of HIDDEN) await expect(page.locator("main")).not.toContainText(name);
});

test("a guest where sign-in is set up: home with the sign-up prompt, the Settings row greyed, and nothing asked of /tracks/", async ({ page }) => {
  await page.route("**/api/auth/config", (r) => r.fulfill({ json: { accounts: true, google: true, email: true, onlineNeedsSignIn: true, passwords: true, minAge: 13 } }));
  const asked: string[] = [];
  page.on("request", (r) => void (new URL(r.url()).pathname.startsWith("/tracks/") && asked.push(r.url())));
  const prompt = page.getByRole("dialog", { name: SIGN_UP_PROMPT.title });
  const notNow = async () => {
    await expect(prompt).toBeVisible();
    await prompt.getByRole("button", { name: "Not now" }).click();
    await expect(prompt).toHaveCount(0);
  };
  await page.goto("/");
  await playAsGuest(page);
  await page.goto("/soundtrack");
  await notNow();
  expect(new URL(page.url()).pathname).toBe("/");
  await page.getByRole("button", { name: "Settings", exact: true }).first().click();
  await expect(page.locator(".settings-soundtrack")).toHaveClass(/guest-locked/);
  await page.locator(".settings-soundtrack").click();
  await notNow();
  await expect(page.locator(".settings-soundtrack")).toBeVisible();
  expect(asked).toEqual([]);
});

test("a song never plays under a game: a tutorial opening over the page and the town each stop it; Back from the page is Settings", async ({ page }) => {
  test.skip(test.info().project.name !== "desktop", "the computer's side menu and chat");
  await page.goto("/?nolanding");
  await pageAccountId(page);
  await asSignedIn(page, "st");
  await page.reload();
  await openFromSettings(page, "Grex");
  await page.locator(".st").getByRole("button", { name: "Back" }).click();
  await expect(page.locator(".settings-soundtrack")).toBeVisible();
  expect(await songOn(page)).toBe(false);
  await openFromSettings(page, "Grex");
  // The town, from the side menu.
  await page.locator(".fd-side").getByRole("button", { name: "Chess Town" }).click();
  await expect(page.locator(".st")).toHaveCount(0);
  expect(await songOn(page)).toBe(false);
  // A tutorial, over the page as it is: asked for by the address, begun at the account's next change (the chat turned on).
  await page.goto("/?nolanding");
  await openFromSettings(page, "Grex");
  await page.evaluate(() => history.replaceState(history.state, "", "/soundtrack?tutorial=boss"));
  await page.getByRole("button", { name: "Turn on chat" }).click();
  await page.getByRole("dialog", { name: "Turn on chat?" }).getByRole("button", { name: "Turn on chat" }).click();
  await expect(page.locator(".tut-root")).toBeVisible();
  await expect.poll(() => songOn(page)).toBe(false);
  await expect(page.locator(".st")).toHaveCount(1);
});

test("a 1 v 1 found while a song plays stops it; until then the player stays in view under the search's bar", { tag: "@phone-only" }, async ({ browser }) => {
  const pool = `st${Math.random().toString(36).slice(2, 9)}`;
  const [a, b] = await Promise.all(
    ["Ann Song", "Bo Song"].map(async (name) => {
      const page = await (await browser.newContext({ ...test.info().project.use })).newPage();
      await named(page, name);
      return page;
    }),
  );
  await a!.goto(`/1v1?nolanding&pool=${pool}`);
  await a!.locator(".dv-search").getByRole("button", { name: /^Back/ }).click();
  await openFromSettings(a!, "Grex");
  // (The search's bar is on: scrolled to the foot, the player stays whole under it.)
  await a!.locator(".st-list li").last().scrollIntoViewIfNeeded();
  await expect.poll(() => a!.evaluate(() => document.querySelector(".st-player")!.getBoundingClientRect().top - document.querySelector(".dq-bar")!.getBoundingClientRect().bottom)).toBeGreaterThanOrEqual(0);
  expect(await a!.evaluate(() => scrollY)).toBeGreaterThan(100);
  await b!.goto(`/1v1?nolanding&pool=${pool}`);
  await expect(a!.locator(".dv-versus .dv-st-them .dv-st-name")).toHaveText("Bo Song", { timeout: 20_000 });
  expect(await songOn(a!)).toBe(false);
});

test("a song that can't be had says so whole, in every language, on the narrowest phones, and nothing moves", { tag: "@phone-only" }, async ({ page }) => {
  await page.route("**/tracks/*.mp3", (r) => r.abort());
  await page.goto("/soundtrack");
  for (const code of ["en", "es", "pt-BR", "fr", "de", "ru"])
    for (const width of [360, 390]) {
      await page.setViewportSize({ width, height: 740 });
      await page.evaluate((c) => localStorage.setItem("brc.lang", c), code);
      await page.reload();
      const line = page.locator(".st-player strong");
      await expect(line).toHaveText("Chess Town");
      const boxes = () => page.evaluate(() => [".st-player", ".st-player input", ".st-player .st-play", ".st-all"].map((s) => { const r = document.querySelector(s)!.getBoundingClientRect(); return [r.x, r.y, r.width, r.height].map(Math.round); }));
      const before = await boxes();
      await page.locator(".st-player .st-play").click();
      await expect(line).not.toHaveText("Chess Town");
      expect(await line.evaluate((e) => [e.scrollWidth - e.clientWidth, e.scrollHeight - e.clientHeight].every((over) => over <= 1)), `${code} ${width}`).toBe(true);
      expect(await boxes(), `${code} ${width}`).toEqual(before);
    }
});
