import { mkdirSync } from "node:fs";
import { expect } from "@playwright/test";
import { phase } from "../../e2e/boss-battle.ts";
import { pickMode, test } from "../../e2e/helpers.ts";
import { SIX, THEME } from "./nine.ts";
import { only } from "./shots.ts";
import { account } from "./watch-account.ts";
import { flash } from "./watch-flash.ts";
import { party } from "./watch-party.ts";
/** Does the players' list come up whole (finding 145): its rows' box against its rows, read after every paint, at a match's start and after LO_N reloads. LO_IN=tower,crowd. LISTOPEN lines: [ms, "height/rows' height"]; fl-*: the film. STILLS_OUT. */
const OUT = process.env.STILLS_OUT!; mkdirSync(OUT, { recursive: true }); test.describe.configure({ mode: "parallel" });
for (const v of only(SIX)) for (const where of (process.env.LO_IN ?? "tower,crowd").split(",")) test(`the list opens in ${where} on ${v.label} (${THEME})`, async ({ browser }) => {
  test.setTimeout(280_000); const p = await account(browser, v, { name: "Maximilian Wolfe" }); await p.addLocatorHandler(p.getByRole("button", { name: /^(▶ )?OK$/ }), async (b) => { await b.click(); });
  await p.addInitScript(() => { const w = window as any; w.__r = []; let l = ""; const c = new MessageChannel(); c.port1.onmessage = () => { const e = [...document.querySelectorAll<HTMLElement>(".tower-rows")].find((x) => x.checkVisibility()), k = e ? `${Math.round(e.getBoundingClientRect().height)}/${e.scrollHeight}` : "-"; if (k !== l) { l = k; w.__r.push([Math.round(performance.now()), k]); } }; const f = () => { c.port2.postMessage(0); requestAnimationFrame(f); }; f(); });
  const F = await flash(p, `lo-${where}`, v.id), read = async (n: string) => { const r = await p.evaluate(() => (window as any).__r as [number, string][]), i = r.findIndex((x) => x[1] !== "-"); console.log(`LISTOPEN ${v.id} ${where} ${n}: ${i < 0 ? "no list" : `${r[i]![1]} to ${r.at(-1)![1]} in ${r.at(-1)![0] - r[i]![0]} ms`}`); };
  if (where === "tower") await party(p); else { await p.goto(`/?nolanding&debug&afk=0&pool=lo${v.width}${Date.now().toString(36).slice(-5)}`); await pickMode(p, "50 v 50"); await p.getByRole("button", { name: "PLAY", exact: true }).click(); }
  await expect.poll(() => phase(p).catch(() => ""), { timeout: 200_000 }).toBe("play"); await p.waitForTimeout(2500); await read("start");
  for (let i = 0; i < Number(process.env.LO_N ?? 2); i++) { F.mark(`reload ${i}`); await p.reload(); await expect.poll(() => phase(p).catch(() => "none"), { timeout: 60_000 }).not.toBe("none"); await p.waitForTimeout(2500); await read(`reload ${i}`); }
  F.save(); await p.context().close();
});
