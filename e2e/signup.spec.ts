import { createHmac } from "node:crypto";
import { expect, type Browser, type Page } from "@playwright/test";
import { LEAVING, NAME_CHANGE_LINES, PASSWORD_CARD_LINES, PLAYER_AGE, RANKED_EMAIL_LINE, SIGN_UP_LINES, SUPPORT_CODE_LINE, ageClosedLine } from "@chessroyale/core";
import KEY_SIZES from "../packages/app/src/sizes/key-sizes.json" with { type: "json" };
import { localSql, named, pageAccountId, pickMode, test } from "./helpers.ts";
import { plainTag } from "./plain-tag.ts";

/**
 * Making an account and signing in (Eric, Dec 24; docs/decisions/2026-12-24-sign-up.md), on a phone, against the real server: a username
 * and a password, the optional email and its code, one name change, a forgotten password, and an account closed at the coin shop's birthday
 * question. No email service here: a code goes straight into the local database. (Every rule one by one: server sign-up.test.ts and
 * age-closing.test.ts.)
 */

test.beforeEach(async ({ page }) => {
  test.skip(test.info().project.name !== "phone", "one run is enough");
  // (Each test its own address, as each player has: the local server counts sign-ins by it, and every test comes from this one computer.
  // On the real site Cloudflare writes this header itself.)
  const part = () => 1 + Math.floor(Math.random() * 250);
  await page.context().setExtraHTTPHeaders({ "cf-connecting-ip": `10.${part()}.${part()}.${part()}` });
});

/** The real config, as where Google and email sign-in are set up; "Email me a code" answers without an email service. */
async function signInOn(page: Page) {
  await page.route("**/api/auth/config", async (route) => {
    const real = (await (await route.fetch()).json()) as Record<string, unknown>;
    await route.fulfill({ json: { ...real, google: true, email: true, onlineNeedsSignIn: true } });
  });
  await page.route("**/api/auth/email/start", (route) => route.fulfill({ json: { ok: true } }));
}

/** A code for `email` in the local database, as if it had been emailed (keyed as the local server keys it: playwright.config.ts). */
async function codeFor(page: Page, email: string, code: string) {
  const at = Date.now();
  const hash = createHmac("sha256", process.env.E2E_SIGNIN_KEY ?? "").update(`code:${email}:${code}`).digest("hex");
  await localSql(page, "INSERT OR REPLACE INTO email_codes (email, code_hash, code_seed, expires_at, attempts, sent_at, hour_start, sends_this_hour) VALUES (?, ?, 'e2e', ?, 0, ?, ?, 1)", email, hash, at + 600_000, at, at);
}

const tag = () => plainTag(8, { names: ["Kim", "Nobody", "Lee", "Max", "Sam", "Bea", "Dot", "Eve", "Tam", "Fay"] });
const PASS = "seven green lanterns";
const me = async (page: Page) => ((await (await page.request.get("/api/me")).json()) as { user: Record<string, unknown> }).user;
const play = (page: Page) => page.getByRole("button", { name: "PLAY", exact: true });

async function signUp(page: Page, name: string, email?: string) {
  await expect(page.getByRole("heading", { name: "Create your account" })).toBeVisible();
  await page.getByLabel(SIGN_UP_LINES.username, { exact: true }).fill(name);
  await page.getByLabel(SIGN_UP_LINES.password, { exact: true }).fill(PASS);
  if (email) await page.getByLabel(SIGN_UP_LINES.email, { exact: true }).fill(email);
  await page.getByRole("button", { name: "Play", exact: true }).click();
}
const closeWelcome = async (page: Page) => {
  const ok = page.getByRole("dialog", { name: /Welcome Crate/ }).getByRole("button", { name: "OK" });
  await expect(ok.or(play(page)).first()).toBeVisible();
  await ok.click({ timeout: 5000 }).catch(() => undefined);
};

test("a username and a password make an account with no email; ranked 1 v 1 asks for one; a wrong password and an unknown name answer the same; signing in again", async ({ page }) => {
  await signInOn(page);
  const name = `Kim${tag()}`;
  await page.goto("/");
  await signUp(page, name);
  await closeWelcome(page);
  await expect(play(page)).toBeVisible();
  expect(await me(page)).toMatchObject({ name, signedIn: true, email: null, password: true });
  // Ranked 1 v 1: greyed with why, and its tap opens the card that confirms an email.
  await pickMode(page, "1 v 1");
  await expect(page.locator(".fd-hint")).toHaveText(RANKED_EMAIL_LINE);
  await expect(play(page)).toHaveClass(/guest-locked/);
  await play(page).click();
  const card = page.getByRole("dialog", { name: "Confirm your email" });
  const email = `kim-${tag()}@e2e.test`;
  await card.getByLabel("Email", { exact: true }).fill(email);
  await card.getByRole("button", { name: "Email me a code" }).click();
  await codeFor(page, email, "424242");
  await card.getByLabel("6-digit code").fill("424242");
  // (An email is a way in, so adding one takes the account's password.)
  await card.getByRole("button", { name: "Confirm", exact: true }).click();
  await expect(card.getByRole("status")).toHaveText(SIGN_UP_LINES.noNow);
  await card.getByLabel(PASSWORD_CARD_LINES.now).fill(PASS);
  await card.getByRole("button", { name: "Confirm", exact: true }).click();
  await expect(card).toHaveCount(0);
  expect(await me(page)).toMatchObject({ name, email });
  await expect(page.locator(".fd-hint")).not.toHaveText(RANKED_EMAIL_LINE);
  await expect(play(page)).not.toHaveClass(/guest-locked/);
  // Signed out from Settings; a wrong password and a name nobody has: the same line.
  await page.goto("/settings");
  await page.getByRole("button", { name: "Sign out", exact: true }).click();
  await expect.poll(async () => (await me(page)).signedIn).toBe(false);
  await page.goto("/");
  await page.getByRole("button", { name: SIGN_UP_LINES.have }).click();
  const signIn = async (who: string, password: string) => {
    await page.getByLabel(SIGN_UP_LINES.who, { exact: true }).fill(who);
    await page.getByLabel("Password", { exact: true }).fill(password);
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
  };
  for (const who of [name, `Nobody${tag()}`]) {
    await signIn(who, "not the password");
    await expect(page.locator(".signin-line")).toHaveText(SIGN_UP_LINES.wrong);
  }
  // Its name in any case, and its email.
  await signIn(name.toUpperCase(), PASS);
  await expect(play(page)).toBeVisible();
  expect(await me(page)).toMatchObject({ name, signedIn: true });
});

