import { expect, type Page } from "@playwright/test";
import { asServerAdmin, asSignedIn, createLobbyFromHome, joinFromInvite, named, test } from "./helpers.ts";
import { rot13 } from "../packages/server/src/text-filter.ts";
import { plainTag } from "./plain-tag.ts";

/**
 * Chat moderation (docs/areas/chat.md, "Moderation"): mute a player from their name (by account, on this device), report
 * them from their profile (fair play's report), a moderator's chat ban from fair play's review page (the player can't
 * send, sees why, and gets a notice once), and the name filter. (Finding a player by id or profile link: the unit test.) The moderator is an admin: the local Worker's ADMIN_EMAILS has a chat moderator's email per project
 * (playwright.config.ts, asServerAdmin).
 */

const run = plainTag(4, { names: ["Ann", "Bo", "AnnR", "BoR"] });
/** A slur from the filter's list (written ROT13-encoded, as in the list), with digits for two letters. */
const blocked = `x${rot13("avttre").replace("i", "1").replace("e", "3")}`;

const lobbyChat = (p: Page) => p.locator(".lobby-chat-box .qchat-lobby");

test("chat moderation: mute from a name, a report from the profile, a moderator's chat ban and its notice, the name filter", async ({ browser }, info) => {
  test.setTimeout(3 * 60_000);
  test.skip(info.project.name !== "phone", "one run covers it (the panels are the same on a computer; the review page is the server's)");
  const opts = info.project.use;
  const ann = await (await browser.newContext({ ...opts })).newPage();
  const bo = await (await browser.newContext({ ...opts })).newPage();
  const [annName, boName] = [`Ann${run}`, `Bo${run}`];
  await named(ann, annName);
  await named(bo, boName);

  // Ann makes a private lobby; Bo joins with the invite. Bo says hello.
  await ann.goto("/?debug&mode=crowd");
  await createLobbyFromHome(ann);
  await expect(ann.getByRole("heading", { name: /^Lobby [A-Z0-9]{5}$/ })).toBeVisible();
  const code = (await ann.locator(".invite-code").textContent())!.trim();
  // (Bo signed in with chat on: a guest sends nothing since Dec 3. He sends a quick line with the field's quick chat button.)
  await bo.goto("/?debug");
  await expect(bo.getByRole("button", { name: "PLAY", exact: true })).toBeVisible();
  await asSignedIn(bo);
  expect((await bo.request.patch("/api/me", { data: { chatOn: true } })).status()).toBe(200);
  await bo.goto(`/lobby/${code}?debug`);
  await joinFromInvite(bo);
  await expect(ann.locator(".lobby-players li")).toHaveCount(2);
  for (const p of [ann, bo]) await expect.poll(() => p.evaluate(() => (window as any).match.chat.enabled)).toBe(true);
  await lobbyChat(bo).getByRole("button", { name: "Quick chat: your lines" }).click();
  await lobbyChat(bo).locator(".qtype .qchip", { hasText: "Good luck!" }).click();
  const boLine = lobbyChat(ann).locator(".qline", { hasText: "Good luck!" }).filter({ hasText: boName });
  await expect(boLine).toBeVisible();

  // Mute, one tap from the name (the menu: Profile, Mute): the line goes, and stays gone after a reload.
  await boLine.getByRole("button", { name: `${boName}: profile or mute`, exact: true }).click();
  const menu = lobbyChat(ann).locator(".qmenu");
  await expect(menu.getByRole("button")).toHaveText(["Profile", "Mute", "✕"]);
  await ann.screenshot({ path: info.outputPath("chat-mod-menu-phone.png") });
  await menu.getByRole("button", { name: "Mute", exact: true }).click();
  await expect(boLine).toHaveCount(0);
  await expect(lobbyChat(ann).locator(".qfeed-empty", { hasText: `Muted: ${boName}` })).toBeVisible();
  await ann.reload();
  await expect.poll(() => ann.evaluate(() => (window as any).match?.chat?.enabled ?? false)).toBe(true);
  await expect(lobbyChat(ann).locator(".qfeed-empty", { hasText: `Muted: ${boName}` })).toBeVisible();
  await expect(boLine).toHaveCount(0);
  expect(await ann.evaluate(() => JSON.parse(localStorage.getItem("brc.muted") ?? "[]").length)).toBe(1);
  // Unmuted from the chat's options: his line comes back.
  await lobbyChat(ann).getByRole("button", { name: "Chat options", exact: true }).click();
  await lobbyChat(ann).getByRole("button", { name: `Unmute ${boName}`, exact: true }).click();
  await lobbyChat(ann).getByRole("button", { name: "Done", exact: true }).click();
  await expect(boLine).toBeVisible();
  expect(await ann.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);

  // Reporting is fair play's, from the profile: Ann taps Bo's name, Profile, Report, "Offensive name or icon".
  await boLine.getByRole("button", { name: `${boName}: profile or mute`, exact: true }).click();
  await menu.getByRole("button", { name: "Profile", exact: true }).click();
  const profile = ann.locator(".fd-overlay");
  // (Oct 28: Report is in the public profile's ••• menu.)
  await profile.getByRole("button", { name: "More options" }).click();
  await ann.getByRole("menuitem", { name: "Report", exact: true }).click();
  await ann.getByRole("button", { name: "Offensive name or icon", exact: true }).click();
  await expect(ann.getByText("Thanks, we'll look into it.")).toBeVisible();
  await ann.getByRole("dialog").getByRole("button", { name: "Close", exact: true }).click();
  await profile.getByRole("button", { name: "Back", exact: true }).click();
  await expect(boLine).toBeVisible();

  // A moderator, on a phone: Bo is in fair play's open cases (the report opened one); his page has the chat section.
  // A chat ban for a day, with a note.
  const mod = await (await browser.newContext({ ...opts })).newPage();
  await asServerAdmin(mod, "chat");
  // (Each decision asks first, Dec 23.)
  mod.on("dialog", (d) => void d.accept());
  await mod.goto("/admin/fairplay");
  await mod.getByRole("link", { name: boName, exact: true }).click();
  await expect(mod.getByRole("heading", { name: boName, exact: true })).toBeVisible();
  await expect(mod.getByRole("cell", { name: "Offensive name or icon", exact: true })).toBeVisible();
  await expect(mod.getByText(/^Chat: open/)).toBeVisible();
  await mod.locator('input[name="chat_reason"]').fill("e2e: a chat ban");
  await mod.locator('input[name="chat_note"]').fill("Keep it friendly.");
  expect(await mod.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
  await mod.screenshot({ path: info.outputPath("chat-mod-review-phone.png"), fullPage: true });
  await mod.getByRole("button", { name: "Chat ban 1 day", exact: true }).click();
  await expect(mod.locator(".card").first()).toHaveText("Done.");
  await expect(mod.getByText(/^Chat: chat ban until/)).toBeVisible();

  // Bo can't send (the lobby read his ban as he joined... and reads it again as he chats): his field says why, greyed with its
  // buttons, and nothing reaches Ann. (Up to CHAT_MOD.recheckMs for a ban decided while he's seated.)
  const boField = lobbyChat(bo).getByRole("textbox", { name: "Send a message" });
  await expect(async () => {
    await boField.fill("hello again", { timeout: 2_000 });
    await boField.press("Enter");
    await expect(boField).toBeDisabled({ timeout: 2_000 });
  }).toPass({ timeout: 45_000 });
  await expect(boField).toHaveAttribute("placeholder", /^Your chat is off until .+: a moderator's decision\.$/);
  for (const name of ["Quick chat: your lines", "Emoji", "Send"]) await expect(lobbyChat(bo).getByRole("button", { name, exact: true })).toBeDisabled();
  const before = await lobbyChat(ann).locator(".qline").count();
  await bo.evaluate(() => (window as any).match.send({ t: "chat", say: "gg" }));
  await ann.waitForTimeout(1_000);
  // (A line's own words, exactly: a whole line's text is the icon, the name and the words, and `hasText` is a substring in any case, so
  // "♟Bo4tigGood luck!" (a run's name ending in "g", then "Good") read as a "GG": the flaky "Expected: 0 · Received: 1", Nov 2.)
  await expect(lobbyChat(ann).locator(".qline .qline-text", { hasText: /^GG$/ })).toHaveCount(0);
  expect(await lobbyChat(ann).locator(".qline").count()).toBe(before);

  // Home (Leave, then the app opened again): the notice, once, with the note. Gone for good after "Got it", moving
  // around the app included.
  await bo.getByRole("button", { name: "Leave", exact: true }).click();
  await expect(bo.getByRole("button", { name: "PLAY", exact: true })).toBeVisible();
  await bo.reload();
  const notice = bo.getByRole("dialog", { name: "Your chat is off" });
  await expect(notice).toContainText("A moderator turned your chat off until");
  await expect(notice).toContainText("Keep it friendly.");
  await notice.getByRole("button", { name: "Got it", exact: true }).click();
  await expect(notice).toHaveCount(0);
  // (Your profile: "View profile" on your card on a phone, the side menu's Profile on a computer.)
  await bo.getByRole("button", { name: "View profile", exact: true }).or(bo.getByRole("navigation", { name: "Menu" }).getByRole("button", { name: "Profile" })).filter({ visible: true }).first().click();
  await bo.getByRole("button", { name: "Back", exact: true }).click();
  await expect(bo.getByRole("button", { name: "PLAY", exact: true })).toBeVisible();
  await expect(notice).toHaveCount(0);
  await bo.reload();
  await expect(bo.getByRole("button", { name: "PLAY", exact: true })).toBeVisible();
  await expect(notice).toHaveCount(0);
  // The global chat (a computer's) refuses him too.
  expect((await bo.request.post("/api/chat", { data: { say: "gg" } })).status()).toBe(403);

  // A moderator's reset holds (Dec 3): Bo is "Player" with a pawn, and his edit sheet shows the name field and both buttons greyed,
  // with why, in the same place as before (nothing hidden); the server refuses a change. "Let them change name and icon" frees them.
  await mod.locator('input[name="chat_reason"]').fill("e2e: a rude name");
  await mod.getByRole("button", { name: "Reset name and icon", exact: true }).click();
  await expect(mod.getByText(/Name and icon: held since/)).toBeVisible();
  await bo.reload();
  await bo.getByRole("button", { name: "View profile", exact: true }).or(bo.getByRole("navigation", { name: "Menu" }).getByRole("button", { name: "Profile" })).filter({ visible: true }).first().click();
  await bo.getByRole("button", { name: "Edit name & icon", exact: true }).click();
  const sheet = bo.getByRole("dialog", { name: "Edit name & icon" });
  await expect(sheet.getByLabel("Your name")).toHaveValue("Player");
  await expect(sheet.getByLabel("Your name")).toBeDisabled();
  await expect(sheet.getByRole("button", { name: "Save name", exact: true })).toBeDisabled();
  await expect(sheet.getByRole("button", { name: "Edit your icon", exact: true })).toBeDisabled();
  await expect(sheet.locator(".edit-name-line")).toHaveText("A moderator reset your name and icon, so you can't change them.");
  expect((await bo.request.patch("/api/me", { data: { name: boName } })).status()).toBe(403);
  await mod.locator('input[name="chat_reason"]').fill("e2e: a new name agreed");
  await mod.getByRole("button", { name: "Let them change name and icon", exact: true }).click();
  await expect(mod.getByText(/Name and icon: theirs to change/)).toBeVisible();
  expect((await bo.request.patch("/api/me", { data: { name: boName } })).status()).toBe(200);

  // The name filter: a new device asking for a slur as its name (even dressed up) is "Player", in its profile and its
  // lobby seat; a profile can't take one.
  const cy = await (await browser.newContext({ ...opts })).newPage();
  await named(cy, blocked);
  await cy.goto(`/lobby/${code}?debug`);
  await joinFromInvite(cy);
  await expect(ann.locator(".lobby-players li")).toHaveCount(2);
  await expect(ann.locator(".lobby-players")).toContainText("Player");
  await expect(ann.locator(".lobby-players")).not.toContainText(blocked);
  expect(await cy.evaluate(() => fetch("/api/me").then((r) => r.json()).then((p) => p.user.name))).toBe("Player");
  await ann.getByRole("button", { name: "Leave", exact: true }).click();
  await ann.getByRole("button", { name: "View profile", exact: true }).or(ann.getByRole("navigation", { name: "Menu" }).getByRole("button", { name: "Profile" })).filter({ visible: true }).first().click();
  await ann.getByRole("button", { name: "Edit name & icon", exact: true }).click();
  await ann.getByLabel("Your name").fill(blocked);
  await ann.getByRole("button", { name: "Save name", exact: true }).click();
  await expect(ann.getByRole("dialog", { name: "Edit name & icon" }).locator(".edit-name-line")).toHaveText("That name isn't allowed. Pick another one.");
  expect(await ann.evaluate(() => fetch("/api/me").then((r) => r.json()).then((p) => p.user.name))).toBe(annName);
});

test("a chat report from the profile (Dec 3): Ann reports what Bo typed in a lobby; the moderator's page shows his line, from the server's copy", async ({ browser }, info) => {
  test.setTimeout(3 * 60_000);
  test.skip(info.project.name !== "phone", "one run covers it (the sheet is the same on a computer; the review page is the server's)");
  const opts = info.project.use;
  const [annName, boName] = [`AnnR${run}`, `BoR${run}`];
  // Both signed in with chat on: they type in the lobby's chat.
  const open = async (name: string) => {
    const p = await (await browser.newContext({ ...opts })).newPage();
    await named(p, name);
    await p.goto("/?debug&mode=crowd");
    await expect(p.getByRole("button", { name: "PLAY", exact: true })).toBeVisible();
    const id = await asSignedIn(p);
    expect((await p.request.patch("/api/me", { data: { chatOn: true } })).status()).toBe(200);
    await p.reload();
    await expect(p.getByRole("button", { name: "PLAY", exact: true })).toBeVisible();
    return { p, id };
  };
  const { p: ann } = await open(annName);
  const { p: bo, id: boId } = await open(boName);
  await createLobbyFromHome(ann);
  await expect(ann.getByRole("heading", { name: /^Lobby [A-Z0-9]{5}$/ })).toBeVisible();
  const code = (await ann.locator(".invite-code").textContent())!.trim();
  await bo.goto(`/lobby/${code}?debug`);
  await joinFromInvite(bo);
  await expect(ann.locator(".lobby-players li")).toHaveCount(2);
  for (const p of [ann, bo]) await expect.poll(() => p.evaluate(() => (window as any).match.chat.enabled)).toBe(true);
  const said = "you play like a potato";
  await lobbyChat(bo).getByRole("textbox", { name: "Send a message" }).fill(said);
  await lobbyChat(bo).getByRole("textbox", { name: "Send a message" }).press("Enter");
  const boLine = lobbyChat(ann).locator(".qline", { hasText: said }).filter({ hasText: boName });
  await expect(boLine).toBeVisible();

  // Ann: his name, Profile, ••• Report, "Something they typed in chat". The sheet sends no words: the server reads his from the lobby.
  await boLine.getByRole("button", { name: `${boName}: profile or mute`, exact: true }).click();
  await lobbyChat(ann).locator(".qmenu").getByRole("button", { name: "Profile", exact: true }).click();
  const profile = ann.locator(".fd-overlay");
  await profile.getByRole("button", { name: "More options" }).click();
  await ann.getByRole("menuitem", { name: "Report", exact: true }).click();
  const sheet = ann.getByRole("dialog");
  await expect(sheet.getByRole("button")).toHaveText(["✕", "Cheating", "Offensive name or icon", "Something they typed in chat", "Something else"]);
  // (A still of the sheet once its slide-in is over.)
  await ann.locator(".fd-sheet-scrim").evaluate((el) => Promise.all(el.getAnimations({ subtree: true }).map((a) => a.finished)));
  await ann.screenshot({ path: info.outputPath("chat-report-sheet-phone.png") });
  await sheet.getByRole("button", { name: "Something they typed in chat", exact: true }).click();
  await expect(ann.getByText("Thanks, we'll look into it.")).toBeVisible();

  // The moderator: Bo's page lists the report with his line, said in this match.
  const mod = await (await browser.newContext({ ...opts })).newPage();
  await asServerAdmin(mod, "chat");
  await mod.goto(`/admin/fairplay/case/${boId}`);
  await expect(mod.getByRole("heading", { name: boName, exact: true })).toBeVisible();
  // (The report's row, under Reports: the case's log has a row naming the reason too.)
  const row = mod.getByRole("row").filter({ hasText: `“${said}”` });
  await expect(row).toContainText("Something they typed in chat");
  await expect(row).toContainText(`in match ${code}`);
  await mod.locator(".card", { has: row }).screenshot({ path: info.outputPath("chat-report-review-phone.png") });
  expect(await mod.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
});
