import { expect, type Page } from "@playwright/test";
import type { Area } from "../packages/app/src/i18n/areas.ts";
import { measureScreens, type Screen } from "./languages-guard.ts";

/** The languages guard (Eric, Dec 18: docs/rules/eric.md; languages-guard.ts) on the front door: its pages, and what opens over them. */
const scene = (id: string, name: string, ready: string, areas: readonly Area[]): Screen => ({ path: `/?scene=${id}`, name, ready, areas });
/** The page opened again where Google, email and passwords are set up (none are locally). */
async function signInSetUp(page: Page, to: string) {
  await page.route("**/api/auth/config", (r) => r.fulfill({ json: { accounts: true, google: true, email: true, onlineNeedsSignIn: true, passwords: true, minAge: 13 } }));
  const lang = new URL(page.url()).searchParams.get("lang") ?? "en";
  await page.goto(`${to}?lang=${lang}`);
}
/** The front door's box at one of its forms, or a closed account's card over it. Found by its places, never its words. */
async function frontDoor(page: Page, form: "up" | "in" | "code" | "claim" | "closed" = "up") {
  await page.route("**/api/auth/email/start", (r) => r.fulfill({ json: { ok: true } }));
  await page.route("**/api/auth/email/verify", (r) => r.fulfill({ json: { claim: true } }));
  await page.route("**/api/auth/password", (r) => r.fulfill({ status: 403, json: { message: "Closed.", closed: true } }));
  if (form === "closed") await page.context().addCookies([{ name: "hc_support", value: "ABCDE-FGHJK", url: page.url() }]);
  await signInSetUp(page, "/");
  const box = page.locator(".signin-box");
  await expect(box).toBeVisible();
  if (form === "up") return;
  await box.locator(".signin-other").click();
  if (form === "in") return;
  if (form === "closed") {
    await box.locator("input").nth(0).fill("Ann");
    await box.locator("input").nth(1).fill("a password of hers");
    await box.locator('button[type="submit"]').click();
    return expect(page.locator(".closed-card .support-code")).toBeVisible();
  }
  await box.locator(".signin-forgot button").click();
  await box.locator("input").first().fill("ann@example.com");
  await box.locator(".btn-secondary").click();
  await expect(box.locator("input").nth(1)).toBeEnabled();
  if (form === "code") return;
  await box.locator("input").nth(1).fill("123456");
  await box.locator('button[type="submit"]').click();
  await expect(box.locator(".signin-how")).toBeVisible();
}
/** Settings as a computer's browser (or an Android phone's) shows it: the guard's pages say they're an iPhone, whose Install note is another text. */
async function settingsNotIphone(page: Page) {
  await page.addInitScript(() => Object.defineProperty(navigator, "userAgent", { get: () => "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36" }));
  await page.reload();
  await expect(page.locator(".install-text .share-icon")).toHaveCount(0);
  await expect(page.locator(".install-text")).toBeVisible();
}
/** Settings as a signed-in account's, with one of its sign-in cards open. */
async function accountCard(page: Page, row: "Password" | "Email", card: string) {
  await page.route(/\/api\/me(\?.*)?$/, async (r) => {
    const real = (await (await r.fetch()).json()) as { user: object };
    await r.fulfill({ json: { ...real, user: { ...real.user, signedIn: true, password: row === "Email" || undefined } } });
  });
  await signInSetUp(page, "/settings");
  await expect(page.locator(".fd-settings[data-settled]")).toBeAttached({ timeout: 15_000 });
  await page.locator(".settings-row > button").nth(row === "Password" ? 0 : 1).click();
  await expect(page.locator(card)).toBeVisible();
  await page.evaluate(() => scrollTo(0, 0));
}

measureScreens([
  { path: "/settings", ready: ".fd-settings h1", settled: ".fd-settings[data-settled]" },
  { path: "/settings", name: "/settings in a browser that isn't an iPhone's", ready: ".fd-settings h1", settled: ".fd-settings[data-settled]", open: settingsNotIphone },
  { path: "/handbook", ready: ".fd-faq .faq-toc" },
  { path: "/friends", ready: "#fp-offline" },
  { path: "/?nolanding", ready: ".fd-home" },
  { path: "/boss?nolanding", ready: ".rd-options" },
  { path: "/ladder?nolanding", ready: ".ld-cols" },
  { path: "/soundtrack", ready: ".st-all" },
  { path: "/profile", ready: ".fd-page .fd-seen" },
  // (Signing up and in, Dec 24: the front door as it is where sign-in is set up, each of its forms, then the cards over it.)
  { path: "/", name: "the front door: create your account", ready: ".fd-home, .landing-signin", areas: ["signin", "landing"], open: (page) => frontDoor(page) },
  { path: "/", name: "the front door: sign in", ready: ".fd-home, .landing-signin", areas: ["signin", "landing"], open: (page) => frontDoor(page, "in") },
  { path: "/", name: "the front door: sign in with a code", ready: ".fd-home, .landing-signin", areas: ["signin", "landing"], open: (page) => frontDoor(page, "code") },
  { path: "/", name: "the front door: get back in", ready: ".fd-home, .landing-signin", areas: ["signin", "landing"], open: (page) => frontDoor(page, "claim") },
  { path: "/", name: "a closed account's card", ready: ".fd-home, .landing-signin", areas: ["signin", "landing"], open: (page) => frontDoor(page, "closed") },
  { path: "/", name: "Set a password", ready: ".fd-home, .landing-signin", areas: ["signin"], open: (page) => accountCard(page, "Password", ".password-card") },
  { path: "/", name: "Confirm your email", ready: ".fd-home, .landing-signin", areas: ["signin"], open: (page) => accountCard(page, "Email", ".confirm-email") },
  scene("pick-name", "pick your username", ".pick-name", ["signin"]),
  scene("public-profile", "your public profile", ".pp:not(.pp-loading) .pp-yours-tab", ["profile"]),
  scene("edit-name", "edit name & icon", "#edit-name-line", ["profile"]),
  { path: "/events?nolanding", name: "the Weekly Cup", ready: ".ev-page", areas: ["events"] },
  scene("queue", "the queue", ".fd-queue-panel", ["queue"]),
  scene("crowd-party", "a 50 v 50 party", ".fd-queue-panel", ["party", "queue"]),
  scene("squads-party", "a Squads party", ".sq-party", ["party"]),
  scene("forger-quest", "Daily Quests", ".qo-row.weekly", ["quests"]),
  scene("friend-accepted", "a friend request accepted", ".fr-toast", ["friends", "notices"]),
  scene("trial-ended", "a guest's trial over", ".trial-card", ["signin"]),
]);