test("an email typed at sign-up is confirmed by its code on a small card home shows, or later in Settings; a forgotten password is replaced after a code; a name changes once", async ({ page, browser }) => {
  await signInOn(page);
  const name = `Lee${tag()}`;
  const email = `lee-${tag()}@e2e.test`;
  await page.goto("/");
  await signUp(page, name, email);
  const card = page.getByRole("dialog", { name: "Confirm your email" });
  await expect(card.getByLabel("Email", { exact: true })).toHaveValue(email);
  await card.getByRole("button", { name: "Close" }).click();
  await expect(card).toHaveCount(0);
  expect(await me(page), "not the account's until it's confirmed").toMatchObject({ email: null });
  // Settings has the way back.
  await page.goto("/settings");
  await page.locator(".settings-row", { hasText: "Your email" }).getByRole("button", { name: "Confirm" }).click();
  await expect(card.getByLabel("Email", { exact: true })).toHaveValue(email);
  await card.getByRole("button", { name: "Email me a code" }).click();
  await codeFor(page, email, "515151");
  await card.getByLabel("6-digit code").fill("515151");
  await card.getByLabel(PASSWORD_CARD_LINES.now).fill(PASS);
  await card.getByRole("button", { name: "Confirm", exact: true }).click();
  await expect(page.locator(".settings-row", { hasText: "Your email" })).toContainText(email);
  await expect(page.locator(".settings-row", { hasText: "Your email" }).getByRole("button", { name: "Add" })).toBeDisabled();

  // Another browser, the password forgotten: a code signs in, and the card that sets a new one opens, with the old one not asked for.
  const other = await (await browser.newContext()).newPage();
  await signInOn(other);
  await other.goto("/");
  await other.getByRole("button", { name: SIGN_UP_LINES.have }).click();
  await other.getByRole("button", { name: "Email me a code" }).click();
  await other.getByLabel("Email", { exact: true }).fill(email);
  await other.getByRole("button", { name: "Email me a code" }).click();
  await codeFor(other, email, "616161");
  await other.getByLabel("6-digit code").fill("616161");
  await other.getByRole("button", { name: "Sign in", exact: true }).click();
  const set = other.getByRole("dialog", { name: PASSWORD_CARD_LINES.change });
  await expect(set).toBeVisible();
  await expect(set.getByLabel(PASSWORD_CARD_LINES.now)).toHaveCount(0);
  await set.getByLabel(PASSWORD_CARD_LINES.next).fill("short");
  await set.getByRole("button", { name: "Save password" }).click();
  await expect(set.getByRole("status")).toHaveText(SIGN_UP_LINES.short);
  await set.getByLabel(PASSWORD_CARD_LINES.next).fill("nine blue kettles");
  await set.getByRole("button", { name: "Save password" }).click();
  await expect(set).toHaveCount(0);
  // The first browser is signed out.
  expect(await me(page)).toMatchObject({ signedIn: false });

  // One name change: said before, and the field greyed with why after.
  await other.goto("/profile");
  const edit = other.getByRole("button", { name: "Edit name & icon" });
  await edit.click();
  const sheet = other.getByRole("dialog", { name: "Edit name & icon" });
  await expect(sheet).toContainText(NAME_CHANGE_LINES.before);
  const next = `Max${tag()}`;
  await sheet.getByLabel("Your name").fill(next);
  await sheet.getByRole("button", { name: "Save name" }).click();
  // (The window closes as the answer lands, and takes its step in the history with it: a reload under way then is canceled. Dec 30.)
  await expect(sheet).toHaveCount(0);
  expect((await me(other)).name).toBe(next);
  await other.reload();
  await edit.click();
  await expect(sheet).toContainText(NAME_CHANGE_LINES.used);
  await expect(sheet.getByLabel("Your name")).toBeDisabled();
  await other.context().close();
});

test("under the age at the first Buy: what was picked is asked back, Change loses nothing, a double tap can't confirm, and Yes closes the account; signing in to it says why", async ({ page }) => {
  await signInOn(page);
  const name = `Sam${tag()}`;
  await page.goto("/");
  await signUp(page, name);
  await closeWelcome(page);
  await expect(play(page)).toBeVisible();
  await page.goto("/shop");
  await page.locator(".shop-coins-buy").click();
  await page.locator(".coin-heads-up").getByRole("button", { name: "Continue" }).click();
  const ask = page.locator(".coin-band");
  await expect(page.locator(".coins-pack.greyed")).toHaveCount(0);
  await page.locator(".coins-pack .coins-buy").first().click();
  await expect(ask).toBeVisible();
  const year = String(new Date().getFullYear() - 10);
  await ask.getByLabel("Birth month", { exact: true }).selectOption("3");
  await ask.getByLabel("Birth year", { exact: true }).selectOption(year);
  // (Once the card has finished coming in.)
  const place = async () => Object.values((await ask.boundingBox())!).map(Math.round);
  await ask.evaluate((el) => Promise.allSettled([...el.getAnimations({ subtree: true }), ...(el.parentElement?.getAnimations() ?? [])].map((a) => a.finished)));
  const size = await place();
  // A double tap on Continue: the second lands where Yes shows, and does nothing.
  const answers: (string | null)[] = [];
  page.on("request", (r) => void (r.url().endsWith("/api/buy/band") && answers.push(r.postData())));
  await ask.getByRole("button", { name: "Continue" }).dblclick();
  await expect(ask).toContainText(`You picked March ${year}. Is that right?`);
  expect(answers).toEqual([]);
  expect(await place(), "the card keeps its place").toEqual(size);
  // Change: back, with both still picked.
  await ask.getByRole("button", { name: "Change" }).click();
  await expect(ask.getByLabel("Birth month", { exact: true })).toHaveValue("3");
  await expect(ask.getByLabel("Birth year", { exact: true })).toHaveValue(year);
  expect(await me(page)).toMatchObject({ name, signedIn: true });
  await ask.getByRole("button", { name: "Continue" }).click();
  await ask.getByRole("button", { name: "Yes" }).click();
  const line = ageClosedLine({ min: PLAYER_AGE.min, days: PLAYER_AGE.closedDays });
  const closed = page.getByRole("alertdialog", { name: "Your account is closed" });
  await expect(closed).toContainText(line);
  // What's sent is only that they're too young: no month or year.
  expect(answers).toEqual(['{"band":"too-young"}']);
  await closed.getByRole("button", { name: "OK" }).click();
  await expect(page.getByRole("heading", { name: "Create your account" })).toBeVisible();
  expect(await me(page)).toMatchObject({ signedIn: false });
  // Signing in to it: the same words. And a new account isn't made on this browser.
  await page.getByRole("button", { name: SIGN_UP_LINES.have }).click();
  await page.getByLabel(SIGN_UP_LINES.who, { exact: true }).fill(name);
  await page.getByLabel("Password", { exact: true }).fill(PASS);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(closed).toContainText(line);
  // With the code to send us, as the account has no email.
  await expect(closed.locator(".support-code")).toContainText(SUPPORT_CODE_LINE);
  await expect(closed.locator(".support-code")).toContainText(/[0-9A-Z]{5}-[0-9A-Z]{5}/);
  await closed.getByRole("button", { name: "OK" }).click();
  await page.getByRole("button", { name: SIGN_UP_LINES.none }).click();
  await signUp(page, `Sam${tag()}`);
  await expect(page.locator(".signin-line")).toHaveText(`Accounts are for players ${PLAYER_AGE.min} and older. You can still play as a guest.`);
  // Back from Google, the address's numbers alone make the line.
  await page.goto("/?signin=closed&age=13&days=3");
  await expect(closed).toContainText(ageClosedLine({ min: 13, days: 3 }));
  expect(new URL(page.url()).search).toBe("");
});

