import { createHmac } from "node:crypto";
import { expect } from "@playwright/test";
import { TESTERS } from "@chessroyale/core";
import { asServerAdmin, localSql, switchesOff, test } from "./helpers.ts";
import { plainTag } from "./plain-tag.ts";

/**
 * The admins' Testers tab (Dec 23; docs/areas/accounts.md, "Beta testers"): an admin adds an email, that person signs up and has the coins,
 * and nothing their page is sent says they're a tester. No email service here: the code goes straight into the local database, and the
 * check, the account and the coins are the real server's. (The rules one by one: server testers.test.ts.)
 */
test("an admin adds an email, that person signs up and has the coins, and their own page is never told of the mark", async ({ page, browser }) => {
  const email = `tia-${test.info().project.name}-${Date.now().toString(36)}@example.com`;
  await page.goto("/?debug");
  // (Not an admin yet: what every admin page gives a player.)
  expect((await page.request.get("/admin/testers")).status()).toBe(404);
  await asServerAdmin(page);
  await page.goto("/admin/events");
  await page.locator("nav.tabs").getByRole("link", { name: "Testers" }).click();
  await expect(page.getByLabel("Coins")).toHaveValue(String(TESTERS.coins));
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Private note").fill("Plays at the club");
  await page.getByRole("button", { name: "Add tester" }).click();
  const card = page.locator(".card", { hasText: email });
  await expect(card).toContainText("Waiting");
  // Nothing wider than the screen, and Remove within it (0.9: a scroll stops on a whole pixel, so an edge can be a fraction of one off).
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  await card.getByRole("button", { name: "Remove" }).scrollIntoViewIfNeeded();
  await expect(card.getByRole("button", { name: "Remove" })).toBeInViewport({ ratio: 0.9 });

  // The person signs up on their own device.
  const tia = await (await browser.newContext()).newPage();
  await switchesOff(tia);
  const at = Date.now();
  const hash = createHmac("sha256", process.env.E2E_SIGNIN_KEY ?? "").update(`code:${email}:135790`).digest("hex");
  await localSql(tia, "INSERT INTO email_codes (email, code_hash, code_seed, expires_at, attempts, sent_at, hour_start, sends_this_hour) VALUES (?, ?, 'e2e', ?, 0, ?, ?, 1)", email, hash, at + 600_000, at, at);
  const signedUp = await tia.request.post("/api/auth/email/verify", { data: { email, code: "135790" } });
  expect(signedUp.status()).toBe(200);
  const answers = [await signedUp.text()];
  // Home, with every answer of the API's their page gets, then their download.
  const heard: Promise<string>[] = [];
  tia.on("response", (r) => void (r.url().includes("/api/") && heard.push(r.text().catch(() => ""))));
  await tia.goto("/");
  // (An account an emailed code made picks its username first, Dec 24.)
  await tia.getByLabel("Username", { exact: true }).fill(`Tia${plainTag(8, { names: ["Tia"] })}`);
  await tia.getByRole("button", { name: "Play", exact: true }).click();
  await expect(tia.getByRole("button", { name: "PLAY", exact: true })).toBeVisible();
  answers.push(...(await Promise.all(heard)), await (await tia.request.get("/api/me/data")).text());
  expect(answers.join("\n")).toContain(email);
  for (const a of answers) expect(a.replaceAll(email, "")).not.toMatch(/tester|Plays at the club/i);
  expect(await localSql(tia, "SELECT w.coins FROM wallets w JOIN users u ON u.id = w.user_id WHERE u.email = ?", email)).toEqual([{ coins: TESTERS.coins }]);

  // Auto chess against people, not open to everyone yet: her card opens on the choice of a bot or a player.
  const findPlayer = tia.getByRole("button", { name: "Find a player" });
  await tia.getByRole("dialog", { name: /Welcome Crate/ }).getByRole("button", { name: "OK" }).click();
  await tia.locator(".fd-auto-card").click();
  await expect(findPlayer).toBeEnabled();

  await page.reload();
  await expect(card).toContainText("Joined");
  await expect(card).toContainText("50,000 coins given");
  // Remove asks first.
  const asked = page.waitForEvent("dialog").then((d) => d.accept());
  await card.getByRole("button", { name: "Remove" }).click();
  await asked;
  await expect(page.getByText("Removed.")).toBeVisible();
  await expect(card).toHaveCount(0);
  // No longer a tester: the card opens on the bot game, as for any player.
  await tia.goto("/");
  await tia.locator(".fd-auto-card").click();
  await expect(tia.locator(".ac-root")).toBeVisible();
  await expect(findPlayer).toHaveCount(0);
});
