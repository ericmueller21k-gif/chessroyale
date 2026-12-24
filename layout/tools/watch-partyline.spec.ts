import { mkdirSync } from "node:fs";
import { expect } from "@playwright/test";
import { test } from "../../e2e/helpers.ts";
import { SIX, THEME } from "./nine.ts";
import { account } from "./watch-account.ts";
import { only } from "./shots.ts";
/** Home while your Squads party is in line (finding 122): two players in a party, the leader presses PLAY, then one goes home. PARTYLINE lines: the words by PLAY each second; pl-<who>-<n>--<size>.png. STILLS_OUT. */
const OUT = process.env.STILLS_OUT!; mkdirSync(OUT, { recursive: true }); test.describe.configure({ mode: "parallel" });
for (const v of only(SIX)) test(`the party in line, from home, on ${v.label} (${THEME})`, async ({ browser }) => {
  test.setTimeout(150_000); const a = await account(browser, v, { name: "Maximilian Wolfe" }), b = await account(browser, v, { name: "Bartholomew King" }), q = `?nolanding&debug&pool=pl-${v.width}-${Date.now().toString(36).slice(-5)}`;
  await a.goto(`/${q}`); await a.getByRole("radio", { name: /Squads/ }).click(); await a.getByRole("radio", { name: /^Party/ }).click(); await a.getByRole("button", { name: "Create a party" }).click();
  const code = (await a.locator(".sq-invite-code").textContent({ timeout: 20_000 }))!.trim(); await b.goto(`/squads/party/${code}${q}`); await b.getByRole("button", { name: "Join party" }).click(); await expect(a.locator(".sq-party-members li:not(.empty)")).toHaveCount(2); await a.waitForTimeout(800);
  await a.locator(".sq-party-play").click(); console.log(`PARTYLINE ${v.id} buttons: ${await a.evaluate(() => [...document.querySelectorAll("button")].filter((e) => e.checkVisibility()).map((e) => e.getAttribute("aria-label") || e.innerText).join(" ; ").replace(/\s+/g, " ").slice(0, 300))}`); await a.waitForTimeout(300); await a.screenshot({ path: `${OUT}/pl-a-line--${v.id}.png`, scale: "css" });
  for (const [who, p] of [["a", a], ["b", b]] as const) { const back = v.width < 1024 || v.phone ? p.locator("#app button").filter({ visible: true }).first() : p.getByRole("button", { name: "Main menu" }).filter({ visible: true }).first(); await back.click({ timeout: 3000 }).catch((e) => console.log(`PARTYLINE ${v.id} ${who} no way back: ${String(e).slice(0, 80)}`)); }
  for (let i = 0; i < 6; i++) { await a.waitForTimeout(700); for (const [who, p] of [["a", a], ["b", b]] as const) { await p.screenshot({ path: `${OUT}/pl-${who}-${i}--${v.id}.png`, scale: "css" }); console.log(`PARTYLINE ${v.id} ${who} ${i}: ${await p.evaluate(() => location.pathname + " | " + (document.querySelector<HTMLElement>("#app")!.innerText.match(/[^\n]*(Solo queue|in the lobby|bots fill|in line|Party ·)[^\n]*/g) ?? []).join(" / "))}`); } }
  await a.context().close(); await b.context().close();
});