test("a forgotten password with an email never confirmed: the code, then the account's username, then a new password; somebody else's guess gets nothing", async ({ page, browser }) => {
  const name = `Bea${tag()}`;
  const email = `${name.toLowerCase()}@example.com`;
  await signInOn(page);
  await page.goto("/");
  await signUp(page, name, email);
  await expect(play(page)).toBeVisible();
  const id = (await me(page)).id;
  // Settings shows the address as not confirmed, with the way to confirm it.
  await page.getByRole("dialog", { name: "Confirm your email" }).getByRole("button", { name: "Close" }).click();
  await page.goto("/settings");
  await expect(page.locator(".settings-row", { hasText: "Your email" })).toContainText(`${email}Not confirmed.`);
  // Another browser, where the password is forgotten.
  const other = await browser.newContext(test.info().project.use);
  const p = await other.newPage();
  await signInOn(p);
  await p.goto("/");
  const box = p.locator(".landing-signin");
  await box.getByRole("button", { name: SIGN_UP_LINES.have }).click();
  await box.getByRole("button", { name: "Email me a code" }).click();
  await p.getByLabel("Email", { exact: true }).fill(email);
  await box.getByRole("button", { name: "Email me a code" }).click();
  await codeFor(p, email, "246810");
  await p.getByLabel("6-digit code").fill("246810");
  await box.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(p.getByRole("heading", { name: SIGN_UP_LINES.claimTitle })).toBeVisible();
  // (Its username is never on the page.)
  expect(await p.locator("body").innerText()).not.toContain(name);
  await p.getByLabel(SIGN_UP_LINES.username, { exact: true }).fill("SomebodyElse");
  await box.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(p.locator(".signin-line")).toHaveText(SIGN_UP_LINES.claimWrong);
  expect((await me(page)).id).toBe(id);
  await p.getByLabel(SIGN_UP_LINES.username, { exact: true }).fill(name);
  await box.getByRole("button", { name: "Sign in", exact: true }).click();
  const card = p.getByRole("dialog", { name: PASSWORD_CARD_LINES.set });
  await card.getByLabel(PASSWORD_CARD_LINES.next).fill("nine quiet harbors");
  await card.getByRole("button", { name: "Save password" }).click();
  await expect(card).toHaveCount(0);
  expect(await me(p)).toMatchObject({ id, email, password: true });
  // The browser that made it is signed out.
  expect((await me(page)).signedIn).toBe(false);
  await other.close();
});

test("an account from before that shares its name sets its first password: signed in long ago it signs in again first, then it picks a username, and the card is there again", async ({ page }) => {
  await signInOn(page);
  const [email, name] = [`old-${tag()}@e2e.test`, `Dot${tag()}`];
  const enter = async () => {
    await page.goto("/");
    await page.getByRole("button", { name: SIGN_UP_LINES.have }).click();
    await page.getByRole("button", { name: "Email me a code" }).click();
    await page.getByLabel("Email", { exact: true }).fill(email);
    await page.getByRole("button", { name: "Email me a code" }).click();
    await codeFor(page, email, "717171");
    await page.getByLabel("6-digit code").fill("717171");
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
  };
  await enter();
  await page.getByLabel(SIGN_UP_LINES.username, { exact: true }).fill(name);
  await page.getByRole("button", { name: "Play", exact: true }).click();
  await closeWelcome(page);
  const id = String((await me(page)).id);
  // As one from before: a name many have, and a sign-in of an hour ago.
  await localSql(page, "UPDATE users SET name = 'Player' WHERE id = ?", id);
  await localSql(page, "UPDATE sessions SET created_at = ? WHERE user_id = ?", Date.now() - 3_600_000, id);
  const card = page.getByRole("dialog", { name: PASSWORD_CARD_LINES.set });
  const set = async () => {
    await page.goto("/settings");
    await page.locator(".settings-row", { hasText: "Password" }).getByRole("button").first().click();
    await card.getByLabel(PASSWORD_CARD_LINES.next).fill(PASS);
    await card.getByRole("button", { name: "Save password" }).click();
  };
  await set();
  await expect(card.getByRole("status")).toHaveText(SIGN_UP_LINES.signAgain);
  await card.getByRole("button", { name: "Sign out" }).click();
  await expect.poll(async () => (await me(page)).signedIn).toBe(false);
  await enter();
  await expect(play(page)).toBeVisible();
  await set();
  await expect(page.getByRole("heading", { name: SIGN_UP_LINES.pickTitle })).toBeVisible();
  await expect(page.locator("#pick-line")).toHaveText(SIGN_UP_LINES.pickFirst);
  // (Another checked name, never this one with a "2" after it: about 1 in 200 of those the name filter refuses. CI Dec 29.)
  const picked = `Dot${tag()}`;
  await page.getByLabel(SIGN_UP_LINES.username, { exact: true }).fill(picked);
  await page.getByRole("button", { name: "Play", exact: true }).click();
  await card.getByLabel(PASSWORD_CARD_LINES.next).fill(PASS);
  await card.getByRole("button", { name: "Save password" }).click();
  await expect(card).toHaveCount(0);
  const now = await me(page);
  expect(now).toMatchObject({ id, name: picked, password: true });
  expect(now.nameUsed).toBeUndefined();
});

