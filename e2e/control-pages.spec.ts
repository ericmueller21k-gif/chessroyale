import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { build } from "esbuild";
import { expect, type Page } from "@playwright/test";
import { test } from "./helpers.ts";

/**
 * The Control Room's pages as they're deployed (docs/areas/control-room.md): the real build, behind the real guard and its policy, on the real
 * player tools, with the browser's own passkey. Every look and layout of them is tried on the dev server's made-up answers instead.
 */
const SERVER_TESTS = join(import.meta.dirname, "../packages/server/test");
const DIST = join(import.meta.dirname, "../packages/app/dist");
type Site = { url: string; code: string; close(): Promise<unknown> };

async function site(file: string): Promise<Site> {
  await build({ entryPoints: [join(SERVER_TESTS, "control-site.ts")], outfile: file, bundle: true, platform: "node", format: "esm", logLevel: "error", alias: { "cloudflare:workers": join(SERVER_TESTS, "cloudflare-workers.ts") } });
  return ((await import(pathToFileURL(file).href)) as { controlSite(o: { dist: string; players: string[] }): Promise<Site> }).controlSite({ dist: DIST, players: ["TulipRook"] });
}

/** Fills in why, and says yes: the passkey answers by itself. */
async function yes(page: Page, button: string, why: string, done: string) {
  const confirm = page.getByTestId("confirm");
  await expect(confirm.getByRole("button", { name: button })).toBeDisabled();
  await page.getByLabel("Why").fill(why);
  await confirm.getByRole("button", { name: button }).tap();
  await expect(confirm).toContainText(done);
  await confirm.getByRole("link", { name: "See TulipRook's page" }).tap();
}

test("find a player, give, see it in their story, take some back, and undo it, each with a passkey", async ({ page, context }) => {
  test.skip(test.info().project.name !== "phone", "one run is enough");
  const { url, code, close } = await site(test.info().outputPath("control-site.mjs"));
  const wrong: string[] = [];
  page.on("pageerror", (e) => wrong.push(e.message));
  // (What the page's policy stops is said in the console alone.)
  page.on("console", (m) => /Content Security Policy/.test(m.text()) && wrong.push(m.text()));
  try {
    const cdp = await context.newCDPSession(page);
    await cdp.send("WebAuthn.enable");
    await cdp.send("WebAuthn.addVirtualAuthenticator", { options: { protocol: "ctap2", transport: "internal", hasResidentKey: true, hasUserVerification: true, isUserVerified: true, automaticPresenceSimulation: true } });
    await page.goto(`${url}/control`);
    await page.getByLabel("Code").fill(code);
    await page.getByLabel("This device's name").fill("My iPhone");
    await page.getByRole("button", { name: "Set up this device" }).tap();

    await page.getByPlaceholder("Find a player or an item").fill("tulip");
    await page.getByRole("option", { name: /TulipRook/ }).tap();
    await expect(page.getByTestId("coins")).toHaveText("0");

    // Coins, in the three steps of a phone.
    await page.getByRole("link", { name: "Give something" }).tap();
    await page.getByRole("link", { name: "Coins", exact: true }).tap();
    await page.getByLabel("How many").fill("500");
    await page.getByRole("link", { name: "Next" }).tap();
    await yes(page, "Give 500", "Lost a match to a crash", "Gave 500 coins.");
    await expect(page.getByTestId("coins")).toHaveText("500");
    await expect(page.getByTestId("story")).toContainText("We gave them 500 coins.");
    await expect(page.getByTestId("story")).toContainText("Why: Lost a match to a crash");

    // An item, by the words typed.
    await page.getByRole("link", { name: "Give something" }).tap();
    await page.getByPlaceholder(/^Santa hat/).fill("red santa hat");
    await page.getByRole("link", { name: /Santa Hat/ }).first().tap();
    await page.getByRole("link", { name: "Next" }).tap();
    await yes(page, "Give the Santa Hat", "A lost hat", "Gave Red Santa Hat");
    await expect(page.getByTestId("owns")).toContainText("What they own (1)");

    // It's taken back from their things, and the coins' gift is undone from Home.
    await page.getByTestId("owns").getByRole("link", { name: "Santa Hat" }).tap();
    await yes(page, "Take the Red Santa Hat", "The wrong color", "Took Red Santa Hat");
    await expect(page.getByTestId("owns")).toContainText("What they own (0)");
    await page.goto(`${url}/control`);
    await page.getByTestId("lately").locator(".lrow", { hasText: "Gave 500 coins." }).getByRole("link", { name: "Undo" }).tap();
    await yes(page, "Undo it", "The wrong player", "500 coins");
    await expect(page.getByTestId("coins")).toHaveText("0");
    expect(wrong).toEqual([]);
  } finally {
    await close();
  }
});
