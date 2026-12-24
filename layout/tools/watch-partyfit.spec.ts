import { mkdirSync } from "node:fs";
import { expect } from "@playwright/test";
import { test } from "../../e2e/helpers.ts";
import { SIX, THEME } from "./nine.ts";
import { account } from "./watch-account.ts";
/** The Squads party's card at rest, for its leader: how tall PLAY, Leave the party and each row are, what the card cuts off, and whether it scrolls. PARTYFIT lines; pf--<size>.png. STILLS_OUT. */
const OUT = process.env.STILLS_OUT!; mkdirSync(OUT, { recursive: true });
for (const v of SIX) test(`the party's card fits on ${v.label} (${THEME})`, async ({ browser }) => {
  test.setTimeout(90_000); const p = await account(browser, v, { name: "Maximilian Wolfe" }); await p.goto(`/?nolanding&debug&pool=pf-${v.width}-${Date.now().toString(36).slice(-5)}`); await p.getByRole("radio", { name: /Squads/ }).click(); await p.getByRole("radio", { name: /^Party/ }).click(); await p.getByRole("button", { name: "Create a party" }).click(); await expect(p.locator(".sq-party-play")).toBeEnabled({ timeout: 20_000 }); await p.waitForTimeout(1200);
  console.log(`PARTYFIT ${v.id} ${JSON.stringify(await p.evaluate(() => { const c = document.querySelector<HTMLElement>(".sq-party")!, r = (e: Element) => { const b = e.getBoundingClientRect(); return `${Math.round(b.top)}-${Math.round(b.bottom)} (${Math.round(b.height)})`; }; return { screen: innerHeight, card: r(c), scrolls: c.scrollHeight - c.clientHeight, overflow: getComputedStyle(c).overflowY, play: r(c.querySelector(".sq-party-play")!), leave: r([...c.querySelectorAll("button")].at(-1)!), rows: [...c.querySelectorAll(".sq-party-members li")].map(r) }; }))}`); await p.screenshot({ path: `${OUT}/pf--${v.id}.png` }); await p.context().close();
});