test("signing out on a device that once chose Play as a guest ends at Sign in, and a guest's home has its own Sign in button (Eric, Jan 1)", async ({ page }) => {
  await signInOn(page);
  await page.addInitScript(() => {
    if (!sessionStorage.getItem("once")) localStorage.setItem("brc.guest", "1");
    sessionStorage.setItem("once", "1");
  });
  await page.goto("/");
  const tab = page.getByTestId("home-signin");
  await expect(tab).toBeVisible();
  for (const { width, height } of KEY_SIZES) {
    await page.setViewportSize({ width, height });
    const card = (await page.locator(".fd-hero").boundingBox())!;
    const b = (await tab.boundingBox())!;
    expect(b.x >= card.x && b.y >= card.y && b.x + b.width <= card.x + card.width + 1 && b.y + b.height <= card.y + card.height + 1, `${width} x ${height}: inside the card`).toBe(true);
    const link = (await page.locator(".fd-hero-profile").boundingBox())!;
    expect(b.x >= link.x + link.width || b.y >= link.y + link.height, `${width} x ${height}: clear of View profile`).toBe(true);
  }
  await tab.click();
  await expect(page.getByRole("heading", { name: "Sign in", exact: true })).toBeVisible();
  await page.goto("/");
  await signUp(page, `Gus${tag()}`);
  await closeWelcome(page);
  await expect(play(page)).toBeVisible();
  await expect(tab).toHaveCount(0);
  await page.goto("/settings");
  await page.getByRole("button", { name: /^Sign out everywhere/ }).click();
  await expect(page.getByRole("heading", { name: "Sign in", exact: true })).toBeVisible();
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Create your account" })).toBeVisible();
});

test("Settings' Sign out everywhere, in a browser: every browser of the account is signed out, and this one is back at the front door", async ({ page, browser }) => {
  await signInOn(page);
  const name = `Eve${tag()}`;
  await page.goto("/");
  await signUp(page, name);
  await closeWelcome(page);
  await expect(play(page)).toBeVisible();
  const other = await browser.newContext(test.info().project.use);
  const p = await other.newPage();
  await signInOn(p);
  expect((await p.request.post("/api/auth/password", { data: { who: name, password: PASS } })).status()).toBe(200);
  expect(await me(p)).toMatchObject({ name, signedIn: true });
  await page.goto("/settings");
  await page.getByRole("button", { name: /^Sign out everywhere/ }).click();
  await expect.poll(async () => (await me(page)).signedIn).toBe(false);
  expect((await me(p)).signedIn).toBe(false);
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Create your account" })).toBeVisible();
  await other.close();
});

test("a throwaway address, in the server's own runtime: a code for one makes no account and is used up, and a look-alike spelling of its domain is the same domain", async ({ page }) => {
  const LINE = "We don't accept throwaway email addresses. Please use another email address.";
  await signInOn(page);
  await page.goto("/");
  await page.getByRole("button", { name: SIGN_UP_LINES.have }).click();
  await page.getByRole("button", { name: "Email me a code" }).click();
  const email = `late-${tag()}@mailinator.com`;
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByRole("button", { name: "Email me a code" }).click();
  // (A code as if it was emailed before the domain was on the list. The check is the server's own: throwaway-emails.ts.)
  await codeFor(page, email, "445566");
  await page.getByLabel("6-digit code").fill("445566");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page.locator(".signin-line")).toHaveText(LINE);
  expect(await localSql(page, "SELECT id FROM users WHERE email = ?", email)).toEqual([]);
  expect(await localSql(page, "SELECT expires_at FROM email_codes WHERE email = ?", email)).toEqual([{ expires_at: 0 }]);
  // (A fullwidth m, which a mail service reads as an m.)
  const alike = `alike-${tag()}@\uFF4Dailinator.com`;
  await codeFor(page, alike, "778899");
  const post = (path: string, data: object) => page.request.post(path, { data }).then(async (r) => [r.status(), ((await r.json()) as { message?: string }).message]);
  expect(await post("/api/auth/email/verify", { email: alike, code: "778899" })).toEqual([400, LINE]);
  // Nor at sign-up, before anything is made.
  const name = `Tam${tag()}`;
  for (const typed of [email, alike]) expect(await post("/api/auth/signup", { name, password: PASS, email: typed })).toEqual([400, LINE]);
  expect(await localSql(page, "SELECT id FROM users WHERE email = ? OR name = ?", alike, name)).toEqual([]);
});

test("one card at a time after a sign-up with an email: Confirm your email, then the Welcome Crate; a reload in between keeps the crate; both cards fit every phone, with a long address", async ({ page }) => {
  await signInOn(page);
  const email = `${"w".repeat(30)}${tag()}@${"mailbox".repeat(4)}.example.com`;
  await page.goto("/");
  await signUp(page, `Fay${tag()}`, email);
  const card = page.getByRole("dialog", { name: "Confirm your email" });
  const crate = page.getByRole("dialog", { name: /Welcome Crate/ });
  await expect(card).toBeVisible();
  await page.waitForTimeout(800);
  await expect(crate).toHaveCount(0);
  // The title is whole beside the X at every phone's width (320, the narrowest).
  const clear = (title: string) =>
    page.getByRole("dialog", { name: title }).evaluate((el) => {
      const words = document.createRange();
      words.selectNodeContents(el.querySelector(".su-title")!);
      return el.querySelector("[aria-label=Close]")!.getBoundingClientRect().left - words.getBoundingClientRect().right;
    });
  for (const [width, height] of [[320, 568], [360, 640], [390, 664], [440, 786]] as const) {
    await page.setViewportSize({ width, height });
    expect(await clear("Confirm your email"), `${width}x${height}`).toBeGreaterThanOrEqual(0);
  }
  await page.reload();
  await expect(crate).toBeVisible();
  await crate.getByRole("button", { name: "OK" }).click();
  // Settings: the address keeps clear of its button, whole in its title.
  for (const [width, height] of [[320, 568], [360, 640], [440, 786], [1536, 730]] as const) {
    await page.setViewportSize({ width, height });
    await page.goto("/settings");
    const row = page.locator(".settings-row", { hasText: "Your email" });
    await expect(row.locator(".settings-address")).toHaveText(email);
    await expect(row.getByText("Not confirmed.", { exact: true })).toBeVisible();
    expect(await row.locator(".settings-address").evaluate((el) => el.scrollWidth <= el.clientWidth), `${width}x${height}: whole`).toBe(true);
    const gap = await row.evaluate((el) => el.querySelector("button")!.getBoundingClientRect().left - el.querySelector(".settings-address")!.getBoundingClientRect().right);
    expect(gap, `${width}x${height}`).toBeGreaterThanOrEqual(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `${width}x${height}`).toBeLessThanOrEqual(0);
  }
});

