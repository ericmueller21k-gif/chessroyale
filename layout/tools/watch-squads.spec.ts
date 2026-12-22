import { expect, type Page } from "@playwright/test";
import { asAdmin, test } from "../../e2e/helpers.ts";
import { SIX, THEME } from "./nine.ts";
import { account } from "./watch-account.ts";
import { only, shooter } from "./shots.ts";
/**
 * Squads, played for real in its test lobbies, signed in with friends and chat: the party sheet from the menu, the three votes, a Relay half with its options, a knocked-out or won round, Mercenary's shop with
 * something bought, its match, the final with its vote, and resigning. SQ_PARTS=party,votes,relay,shop,final. Read it with shots-report.py.
 */
const PARTS = (process.env.SQ_PARTS ?? "votes,relay,shop,final").split(",");
test.describe.configure({ mode: "parallel" });
const skip = (p: Page) => p.getByRole("button", { name: "Skip votes" }).click({ timeout: 40_000 });
const duty = (p: Page) => expect.poll(() => p.evaluate(() => { const s = (window as any).squads, m = s ? [...s.matches.values()].find((x: any) => x.state === "half" && x.sides.some((d: any) => d.seats.includes(s.myId))) : null; return !!m?.current?.duties.find((x: any) => x.players.includes(s.myId)) && !m.visible[s.myId]; }), { timeout: 100_000, intervals: [250] }).toBe(true);
for (const v of only(SIX))
  for (const part of PARTS)
    test(`squads ${part} on ${v.label} (${THEME})`, async ({ browser }) => {
      test.setTimeout(240_000);
      const page = await account(browser, v); await asAdmin(page);
      const { shoot, step, errors, save } = shooter(page, v, `sq-${part}`), wait = (ms: number) => page.waitForTimeout(ms);
      const options = async (n: string) => {
        const gear = page.locator(".mm-more").filter({ visible: true }); await (await gear.count() ? gear : page.getByRole("button", { name: /^(Options|Settings)$/ }).filter({ visible: true })).first().click(); await wait(600); await shoot(`${n}-options`);
        const resign = page.getByRole("dialog").getByRole("button", { name: /^(Resign|Leave|Exit)/ }).filter({ visible: true }).first();
        if (await resign.count()) { await resign.click(); await wait(500); await shoot(`${n}-resign`); await page.keyboard.press("Escape"); await wait(300); }
        await page.keyboard.press("Escape"); await wait(300);
      };
      if (part === "votes") {
        await page.goto("/squads/test?nolanding&debug&clock=90,0,3,0");
        for (let i = 0; i < 3; i++) await step(`vote-${i}`, async () => {
          await expect.poll(() => page.evaluate(() => (window as any).squads?.vote?.index), { timeout: 60_000 }).toBe(i); await wait(900); await shoot(`vote-${i}`);
          await page.locator(".vote-option:not(:disabled), .vote-card:not(:disabled)").first().click({ timeout: 4000 }).catch(() => null); await wait(900); await shoot(`vote-${i}-picked`);
          if (i === 0) await options("vote").catch((e) => errors.push(`vote options: ${String(e).slice(0, 100)}`));
        });
      }
      if (part === "relay") {
        await page.goto("/squads/test/relay?nolanding&debug&clock=90,0,3,0&mode=classic");
        await step("start", async () => { await skip(page); await expect(page.locator(".sq-game")).toBeVisible({ timeout: 30_000 }); await wait(500); await shoot("relay-opening"); });
        await step("duty", async () => { await duty(page); await wait(700); await shoot("relay-your-turn"); await page.getByRole("button", { name: "Cheat lines" }).click(); await wait(2500); await shoot("relay-cheat"); });
        await step("options", () => options("relay"));
        await step("next", async () => { await page.getByRole("button", { name: "Next round" }).first().click({ timeout: 8000 }); for (let i = 0; i < 4; i++) { await wait(1300); await shoot(`relay-after-${i}`); } });
      }
      if (part === "shop") {
        await page.goto(`/squads/test/pairs?${new URLSearchParams({ nolanding: "", debug: "", clock: process.env.SQ_CLOCK ?? "120,0,3,0", bots: "strong,blocks", mode: "mercenary", blockPoints: "5" })}`);
        await step("shop", async () => {
          await skip(page); await expect(page.locator(".mc-shop")).toBeVisible({ timeout: 25_000 }); await wait(600); await shoot("shop-first"); await page.getByRole("button", { name: "Got it" }).click(); await wait(400);
          for (const b of [/^Buy a Stockfish token for/, /^Buy a Shield for/, /^Buy a Time chip for/]) { await page.getByRole("button", { name: b }).click(); await wait(350); }
          await wait(700); await shoot("shop-bought");
        });
        await step("shop-options", () => options("shop"));
        await step("merc", async () => { await expect(page.locator(".mc-shop")).toHaveCount(0, { timeout: 70_000 }); await duty(page); await wait(600); await shoot("merc-your-turn"); await page.getByRole("button", { name: /^Block/ }).first().click({ timeout: 6000 }); await wait(500); await shoot("merc-block"); });
        // (SQ_CLOCK="8,0,3,0": a clock that runs out at once, for the standings in sudden death.)
        if (process.env.SQ_CLOCK) await step("sudden", async () => { await expect(page.locator(".sq-clock.sd").first()).toBeAttached({ timeout: 60_000 }); await wait(500); await shoot("merc-sudden"); await wait(4000); await shoot("merc-sudden-2"); });
      }
      if (part === "final") {
        await page.goto("/squads/test/final?nolanding&debug&clock=90,0,3,0");
        await step("staging", async () => { await skip(page); await expect(page.locator(".sq-banner-title")).toBeVisible({ timeout: 30_000 }); await wait(500); await shoot("final-banner"); });
        await step("final", async () => { await duty(page); await wait(900); await shoot("final-your-vote"); await wait(1500); await shoot("final-picks"); });
        await step("resign", async () => { await options("final"); });
        await step("results", async () => { await page.getByRole("button", { name: "Next round" }).first().click({ timeout: 8000 }); await expect(page.locator(".sq-results")).toBeVisible({ timeout: 40_000 }); await wait(3500); await shoot("final-results"); });
      }
      if (part === "party") {
        await step("party", async () => {
          await page.goto("/?nolanding"); await page.getByRole("button", { name: "PLAY", exact: true }).waitFor(); await page.getByRole("radio", { name: /^Squads/ }).filter({ visible: true }).first().click({ timeout: 6000 }); await wait(800); await shoot("squads-page");
          const picks = page.getByRole("radiogroup", { name: "Squads", exact: true }).getByRole("radio");
          for (let i = 0; i < (await picks.count()); i++) { if (await picks.nth(i).getAttribute("aria-disabled") !== null) continue; await picks.nth(i).click({ timeout: 6000 }); await wait(1000); await shoot(`squads-pick-${i}`); await page.keyboard.press("Escape"); await wait(400); }
        });
      }
      save(); console.log("SQ", part, v.id, JSON.stringify(errors)); await page.context().close();
    });
