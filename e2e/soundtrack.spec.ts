import { statSync } from "node:fs";
import { expect, type Page } from "@playwright/test";
import { asServerAdmin, pageAccountId, test } from "./helpers.ts";

/** The soundtrack (/soundtrack; Eric, Dec 30; docs/areas/soundtrack.md): the songs play and download, and one a player hasn't met is never shown. */

const HIDDEN = ["Hidden Boss", "The Stranger", "Santa", "The Holiday Dungeon", "Timber", "Bramble"];
const player = (page: Page) => page.locator(".st-player audio").evaluate((a: HTMLAudioElement) => ({ src: new URL(a.src).pathname, paused: a.paused, at: a.currentTime, long: a.duration }));

test("a visitor: every song they've met, one playing at a time, seeking, a song and the zip as files; no hint of the rest", async ({ page }) => {
  // (Signed out, as on the live site, where a visitor elsewhere meets the front door: this page is open.)
  await page.route("**/api/auth/config", (r) => r.fulfill({ json: { accounts: true, google: true, email: true, onlineNeedsSignIn: true, passwords: true, minAge: 13 } }));
  await page.goto("/soundtrack");
  const rows = page.locator(".st-list li");
  await expect(rows.first()).toContainText("Chess Town");
  const list = (await (await page.request.get("/tracks/list.json")).json()) as { songs: { id: string; name: string }[]; zipBytes: number };
  await expect(rows).toHaveCount(list.songs.length);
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