test.describe("a friend who makes an account from an invite link (Dec 26)", () => {
  test.use({ tutorialSeen: false, tutorialsTaken: false });

  test("nothing opens over \"Join lobby\" but what it asks: the walkthrough, the email's code and the first tutorial wait for home with no invite, in turn; signed in and closed, they come then", async ({ page, browser }) => {
    const host = await (await browser.newContext({ ...test.info().project.use })).newPage();
    await host.goto("/?nolanding");
    const lobby = () => host.evaluate(() => fetch("/api/lobby", { method: "POST", headers: { "content-type": "application/json" }, body: "{}" }).then((r) => r.json()).then((l) => l.code as string));
    const join = (p: Page) => p.getByRole("dialog", { name: /^Join lobby/ });
    const tour = (p: Page) => p.getByRole("dialog", { name: "Welcome walkthrough" });
    const card = (p: Page) => p.getByRole("dialog", { name: "Confirm your email" });
    const tutorials = (p: Page) => p.getByTestId("tutorials");
    const alone = async (p: Page) => {
      await expect(join(p)).toBeVisible({ timeout: 20_000 });
      await p.waitForTimeout(1500);
      for (const other of [tour(p), card(p), tutorials(p)]) await expect(other).toHaveCount(0);
    };
    await signInOn(page);
    await page.goto(`/lobby/${await lobby()}`);
    const name = `Eve${tag()}`;
    await page.getByLabel(SIGN_UP_LINES.username, { exact: true }).fill(name);
    await page.getByLabel(SIGN_UP_LINES.password, { exact: true }).fill(PASS);
    await page.getByLabel(SIGN_UP_LINES.email, { exact: true }).fill(`${name}@example.com`);
    await page.getByRole("button", { name: "Play", exact: true }).click();
    await alone(page);
    await join(page).getByRole("button", { name: "Join lobby" }).click();
    await expect(page.locator(".lobby")).toBeVisible({ timeout: 30_000 });
    await expect(tour(page)).toHaveCount(0);
    // Out of the lobby, home: the code first, then the walkthrough, then the tutorials' list.
    await page.getByRole("button", { name: /^(Leave|Exit|Back)/ }).first().click();
    await expect(card(page)).toBeVisible({ timeout: 20_000 });
    await expect(tour(page)).toHaveCount(0);
    await card(page).getByRole("button", { name: "Close" }).click();
    await expect(tour(page)).toBeVisible();
    await tour(page).getByRole("button", { name: "Skip" }).click();
    await expect(tutorials(page)).toBeVisible({ timeout: 15_000 });

    // The same account signed in from the link on another device, and the invite closed: the walkthrough is on home then.
    const other = await (await browser.newContext({ ...test.info().project.use })).newPage();
    await signInOn(other);
    await other.goto(`/lobby/${await lobby()}`);
    await other.getByRole("button", { name: SIGN_UP_LINES.have, exact: true }).click();
    await other.getByLabel(SIGN_UP_LINES.who, { exact: true }).fill(name);
    await other.getByLabel("Password", { exact: true }).fill(PASS);
    await other.locator(".landing-signin").getByRole("button", { name: "Sign in", exact: true }).click();
    await alone(other);
    await join(other).getByRole("button", { name: "Close" }).click();
    await expect(tour(other)).toBeVisible();
  });
});

test.describe("a new account's first moments", () => {
  test.use({ tutorialSeen: false, tutorialsTaken: false });

  for (const email of [false, true])
    test(`${email ? "with an email, its card first, then" : "from the sign-up,"} the walkthrough, then the tutorials' list (Eric, Jan 1)`, async ({ page }) => {
      await signInOn(page);
      await page.goto("/");
      const name = `Fay${tag()}`;
      await signUp(page, name, email ? `${name}@example.com` : undefined);
      const list = page.getByTestId("tutorials");
      if (email) {
        const card = page.getByRole("dialog", { name: "Confirm your email" });
        await expect(card).toBeVisible({ timeout: 20_000 });
        await expect(page.getByRole("dialog")).toHaveCount(1);
        await card.getByRole("button", { name: "Close" }).click();
      }
      await expect(page.getByRole("dialog", { name: "Welcome walkthrough" })).toBeVisible({ timeout: 20_000 });
      await expect(list).toHaveCount(0);
      await page.locator(".wt-skip").click();
      await expect(list).toBeVisible({ timeout: 15_000 });
    });
});

