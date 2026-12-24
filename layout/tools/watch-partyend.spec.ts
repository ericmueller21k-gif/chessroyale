import { mkdirSync, writeFileSync } from "node:fs";
import { test } from "../../e2e/helpers.ts";
import { SIX, THEME } from "./nine.ts";
import { viewportContext } from "./nine.ts";
import { only, OUT, shooter } from "./shots.ts";
/** The end page of a tower party's floor (the scene tower-party; PE_LINES chat messages of 80 letters): is Back to the tower whole in view without scrolling, over the chat; is there a line on ranking. partyend--<size>.json, pe--<size>. */
mkdirSync(OUT, { recursive: true });
for (const v of SIX) if (only([v]).length) test(`a party floor's end on ${v.label} (${THEME})`, async ({ browser }) => {
  const p = await (await viewportContext(browser, v)).newPage(), s = shooter(p, v, "pe"); await p.addInitScript((t) => localStorage.setItem("brc.theme", t), THEME); await p.goto(`/?scene=${process.env.PE_SCENE ?? "tower-party"}&lines=${process.env.PE_LINES ?? 8}&theme=${THEME}`); await p.waitForTimeout(3000); await s.shoot("pe");
  const got = await p.evaluate(() => { const r = (e: Element | null | undefined) => { if (!e) return null; const b = e.getBoundingClientRect(); return [b.left, b.top, b.right, b.bottom].map(Math.round); }; const b = [...document.querySelectorAll("button")].find((x) => /Back to the/i.test(x.innerText)); return { window: [innerWidth, innerHeight], back: r(b), chat: r(document.querySelector(".qfeed")), unranked: !!document.querySelector(".results-unranked"), wide: document.documentElement.scrollWidth - innerWidth }; }); writeFileSync(`${OUT}/partyend--${v.id}--${THEME}.json`, JSON.stringify(got)); console.log("END", v.id, JSON.stringify(got)); await p.context().close(); });
