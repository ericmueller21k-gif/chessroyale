import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { build } from "esbuild";
import type { CDPSession } from "@playwright/test";
import { expect } from "@playwright/test";
import { test } from "./helpers.ts";

/**
 * The Control Room's locks in a real browser (docs/areas/control-room.md): its own script and policy, and the browser's own passkeys
 * (Chromium's virtual devices), on `controlSite` (packages/server/test/control-site.ts). Each refusal by itself: that folder's control.test.ts.
 */
const SERVER_TESTS = join(import.meta.dirname, "../packages/server/test");
type Site = { url: string; code: string; given: unknown[]; close(): Promise<unknown> };

/** The server's code in one file this test can run, with the unit tests' stand-in for the one module only the Workers runtime has. */
async function controlSite(file: string): Promise<Site> {
  await build({ entryPoints: [join(SERVER_TESTS, "control-site.ts")], outfile: file, bundle: true, platform: "node", format: "esm", logLevel: "error", alias: { "cloudflare:workers": join(SERVER_TESTS, "cloudflare-workers.ts") } });
  return ((await import(pathToFileURL(file).href)) as { controlSite(): Promise<Site> }).controlSite();
}

/** A device of Eric's: `on` while he's at it. */
async function device(cdp: CDPSession, transport: "internal" | "usb") {
  const { authenticatorId } = await cdp.send("WebAuthn.addVirtualAuthenticator", { options: { protocol: "ctap2", transport, hasResidentKey: true, hasUserVerification: true, isUserVerified: true } });
  return {
    at: (enabled: boolean) => cdp.send("WebAuthn.setAutomaticPresenceSimulation", { authenticatorId, enabled }),
    knows: (isUserVerified: boolean) => cdp.send("WebAuthn.setUserVerified", { authenticatorId, isUserVerified }),
  };
}

test("the Control Room in a browser: set up with the code, a change only with the passkey, sign in again, a second device", async ({ page, context }) => {
  test.skip(test.info().project.name !== "phone", "one run is enough");
  const { url, code, given, close } = await controlSite(test.info().outputPath("control-site.mjs"));
  try {
    const cdp = await context.newCDPSession(page);
    await cdp.send("WebAuthn.enable");
    const phone = await device(cdp, "usb");
    const said = page.locator("#said");

    // Nobody is in: any page is the sign-in. The code sets this device up.
    await page.goto(`${url}/control/players`);
    await expect(page).toHaveURL(/\/control\/sign-in\?to=%2Fcontrol%2Fplayers$/);
    await expect(page.getByRole("button", { name: "Sign in" })).toBeDisabled();
    await page.getByLabel("Code").fill(`${code}x`);
    await page.getByRole("button", { name: "Set up this device" }).click();
    await expect(said).toHaveText("That isn't the set-up code.");
    await page.getByLabel("Code").fill(code);
    await page.getByLabel("This device's name").fill("My iPhone");
    await page.getByRole("button", { name: "Set up this device" }).click();
    await expect(page).toHaveURL(`${url}/control/players`);

    // A change is sent once the passkey says yes. Not when the phone doesn't know the person, nor without a passkey.
    await page.getByRole("button", { name: "Give" }).click();
    await expect(said).toHaveText("Gave 5");
    await phone.knows(false);
    await page.getByRole("button", { name: "Give" }).click();
    await expect(said).toHaveText("Canceled. Nothing was changed.");
    await phone.knows(true);
    expect(await page.evaluate(() => fetch("/api/control/test/give", { method: "POST", headers: { "content-type": "application/json" }, body: '{"n":5}' }).then((r) => r.status))).toBe(403);
    expect(given).toEqual([{ n: 5 }]);

    // Signed out (the cookie gone), the passkey alone signs in, back to the page asked for.
    await context.clearCookies();
    await page.goto(`${url}/control/devices`);
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page.locator(".card")).toHaveText(/My iPhone/);
    await expect(page.getByRole("button", { name: "Remove" })).toBeDisabled();
    const cookie = (await context.cookies(url)).find((c) => c.name === "__Host-hc_control");
    expect(cookie).toMatchObject({ httpOnly: true, secure: true, domain: "localhost", path: "/" });

    // A second device: made on it, approved by the first. Then the first can go.
    await phone.at(false);
    const computer = await device(cdp, "internal");
    await page.getByLabel("Its name").fill("My computer");
    await page.getByRole("button", { name: /^1\./ }).click();
    await expect(said).toHaveText("Now approve it with a device you already use.");
    await computer.at(false);
    await phone.at(true);
    await page.getByRole("button", { name: /^2\./ }).click();
    await expect(page.locator(".card")).toHaveCount(2);
    page.on("dialog", (d) => void d.accept());
    await page.locator(".card", { hasText: "My iPhone" }).getByRole("button").click();
    await expect(page.locator(".card")).toHaveCount(1);
    await expect(page.locator(".card")).toHaveText(/My computer/);
    await page.screenshot({ path: test.info().outputPath("devices.png"), fullPage: true });
    await page.getByRole("button", { name: "Sign out of this browser" }).click();
    await expect(page).toHaveURL(`${url}/control/sign-in`);
    expect((await context.cookies(url)).filter((c) => c.name === "__Host-hc_control")).toEqual([]);
  } finally {
    await close();
  }
});

test("the game never starts on the Control Room's address, and its own address has no Control Room", async ({ page }) => {
  test.skip(test.info().project.name !== "phone", "one run is enough");
  const port = new URL(test.info().project.use.baseURL!).port;
  const asked: string[] = [];
  page.on("request", (r) => asked.push(new URL(r.url()).pathname));
  const gone = page.waitForURL(/\/control\/players\?find=a$/);
  await page.goto(`http://control.localhost:${port}/players?find=a`).catch(() => {});
  await gone;
  expect(asked.filter((p) => p.startsWith("/api/"))).toEqual([]);
  for (const path of ["/control", "/control/", "/control/sign-in", "/control/assets/a.js", "/api/control/ask"]) expect([path, (await page.request.get(path)).status()]).toEqual([path, 404]);
});