test("the phone's keyboard never covers the field being filled or its button: every form and card with a text box, at each phone's size @phone-only", async ({ page }) => {
  test.setTimeout(120_000);
  // (No real keyboard here: the part of the screen it leaves, visualViewport, gets shorter, as a phone's does.)
  await page.addInitScript(() => {
    const left = new EventTarget();
    let keys = 0;
    Object.defineProperties(left, { height: { get: () => innerHeight - keys }, width: { get: () => innerWidth }, offsetTop: { get: () => 0 } });
    Object.defineProperty(window, "visualViewport", { value: left });
    (window as unknown as { keyboard: (px: number) => void }).keyboard = (px) => ((keys = px), left.dispatchEvent(new Event("resize")));
  });
  await signInOn(page);
  let user: object = {};
  await page.route(/\/api\/me(\?.*)?$/, async (r) => {
    const real = (await (await r.fetch()).json()) as { user: object };
    await r.fulfill({ json: { ...real, user: { ...real.user, ...user } } });
  });
  const landing = (then: () => Promise<void>) => async () => ((user = {}), await page.goto("/"), await then());
  const settings = (button: number, has: boolean) => async () => {
    user = { signedIn: true, name: "Knight", password: has, typedEmail: "knight@example.com" };
    await page.goto("/settings");
    await page.locator(".settings-row > button").nth(button).click();
  };
  const press = (name: string) => page.getByRole("button", { name, exact: true }).click();
  /** Each form: how it opens, its box, and the fields whose button must stay in view with them. */
  const forms: [string, () => Promise<unknown>, string, string[]][] = [
    ["Create your account", landing(async () => undefined), ".signin-box", ["username", "new-password", "email"]],
    ["Sign in", landing(() => press(SIGN_UP_LINES.have)), ".signin-box", ["username", "current-password"]],
    ["Set a password", settings(0, false), ".password-card", ["new-password"]],
    ["Change your password", settings(0, true), ".password-card", ["current-password", "new-password"]],
    ["Confirm your email", settings(1, true), ".confirm-email", ["current-password"]],
    ["Pick your username", () => page.goto("/?scene=pick-name"), ".pick-name", ["username"]],
    ["Edit name & icon", () => page.goto("/?scene=edit-name"), ".fd-sheet", [""]],
    ["The emailed trade check", () => page.goto("/?scene=trade-check-sent"), ".trade-check", ["one-time-code"]],
  ];
  for (const [width, height, keys] of [[440, 786, 336], [390, 664, 284], [360, 640, 260], [320, 568, 253]] as const) {
    await page.setViewportSize({ width, height });
    for (const [name, open, box, fields] of forms) {
      await open();
      const form = page.locator(box);
      await expect(form, name).toBeVisible();
      await form.evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)));
      const before = await form.boundingBox();
      // (Each empty field's words are whole in it.)
      const tight = await form.locator("input:not([hidden])").evaluateAll((els) =>
        (els as HTMLInputElement[]).flatMap((el) => {
          const pen = document.createElement("canvas").getContext("2d")!;
          const css = getComputedStyle(el);
          const words = getComputedStyle(el, "::placeholder");
          pen.font = `${words.fontWeight} ${words.fontSize} ${words.fontFamily}`;
          return pen.measureText(el.placeholder).width > 0.97 * (el.clientWidth - parseFloat(css.paddingLeft) - parseFloat(css.paddingRight)) ? [el.placeholder] : [];
        }),
      );
      expect(tight, `${name}, ${width}x${height}: cut off`).toEqual([]);
      for (const [i, field] of fields.entries()) {
        await form.locator(field ? `input[autocomplete="${field}"]:not([hidden])` : "input").first().focus();
        if (!i) await page.evaluate((px) => (window as unknown as { keyboard: (px: number) => void }).keyboard(px), keys);
        await expect
          .poll(
            () =>
              form.evaluate((el, px) => {
                const at = (e: Element) => e.getBoundingClientRect();
                const button = el.querySelector("button[type=submit], .fd-btn.primary")!;
                return at(document.activeElement!).top >= 0 && at(button).bottom <= innerHeight - px;
              }, keys),
            { message: `${name}, ${field || "name"}, ${width}x${height}` },
          )
          .toBe(true);
      }
      // (The keyboard gone, a card is back in its place. A form that's part of its page stays where the page scrolled.)
      await page.evaluate(() => (window as unknown as { keyboard: (px: number) => void }).keyboard(0));
      if (box !== ".signin-box" && box !== ".pick-name" && box !== ".trade-check") expect(await form.boundingBox(), `${name}, ${width}x${height}: back in its place`).toEqual(before);
    }
  }
});

test("a 1 v 1 under way, on an account with no username yet: a reload and the front page both go back into the game, and the username is asked for after it", async ({ browser }) => {
  test.setTimeout(3 * 60_000);
  const [a, b] = await Promise.all(["Ann Name", "Bo Name"].map(async (name) => {
    const page = await (await browser.newContext({ ...test.info().project.use })).newPage();
    await named(page, name);
    await page.goto(`/1v1?nolanding&debug&pool=name-${test.info().project.name}-${test.info().repeatEachIndex}`);
    return page;
  }));
  await expect(a!.locator(".dv-status")).toContainText(/first move/, { timeout: 60_000 });
  // (Both have moved: a game nobody begins ends by itself.)
  const [white, black] = (await a!.evaluate(() => (window as any).duel.snapshot().you)) === "w" ? [a!, b!] : [b!, a!];
  for (const [p, uci, n] of [[white, "e2e4", 1], [black, "e7e5", 2]] as const) {
    await p.evaluate((m) => (window as any).duel.move(m), uci);
    for (const q of [white, black]) await expect.poll(() => q.evaluate(() => (window as any).duel.snapshot().moves.length)).toBe(n);
  }
  await localSql(a!, "UPDATE users SET pick_name = 1 WHERE id = ?", await pageAccountId(a!));
  // The game's server 2 s late, the account in long before it: every frame until the game, whether the username was asked for.
  await a!.routeWebSocket(/\/ws(\?|$)/, (ws) => {
    const server = ws.connectToServer();
    const open = Date.now() + 2000;
    server.onMessage((m) => void setTimeout(() => ws.send(m), Math.max(0, open - Date.now())));
  });
  await a!.addInitScript(() => {
    const seen = ((window as any).__asked = { frames: 0, asked: 0 });
    const frame = () => {
      seen.frames++;
      if (document.querySelector(".pick-name")) seen.asked++;
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  });
  for (const how of ["a reload", "the front page"]) {
    if (how === "a reload") await a!.reload();
    else await a!.goto("/?nolanding&debug");
    await expect(a!.locator(".duel-screen .hb-container"), how).toBeVisible({ timeout: 30_000 });
    expect(await a!.evaluate(() => (window as any).__asked.asked), `${how}: frames asking for the username`).toBe(0);
  }
  // The game over and left: now it's asked.
  await b!.getByRole("button", { name: "Match options" }).click();
  await b!.getByRole("dialog", { name: "Match options" }).getByRole("button", { name: /Resign|Leave/ }).click();
  await b!.getByRole("alertdialog").getByRole("button", { name: /Resign|Leave/ }).click();
  await expect.poll(() => a!.evaluate(() => !!(window as any).duel?.snapshot().end)).toBe(true);
  await a!.goto("/?nolanding&debug");
  await expect(a!.locator(".pick-name")).toBeVisible({ timeout: 20_000 });
  for (const p of [a!, b!]) await p.context().close();
});

test("signing out with your 50 v 50 party up, searching or not, leaves it first: this page stays at the front door, never in the party's match, and nothing of the party is kept (Dec 30)", async ({ browser }) => {
  test.setTimeout(2 * 60_000);
  // (A computer's window: its side menu has Settings beside the party.)
  const page = await (await browser.newContext({ viewport: { width: 1280, height: 800 } })).newPage();
  await signInOn(page);
  const name = `Pia${tag()}`;
  await page.goto("/");
  await signUp(page, name);
  await closeWelcome(page);
  // (A lobby of its own, filled 25 s after it opens.)
  const home = `/?nolanding&debug&pool=so-${Date.now().toString(36).slice(-6)}&partyfill=25`;
  await page.goto(home);
  // (What this page says to its party, and to the lobby its search found.)
  let said: string[] = [];
  page.on("websocket", (ws) => /\/api\/(crowd\/party|lobby)\//.test(ws.url()) && ws.on("framesent", (f) => said.push(String(f.payload))));
  const party = () => page.evaluate(() => localStorage.getItem("brc.crowdparty.current"));
  for (const searching of [false, true]) {
    await pickMode(page, "50 v 50");
    await page.getByRole("radiogroup", { name: "Matchmaking" }).getByRole("radio", { name: /^Party/ }).click();
    await play(page).click();
    const find = page.getByRole("button", { name: "Find match" });
    await expect(find).toBeEnabled();
    expect(await party()).toMatch(/^[A-Z2-9]{5}$/);
    said = [];
    if (searching) {
      await find.click();
      await expect(page.locator(".fd-count-of")).toHaveText("/ 100", { timeout: 15_000 });
    }
    await page.locator(".fd-side").getByRole("button", { name: "Settings" }).click();
    await page.getByRole("button", { name: "Sign out", exact: true }).click({ timeout: 10_000 });
    await expect.poll(async () => (await me(page)).signedIn).toBe(false);
    expect(await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith("brc.crowdparty.")))).toEqual([]);
    expect(said.filter((m) => m === '{"t":"leave"}'), "the party is told, once, and so is the lobby").toHaveLength(searching ? 2 : 1);
    // (Past the lobby's fill: its match begins without this page.)
    if (searching) await page.waitForTimeout(30_000);
    await expect(page.getByRole("heading", { name: "Sign in", exact: true })).toBeVisible();
    if (searching) break;
    // (Signed in with no page up: a guest page's answer still on its way would put its guest's cookie over the account's.)
    await page.goto("about:blank");
    expect((await page.request.post("/api/auth/password", { data: { who: name, password: PASS } })).status()).toBe(200);
    expect((await me(page)).signedIn).toBe(true);
    await page.goto(home);
  }
  await page.context().close();
});

