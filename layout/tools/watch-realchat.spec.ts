import { mkdirSync } from "node:fs";
import { expect } from "@playwright/test";
import { createLobbyFromHome, pickMode, test } from "../../e2e/helpers.ts";
import { SIX, THEME } from "./nine.ts";
import { account } from "./watch-account.ts";
import { only } from "./shots.ts";
/** A real message, typed and sent, in a lobby you made and in the 50 v 50's line as soon as each shows (RC_N times): is it on screen 0.6 s and 2.5 s later, whole in its box? REALCHAT lines. rc-<part>-<n>. STILLS_OUT. */
const OUT = process.env.STILLS_OUT!, MSG = "Good luck everyone, keep an eye on the queen on g7"; mkdirSync(OUT, { recursive: true }); test.describe.configure({ mode: "parallel" });
for (const v of only(SIX)) for (const part of (process.env.RC_PART ?? "lobby,queue").split(",")) test(`a real message in the ${part} on ${v.label} (${THEME})`, async ({ browser }) => {
  test.setTimeout(200_000); const p = await account(browser, v); await p.addLocatorHandler(p.getByRole("button", { name: /^(▶ )?OK$/ }), async (b) => { await b.click(); });
  for (let n = 0; n < Number(process.env.RC_N ?? 1); n++) {
    await p.goto(`/?nolanding&debug${part === "lobby" ? "&mode=raid" : `&pool=rc${Math.random().toString(36).slice(2, 9)}`}`);
    if (part === "lobby") { await createLobbyFromHome(p); await p.locator(".invite-code").first().waitFor(); } else { await pickMode(p, "50 v 50"); await p.getByRole("button", { name: "PLAY", exact: true }).click(); await p.locator(".fd-seats").waitFor(); }
    const f = p.getByPlaceholder(/^(Send a message|Message )/).filter({ visible: true }).first(); await expect(f).toBeEnabled({ timeout: 10_000 }); await f.fill(MSG); await f.press("Enter");
    const look = () => p.evaluate((m) => { const box = document.querySelector<HTMLElement>(".qfeed")?.getBoundingClientRect(), l = [...document.querySelectorAll<HTMLElement>(".qfeed *")].filter((e) => e.textContent?.includes(m)).at(-1)?.getBoundingClientRect(); return !box ? "no feed" : !l ? "NOT THERE" : l.top >= box.top - 1 && l.bottom <= box.bottom + 1 ? `whole, ${Math.round(l.height)} px` : `cut: line ${Math.round(l.top)} to ${Math.round(l.bottom)}, box ${Math.round(box.top)} to ${Math.round(box.bottom)}`; }, MSG);
    await p.waitForTimeout(600); const a = await look(); await p.screenshot({ path: `${OUT}/rc-${part}-${n}--${v.id}--${THEME}.png`, scale: "css" }); await p.waitForTimeout(1900); console.log(`REALCHAT ${v.id} ${part} ${n}: ${a} | later ${await look()}`);
  }
  await p.context().close();
});
