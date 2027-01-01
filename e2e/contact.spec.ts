import { expect } from "@playwright/test";
import { asServerAdmin, localSql, test } from "./helpers.ts";

/**
 * The form at /contact and the admins' "Needs you" (Dec 31; docs/decisions/2026-12-31-contact-form.md): a message sent from the form, signed
 * out, is in the list with its words. No email service here, so its answer can't go out: the words typed are kept and the message stays
 * open. (The rules one by one: server contact.test.ts.)
 */
test("a message from /contact: Send waits for a topic and words, the form keeps its size, and an admin finds it under Needs you", async ({ page, browser }) => {
  const mark = `The board froze ${test.info().project.name} ${Date.now().toString(36)}`;
  await page.goto("/contact");
  const form = page.locator(".contact-form");
  const send = form.locator(".fd-btn");
  await expect(form.getByRole("radio")).toHaveCount(6);
  await expect(send).toBeDisabled();
  await form.getByLabel("Your email, for our answer").fill("pat@example.com");
  await form.getByLabel("Your message").fill(`${mark} <b>bold</b>`);
  await expect(form.getByRole("status")).toHaveText("Pick a topic.");
  await expect(send).toBeDisabled();
  await form.getByRole("radio", { name: "Something else" }).click();
  const before = (await form.boundingBox())!;
  await send.click();
  await expect(form.getByRole("status")).toHaveText("We got your message, and we'll answer by email.");
  await expect(form.getByLabel("Your message")).toHaveValue("");
  const after = (await form.boundingBox())!;
  expect([after.width, after.height]).toEqual([before.width, before.height]);

  const admin = await (await browser.newContext()).newPage();
  await admin.goto("/?debug");
  expect((await admin.request.get("/admin/needs")).status()).toBe(404);
  await asServerAdmin(admin);
  await admin.goto("/admin/needs");
  expect(await admin.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  // (Other tests' messages may wait here too.)
  const [mine] = await localSql<{ id: number }>(admin, "SELECT id FROM contact_messages WHERE message = ?", `${mark} <b>bold</b>`);
  await admin.getByRole("link", { name: `Message ${mine!.id}: something else`, exact: true }).click();
  await expect(admin.locator(".said")).toHaveText(`${mark} <b>bold</b>`);
  const answer = admin.getByLabel("Answer");
  await expect(answer).toHaveValue(/^Hi,\n\nThanks for writing\./);
  await answer.fill("Thanks, we're on it.");
  admin.on("dialog", (d) => void d.accept());
  await admin.getByRole("button", { name: "Send to their email" }).click();
  await expect(admin.getByText("Email isn't set up here.")).toBeVisible();
  await expect(answer).toHaveValue("Thanks, we're on it.");
});

test("every topic's words stay inside its button, picked or not, in each language on the smallest phone", { tag: "@phone-only" }, async ({ browser, baseURL }) => {
  for (const lang of ["es", "pt-BR", "fr", "de", "ru"]) {
    const ctx = await browser.newContext({ baseURL, viewport: { width: 360, height: 640 } });
    await ctx.addInitScript((l) => localStorage.setItem("brc.lang", l), lang);
    const page = await ctx.newPage();
    await page.goto("/contact");
    const topics = page.locator(".contact-form").getByRole("radio");
    await expect(topics).toHaveCount(6);
    await page.evaluate(() => document.fonts.ready.then(() => undefined));
    for (let i = 0; i < 6; i++) {
      await topics.nth(i).click();
      await expect(topics.nth(i)).toHaveAttribute("aria-checked", "true");
      const past = await topics.nth(i).evaluate((b) => {
        const r = document.createRange();
        r.selectNodeContents(b);
        const [words, box] = [r.getBoundingClientRect(), b.getBoundingClientRect()];
        return Math.max(box.left - words.left, words.right - box.right);
      });
      expect(past, `${lang}: topic ${i + 1}`).toBeLessThanOrEqual(0);
    }
    await ctx.close();
  }
});