test("signing out while your Squads party's lobby waits leaves the lobby too: its match begins without this page (Dec 30)", async ({ browser }) => {
  test.setTimeout(2 * 60_000);
  // (A computer's window: its side menu has Settings beside the lobby.)
  const page = await (await browser.newContext({ viewport: { width: 1280, height: 800 } })).newPage();
  await signInOn(page);
  await page.goto("/");
  await signUp(page, `Sol${tag()}`);
  await closeWelcome(page);
  const said: string[] = [];
  page.on("websocket", (ws) => /\/api\/squads\/lobby\//.test(ws.url()) && ws.on("framesent", (f) => said.push(String(f.payload))));
  await page.goto(`/?nolanding&debug&pool=sq-${Date.now().toString(36).slice(-6)}`);
  await page.getByRole("radio", { name: /Squads/ }).click();
  await page.getByRole("radio", { name: /^Party/ }).click();
  await page.getByRole("dialog", { name: "Squads party" }).getByRole("button", { name: "Create a party" }).click();
  await page.getByRole("button", { name: /^PLAY · 1 player/ }).click();
  await expect(page.locator(".fd-queue-mode")).toHaveText("Squads · 8 squads of 4", { timeout: 20_000 });
  await page.locator(".fd-side").getByRole("button", { name: "Settings" }).click();
  await page.getByRole("button", { name: "Sign out", exact: true }).click({ timeout: 5_000 });
  await expect.poll(async () => (await me(page)).signedIn).toBe(false);
  expect(said.filter((m) => m === '{"t":"leave"}'), "the lobby is told, once").toHaveLength(1);
  // (Past the lobby's fill, 8 s here.)
  await page.waitForTimeout(15_000);
  await expect(page.getByRole("heading", { name: "Sign in", exact: true })).toBeVisible();
  expect(new URL(page.url()).pathname).toBe("/");
  expect(await page.evaluate(() => Object.keys(localStorage).filter((k) => /^brc\.(squads\.|party\.)/.test(k)))).toEqual([]);
  await page.context().close();
});

/** The lobby this device goes back to, once its seat there is kept (the count is on screen before the lobby's welcome brings it). */
const keptLobby = async (page: Page) => {
  const code = () => page.evaluate(() => [localStorage.getItem("brc.current")].find((c) => c && localStorage.getItem(`brc.lobby.${c}`)) ?? "");
  await expect.poll(code, { timeout: 15_000 }).toMatch(/^[A-Z2-9]{5}$/);
  return code();
};

test("signing out on Settings loaded again gives up the lobby seat this device only remembers (Dec 30)", { tag: "@phone-only" }, async ({ page }) => {
  await signInOn(page);
  await page.goto("/");
  await signUp(page, `Rem${tag()}`);
  await closeWelcome(page);
  // (In the lobby, then Settings opened by its address: the page isn't in the lobby, its seat still is.)
  await page.goto(`/?nolanding&debug&pool=rem-${Date.now().toString(36).slice(-6)}`);
  await pickMode(page, "50 v 50");
  await play(page).click();
  await expect(page.locator(".fd-count-of")).toHaveText("/ 100", { timeout: 15_000 });
  const code = await keptLobby(page);
  const said: string[] = [];
  page.on("websocket", (ws) => ws.url().includes(`/api/lobby/${code}`) && ws.on("framesent", (f) => said.push(String(f.payload))));
  // (The leave's own socket a second late, as a slow line makes it: the session ends only once it's said, or the lobby refuses it and
  // begins the match with this seat.)
  await page.routeWebSocket(new RegExp(`/api/lobby/${code}`), async (ws) => {
    await new Promise((done) => setTimeout(done, 1000));
    ws.connectToServer();
  });
  await page.goto("/settings?nolanding");
  await page.getByRole("button", { name: "Sign out", exact: true }).click({ timeout: 10_000 });
  await expect.poll(async () => (await me(page)).signedIn).toBe(false);
  await expect.poll(() => said.filter((m) => m === '{"t":"leave"}').length, { message: "the lobby is told, once" }).toBe(1);
  expect(await page.evaluate((c) => Object.keys(localStorage).filter((k) => k === "brc.current" || k === `brc.lobby.${c}`), code)).toEqual([]);
});

test("a sign-out still waiting for its lobby: the page loaded again is signed out, and a queue joined meanwhile is left too (Dec 30)", { tag: "@phone-only" }, async ({ page }) => {
  test.setTimeout(2 * 60_000);
  await signInOn(page);
  const name = `Lee${tag()}`;
  await page.goto("/");
  await signUp(page, name);
  await closeWelcome(page);
  const said: string[] = [];
  page.on("websocket", (ws) => /\/api\/lobby\//.test(ws.url()) && ws.on("framesent", (f) => said.push(`${ws.url().split("/").at(-2)} ${f.payload}`)));
  /** In a lobby, then Settings loaded by its address, where the leave's own socket waits for `go`. */
  let first = "";
  let gone = Promise.resolve();
  let go = () => {};
  await page.routeWebSocket(/\/api\/lobby\//, async (ws) => {
    // (Every try of it: a socket held for long is given up and tried again.)
    if (first && ws.url().includes(first)) await gone;
    ws.connectToServer();
  });
  const signOutHeld = async () => {
    first = "";
    await page.goto(`/?nolanding&debug&pool=wait-${Date.now().toString(36).slice(-6)}`);
    await pickMode(page, "50 v 50");
    await play(page).click();
    await expect(page.locator(".fd-count-of")).toHaveText("/ 100", { timeout: 15_000 });
    first = await keptLobby(page);
    gone = new Promise((done) => (go = done));
    await page.goto("/settings?nolanding");
    await page.getByRole("button", { name: "Sign out", exact: true }).click({ timeout: 10_000 });
  };
  // (That wait ends here only when the test says so, however slow the computer.)
  await page.addInitScript((most) => {
    const real = window.setTimeout;
    window.setTimeout = ((fn: () => void, ms?: number) => real(fn, ms === most ? 60_000 : ms)) as typeof window.setTimeout;
  }, LEAVING.confirmWaitMs);
  // (No route left as the page goes: the browser drops what a closing page sends while Playwright is stopping requests for one.)
  await page.unrouteAll();
  await signOutHeld();
  await page.reload();
  await expect.poll(async () => (await me(page)).signedIn).toBe(false);
  await page.goto("about:blank");
  await signInOn(page);
  expect((await page.request.post("/api/auth/password", { data: { who: name, password: PASS } })).status()).toBe(200);
  await signOutHeld();
  // (Its button greyed while it waits, in its place.)
  await expect(page.getByRole("button", { name: "Sign out", exact: true })).toBeDisabled();
  await page.getByRole("button", { name: "Back" }).first().click();
  await pickMode(page, "50 v 50");
  await play(page).click();
  const second = await keptLobby(page);
  expect(second).not.toBe(first);
  const out = page.waitForResponse("**/api/auth/logout");
  go();
  expect((await out).status()).toBe(200);
  expect((await me(page)).signedIn).toBe(false);
  await expect.poll(() => said.filter((m) => m.endsWith(' {"t":"leave"}')).sort()).toEqual([`${first} {"t":"leave"}`, `${second} {"t":"leave"}`].sort());
});

/** Two accounts, this page on the first: `as` signs its browser in to either, the page as it was. */
async function twoAccounts(page: Page, browser: Browser) {
  await signInOn(page);
  const [mine, other] = [`Max${tag()}`, `Sam${tag()}`];
  const elsewhere = await browser.newContext(test.info().project.use);
  const q = await elsewhere.newPage();
  await signInOn(q);
  await q.goto("/");
  await signUp(q, other);
  await closeWelcome(q);
  await elsewhere.close();
  await page.goto("/");
  await signUp(page, mine);
  await closeWelcome(page);
  const as = async (who: string) => expect((await page.request.post("/api/auth/password", { data: { who, password: PASS } })).status()).toBe(200);
  return { mine, other, as };
}

test("a sign-out or a delete is for the account the page shows (Dec 30)", async ({ page, browser }) => {
  const { mine, other, as } = await twoAccounts(page, browser);
  const shows = (who: string) => expect(page.locator(".settings-row, .fd-toggle").filter({ hasText: who }).first()).toBeVisible();
  await page.goto("/settings");
  await shows(mine);
  await as(other);
  await page.getByRole("button", { name: "Sign out", exact: true }).click();
  await expect(page.getByText("Another account is signed in.")).toBeVisible();
  await shows(other);
  expect(await me(page)).toMatchObject({ name: other, signedIn: true });
  await as(mine);
  await page.goto("/settings");
  await shows(mine);
  await as(other);
  await page.getByRole("button", { name: "Delete account" }).click();
  const box = page.getByRole("group").filter({ has: page.locator("#fd-delete-title") });
  await box.locator(".fd-btn.danger").click();
  await expect(box.getByRole("alert")).toBeVisible();
  expect(await me(page)).toMatchObject({ name: other, signedIn: true });
  await as(mine);
  expect(await me(page)).toMatchObject({ name: mine, signedIn: true });
});

test("a new password is for the account its card opened for (Dec 30)", async ({ page, browser }) => {
  const { mine, other, as } = await twoAccounts(page, browser);
  await page.goto("/settings");
  await page.getByRole("button", { name: "Change your password" }).click();
  const card = page.locator(".password-card");
  await expect(card).toBeVisible();
  await as(other);
  if (await card.locator('[autocomplete="current-password"]').count()) await card.locator('[autocomplete="current-password"]').fill(PASS);
  await card.locator('[autocomplete="new-password"]').fill("nine quiet harbors");
  // (Asked twice: the page has read its account again by the second.)
  for (let n = 0; n < 2; n++) {
    const answer = page.waitForResponse((r) => r.url().endsWith("/api/me/password"));
    await card.locator('[type="submit"]').click();
    expect((await answer).status()).toBe(409);
    await expect(card.getByRole("status")).toHaveText("Another account is signed in.");
  }
  // Both passwords are as they were.
  await as(mine);
  await as(other);
});
